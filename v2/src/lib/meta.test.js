import { describe, it, expect } from "vitest";
import { normalizaMeta, estadoMeta, mesesQueCumplen } from "./meta";

describe("normalizaMeta", () => {
  it("acepta un porcentaje entre 1 y 90", () => {
    expect(normalizaMeta(20)).toBe(20);
    expect(normalizaMeta("15")).toBe(15);
    expect(normalizaMeta(19.6)).toBe(20);
    expect(normalizaMeta(1)).toBe(1);
    expect(normalizaMeta(90)).toBe(90);
  });
  it("rechaza lo que no sirve", () => {
    for (const v of [0, -5, 91, 150, "", null, undefined, "abc", NaN]) expect(normalizaMeta(v)).toBeNull();
  });
});

describe("estadoMeta", () => {
  it("cumple cuando ahorra lo que se propuso", () => {
    const e = estadoMeta(3000, 900, 20); // meta 600
    expect(e.metaMonto).toBe(600);
    expect(e.cumple).toBe(true);
    expect(e.sobra).toBe(300);
    expect(e.falta).toBe(0);
  });
  it("si no llega, dice cuánto le falta", () => {
    const e = estadoMeta(3000, 400, 20);
    expect(e.cumple).toBe(false);
    expect(e.falta).toBe(200);
    expect(e.sobra).toBe(0);
  });
  it("justo en la meta cuenta como cumplida", () => {
    expect(estadoMeta(1000, 200, 20).cumple).toBe(true);
  });
  it("ahorro negativo (gastó más de lo que entró) no cumple", () => {
    const e = estadoMeta(1000, -50, 10);
    expect(e.cumple).toBe(false);
    expect(e.falta).toBe(150);
  });
  it("sin meta o sin ingresos no hay nada que comparar", () => {
    expect(estadoMeta(3000, 900, null)).toBeNull();
    expect(estadoMeta(3000, 900, 0)).toBeNull();
    expect(estadoMeta(0, 0, 20)).toBeNull();
    expect(estadoMeta(null, 100, 20)).toBeNull();
  });
});

describe("mesesQueCumplen", () => {
  it("cuenta los meses que cumplieron, ignorando los que no tuvieron ingresos", () => {
    const r = [{ ingresos: 1000, ahorro: 300 }, { ingresos: 1000, ahorro: 100 }, { ingresos: 0, ahorro: 0 }, { ingresos: 2000, ahorro: 400 }];
    expect(mesesQueCumplen(r, 20)).toEqual({ cumplidos: 2, total: 3 });
  });
  it("sin meta o sin datos no cuenta nada", () => {
    expect(mesesQueCumplen([{ ingresos: 1000, ahorro: 300 }], null)).toEqual({ cumplidos: 0, total: 0 });
    expect(mesesQueCumplen(null, 20)).toEqual({ cumplidos: 0, total: 0 });
  });
});
