import { useState } from "react";
import { C } from "../../theme";
import { useStore } from "../../state/store";
import { getMonthLabel } from "../../lib/dates";
import { hojasDeMes, hojasDeAnio, aniosConDatos, mesesDelAnio, descargaXlsx } from "../../lib/exportaExcel";
import { Hoja, Chips, BotonLima } from "../shared/PlataUI";

// F127: la hoja de "Exportar a Excel" de Balance. Un mes (el que estás viendo) o
// todo un año; baja un .xlsx con Resumen y Movimientos.
export default function ExportaExcel({ offset, onClose, showToast }) {
  const data = useStore(s => s.data);
  const o = typeof offset === "number" ? offset : 0; // en "Histórico" se ofrece el mes actual
  const anios = aniosConDatos(data);
  const anioDelMes = new Date(new Date().getFullYear(), new Date().getMonth() + o, 1).getFullYear();
  const [modo, setModo] = useState("mes");
  const [anio, setAnio] = useState(anios.includes(anioDelMes) ? anioDelMes : (anios[0] || new Date().getFullYear()));
  const nMeses = mesesDelAnio(data, anio).length;

  const exportar = () => {
    const r = modo === "mes" ? hojasDeMes(data, o) : hojasDeAnio(data, anio);
    const ok = descargaXlsx(r.nombre, r.hojas);
    if (showToast) showToast(ok ? "Excel descargado" : "No se pudo crear el Excel");
    if (ok) onClose();
  };

  return (
    <Hoja titulo="Exportar a Excel" sub="Baja un archivo con un resumen y todos los movimientos: gastos, pagos de tarjeta e ingresos. Soles y dólares van en columnas separadas." onClose={onClose}>
      <Chips opciones={[{ id: "mes", label: getMonthLabel(o) }, { id: "anio", label: "Todo el año" }]} valor={modo} onChange={setModo} />
      {modo === "anio" && (
        <div style={{ marginTop: 12 }}>
          {anios.length > 1 && <Chips opciones={anios.map(a => ({ id: a, label: String(a) }))} valor={anio} onChange={setAnio} />}
          <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.45, marginTop: 10 }}>{nMeses} {nMeses === 1 ? "mes con datos" : "meses con datos"} en {anio}, uno por fila en el resumen.</div>
        </div>
      )}
      <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.45, margin: "14px 0" }}>
        Las compras con tarjeta aparecen marcadas: cuentan como gasto el día que pagas la tarjeta, igual que en Balance.
      </div>
      <BotonLima onClick={exportar}>Descargar Excel</BotonLima>
    </Hoja>
  );
}
