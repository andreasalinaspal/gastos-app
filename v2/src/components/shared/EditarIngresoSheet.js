import { useState } from "react";
import { createPortal } from "react-dom";
import { C, FONT_TITLE, inputStyle } from "../../theme";
import { useStore } from "../../state/store";
import { monthLabelOf, parseDateInput } from "../../lib/dates";
import { useKeyboardInset, sheetStyle } from "../../lib/useKeyboardInset";

// Editar un ingreso (fijo o extra) en una hoja desde abajo, en vez de campos
// sueltos dentro de la fila. Un solo lugar para nombre, monto, fecha y (en los
// extras) categoría.
//
// Reglas que se conservan de la edición en línea:
//  · Fijo: la fecha guarda también el día (sirve para proyectarlo a otros meses)
//    y vacía lo deja sin fecha. No cambia de mes.
//  · Extra (F58): vive en el mes de su fecha; si la cambia a otro mes sale de la
//    lista y se avisa. Vacía = no se toca.
const label = { fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 };

export function EditarIngresoSheet({ ingreso, tipo, fechaInicial, rango, curMonth, showToast, onClose }) {
  const setData = useStore(s => s.setData);
  const categorias = useStore(s => s.data.categories?.ingresos) || [];
  const kb = useKeyboardInset();
  const [nombre, setNombre] = useState(ingreso?.name || "");
  const [monto, setMonto] = useState(ingreso && ingreso.amount > 0 ? String(ingreso.amount) : "");
  const [fecha, setFecha] = useState(fechaInicial || "");
  const [cat, setCat] = useState(ingreso?.category || null);
  if (!ingreso || typeof document === "undefined") return null;

  const esFijo = tipo === "fijo";
  const guardar = () => {
    const f = fecha ? parseDateInput(fecha) : null;
    if (fecha && !f) { showToast("Esa fecha no es válida"); return; }
    const m = Number(monto);
    if (monto !== "" && (!Number.isFinite(m) || m < 0)) { showToast("Ese monto no es válido"); return; }

    if (esFijo) {
      setData(p => ({ ...p, incomeFixed: p.incomeFixed.map(i => i.id === ingreso.id ? {
        ...i,
        name: nombre.trim() || i.name,
        amount: m || 0,
        date: f ? f.toISOString() : null,
        day: f ? f.getDate() : null,
      } : i) }));
      onClose();
      showToast("Ingreso actualizado");
      return;
    }
    const mesDestino = f ? monthLabelOf(f) : null;
    setData(p => ({ ...p, incomeExtra: p.incomeExtra.map(i => i.id === ingreso.id ? {
      ...i,
      name: nombre.trim() || i.name,
      amount: m || i.amount,
      category: cat,
      ...(f ? { date: f.toISOString(), month: mesDestino } : {}),
    } : i) }));
    onClose();
    showToast(mesDestino && mesDestino !== curMonth ? "Pasó a " + mesDestino : "Ingreso actualizado");
  };

  return createPortal(
    <div style={{ position: "fixed", inset: 0, zIndex: 410 }} onClick={onClose}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }} />
      <div onClick={e => e.stopPropagation()} style={sheetStyle(kb)}>
        <div style={{ width: 40, height: 4, background: "#E0DCD4", borderRadius: 2, margin: "0 auto 20px" }} />
        <div style={{ fontSize: 20, fontWeight: 800, color: C.black, marginBottom: 16, fontFamily: FONT_TITLE }}>Editar ingreso</div>

        <div style={label}>Nombre</div>
        <input type="text" value={nombre} onChange={e => setNombre(e.target.value)} style={{ ...inputStyle, color: C.black, marginBottom: 14 }} />

        <div style={label}>Monto</div>
        <input type="number" inputMode="decimal" value={monto} onChange={e => setMonto(e.target.value)} placeholder="0" style={{ ...inputStyle, color: C.black, marginBottom: 14 }} />

        <div style={label}>{esFijo ? "Día en que entra (opcional)" : "Fecha en que entra"}</div>
        <input type="date" value={fecha} onChange={e => setFecha(e.target.value)} {...(esFijo && rango ? { min: rango.min, max: rango.max } : {})} style={{ ...inputStyle, color: C.black, marginBottom: 14 }} />

        {!esFijo && categorias.length > 0 && (
          <>
            <div style={label}>Categoría</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
              {categorias.map(c => {
                const sel = cat?.id === c.id;
                return (
                  <button key={c.id} onClick={() => setCat(sel ? null : c)} style={{ padding: "6px 12px", borderRadius: 20, border: "none", background: sel ? C.chocolate : "rgba(43,10,15,0.08)", color: sel ? C.lime : C.chocolate, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>{c.emoji} {c.name}</button>
                );
              })}
            </div>
          </>
        )}

        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <button onClick={guardar} style={{ flex: 1, padding: 14, borderRadius: 14, background: C.lime, color: C.chocolate, border: "none", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Guardar</button>
          <button onClick={onClose} style={{ flex: 1, padding: 14, borderRadius: 14, background: "rgba(43,10,15,0.1)", color: C.chocolate, border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Cancelar</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
