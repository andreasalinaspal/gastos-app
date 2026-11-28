import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mesesConDatos, resumenDeMes, resumenDeVarios, categoriasDeConsumo, comparaConMesAnterior, mejorMes } from "./analisis";

// Todo el cálculo depende del reloj (getMonthData arma "este mes" con la fecha de hoy).
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 10, 28, 10, 0, 0)); }); // 28 nov 2026
afterEach(() => vi.useRealTimers());

const cat = (name, emoji = "🍽️") => ({ id: name, name, emoji });
const gasto = (id, month, amount, c, extra = {}) => ({ id, month, amount, date: "2026-11-10T17:00:00.000Z", category: c, description: id, ...extra });
const base = () => ({
  expenses: [], fixed: [], incomeFixed: [], incomeExtra: [], cardPayments: [], deudas: [],
  paymentMethods: [{ id: "cred", type: "credito" }, { id: "deb", type: "debito" }],
  categories: { gastos: [], ingresos: [] },
});

describe("mesesConDatos", () => {
  it("este mes siempre va, aunque esté vacío", () => {
    expect(mesesConDatos(base())).toEqual([0]);
  });
  it("incluye los meses que tienen gastos o ingresos, del más nuevo al más viejo", () => {
    const d = base();
    d.expenses.push(gasto("a", "Octubre 2026", 10, cat("Comida")));
    d.incomeFixed.push({ id: "i", month: "Setiembre 2026", amount: 100 });
    d.incomeFixed.push({ id: "j", month: "Septiembre 2026", amount: 100 });
    expect(mesesConDatos(d)).toEqual([0, -1, -2]);
  });
  it("un ingreso en cero no cuenta como dato", () => {
    const d = base(); d.incomeFixed.push({ id: "i", month: "Octubre 2026", amount: 0 });
    expect(mesesConDatos(d)).toEqual([0]);
  });
});

describe("resumenDeMes — criterio de caja de Balance", () => {
  it("ahorro = ingresos recibidos - gastos fijos pagados - lo que salió de la cuenta", () => {
    const d = base();
    d.incomeFixed.push({ id: "i", month: "Noviembre 2026", amount: 3000, day: 1 });
    d.fixed.push({ id: "f", month: "Noviembre 2026", amount: 1000, paid: true });
    d.expenses.push(gasto("g", "Noviembre 2026", 500, cat("Comida"), { paymentMethodId: "deb" }));
    const r = resumenDeMes(d, 0);
    expect(r.ingresos).toBe(3000);
    expect(r.gastos).toBe(1500);
    expect(r.ahorro).toBe(1500);
    expect(r.pct).toBe(50);
  });
  it("una compra con tarjeta no cuenta hasta que se paga; el pago sí", () => {
    const d = base();
    d.incomeFixed.push({ id: "i", month: "Noviembre 2026", amount: 1000, day: 1 });
    d.expenses.push(gasto("g", "Noviembre 2026", 400, cat("Comida"), { paymentMethodId: "cred" }));
    expect(resumenDeMes(d, 0).gastos).toBe(0);
    d.cardPayments.push({ id: "p", cardId: "cred", amount: 400, date: new Date(2026, 10, 20, 12).toISOString() });
    expect(resumenDeMes(d, 0).gastos).toBe(400);
  });
  it("sin ingresos no hay porcentaje", () => {
    expect(resumenDeMes(base(), 0).pct).toBeNull();
  });
});

describe("categoriasDeConsumo — compras en la fecha en que se hicieron", () => {
  it("cuenta las compras con tarjeta y deja afuera los pagos de tarjeta", () => {
    const d = base();
    d.expenses.push(gasto("a", "Noviembre 2026", 300, cat("Comida"), { paymentMethodId: "cred" }));
    d.expenses.push(gasto("b", "Noviembre 2026", 200, cat("Comida"), { paymentMethodId: "deb" }));
    d.expenses.push(gasto("c", "Noviembre 2026", 900, cat("Pago de tarjeta", "💳")));
    d.cardPayments.push({ id: "p", cardId: "cred", amount: 300, date: new Date(2026, 10, 20, 12).toISOString() });
    const r = categoriasDeConsumo(d, [0]);
    expect(r).toHaveLength(1);
    expect(r[0].name).toBe("Comida");
    expect(r[0].amount).toBe(500);
    expect(r[0].expenses).toHaveLength(2);
  });
  it("los dólares no se mezclan con los soles", () => {
    const d = base();
    d.expenses.push(gasto("a", "Noviembre 2026", 10, cat("Comida"), { currency: "USD" }));
    expect(categoriasDeConsumo(d, [0])).toEqual([]);
  });
  it("junta varios meses (el histórico) y ordena de mayor a menor", () => {
    const d = base();
    d.expenses.push(gasto("a", "Noviembre 2026", 100, cat("Ocio", "🎉")));
    d.expenses.push(gasto("b", "Octubre 2026", 500, cat("Comida")));
    d.expenses.push(gasto("c", "Octubre 2026", 50, cat("Ocio", "🎉")));
    const r = categoriasDeConsumo(d, [0, -1]);
    expect(r.map(c => [c.name, c.amount])).toEqual([["Comida", 500], ["Ocio", 150]]);
  });
});

describe("comparaConMesAnterior", () => {
  it("devuelve la categoría que más cambió en plata", () => {
    const d = base();
    d.expenses.push(gasto("a", "Octubre 2026", 100, cat("Comida")), gasto("b", "Octubre 2026", 400, cat("Compras", "🛍️")));
    d.expenses.push(gasto("c", "Noviembre 2026", 130, cat("Comida")), gasto("d", "Noviembre 2026", 500, cat("Compras", "🛍️")));
    const r = comparaConMesAnterior(d, 0);
    expect(r.nombre).toBe("Compras");
    expect(r.sube).toBe(true);
    expect(r.pct).toBe(25);
    expect(r.actual).toBe(500); expect(r.previo).toBe(400);
  });
  it("si bajó, lo dice", () => {
    const d = base();
    d.expenses.push(gasto("a", "Octubre 2026", 400, cat("Comida")), gasto("c", "Noviembre 2026", 100, cat("Comida")));
    const r = comparaConMesAnterior(d, 0);
    expect(r.sube).toBe(false); expect(r.pct).toBe(75);
  });
  it("sin mes anterior no hay con qué comparar", () => {
    const d = base(); d.expenses.push(gasto("c", "Noviembre 2026", 100, cat("Comida")));
    expect(comparaConMesAnterior(d, 0)).toBeNull();
  });
  it("una categoría nueva (sin base el mes anterior) no inventa un porcentaje", () => {
    const d = base();
    d.expenses.push(gasto("a", "Octubre 2026", 100, cat("Comida")), gasto("c", "Noviembre 2026", 100, cat("Comida")), gasto("n", "Noviembre 2026", 900, cat("Viajes", "✈️")));
    expect(comparaConMesAnterior(d, 0)).toBeNull(); // Comida no cambió y Viajes no tiene base
  });
});

describe("histórico", () => {
  it("suma varios meses y calcula el porcentaje del período", () => {
    const d = base();
    d.incomeFixed.push({ id: "i", month: "Noviembre 2026", amount: 1000, day: 1 }, { id: "j", month: "Octubre 2026", amount: 1000, day: 1 });
    d.fixed.push({ id: "f", month: "Noviembre 2026", amount: 500, paid: true }, { id: "g", month: "Octubre 2026", amount: 700, paid: true });
    const r = resumenDeVarios(d, [0, -1]);
    expect(r.ingresos).toBe(2000); expect(r.gastos).toBe(1200); expect(r.pct).toBe(40);
  });
  it("el mejor mes es el de mayor porcentaje, ignorando meses sin ingresos", () => {
    const m = mejorMes([{ label: "A", pct: 10 }, { label: "B", pct: 35 }, { label: "C", pct: null }]);
    expect(m.label).toBe("B");
    expect(mejorMes([{ pct: null }])).toBeNull();
    expect(mejorMes([])).toBeNull();
  });
});
