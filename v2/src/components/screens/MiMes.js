import { OjoSaldos } from "../shared/OjoSaldos";
import { useState } from "react";
import { C, FONT_TITLE, cardStyle, inputStyle } from "../../theme";
import { TrashIcon, SearchFill } from "../shared/icons";
import { MONTHS_SHORT, DAYS, getMonthShort, getMonthLabel } from "../../lib/dates";
import { useStore } from "../../state/store";
import { Segmentado } from "../shared/Segmentado";
import { MesSelector } from "../shared/MesSelector";
import Analisis from "./Analisis";
import Patrimonio from "./Patrimonio";
import Busqueda from "./Busqueda";
import DetalleGasto from "../shared/DetalleGasto";
import ExportaExcel from "./ExportaExcel";
import { mesesConDatos } from "../../lib/analisis";
import { curOf } from "../../lib/cycles";
import { fechaEfectiva, esRecibido, curOfIngreso, tasaDeIngreso, montoEnSoles } from "../../lib/ingresos";
import { sumUSD } from "../../state/selectors";
import { fmtWith } from "../../lib/format";
import { PaymentMethodPicker, PmChip } from "../shared/PaymentMethodPicker";
import { CategoryPicker } from "../shared/CategoryPicker";

export default function MiMes({
  fmt, getMonthData, catSpend, budgetAlerts,
  monthTab, setMonthTab, miMesSubTab, setMiMesSubTab,
  editExpId, setEditExpId, editExpDesc, setEditExpDesc, editExpAmt, setEditExpAmt,
  editExpDate, setEditExpDate, editExpCat, setEditExpCat, editExpSub, setEditExpSub, editExpPm, setEditExpPm,
  saveExpenseEdit, deleteExpense, showToast,
}) {
  const data = useStore(s => s.data);
  // Los registros se leen de lo más nuevo a lo más viejo, que es lo que se
  // quiere ver primero; el orden inverso queda a un toque.
  const [ordenRegistros, setOrdenRegistros] = useState("nuevo");
  const [detalleGasto, setDetalleGasto] = useState(null); // F126: el modalcito con el detalle de un gasto
  const [exportando, setExportando] = useState(false); // F127: la hoja de Exportar a Excel
  const [buscando, setBuscando] = useState(false); // F97: la búsqueda en todo el historial
    // F22: el mes que viene solo aparece si ya hay algo ahí. Pasa cuando anota
    // un pago que le hacen el mes siguiente: tiene que poder verlo antes de que
    // llegue, no descubrirlo cuando cambie el mes.
    const haySiguiente = getMonthData(1).ingresos.some(i => (Number(i.amount) || 0) > 0) || getMonthData(1).exps.length > 0;
    // Los 3 meses de siempre, más los anteriores que tengan datos (hasta 12 atrás),
    // y el Histórico al final.
    const extra = mesesConDatos(data, 11).filter(o => o < -2);
    const mtabs = [
      ...(haySiguiente ? [{ label: getMonthLabel(1), val: 1 }] : []),
      { label: getMonthLabel(0), val: 0, hint: "actual" },
      { label: getMonthLabel(-1), val: -1 }, { label: getMonthLabel(-2), val: -2 },
      ...extra.map(o => ({ label: getMonthLabel(o), val: o })),
      { label: "Histórico", val: "hist", hint: "todos los meses" },
    ];
    const d = monthTab === "hist" ? getMonthData(0) : getMonthData(monthTab);
    const isNeg = d.balanceHoy < 0;
    // F22: gastos e ingresos en UNA sola lista cronológica. Los ingresos en cero
    // no entran: son plantillas a las que todavía no les puso monto, no
    // movimientos. Los que no tienen fecha van al final, como en Ingresos.
    const movimientos = [
      ...d.exps.map(e => ({ tipo: "gasto", id: e.id, fecha: new Date(e.date), e })),
      ...d.ingresos
        .filter(i => (Number(i.amount) || 0) > 0)
        .map(i => ({ tipo: "ingreso", id: i.id, fecha: fechaEfectiva(i), pendiente: !esRecibido(i), i })),
      // F33/F35: los pagos a la tarjeta SÍ suman a los gastos del mes —ese día
      // sale la plata— y van marcados con su categoría para que se note.
      ...d.pagosTC.map(p => ({ tipo: "pago-tc", id: p.id, fecha: new Date(p.date), p })),
    ].sort((a, b) => {
      if (!a.fecha && !b.fecha) return 0;
      if (!a.fecha) return 1;   // sin fecha, siempre al final
      if (!b.fecha) return -1;
      const diff = b.fecha - a.fecha;
      return ordenRegistros === "nuevo" ? diff : -diff;
    });
    return (
      <div style={{ flex: 1, background: C.lavender, minHeight: "100vh", paddingBottom: 80 }}>
        {detalleGasto && <DetalleGasto gasto={detalleGasto} data={data} fmt={fmt} onClose={() => setDetalleGasto(null)} onEditar={() => { const e = detalleGasto; setDetalleGasto(null); setEditExpId(e.id); setEditExpDesc(e.description); setEditExpAmt(String(e.amount)); setEditExpDate(new Date(e.date).toISOString().split("T")[0]); }} onEliminar={() => { const id = detalleGasto.id; setDetalleGasto(null); deleteExpense(id); }} />}
        {exportando && <ExportaExcel offset={monthTab} onClose={() => setExportando(false)} showToast={showToast} />}
        {buscando && <Busqueda data={data} fmt={fmt} onClose={() => setBuscando(false)} />}
        <div style={{ padding: "32px 24px 12px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h1 style={{ fontSize: 34, fontWeight: 900, color: C.black, margin: 0, fontStyle: "italic", fontFamily: FONT_TITLE }}>Balance</h1>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <OjoSaldos fondo="#FBF3E8" />
                          <button onClick={() => setExportando(true)} aria-label="Exportar a Excel" style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: "#FBF3E8", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2B0A0F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19h14"/></svg></button>
                          <button onClick={() => setBuscando(true)} aria-label="Buscar gastos" style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: "#FBF3E8", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><SearchFill size={20} color="#2B0A0F" /></button>
            </div>
          </div>
          <div style={{ borderBottom: "3px solid " + C.chocolate, marginTop: 6, width: 70, marginBottom: 16 }} />
        </div>
        {/* El patrimonio no es de un mes: lo que tienes hoy, así que no lleva selector de mes. */}
        {miMesSubTab !== "patrimonio" && <MesSelector opciones={mtabs.map(t => ({ val: t.val, label: t.label, hint: t.hint }))} valor={monthTab} onChange={setMonthTab} style={{ margin: "0 20px 14px" }} />}
        {/* Sub-tabs */}
        <Segmentado opciones={[{ id: "balance", label: "Resumen" }, { id: "analisis", label: "Análisis" }, { id: "patrimonio", label: "Patrimonio" }]} valor={miMesSubTab} onChange={setMiMesSubTab} style={{ margin: "0 20px 16px" }} />
        {miMesSubTab === "patrimonio" ? (
          <Patrimonio />
        ) : miMesSubTab === "analisis" ? (
          <Analisis data={data} offset={monthTab} fmt={fmt} />
        ) : monthTab === "hist" ? (
          <div style={{ padding: "0 24px" }}>
            <div style={{ ...cardStyle, padding: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.muted, letterSpacing: 1, marginBottom: 16, textTransform: "uppercase" }}>Gastos por mes</div>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 140 }}>
                {[-5,-4,-3,-2,-1,0].map(off => { const m = getMonthData(off); const total = m.totalDiarios + m.totalFijos; const max = 80000; const h = total > 0 ? Math.max((total / max) * 120, 6) : 4; return (
                  <div key={off} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                    <div style={{ fontSize: 9, color: C.muted, fontWeight: 600 }}>{total > 0 ? fmt(total) : ""}</div>
                    <div style={{ width: "100%", maxWidth: 32, height: h, background: off === 0 ? C.purple : C.orange, borderRadius: "4px 4px 2px 2px", opacity: total > 0 ? 1 : 0.2 }} />
                    <span style={{ fontSize: 10, color: C.muted, fontWeight: 600 }}>{getMonthShort(off).split(" ")[0]}</span>
                  </div>
                ); })}
              </div>
            </div>
          </div>
        ) : (
          <>
            {miMesSubTab === "balance" && (
            <>
            <div style={{ padding: "0 24px", marginBottom: 16 }}>
              <div style={{ background: isNeg ? C.orange : C.chocolate, borderRadius: 20, padding: "28px 24px" }}>
                {/* F39: el número grande es lo que tiene HOY, no lo que tendrá a
                    fin de mes. Un sueldo que entra el 29 no se puede gastar el 1. */}
                <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(251,243,232,0.65)", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 8 }}>{d.totalIncPendiente > 0 ? "Tienes hoy" : "Balance del mes"}</div>
                <div style={{ fontSize: "clamp(22px, 9vw, 46px)", fontWeight: 900, color: isNeg ? "#fff" : C.lime, letterSpacing: -1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontFamily: FONT_TITLE }}>{fmt(Math.abs(d.balanceHoy))}</div>
                {/* "Estás en rojo" asusta cuando lo único que pasa es que el
                    sueldo entra a fin de mes. Con ingresos por entrar se dice
                    qué está pasando, no una sentencia. */}
                {isNeg && (
                  <div style={{ fontSize: 14, color: "rgba(251,243,232,0.65)", marginTop: 4 }}>
                    {d.totalIncPendiente > 0 ? "hasta que entren tus ingresos" : "estás en rojo"}
                  </div>
                )}
                {/* F15: con los ingresos en cero este balance es solo lo que
                    gastó, no un balance. Se dice, sin dramatizar. */}
                {monthTab === 0 && d.totalInc === 0 && (d.totalDiarios + d.totalFijosAll) > 0 && (
                  <div style={{ fontSize: 13, color: "rgba(251,243,232,0.75)", marginTop: 6, lineHeight: 1.45 }}>
                    No tienes ingresos registrados este mes: esto es solo lo que llevas gastado, no un balance. Regístralos en Ingresos.
                  </div>
                )}
                {/* Lo que falta entrar va aparte y SIN sumarse: es el dato de
                    planificación, no lo que puede gastar hoy. */}
                {d.totalIncPendiente > 0 && (
                  <div style={{ fontSize: 13, color: "rgba(251,243,232,0.75)", marginTop: 6, lineHeight: 1.45 }}>
                    Con tus ingresos ya recibidos, menos lo que llevas gastado.
                    Te faltan entrar {fmt(d.totalIncPendiente)} este mes: cuando entren, este número sube.
                  </div>
                )}
                {d.totalDiariosUSD > 0 && (
                  <div style={{ fontSize: 13, color: "rgba(251,243,232,0.7)", marginTop: 6, lineHeight: 1.45 }}>
                    Gastaste además {fmtWith(d.totalDiariosUSD, "USD")} en dólares. No se suman acá: esa deuda se paga aparte, en dólares.
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, padding: "0 24px", marginBottom: 20, overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
              <div style={{ minWidth: 110, background: C.lime, borderRadius: 14, padding: "14px 12px", color: "#2B0A0F", flexShrink: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", opacity: 0.8 }}>Ingresos</div>
                {/* F22: el número grande es lo que YA entró. Lo que falta entrar
                    va debajo, visible pero aparte. */}
                <div style={{ fontSize: "clamp(14px, 4vw, 20px)", fontWeight: 900, marginTop: 4, whiteSpace: "nowrap", fontFamily: FONT_TITLE }}>{fmt(d.totalIncRecibido)}</div>
                {d.totalIncPendiente > 0 && (
                  <div style={{ fontSize: 11, fontWeight: 600, marginTop: 2, whiteSpace: "nowrap", opacity: 0.85 }}>+ {fmt(d.totalIncPendiente)} por entrar</div>
                )}
                {/* F24: dólares que no cambió a soles — nunca sumados al total */}
                {d.totalIncUSD > 0 && (
                  <div style={{ fontSize: 11, fontWeight: 600, marginTop: 2, whiteSpace: "nowrap", opacity: 0.85 }}>+ {fmtWith(d.totalIncUSD, "USD")} en dólares</div>
                )}
              </div>
              <div style={{ minWidth: 110, background: "#FBF3E8", borderRadius: 14, padding: "14px 12px", color: "#2B0A0F", flexShrink: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", opacity: 0.8 }}>Gastos Fijos</div>
                <div style={{ fontSize: "clamp(14px, 4vw, 20px)", fontWeight: 900, marginTop: 4, whiteSpace: "nowrap", fontFamily: FONT_TITLE }}>{fmt(d.totalFijosAll)}</div>
              </div>
              <div style={{ minWidth: 118, background: "#9DBBE3", borderRadius: 14, padding: "14px 12px", color: "#2B0A0F", flexShrink: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", opacity: 0.8 }}>Diarios</div>
                <div style={{ fontSize: "clamp(14px, 4vw, 20px)", fontWeight: 900, marginTop: 4, whiteSpace: "nowrap", fontFamily: FONT_TITLE }}>{fmt(d.totalDiarios)}</div>
                {/* F32: de dónde sale ese número, para que no parezca inflado sin motivo */}
                {d.totalPagosTC > 0 && (
                  <div style={{ fontSize: 11, fontWeight: 600, marginTop: 2, lineHeight: 1.3, opacity: 0.85 }}>incluye {fmt(d.totalPagosTC)} de pagos</div>
                )}

                {/* Los gastos en dólares no entran al total en soles (F10) */}
                {d.totalDiariosUSD > 0 && (
                  <div style={{ fontSize: 11, fontWeight: 600, marginTop: 2, whiteSpace: "nowrap", opacity: 0.85 }}>+ {fmtWith(d.totalDiariosUSD, "USD")}</div>
                )}
              </div>

            </div>
            {/* F33: lo consumido con tarjeta todavía no salió de su bolsillo.
                Va a lo ancho porque en el recuadro no entra y es lo que explica
                por qué "Diarios" no incluye sus compras con tarjeta. */}
            {d.totalConTarjeta > 0 && (
              <div style={{ padding: "0 24px", marginTop: -8, marginBottom: 18 }}>
                <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.5, background: "#fff", borderRadius: 12, padding: "11px 14px" }}>
                  Además compraste <strong style={{ color: C.black }}>{fmt(d.totalConTarjeta)}</strong> con tus tarjetas. Esa plata todavía no sale de tu bolsillo: cuenta como gasto el mes que pagues la tarjeta.
                </div>
              </div>
            )}
            <div style={{ padding: "0 24px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: C.muted, letterSpacing: 1.5, textTransform: "uppercase" }}>Registros del mes</div>
                {movimientos.length > 1 && (
                  <button
                    onClick={() => setOrdenRegistros(o => (o === "nuevo" ? "antiguo" : "nuevo"))}
                    title={ordenRegistros === "nuevo" ? "Mostrando primero los más nuevos" : "Mostrando primero los más antiguos"}
                    style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "#fff", border: "1.5px solid #E0DCD4", borderRadius: 20, padding: "5px 11px", fontSize: 11.5, fontWeight: 700, color: C.purple, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}
                  >
                    {ordenRegistros === "nuevo" ? "↓ Recientes" : "↑ Antiguos"}
                  </button>
                )}
              </div>
              {movimientos.length === 0 && <div style={{ ...cardStyle, textAlign: "center", color: C.muted, fontSize: 14, padding: 24 }}>Sin movimientos registrados</div>}
              {/* F22: los ingresos van en la misma lista que los gastos. Los que
                  todavía no entran salen marcados como pendientes, no como plata
                  que ya tiene. */}
              {movimientos.map(mov => mov.tipo === "pago-tc" ? (() => {
                const p = mov.p;
                const tc = (data.paymentMethods || []).find(m => m.id === p.cardId);
                const esUsd = (p.currency === "USD");
                return (
                <div key={"pago-" + p.id} style={{ ...cardStyle, background: "rgba(255,255,255,0.32)", boxShadow: "none", padding: "14px 16px", marginBottom: 10 }}>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <div style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(212,222,46,0.6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, marginRight: 14, flexShrink: 0 }}>💳</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 500, color: C.black }}>Pago a {tc ? tc.name : "tu tarjeta"}</div>
                      <div style={{ fontSize: 12, color: C.muted, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                        <span>{DAYS[mov.fecha.getDay()].toLowerCase().slice(0,3)}, {mov.fecha.getDate()} {MONTHS_SHORT[mov.fecha.getMonth()].toLowerCase()}.</span>
                        <span style={{ background: "rgba(212,222,46,0.6)", color: C.chocolate, borderRadius: 20, padding: "1px 8px", fontSize: 11, fontWeight: 700 }}>💳 Pago de tarjeta</span>
                      </div>
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: C.chocolate, marginRight: 8, whiteSpace: "nowrap" }}>
                      −{esUsd ? fmtWith(p.amount, "USD") : fmt(p.amount)}
                    </div>
                  </div>
                </div>
                ); })() : mov.tipo === "ingreso" ? (() => { const { i, pendiente, fecha } = mov; return (
                <div key={"inc-" + i.id} style={{ ...cardStyle, background: "rgba(255,255,255,0.32)", boxShadow: "none", padding: "14px 16px", marginBottom: 10, opacity: pendiente ? 0.75 : 1, border: pendiente ? "1.5px dashed #CFCABF" : undefined }}>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <div style={{ width: 40, height: 40, borderRadius: "50%", background: pendiente ? "rgba(255,255,255,0.5)" : "rgba(212,222,46,0.6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 800, color: pendiente ? C.muted : C.chocolate, marginRight: 14, flexShrink: 0 }}>
                      {fecha ? fecha.getDate() : "–"}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 500, color: C.black }}>{i.name}</div>
                      <div style={{ fontSize: 12, color: C.muted, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                        <span>
                          {fecha
                            ? <>{DAYS[fecha.getDay()].toLowerCase().slice(0,3)}, {fecha.getDate()} {MONTHS_SHORT[fecha.getMonth()].toLowerCase()}.</>
                            : "sin fecha"}
                        </span>
                        <span style={{ background: pendiente ? "rgba(255,255,255,0.5)" : "rgba(212,222,46,0.6)", color: pendiente ? C.muted : C.chocolate, borderRadius: 20, padding: "1px 8px", fontSize: 11, fontWeight: 700 }}>
                          {pendiente ? "⏳ Por entrar" : "💰 Ingreso"}
                        </span>
                      </div>
                    </div>
                    <div style={{ textAlign: "right", marginRight: 8 }}>
                      <div style={{ fontSize: 16, fontWeight: 700, color: pendiente ? C.muted : C.chocolate, whiteSpace: "nowrap" }}>
                        +{curOfIngreso(i) === "USD" ? fmtWith(i.amount, "USD") : fmt(i.amount)}
                      </div>
                      {/* F24: si vino en dólares, a cuánto lo cambió (o que sigue en dólares) */}
                      {curOfIngreso(i) === "USD" && (
                        <div style={{ fontSize: 10.5, color: C.muted, marginTop: 1, whiteSpace: "nowrap" }}>
                          {tasaDeIngreso(i) ? "TC " + tasaDeIngreso(i) + " = " + fmt(montoEnSoles(i)) : "sin cambiar"}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ); })() : (() => { const e = mov.e; const dt = new Date(e.date); return (
                <div key={e.id} style={{ ...cardStyle, background: "rgba(255,255,255,0.32)", boxShadow: "none", padding: "14px 16px", marginBottom: 10 }}>
                  {editExpId === e.id ? (
                    <div>
                      <input type="text" value={editExpDesc} onChange={ev => setEditExpDesc(ev.target.value)} placeholder="Descripcion" style={{ ...inputStyle, color: C.black, marginBottom: 8, fontSize: 14, padding: "8px 12px" }} />
                      <input type="number" value={editExpAmt} onChange={ev => setEditExpAmt(ev.target.value)} inputMode="decimal" placeholder="Monto" style={{ ...inputStyle, color: C.black, marginBottom: 8, fontSize: 14, padding: "8px 12px" }} />
                      <div style={{ marginBottom: 8 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: C.muted, marginBottom: 4 }}>Fecha</div>
                        <input type="date" value={editExpDate} onChange={ev => setEditExpDate(ev.target.value)} style={{ ...inputStyle, color: C.black, fontSize: 14, padding: "8px 12px" }} />
                      </div>
                      <div style={{ marginBottom: 10 }}>
                        <CategoryPicker
                          value={editExpCat !== undefined ? editExpCat : e.category}
                          onChange={setEditExpCat}
                          subValue={editExpSub !== undefined ? editExpSub : (e.subcategory || null)}
                          onSubChange={setEditExpSub}
                        />
                      </div>
                      <div style={{ marginBottom: 10 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: C.muted, marginBottom: 6 }}>Medio de pago</div>
                        <PaymentMethodPicker value={editExpPm !== undefined ? editExpPm : (e.paymentMethodId ?? null)} onChange={setEditExpPm} />
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => saveExpenseEdit(e.id)} style={{ flex: 1, padding: 10, borderRadius: 10, background: C.lime, color: C.chocolate, border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Guardar</button>
                        <button onClick={() => { setEditExpId(null); setEditExpDate(""); setEditExpCat(undefined); setEditExpSub(undefined); setEditExpPm(undefined); }} style={{ flex: 1, padding: 10, borderRadius: 10, background: "#E0DCD4", color: "#666", border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Cancelar</button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center" }}>
                      <div style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(212,222,46,0.6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 800, color: C.chocolate, marginRight: 14, flexShrink: 0 }}>{dt.getDate()}</div>
                      <div style={{ flex: 1, cursor: "pointer" }} onClick={() => setDetalleGasto(e)}>
                        <div style={{ fontSize: 15, fontWeight: 500, color: C.black }}>{e.description}</div>
                        <div style={{ fontSize: 12, color: C.muted, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                          <span>{DAYS[dt.getDay()].toLowerCase().slice(0,3)}, {dt.getDate()} {MONTHS_SHORT[dt.getMonth()].toLowerCase()}.</span>
                          {e.category && <span style={{ background: "rgba(212,222,46,0.6)", color: C.chocolate, borderRadius: 20, padding: "1px 8px", fontSize: 11, fontWeight: 600 }}>{e.category.emoji} {e.category.name}{e.subcategory ? " · " + e.subcategory.name : ""}</span>}
                          <PmChip dark pm={(data.paymentMethods || []).find(m => m.id === e.paymentMethodId)} />
                        </div>
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: C.chocolate, marginRight: 8 }}>-{curOf(e) === "USD" ? fmtWith(e.amount, "USD") : fmt(e.amount)}</div>
                      <button onClick={() => deleteExpense(e.id)} style={{ background: "rgba(43,10,15,0.1)", border: "none", borderRadius: 8, cursor: "pointer", padding: 8 }}><TrashIcon size={16} color="#fff" /></button>
                    </div>
                  )}
                </div>
              ); })())}
              {movimientos.some(m => m.tipo === "pago-tc") && (
                <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.45, padding: "2px 2px 6px" }}>
                  Tus gastos son la plata que <strong style={{ color: C.black }}>sale de tu bolsillo</strong>. Lo que compras con tarjeta no cuenta el día de la compra: cuenta cuando pagas la tarjeta, en la categoría “Pago de tarjeta”. Lo de efectivo y débito cuenta el mismo día.
                </div>
              )}
              {movimientos.some(m => m.tipo === "ingreso" && m.pendiente) && (
                <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.45, padding: "2px 2px 6px" }}>
                  Los ingresos con línea punteada todavía no entran: aparecen para que los tengas en cuenta, pero no se cuentan como plata que ya tienes. El día que les toca pasan a contar solos.
                </div>
              )}
            </div>
            </>
            )}
          </>
        )}
      </div>
    );
}
