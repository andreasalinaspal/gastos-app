import { C } from "../../theme";

// El selector de pestañas de la app: una pastilla translúcida con la opción
// activa en marrón y lima. Lo usan Inicio (Hoy / Este mes) y Mi Mes (los meses
// y Balance: Resumen, Análisis, Patrimonio), para que sean el mismo componente y no dos parecidos.
// Si las opciones no caben, la pastilla se desliza de lado.
export function Segmentado({ opciones, valor, onChange, style }) {
  return (
    <div style={{ display: "flex", background: "rgba(255,255,255,0.4)", borderRadius: 14, padding: 4, overflowX: "auto", ...style }}>
      {opciones.map(o => {
        const activa = o.id === valor;
        return (
          <button key={o.id} onClick={() => onChange(o.id)}
            style={{ flex: "1 0 auto", border: "none", padding: "9px 12px", borderRadius: 11, fontFamily: "inherit", fontSize: 14, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap", background: activa ? C.chocolate : "transparent", color: activa ? C.lime : C.chocolate }}>{o.label}</button>
        );
      })}
    </div>
  );
}
