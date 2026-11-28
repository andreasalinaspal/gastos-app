import { describe, it, expect } from "vitest";
import { sugerirCategoria } from "./comercios";

const comida = { id: "c1", name: "Comida", emoji: "🍽️" };
const mama = { id: "c2", name: "Mamá", emoji: "👩" };
const g = (description, category, extra = {}) => ({ id: Math.random().toString(36), description, category, date: "2026-11-10T12:00:00.000Z", ...extra });

describe("sugerirCategoria (F96)", () => {
  it("sin antecedentes no sugiere nada", () => {
    expect(sugerirCategoria([], "Starbucks", [comida])).toBeNull();
    expect(sugerirCategoria(null, "Starbucks", [comida])).toBeNull();
  });

  it("sugiere la categoría que ya usó en ese comercio", () => {
    const r = sugerirCategoria([g("Plin a Mary E Palma R", mama)], "Plin a Mary E Palma R", [comida, mama]);
    expect(r.category.id).toBe("c2");
    expect(r.n).toBe(1); expect(r.total).toBe(1);
  });

  it("el comercio llega escrito distinto pero es el mismo", () => {
    const r = sugerirCategoria([g("NETFLIX.COM", comida)], "Netflix 1234", [comida]);
    expect(r && r.category.id).toBe("c1");
  });

  it("gana la que más usó", () => {
    const hist = [g("Wong", comida), g("Wong", comida), g("Wong", mama)];
    const r = sugerirCategoria(hist, "WONG", [comida, mama]);
    expect(r.category.id).toBe("c1");
    expect(r.n).toBe(2); expect(r.total).toBe(3);
  });

  it("si empatan, gana la más reciente", () => {
    const hist = [g("Wong", comida, { date: "2026-09-01T12:00:00.000Z" }), g("Wong", mama, { date: "2026-11-01T12:00:00.000Z" })];
    expect(sugerirCategoria(hist, "Wong", [comida, mama]).category.id).toBe("c2");
  });

  it("no resucita una categoría que ya borró", () => {
    const hist = [g("Wong", comida), g("Wong", comida), g("Wong", mama)];
    // Comida ya no existe: se cae a la siguiente.
    expect(sugerirCategoria(hist, "Wong", [mama]).category.id).toBe("c2");
    expect(sugerirCategoria(hist, "Wong", [])).toBeNull();
  });

  it("conserva la subcategoría si todavía existe", () => {
    const sub = { id: "s1", name: "Almuerzo" };
    const catConSub = { ...comida, subcategories: [sub] };
    const r = sugerirCategoria([g("Menú", comida, { subcategory: sub })], "Menú", [catConSub]);
    expect(r.subcategory.id).toBe("s1");
    const sinSub = sugerirCategoria([g("Menú", comida, { subcategory: sub })], "Menú", [{ ...comida, subcategories: [] }]);
    expect(sinSub.subcategory).toBeNull();
  });

  it("un comercio con nombre muy corto o vacío no sugiere (evita falsos positivos)", () => {
    expect(sugerirCategoria([g("A", comida)], "A", [comida])).toBeNull();
    expect(sugerirCategoria([g("", comida)], "", [comida])).toBeNull();
  });

  it("gastos sin categoría se ignoran", () => {
    expect(sugerirCategoria([g("Wong", null), { description: "Wong" }], "Wong", [comida])).toBeNull();
  });
});
