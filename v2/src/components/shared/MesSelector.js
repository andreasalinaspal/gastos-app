import { useState } from "react";
import { createPortal } from "react-dom";
import { C, FONT_TITLE } from "../../theme";

// F95: el selector de mes de Balance. Una pastilla crema con el mes y dos
// flechas: ‹ va al mes anterior y › al siguiente. Al tocar la pastilla sube una
// hoja con todos los meses y el Histórico. Es distinto a propósito de la
// pastilla de pestañas de abajo (Resumen | Análisis | Presupuesto).
//
// `opciones`: [{ val, label, hint? }] del más nuevo al más viejo; la última
// puede ser { val: "hist" } (el histórico no se recorre con las flechas).
export function MesSelector({ opciones, valor, onChange, style }) {
  const [abierta, setAbierta] = useState(false);
  const meses = opciones.filter(o => o.val !== "hist");
  const i = meses.findIndex(o => o.val === valor);
  const actual = opciones.find(o => o.val === valor) || opciones[0];
  const hist = valor === "hist";
  const flecha = { width: 40, height: 40, borderRadius: "50%", border: "none", background: "#FBF3E8", fontSize: 20, fontWeight: 800, color: C.chocolate, cursor: "pointer", flex: "none", fontFamily: "inherit", display: "flex", alignItems: "center", justifyContent: "center" };
  const irAtras = () => { if (!hist && i >= 0 && i < meses.length - 1) onChange(meses[i + 1].val); };
  const irAdelante = () => { if (!hist && i > 0) onChange(meses[i - 1].val); };
  const sinAtras = hist || i < 0 || i >= meses.length - 1;
  const sinAdelante = hist || i <= 0;
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 8, ...style }}>
        <button onClick={irAtras} disabled={sinAtras} aria-label="Mes anterior" style={{ ...flecha, opacity: sinAtras ? 0.4 : 1, cursor: sinAtras ? "default" : "pointer" }}>‹</button>
        <button onClick={() => setAbierta(true)} style={{ flex: 1, height: 40, borderRadius: 20, border: "none", background: abierta ? C.chocolate : "#FBF3E8", color: abierta ? C.lime : C.chocolate, fontFamily: "inherit", fontSize: 15, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          {actual.label}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={abierta ? C.lime : C.chocolate} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
        </button>
        <button onClick={irAdelante} disabled={sinAdelante} aria-label="Mes siguiente" style={{ ...flecha, opacity: sinAdelante ? 0.4 : 1, cursor: sinAdelante ? "default" : "pointer" }}>›</button>
      </div>
      {abierta && createPortal((
        <div style={{ position: "fixed", inset: 0, zIndex: 480 }} onClick={() => setAbierta(false)}>
          <div style={{ position: "absolute", inset: 0, background: "rgba(43,10,15,0.45)" }} />
          <div onClick={e => e.stopPropagation()} style={{ position: "absolute", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 430, background: "#FBF3E8", borderRadius: "24px 24px 0 0", padding: "18px 18px 28px", maxHeight: "75vh", overflowY: "auto" }}>
            <div style={{ fontFamily: FONT_TITLE, fontSize: 17, fontWeight: 800, color: C.chocolate, margin: "2px 0 12px" }}>Elige el mes</div>
            {opciones.map(o => (
              <button key={String(o.val)} onClick={() => { onChange(o.val); setAbierta(false); }}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", border: "none", borderRadius: 14, padding: "14px 16px", marginBottom: 8, fontFamily: "inherit", fontSize: 15, fontWeight: 800, color: C.chocolate, cursor: "pointer", textAlign: "left", background: o.val === valor ? C.lime : "rgba(185,168,245,0.3)" }}>
                <span>{o.label}</span>
                {o.hint ? <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.7 }}>{o.hint}</span> : null}
              </button>
            ))}
          </div>
        </div>
      ), document.body)}
    </>
  );
}
