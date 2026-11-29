import { OjoSaldos } from "../shared/OjoSaldos";
import { C, FONT_TITLE, inputStyle, usageColor, alTope } from "../../theme";
import { TrashIcon } from "../shared/icons";
import { getToday } from "../../lib/dates";
import { buildCatMap, isPEN, sumUSD, pagosComoGastos } from "../../state/selectors";
import { getCycleFor, getCycleSpend, getUpcomingTotal, getSharedUsage, curOf } from "../../lib/cycles";
import { tasaVigente } from "../../lib/fx";
import { fmtWith, tamanoQueCabe } from "../../lib/format";
import { plazoLabel } from "./ProximosPagos";
import { useStore } from "../../state/store";
import { PaymentMethodPicker, PmChip } from "../shared/PaymentMethodPicker";
import { CategoryPicker } from "../shared/CategoryPicker";
import { InboxBanner } from "../shared/InboxSheet";
import { agendaDePagos, parseFecha, proximaFechaDePago } from "../../lib/abonos";
import { renovacionesCercanas } from "../../lib/suscripciones";
import { mesQueViene } from "../../lib/proyeccion";
import { resumenDeCierre } from "../../lib/cierre";
import GraficoMes from "./GraficoMes";
import { resumenDeMes } from "../../lib/analisis";
import { estadoMeta, normalizaMeta } from "../../lib/meta";
import { useState } from "react";
import DetalleGasto from "../shared/DetalleGasto";
import { Segmentado } from "../shared/Segmentado";

// Un color plano por tarjeta, en orden. Sin degradados.
const ESTILOS_TARJETA = [
  { bg: "#2B0A0F", fg: "#FBF3E8", chip: "rgba(251,243,232,0.16)", barra: "#D4DE2E", boton: "#D4DE2E", botonTxt: "#2B0A0F" },
  { bg: "#D4DE2E", fg: "#2B0A0F", chip: "rgba(43,10,15,0.12)", barra: "#2B0A0F", boton: "#2B0A0F", botonTxt: "#D4DE2E" },
  { bg: "#9DBBE3", fg: "#2B0A0F", chip: "rgba(43,10,15,0.12)", barra: "#2B0A0F", boton: "#2B0A0F", botonTxt: "#9DBBE3" },
  { bg: "#FBF3E8", fg: "#2B0A0F", chip: "rgba(43,10,15,0.1)", barra: "#2B0A0F", boton: "#2B0A0F", botonTxt: "#FBF3E8" },
];

export default function Home({
  fmt, curMonth, todayTotal, todayTotalUSD, recentExp, budgetAlerts, fondoAlerts = [],
  inboxItems, setShowInbox,
  editExpId, setEditExpId, editExpDesc, setEditExpDesc, editExpAmt, setEditExpAmt,
  editExpDate, setEditExpDate, editExpCat, setEditExpCat, editExpSub, setEditExpSub, editExpPm, setEditExpPm,
  saveExpenseEdit, deleteExpense,
  setSelectedCatDetail, setShowNotifPanel, setSubScreen,
  fileInputRef, cameraInputRef, handleScanImage, onVerCierre,
}) {
  const data = useStore(s => s.data);
  const setTab = useStore(s => s.setTab);
  const setData = useStore(s => s.setData);
    const monthExps = data.expenses.filter(e => e.month === curMonth);
    // F89: el gráfico de arriba se puede ver de HOY o del MES. Los dos con el
    // mismo criterio de caja que Mi Mes: lo comprado con tarjeta no cuenta hasta
    // que se paga la tarjeta, y el pago entra como su propia categoría (F35).
    const [tarjetaActiva, setTarjetaActiva] = useState(0);
    const [detalleGasto, setDetalleGasto] = useState(null); // F126: modalcito con el detalle de un gasto
    const [periodo, setPeriodo] = useState(() => {
      try { return localStorage.getItem("qori-home-periodo") === "mes" ? "mes" : "hoy"; } catch (e) { return "hoy"; }
    });
    const elegirPeriodo = (p) => { setPeriodo(p); try { localStorage.setItem("qori-home-periodo", p); } catch (e) {} };
    const idsCredito = new Set((data.paymentMethods || []).filter(m => m && m.type === "credito").map(m => m.id));
    const sinTarjeta = (e) => isPEN(e) && !idsCredito.has(e.paymentMethodId);
    const hoyStr = new Date().toDateString();
    const esHoy = (e) => e && e.date && new Date(e.date).toDateString() === hoyStr;
    const itemsMes = [...monthExps.filter(sinTarjeta), ...pagosComoGastos(data, curMonth).filter(isPEN)];
    const itemsHoy = [...data.expenses.filter(e => esHoy(e) && sinTarjeta(e)), ...pagosComoGastos(data).filter(e => esHoy(e) && isPEN(e))];
    const verMes = periodo === "mes";
    const topCats = buildCatMap(verMes ? itemsMes : itemsHoy).slice(0, 5);
    const totalMes = itemsMes.reduce((t, e) => t + (Number(e.amount) || 0), 0);
    const monthUSD = sumUSD(monthExps); // los dólares no se suman a los soles
    const totalGrande = verMes ? totalMes : todayTotal;
    const usdGrande = verMes ? monthUSD : todayTotalUSD;
    const maxCat = topCats[0]?.amount || 1;
    const creditCards = (data.paymentMethods || []).filter(m => m.type === "credito" && !m.archived);

    return (
      <div style={{ flex: 1, background: "#B9A8F5", minHeight: "100vh", display: "flex", flexDirection: "column", paddingBottom: 88 }}>
        {detalleGasto && <DetalleGasto gasto={detalleGasto} data={data} fmt={fmt} onClose={() => setDetalleGasto(null)} onEditar={() => { const e = detalleGasto; setDetalleGasto(null); setEditExpId(e.id); setEditExpDesc(e.description); setEditExpAmt(String(e.amount)); setEditExpDate(new Date(e.date).toISOString().split("T")[0]); }} onEliminar={() => { const id = detalleGasto.id; setDetalleGasto(null); deleteExpense(id); }} />}
        {/* Header */}
        <div style={{ padding: "52px 28px 0", display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(43,10,15,0.72)", letterSpacing: 1.5, marginBottom: 6 }}>{getToday()}</div>
            <h1 style={{ fontSize: 36, fontWeight: 900, color: C.chocolate, margin: 0, fontStyle: "italic", letterSpacing: -1, fontFamily: FONT_TITLE }}>Hola, {data.userName || "👋"}.</h1>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <OjoSaldos />
          <button onClick={() => setShowNotifPanel(true)} style={{ position: "relative", width: 40, height: 40, borderRadius: "50%", background: "rgba(255,255,255,0.15)", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 6 }}>
            <svg width={21} height={21} viewBox="0 0 24 24" fill="#2B0A0F"><path d="M12 2a6 6 0 0 0-6 6c0 6-2.5 7.5-2.5 8.5 0 .8.7 1.5 1.5 1.5h14c.8 0 1.5-.7 1.5-1.5 0-1-2.5-2.5-2.5-8.5a6 6 0 0 0-6-6z"/><path d="M9.7 19.6a2.4 2.4 0 0 0 4.6 0z"/></svg>
            {budgetAlerts.length + fondoAlerts.length > 0 && (
              <div style={{ position: "absolute", top: 4, right: 4, width: 14, height: 14, borderRadius: "50%", background: C.orange, border: "2px solid #B9A8F5", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 8, fontWeight: 900, color: C.chocolate }}>{budgetAlerts.length + fondoAlerts.length}</div>
            )}
          </button>
          </div>
        </div>
        {/* F89: Hoy / Este mes */}
        <Segmentado opciones={[{ id: "hoy", label: "Hoy" }, { id: "mes", label: "Este mes" }]} valor={periodo} onChange={elegirPeriodo} style={{ margin: "14px 20px 0" }} />
        {/* Total del período elegido */}
        <div style={{ textAlign: "center", padding: "20px 0 8px" }}>
          <div style={{ fontSize: 11, color: "rgba(43,10,15,0.72)", fontWeight: 700, letterSpacing: 1.5, marginBottom: 4 }}>{verMes ? "ESTE MES GASTASTE" : "HOY GASTASTE"}</div>
          <div style={{ fontSize: tamanoQueCabe(fmt(totalGrande), 330, 48, 22), fontWeight: 900, color: C.chocolate, letterSpacing: -2, fontFamily: FONT_TITLE, whiteSpace: "nowrap" }}>{fmt(totalGrande)}</div>
          {/* Los dólares no se suman a los soles: van como línea aparte (F10) */}
          {usdGrande > 0 && (
            <div style={{ fontSize: 13, fontWeight: 600, color: "rgba(43,10,15,0.65)", marginTop: 2 }}>+ {fmtWith(usdGrande, "USD")} en dólares</div>
          )}
        </div>
        {/* Bar chart */}
        {/* F110: Este mes = línea día a día (interactiva). Hoy = filas horizontales
            con ícono y línea (una por categoría). */}
        {verMes ? (
          itemsMes.length > 0 ? (
            <>
              <GraficoMes items={itemsMes} hoy={new Date()} fmt={fmt} />
              {/* F116: la meta de ahorro, en el Inicio. Solo en "Este mes". */}
              {(() => {
                const metaPct = normalizaMeta(data.metaAhorroPct);
                const r = resumenDeMes(data, 0);
                const e = estadoMeta(r.ingresos, r.ahorro, metaPct);
                const abrir = () => onVerCierre && onVerCierre(0);
                if (metaPct === null) {
                  return (
                    <div onClick={abrir} style={{ margin: "14px 20px 0", display: "flex", justifyContent: "center", cursor: "pointer" }}>
                      <span style={{ background: "rgba(255,255,255,0.45)", borderRadius: 16, padding: "7px 14px", fontSize: 12.5, fontWeight: 800, color: C.chocolate }}>🎯 Ponte una meta de ahorro ›</span>
                    </div>
                  );
                }
                if (!e) return null; // con meta pero sin ingresos este mes no hay nada que comparar
                const avance = Math.min(100, Math.max(0, Math.round((r.ahorro / e.metaMonto) * 100)));
                return (
                  <div onClick={abrir} style={{ margin: "14px 20px 0", background: "rgba(255,255,255,0.32)", borderRadius: 16, padding: "10px 14px", cursor: "pointer" }}>
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", color: C.muted }}>🎯 Meta de ahorro · {e.metaPct}%</span>
                      <span style={{ fontSize: 12.5, fontWeight: 800, color: C.chocolate, whiteSpace: "nowrap" }}>{e.cumple ? "¡Cumplida! ✅" : "Te faltan " + fmt(e.falta)}</span>
                    </div>
                    <div style={{ height: 8, borderRadius: 4, background: "rgba(43,10,15,0.15)", marginTop: 8, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: avance + "%", borderRadius: 4, background: e.cumple ? C.chocolate : "#FF8A4C", transition: "width 0.4s" }} />
                    </div>
                  </div>
                );
              })()}
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "24px 28px 0" }}>
              <div style={{ fontSize: 14, color: "rgba(43,10,15,0.72)", lineHeight: 1.6 }}>Toca <strong style={{ color: C.chocolate }}>+</strong> para registrar tu primer gasto</div>
            </div>
          )
        ) : topCats.length > 0 ? (
          <div style={{ margin: "8px 20px 0", padding: "8px 4px 4px" }}>
            {/* Hoy: categorías en horizontal, solo ícono y línea. Cada una es una
                fila que usa todo el ancho; tocar una abre su detalle. */}
            {topCats.map((cat, i) => {
              const ancho = Math.max(Math.round((cat.amount / maxCat) * 100), 4);
              return (
                <div key={cat.name} onClick={() => setSelectedCatDetail(cat)} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12, cursor: "pointer" }}>
                  <div style={{ fontSize: 22, width: 30, textAlign: "center", flexShrink: 0 }}>{cat.emoji}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ height: 12, background: "rgba(43,10,15,0.15)", borderRadius: 6, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: ancho + "%", borderRadius: 6, background: i === 0 ? C.chocolate : C.lime, boxShadow: i === 0 ? "none" : "inset 0 0 0 1px rgba(43,10,15,0.3)", transition: "width 0.4s ease" }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "24px 28px 0" }}>
            <div style={{ fontSize: 14, color: "rgba(43,10,15,0.72)", lineHeight: 1.6 }}>Toca <strong style={{ color: C.chocolate }}>+</strong> para registrar tu primer gasto</div>
          </div>
        )}
        {/* Bandeja (F8): compras de Apple Pay esperando categoría. Solo aparece
            si hay pendientes — con la bandeja vacía Inicio queda igual que antes. */}
        <InboxBanner
          items={inboxItems}
          total={(inboxItems || []).reduce((s, i) => s + i.amount, 0)}
          onOpen={() => setShowInbox(true)}
          fmt={fmt}
        />
        {/* F54: el aviso de vencimiento. Ella lo pidió: "un día antes del mínimo
            del BBVA y Ripley, BCP, me puedes avisar". Va acá arriba y no en una
            pantalla aparte, porque un aviso que hay que ir a buscar no es un aviso.
            Usa las fechas que ella copió del banco, no el cálculo del ciclo. */}
        {(() => {
          const porVencer = agendaDePagos(data.paymentMethods, new Date(), data.cardPayments)
            .filter(x => x.dias !== null && x.dias <= 3 && !x.cubierto && (x.restaMinPEN > 0 || x.restaMinUSD > 0));
          if (porVencer.length === 0) return null;
          const urge = porVencer.some(x => x.dias <= 1);
          const cuando = (d) => d < 0 ? "venció hace " + Math.abs(d) + (Math.abs(d) === 1 ? " día" : " días")
            : d === 0 ? "vence HOY" : d === 1 ? "vence mañana" : "vence en " + d + " días";
          return (
            <div style={{ padding: "18px 20px 0" }}>
              <div onClick={() => setSubScreen("abonos")} style={{ background: urge ? C.red : C.orange, borderRadius: 16, padding: "13px 15px", cursor: "pointer", boxShadow: "0 3px 14px rgba(0,0,0,0.18)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(43,10,15,0.75)", letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 6 }}>
                  {porVencer.length === 1 ? "Pago mínimo por vencer" : "Pagos mínimos por vencer"}
                </div>
                {porVencer.map(x => (
                  <div key={x.card.id} style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, padding: "3px 0" }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: C.chocolate, minWidth: 0 }}>
                      {x.card.name} <span style={{ fontWeight: 600, opacity: 0.85 }}>· {cuando(x.dias)}</span>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: C.chocolate, whiteSpace: "nowrap" }}>
                      {x.restaMinPEN > 0 ? fmt(x.restaMinPEN) : null}
                      {x.restaMinPEN > 0 && x.restaMinUSD > 0 ? " + " : null}
                      {x.restaMinUSD > 0 ? fmtWith(x.restaMinUSD, "USD") : null}
                      {x.pagadoPEN > 0 || x.pagadoUSD > 0 ? <span style={{ fontWeight: 600, opacity: 0.8 }}> (te falta)</span> : null}
                    </div>
                  </div>
                ))}
                <div style={{ fontSize: 12, color: "rgba(43,10,15,0.8)", marginTop: 6 }}>{porVencer.some(x => x.repetida) ? "El monto es el del mes pasado: actualízalo cuando salga tu estado ›" : "Toca para ver cuánto puedes abonar ›"}</div>
              </div>
            </div>
          );
        })()}

        {/* F82: una suscripción anual que se renueva esta semana. Se olvidan: once
            meses sin cobrar y de golpe aparece el cargo. */}
        {(() => {
          const renuevan = renovacionesCercanas(data.suscripciones, new Date());
          if (renuevan.length === 0) return null;
          const cuando = (d) => d === 0 ? "hoy" : d === 1 ? "mañana" : "en " + d + " días";
          return (
            <div style={{ padding: "14px 20px 0" }}>
              <div onClick={() => setSubScreen("suscripciones")} style={{ background: C.lime, borderRadius: 16, padding: "13px 15px", cursor: "pointer" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(43,10,15,0.75)", letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 6 }}>
                  {renuevan.length === 1 ? "Se renueva una suscripción anual" : "Se renuevan suscripciones anuales"}
                </div>
                {renuevan.map(x => (
                  <div key={x.id} style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, padding: "3px 0" }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: C.chocolate, minWidth: 0 }}>
                      {x.nombre} <span style={{ fontWeight: 600, opacity: 0.85 }}>· te cobran {cuando(x.dias)}</span>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: C.chocolate, whiteSpace: "nowrap" }}>{fmtWith(x.monto, x.currency === "USD" ? "USD" : "PEN")}</div>
                  </div>
                ))}
                <div style={{ fontSize: 12, color: "rgba(43,10,15,0.8)", marginTop: 6 }}>¿La sigues usando? Toca para cancelarla a tiempo ›</div>
              </div>
            </div>
          );
        })()}

        {/* F109: cómo te fue el mes que acaba de cerrar. Se ofrece los primeros días
            del mes y se descarta una vez. */}
        {(() => {
          const c = resumenDeCierre(data, new Date());
          if (!c) return null;
          const mesNombre = c.label.split(" ")[0].toLowerCase();
          const m = c.mes;
          return (
            <div style={{ padding: "14px 20px 0" }}>
              <div style={{ background: C.lime, borderRadius: 16, padding: "14px 16px", color: C.chocolate, position: "relative" }}>
                <button onClick={() => setData(p => ({ ...p, cierreVisto: c.label }))} aria-label="Cerrar" style={{ position: "absolute", top: 8, right: 8, width: 30, height: 30, borderRadius: "50%", border: "none", background: "rgba(43,10,15,0.1)", color: C.chocolate, fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>×</button>
                <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(43,10,15,0.75)", letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 6, paddingRight: 30 }}>Así te fue en {mesNombre}</div>
                <div style={{ fontFamily: FONT_TITLE, fontSize: 22, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.2 }}>
                  {m.pct === null ? "Gastaste " + fmt(m.gastos) : m.ahorro >= 0 ? "Ahorraste " + m.pct + "% (" + fmt(m.ahorro) + ")" : "Gastaste " + fmt(-m.ahorro) + " más de lo que entró"}
                </div>
                {c.meta && (
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>
                    {c.meta.cumple ? "✅ Cumpliste tu meta de " + c.meta.metaPct + "%" : "Te faltaron " + fmt(c.meta.falta) + " para tu meta de " + c.meta.metaPct + "%"}
                  </div>
                )}
                {c.comparacion && (
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    {c.comparacion.nombre} {c.comparacion.sube ? "subió " : "bajó "}<strong>{c.comparacion.pct}%</strong> frente al mes anterior
                  </div>
                )}
                <button onClick={() => onVerCierre && onVerCierre(-1)} style={{ marginTop: 10, border: "none", background: C.chocolate, color: C.lime, borderRadius: 14, padding: "8px 14px", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }}>Ver el análisis de {mesNombre} ›</button>
              </div>
            </div>
          );
        })()}

        {/* Próximos pagos (F6): lo primero que ve si tiene TC — cuánto vence y cuándo */}
        {creditCards.length > 0 && (() => {
          // Soles y dólares van separados (F10): el resumen de Inicio muestra los soles
          // y, si hay deuda en dólares, la agrega como línea aparte (nunca sumada).
          const upcoming = getUpcomingTotal(data.paymentMethods, data.expenses, data.cardPayments, new Date(), data.cardStatements);
          const { total30, items } = upcoming.PEN;
          const usd30 = upcoming.USD.total30;
          // F41: "el más cercano vence en 4 días" no responde la pregunta que ella
          // se hace, que es CUÁL pagar primero. Se busca entre las dos monedas
          // —la que vence antes puede ser la deuda en dólares— y se nombra.
          const todos = [...items, ...upcoming.USD.items];
          const proximo = todos
            .filter(i => i.status === "por-vencer")
            .sort((a, b) => a.dueDate - b.dueDate)[0];
          // F23: con deuda viva pero sin estado de cuenta no se sabe cuánto vence.
          // Decir "estás al día" ahí sería mentir.
          const sinDato = !proximo && todos.some(i => i.status === "sin-dato");
          // F107: sin nada por pagar la tarjeta no aparece (antes decía "estás al
          // día"). Con algo por pagar, o con deuda sin estado de cuenta, sí.
          if (!proximo && !sinDato && !(total30 > 0) && !(usd30 > 0)) return null;
          // F115: en "Hoy" no se muestra; vive solo en "Este mes".
          if (!verMes) return null;
          return (
            <div style={{ padding: "18px 20px 0" }}>
              <div onClick={() => setSubScreen("proximos-pagos")} style={{ background: "#fff", borderRadius: 18, padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 12, boxShadow: "0 4px 18px rgba(0,0,0,0.18)" }}>
                <div style={{ width: 44, height: 44, borderRadius: 13, background: proximo ? "#FDEDE0" : (sinDato ? "#FDEDE0" : C.purpleSoft), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>{proximo ? "📅" : (sinDato ? "🧾" : "✅")}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: 1.2, textTransform: "uppercase" }}>Próximos pagos</div>
                  <div style={{ fontFamily: FONT_TITLE, fontSize: 24, fontWeight: 900, color: C.black, letterSpacing: -0.8, lineHeight: 1.2 }}>{fmt(total30)}</div>
                  {usd30 > 0 && (
                    <div style={{ fontSize: 12, color: C.muted, fontWeight: 600, marginTop: 1 }}>+ {fmtWith(usd30, "USD")} en dólares</div>
                  )}
                  {/* Primero la tarjeta que toca pagar, con su nombre: es la
                      pregunta real ("¿cuál pago primero?"). El monto va con su
                      propia moneda, que puede no ser la del total de arriba. */}
                  <div style={{ fontSize: 12, color: proximo || sinDato ? C.orange : C.green, fontWeight: 600, marginTop: 2, lineHeight: 1.4 }}>
                    {proximo
                      ? <>Paga primero <strong style={{ color: C.black }}>{proximo.card.name}</strong>: {fmtWith(proximo.amount, proximo.currency)}, {plazoLabel(proximo.days)}</>
                      : sinDato
                        ? "Falta tu estado de cuenta para saber cuánto vence"
                        : "Estás al día con tus tarjetas"}
                  </div>
                  {/* F104: y lo que ya compraste con tarjeta, que vence después de eso. */}
                  {(() => { const v = mesQueViene(data.paymentMethods, data.expenses, new Date()).PEN; return v.total > 0 ? (
                    <div style={{ fontSize: 12, color: C.muted, fontWeight: 600, marginTop: 4 }}>El mes que viene ya van <strong style={{ color: C.black }}>{fmt(v.total)}</strong> más</div>
                  ) : null; })()}
                </div>
                <div style={{ fontSize: 22, color: C.muted, flexShrink: 0 }}>›</div>
              </div>
            </div>
          );
        })()}
        {/* F98: tus tarjetas, cada una con forma de tarjeta y su color plano. Se
            deslizan de lado y la siguiente asoma por el borde. El número grande es
            el DISPONIBLE, que es lo que se mira antes de gastar. */}
        {creditCards.length > 0 && (
          <div style={{ padding: "10px 0 0" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: C.muted }}>Tus tarjetas</div>
              <button onClick={() => setSubScreen("medios-pago")} style={{ border: "none", background: "#FBF3E8", borderRadius: 16, padding: "7px 13px", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800, color: C.chocolate, cursor: "pointer" }}>+ Nueva tarjeta</button>
            </div>
            {/* `scrollPaddingLeft` hace que al soltar el deslizamiento la tarjeta
                quede a los mismos 20px que el resto, en vez de pegada al borde. */}
            <div onScroll={(e) => { const el = e.currentTarget; const i = Math.round(el.scrollLeft / (306 + 12)); if (i !== tarjetaActiva) setTarjetaActiva(Math.min(i, creditCards.length - 1)); }}
              style={{ display: "flex", gap: 12, overflowX: "auto", padding: "2px 20px 4px", scrollPaddingLeft: 20, WebkitOverflowScrolling: "touch", scrollSnapType: "x mandatory" }}>
              {creditCards.map((card, idx) => {
                const cycle = getCycleFor(card, new Date());
                // F18: la línea es una sola. Lo consumido en dólares ocupa esa misma
                // línea, convertido a soles, así que el disponible los cuenta juntos.
                const vigente = tasaVigente(card, data);
                const uso = getSharedUsage(card, data.expenses, data.cardPayments, vigente && vigente.tasa);
                const { available, pct } = uso;
                const e = ESTILOS_TARJETA[idx % ESTILOS_TARJETA.length];
                // F42: al 90% o más la tarjeta está a nada de sobregirarse. Tiene
                // que verse distinta —no igual que un uso alto pero tranquilo—.
                const critica = alTope(pct);
                const venc = proximaFechaDePago(card, new Date());
                const dispTxt = fmt(available);
                return (
                  <div key={card.id} onClick={() => setSubScreen("card-" + card.id)}
                    style={{ position: "relative", flex: "0 0 306px", height: 192, borderRadius: 22, padding: "16px 18px", scrollSnapAlign: "start", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "space-between", cursor: "pointer", background: e.bg, color: e.fg, boxShadow: critica ? "0 0 0 3px " + C.red : "none" }}>
                    {/* adornos planos, solo para que parezca tarjeta */}
                    <div style={{ position: "absolute", width: 190, height: 190, borderRadius: "50%", background: e.fg, opacity: 0.07, right: -60, top: -70, pointerEvents: "none" }} />
                    <div style={{ position: "absolute", width: 130, height: 130, borderRadius: "50%", background: e.fg, opacity: 0.07, right: 40, bottom: -80, pointerEvents: "none" }} />
                    <div style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{card.name}</div>
                        {card.ultimos4 ? <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.7, letterSpacing: 1, marginTop: 3 }}>•••• {card.ultimos4}</div> : null}
                      </div>
                      {venc ? <span style={{ background: e.chip, borderRadius: 12, padding: "4px 10px", fontSize: 11, fontWeight: 800, whiteSpace: "nowrap" }}>Vence {venc.fecha.toLocaleDateString("es-PE", { day: "numeric", month: "short" }).replace(".", "")}</span> : null}
                    </div>
                    <div style={{ position: "relative" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase", opacity: 0.7 }}>{critica ? "Te queda" : "Disponible"}</span>
                        {uso.tieneUsd ? <span style={{ fontSize: 11, fontWeight: 800, opacity: 0.85, whiteSpace: "nowrap" }}>debes {fmtWith(uso.balanceUSD, "USD")}</span> : null}
                      </div>
                      <div style={{ fontFamily: FONT_TITLE, fontWeight: 800, fontSize: tamanoQueCabe(dispTxt, 268, 30, 18), letterSpacing: -1, lineHeight: 1.1, whiteSpace: "nowrap" }}>{dispTxt}</div>
                      <div style={{ height: 6, borderRadius: 3, background: e.fg, opacity: 0.2, marginTop: 8 }} />
                      <div style={{ height: 6, borderRadius: 3, background: e.barra, marginTop: -6, width: Math.min(Math.max(Math.round(pct), pct > 0 ? 2 : 0), 100) + "%", position: "relative" }} />
                    </div>
                    <div style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 11.5, fontWeight: 700 }}>
                      <span style={{ whiteSpace: "nowrap" }}>{critica ? "⚠️ Casi sin línea · " : ""}{Math.round(pct)}% usado · día {cycle.dayOfCycle}/{cycle.totalDays}</span>
                      <span style={{ background: e.boton, color: e.botonTxt, borderRadius: 14, padding: "7px 12px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}>Detalles ›</span>
                    </div>
                  </div>
                );
              })}
            </div>
            {creditCards.length > 1 && (
              <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 12 }}>
                {creditCards.map((c, i) => <i key={c.id} style={{ display: "block", height: 7, borderRadius: 4, width: i === tarjetaActiva ? 20 : 7, background: i === tarjetaActiva ? C.chocolate : "rgba(43,10,15,0.25)", transition: "all 0.2s" }} />)}
              </div>
            )}
          </div>
        )}
        {/* Recent expenses */}
        <div style={{ padding: "20px 20px 0", flex: 1 }}>
          {recentExp.length > 0 && (
            <>
              <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(43,10,15,0.72)", letterSpacing: 1.5, marginBottom: 10 }}>ÚLTIMOS MOVIMIENTOS</div>
              {recentExp.map(mov => mov.tipo === "pago-tc" ? (() => {
                const p = mov.p;
                const tc = (data.paymentMethods || []).find(m => m.id === p.cardId);
                return (
                  <div key={"pago-" + p.id} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 14, padding: "12px 16px", marginBottom: 8 }}>
                    <div style={{ display: "flex", alignItems: "center" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 500, color: "rgba(43,10,15,0.9)" }}>Pago a {tc ? tc.name : "tu tarjeta"}</div>
                        <div style={{ fontSize: 12, color: "rgba(43,10,15,0.72)", marginTop: 2 }}>
                          💳 Pago de tarjeta · {mov.fecha.toLocaleDateString("es-PE", { day: "numeric", month: "short" })}
                        </div>
                      </div>
                      <span style={{ fontSize: 16, fontWeight: 600, color: "rgba(43,10,15,0.75)", marginRight: 10, whiteSpace: "nowrap" }}>
                        −{p.currency === "USD" ? fmtWith(p.amount, "USD") : fmt(p.amount)}
                      </span>
                    </div>
                  </div>
                );
              })() : (() => { const e = mov.e; return (
                <div key={e.id} style={{ background: "rgba(255,255,255,0.32)", borderRadius: 14, padding: "12px 16px", marginBottom: 8 }}>
                  {editExpId === e.id ? (
                    <div>
                      <input type="text" value={editExpDesc} onChange={ev => setEditExpDesc(ev.target.value)} placeholder="Descripción" style={{ ...inputStyle, color: C.black, marginBottom: 8, fontSize: 14, padding: "8px 12px" }} />
                      <input type="number" value={editExpAmt} onChange={ev => setEditExpAmt(ev.target.value)} inputMode="decimal" placeholder="Monto" style={{ ...inputStyle, color: C.black, marginBottom: 8, fontSize: 14, padding: "8px 12px" }} />
                      <div style={{ marginBottom: 8 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "rgba(43,10,15,0.72)", marginBottom: 4 }}>Fecha</div>
                        <input type="date" value={editExpDate} onChange={ev => setEditExpDate(ev.target.value)} style={{ ...inputStyle, color: C.black, fontSize: 14, padding: "8px 12px" }} />
                      </div>
                      <div style={{ marginBottom: 10 }}>
                        <CategoryPicker
                          dark
                          value={editExpCat !== undefined ? editExpCat : e.category}
                          onChange={setEditExpCat}
                          subValue={editExpSub !== undefined ? editExpSub : (e.subcategory || null)}
                          onSubChange={setEditExpSub}
                        />
                      </div>
                      <div style={{ marginBottom: 10 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "rgba(43,10,15,0.72)", marginBottom: 6 }}>Medio de pago</div>
                        <PaymentMethodPicker dark value={editExpPm !== undefined ? editExpPm : (e.paymentMethodId ?? null)} onChange={setEditExpPm} />
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => saveExpenseEdit(e.id)} style={{ flex: 1, padding: 10, borderRadius: 10, background: "#fff", color: C.green, border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Guardar</button>
                        <button onClick={() => { setEditExpId(null); setEditExpDesc(""); setEditExpAmt(""); setEditExpDate(""); setEditExpCat(undefined); setEditExpSub(undefined); setEditExpPm(undefined); }} style={{ flex: 1, padding: 10, borderRadius: 10, background: "rgba(255,255,255,0.2)", color: C.chocolate, border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Cancelar</button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center" }}>
                      <div style={{ flex: 1, cursor: "pointer" }} onClick={() => setDetalleGasto(e)}>
                        <div style={{ fontSize: 15, fontWeight: 500, color: "rgba(43,10,15,0.9)" }}>{e.description}</div>
                        <div style={{ fontSize: 12, color: "rgba(43,10,15,0.72)", marginTop: 2, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <span>{e.category ? `${e.category.emoji} ${e.category.name}${e.subcategory ? " · " + e.subcategory.name : ""} · ` : ""}{new Date(e.date).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}</span>
                          <PmChip dark pm={(data.paymentMethods || []).find(m => m.id === e.paymentMethodId)} />
                        </div>
                      </div>
                      <span style={{ fontSize: 16, fontWeight: 600, color: "rgba(43,10,15,0.9)", marginRight: 10 }}>-{curOf(e) === "USD" ? fmtWith(e.amount, "USD") : fmt(e.amount)}</span>
                      <button onClick={() => deleteExpense(e.id)} style={{ background: "rgba(43,10,15,0.1)", border: "none", borderRadius: 8, padding: 8, cursor: "pointer" }}><TrashIcon size={16} color="#fff" /></button>
                    </div>
                  )}
                </div>
              ); })())}
              {data.expenses.length > 10 && (
                <button onClick={() => setTab("month")} style={{ width: "100%", padding: "12px 0", marginTop: 4, background: "rgba(255,255,255,0.12)", border: "none", borderRadius: 14, color: C.chocolate, fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", letterSpacing: 0.2 }}>Ver más →</button>
              )}
            </>
          )}
        </div>
        {/* Hidden file inputs for scan */}
        <input ref={fileInputRef} type="file" accept=".jpg,.jpeg,.png,.heic,.webp" onChange={(e) => { handleScanImage(e); }} style={{ display: "none" }} />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={(e) => { handleScanImage(e); }} style={{ display: "none" }} />
      </div>
    );
}
