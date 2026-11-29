import { describe, it, expect } from "vitest";
import { tamanoQueCabe } from "./format";

// F59: el monto grande de la tarjeta del Inicio se salía del cuadro. Syne es muy
// ancha: a 19px "S/2,295.93" ocupa 160px (medido en pantalla) y la tarjeta tiene
// 124px útiles.
describe("tamanoQueCabe", () => {
  const ANCHO = 122;

  // Anchos medidos en el navegador a 19px, para verificar que el tamaño que
  // devuelve de verdad cabe y no solo "se ve razonable".
  const MEDIDO_A_19 = {
    "S/143.89": 128,
    "S/956.3": 118,
    "S/2,295.93": 160.8,
    "S/3,965.37": 164.2,
    "S/12,295.93": 170.4,
    "S/112,295.93": 179.9,
  };

  it("un monto corto usa el tamaño máximo", () => {
    expect(tamanoQueCabe("S/0", ANCHO, 19)).toBe(19);
  });

  it("el caso de su captura: S/2,295.93 baja para caber", () => {
    const px = tamanoQueCabe("S/2,295.93", ANCHO, 19);
    expect(px).toBeLessThan(19);
    // Ancho real = medido a 19px × (tamaño / 19)
    expect(MEDIDO_A_19["S/2,295.93"] * (px / 19)).toBeLessThanOrEqual(124);
  });

  it("todo monto medido cabe en la tarjeta con el tamaño que se le da", () => {
    for (const [texto, ancho19] of Object.entries(MEDIDO_A_19)) {
      const px = tamanoQueCabe(texto, ANCHO, 19);
      expect(ancho19 * (px / 19), texto).toBeLessThanOrEqual(124);
    }
  });

  it("cuanto más largo el monto, más chica la letra", () => {
    const a = tamanoQueCabe("S/143.89", ANCHO);
    const b = tamanoQueCabe("S/2,295.93", ANCHO);
    const c = tamanoQueCabe("S/112,295.93", ANCHO);
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
  });

  it("nunca baja del mínimo, aunque el monto sea enorme", () => {
    expect(tamanoQueCabe("S/9,999,999,999.99", ANCHO, 19, 11)).toBe(11);
  });

  it("los dólares usan su propio máximo", () => {
    expect(tamanoQueCabe("US$87.32", ANCHO, 14, 10)).toBeLessThanOrEqual(14);
  });

  it("datos raros no rompen nada", () => {
    expect(tamanoQueCabe("", ANCHO, 19)).toBe(19);
    expect(tamanoQueCabe(null, ANCHO, 19)).toBe(19);
    expect(tamanoQueCabe("S/10", 0, 19)).toBe(19);
    expect(tamanoQueCabe("S/10", -5, 19)).toBe(19);
  });
});

import { fmtWith as _fmtWith, setOcultarMontos, esMontoOculto, MASCARA } from "./format";
describe("ocultar saldos", () => {
  it("esMontoOculto: solo los montos grandes, por moneda", () => {
    expect(esMontoOculto(18, "PEN")).toBe(false);
    expect(esMontoOculto(999.99, "PEN")).toBe(false);
    expect(esMontoOculto(1000, "PEN")).toBe(true);
    expect(esMontoOculto(-7321, "PEN")).toBe(true);
    expect(esMontoOculto(299, "USD")).toBe(false);
    expect(esMontoOculto(300, "USD")).toBe(true);
  });
  it("encendido oculta los grandes y deja los chicos; apagado muestra todo", () => {
    setOcultarMontos(true);
    expect(_fmtWith(7321, "PEN")).toBe("S/ " + MASCARA);
    expect(_fmtWith(500, "USD")).toBe("US$ " + MASCARA);
    expect(_fmtWith(18.2, "PEN")).toBe("S/18.2");
    setOcultarMontos(false);
    expect(_fmtWith(7321, "PEN")).toBe("S/7,321");
  });
});
