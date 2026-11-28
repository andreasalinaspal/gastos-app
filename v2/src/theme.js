export const C = { green: "#1B6B3A", greenLight: "#2D9F5B", orange: "#E8561E", orangeLight: "#FF7A45", purple: "#6C5CE7", purpleLight: "#B9A8F5", purpleSoft: "#E6DEFB", lime: "#D4DE2E", lavender: "#B9A8F5", chocolate: "#2B0A0F", beige: "#FBF3E8", black: "#2B0A0F", muted: "#5E4A50", red: "#C1121F" };
// Font constants — Syne for headings/numbers, ClashGrotesk (body default) for everything else
export const FONT_TITLE = "'Syne', system-ui, sans-serif";
export const FONT_BODY  = "'ClashGrotesk', system-ui, sans-serif";
export const inputStyle = { width: "100%", padding: "12px 14px", borderRadius: 10, border: "1.5px solid #D4D0C8", fontSize: 15, fontFamily: FONT_BODY, background: "#FAFAF5", boxSizing: "border-box" };
// Tarjetas de contenido: translúcidas sobre el lavanda (ver DISENO.md). La blanca
// queda para lo que va dentro de una hoja blanca o sobre un fondo que no es lavanda.
export const cardStyleBlanca = { background: "#fff", borderRadius: 14, boxShadow: "0 1px 6px rgba(0,0,0,0.04)" };
export const cardStyle = { background: "rgba(255,255,255,0.32)", borderRadius: 14, boxShadow: "none" };
// Semáforo de uso de línea de crédito: verde <30%, naranja claro 30-60%,
// naranja 60-90%, ROJO desde 90%.
//
// F42: antes 61% y 98% se pintaban igual. Una tarjeta al 98% está a nada de
// sobregirarse y tiene que verse distinta de uso alto pero bajo control.
export const CASI_AL_TOPE = 90;
export const usageColor = (pct) => (pct >= CASI_AL_TOPE ? C.red : pct > 60 ? C.orange : pct >= 30 ? C.orangeLight : C.green);
export const alTope = (pct) => Number(pct) >= CASI_AL_TOPE;
