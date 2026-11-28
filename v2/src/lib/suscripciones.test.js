import { describe, it, expect } from "vitest";
import {
  claveComercio, montoParecido, cadenciaDe,
  detectaSuscripciones, resumenSuscripciones,
  proximoCobroDe, diasParaCobro, ordenaPorCancelar, costaNoCancelar,
  costoNeto, bonoEnSuMoneda, faltaTasaBono, costoMensual, totalMensualDeLista,
  ordenaCanceladas, ahorroDeCanceladas, pasarACancelada,
} from "./suscripciones";

const HOY = new Date(2026, 9, 2); // 2 oct 2026
const dia = (y, m, d) => new Date(y, m, d).toISOString();
const g = (id, description, amount, date, extra = {}) => ({ id, description, amount, date, ...extra });

// Netflix puntual, cinco meses seguidos.
const netflix = [
  g("n1", "NETFLIX.COM", 44.9, dia(2026, 4, 15)),
  g("n2", "NETFLIX.COM", 44.9, dia(2026, 5, 15)),
  g("n3", "NETFLIX.COM", 44.9, dia(2026, 6, 15)),
  g("n4", "NETFLIX.COM", 44.9, dia(2026, 7, 15)),
  g("n5", "NETFLIX.COM", 44.9, dia(2026, 8, 15)),
];

describe("claveComercio", () => {
  it("junta el mismo comercio escrito de distintas formas", () => {
    const k = claveComercio("NETFLIX.COM");
    expect(claveComercio("Netflix.com")).toBe(k);
    expect(claveComercio("NETFLIX*MEMBRESIA")).toBe("NETFLIX MEMBRESIA");
    expect(claveComercio("NETFLIX 987654")).toBe(k); // el código de operación se cae
  });

  it("no pierde las tildes ni se queda vacía con nombres raros", () => {
    expect(claveComercio("Café París")).toBe("CAFE PARIS");
    expect(claveComercio("")).toBe("");
    expect(claveComercio(null)).toBe("");
  });
});

describe("montoParecido", () => {
  it("tolera el movimiento del tipo de cambio y los impuestos", () => {
    expect(montoParecido(44.9, 44.9)).toBe(true);
    expect(montoParecido(44.9, 47)).toBe(true);
  });
  it("una subida fuerte no es ruido", () => {
    expect(montoParecido(44.9, 59.9)).toBe(false);
  });
  it("un monto en cero nunca se parece a nada", () => {
    expect(montoParecido(0, 0)).toBe(false);
  });
});

describe("cadenciaDe", () => {
  it("reconoce lo mensual aunque los meses no midan igual", () => {
    expect(cadenciaDe([31, 28, 31, 30]).id).toBe("mensual");
  });
  it("aguanta un cobro que se atrasó, si los demás van bien", () => {
    expect(cadenciaDe([30, 31, 52, 30, 30]).id).toBe("mensual");
  });
  it("reconoce lo anual", () => {
    expect(cadenciaDe([365]).id).toBe("anual");
  });
  it("compras sueltas no son una cadencia", () => {
    expect(cadenciaDe([3, 11, 2])).toBe(null);
    expect(cadenciaDe([])).toBe(null);
  });
});

describe("detectaSuscripciones", () => {
  it("encuentra una mensual y calcula cuándo toca la próxima", () => {
    const r = detectaSuscripciones(netflix, HOY);
    expect(r.activas).toHaveLength(1);
    const s = r.activas[0];
    expect(s.comercio).toBe("NETFLIX.COM");
    expect(s.monto).toBe(44.9);
    expect(s.cadencia).toBe("mensual");
    expect(s.veces).toBe(5);
    expect(new Date(s.proximoCobro).getMonth()).toBe(9); // 14 set + 30 → oct
    expect(s.subioDePrecio).toBe(null);
  });

  it("NO inventa una suscripción con dos compras casuales en el mismo sitio", () => {
    const r = detectaSuscripciones([
      g("a1", "Cineplanet", 38, dia(2026, 8, 3)),
      g("a2", "Cineplanet", 38, dia(2026, 8, 9)),
    ], HOY);
    expect(r.activas).toHaveLength(0);
  });

  it("con un solo cobro no afirma nada: eso es una compra", () => {
    expect(detectaSuscripciones([netflix[0]], HOY).activas).toHaveLength(0);
  });

  it("avisa cuando le subieron el precio", () => {
    const r = detectaSuscripciones([...netflix, g("n6", "NETFLIX.COM", 59.9, dia(2026, 9, 1))], HOY);
    const s = r.activas[0];
    expect(s.subioDePrecio).toEqual({ antes: 44.9, ahora: 59.9 });
    expect(s.monto).toBe(59.9); // manda el precio nuevo
  });

  it("marca como inactiva la que dejó de cobrar", () => {
    const viejas = netflix.map((e, i) => g("v" + i, "SPOTIFY", 26.9, dia(2026, i, 10)));
    const r = detectaSuscripciones(viejas, HOY); // el último fue en mayo
    expect(r.activas).toHaveLength(0);
    expect(r.inactivas).toHaveLength(1);
    expect(r.inactivas[0].proximoCobro).toBe(null);
  });

  it("los dólares van aparte y nunca se convierten", () => {
    const usd = [1, 2, 3].map(i => g("u" + i, "ICLOUD", 2.99, dia(2026, 5 + i, 8), { currency: "USD" }));
    const r = detectaSuscripciones([...netflix, ...usd], HOY);
    expect(r.totalMensual).toBe(44.9);
    expect(r.totalMensualUSD).toBe(2.99);
  });

  it("el mismo comercio en dos monedas no se mezcla", () => {
    const soles = [1, 2, 3].map(i => g("s" + i, "APPLE", 30, dia(2026, 5 + i, 8)));
    const dolares = [1, 2, 3].map(i => g("d" + i, "APPLE", 9.99, dia(2026, 5 + i, 8), { currency: "USD" }));
    const r = detectaSuscripciones([...soles, ...dolares], HOY);
    expect(r.activas).toHaveLength(2);
  });

  it("una anual cuenta por su doceava parte al mes", () => {
    const anual = [
      g("y1", "DOMINIO WEB", 120, dia(2024, 9, 1)),
      g("y2", "DOMINIO WEB", 120, dia(2025, 9, 1)),
      g("y3", "DOMINIO WEB", 120, dia(2026, 8, 28)),
    ];
    const r = detectaSuscripciones(anual, HOY);
    expect(r.activas[0].cadencia).toBe("anual");
    expect(r.totalMensual).toBe(10);
  });

  it("aguanta datos rotos sin romperse", () => {
    const r = detectaSuscripciones([
      null, {}, g("x", "", 10, dia(2026, 8, 1)), g("y", "ALGO", 0, dia(2026, 8, 1)),
      g("z", "ALGO", 10, "no-es-fecha"), ...netflix,
    ], HOY);
    expect(r.activas).toHaveLength(1);
  });

  it("sin gastos devuelve todo en cero", () => {
    const r = detectaSuscripciones([], HOY);
    expect(r).toEqual({ activas: [], inactivas: [], totalMensual: 0, totalMensualUSD: 0 });
    expect(detectaSuscripciones(null, HOY).activas).toEqual([]);
  });
});

describe("resumenSuscripciones", () => {
  const fmt = (n) => "S/" + n;
  it("sin nada detectado explica qué va a pasar, no dice 'cero'", () => {
    expect(resumenSuscripciones([], fmt, HOY)).toBe("Qori las busca solas en tus gastos");
  });
  it("cuenta las activas y lo que suman al mes", () => {
    expect(resumenSuscripciones(netflix, fmt, HOY)).toBe("1 activa · S/44.9 al mes");
  });
  it("saca a relucir las que subieron de precio", () => {
    const con = [...netflix, g("n6", "NETFLIX.COM", 59.9, dia(2026, 9, 1))];
    expect(resumenSuscripciones(con, fmt, HOY)).toContain("1 subió de precio");
  });
});

// F44: el aviso de lo que decidió cancelar y todavía no cancela.
describe("por cancelar", () => {
  const hoy = new Date(2026, 9, 2); // 2 oct 2026

  it("con fecha fija calcula los días que faltan", () => {
    const i = { id: "a", nombre: "Paramount+", monto: 21.5, cobra: "2026-10-27" };
    expect(diasParaCobro(i, hoy)).toBe(25);
  });

  it("con día del mes busca el próximo que todavía no pasa", () => {
    expect(diasParaCobro({ cobra: 14 }, hoy)).toBe(12);          // 14 de este mes
    expect(diasParaCobro({ cobra: 1 }, hoy)).toBe(30);           // ya pasó → el del mes que viene
  });

  it("el día 31 cae al último del mes cuando el mes es más corto", () => {
    const d = proximoCobroDe({ cobra: 31 }, new Date(2026, 10, 1)); // noviembre tiene 30
    expect(d.getDate()).toBe(30);
  });

  it("sin fecha no inventa un plazo", () => {
    expect(diasParaCobro({ nombre: "algo" }, hoy)).toBe(null);
    expect(diasParaCobro(null, hoy)).toBe(null);
  });

  it("ordena por urgencia y deja al final las que no tienen fecha", () => {
    const r = ordenaPorCancelar([
      { id: "sin", nombre: "Sin fecha" },
      { id: "lejos", cobra: "2026-10-27" },
      { id: "cerca", cobra: "2026-10-05" },
    ], hoy);
    expect(r.map(i => i.id)).toEqual(["cerca", "lejos", "sin"]);
  });

  it("suma lo que cuesta no haberlas cancelado, sin mezclar monedas", () => {
    const r = costaNoCancelar([
      { monto: 26.9 }, { monto: 21.5 }, { monto: 95.2, currency: "USD" },
    ]);
    expect(r).toEqual({ PEN: 48.4, USD: 95.2 });
  });

  it("sin nada pendiente devuelve ceros", () => {
    expect(costaNoCancelar([])).toEqual({ PEN: 0, USD: 0 });
    expect(ordenaPorCancelar(null)).toEqual([]);
  });
});

// F51: un bono que le rebaja la suscripción (su empresa le paga parte del gym).
describe("bono o descuento", () => {
  const gym = { id: "g", nombre: "Smart Fit", monto: 112, currency: "PEN", cadencia: "mensual", cobra: 20 };

  it("sin bono, el neto es el monto", () => {
    expect(costoNeto(gym)).toBe(112);
    expect(faltaTasaBono(gym)).toBe(false);
  });

  it("con bono en dólares y tipo de cambio, descuenta lo que vale", () => {
    const con = { ...gym, bono: 20, bonoCurrency: "USD", bonoTasa: 3.78 };
    expect(bonoEnSuMoneda(con)).toBe(75.6);
    expect(costoNeto(con)).toBe(36.4);
    expect(faltaTasaBono(con)).toBe(false);
  });

  it("el tipo de cambio lo pone ella: si cambia, el neto cambia", () => {
    expect(costoNeto({ ...gym, bono: 20, bonoCurrency: "USD", bonoTasa: 3.9 })).toBe(34);
  });

  it("sin tipo de cambio NO se inventa: el bono no descuenta y se avisa", () => {
    const sinTasa = { ...gym, bono: 20, bonoCurrency: "USD" };
    expect(bonoEnSuMoneda(sinTasa)).toBe(0);
    expect(costoNeto(sinTasa)).toBe(112);
    expect(faltaTasaBono(sinTasa)).toBe(true);
  });

  it("un bono en la misma moneda no necesita tasa", () => {
    const mismo = { ...gym, bono: 30, bonoCurrency: "PEN" };
    expect(costoNeto(mismo)).toBe(82);
    expect(faltaTasaBono(mismo)).toBe(false);
  });

  it("si el bono cubre de más, el neto es 0 y no queda saldo a favor", () => {
    expect(costoNeto({ ...gym, bono: 200, bonoCurrency: "PEN" })).toBe(0);
  });

  it("el total al mes usa el neto, y una anual con bono se reparte entre 12", () => {
    const con = { ...gym, bono: 20, bonoCurrency: "USD", bonoTasa: 3.78 };
    expect(totalMensualDeLista([con])).toEqual({ PEN: 36.4, USD: 0 });
    expect(costoMensual({ ...con, cadencia: "anual", monto: 1200, bono: 0 })).toBe(100);
  });
});

// F60: lo que ya canceló, y cuánto se ahorra.
describe("canceladas", () => {
  const hoy = new Date(2026, 10, 27);
  const c = (id, extra = {}) => ({ id, nombre: id, monto: 10, currency: "PEN", cadencia: "mensual", ...extra });

  it("las más recientes primero, las sin fecha al final", () => {
    const r = ordenaCanceladas([
      c("sin", { monto: 5 }),
      c("vieja", { canceladaEl: new Date(2026, 8, 18).toISOString() }),
      c("nueva", { canceladaEl: new Date(2026, 9, 4).toISOString() }),
    ]);
    expect(r.map(x => x.id)).toEqual(["nueva", "vieja", "sin"]);
  });

  it("entre las sin fecha, la que más ahorra va primero", () => {
    expect(ordenaCanceladas([c("chica", { monto: 5 }), c("grande", { monto: 80 })]).map(x => x.id)).toEqual(["grande", "chica"]);
  });

  it("aguanta datos rotos", () => {
    expect(ordenaCanceladas(null)).toEqual([]);
    expect(ordenaCanceladas([null, undefined])).toEqual([]);
  });

  it("el ahorro por mes suma lo que costaba, y el del año es x12", () => {
    const a = ahorroDeCanceladas([c("chatgpt", { monto: 79.9 }), c("hbo", { monto: 26.9 })]);
    expect(a.mes).toEqual({ PEN: 106.8, USD: 0 });
    expect(a.anio.PEN).toBe(1281.6);
  });

  it("una anual se reparte entre 12 meses", () => {
    expect(ahorroDeCanceladas([c("capcut", { monto: 300, cadencia: "anual" })]).mes.PEN).toBe(25);
  });

  it("los dólares van aparte, nunca se mezclan con los soles", () => {
    const a = ahorroDeCanceladas([c("a", { monto: 50 }), c("claude", { monto: 20, currency: "USD" })]);
    expect(a.mes).toEqual({ PEN: 50, USD: 20 });
  });

  it("lo que ahorra es el NETO: un bono que le rebajaba el gym no se cuenta como ahorro", () => {
    const gym = c("gym", { monto: 112, bono: 20, bonoCurrency: "USD", bonoTasa: 3.78 });
    expect(ahorroDeCanceladas([gym]).mes.PEN).toBe(36.4);
  });

  it("sin nada cancelado, todo en cero", () => {
    expect(ahorroDeCanceladas([]).mes).toEqual({ PEN: 0, USD: 0 });
  });
});

describe("pasarACancelada", () => {
  const hoy = new Date(2026, 9, 4, 15, 0);
  const base = () => ({
    suscripciones: [
      { id: "s1", nombre: "HBO Max", monto: 26.9, currency: "PEN", cadencia: "mensual", cobra: 14 },
      { id: "s2", nombre: "CapCut", monto: 299.9, currency: "PEN", cadencia: "anual", cobra: "2026-12-25" },
      { id: "s3", nombre: "Netflix", monto: 44.9, currency: "PEN", cadencia: "mensual", cobra: 7 },
    ],
    porCancelar: [
      { id: "p1", nombre: "HBO Max", monto: 26.9, cobra: 14, nota: "max.com" },
      { id: "p2", nombre: "CapCut", monto: 299.9, cobra: "2026-12-25" },
    ],
    canceladas: [],
  });

  it("saca el aviso, saca la activa y deja la cancelada anotada", () => {
    const r = pasarACancelada(base(), "p1", hoy, "c1");
    expect(r.porCancelar.map(x => x.id)).toEqual(["p2"]);
    expect(r.suscripciones.map(x => x.nombre)).toEqual(["CapCut", "Netflix"]);
    expect(r.canceladas).toHaveLength(1);
    expect(r.canceladas[0]).toMatchObject({ id: "c1", nombre: "HBO Max", monto: 26.9, cadencia: "mensual", nota: "max.com" });
    expect(r.canceladas[0].canceladaEl).toBe(hoy.toISOString());
  });

  it("toma la cadencia de la ACTIVA, que el aviso no guarda: una anual sigue siendo anual", () => {
    const r = pasarACancelada(base(), "p2", hoy, "c2");
    expect(r.canceladas[0].cadencia).toBe("anual");
    expect(ahorroDeCanceladas(r.canceladas).mes.PEN).toBe(24.99);
  });

  it("encuentra la activa aunque el nombre cambie de mayúsculas o de espacios", () => {
    const d = base(); d.porCancelar[0].nombre = "  hbo  MAX ";
    expect(pasarACancelada(d, "p1", hoy, "c1").suscripciones.map(x => x.nombre)).not.toContain("HBO Max");
  });

  it("si no hay activa con ese nombre, igual la anota y no toca las demás", () => {
    const d = base(); d.porCancelar.push({ id: "p3", nombre: "ChatGPT", monto: 79.9 });
    const r = pasarACancelada(d, "p3", hoy, "c3");
    expect(r.suscripciones).toHaveLength(3);
    expect(r.canceladas[0]).toMatchObject({ nombre: "ChatGPT", monto: 79.9, cadencia: "mensual", currency: "PEN" });
  });

  it("conserva el bono, para que el ahorro sea el neto", () => {
    const d = base();
    d.suscripciones[0] = { ...d.suscripciones[0], monto: 112, bono: 20, bonoCurrency: "USD", bonoTasa: 3.78 };
    const r = pasarACancelada(d, "p1", hoy, "c1");
    expect(ahorroDeCanceladas(r.canceladas).mes.PEN).toBe(36.4);
  });

  it("agrega a lo que ya había, no lo pisa", () => {
    const d = base(); d.canceladas = [{ id: "vieja", nombre: "Spotify", monto: 10 }];
    expect(pasarACancelada(d, "p1", hoy, "c1").canceladas.map(x => x.id)).toEqual(["vieja", "c1"]);
  });

  it("un aviso que no existe no cambia nada (tocarlo dos veces no la duplica)", () => {
    const r = pasarACancelada(base(), "no-existe", hoy, "cx");
    expect(r.canceladas).toEqual([]);
    expect(r.suscripciones).toHaveLength(3);
    expect(r.porCancelar).toHaveLength(2);
  });

  it("no muta lo que recibe", () => {
    const d = base(); const copia = JSON.parse(JSON.stringify(d));
    pasarACancelada(d, "p1", hoy, "c1");
    expect(d).toEqual(copia);
  });

  it("sin datos no se cae", () => {
    expect(pasarACancelada(null, "p1", hoy)).toEqual({ porCancelar: [], suscripciones: [], canceladas: [] });
  });
});

import { renovacionesCercanas } from "./suscripciones";
describe("renovacionesCercanas (F82)", () => {
  const hoy = new Date(2026, 10, 28, 10, 0, 0);
  const lista = [
    { id: "a", nombre: "Dazz Cam", monto: 16.9, cadencia: "anual", cobra: "2026-12-02" },
    { id: "b", nombre: "CapCut", monto: 299.9, cadencia: "anual", cobra: "2027-01-16" },
    { id: "c", nombre: "Netflix", monto: 44.9, cadencia: "mensual", cobra: 30 },
    { id: "d", nombre: "Sin fecha", monto: 5, cadencia: "anual", cobra: null },
  ];
  it("solo anuales que cobran dentro de la ventana", () => {
    expect(renovacionesCercanas(lista, hoy).map(s => s.id)).toEqual(["a"]);
  });
  it("las mensuales y las sin fecha no entran", () => {
    expect(renovacionesCercanas(lista, hoy, 400).map(s => s.id)).toEqual(["a", "b"]);
  });
  it("hoy cuenta, ayer no", () => {
    const l = [{ id: "x", cadencia: "anual", cobra: "2026-11-28" }, { id: "y", cadencia: "anual", cobra: "2026-11-27" }];
    expect(renovacionesCercanas(l, hoy).map(s => s.id)).toEqual(["x"]);
  });
  it("sin datos no se cae", () => { expect(renovacionesCercanas(null, hoy)).toEqual([]); });
});
