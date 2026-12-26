// Antes de confirmar un pendiente: ¿ya hay algo registrado que parece lo mismo?
// Solo AVISA. Dos compras iguales pueden ser reales, así que decide ella.
import { normalizeName } from "./ingest";

const DIA = 86400000;
const moneda = (x) => (x && x.currency === "USD" ? "USD" : "PEN");
const diaDe = (f) => {
  const d = new Date(f);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DIA;
};
const palabras = (t) => String(t || "").split(/[^\p{L}\p{N}]+/u).map(normalizeName).filter(p => p.length >= 4);

// "Cabify Pe" y "Rapyd Cabif" comparten comercio: una palabra empieza como la otra.
export function mismoComercio(a, b) {
  const pb = palabras(b);
  return palabras(a).some(x => pb.some(y => x.startsWith(y) || y.startsWith(x)));
}

// item = { amount, currency, merchant, occurredAt, esPago }
// → el movimiento registrado que más se le parece, o null. Mismo monto y moneda,
// y además: el mismo día, o a un día de distancia en el mismo comercio.
export function buscaParecido(item, data) {
  if (!item) return null;
  const lista = (item.esPago ? data && data.cardPayments : data && data.expenses) || [];
  const dia = diaDe(item.occurredAt);
  let mejor = null, mejorDist = Infinity;
  for (const x of lista) {
    if (!x || !x.date || Math.abs(Number(x.amount) - Number(item.amount)) >= 0.005 || moneda(x) !== moneda(item)) continue;
    const dist = Math.abs(diaDe(x.date) - dia);
    const sirve = dist === 0 || (dist === 1 && !item.esPago && mismoComercio(item.merchant, x.description));
    if (sirve && dist < mejorDist) { mejor = x; mejorDist = dist; }
  }
  return mejor;
}
