import { createPortal } from "react-dom";
import { C, FONT_TITLE } from "../../theme";
import { MONTHS_SHORT } from "../../lib/dates";

// Piezas compartidas de Mis cuentas / Mis inversiones (F120): la pantalla
// completa con su ‹, la hoja de abajo y los campos, todo en la línea de Qori.

// Pantalla completa en otra vista (portal: Balance vive dentro de un contenedor
// con transform y un fixed normal se rompería).
export function PantallaCompleta({ titulo, onClose, children }) {
  return createPortal((
    <div style={{ position: "fixed", inset: 0, zIndex: 500, background: C.lavender, overflowY: "auto" }}>
      <div style={{ maxWidth: 430, margin: "0 auto", minHeight: "100%", paddingBottom: 60 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "calc(max(env(safe-area-inset-top, 0px), 36px) + 16px) 20px 12px" }}>
          <button onClick={onClose} aria-label="Volver" style={{ width: 38, height: 38, borderRadius: "50%", background: "#fff", border: "none", cursor: "pointer", fontSize: 20, fontFamily: "inherit", color: C.chocolate }}>‹</button>
          <div style={{ fontFamily: FONT_TITLE, fontSize: 24, fontWeight: 900, fontStyle: "italic", color: C.chocolate, lineHeight: 1.1 }}>{titulo}</div>
        </div>
        <div style={{ padding: "0 16px" }}>{children}</div>
      </div>
    </div>
  ), document.body);
}

export function Hoja({ titulo, sub, onClose, children }) {
  return createPortal((
    <div style={{ position: "fixed", inset: 0, zIndex: 520 }} onClick={onClose}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(43,10,15,0.45)" }} />
      <div onClick={e => e.stopPropagation()} style={{ position: "absolute", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 430, maxHeight: "88vh", overflowY: "auto", background: "#FBF3E8", borderRadius: "24px 24px 0 0", padding: "20px 20px 28px" }}>
        <div style={{ fontFamily: FONT_TITLE, fontSize: 18, fontWeight: 800, color: C.chocolate }}>{titulo}</div>
        {sub ? <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.45, margin: "6px 0 0" }}>{sub}</div> : null}
        <div style={{ marginTop: 14 }}>{children}</div>
      </div>
    </div>
  ), document.body);
}

export function Campo({ etiqueta, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>{etiqueta}</div>
      {children}
    </div>
  );
}

export const inputPlata = { width: "100%", height: 48, borderRadius: 14, border: "2px solid transparent", background: "#fff", padding: "0 16px", fontSize: 15, fontFamily: "inherit", color: C.chocolate, boxSizing: "border-box" };

export function Chips({ opciones, valor, onChange }) {
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {opciones.map(o => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} style={{ padding: "9px 14px", borderRadius: 20, border: "none", fontFamily: "inherit", fontSize: 13.5, fontWeight: 800, cursor: "pointer", background: valor === o.id ? C.chocolate : "rgba(185,168,245,0.3)", color: valor === o.id ? C.lime : C.chocolate }}>{o.label}</button>
      ))}
    </div>
  );
}

export function BotonLima({ children, onClick, disabled }) {
  return <button onClick={onClick} disabled={disabled} style={{ width: "100%", height: 52, borderRadius: 16, border: "none", background: disabled ? "#C8C4BC" : C.lime, color: C.chocolate, fontFamily: "inherit", fontSize: 16, fontWeight: 800, cursor: disabled ? "default" : "pointer" }}>{children}</button>;
}
export function BotonCrema({ children, onClick }) {
  return <button onClick={onClick} style={{ width: "100%", border: "none", background: "#FBF3E8", borderRadius: 16, padding: 13, fontFamily: "inherit", fontSize: 14, fontWeight: 800, color: C.chocolate, cursor: "pointer" }}>{children}</button>;
}
export function BotonTexto({ children, onClick }) {
  return <button onClick={onClick} style={{ width: "100%", marginTop: 10, padding: 10, border: "none", background: "transparent", color: C.chocolate, fontFamily: "inherit", fontSize: 14, fontWeight: 800, textDecoration: "underline", cursor: "pointer" }}>{children}</button>;
}

// "29 nov" y "hoy" para las fechas de actualización.
export function fechaCorta(iso, hoy = new Date()) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  if (d.toDateString() === hoy.toDateString()) return "hoy";
  return d.getDate() + " " + MONTHS_SHORT[d.getMonth()].toLowerCase();
}
export const hoyISO = () => new Date().toISOString();
export const aNumero = (s) => { const n = Number(String(s).replace(",", ".")); return Number.isFinite(n) ? n : null; };
