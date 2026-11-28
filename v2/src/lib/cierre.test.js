import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { resumenDeCierre } from "./cierre";

const cat = (name) => ({ id: name, name, emoji: "🍽️" });
const gasto = (id, month, amount, c) => ({ id, month, amount, date: "2026-10-10T17:00:00.000Z", category: c, description: id });
const base = () => ({
  expenses: [], fixed: [], incomeFixed: [], incomeExtra: [], cardPayments: [], deudas: [],
  paymentMethods: [{ id: "deb", type: "debito" }], categories: { gastos: [], ingresos: [] },
});
const conOctubre = () => {
  const d = base();
  d.incomeFixed.push({ id: "i", month: "Octubre 2026", amount: 3000, day: 1 });
  d.fixed.push({ id: "f", month: "Octubre 2026", amount: 1000, paid: true });
  d.expenses.push({ ...gasto("a", "Octubre 2026", 500, cat("Comida")), paymentMethodId: "deb" });
  return d;
};

describe("resumenDeCierre", () => {
  afterEach(() => vi.useRealTimers());
  const en = (y, m, d) => { vi.useFakeTimers(); vi.setSystemTime(new Date(y, m, d, 10)); };

  it("los primeros días del mes cuenta cómo te fue el anterior", () => {
    en(2026, 10, 2); // 2 nov
    const r = resumenDeCierre(conOctubre(), new Date());
    expect(r.label).toBe("Octubre 2026");
    expect(r.mes.ingresos).toBe(3000);
    expect(r.mes.gastos).toBe(1500);
    expect(r.mes.pct).toBe(50);
  });
  it("pasados los 7 días ya no se ofrece", () => {
    en(2026, 10, 8);
    expect(resumenDeCierre(conOctubre(), new Date())).toBeNull();
    en(2026, 10, 7);
    expect(resumenDeCierre(conOctubre(), new Date())).not.toBeNull();
  });
  it("una vez descartada no vuelve", () => {
    en(2026, 10, 2);
    const d = { ...conOctubre(), cierreVisto: "Octubre 2026" };
    expect(resumenDeCierre(d, new Date())).toBeNull();
  });
  it("un mes vacío no es un cierre", () => {
    en(2026, 10, 2);
    expect(resumenDeCierre(base(), new Date())).toBeNull();
  });
  it("trae el estado de la meta cuando hay una", () => {
    en(2026, 10, 2);
    const d = { ...conOctubre(), metaAhorroPct: 60 }; // ahorró 50%: no llega
    const r = resumenDeCierre(d, new Date());
    expect(r.meta.cumple).toBe(false);
    expect(r.meta.falta).toBe(300);
    expect(resumenDeCierre(conOctubre(), new Date()).meta).toBeNull();
  });
  it("el 1 de enero cuenta diciembre del año anterior", () => {
    en(2027, 0, 1);
    const d = base();
    d.incomeFixed.push({ id: "i", month: "Diciembre 2026", amount: 1000, day: 1 });
    expect(resumenDeCierre(d, new Date()).label).toBe("Diciembre 2026");
  });
  it("sin datos no se cae", () => {
    en(2026, 10, 2);
    expect(resumenDeCierre(null)).toBeNull();
  });
});
