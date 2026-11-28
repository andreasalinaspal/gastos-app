import { useState, useEffect } from "react";
import { C, FONT_BODY, FONT_TITLE, inputStyle } from "../../theme";
import { sharedStyle } from "../shared/globalStyles";
import { hasSignificantData } from "../../lib/sync";
import { downloadBackup, readLocalBlob } from "../../lib/export";
import { Segmentado } from "../shared/Segmentado";

const fmtFecha = (iso) => {
  if (!iso) return "desconocida";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "desconocida";
  return d.toLocaleString("es-PE", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

// Último cambio conocido: el updatedAt del blob o, si es un blob viejo sin
// marca, la fecha del gasto más reciente.
const ultimoCambio = (blob) => {
  if (!blob) return null;
  if (blob.updatedAt) return blob.updatedAt;
  const fechas = (blob.expenses || []).map(e => new Date(e.date).getTime()).filter(t => !Number.isNaN(t));
  if (!fechas.length) return null;
  return new Date(Math.max(...fechas)).toISOString();
};

export default function Login({
  authTab, setAuthTab, authEmail, setAuthEmail, authPass, setAuthPass,
  authPhone, setAuthPhone, authLoading, authError, setAuthError, signIn, signUp, enterDemo, enterOffline,
}) {
  // Rescate local: si hay datos en este dispositivo, la usuaria SIEMPRE debe
  // poder llegar a ellos aunque la nube no responda.
  const [localBlob, setLocalBlob] = useState(null);
  const [showRescate, setShowRescate] = useState(false);
  const [verClave, setVerClave] = useState(false); // mostrar/ocultar la contraseña
  useEffect(() => {
    const b = readLocalBlob();
    if (hasSignificantData(b)) setLocalBlob(b);
  }, []);

  if (showRescate && localBlob) {
    const nGastos = localBlob.expenses?.length || 0;
    return (
      <div style={{ fontFamily: FONT_BODY, position: "fixed", inset: 0, background: C.lavender, display: "flex", flexDirection: "column", overflowY: "auto", padding: "calc(max(env(safe-area-inset-top, 0px), 36px) + 20px) 28px 40px" }}>
        <style>{sharedStyle}</style>
        <button onClick={() => setShowRescate(false)} style={{ alignSelf: "flex-start", background: "none", border: "none", color: C.muted, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", marginBottom: 20, padding: 0 }}>‹ Volver</button>
        <div style={{ fontSize: 28, fontWeight: 900, color: C.black, fontFamily: FONT_TITLE, marginBottom: 10 }}>Tus datos están aquí</div>
        <div style={{ fontSize: 15, color: C.muted, lineHeight: 1.6, marginBottom: 22 }}>
          Encontramos datos guardados en este dispositivo. No dependen de la nube: puedes descargarlos o seguir usándolos ahora mismo.
        </div>
        <div style={{ background: "#fff", borderRadius: 16, padding: 20, marginBottom: 22, border: "1px solid #E8E4DA" }}>
          <div style={{ fontSize: 13, color: C.muted, marginBottom: 4 }}>Gastos registrados</div>
          <div style={{ fontSize: 30, fontWeight: 900, color: C.chocolate, fontFamily: FONT_TITLE, marginBottom: 12 }}>{nGastos}</div>
          <div style={{ fontSize: 13, color: C.muted }}>Último cambio</div>
          <div style={{ fontSize: 14, fontWeight: 600, color: C.black }}>{fmtFecha(ultimoCambio(localBlob))}</div>
        </div>
        <button onClick={() => downloadBackup(localBlob)} style={{ width: "100%", padding: 16, borderRadius: 14, background: C.lime, color: C.chocolate, border: "none", fontSize: 16, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", marginBottom: 12 }}>
          ⬇️ Descargar mis datos
        </button>
        <button onClick={() => enterOffline && enterOffline()} style={{ width: "100%", padding: 16, borderRadius: 14, background: C.lime, color: C.chocolate, border: "none", fontSize: 16, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
          Entrar sin conexión
        </button>
        <div style={{ fontSize: 12, color: C.muted, marginTop: 14, lineHeight: 1.5 }}>
          En modo sin conexión puedes ver y registrar gastos con normalidad. Cuando la nube vuelva a responder, se sincroniza sola.
        </div>
      </div>
    );
  }

  const campo = { ...inputStyle, color: C.chocolate, background: "#FBF3E8", border: "2px solid transparent", borderRadius: 14, height: 52, padding: "0 16px", fontSize: 15.5 };
  return (
    <div style={{ fontFamily: FONT_BODY, position: "fixed", inset: 0, background: C.lavender, display: "flex", flexDirection: "column", overflowY: "auto" }}>
      <style>{sharedStyle}</style>
      <div style={{ padding: "76px 32px 28px", textAlign: "center" }}>
        <div style={{ fontSize: 64, fontWeight: 900, color: C.chocolate, letterSpacing: -2.5, marginBottom: 8, fontFamily: FONT_TITLE, fontStyle: "italic", lineHeight: 1 }}>Qori<span style={{ color: "#fff" }}>.</span></div>
        <div style={{ fontSize: 15, color: "rgba(43,10,15,0.75)", fontWeight: 600 }}>Controla tus gastos, crece tu futuro.</div>
      </div>
      <div style={{ padding: "0 24px", flex: 1, width: "100%", maxWidth: 430, margin: "0 auto" }}>
        <Segmentado opciones={[{ id: "login", label: "Iniciar sesión" }, { id: "register", label: "Registrarme" }]} valor={authTab} onChange={(t) => { setAuthTab(t); setAuthError(""); }} style={{ marginBottom: 22 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <input type="email" autoComplete="email" placeholder="Correo electrónico" value={authEmail} onChange={e => { setAuthEmail(e.target.value); setAuthError(""); }} style={campo} />
          <div style={{ position: "relative" }}>
            <input type={verClave ? "text" : "password"} autoComplete={authTab === "login" ? "current-password" : "new-password"} placeholder="Contraseña" value={authPass} onChange={e => { setAuthPass(e.target.value); setAuthError(""); }} onKeyDown={e => e.key === "Enter" && (authTab === "login" ? signIn() : signUp())} style={{ ...campo, paddingRight: 54 }} />
            <button type="button" onClick={() => setVerClave(v => !v)} aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"} style={{ position: "absolute", right: 6, top: 6, width: 40, height: 40, border: "none", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {verClave ? (
                /* ojo abierto: se está viendo la contraseña */
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2B0A0F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.8 12C3.4 8.2 7.2 5.6 12 5.6s8.6 2.6 10.2 6.4c-1.6 3.8-5.4 6.4-10.2 6.4S3.4 15.8 1.8 12z" /><circle cx="12" cy="12" r="3" /></svg>
              ) : (
                /* ojo cerrado: la contraseña está oculta */
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2B0A0F" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10c2.2 3.4 5.2 5 9 5s6.8-1.6 9-5" /><path d="M6.2 14.2L4.4 16.6M12 15.8V18.6M17.8 14.2l1.8 2.4" /></svg>
              )}
            </button>
          </div>
          {authTab === "register" && <input type="tel" placeholder="Celular (opcional)" value={authPhone} onChange={e => setAuthPhone(e.target.value)} style={campo} />}
          {authError && (
            <div style={{ fontSize: 13, fontWeight: 700, textAlign: "center", color: C.chocolate, background: authError.startsWith("✓") ? "rgba(212,222,46,0.7)" : "rgba(255,255,255,0.55)", borderRadius: 12, padding: "10px 14px" }}>{authError}</div>
          )}
          <button onClick={authTab === "login" ? signIn : signUp} disabled={authLoading} style={{ width: "100%", height: 54, borderRadius: 16, background: C.lime, color: C.chocolate, border: "none", fontSize: 16.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", marginTop: 4 }}>
            {authLoading ? "Cargando..." : authTab === "login" ? "Entrar" : "Crear cuenta"}
          </button>
          <button onClick={enterDemo} style={{ padding: "12px 0", background: "transparent", border: "none", color: C.chocolate, fontSize: 14, fontWeight: 800, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit" }}>
            Probar con datos de ejemplo →
          </button>
          {localBlob && (
            <button onClick={() => setShowRescate(true)} style={{ padding: "2px 0 10px", background: "transparent", border: "none", color: "rgba(43,10,15,0.7)", fontSize: 13, fontWeight: 700, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit" }}>
              Tengo datos guardados en este dispositivo
            </button>
          )}
        </div>
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}
