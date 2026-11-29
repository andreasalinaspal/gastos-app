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

// ── Fondos mutuos por cuotas (F121) ──────────────────────────────────────────
// Un fondo se entiende por cuotas: compraste N cuotas a un precio, y el banco
// publica el valor de la cuota. Lo que ganaste es cuánto subió o bajó la cuota
// desde tu compra, sin que tus aportes se mezclen. Cada aporte puede traer
// `cuotas` y `precioCuota`, y cada valor `valorCuota`. Sin esos datos la
// inversión se sigue viendo solo por el total.
const r4 = (n) => Math.round(n * 10000) / 10000;
const r1 = (n) => Math.round(n * 10) / 10;
// Cuánto esperar antes de juzgar un fondo: lo que sugiere su hoja resumen
// (`fondo.horizonteAnios`) y, si no se sabe, 90 días.
export const DIAS_PARA_JUZGAR = 90;
export function horizonteEnDias(inv) {
  const a = num(inv && inv.fondo && inv.fondo.horizonteAnios);
  return a > 0 ? Math.round(a * 365) : DIAS_PARA_JUZGAR;
}

// Los datos del fondo que ella copia de la hoja resumen: riesgo, horizonte,
// permanencia mínima, comisión de rescate anticipado y rentabilidad por año.
//   inv.fondo = { riesgo, horizonteAnios, permanenciaDias, comisionRescate,
//                 rentabilidades: [{ periodo, pct }], fuente }
// Se escriben en una sola línea ("2022: -7.43, 2023: 13.98") y se leen de vuelta.
export function parseRentabilidades(txt) {
  const out = [];
  String(txt || "").split(/[,;\n]+/).forEach(par => {
    const m = /^\s*(.+?)\s*[:=\s]\s*([-−]?\d+(?:[.,]\d+)?)\s*%?\s*$/.exec(par);
    if (m) out.push({ periodo: m[1].trim(), pct: Number(m[2].replace("−", "-").replace(",", ".")) });
  });
  return out;
}
export const formatRentabilidades = (arr) => (arr || []).map(r => r.periodo + ": " + r.pct).join(", ");

// Cuándo se puede rescatar sin pagar la comisión de rescate anticipado: cada
// suscripción tiene su plazo, así que manda la última. null si no se sabe el plazo.
export function rescateSinComision(inv, hoy = new Date()) {
  const dias = num(inv && inv.fondo && inv.fondo.permanenciaDias);
  const aportes = [...((inv && inv.aportes) || [])].sort(porFecha);
  if (!(dias > 0) || !aportes.length) return null;
  const ult = new Date(aportes[aportes.length - 1].fecha);
  const libre = new Date(Date.UTC(ult.getUTCFullYear(), ult.getUTCMonth(), ult.getUTCDate() + dias, 12));
  const hoyDia = Date.UTC(new Date(hoy).getUTCFullYear(), new Date(hoy).getUTCMonth(), new Date(hoy).getUTCDate());
  const faltan = Math.round((Date.UTC(libre.getUTCFullYear(), libre.getUTCMonth(), libre.getUTCDate()) - hoyDia) / 86400000);
  return { desde: libre.toISOString(), faltan: Math.max(0, faltan), libre: faltan <= 0, comision: (inv.fondo && inv.fondo.comisionRescate) || null };
}

export function resumenCuotas(inv, hoy = new Date()) {
  const aportes = [...((inv && inv.aportes) || [])].filter(a => num(a.cuotas) > 0 && num(a.precioCuota) > 0).sort(porFecha);
  if (!aportes.length) return null;
  const cuotas = r4(aportes.reduce((s, a) => s + num(a.cuotas), 0));
  const precioPromedio = r4(aportes.reduce((s, a) => s + num(a.cuotas) * num(a.precioCuota), 0) / cuotas);
  const puntos = [...((inv && inv.valores) || [])].filter(v => num(v.valorCuota) > 0).sort(porFecha);
  // Días de calendario (6 nov → 29 nov = 23), no horas / 24.
  const diaMs = (f) => Date.UTC(...new Date(f).toISOString().slice(0, 10).split("-").map((x, i) => i === 1 ? Number(x) - 1 : Number(x)));
  const dias = Math.max(0, Math.round((diaMs(hoy) - diaMs(aportes[0].fecha)) / 86400000));
  const horizonteDias = horizonteEnDias(inv);
  const base = { cuotas, precioPromedio, dias, horizonteDias, horizonteAnios: num(inv && inv.fondo && inv.fondo.horizonteAnios) || null, pocoTiempo: dias < horizonteDias, desde: aportes[0].fecha, puntos, aportes };
  if (!puntos.length) return { ...base, valorCuota: null, pct: null, faltaPct: null, maximo: null, mostrarMaximo: false, distMax: null, umbral: null, disparado: false, recuperada: false };
  const vc = num(puntos[puntos.length - 1].valorCuota);
  const maximo = Math.max(num(inv.maxCuota), ...puntos.map(p => num(p.valorCuota)));
  const pct = r2((vc / precioPromedio - 1) * 100);
  const aviso = num(inv.avisoCaidaPct);
  const umbral = aviso > 0 ? r4(precioPromedio * (1 - aviso / 100)) : null;
  return {
    ...base,
    valorCuota: vc, maximo, pct,
    // Solo es un máximo real si superó tanto lo que pagó como el valor de hoy; si no,
    // sería repetir el precio de compra con otro nombre.
    mostrarMaximo: maximo > Math.max(precioPromedio, vc),
    recuperada: vc >= precioPromedio,
    faltaPct: vc < precioPromedio ? r1((precioPromedio / vc - 1) * 100) : 0,
    distMax: maximo > 0 ? r2((vc / maximo - 1) * 100) : null,
    umbral,
    disparado: umbral !== null && vc <= umbral,
  };
}

// ── Cambios (puros: devuelven la inversión nueva) ────────────────────────────
// Anotar el valor de hoy. Si ya había uno ese mismo día se reemplaza. `extra`
// lleva el `valorCuota` cuando el fondo se sigue por cuotas.
export function conValor(inv, valor, fecha, id, extra = {}) {
  const dia = String(fecha).slice(0, 10);
  const otros = (inv.valores || []).filter(v => String(v.fecha).slice(0, 10) !== dia);
  return { ...inv, valores: [...otros, { id, fecha, valor: r2(num(valor)), ...extra }].sort(porFecha) };
}
// Anotar el valor cuota de hoy: el total sale de tus cuotas por ese valor.
export function conValorCuota(inv, valorCuota, fecha, id) {
  const rc = resumenCuotas(inv, fecha);
  if (!rc) return inv;
  return conValor(inv, rc.cuotas * num(valorCuota), fecha, id, { valorCuota: r4(num(valorCuota)) });
}
// Un aporte: suma a lo aportado Y sube el valor ese día (la plata entró al
// fondo), para que no se vea como ganancia. Con `cuotasInfo` ({ cuotas,
// precioCuota }) el valor de ese día es todas tus cuotas al precio de la compra.
export function conAporte(inv, monto, fecha, ids, cuotasInfo = null) {
  const conCuotas = cuotasInfo && num(cuotasInfo.cuotas) > 0 && num(cuotasInfo.precioCuota) > 0;
  const nuevo = { id: ids.aporte, fecha, monto: r2(num(monto)) };
  if (conCuotas) { nuevo.cuotas = r4(num(cuotasInfo.cuotas)); nuevo.precioCuota = r4(num(cuotasInfo.precioCuota)); }
  const aportes = [...(inv.aportes || []), nuevo].sort(porFecha);
  const conNuevo = { ...inv, aportes };
  if (conCuotas) {
    const rc = resumenCuotas(conNuevo, fecha);
    return conValor(conNuevo, rc.cuotas * num(cuotasInfo.precioCuota), fecha, ids.valor, { valorCuota: r4(num(cuotasInfo.precioCuota)) });
  }
  const r = resumenInversion(inv);
  return conValor(conNuevo, r.actual + num(monto), fecha, ids.valor);
}

// F124: los fondos cuyo valor cuota ya cayó por debajo del límite que ella puso.
// Salen en las notificaciones del Inicio (la campana). Qori no se conecta al
// banco: se entera de la caída cuando ella actualiza el valor cuota.
export function alertasDeFondos(inversiones, hoy = new Date()) {
  const out = [];
  (inversiones || []).forEach(inv => {
    const rc = resumenCuotas(inv, hoy);
    if (rc && rc.disparado) {
      out.push({ inv, rc, umbralPct: num(inv.avisoCaidaPct), caidaPct: r2(Math.abs(rc.pct)) });
    }
  });
  return out;
}
