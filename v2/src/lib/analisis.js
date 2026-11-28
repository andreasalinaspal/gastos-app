// F95: la pestaña Análisis de Balance.
//
// Dos criterios a propósito DISTINTOS, y cada uno con su letrero en pantalla:
//  · Ingresos vs gastos usa el modelo de caja de Balance (lo que sale de tu
//    cuenta cuando sale), para que el "Ahorraste" cuadre con el balance.
//  · En qué gastas usa las compras en la fecha en que las hiciste, con tarjeta
//    incluida: contesta "¿en qué se me va la plata?". Los pagos de tarjeta no
//    entran (ya se contaron al comprar) ni los gastos fijos (no tienen categoría).
import { getMonthData, buildCatMap, isPEN } from "../state/selectors";
import { getMonthLabel, getMonthShort } from "./dates";
import { esPagoDeTarjeta } from "./abonos";

const redondea = (n) => Math.round((Number(n) || 0) * 100) / 100;

// ¿Ese mes tiene algo? Un mes vacío no es un dato: es un mes sin usar la app.
function mesTieneDatos(data, offset) {
  const mk = getMonthLabel(offset);
  return (data.expenses || []).some(e => e && e.month === mk)
    || [...(data.incomeFixed || []), ...(data.incomeExtra || [])].some(i => i && i.month === mk && Number(i.amount) > 0)
    || (data.cardPayments || []).length > 0 && getMonthData(data, offset).pagosTC.length > 0;
}

// Offsets (0 = este mes, -1 = el anterior…) con datos, del más nuevo al más viejo.
// Este mes siempre va, aunque esté vacío.
export function mesesConDatos(data, maxAtras = 24) {
  const out = [];
  for (let o = 0; o >= -maxAtras; o--) if (o === 0 || mesTieneDatos(data, o)) out.push(o);
  return out;
}

// Ingresó / gastó / ahorró de un mes, con el criterio de caja de Balance.
export function resumenDeMes(data, offset) {
  const md = getMonthData(data, offset);
  const ingresos = redondea(md.totalIncRecibido);
  const gastos = redondea(md.totalFijos + md.totalDiarios);
  const ahorro = redondea(ingresos - gastos);
  return {
    offset, label: getMonthLabel(offset), corto: getMonthShort(offset).split(" ")[0],
    ingresos, gastos, ahorro,
    pct: ingresos > 0 ? Math.round((ahorro / ingresos) * 100) : null,
  };
}

// La suma de varios meses (el Histórico).
export function resumenDeVarios(data, offsets) {
  const r = (offsets || []).map(o => resumenDeMes(data, o));
  const ingresos = redondea(r.reduce((s, x) => s + x.ingresos, 0));
  const gastos = redondea(r.reduce((s, x) => s + x.gastos, 0));
  const ahorro = redondea(ingresos - gastos);
  return { meses: r, ingresos, gastos, ahorro, pct: ingresos > 0 ? Math.round((ahorro / ingresos) * 100) : null };
}

// Categorías de consumo de uno o varios meses, de mayor a menor. Solo soles:
// los dólares nunca se suman a los soles.
export function categoriasDeConsumo(data, offsets) {
  const exps = (offsets || []).flatMap(o => getMonthData(data, o).exps)
    .filter(e => isPEN(e) && !esPagoDeTarjeta(e));
  return buildCatMap(exps);
}

// Lo que más cambió frente al mes anterior, por monto: es lo que se nota en el
// bolsillo. Solo compara categorías que tenían gasto el mes anterior (sin base
// no hay porcentaje que valga). null si no hay mes anterior con qué comparar.
export function comparaConMesAnterior(data, offset) {
  const hoy = categoriasDeConsumo(data, [offset]);
  const antes = categoriasDeConsumo(data, [offset - 1]);
  if (antes.length === 0 || hoy.length === 0) return null;
  const prev = Object.fromEntries(antes.map(c => [c.name, c.amount]));
  let mejor = null;
  for (const c of hoy) {
    const p = prev[c.name];
    if (!(p > 0)) continue;
    const dif = c.amount - p;
    if (dif === 0) continue;
    if (!mejor || Math.abs(dif) > Math.abs(mejor.dif)) mejor = { nombre: c.name, emoji: c.emoji, actual: redondea(c.amount), previo: redondea(p), dif: redondea(dif), pct: Math.round(Math.abs(dif) / p * 100), sube: dif > 0 };
  }
  return mejor;
}

// El mes en que más ahorró (en porcentaje). Solo cuenta meses con ingresos.
export function mejorMes(resumenes) {
  let best = null;
  for (const r of resumenes || []) if (r.pct !== null && (!best || r.pct > best.pct)) best = r;
  return best;
}
