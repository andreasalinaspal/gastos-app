// F108: la meta de ahorro. Un porcentaje de lo que ingresa que quiere guardar
// ("quiero ahorrar 20%"), guardado en `data.metaAhorroPct`. Sin meta no hay nada
// que comparar: no se inventa una.

export const META_MIN = 1;
export const META_MAX = 90;

// → número entero entre 1 y 90, o null si no es una meta válida.
export function normalizaMeta(valor) {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = Math.round(Number(valor));
  if (!Number.isFinite(n) || n < META_MIN || n > META_MAX) return null;
  return n;
}

// Cómo va un mes (o un período) frente a la meta.
// `ingresos` y `ahorro` en soles, con el criterio de Balance.
// → { metaPct, metaMonto, cumple, falta, sobra } o null si no hay meta o no hay ingresos.
//   falta = cuánto más tendría que haber ahorrado para llegar; sobra = lo que pasó de la meta.
export function estadoMeta(ingresos, ahorro, metaPct) {
  const meta = normalizaMeta(metaPct);
  const ing = Number(ingresos) || 0;
  if (meta === null || !(ing > 0)) return null;
  const metaMonto = Math.round(ing * meta) / 100;
  const ah = Number(ahorro) || 0;
  const cumple = ah >= metaMonto;
  return {
    metaPct: meta, metaMonto, cumple,
    falta: cumple ? 0 : Math.round((metaMonto - ah) * 100) / 100,
    sobra: cumple ? Math.round((ah - metaMonto) * 100) / 100 : 0,
  };
}

// En el Histórico: en cuántos meses cumplió la meta, de los que tuvieron ingresos.
// `resumenes` son los de `resumenDeMes` ({ ingresos, ahorro }).
export function mesesQueCumplen(resumenes, metaPct) {
  let cumplidos = 0, total = 0;
  for (const r of resumenes || []) {
    const e = estadoMeta(r && r.ingresos, r && r.ahorro, metaPct);
    if (!e) continue;
    total++;
    if (e.cumple) cumplidos++;
  }
  return { cumplidos, total };
}
