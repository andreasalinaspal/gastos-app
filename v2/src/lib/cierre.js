// F109: el resumen al cerrar el mes. Los primeros días del mes nuevo, una tarjeta
// en el Inicio cuenta cómo te fue el anterior: cuánto ahorraste, si cumpliste la
// meta y qué categoría cambió más. Se descarta una vez y no vuelve (la marca vive
// en `data.cierreVisto`, así que tampoco reaparece en otro dispositivo).
import { resumenDeMes, comparaConMesAnterior } from "./analisis";
import { estadoMeta, normalizaMeta } from "./meta";
import { getMonthLabel } from "./dates";

export const DIAS_VISIBLE = 7; // la tarjeta se ofrece durante los primeros 7 días del mes

// → null si no toca mostrarla, o { label, mes, comparacion, meta }.
export function resumenDeCierre(data, hoy = new Date()) {
  if (!data) return null;
  if (hoy.getDate() > DIAS_VISIBLE) return null;
  const label = getMonthLabel(-1);
  if (data.cierreVisto === label) return null;
  const mes = resumenDeMes(data, -1);
  // Un mes sin movimientos no es un cierre: es un mes que no usó la app.
  if (!(mes.ingresos > 0) && !(mes.gastos > 0)) return null;
  return {
    label,
    mes,
    comparacion: comparaConMesAnterior(data, -1),
    meta: estadoMeta(mes.ingresos, mes.ahorro, normalizaMeta(data.metaAhorroPct)),
  };
}
