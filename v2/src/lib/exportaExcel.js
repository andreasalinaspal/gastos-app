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

// ── Piezas de la línea gráfica de Qori ───────────────────────────────────────
const banda = (txt, n, e = "titulo") => [{ t: txt, e }, ...Array(n - 1).fill({ e })];
const generado = () => new Date().toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" });
const NOTA = "Las compras con tarjeta cuentan como gasto el día que pagas la tarjeta, igual que en Balance. Soles y dólares nunca se suman. Estado de cuenta generado por Qori con lo que registraste.";

// Fila de dos columnas: etiqueta y monto. `fuerte` = la fila del total (en lima).
const par = (etiqueta, monto, fuerte = false) => fuerte
  ? [{ t: etiqueta, e: "totalTxt" }, { n: r2(monto), e: "totalNum" }, { e: "totalTxt" }]
  : [etiqueta, r2(monto), ""];

// La tabla de categorías de uno o varios meses (3 columnas).
function tablaCategorias(data, offsets) {
  const cats = categoriasDeConsumo(data, offsets);
  const total = cats.reduce((s, c) => s + c.amount, 0);
  return [
    banda("En qué gastas (soles, por fecha de compra)", 3, "seccion"),
    [{ t: "Categoría", e: "cabecera" }, { t: "Monto", e: "cabeceraNum" }, { t: "% del total", e: "cabeceraNum" }],
    ...cats.map((c, i) => {
      const alt = i % 2 === 1;
      return [{ t: c.name, e: alt ? "textoAlt" : "texto" }, { n: r2(c.amount), e: alt ? "numAlt" : "num" }, { t: total > 0 ? Math.round(c.amount / total * 1000) / 10 + "%" : "", e: alt ? "pctAlt" : "pct" }];
    }),
    [{ t: "Total", e: "totalTxt" }, { n: r2(total), e: "totalNum" }, { e: "totalTxt" }],
  ];
}

function filasMovimientos(titulo, movs) {
  return [
    banda(titulo, ENCABEZADO.length),
    ENCABEZADO.map(t => (t === "Monto" ? { t, e: "cabeceraNum" } : t)),
    ...movs.map(aCelda),
  ];
}
const hojaMovimientos = (titulo, movs) => ({
  nombre: "Movimientos", filas: filasMovimientos(titulo, movs), anchos: ANCHOS,
  encabezado: true, filaEncabezado: 1, bandas: true, combinar: ["A1:" + String.fromCharCode(64 + ENCABEZADO.length) + "1"], altos: { 0: 34, 1: 22 },
});

// Una fila del resumen por mes.
function resumenDeUnMes(data, offset) {
  const md = getMonthData(data, offset);
  return {
    ingresos: md.totalIncRecibido, porEntrar: md.totalIncPendiente, gastos: md.totalDiarios + md.totalFijos,
    pagosTC: md.totalPagosTC, balance: md.balanceHoy, conTarjeta: md.totalConTarjeta,
    gastoUSD: md.totalDiariosUSD, pagosUSD: md.totalPagosTCUSD, ingresosUSD: md.totalIncRecibidoUSD,
  };
}

// ── Un mes ───────────────────────────────────────────────────────────────────
export function hojasDeMes(data, offset) {
  const label = getMonthLabel(offset);
  const s = resumenDeUnMes(data, offset);
  const filas = [
    banda("Qori · Estado de cuenta", 3),
    banda(label + " · generado el " + generado(), 3, "subtitulo"),
    ["", "", ""],
    banda("Tu mes en soles", 3, "seccion"),
    par("Ingresos recibidos (S/)", s.ingresos),
    par("Ingresos que todavía no entran (S/)", s.porEntrar),
    par("Gastos del mes: lo que salió de tu bolsillo (S/)", s.gastos),
    par("   de los cuales, pagos de tarjeta (S/)", s.pagosTC),
    par("Balance del mes (S/)", s.balance, true),
    par("Compras con tarjeta del mes: se cuentan al pagar (S/)", s.conTarjeta),
    ["", "", ""],
    banda("En dólares (aparte, nunca se suman a los soles)", 3, "seccion"),
    par("Gastos en dólares (US$)", s.gastoUSD),
    par("Pagos de tarjeta en dólares (US$)", s.pagosUSD),
    par("Ingresos recibidos en dólares (US$)", s.ingresosUSD),
    ["", "", ""],
    ...tablaCategorias(data, [offset]),
    ["", "", ""],
    [{ t: NOTA, e: "nota" }, "", ""],
  ];
  const iNota = filas.length;
  return {
    nombre: "qori-" + label.toLowerCase().replace(/\s+/g, "-"),
    hojas: [
      { nombre: "Resumen", filas, anchos: [56, 16, 14], combinar: ["A1:C1", "A2:C2", "A" + iNota + ":C" + iNota], altos: { 0: 34, 1: 20, [iNota - 1]: 48 } },
      hojaMovimientos("Movimientos · " + label, movimientosDelMes(data, offset)),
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
  const COLS = 8;
  const cab = ["Mes", "Ingresos recibidos (S/)", "Gastos (S/)", "Pagos de tarjeta (S/)", "Balance (S/)", "Compras con tarjeta (S/)", "Gastos US$", "Ingresos US$"];
  const filas = [
    banda("Qori · Estado de cuenta", COLS),
    banda("Año " + anio + " · generado el " + generado(), COLS, "subtitulo"),
    Array(COLS).fill(""),
    banda("Mes a mes", COLS, "seccion"),
    cab.map((t, i) => ({ t, e: i === 0 ? "cabecera" : "cabeceraNum" })),
    ...meses.map((m, i) => {
      const alt = i % 2 === 1, tx = alt ? "textoAlt" : "texto", nm = alt ? "numAlt" : "num";
      return [{ t: m.label, e: tx }, ...[m.ingresos, m.gastos, m.pagosTC, m.balance, m.conTarjeta, m.gastoUSD, m.ingresosUSD].map(v => ({ n: r2(v), e: nm }))];
    }),
    [{ t: "Total " + anio, e: "totalTxt" }, ...["ingresos", "gastos", "pagosTC", "balance", "conTarjeta", "gastoUSD", "ingresosUSD"].map(k => ({ n: suma(k), e: "totalNum" }))],
    Array(COLS).fill(""),
    ...tablaCategorias(data, offsets).map(f => [...f, ...Array(COLS - 3).fill("")]),
    Array(COLS).fill(""),
    [{ t: NOTA, e: "nota" }, ...Array(COLS - 1).fill("")],
  ];
  const iNota = filas.length;
  return {
    nombre: "qori-" + anio,
    hojas: [
      { nombre: "Por mes", filas, anchos: [34, 22, 14, 20, 14, 24, 12, 14], combinar: ["A1:H1", "A2:H2", "A" + iNota + ":H" + iNota], altos: { 0: 34, 1: 20, 4: 30, [iNota - 1]: 34 } },
      hojaMovimientos("Movimientos · " + anio, offsets.flatMap(o => movimientosDelMes(data, o))),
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
