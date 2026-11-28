// F96: la categoría que ya le puso a un comercio.
//
// Cada gasto por confirmar le pedía elegir categoría desde cero, aunque ya
// hubiera pagado ahí diez veces. Se sugiere la que más usó para ESE comercio,
// mirando sus gastos de siempre: no hay nada nuevo que guardar ni sincronizar, y
// funciona desde el primer día con el historial que ya tiene.
// Es solo una sugerencia: llega preseleccionada y ella la cambia con un toque.
import { claveComercio } from "./suscripciones";

// → { category, subcategory, n, total } o null si no hay antecedentes.
//   n = veces que lo puso en esa categoría, total = veces que pagó en ese comercio.
// Solo propone categorías que todavía existen (si borró una, no se resucita).
export function sugerirCategoria(gastos, comercio, categoriasVigentes) {
  const clave = claveComercio(comercio);
  if (clave.length < 3) return null;
  const vigentes = Array.isArray(categoriasVigentes) ? categoriasVigentes : null;
  const grupos = new Map();
  let total = 0;
  for (const e of gastos || []) {
    if (!e || !e.category || !e.category.id) continue;
    if (claveComercio(e.description) !== clave) continue;
    total++;
    const k = e.category.id + "|" + (e.subcategory && e.subcategory.id ? e.subcategory.id : "");
    const g = grupos.get(k) || { category: e.category, subcategory: e.subcategory || null, n: 0, ultima: 0 };
    g.n++;
    g.ultima = Math.max(g.ultima, new Date(e.date).getTime() || 0);
    grupos.set(k, g);
  }
  // La más usada; si empatan, la más reciente.
  const orden = [...grupos.values()].sort((a, b) => b.n - a.n || b.ultima - a.ultima);
  for (const g of orden) {
    const vigente = vigentes ? vigentes.find(c => c && c.id === g.category.id) : g.category;
    if (!vigente) continue;
    // La subcategoría solo se conserva si sigue existiendo dentro de la categoría.
    const subs = Array.isArray(vigente.subcategories) ? vigente.subcategories : [];
    const subOk = g.subcategory && (vigentes ? subs.some(s => s && s.id === g.subcategory.id) : true) ? g.subcategory : null;
    return { category: g.category, subcategory: subOk, n: g.n, total };
  }
  return null;
}
