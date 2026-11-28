import crypto from "crypto";

// Autenticación de las rutas de ingesta (/api/ingest y /api/ingest-correo).
//
// Cada usuaria tiene sus propios tokens. En la base solo vive el hash SHA-256:
// si alguien lee la tabla, no puede usar los tokens. El token real se muestra
// una única vez, cuando ella lo genera desde la app.
//
// Compatibilidad: el token único de siempre (QORI_INGEST_TOKEN +
// QORI_INGEST_USER_ID en Vercel) sigue funcionando, así los atajos y el script
// de Gmail ya instalados no se rompen. Cuando ella genere el suyo desde la app,
// esas dos variables se pueden borrar.

export function hashToken(token) {
  return crypto.createHash("sha256").update(String(token), "utf8").digest("hex");
}

// Comparación de tiempo constante (hashea para igualar largos).
export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const ha = crypto.createHash("sha256").update(a, "utf8").digest();
  const hb = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function bearerToken(req) {
  const header = req.headers?.authorization || "";
  const m = /^Bearer\s+(.+)$/i.exec(String(header).trim());
  return m ? m[1].trim() : "";
}

// Devuelve el id de la usuaria dueña del token, o null si no es de nadie.
// `admin` es el cliente de Supabase con service role. Nunca lanza por un token
// malo; solo propaga fallos reales de la base.
export async function resolverUsuario(req, admin, env = process.env) {
  const token = bearerToken(req);
  if (!token) return null;

  if (env.QORI_INGEST_TOKEN && env.QORI_INGEST_USER_ID && safeEqual(token, env.QORI_INGEST_TOKEN)) {
    return env.QORI_INGEST_USER_ID;
  }

  const { data, error } = await admin
    .from("ingest_tokens")
    .select("id, user_id")
    .eq("token_hash", hashToken(token))
    .limit(1);
  if (error) throw error;
  if (!data || data.length === 0) return null;

  // Best-effort: saber cuándo se usó por última vez ayuda a ella a decidir
  // qué token revocar. Si falla, no importa.
  Promise.resolve(
    admin.from("ingest_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data[0].id)
  ).catch(() => {});

  return data[0].user_id;
}
