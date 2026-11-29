import { describe, it, expect } from "vitest";
import { totalCuentas, resumenInversion, totalInversiones, repartoInversiones, deudaTarjetas, patrimonio, conValor, conAporte } from "./patrimonio";

const inv = (o = {}) => ({ id: "i1", name: "IF Acciones", tipo: "fondo", moneda: "PEN", aportes: [], valores: [], ...o });

describe("totalCuentas", () => {
  it("suma por moneda sin mezclar soles con dólares", () => {
    const t = totalCuentas([{ moneda: "PEN", saldo: 3493.2 }, { moneda: "PEN", saldo: 2318.19 }, { moneda: "USD", saldo: 301.31 }, { moneda: "USD", saldo: 0.44 }]);
    expect(t).toEqual({ PEN: 5811.39, USD: 301.75 });
  });
  it("sin cuentas, todo en cero", () => { expect(totalCuentas(undefined)).toEqual({ PEN: 0, USD: 0 }); });
});

describe("resumenInversion", () => {
  it("calcula valor actual, aportado y ganancia", () => {
    const r = resumenInversion(inv({
      aportes: [{ id: "a", fecha: "2026-10-01", monto: 500 }],
      valores: [{ id: "v1", fecha: "2026-10-01", valor: 500 }, { id: "v2", fecha: "2026-11-29", valor: 473.44 }, { id: "v3", fecha: "2026-11-01", valor: 512.3 }],
    }));
    expect(r.actual).toBe(473.44);
    expect(r.aportado).toBe(500);
    expect(r.ganancia).toBe(-26.56);
    expect(r.pct).toBe(-5.31);
    expect(r.mejor).toBe(512.3);
    expect(r.peor).toBe(473.44);
    expect(r.desde).toBe("2026-10-01");
  });
  it("sin aportes no inventa ganancia", () => {
    const r = resumenInversion(inv({ valores: [{ id: "v", fecha: "2026-11-29", valor: 473.44 }] }));
    expect(r.actual).toBe(473.44);
    expect(r.ganancia).toBeNull();
    expect(r.pct).toBeNull();
  });
  it("sin valores, vale 0", () => { expect(resumenInversion(inv()).actual).toBe(0); });
});

describe("totalInversiones y reparto", () => {
  const lista = [
    inv({ id: "a", valores: [{ id: "1", fecha: "2026-11-29", valor: 473.44 }], aportes: [{ id: "x", fecha: "2026-10-01", monto: 500 }] }),
    inv({ id: "b", tipo: "deposito", valores: [{ id: "2", fecha: "2026-11-29", valor: 1000 }] }),
    inv({ id: "c", moneda: "USD", valores: [{ id: "3", fecha: "2026-11-29", valor: 200 }] }),
  ];
  it("separa monedas y la ganancia solo cuenta lo que tiene aportes", () => {
    const t = totalInversiones(lista);
    expect(t.PEN.valor).toBe(1473.44);
    expect(t.PEN.ganancia).toBe(-26.56);
    expect(t.PEN.aportado).toBe(500);
    expect(t.USD.valor).toBe(200);
    expect(t.USD.ganancia).toBeNull();
  });
  it("reparte por tipo en una moneda", () => {
    const r = repartoInversiones(lista, "PEN");
    expect(r.map(x => x.tipo)).toEqual(["deposito", "fondo"]);
    expect(r[0].pct + r[1].pct).toBe(100);
  });
});

describe("deudaTarjetas y patrimonio", () => {
  const data = {
    expenses: [], cardPayments: [],
    paymentMethods: [
      { id: "e", type: "efectivo", name: "Efectivo" },
      { id: "t1", type: "credito", name: "AMEX", creditLine: 6000, openingBalance: 1690.48, openingDate: "2026-01-01T00:00:00.000Z", enProceso: 308.05, lines: { PEN: { creditLine: 6000, openingBalance: 1690.48, openingDate: "2026-01-01T00:00:00.000Z" } } },
      { id: "t2", type: "credito", name: "Vieja", archived: true, creditLine: 1000, openingBalance: 500, openingDate: "2026-01-01T00:00:00.000Z" },
    ],
    cuentas: [{ id: "c", moneda: "PEN", saldo: 3000 }, { id: "d", moneda: "USD", saldo: 100 }],
    inversiones: [inv({ valores: [{ id: "v", fecha: "2026-11-29", valor: 500 }] })],
  };
  it("suma deuda y compras en proceso; ignora archivadas", () => {
    expect(deudaTarjetas(data)).toEqual({ PEN: 1998.53, USD: 0 });
  });
  it("patrimonio neto por moneda", () => {
    const p = patrimonio(data);
    expect(p.PEN).toEqual({ cuentas: 3000, inversiones: 500, tarjetas: 1998.53, neto: 1501.47 });
    expect(p.USD.neto).toBe(100);
  });
  it("sin datos nuevos no se rompe", () => {
    expect(patrimonio({ paymentMethods: [] }).PEN.neto).toBe(0);
  });
});

describe("conValor y conAporte", () => {
  it("un valor del mismo día reemplaza al anterior", () => {
    let i = conValor(inv(), 100, "2026-11-29T10:00:00.000Z", "a");
    i = conValor(i, 120, "2026-11-29T18:00:00.000Z", "b");
    expect(i.valores).toHaveLength(1);
    expect(i.valores[0].valor).toBe(120);
  });
  it("un aporte suma a lo aportado y sube el valor lo mismo", () => {
    let i = conValor(inv(), 473.44, "2026-11-20", "a");
    i = conAporte(i, 100, "2026-11-29", { aporte: "p", valor: "b" });
    const r = resumenInversion(i);
    expect(r.aportado).toBe(100);
    expect(r.actual).toBe(573.44);
  });
});
