import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { C, FONT_TITLE } from "../../theme";
import { DAYS, MONTHS_SHORT } from "../../lib/dates";
import { tamanoQueCabe } from "../../lib/format";
import { PmChip } from "../shared/PaymentMethodPicker";
import { useStore } from "../../state/store";
import { estadoMeta, mesesQueCumplen, normalizaMeta } from "../../lib/meta";
import { mesesConDatos, resumenDeMes, resumenDeVarios, categoriasDeConsumo, comparaConMesAnterior, mejorMes } from "../../lib/analisis";

// F95: Balance › Análisis. Ver el diseño aprobado en analisis-preview.html.
const COLORES = ["#2B0A0F", "#D4DE2E", "#FFFFFF", "#9DBBE3", "#FF8A4C", "#7A5C9E", "#FBF3E8"];
const sinBorde = (c) => c === "#FFFFFF" || c === "#FBF3E8";
const R = 36, CIRC = 2 * Math.PI * R;
const etiqueta = { fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: C.muted, margin: "22px 0 10px" };

export default function Analisis({ data, offset, fmt }) {
  const [tip, setTip] = useState(null);       // { i, left, ax } burbuja del gráfico
  const [selDona, setSelDona] = useState(null); // categoría tocada en la dona
  const [detalle, setDetalle] = useState(null); // categoría abierta en su propia pantalla
  const cw = useRef(null);
  const hist = offset === "hist";
  const setData = useStore(s => s.setData);
  const [editMeta, setEditMeta] = useState(false); // la hoja para poner o cambiar la meta
  const metaPct = normalizaMeta(data.metaAhorroPct);

  // Meses a mostrar: el elegido, o todos los que tienen datos (Histórico).
  const conDatos = mesesConDatos(data);
  const offsets = hist ? conDatos : [offset];
  const cuenta = hist ? resumenDeVarios(data, offsets) : null;
  const unMes = hist ? null : resumenDeMes(data, offset);
  const ingresos = hist ? cuenta.ingresos : unMes.ingresos;
  const gastos = hist ? cuenta.gastos : unMes.gastos;
  const ahorro = hist ? cuenta.ahorro : unMes.ahorro;
  const pct = hist ? cuenta.pct : unMes.pct;
  // F108: cómo va frente a la meta. En el Histórico, en cuántos meses la cumplió.
  const meta = estadoMeta(ingresos, ahorro, metaPct);
  const cumplidos = hist && metaPct !== null ? mesesQueCumplen(cuenta.meses, metaPct) : null;

  // Barras: 6 meses terminando en el actual (o el elegido si es futuro); en el
  // Histórico, todos los meses con datos (hasta 12).
  let serie;
  if (hist) serie = conDatos.slice(0, 12).reverse();
  else {
    const fin = Math.max(0, offset), ini = Math.min(fin - 5, offset);
    serie = []; for (let o = ini; o <= fin; o++) serie.push(o);
  }
  const barras = serie.map(o => resumenDeMes(data, o));
  const maxBarra = Math.max(1, ...barras.map(b => Math.max(b.ingresos, b.gastos)));

  const cats = categoriasDeConsumo(data, offsets);
  const totalCats = cats.reduce((s, c) => s + c.amount, 0);

  // Aviso: lo que más cambió frente al mes anterior; en el Histórico, el mejor mes.
  let aviso;
  if (hist) {
    const mejor = mejorMes(cuenta.meses);
    aviso = mejor
      ? { t: "Tu mejor mes fue " + mejor.label.split(" ")[0] + ": ahorraste " + mejor.pct + "%", s: pct !== null ? "En promedio ahorras " + pct + "% de lo que ingresa." : "" }
      : { t: "Todavía no hay ingresos para calcular tu ahorro", s: "Registra tus ingresos y aquí verás cuánto ahorras." };
  } else {
    const c = comparaConMesAnterior(data, offset);
    aviso = c
      ? { t: c.nombre + (c.sube ? " subió " : " bajó ") + c.pct + "% frente al mes anterior", s: "Gastaste " + fmt(c.actual) + " contra " + fmt(c.previo) + " el mes anterior.", emoji: c.emoji }
      : { t: "Aún no hay un mes anterior con qué comparar", s: "Cuando tengas dos meses con gastos, aquí verás qué categoría cambió más." };
  }

  const tocaBarra = (e, i) => {
    e.stopPropagation();
    if (tip && tip.i === i) { setTip(null); return; }
    const w = cw.current; if (!w) return;
    const wr = w.getBoundingClientRect(), cr = e.currentTarget.getBoundingClientRect();
    const ANCHO = 158, centro = cr.left - wr.left + cr.width / 2;
    const left = Math.min(Math.max(centro - ANCHO / 2, 0), Math.max(0, wr.width - ANCHO));
    setTip({ i, left, ax: centro - left });
  };

  const tarjeta = (bg, fg) => ({ background: bg, color: fg, borderRadius: 16, padding: "12px 14px", minWidth: 0, overflow: "hidden" });
  const chica = { display: "block", fontSize: 10, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", opacity: 0.75 };
  const grande = { fontFamily: FONT_TITLE, fontSize: 20, fontWeight: 800, display: "block", marginTop: 3, whiteSpace: "nowrap" };
  const bT = tip ? barras[tip.i] : null;

  return (
    <div style={{ padding: "0 20px", minWidth: 0, overflowX: "hidden" }} onClick={() => setTip(null)}>
      <div style={{ ...etiqueta, marginTop: 6 }}>Ingresos vs gastos</div>
      <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 20, padding: 16 }}>
        <div ref={cw} style={{ position: "relative" }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: barras.length > 8 ? 4 : 8, height: 150, paddingTop: 6 }}>
            {barras.map((b, i) => {
              const activo = hist || b.offset === offset;
              return (
                <div key={b.offset} onClick={(e) => tocaBarra(e, i)} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end", cursor: "pointer" }}>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 120, width: "100%", justifyContent: "center", opacity: activo ? 1 : 0.5 }}>
                    <div style={{ width: barras.length > 8 ? 7 : 11, height: Math.max(3, b.ingresos / maxBarra * 120), background: "#fff", borderRadius: "5px 5px 2px 2px", transition: "height 0.4s" }} />
                    <div style={{ width: barras.length > 8 ? 7 : 11, height: Math.max(3, b.gastos / maxBarra * 120), background: C.chocolate, borderRadius: "5px 5px 2px 2px", transition: "height 0.4s" }} />
                  </div>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: !hist && b.offset === offset ? C.chocolate : C.muted }}>{b.corto}</div>
                </div>
              );
            })}
          </div>
          {tip && bT && (
            <div style={{ position: "absolute", zIndex: 5, top: -4, left: tip.left, width: 158, background: C.chocolate, color: "#FBF3E8", borderRadius: 14, padding: "10px 12px", fontSize: 12, lineHeight: 1.5, boxShadow: "0 6px 18px rgba(43,10,15,0.3)", pointerEvents: "none" }}>
              <b style={{ display: "block", fontSize: 12.5, marginBottom: 3, color: C.lime, letterSpacing: 0.3 }}>{bT.label}</b>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><span>Ingresó</span><span>{fmt(bT.ingresos)}</span></div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><span>Gastó</span><span>{fmt(bT.gastos)}</span></div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginTop: 3, borderTop: "1px solid rgba(251,243,232,0.25)", paddingTop: 3 }}><span>Ahorraste</span><span style={{ color: C.lime, fontWeight: 800 }}>{bT.pct === null ? "—" : bT.pct + "%"}</span></div>
              <div style={{ position: "absolute", bottom: -6, left: tip.ax, width: 12, height: 12, background: C.chocolate, transform: "translateX(-50%) rotate(45deg)", borderRadius: 2 }} />
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: 11.5, fontWeight: 700, marginTop: 10, color: C.chocolate }}>
          <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, marginRight: 5, background: "#fff", boxShadow: "inset 0 0 0 1px rgba(43,10,15,0.25)" }} />Ingresos</span>
          <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, marginRight: 5, background: C.chocolate }} />Gastos</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 10, marginTop: 10 }}>
        <div style={tarjeta(C.lime, C.chocolate)}><small style={chica}>Ingresó</small><b style={{ ...grande, fontSize: tamanoQueCabe(fmt(ingresos), 130, 20, 11) }}>{fmt(ingresos)}</b></div>
        <div style={tarjeta("#FBF3E8", C.chocolate)}><small style={chica}>Gastó</small><b style={{ ...grande, fontSize: tamanoQueCabe(fmt(gastos), 130, 20, 11) }}>{fmt(gastos)}</b></div>
        <div style={{ ...tarjeta(C.chocolate, "#FBF3E8"), gridColumn: "1 / 3", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ minWidth: 0 }}>
            <small style={chica}>Ahorraste</small>
            <div style={{ fontSize: 11.5, opacity: 0.8, marginTop: 2 }}>{ahorro >= 0 ? (hist ? "en " + offsets.length + (offsets.length === 1 ? " mes te quedaron " : " meses te quedaron ") : "te quedaron ") + fmt(ahorro) : "gastaste " + fmt(-ahorro) + " más de lo que entró"}</div>
          </div>
          <b style={{ fontFamily: FONT_TITLE, fontSize: 24, fontWeight: 800, color: ahorro >= 0 ? C.lime : "#FFA17A", flex: "none", marginLeft: 10 }}>{pct === null ? "—" : pct + "%"}</b>
        </div>
        {/* F108: la meta de ahorro */}
        <div style={{ ...tarjeta("#FBF3E8", C.chocolate), gridColumn: "1 / 3" }}>
          {metaPct === null ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <small style={chica}>Meta de ahorro</small>
                <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>Ponte una meta y aquí verás si la cumples.</div>
              </div>
              <button onClick={(e) => { e.stopPropagation(); setEditMeta(true); }} style={{ border: "none", background: C.lime, color: C.chocolate, borderRadius: 14, padding: "8px 14px", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap", flex: "none" }}>Poner meta</button>
            </div>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <small style={chica}>Meta de ahorro · {metaPct}%</small>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 3, lineHeight: 1.35 }}>
                    {hist
                      ? (cumplidos && cumplidos.total > 0 ? "La cumpliste en " + cumplidos.cumplidos + " de " + cumplidos.total + (cumplidos.total === 1 ? " mes" : " meses") : "Sin ingresos para comparar")
                      : !meta ? "Sin ingresos este mes para comparar"
                      : meta.cumple ? "¡La cumpliste! Te pasaste por " + fmt(meta.sobra)
                      : "Te faltan " + fmt(meta.falta) + " para llegar a " + fmt(meta.metaMonto)}
                  </div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); setEditMeta(true); }} style={{ border: "none", background: "rgba(43,10,15,0.1)", color: C.chocolate, borderRadius: 14, padding: "8px 14px", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer", flex: "none" }}>Cambiar</button>
              </div>
              {!hist && meta && (
                <div style={{ height: 8, borderRadius: 4, background: "rgba(43,10,15,0.12)", marginTop: 10, overflow: "hidden" }}>
                  <div style={{ height: "100%", borderRadius: 4, width: Math.min(100, Math.max(0, Math.round((ahorro / meta.metaMonto) * 100))) + "%", background: meta.cumple ? C.chocolate : "#FF8A4C", transition: "width 0.4s" }} />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div style={etiqueta}>En qué gastas</div>
      <div style={{ background: C.lime, borderRadius: 18, padding: "14px 16px", display: "flex", gap: 12, alignItems: "center", color: C.chocolate }}>
        <div style={{ width: 40, height: 40, borderRadius: 12, background: C.chocolate, color: C.lime, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flex: "none" }}>↗</div>
        <div>
          <b style={{ display: "block", fontSize: 14, lineHeight: 1.3 }}>{aviso.t}</b>
          {aviso.s ? <span style={{ fontSize: 12, opacity: 0.8, lineHeight: 1.35, display: "block", marginTop: 3 }}>{aviso.s}</span> : null}
        </div>
      </div>

      {cats.length > 0 ? (
        <div style={{ position: "relative", background: "rgba(255,255,255,0.32)", borderRadius: 20, padding: 16, marginTop: 12 }}>
          {selDona !== null && cats[selDona] && (
            <button onClick={(e) => { e.stopPropagation(); setDetalle(cats[selDona]); }} style={{ position: "absolute", top: 12, right: 12, border: 0, borderRadius: 14, padding: "7px 12px", background: C.lime, color: C.chocolate, fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }}>
              Ver gastos ›
            </button>
          )}
          <div style={{ position: "relative", width: 224, height: 224, margin: "4px auto 0" }}>
            <svg viewBox="0 0 100 100" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
              {(() => { let acc = 0; return cats.map((c, i) => {
                const f = c.amount / totalCats, len = Math.max(0, f * CIRC - 1.6), off = -acc; acc += f * CIRC;
                return <circle key={c.name} cx="50" cy="50" r={R} fill="none" stroke={COLORES[i % COLORES.length]} strokeWidth={selDona === i ? 11 : 8} strokeLinecap="round" strokeDasharray={len + " " + (CIRC - len)} strokeDashoffset={off} opacity={selDona === null || selDona === i ? 1 : 0.35} style={{ cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); setSelDona(selDona === i ? null : i); }} />;
              }); })()}
            </svg>
            {(() => {
              const sc = selDona !== null ? cats[selDona] : null;
              return (
                <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none", padding: "0 44px", textAlign: "center", fontFamily: "inherit" }}>
                  <small style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase", color: C.muted }}>{sc ? sc.emoji + " " + sc.name : "Total"}</small>
                  <b style={{ fontFamily: FONT_TITLE, fontSize: (sc ? sc.amount : totalCats) >= 100000 ? 18 : 22, letterSpacing: -0.5, marginTop: 2 }}>{fmt(sc ? sc.amount : totalCats)}</b>
                  <span style={{ fontSize: 11.5, color: C.muted, fontWeight: 600, marginTop: 2 }}>{sc ? Math.round(sc.amount / totalCats * 100) + "% del total" : cats.length + (cats.length === 1 ? " categoría" : " categorías")}</span>
                </div>
              );
            })()}
          </div>
          <div style={{ fontSize: 11.5, lineHeight: 1.4, color: C.muted, marginTop: 12, textAlign: "center" }}>
            Cuenta tus compras el día que las hiciste, con tarjeta incluida. Los pagos de tarjeta no aparecen aquí (ya los contaste al comprar), ni tus gastos fijos.
          </div>
        </div>
      ) : (
        <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 20, padding: 24, marginTop: 12, textAlign: "center", fontSize: 13.5, color: C.muted }}>Aún no hay compras {hist ? "registradas" : "en este mes"} en soles.</div>
      )}

      {cats.length > 0 && <div style={etiqueta}>Todas las categorías</div>}
      {cats.map((c, i) => {
        const col = COLORES[i % COLORES.length];
        // F117: el presupuesto de esa categoría, si lo tiene. Solo en un mes: en el
        // Histórico el límite mensual no se compara con la suma de varios meses.
        const catId = (c.expenses.find(e => e.category && e.category.id) || {}).category?.id;
        const limite = !hist && catId ? Number(data.budgets && data.budgets[catId]) || 0 : 0;
        const usado = limite > 0 ? Math.round((c.amount / limite) * 100) : 0;
        const colorPres = usado >= 100 ? "#E8461E" : usado >= 80 ? "#FF8A4C" : C.chocolate;
        return (
          <div key={c.name} onClick={(e) => { e.stopPropagation(); setDetalle(c); }} style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.32)", borderRadius: 14, padding: "11px 14px", marginBottom: 8, cursor: "pointer" }}>
            <div style={{ fontSize: 20 }}>{c.emoji}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14.5, fontWeight: 700 }}><span>{c.name}</span><span style={{ fontFamily: FONT_TITLE, fontWeight: 800 }}>{fmt(c.amount)}</span></div>
              <div style={{ height: 6, background: "rgba(43,10,15,0.15)", borderRadius: 3, marginTop: 6, overflow: "hidden" }}>
                <div style={{ height: "100%", width: (c.amount / cats[0].amount * 100) + "%", borderRadius: 3, background: sinBorde(col) ? C.chocolate : col, boxShadow: col === "#D4DE2E" ? "inset 0 0 0 1px rgba(43,10,15,0.3)" : "none" }} />
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, marginTop: 4 }}>{Math.round(c.amount / totalCats * 100)}% del total · ver detalle ›</div>
              {limite > 0 && (
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid rgba(43,10,15,0.12)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11.5, fontWeight: 800, color: colorPres }}>
                    <span>🎯 Presupuesto {fmt(limite)}</span>
                    <span>{usado >= 100 ? "Te pasaste por " + fmt(c.amount - limite) : "Te quedan " + fmt(limite - c.amount)}</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 3, background: "rgba(43,10,15,0.15)", marginTop: 5, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: Math.min(usado, 100) + "%", borderRadius: 3, background: colorPres }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {editMeta && <HojaMeta actual={metaPct} onClose={() => setEditMeta(false)} onGuardar={(v) => { setData(p => ({ ...p, metaAhorroPct: v })); setEditMeta(false); }} />}
      {detalle && <DetalleCategoria cat={detalle} hist={hist} data={data} fmt={fmt} onClose={() => setDetalle(null)} />}
    </div>
  );
}

// El detalle de una categoría va en otra pantalla: pueden ser muchos gastos y
// desplegarlos acá mismo alargaba demasiado la pantalla. Portal, porque la
// pantalla de Balance vive dentro de un contenedor con transform.
function DetalleCategoria({ cat, hist, data, fmt, onClose }) {
  const lista = [...cat.expenses].sort((a, b) => new Date(b.date) - new Date(a.date));
  return createPortal((
    <div style={{ position: "fixed", inset: 0, zIndex: 500, background: C.lavender, overflowY: "auto" }}>
      <div style={{ maxWidth: 430, margin: "0 auto", minHeight: "100%", paddingBottom: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "calc(max(env(safe-area-inset-top, 0px), 36px) + 16px) 20px 12px" }}>
          <button onClick={onClose} aria-label="Volver" style={{ width: 38, height: 38, borderRadius: "50%", background: "#fff", border: "none", cursor: "pointer", fontSize: 20, fontFamily: "inherit", color: C.chocolate }}>‹</button>
          <div style={{ fontFamily: FONT_TITLE, fontSize: 24, fontWeight: 900, fontStyle: "italic", color: C.chocolate, lineHeight: 1.1 }}>{cat.emoji} {cat.name}</div>
        </div>
        <div style={{ margin: "6px 16px 14px", background: C.chocolate, borderRadius: 18, padding: "14px 18px", color: "#FBF3E8" }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", opacity: 0.75 }}>{hist ? "Total del período" : "Total del mes"}</div>
          <div style={{ fontFamily: FONT_TITLE, fontSize: 28, fontWeight: 800, color: C.lime, marginTop: 2 }}>{fmt(cat.amount)}</div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>{lista.length} {lista.length === 1 ? "gasto" : "gastos"}</div>
        </div>
        <div style={{ padding: "0 16px" }}>
          {lista.map(e => {
            const f = new Date(e.date);
            return (
              <div key={e.id} style={{ background: "rgba(255,255,255,0.32)", borderRadius: 14, padding: "12px 16px", marginBottom: 8, display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 500, color: C.chocolate }}>{e.description || "Gasto"}</div>
                  <div style={{ fontSize: 12, color: C.muted, marginTop: 2, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <span>{DAYS[f.getDay()].toLowerCase().slice(0, 3)}, {f.getDate()} {MONTHS_SHORT[f.getMonth()].toLowerCase()}.{e.subcategory ? " · " + e.subcategory.name : ""}</span>
                    <PmChip dark pm={(data.paymentMethods || []).find(m => m.id === e.paymentMethodId)} />
                  </div>
                </div>
                <div style={{ fontFamily: FONT_TITLE, fontSize: 15, fontWeight: 800, color: C.chocolate, whiteSpace: "nowrap" }}>{fmt(e.amount)}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  ), document.body);
}

// La hoja para poner o cambiar la meta: unos porcentajes a un toque y uno propio.
function HojaMeta({ actual, onClose, onGuardar }) {
  const [valor, setValor] = useState(actual !== null ? String(actual) : "");
  const v = normalizaMeta(valor);
  return createPortal((
    <div style={{ position: "fixed", inset: 0, zIndex: 480 }} onClick={onClose}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(43,10,15,0.45)" }} />
      <div onClick={e => e.stopPropagation()} style={{ position: "absolute", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 430, background: "#FBF3E8", borderRadius: "24px 24px 0 0", padding: "20px 20px 28px" }}>
        <div style={{ fontFamily: FONT_TITLE, fontSize: 18, fontWeight: 800, color: C.chocolate }}>Tu meta de ahorro</div>
        <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.45, margin: "6px 0 14px" }}>¿Qué porcentaje de lo que ingresas quieres guardar cada mes?</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {[10, 15, 20, 25, 30].map(n => (
            <button key={n} onClick={() => setValor(String(n))} style={{ padding: "9px 16px", borderRadius: 20, border: "none", fontFamily: "inherit", fontSize: 14, fontWeight: 800, cursor: "pointer", background: v === n ? C.chocolate : "rgba(185,168,245,0.3)", color: v === n ? C.lime : C.chocolate }}>{n}%</button>
          ))}
        </div>
        <input type="number" inputMode="numeric" min="1" max="90" value={valor} onChange={e => setValor(e.target.value)} placeholder="Otro porcentaje (1 a 90)"
          style={{ width: "100%", height: 48, borderRadius: 14, border: "2px solid transparent", background: "#fff", padding: "0 16px", fontSize: 15, fontFamily: "inherit", color: C.chocolate, boxSizing: "border-box", marginBottom: 14 }} />
        <button onClick={() => v !== null && onGuardar(v)} disabled={v === null} style={{ width: "100%", height: 52, borderRadius: 16, border: "none", background: v !== null ? C.lime : "#C8C4BC", color: C.chocolate, fontFamily: "inherit", fontSize: 16, fontWeight: 800, cursor: v !== null ? "pointer" : "default" }}>Guardar meta</button>
        {actual !== null && (
          <button onClick={() => onGuardar(null)} style={{ width: "100%", marginTop: 10, padding: 10, border: "none", background: "transparent", color: C.chocolate, fontFamily: "inherit", fontSize: 14, fontWeight: 800, textDecoration: "underline", cursor: "pointer" }}>Quitar mi meta</button>
        )}
      </div>
    </div>
  ), document.body);
}
