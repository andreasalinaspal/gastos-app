import { useState } from "react";
import { C, FONT_TITLE } from "../../theme";
import { useStore } from "../../state/store";
import { fmtWith, tamanoQueCabe } from "../../lib/format";
import { patrimonio, totalInversiones } from "../../lib/patrimonio";
import Cuentas from "./Cuentas";
import Inversiones from "./Inversiones";

// F120: Balance › Patrimonio. Lo que tiene (cuentas), dónde lo invirtió y lo que
// debe en tarjetas. Ver el diseño aprobado en cuentas-inversiones-preview.html.
const f = (n, m) => (n < 0 ? "−" : "") + fmtWith(Math.abs(n), m); // un negativo se escribe −S/10, no S/-10

export default function Patrimonio() {
  const data = useStore(s => s.data);
  const [abierta, setAbierta] = useState(null); // "cuentas" | "inversiones"
  const p = patrimonio(data);
  const inv = totalInversiones(data.inversiones);
  const nCuentas = (data.cuentas || []).length, nInv = (data.inversiones || []).length;
  const hayUSD = p.USD.cuentas !== 0 || p.USD.inversiones !== 0 || p.USD.tarjetas !== 0;
  const neto = f(p.PEN.neto, "PEN");
  const caja = (t, v, sub, onClick, rojo) => (
    <div onClick={onClick} style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "14px 16px", cursor: "pointer", minWidth: 0 }}>
      <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", color: C.muted }}>{t}</div>
      <div style={{ fontFamily: FONT_TITLE, fontSize: tamanoQueCabe(v, 130, 19, 13), fontWeight: 800, color: C.chocolate, marginTop: 3, whiteSpace: "nowrap" }}>{v}</div>
      <div style={{ fontSize: 11.5, fontWeight: 800, color: rojo ? "#E8461E" : C.muted, marginTop: 2 }}>{sub} ›</div>
    </div>
  );
  return (
    <div style={{ padding: "0 20px" }}>
      <div style={{ background: C.chocolate, borderRadius: 22, padding: "18px 18px 16px", color: "#FBF3E8", marginBottom: 12 }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase", opacity: 0.7 }}>Patrimonio neto · soles</div>
        <div style={{ fontFamily: FONT_TITLE, fontSize: tamanoQueCabe(neto, 300, 38, 22), fontWeight: 800, letterSpacing: -1.2, color: p.PEN.neto < 0 ? "#FF9A7A" : C.lime, margin: "4px 0 12px", whiteSpace: "nowrap" }}>{neto}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
          {[["Cuentas", fmtWith(p.PEN.cuentas, "PEN")], ["Inversiones", fmtWith(p.PEN.inversiones, "PEN")], ["Tarjetas", (p.PEN.tarjetas > 0 ? "− " : "") + fmtWith(p.PEN.tarjetas, "PEN")]].map(([t, v]) => (
            <div key={t} style={{ background: "rgba(251,243,232,0.12)", borderRadius: 12, padding: "8px 10px", minWidth: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.7, letterSpacing: 0.8, textTransform: "uppercase" }}>{t}</div>
              <div style={{ fontFamily: FONT_TITLE, fontSize: tamanoQueCabe(v, 86, 14, 10), fontWeight: 800, marginTop: 2, whiteSpace: "nowrap" }}>{v}</div>
            </div>
          ))}
        </div>
        {hayUSD && (
          <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 10, opacity: 0.85, lineHeight: 1.4 }}>
            En dólares, aparte: {f(p.USD.neto, "USD")}
            <span style={{ opacity: 0.7 }}> ({fmtWith(p.USD.cuentas + p.USD.inversiones, "USD")} que tienes{p.USD.tarjetas > 0 ? " − " + fmtWith(p.USD.tarjetas, "USD") + " de tarjetas" : ""})</span>
          </div>
        )}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10, marginBottom: 10 }}>
        {caja("Mis cuentas", fmtWith(p.PEN.cuentas, "PEN"), nCuentas === 0 ? "Agregar" : nCuentas + (nCuentas === 1 ? " cuenta" : " cuentas"), () => setAbierta("cuentas"))}
        {caja("Mis inversiones", fmtWith(inv.PEN.valor, "PEN"), nInv === 0 ? "Agregar" : inv.PEN.ganancia !== null ? (inv.PEN.pct > 0 ? "▲ +" : inv.PEN.pct < 0 ? "▼ " : "") + inv.PEN.pct + "%" : nInv + (nInv === 1 ? " inversión" : " inversiones"), () => setAbierta("inversiones"), inv.PEN.ganancia !== null && inv.PEN.ganancia < 0)}
      </div>
      <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 16, padding: "12px 16px", fontSize: 12.5, fontWeight: 700, color: C.muted, lineHeight: 1.45 }}>
        {p.PEN.tarjetas > 0 ? "Tarjetas: debes " + fmtWith(p.PEN.tarjetas, "PEN") + " (con las compras en proceso). Ya está descontado del patrimonio." : "No debes nada en tarjetas en soles."} Tus tarjetas siguen en el Inicio.
      </div>
      {abierta === "cuentas" && <Cuentas onClose={() => setAbierta(null)} />}
      {abierta === "inversiones" && <Inversiones onClose={() => setAbierta(null)} />}
    </div>
  );
}
