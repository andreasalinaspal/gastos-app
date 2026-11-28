// F104: cuánto vence el mes que viene, tarjeta por tarjeta.
//
// Su problema de origen: satura las tarjetas sin ver cuánto le llega después.
// Lo que compra HOY con la tarjeta no se paga en el próximo vencimiento (ese es el
// estado de cuenta que ya cerró) sino en el siguiente. Acá se ve ese siguiente.
//
// Solo cuenta lo que ya compró en el ciclo abierto; no inventa lo que falta por
// comprar. La proyección a su ritmo va aparte y rotulada como estimado.
import { CURRENCIES, hasLine, getOpenCycle } from "./cycles";
import { proximaFechaDePago } from "./abonos";

const redondea = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Cuándo vence el estado de cuenta del ciclo abierto. Si ella copió del banco la
// fecha de pago real (`venceEl`), manda: es ese mismo día pero un mes después del
// próximo vencimiento. Sin ella, el cálculo del ciclo.
export function vencimientoDelCicloAbierto(card, cycle, now = new Date()) {
  const prox = proximaFechaDePago(card, now);
  if (prox) {
    const f = prox.fecha;
    const dia = f.getDate();
    const y = f.getMonth() === 11 ? f.getFullYear() + 1 : f.getFullYear();
    const m = (f.getMonth() + 1) % 12;
    const ultimo = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(dia, ultimo), 12, 0, 0, 0);
  }
  return cycle.paymentDate;
}

// → { PEN: { items, total, totalProyectado }, USD: {...} }
// Cada item: { card, llevas, proyectado, cutoff, dueDate, dayOfCycle, totalDays }.
// Las tarjetas sin compras en el ciclo abierto no aparecen.
export function mesQueViene(cards, expenses, now = new Date()) {
  const activas = (cards || []).filter(c => c && c.type === "credito" && !c.archived);
  const out = {};
  for (const cur of CURRENCIES) {
    const items = activas
      .filter(card => hasLine(card, cur))
      .map(card => {
        const { cycle, llevas, proyectado } = getOpenCycle(card, expenses, now, cur);
        return {
          card, llevas, proyectado,
          cutoff: cycle.end,
          dueDate: vencimientoDelCicloAbierto(card, cycle, now),
          dayOfCycle: cycle.dayOfCycle, totalDays: cycle.totalDays,
        };
      })
      .filter(it => it.llevas > 0)
      .sort((a, b) => a.dueDate - b.dueDate);
    out[cur] = {
      items,
      total: redondea(items.reduce((s, it) => s + it.llevas, 0)),
      // El total estimado usa la proyección donde la hay y, donde no, lo que ya lleva.
      totalProyectado: redondea(items.reduce((s, it) => s + (it.proyectado !== null ? it.proyectado : it.llevas), 0)),
    };
  }
  return out;
}
