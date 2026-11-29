export function genId() { return Date.now().toString(36) + Math.random().toString(36).substr(2); }
// Privacidad: con "ocultar saldos" encendido, los montos GRANDES (saldos, ingresos,
// disponibles) se muestran como "S/ ••••". Los gastos chicos del día a día (un
// café, un pasaje) siguen visibles: el objetivo es poder abrir la app delante de
// otra persona sin enseñar cuánta plata hay, no volverla inútil.
export const UMBRAL_OCULTO = { PEN: 1000, USD: 300 };
export const MASCARA = "••••";
let ocultarMontos = false;
export function setOcultarMontos(v) { ocultarMontos = !!v; }
export function esMontoOculto(n, currency) {
  const umbral = currency === "USD" ? UMBRAL_OCULTO.USD : UMBRAL_OCULTO.PEN;
  return Math.abs(Number(n)) >= umbral;
}
export function fmtWith(n, currency) {
  const sym = currency === "USD" ? "US$" : "S/";
  if (ocultarMontos && esMontoOculto(n, currency)) return sym + " " + MASCARA;
  return sym + Number(n).toLocaleString("es-PE");
}

// F59: el tamaño de letra con el que un monto cabe en un ancho dado.
//
// Los montos grandes van en Syne, una fuente muy ancha: a 19px "S/2,295.93" ocupa
// 160px y la tarjeta del Inicio solo tiene 124 de ancho útil, así que se salía.
// No alcanza con medir el texto en pantalla (el cálculo tiene que ser puro y
// probable), así que se aproxima: cada carácter pesa ~0.98 de la altura de la
// letra, salvo la coma y el punto, que ocupan menos de la mitad.
//
// `max` es el tamaño con el que se ve bien cuando sobra lugar; `min`, el piso
// para que no quede ilegible aunque el monto sea enorme.
const PESO_SEPARADOR = 0.4;
const EM_POR_CARACTER = 0.98;
export function tamanoQueCabe(texto, ancho, max = 19, min = 11) {
  const unidades = [...String(texto == null ? "" : texto)].reduce((n, ch) => n + (ch === "," || ch === "." ? PESO_SEPARADOR : 1), 0);
  if (unidades <= 0 || !(Number(ancho) > 0)) return max;
  const cabe = Number(ancho) / (unidades * EM_POR_CARACTER);
  return Math.max(min, Math.min(max, Math.round(cabe * 10) / 10));
}

