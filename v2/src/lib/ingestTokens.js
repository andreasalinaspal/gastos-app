// Tokens de ingesta, lado app. La usuaria genera uno por cada cosa que le
// manda avisos a Qori (su script de Gmail, su atajo de Apple Pay), y puede
// revocarlo sin afectar a los otros.
//
// El token se crea ACÁ, en su celular: la base solo recibe el hash. Por eso el
// valor real se muestra una vez y no se puede recuperar después.

const PREFIJO = "qori_";

export function generaToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = "";
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  const b64 = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return PREFIJO + b64;
}

export async function hashTokenHex(token) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// Lista sus tokens (sin el valor, que no existe en la base). [] si falla.
export async function listaTokens(supabase) {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from("ingest_tokens")
      .select("id, label, created_at, last_used_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  } catch (e) {
    console.warn("[Qori] No se pudieron leer los tokens:", e?.message || e);
    return [];
  }
}

// Crea un token y lo devuelve en claro, una sola vez. { ok, token } | { ok:false, error }
export async function creaToken(supabase, userId, label) {
  if (!supabase || !userId) return { ok: false, error: "Necesitas la sesión con la nube" };
  const token = generaToken();
  try {
    const { error } = await supabase.from("ingest_tokens").insert({
      user_id: userId,
      token_hash: await hashTokenHex(token),
      label: String(label || "").trim().slice(0, 40) || "Sin nombre",
    });
    if (error) throw error;
    return { ok: true, token };
  } catch (e) {
    console.warn("[Qori] No se pudo crear el token:", e?.message || e);
    return { ok: false, error: "No se pudo crear el token" };
  }
}

export async function revocaToken(supabase, id) {
  if (!supabase || !id) return false;
  try {
    const { error } = await supabase.from("ingest_tokens").delete().eq("id", id);
    if (error) throw error;
    return true;
  } catch (e) {
    console.warn("[Qori] No se pudo revocar el token:", e?.message || e);
    return false;
  }
}
