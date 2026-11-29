import { getMonthData } from "../state/selectors";
import { getMonthLabel } from "./dates";
import { curOf } from "./cycles";
import { fechaEfectiva, esRecibido, curOfIngreso } from "./ingresos";
import { categoriasDeConsumo, mesesConDatos } from "./analisis";
import { construyeXlsx } from "./xlsx";

// F127: exportar un mes (o todo un año) a Excel.
//
// Misma lógica de Balance, para que el archivo cuadre con la pantalla:
//  · una compra con tarjeta NO cuenta como gasto el día que se hace, cuenta cuando
//    se paga la tarjeta (por eso van las dos filas, marcadas);
//  · soles y dólares nunca se suman: cada uno en su columna;
//  · un ingreso que todavía no entra va marcado "No", no como plata que ya tienes.
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (x) => { const n = Number(x); return Number.isFinite(n) ? n : 0; };

const ENCABEZADO = ["Fecha", "Tipo", "Descripción", "Categoría", "Subcategoría", "Medio de pago", "Moneda", "Monto", "Cuenta en el balance"];
const ANCHOS = [12, 18, 34, 20, 18, 22, 9, 13, 34];

// Las filas de movimientos de un mes (offset 0 = este mes, -1 = el anterior…).
export function movimientosDelMes(data, offset) {
  const md = getMonthData(data, offset);
  const mk = getMonthLabel(offset);
  const pms = data.paymentMethods || [];
  const nombrePm = (id) => (pms.find(m => m.id === id) || {}).name || "";
  const esCredito = (id) => { const m = pms.find(x => x.id === id); return !!m && m.type === "credito"; };
  const filas = [];

  md.exps.forEach(e => {
    const tarjeta = esCredito(e.paymentMethodId);
    filas.push({
      fecha: new Date(e.date), tipo: tarjeta ? "Compra con tarjeta" : "Gasto",
      desc: e.description || "Gasto", cat: e.category ? e.category.name : "Sin categoría", sub: e.subcategory ? e.subcategory.name : "",
      pm: nombrePm(e.paymentMethodId), moneda: curOf(e), monto: -r2(e.amount),
      cuenta: tarjeta ? "No: cuenta cuando pagas la tarjeta" : "Sí",
    });
  });
  (data.fixed || []).filter(f => f.month === mk).forEach(f => {
    filas.push({ fecha: null, tipo: "Gasto fijo", desc: f.name || "Gasto fijo", cat: "", sub: "", pm: "", moneda: "PEN", monto: -r2(f.amount), cuenta: f.paid ? "Sí" : "No: todavía sin pagar" });
  });
  md.pagosTC.forEach(p => {
    const tarjeta = nombrePm(p.cardId);
    filas.push({ fecha: new Date(p.date), tipo: "Pago de tarjeta", desc: "Pago a " + (tarjeta || "tarjeta"), cat: "Pago de tarjeta", sub: "", pm: tarjeta, moneda: curOf(p), monto: -r2(p.amount), cuenta: "Sí" });
  });
  md.ingresos.forEach(i => {
    if (num(i.amount) <= 0) return; // las plantillas sin monto no son movimientos
    const f = fechaEfectiva(i);
    filas.push({ fecha: f ? new Date(f) : null, tipo: "Ingreso", desc: i.name || "Ingreso", cat: i.category ? i.category.name || "" : "", sub: "", pm: "", moneda: curOfIngreso(i), monto: r2(i.amount), cuenta: esRecibido(i) ? "Sí" : "No: todavía no entra" });
  });
  // Por fecha; los que no tienen fecha, al final.
  return filas.sort((a, b) => {
    if (!a.fecha && !b.fecha) return 0;
    if (!a.fecha) return 1;
    if (!b.fecha) return -1;
    return a.fecha - b.fecha;
  });
}

const aCelda = (f) => [f.fecha ? { fecha: f.fecha } : "", f.tipo, f.desc, f.cat, f.sub, f.pm, f.moneda, f.monto, f.cuenta];

function filasMovimientos(movs) {
  return [ENCABEZADO, ...movs.map(aCelda)];
}

const negrita = (t) => ({ t, negrita: true });
const nb = (n) => ({ n: r2(n), negrita: true });

// Una fila del resumen por mes.
function resumenDeUnMes(data, offset) {
  const md = getMonthData(data, offset);
  return {
    ingresos: md.totalIncRecibido, porEntrar: md.totalIncPendiente, gastos: md.totalDiarios + md.totalFijos,
    pagosTC: md.totalPagosTC, balance: md.balanceHoy, conTarjeta: md.totalConTarjeta,
    gastoUSD: md.totalDiariosUSD, pagosUSD: md.totalPagosTCUSD, ingresosUSD: md.totalIncRecibidoUSD,
  };
}

function filasCategorias(data, offsets) {
  const cats = categoriasDeConsumo(data, offsets);
  const total = cats.reduce((s, c) => s + c.amount, 0);
  return [
    ["En qué gastas (soles, por fecha de compra)", "", ""].map((x, i) => i === 0 ? negrita(x) : x),
    ["Categoría", "Monto", "% del total"].map(negrita),
    ...cats.map(c => [c.name, r2(c.amount), total > 0 ? Math.round(c.amount / total * 1000) / 10 + "%" : ""]),
    [negrita("Total"), nb(total), ""],
  ];
}

// ── Un mes ───────────────────────────────────────────────────────────────────
export function hojasDeMes(data, offset) {
  const label = getMonthLabel(offset);
  const s = resumenDeUnMes(data, offset);
  const resumen = [
    [negrita("Resumen de " + label), ""],
    ["Ingresos recibidos (S/)", r2(s.ingresos)],
    ["Ingresos que todavía no entran (S/)", r2(s.porEntrar)],
    ["Gastos del mes: lo que salió de tu bolsillo (S/)", r2(s.gastos)],
    ["   de los cuales, pagos de tarjeta (S/)", r2(s.pagosTC)],
    [negrita("Balance del mes (S/)"), nb(s.balance)],
    ["Compras con tarjeta del mes: se cuentan al pagar (S/)", r2(s.conTarjeta)],
    ["", ""],
    ["En dólares (aparte, nunca se suman a los soles)", ""],
    ["Gastos en dólares (US$)", r2(s.gastoUSD)],
    ["Pagos de tarjeta en dólares (US$)", r2(s.pagosUSD)],
    ["Ingresos recibidos en dólares (US$)", r2(s.ingresosUSD)],
    ["", ""],
    ...filasCategorias(data, [offset]),
  ];
  return {
    nombre: "qori-" + label.toLowerCase().replace(/\s+/g, "-"),
    hojas: [
      { nombre: "Resumen", filas: resumen, anchos: [58, 16, 14] },
      { nombre: "Movimientos", filas: filasMovimientos(movimientosDelMes(data, offset)), anchos: ANCHOS, encabezado: true },
    ],
  };
}

// ── Todo un año ──────────────────────────────────────────────────────────────
export function mesesDelAnio(data, anio, hoy = new Date()) {
  return mesesConDatos(data, 120)
    .filter(o => new Date(hoy.getFullYear(), hoy.getMonth() + o, 1).getFullYear() === anio)
    .sort((a, b) => a - b);
}
export function aniosConDatos(data, hoy = new Date()) {
  const set = new Set(mesesConDatos(data, 120).map(o => new Date(hoy.getFullYear(), hoy.getMonth() + o, 1).getFullYear()));
  return [...set].sort((a, b) => b - a);
}

export function hojasDeAnio(data, anio, hoy = new Date()) {
  const offsets = mesesDelAnio(data, anio, hoy);
  const meses = offsets.map(o => ({ o, label: getMonthLabel(o), ...resumenDeUnMes(data, o) }));
  const suma = (k) => r2(meses.reduce((t, m) => t + num(m[k]), 0));
  const porMes = [
    ["Mes", "Ingresos recibidos (S/)", "Gastos (S/)", "Pagos de tarjeta (S/)", "Balance (S/)", "Compras con tarjeta (S/)", "Gastos US$", "Ingresos US$"].map(negrita),
    ...meses.map(m => [m.label, r2(m.ingresos), r2(m.gastos), r2(m.pagosTC), r2(m.balance), r2(m.conTarjeta), r2(m.gastoUSD), r2(m.ingresosUSD)]),
    [negrita("Total " + anio), nb(suma("ingresos")), nb(suma("gastos")), nb(suma("pagosTC")), nb(suma("balance")), nb(suma("conTarjeta")), nb(suma("gastoUSD")), nb(suma("ingresosUSD"))],
    ["", "", "", "", "", "", "", ""],
    ...filasCategorias(data, offsets),
  ];
  const movs = offsets.flatMap(o => movimientosDelMes(data, o));
  return {
    nombre: "qori-" + anio,
    hojas: [
      { nombre: "Por mes", filas: porMes, anchos: [20, 22, 14, 20, 14, 24, 12, 14] },
      { nombre: "Movimientos", filas: filasMovimientos(movs), anchos: ANCHOS, encabezado: true },
    ],
  };
}

export const xlsxDeHojas = (hojas) => construyeXlsx(hojas);

// Descarga en el navegador.
export function descargaXlsx(nombre, hojas) {
  try {
    const bytes = construyeXlsx(hojas);
    const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nombre + ".xlsx";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch (e) { return false; }
}
