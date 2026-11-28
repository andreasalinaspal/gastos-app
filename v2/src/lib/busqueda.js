// F97: búsqueda de gastos. Con meses de historial, "¿cuánto he gastado en Uber?"
// no se puede contestar recorriendo mes por mes.
//
// Busca en el comercio, la categoría, la subcategoría y el medio de pago. Todas
// las palabras tienen que aparecer (en cualquier orden), sin importar tildes ni
// mayúsculas. Los dólares nunca se suman a los soles.

const plano = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const MIN_LETRAS = 2;

export function palabrasDe(consulta) {
  return plano(consulta).split(/\s+/).map(p => p.trim()).filter(Boolean);
}

// → gastos que cumplen, del más nuevo al más viejo.
export function buscaGastos(gastos, consulta, medios) {
  const palabras = palabrasDe(consulta);
  if (palabras.length === 0 || palabras.join("").length < MIN_LETRAS) return [];
  const nombreMedio = {};
  (medios || []).forEach(m => { if (m && m.id) nombreMedio[m.id] = m.name; });
  return (gastos || [])
    .filter(e => {
      if (!e) return false;
      const pajar = plano([e.description, e.category && e.category.name, e.subcategory && e.subcategory.name, nombreMedio[e.paymentMethodId]].filter(Boolean).join(" "));
      return palabras.every(p => pajar.includes(p));
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

// Totales de lo encontrado: cuántos, cuánto (soles y dólares por separado) y, si
// abarca varios meses, lo que sale en promedio por mes.
export function resumenBusqueda(resultados) {
  const r = resultados || [];
  const soles = r.filter(e => e.currency !== "USD");
  const usd = r.filter(e => e.currency === "USD");
  const suma = (l) => Math.round(l.reduce((s, e) => s + (Number(e.amount) || 0), 0) * 100) / 100;
  const totalPEN = suma(soles), totalUSD = suma(usd);
  let meses = 0;
  const fechas = r.map(e => new Date(e.date)).filter(d => !isNaN(d.getTime()));
  if (fechas.length) {
    const min = new Date(Math.min(...fechas)), max = new Date(Math.max(...fechas));
    meses = (max.getFullYear() - min.getFullYear()) * 12 + (max.getMonth() - min.getMonth()) + 1;
  }
  return {
    n: r.length, totalPEN, totalUSD, meses,
    promedioMesPEN: meses >= 2 && totalPEN > 0 ? Math.round(totalPEN / meses * 100) / 100 : null,
  };
}
