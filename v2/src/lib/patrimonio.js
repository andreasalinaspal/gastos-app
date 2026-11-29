import { getSharedUsage } from "./cycles";

// F120: Balance › Patrimonio. Cuánta plata tiene (cuentas), dónde la invirtió y
// cuánto debe en tarjetas. Qori no se conecta al banco: ella copia el saldo y el
// valor cuando quiere, y cada valor de una inversión queda guardado con su fecha
// para ver cómo fue cambiando.
//
// Soles y dólares NUNCA se suman: cada total sale por moneda.
//
//   data.cuentas     = [{ id, name, banco, tipo, moneda, saldo, actualizadoEn }]
//   data.inversiones = [{ id, name, tipo, plataforma, moneda,
//                         aportes: [{ id, fecha, monto }],
//                         valores: [{ id, fecha, valor }] }]

const num = (x) => { const n = Number(x); return Number.isFinite(n) ? n : 0; };
const r2 = (n) => Math.round(n * 100) / 100;
const MONEDAS = ["PEN", "USD"];
const mon = (m) => (m === "USD" ? "USD" : "PEN");
const porFecha = (a, b) => new Date(a.fecha) - new Date(b.fecha);

export const TIPOS_CUENTA = [
  { id: "ahorro", label: "Ahorro", emoji: "🏦" },
  { id: "sueldo", label: "Sueldo", emoji: "💼" },
  { id: "cts", label: "CTS", emoji: "🧾" },
  { id: "efectivo", label: "Efectivo", emoji: "💵" },
  { id: "otra", label: "Otra", emoji: "🏦" },
];
export const TIPOS_INVERSION = [
  { id: "fondo", label: "Fondo mutuo", emoji: "📈" },
  { id: "deposito", label: "Depósito a plazo", emoji: "🔒" },
  { id: "acciones", label: "Acciones", emoji: "📊" },
  { id: "cripto", label: "Cripto", emoji: "🪙" },
  { id: "otra", label: "Otra", emoji: "💰" },
];
export const emojiCuenta = (tipo) => (TIPOS_CUENTA.find(t => t.id === tipo) || TIPOS_CUENTA[0]).emoji;
export const emojiInversion = (tipo) => (TIPOS_INVERSION.find(t => t.id === tipo) || TIPOS_INVERSION[4]).emoji;
export const labelInversion = (tipo) => (TIPOS_INVERSION.find(t => t.id === tipo) || TIPOS_INVERSION[4]).label;

// Lo que tiene en cuentas, por moneda.
export function totalCuentas(cuentas) {
  const out = { PEN: 0, USD: 0 };
  (cuentas || []).forEach(c => { out[mon(c.moneda)] += num(c.saldo); });
  return { PEN: r2(out.PEN), USD: r2(out.USD) };
}

// Una inversión: valor de hoy (el último que anotó), lo que aportó y la diferencia.
// Sin aportes no se inventa ganancia: `aportado` es 0 y `ganancia`/`pct` son null,
// para que la pantalla pida el dato en vez de mostrar un número falso.
export function resumenInversion(inv) {
  const valores = [...((inv && inv.valores) || [])].sort(porFecha);
  const aportes = [...((inv && inv.aportes) || [])].sort(porFecha);
  const actual = valores.length ? num(valores[valores.length - 1].valor) : 0;
  const aportado = r2(aportes.reduce((s, a) => s + num(a.monto), 0));
  const tieneAportes = aportado > 0;
  const ganancia = tieneAportes ? r2(actual - aportado) : null;
  const pct = tieneAportes ? r2((actual - aportado) / aportado * 100) : null;
  const nums = valores.map(v => num(v.valor));
  return {
    actual: r2(actual),
    aportado,
    ganancia,
    pct,
    desde: aportes.length ? aportes[0].fecha : (valores.length ? valores[0].fecha : null),
    actualizadoEn: valores.length ? valores[valores.length - 1].fecha : null,
    mejor: nums.length ? Math.max(...nums) : null,
    peor: nums.length ? Math.min(...nums) : null,
    valores, aportes,
  };
}

// Totales de inversiones por moneda. La ganancia solo cuenta las que tienen
// aportes anotados, para no mezclar "no sé cuánto puse" con "no gané nada".
export function totalInversiones(inversiones) {
  const out = { PEN: { valor: 0, aportado: 0, ganancia: null, pct: null }, USD: { valor: 0, aportado: 0, ganancia: null, pct: null } };
  const conAporte = { PEN: { v: 0, a: 0 }, USD: { v: 0, a: 0 } };
  (inversiones || []).forEach(inv => {
    const m = mon(inv.moneda), r = resumenInversion(inv);
    out[m].valor += r.actual;
    if (r.aportado > 0) { conAporte[m].v += r.actual; conAporte[m].a += r.aportado; }
  });
  MONEDAS.forEach(m => {
    out[m].valor = r2(out[m].valor);
    if (conAporte[m].a > 0) {
      out[m].aportado = r2(conAporte[m].a);
      out[m].ganancia = r2(conAporte[m].v - conAporte[m].a);
      out[m].pct = r2((conAporte[m].v - conAporte[m].a) / conAporte[m].a * 100);
    }
  });
  return out;
}

// Reparto del dinero invertido por tipo, en una moneda: [{ tipo, valor, pct }].
export function repartoInversiones(inversiones, moneda) {
  const m = mon(moneda), por = {};
  (inversiones || []).filter(i => mon(i.moneda) === m).forEach(i => {
    por[i.tipo || "otra"] = (por[i.tipo || "otra"] || 0) + resumenInversion(i).actual;
  });
  const total = Object.values(por).reduce((s, v) => s + v, 0);
  return Object.entries(por)
    .map(([tipo, valor]) => ({ tipo, valor: r2(valor), pct: total > 0 ? Math.round(valor / total * 100) : 0 }))
    .filter(x => x.valor > 0)
    .sort((a, b) => b.valor - a.valor);
}

// Lo que debe en tarjetas, por moneda: la deuda de cada una más las compras en
// proceso (ya autorizadas, el banco las factura después pero ya son suyas).
export function deudaTarjetas(data) {
  const out = { PEN: 0, USD: 0 };
  ((data && data.paymentMethods) || []).filter(p => p.type === "credito" && !p.archived).forEach(card => {
    const u = getSharedUsage(card, data.expenses || [], data.cardPayments || [], null);
    out.PEN += num(u.balancePEN) + num(u.enProceso);
    out.USD += num(u.balanceUSD);
  });
  return { PEN: r2(out.PEN), USD: r2(out.USD) };
}

// Patrimonio neto = cuentas + inversiones − tarjetas, cada moneda por su lado.
export function patrimonio(data) {
  const c = totalCuentas(data && data.cuentas);
  const i = totalInversiones(data && data.inversiones);
  const t = deudaTarjetas(data);
  const arma = (m) => ({ cuentas: c[m], inversiones: i[m].valor, tarjetas: t[m], neto: r2(c[m] + i[m].valor - t[m]) });
  return { PEN: arma("PEN"), USD: arma("USD") };
}

// ── Cambios (puros: devuelven la inversión nueva) ────────────────────────────
// Anotar el valor de hoy. Si ya había uno ese mismo día se reemplaza.
export function conValor(inv, valor, fecha, id) {
  const dia = String(fecha).slice(0, 10);
  const otros = (inv.valores || []).filter(v => String(v.fecha).slice(0, 10) !== dia);
  return { ...inv, valores: [...otros, { id, fecha, valor: r2(num(valor)) }].sort(porFecha) };
}
// Un aporte: suma a lo aportado Y sube el valor lo mismo ese día (la plata
// entró al fondo), para que no se vea como ganancia.
export function conAporte(inv, monto, fecha, ids) {
  const r = resumenInversion(inv);
  const aportes = [...(inv.aportes || []), { id: ids.aporte, fecha, monto: r2(num(monto)) }].sort(porFecha);
  return conValor({ ...inv, aportes }, r.actual + num(monto), fecha, ids.valor);
}
