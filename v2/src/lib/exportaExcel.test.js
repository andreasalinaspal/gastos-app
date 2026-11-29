import { describe, it, expect } from "vitest";
import { movimientosDelMes, hojasDeMes, hojasDeAnio, mesesDelAnio, aniosConDatos } from "./exportaExcel";
import { getMonthLabel } from "./dates";

const mk = getMonthLabel(0);
const ahora = new Date();
const dia = (d) => new Date(ahora.getFullYear(), ahora.getMonth(), d, 12).toISOString();
const base = () => ({
  expenses: [
    { id: "e1", amount: 60, description: "Plin a Manuel", date: dia(2), month: mk, category: { id: "c1", name: "Familia", emoji: "🧑" }, paymentMethodId: "deb" },
    { id: "e2", amount: 200, description: "Zapatillas", date: dia(3), month: mk, category: { id: "c2", name: "Compras", emoji: "🛍️" }, paymentMethodId: "tc" },
    { id: "e3", amount: 20, description: "Pasaje", date: dia(4), month: mk, currency: "USD", paymentMethodId: "tc" },
  ],
  fixed: [{ id: "f1", name: "Alquiler", amount: 500, paid: true, month: mk }],
  incomeFixed: [{ id: "i1", name: "Sueldo", amount: 3000, month: mk, day: 1 }],
  incomeExtra: [{ id: "i2", name: "Plantilla", amount: 0, month: mk }],
  cardPayments: [{ id: "p1", cardId: "tc", amount: 150, currency: "PEN", date: dia(5), cycleKey: "x" }],
  paymentMethods: [{ id: "deb", type: "debito", name: "Débito" }, { id: "tc", type: "credito", name: "Amex" }],
  categories: { gastos: [], ingresos: [] }, deudas: [], budgets: {},
});

describe("movimientosDelMes", () => {
  const filas = movimientosDelMes(base(), 0);
  it("incluye gastos, compras con tarjeta, fijos, pagos de tarjeta e ingresos (sin plantillas en cero)", () => {
    expect(filas.map(f => f.tipo).sort()).toEqual(["Compra con tarjeta", "Compra con tarjeta", "Gasto", "Gasto fijo", "Ingreso", "Pago de tarjeta"]);
  });
  it("gastos en negativo, ingresos en positivo, y cada moneda en la suya", () => {
    expect(filas.find(f => f.desc === "Plin a Manuel").monto).toBe(-60);
    expect(filas.find(f => f.tipo === "Ingreso").monto).toBe(3000);
    const usd = filas.find(f => f.desc === "Pasaje");
    expect(usd.moneda).toBe("USD");
    expect(usd.monto).toBe(-20);
  });
  it("la compra con tarjeta avisa que se cuenta al pagar la tarjeta", () => {
    expect(filas.find(f => f.desc === "Zapatillas").cuenta).toMatch(/pagas la tarjeta/);
    expect(filas.find(f => f.desc === "Plin a Manuel").cuenta).toBe("Sí");
  });
});

describe("hojasDeMes y hojasDeAnio", () => {
  it("el mes trae Resumen y Movimientos con encabezado", () => {
    const r = hojasDeMes(base(), 0);
    expect(r.hojas.map(h => h.nombre)).toEqual(["Resumen", "Movimientos"]);
    expect(r.hojas[1].filas[1][0]).toBe("Fecha"); // la fila 1 es el título
    expect(r.hojas[1].filas).toHaveLength(8);
    expect(r.nombre).toMatch(/^qori-/);
  });
  it("el balance del resumen es lo que dice Balance: ingresos − gastos de caja", () => {
    const r = hojasDeMes(base(), 0);
    const fila = r.hojas[0].filas.find(f => f[0] && f[0].t === "Balance del mes (S/)");
    // 3000 − (60 de débito + 500 fijo + 150 pago de tarjeta) = 2290
    expect(fila[1].n).toBe(2290);
  });
  it("el año junta los meses con datos y totaliza", () => {
    const d = base();
    const anio = ahora.getFullYear();
    expect(mesesDelAnio(d, anio)).toEqual([0]);
    expect(aniosConDatos(d)).toEqual([anio]);
    const r = hojasDeAnio(d, anio);
    expect(r.hojas.map(h => h.nombre)).toEqual(["Por mes", "Movimientos"]);
    const total = r.hojas[0].filas.find(f => f[0] && f[0].t === "Total " + anio);
    expect(total[1].n).toBe(3000);
    expect(r.nombre).toBe("qori-" + anio);
  });
});
