import { describe, it, expect } from "vitest";
import { buscaGastos, resumenBusqueda, palabrasDe } from "./busqueda";

const g = (id, description, amount, date, extra = {}) => ({ id, description, amount, date, ...extra });
const medios = [{ id: "m1", name: "Visa BCP" }, { id: "m2", name: "Efectivo" }];
const lista = [
  g("1", "UBER BV", 12, "2026-09-10T12:00:00.000Z", { category: { id: "t", name: "Transporte" }, paymentMethodId: "m1" }),
  g("2", "Uber", 15, "2026-11-02T12:00:00.000Z", { category: { id: "t", name: "Transporte" }, paymentMethodId: "m2" }),
  g("3", "Menú del día", 20, "2026-10-05T12:00:00.000Z", { category: { id: "c", name: "Comida" }, subcategory: { id: "a", name: "Almuerzo" }, paymentMethodId: "m2" }),
  g("4", "UBER USD", 4, "2026-10-20T12:00:00.000Z", { currency: "USD", category: { id: "t", name: "Transporte" } }),
];

describe("buscaGastos", () => {
  it("encuentra por comercio, sin importar mayúsculas", () => {
    expect(buscaGastos(lista, "uber", medios).map(e => e.id)).toEqual(["2", "4", "1"]);
  });
  it("no distingue tildes: 'menu' encuentra 'Menú'", () => {
    expect(buscaGastos(lista, "menu", medios).map(e => e.id)).toEqual(["3"]);
  });
  it("busca también por categoría, subcategoría y medio de pago", () => {
    expect(buscaGastos(lista, "transporte", medios)).toHaveLength(3);
    expect(buscaGastos(lista, "almuerzo", medios).map(e => e.id)).toEqual(["3"]);
    expect(buscaGastos(lista, "efectivo", medios).map(e => e.id)).toEqual(["2", "3"]);
  });
  it("todas las palabras tienen que aparecer, en cualquier orden", () => {
    expect(buscaGastos(lista, "uber visa", medios).map(e => e.id)).toEqual(["1"]);
    expect(buscaGastos(lista, "visa uber", medios).map(e => e.id)).toEqual(["1"]);
    expect(buscaGastos(lista, "uber comida", medios)).toEqual([]);
  });
  it("sale del más nuevo al más viejo", () => {
    const f = buscaGastos(lista, "uber", medios).map(e => e.date);
    expect([...f].sort().reverse()).toEqual(f);
  });
  it("una letra sola o la consulta vacía no devuelve todo", () => {
    expect(buscaGastos(lista, "", medios)).toEqual([]);
    expect(buscaGastos(lista, "   ", medios)).toEqual([]);
    expect(buscaGastos(lista, "u", medios)).toEqual([]);
  });
  it("datos raros no rompen", () => {
    expect(buscaGastos(null, "uber")).toEqual([]);
    expect(buscaGastos([null, {}, { description: null }], "uber")).toEqual([]);
    expect(palabrasDe(null)).toEqual([]);
  });
});

describe("resumenBusqueda", () => {
  it("suma soles y dólares por separado", () => {
    const r = resumenBusqueda(buscaGastos(lista, "uber", medios));
    expect(r.n).toBe(3);
    expect(r.totalPEN).toBe(27);
    expect(r.totalUSD).toBe(4);
  });
  it("calcula el promedio por mes cuando abarca varios meses", () => {
    const r = resumenBusqueda(buscaGastos(lista, "uber", medios)); // setiembre a noviembre = 3 meses
    expect(r.meses).toBe(3);
    expect(r.promedioMesPEN).toBe(9);
  });
  it("con un solo mes no hay promedio que valga", () => {
    expect(resumenBusqueda([lista[0]]).promedioMesPEN).toBeNull();
  });
  it("sin resultados no se cae", () => {
    expect(resumenBusqueda([])).toEqual({ n: 0, totalPEN: 0, totalUSD: 0, meses: 0, promedioMesPEN: null });
    expect(resumenBusqueda(null).n).toBe(0);
  });
});
