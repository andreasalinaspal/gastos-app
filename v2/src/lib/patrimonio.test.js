import { describe, it, expect } from "vitest";
import { totalCuentas, resumenInversion, totalInversiones, repartoInversiones, deudaTarjetas, patrimonio, conValor, conAporte, resumenCuotas, conValorCuota, horizonteEnDias, parseRentabilidades, formatRentabilidades, rescateSinComision, alertasDeFondos } from "./patrimonio";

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

describe("fondo por cuotas (F121)", () => {
  const fondo = (o = {}) => ({
    id: "f", name: "IF Acciones", tipo: "fondo", moneda: "PEN", maxCuota: 169.0777,
    aportes: [{ id: "a", fecha: "2026-11-06T17:00:00.000Z", monto: 500, cuotas: 2.9968, precioCuota: 166.842 }],
    valores: [
      { id: "v1", fecha: "2026-11-06T17:00:00.000Z", valor: 500, valorCuota: 166.842 },
      { id: "v2", fecha: "2026-11-26T17:00:00.000Z", valor: 473.44, valorCuota: 157.9829 },
    ], ...o,
  });
  const hoy = new Date("2026-11-29T12:00:00.000Z");
  it("calcula rentabilidad real, lo que falta para quedar en cero y la distancia al máximo", () => {
    const r = resumenCuotas(fondo(), hoy);
    expect(r.cuotas).toBe(2.9968);
    expect(r.precioPromedio).toBe(166.842);
    expect(r.valorCuota).toBe(157.9829);
    expect(r.pct).toBe(-5.31);
    expect(r.faltaPct).toBe(5.6);
    expect(r.distMax).toBe(-6.56);
    expect(r.recuperada).toBe(false);
    expect(r.dias).toBe(23);
    expect(r.pocoTiempo).toBe(true);
  });
  it("el máximo solo se muestra si de verdad superó tu compra y el valor de hoy", () => {
    expect(resumenCuotas(fondo(), hoy).mostrarMaximo).toBe(true);
    expect(resumenCuotas(fondo({ maxCuota: undefined }), hoy).mostrarMaximo).toBe(false);
  });
  it("sin datos de cuotas devuelve null y la inversión sigue por total", () => {
    expect(resumenCuotas({ aportes: [{ monto: 500, fecha: "2026-11-06" }], valores: [] })).toBeNull();
  });
  it("con más de 90 días ya no es poco tiempo", () => {
    expect(resumenCuotas(fondo(), new Date("2027-03-01T12:00:00.000Z")).pocoTiempo).toBe(false);
  });
  it("precio promedio ponderado con varios aportes", () => {
    const f = fondo({ aportes: [
      { id: "a", fecha: "2026-11-06", monto: 500, cuotas: 3, precioCuota: 166.6667 },
      { id: "b", fecha: "2026-11-20", monto: 300, cuotas: 2, precioCuota: 150 },
    ] });
    const r = resumenCuotas(f, hoy);
    expect(r.cuotas).toBe(5);
    expect(r.precioPromedio).toBe(160);
  });
  it("el aviso de caída se dispara bajo el umbral desde tu compra", () => {
    expect(resumenCuotas(fondo({ avisoCaidaPct: 10 }), hoy).disparado).toBe(false);
    expect(resumenCuotas(fondo({ avisoCaidaPct: 10 }), hoy).umbral).toBe(150.1578);
    expect(resumenCuotas(fondo({ avisoCaidaPct: 5 }), hoy).disparado).toBe(true);
  });
  it("conValorCuota: el total es tus cuotas por el valor cuota", () => {
    const i = conValorCuota(fondo(), 170.5, "2026-11-29T12:00:00.000Z", "n");
    const ult = i.valores[i.valores.length - 1];
    expect(ult.valor).toBe(510.95);
    expect(ult.valorCuota).toBe(170.5);
    expect(resumenCuotas(i, hoy).recuperada).toBe(true);
  });
  it("un aporte con cuotas suma cuotas y registra el precio de ese día", () => {
    const i = conAporte(fondo(), 300, "2026-11-29T12:00:00.000Z", { aporte: "p", valor: "q" }, { cuotas: 1.8, precioCuota: 166.6667 });
    const r = resumenCuotas(i, hoy);
    expect(r.cuotas).toBe(4.7968);
    expect(i.valores[i.valores.length - 1].valorCuota).toBe(166.6667);
  });
});

describe("datos del fondo (F123)", () => {
  const f = { aportes: [{ id: "a", fecha: "2026-11-06T17:00:00.000Z", monto: 500, cuotas: 2.9968, precioCuota: 166.842 }], valores: [{ id: "v", fecha: "2026-11-27T17:00:00.000Z", valor: 485.8, valorCuota: 162.1061 }], fondo: { horizonteAnios: 5, permanenciaDias: 30, comisionRescate: "0.5% + IGV" } };
  it("el horizonte sale del fondo y, sin él, son 90 días", () => {
    expect(horizonteEnDias(f)).toBe(1825);
    expect(horizonteEnDias({})).toBe(90);
    expect(resumenCuotas(f, new Date("2026-11-29T12:00:00Z")).horizonteDias).toBe(1825);
    expect(resumenCuotas(f, new Date("2026-11-29T12:00:00Z")).pocoTiempo).toBe(true);
  });
  it("lee y escribe la rentabilidad por año", () => {
    const r = parseRentabilidades("2022: -7.43, 2023 13.98\n2025: 33.95%");
    expect(r).toEqual([{ periodo: "2022", pct: -7.43 }, { periodo: "2023", pct: 13.98 }, { periodo: "2025", pct: 33.95 }]);
    expect(formatRentabilidades(r)).toBe("2022: -7.43, 2023: 13.98, 2025: 33.95");
    expect(parseRentabilidades("")).toEqual([]);
    expect(parseRentabilidades("Últimos 12 meses: 31.02")[0]).toEqual({ periodo: "Últimos 12 meses", pct: 31.02 });
  });
  it("rescate sin comisión: 30 días desde la última suscripción", () => {
    const r = rescateSinComision(f, new Date("2026-11-29T12:00:00Z"));
    expect(r.desde.slice(0, 10)).toBe("2026-12-06");
    expect(r.faltan).toBe(7);
    expect(r.libre).toBe(false);
    expect(rescateSinComision(f, new Date("2026-12-10T12:00:00Z")).libre).toBe(true);
    expect(rescateSinComision({ aportes: f.aportes }, new Date())).toBeNull();
  });
});

describe("alertasDeFondos (F124)", () => {
  const f = (aviso) => ({ id: "f", name: "IF Acciones", tipo: "fondo", moneda: "PEN", avisoCaidaPct: aviso,
    aportes: [{ id: "a", fecha: "2026-11-06", monto: 500, cuotas: 3, precioCuota: 100 }],
    valores: [{ id: "v", fecha: "2026-11-27", valor: 270, valorCuota: 90 }] });
  it("avisa solo si cayó más que el límite elegido", () => {
    expect(alertasDeFondos([f(10)])).toHaveLength(1);
    expect(alertasDeFondos([f(10)])[0].caidaPct).toBe(10);
    expect(alertasDeFondos([f(15)])).toHaveLength(0);
  });
  it("sin aviso activado, nada", () => {
    expect(alertasDeFondos([f(null)])).toHaveLength(0);
    expect(alertasDeFondos(undefined)).toEqual([]);
  });
});
