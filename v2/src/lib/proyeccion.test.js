import { describe, it, expect } from "vitest";
import { mesQueViene, vencimientoDelCicloAbierto } from "./proyeccion";
import { getOpenCycle, getCycleFor } from "./cycles";

// Tarjeta que corta el 25 y se paga el 15 del mes siguiente.
const card = { id: "c", type: "credito", name: "Visa", cutoffDay: 25, paymentDay: 15, creditLine: 3000, openingBalance: 0, openingDate: "2026-01-01T12:00:00.000Z", archived: false };
const gasto = (id, amount, y, m, d, extra = {}) => ({ id, amount, paymentMethodId: "c", date: new Date(y, m, d, 12).toISOString(), ...extra });
const hoy = new Date(2026, 10, 28, 10); // 28 nov 2026: el ciclo abierto va del 26 nov al 25 dic

describe("getOpenCycle — lo que lleva en el ciclo que todavía no cerró", () => {
  it("cuenta solo lo comprado desde el último corte", () => {
    const g = [gasto("a", 500, 2026, 9, 20), gasto("b", 100, 2026, 10, 27), gasto("c", 50, 2026, 10, 28)];
    const r = getOpenCycle(card, g, hoy);
    expect(r.llevas).toBe(150);
  });
  it("el día del corte todavía es del ciclo anterior", () => {
    expect(getOpenCycle(card, [gasto("a", 80, 2026, 10, 25)], hoy).llevas).toBe(0);
  });
  it("no mezcla monedas", () => {
    const g = [gasto("a", 100, 2026, 10, 27), gasto("b", 40, 2026, 10, 27, { currency: "USD" })];
    expect(getOpenCycle(card, g, hoy, "PEN").llevas).toBe(100);
  });
  it("sin compras es cero, no falla", () => {
    const r = getOpenCycle(card, [], hoy);
    expect(r.llevas).toBe(0); expect(r.proyectado).toBeNull();
  });
  it("proyecta a su ritmo solo con 5 días de ciclo o más", () => {
    // día 3 del ciclo (28 nov es el día 3: 26,27,28): no proyecta
    expect(getOpenCycle(card, [gasto("a", 300, 2026, 10, 27)], hoy).proyectado).toBeNull();
    // 3 dic = día 8 de 30: 240 en 8 días → 30 por día → 900 en 30 días
    const r = getOpenCycle(card, [gasto("a", 240, 2026, 10, 27)], new Date(2026, 11, 3, 10));
    expect(r.cycle.dayOfCycle).toBe(8);
    expect(r.proyectado).toBe(r.llevas / 8 * r.cycle.totalDays);
  });
});

describe("mesQueViene", () => {
  it("lista las tarjetas con compras y suma lo que llevas", () => {
    const c2 = { ...card, id: "d", name: "Amex" };
    const g = [gasto("a", 200, 2026, 10, 27), { ...gasto("b", 300, 2026, 10, 28), paymentMethodId: "d" }];
    const r = mesQueViene([card, c2], g, hoy);
    expect(r.PEN.items.map(i => i.card.name).sort()).toEqual(["Amex", "Visa"]);
    expect(r.PEN.total).toBe(500);
    expect(r.USD.items).toEqual([]);
  });
  it("una tarjeta sin compras en el ciclo abierto no aparece", () => {
    const r = mesQueViene([card], [gasto("a", 500, 2026, 9, 20)], hoy);
    expect(r.PEN.items).toEqual([]);
    expect(r.PEN.total).toBe(0);
  });
  it("ordena por la fecha en que vence", () => {
    const tarde = { ...card, id: "t", name: "Tarde", paymentDay: 28 };
    const g = [gasto("a", 10, 2026, 10, 27), { ...gasto("b", 10, 2026, 10, 27), paymentMethodId: "t" }];
    const r = mesQueViene([tarde, card], g, hoy);
    expect(r.PEN.items[0].card.name).toBe("Visa");
  });
  it("una tarjeta archivada no cuenta", () => {
    expect(mesQueViene([{ ...card, archived: true }], [gasto("a", 10, 2026, 10, 27)], hoy).PEN.items).toEqual([]);
  });
  it("sin datos no se cae", () => {
    expect(mesQueViene(null, null, hoy).PEN.total).toBe(0);
  });
});

describe("vencimientoDelCicloAbierto", () => {
  it("sin la fecha del banco usa el cálculo del ciclo", () => {
    const cyc = getCycleFor(card, hoy);
    expect(vencimientoDelCicloAbierto(card, cyc, hoy).getTime()).toBe(cyc.paymentDate.getTime());
  });
  it("con la fecha del banco es ese día, un mes después del próximo vencimiento", () => {
    const c = { ...card, venceEl: "2026-12-22" }; // próximo vencimiento 22 dic → el siguiente 22 ene
    const d = vencimientoDelCicloAbierto(c, getCycleFor(c, hoy), hoy);
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2027, 0, 22]);
  });
  it("de diciembre pasa a enero del año siguiente", () => {
    const c = { ...card, venceEl: "2026-12-07" };
    const d = vencimientoDelCicloAbierto(c, getCycleFor(c, hoy), hoy);
    expect(d.getFullYear()).toBe(2027); expect(d.getMonth()).toBe(0);
  });
});
