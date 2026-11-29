import { C, FONT_TITLE } from "../../theme";
import { DAYS, MONTHS_SHORT } from "../../lib/dates";
import { curOf } from "../../lib/cycles";
import { fmtWith } from "../../lib/format";
import { Hoja, BotonLima, BotonTexto } from "./PlataUI";

// F126: el detalle de un gasto en un modalcito. Tocar un gasto de la lista abre
// esto en vez de desplegar el editor ahí mismo; desde acá se edita o se elimina.
export default function DetalleGasto({ gasto, data, fmt, onClose, onEditar, onEliminar }) {
  const d = new Date(gasto.date);
  const usd = curOf(gasto) === "USD";
  const pm = (data.paymentMethods || []).find(m => m.id === gasto.paymentMethodId);
  const fila = (t, v) => v ? (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "11px 0", borderBottom: "1px solid rgba(43,10,15,0.1)", fontSize: 14 }}>
      <span style={{ color: C.muted, fontWeight: 700 }}>{t}</span>
      <span style={{ color: C.chocolate, fontWeight: 700, textAlign: "right" }}>{v}</span>
    </div>
  ) : null;
  return (
    <Hoja titulo="Detalle del gasto" onClose={onClose}>
      <div style={{ background: C.chocolate, borderRadius: 18, padding: "14px 18px", color: "#FBF3E8", marginBottom: 6 }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", opacity: 0.75 }}>Monto</div>
        <div style={{ fontFamily: FONT_TITLE, fontSize: 30, fontWeight: 800, color: C.lime, marginTop: 2 }}>-{usd ? fmtWith(gasto.amount, "USD") : fmt(gasto.amount)}</div>
      </div>
      <div>
        {fila("Descripción", gasto.description || "—")}
        {fila("Fecha", DAYS[d.getDay()].toLowerCase().slice(0, 3) + ", " + d.getDate() + " " + MONTHS_SHORT[d.getMonth()].toLowerCase() + " " + d.getFullYear())}
        {fila("Categoría", gasto.category ? gasto.category.emoji + " " + gasto.category.name : "Sin categoría")}
        {fila("Subcategoría", gasto.subcategory && gasto.subcategory.name)}
        {fila("Medio de pago", pm && pm.name)}
        {fila("Moneda", usd ? "Dólares" : null)}
      </div>
      <div style={{ marginTop: 16 }}><BotonLima onClick={onEditar}>Editar</BotonLima></div>
      <BotonTexto onClick={onEliminar}>Eliminar este gasto</BotonTexto>
    </Hoja>
  );
}
