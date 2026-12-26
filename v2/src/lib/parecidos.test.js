import { describe, it, expect } from "vitest";
import { buscaParecido, mismoComercio } from "./parecidos";

const item = { amount: 13.8, currency: "PEN", merchant: "Uber", occurredAt: new Date(2026, 11, 26, 18, 0).toISOString() };
const gasto = (dia, extra = {}) => ({ id: "g" + dia, amount: 13.8, date: new Date(2026, 11, dia, 12).toISOString(), description: "DLC*UBER RIDES", ...extra });

describe("buscaParecido", () => {
  it("avisa con mismo monto el mismo día, aunque el comercio se llame distinto", () => {
    expect(buscaParecido(item, { expenses: [gasto(26, { description: "Taxi" })] })).toBeTruthy();
  });
  it("a un día de distancia solo si es el mismo comercio", () => {
    expect(buscaParecido(item, { expenses: [gasto(25)] })).toBeTruthy();
    expect(buscaParecido(item, { expenses: [gasto(25, { description: "Tambo" })] })).toBe(null);
  });
  it("no avisa con otro monto, otra moneda o dos días después", () => {
    expect(buscaParecido(item, { expenses: [gasto(26, { amount: 14 }), gasto(26, { currency: "USD" }), gasto(24)] })).toBe(null);
  });
  it("prefiere el del mismo día", () => {
    expect(buscaParecido(item, { expenses: [gasto(25), gasto(26)] }).id).toBe("g26");
  });
  it("un pago de tarjeta se compara con los pagos, no con los gastos", () => {
    const pago = { ...item, esPago: true };
    expect(buscaParecido(pago, { expenses: [gasto(26)] })).toBe(null);
    expect(buscaParecido(pago, { cardPayments: [gasto(26)] })).toBeTruthy();
  });
  it("reconoce el mismo comercio escrito de dos formas", () => {
    expect(mismoComercio("Cabify Pe", "Rapyd Cabif")).toBe(true);
    expect(mismoComercio("Uber", "Tambo Benavides")).toBe(false);
  });
});
