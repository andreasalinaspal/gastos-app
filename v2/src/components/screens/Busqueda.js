import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { C, FONT_TITLE, inputStyle } from "../../theme";
import { fmtWith } from "../../lib/format";
import { DAYS, MONTHS_SHORT } from "../../lib/dates";
import { PmChip } from "../shared/PaymentMethodPicker";
import { buscaGastos, resumenBusqueda, MIN_LETRAS } from "../../lib/busqueda";

// F97: buscar un gasto en todo el historial. Pantalla aparte (portal: Balance
// vive dentro de un contenedor con transform y un fixed ahí no cubriría todo).
const TOPE = 60; // se pintan de a 60; con "Ver más" salen los demás

export default function Busqueda({ data, fmt, onClose }) {
  const [q, setQ] = useState("");
  const [hasta, setHasta] = useState(TOPE);
  const input = useRef(null);
  useEffect(() => { if (input.current) input.current.focus(); }, []);
  useEffect(() => { setHasta(TOPE); }, [q]);

  const res = buscaGastos(data.expenses, q, data.paymentMethods);
  const sum = resumenBusqueda(res);
  const escribio = q.trim().length >= MIN_LETRAS;

  return createPortal((
    <div style={{ position: "fixed", inset: 0, zIndex: 500, background: C.lavender, overflowY: "auto" }}>
      <div style={{ maxWidth: 430, margin: "0 auto", minHeight: "100%", paddingBottom: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "calc(max(env(safe-area-inset-top, 0px), 36px) + 16px) 16px 12px" }}>
          <button onClick={onClose} aria-label="Volver" style={{ width: 38, height: 38, borderRadius: "50%", background: "#fff", border: "none", cursor: "pointer", fontSize: 20, fontFamily: "inherit", color: C.chocolate, flex: "none" }}>‹</button>
          <input ref={input} value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar: Uber, Comida, Visa BCP…" type="search" enterKeyHint="search"
            style={{ ...inputStyle, flex: 1, minWidth: 0, color: C.black, background: "#FBF3E8", border: "none", borderRadius: 19, height: 40, padding: "0 16px", fontSize: 15 }} />
        </div>

        {!escribio && (
          <div style={{ margin: "30px 24px", textAlign: "center", color: C.muted, fontSize: 14, lineHeight: 1.5 }}>
            Escribe un comercio, una categoría o un medio de pago y verás todo lo que gastaste ahí, mes por mes.
            <div style={{ marginTop: 10, fontSize: 12.5 }}>Puedes juntar palabras: <b style={{ color: C.chocolate }}>uber visa</b></div>
          </div>
        )}

        {escribio && res.length === 0 && (
          <div style={{ margin: "30px 24px", textAlign: "center", color: C.muted, fontSize: 14 }}>No encontré gastos con “{q.trim()}”.</div>
        )}

        {res.length > 0 && (
          <>
            <div style={{ margin: "6px 16px 14px", background: C.chocolate, borderRadius: 18, padding: "14px 18px", color: "#FBF3E8" }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", opacity: 0.75 }}>Total encontrado</div>
              <div style={{ fontFamily: FONT_TITLE, fontSize: 28, fontWeight: 800, color: C.lime, marginTop: 2 }}>{sum.totalPEN > 0 || sum.totalUSD === 0 ? fmt(sum.totalPEN) : fmtWith(sum.totalUSD, "USD")}</div>
              {sum.totalPEN > 0 && sum.totalUSD > 0 && <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.85 }}>+ {fmtWith(sum.totalUSD, "USD")} en dólares</div>}
              <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>
                {sum.n} {sum.n === 1 ? "gasto" : "gastos"}{sum.promedioMesPEN ? " · unos " + fmt(sum.promedioMesPEN) + " al mes (en " + sum.meses + " meses)" : ""}
              </div>
            </div>
            <div style={{ padding: "0 16px" }}>
              {res.slice(0, hasta).map(e => {
                const f = new Date(e.date);
                const usd = e.currency === "USD";
                return (
                  <div key={e.id} style={{ background: "rgba(255,255,255,0.32)", borderRadius: 14, padding: "12px 16px", marginBottom: 8, display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 500, color: C.chocolate }}>{e.description || "Gasto"}</div>
                      <div style={{ fontSize: 12, color: C.muted, marginTop: 2, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span>{DAYS[f.getDay()].toLowerCase().slice(0, 3)}, {f.getDate()} {MONTHS_SHORT[f.getMonth()].toLowerCase()} {f.getFullYear()}</span>
                        {e.category && <span style={{ background: "rgba(212,222,46,0.6)", color: C.chocolate, borderRadius: 20, padding: "1px 8px", fontSize: 11, fontWeight: 600 }}>{e.category.emoji} {e.category.name}{e.subcategory ? " · " + e.subcategory.name : ""}</span>}
                        <PmChip dark pm={(data.paymentMethods || []).find(m => m.id === e.paymentMethodId)} />
                      </div>
                    </div>
                    <div style={{ fontFamily: FONT_TITLE, fontSize: 15, fontWeight: 800, color: C.chocolate, whiteSpace: "nowrap" }}>{usd ? fmtWith(e.amount, "USD") : fmt(e.amount)}</div>
                  </div>
                );
              })}
              {res.length > hasta && (
                <button onClick={() => setHasta(hasta + TOPE)} style={{ width: "100%", padding: 13, borderRadius: 14, border: "none", background: "rgba(255,255,255,0.4)", color: C.chocolate, fontFamily: "inherit", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>Ver más ({res.length - hasta})</button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  ), document.body);
}
