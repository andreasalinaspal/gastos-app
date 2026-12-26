import { createClient } from "@supabase/supabase-js";
import { normalizeTransaction, VENTANA_ENTRE_CANALES_MS } from "../../src/lib/ingest";
import { resolverUsuario } from "../../src/lib/ingestAuth";

// Ruta de ingesta para el atajo de iOS (automatización "Transacción" de Apple Pay).
//
// A propósito NO toca los gastos: escribe una fila en `inbox`. Los datos de la
// app viven en un único blob JSON (`app_data`); si el servidor lo editara
// mientras el celular sincroniza, uno pisaría al otro. La bandeja evita ese
// choque: la usuaria confirma cada compra desde la app y ahí entra a su blob.

const SUPABASE_URL = "https://ewczxeqkwwrugxxiqxar.supabase.co";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método no permitido" });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  // Sin la llave del servidor no hay forma segura de autenticar: 500 explícito,
  // nunca un valor por defecto que deje la ruta abierta.
  if (!serviceKey) {
    console.error("[Qori/ingest] Falta SUPABASE_SERVICE_ROLE_KEY");
    return res.status(500).json({ error: "La ingesta no está configurada en el servidor" });
  }

  // Cliente de service role: escribe saltando RLS y no persiste sesión.
  const admin = createClient(SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Autenticación primero: un cuerpo inválido no debe revelar nada a quien no
  // tiene el token. El token dice de QUIÉN es la compra.
  let userId;
  try {
    userId = await resolverUsuario(req, admin);
  } catch (e) {
    console.error("[Qori/ingest] No se pudo verificar el token:", e);
    return res.status(500).json({ error: "No se pudo verificar el token" });
  }
  if (!userId) return res.status(401).json({ error: "No autorizado" });

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (e) { body = null; }
  }

  const parsed = normalizeTransaction(body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });
  const { amount, merchant, occurredAt, cardHint, source, externalId, currency } = parsed.value;

  try {
    // F26 · duplicado exacto: el mismo correo procesado dos veces. El id externo
    // lo identifica sin ambigüedad, así que se corta antes de escribir.
    if (externalId) {
      const { data: yaEsta } = await admin.from("inbox")
        .select("id").eq("user_id", userId).eq("external_id", externalId).limit(1);
      if (yaEsta && yaEsta.length > 0) {
        return res.status(200).json({ ok: true, duplicado: "mismo aviso" });
      }
    }

    // F26 · misma compra por los dos canales: Apple Pay la avisa al instante y
    // el banco manda su correo minutos después. Se descarta solo cuando la
    // fuente es DISTINTA: dos compras iguales el mismo día son normales (dos
    // cafés), pero siempre llegarían por el mismo canal.
    const ventana = VENTANA_ENTRE_CANALES_MS;
    const desde = new Date(new Date(occurredAt).getTime() - ventana).toISOString();
    const hasta = new Date(new Date(occurredAt).getTime() + ventana).toISOString();
    const { data: gemelas } = await admin.from("inbox")
      .select("id, source")
      .eq("user_id", userId)
      .eq("amount", amount)
      .eq("currency", currency)
      .neq("source", source)
      .gte("occurred_at", desde)
      .lte("occurred_at", hasta)
      .limit(1);
    if (gemelas && gemelas.length > 0) {
      return res.status(200).json({ ok: true, duplicado: "ya llegó por " + gemelas[0].source });
    }

    const { error } = await admin.from("inbox").insert({
      user_id: userId,
      amount,
      merchant,
      card_hint: cardHint || null,
      occurred_at: occurredAt,
      currency,
      source,
      external_id: externalId || null,
      status: "pending",
    });
    if (error) throw error;
    return res.status(201).json({ ok: true });
  } catch (e) {
    // El detalle se queda en los logs de Vercel; al atajo solo le importa que falló.
    console.error("[Qori/ingest] No se pudo guardar en inbox:", e);
    return res.status(500).json({ error: "No se pudo guardar la transacción" });
  }
}
