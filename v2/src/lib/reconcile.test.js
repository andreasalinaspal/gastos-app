import { describe, it, expect } from "vitest";
import { reconcileData, countContent, decideSync, mergeData, unirBorrados, anotaBorrados, anotaCambios } from "./reconcile";

const blob = (over = {}) => ({
  expenses: [{ id: "e1", amount: 10, description: "Menú", date: "2026-06-01T12:00:00.000Z", month: "Junio 2026" }],
  fixed: [],
  incomeFixed: [],
  incomeExtra: [],
  cardPayments: [],
  ...over,
});
const exps = (n) => Array.from({ length: n }, (_, i) => ({ id: "e" + i, amount: 1, description: "g" + i, date: "2026-06-01T12:00:00.000Z", month: "Junio 2026" }));
const vacio = () => ({ expenses: [], fixed: [], incomeFixed: [], incomeExtra: [], cardPayments: [] });

describe("countContent", () => {
  it("cuenta gastos y movimientos (cardPayments + incomeExtra)", () => {
    expect(countContent(blob({ expenses: exps(3), cardPayments: [{ id: "p1" }], incomeExtra: [{ id: "x1" }, { id: "x2" }] })))
      .toEqual({ expenses: 3, movimientos: 3 });
  });
  it("es tolerante con null y campos ausentes", () => {
    expect(countContent(null)).toEqual({ expenses: 0, movimientos: 0 });
    expect(countContent({})).toEqual({ expenses: 0, movimientos: 0 });
  });
});

describe("reconcileData", () => {
  it("gana el local cuando es más nuevo", () => {
    const local = blob({ updatedAt: "2026-06-10T10:00:00.000Z" });
    const cloud = blob({ updatedAt: "2026-06-01T10:00:00.000Z" });
    const r = reconcileData(local, cloud);
    expect(r.reason).toBe("local-mas-nuevo");
    expect(r.winner).toBe(local);
    expect(r.loser).toBe(cloud);
  });

  it("gana la nube cuando es más nueva", () => {
    const local = blob({ updatedAt: "2026-06-01T10:00:00.000Z" });
    const cloud = blob({ updatedAt: "2026-06-10T10:00:00.000Z" });
    const r = reconcileData(local, cloud);
    expect(r.reason).toBe("nube-mas-nueva");
    expect(r.winner).toBe(cloud);
    expect(r.loser).toBe(local);
  });

  it("sin updatedAt gana el que tenga más gastos", () => {
    const local = blob({ expenses: exps(2) });
    const cloud = blob({ expenses: exps(7) });
    const r = reconcileData(local, cloud);
    expect(r.reason).toBe("empate-mas-contenido");
    expect(r.winner).toBe(cloud);
    expect(r.loser).toBe(local);
  });

  it("con updatedAt idéntico desempata por contenido", () => {
    const stamp = "2026-06-10T10:00:00.000Z";
    const local = blob({ updatedAt: stamp, expenses: exps(5) });
    const cloud = blob({ updatedAt: stamp, expenses: exps(1) });
    const r = reconcileData(local, cloud);
    expect(r.reason).toBe("empate-mas-contenido");
    expect(r.winner).toBe(local);
  });

  it("si un lado no tiene updatedAt, desempata por contenido (no asume nada)", () => {
    const local = blob({ expenses: exps(9) });
    const cloud = blob({ updatedAt: "2030-01-01T00:00:00.000Z", expenses: exps(1) });
    const r = reconcileData(local, cloud);
    expect(r.reason).toBe("empate-mas-contenido");
    expect(r.winner).toBe(local);
  });

  it("con mismos gastos desempata por cardPayments + incomeExtra", () => {
    const local = blob({ cardPayments: [{ id: "p1" }] });
    const cloud = blob({ incomeExtra: [{ id: "x1" }, { id: "x2" }] });
    const r = reconcileData(local, cloud);
    expect(r.winner).toBe(cloud);
    expect(r.reason).toBe("empate-mas-contenido");
  });

  it("local vacío → gana la nube", () => {
    const local = vacio();
    const cloud = blob({ expenses: exps(3) });
    const r = reconcileData(local, cloud);
    expect(r.reason).toBe("sin-local");
    expect(r.winner).toBe(cloud);
    expect(r.loser).toBe(local);
  });

  it("nube vacía o inexistente → gana el local", () => {
    const local = blob({ expenses: exps(3) });
    expect(reconcileData(local, vacio()).reason).toBe("sin-nube");
    expect(reconcileData(local, vacio()).winner).toBe(local);
    expect(reconcileData(local, null).winner).toBe(local);
    expect(reconcileData(local, null).reason).toBe("sin-nube");
  });

  it("siempre devuelve loser cuando ambos blobs existen y tienen datos", () => {
    const casos = [
      [blob({ updatedAt: "2026-06-10T10:00:00.000Z" }), blob({ updatedAt: "2026-06-01T10:00:00.000Z" })],
      [blob({ updatedAt: "2026-06-01T10:00:00.000Z" }), blob({ updatedAt: "2026-06-10T10:00:00.000Z" })],
      [blob({ expenses: exps(2) }), blob({ expenses: exps(3) })],
      [blob(), blob()],
      [vacio(), blob()],
    ];
    for (const [l, c] of casos) {
      const r = reconcileData(l, c);
      expect(r.loser).toBeTruthy();
      expect(r.loser).not.toBe(r.winner);
    }
  });

  it("empate absoluto se queda con lo local (es lo que la usuaria ve)", () => {
    const local = blob();
    const cloud = blob();
    const r = reconcileData(local, cloud);
    expect(r.winner).toBe(local);
    expect(r.loser).toBe(cloud);
  });

  it("ignora updatedAt corrupto y cae al desempate por contenido", () => {
    const local = blob({ updatedAt: "no-es-fecha", expenses: exps(4) });
    const cloud = blob({ updatedAt: "2026-06-10T10:00:00.000Z", expenses: exps(1) });
    const r = reconcileData(local, cloud);
    expect(r.winner).toBe(local);
    expect(r.reason).toBe("empate-mas-contenido");
  });
});

describe("decideSync", () => {
  it("nube más nueva → bajar, con rescate del local", () => {
    const local = blob({ updatedAt: "2026-06-01T10:00:00.000Z" });
    const cloud = blob({ updatedAt: "2026-06-10T10:00:00.000Z" });
    const d = decideSync(local, cloud);
    expect(d.action).toBe("bajar");
    expect(d.data).toBe(cloud);
    expect(d.rescueLocal).toBe(local);
    expect(d.rescueCloud).toBeNull();
  });

  it("local más nuevo → subir, con rescate de la nube pisada", () => {
    const local = blob({ updatedAt: "2026-06-10T10:00:00.000Z" });
    const cloud = blob({ updatedAt: "2026-06-01T10:00:00.000Z" });
    const d = decideSync(local, cloud);
    expect(d.action).toBe("subir");
    expect(d.data).toBe(local);
    expect(d.rescueCloud).toBe(cloud);
    expect(d.rescueLocal).toBeNull();
  });

  it("sin nube → subir lo local, sin rescate de nube (no hay nada que pisar)", () => {
    const local = blob({ expenses: exps(2) });
    const d = decideSync(local, null);
    expect(d.action).toBe("subir");
    expect(d.rescueCloud).toBeNull();
  });

  it("local vacío y nube con datos → bajar sin rescate (no se pierde nada)", () => {
    const d = decideSync(vacio(), blob({ expenses: exps(2) }));
    expect(d.action).toBe("bajar");
    expect(d.rescueLocal).toBeNull();
  });

  it("todo vacío → nada que hacer", () => {
    const d = decideSync(vacio(), null);
    expect(d.action).toBe("nada");
    expect(d.rescueLocal).toBeNull();
    expect(d.rescueCloud).toBeNull();
  });

  it("nunca pisa un blob con datos sin devolver su copia de rescate", () => {
    const casos = [
      [blob({ updatedAt: "2026-06-10T10:00:00.000Z" }), blob({ updatedAt: "2026-06-01T10:00:00.000Z" })],
      [blob({ updatedAt: "2026-06-01T10:00:00.000Z" }), blob({ updatedAt: "2026-06-10T10:00:00.000Z" })],
      [blob({ expenses: exps(2) }), blob({ expenses: exps(5) })],
    ];
    for (const [l, c] of casos) {
      const d = decideSync(l, c);
      const perdedor = d.data === l ? c : l;
      expect(d.rescueLocal || d.rescueCloud).toBe(perdedor);
    }
  });
});

describe("mergeData (F125): juntar en vez de pisar", () => {
  const g = (id, extra = {}) => ({ id, amount: 10, description: id, date: "2026-11-29T12:00:00.000Z", month: "Noviembre 2026", ...extra });
  it("el celular agregó un gasto, la compu cambió otra cosa más tarde: quedan los dos gastos", () => {
    const celular = blob({ expenses: [g("a"), g("hoy-celular")], updatedAt: "2026-11-29T15:00:00.000Z" });
    const compu = blob({ expenses: [g("a")], updatedAt: "2026-11-29T17:21:00.000Z", cuentas: [{ id: "c1", saldo: 5 }] });
    const m = mergeData(celular, compu);
    expect(m.fuente).toBe("union");
    expect(m.data.expenses.map(e => e.id).sort()).toEqual(["a", "hoy-celular"]);
    expect(m.data.cuentas).toEqual([{ id: "c1", saldo: 5 }]); // lo demás lo manda el más nuevo
    expect(m.anadidos).toBe(1);
  });
  it("sin nada que unir devuelve el mismo objeto del ganador", () => {
    const local = blob({ updatedAt: "2026-11-29T15:00:00.000Z" });
    const cloud = blob({ updatedAt: "2026-11-29T10:00:00.000Z" });
    const m = mergeData(local, cloud);
    expect(m.data).toBe(local);
    expect(m.fuente).toBe("local");
  });
  it("no duplica lo que está en los dos lados", () => {
    const l = blob({ expenses: [g("a"), g("b")], updatedAt: "2026-11-29T15:00:00.000Z" });
    const c = blob({ expenses: [g("b"), g("a")], updatedAt: "2026-11-29T16:00:00.000Z" });
    const m = mergeData(l, c);
    expect(m.data).toBe(c);
    expect(m.data.expenses).toHaveLength(2);
  });
  it("un gasto borrado en un lado no resucita desde el otro", () => {
    const celular = blob({ expenses: [g("a"), g("borrado")], updatedAt: "2026-11-29T15:00:00.000Z" });
    const compu = blob({ expenses: [g("a")], borrados: { borrado: "2026-11-29T16:00:00.000Z" }, updatedAt: "2026-11-29T17:00:00.000Z" });
    const m = mergeData(celular, compu);
    expect(m.data.expenses.map(e => e.id)).toEqual(["a"]);
  });
  it("el borrado también vale si el ganador todavía lo tiene", () => {
    const celular = blob({ expenses: [g("a")], borrados: { zzz: "2026-11-29T16:00:00.000Z" }, updatedAt: "2026-11-29T15:00:00.000Z" });
    const compu = blob({ expenses: [g("a"), g("zzz")], updatedAt: "2026-11-29T17:00:00.000Z" });
    expect(mergeData(celular, compu).data.expenses.map(e => e.id)).toEqual(["a"]);
  });
  it("une pagos de tarjeta e ingresos extra igual que los gastos", () => {
    const l = blob({ cardPayments: [{ id: "p1" }], incomeExtra: [{ id: "i1" }], updatedAt: "2026-11-29T15:00:00.000Z" });
    const c = blob({ cardPayments: [{ id: "p2" }], incomeExtra: [], updatedAt: "2026-11-29T17:00:00.000Z" });
    const m = mergeData(l, c);
    expect(m.data.cardPayments.map(p => p.id).sort()).toEqual(["p1", "p2"]);
    expect(m.data.incomeExtra.map(i => i.id)).toEqual(["i1"]);
  });
  it("decideSync sube la unión y guarda el perdedor como rescate", () => {
    const celular = blob({ expenses: [g("a"), g("hoy")], updatedAt: "2026-11-29T15:00:00.000Z" });
    const compu = blob({ expenses: [g("a")], updatedAt: "2026-11-29T17:00:00.000Z" });
    const d = decideSync(celular, compu);
    expect(d.action).toBe("subir");
    expect(d.reason).toBe("union");
    expect(d.data.expenses).toHaveLength(2);
    expect(d.rescueCloud).toBe(compu);
    expect(d.rescueLocal).toBe(celular);
  });
  it("unirBorrados se queda con el más reciente y olvida lo viejo", () => {
    const ahora = new Date("2026-11-29T12:00:00Z").getTime();
    const r = unirBorrados({ a: "2026-11-01T00:00:00Z", viejo: "2025-01-01T00:00:00Z" }, { a: "2026-11-20T00:00:00Z" }, ahora);
    expect(r).toEqual({ a: "2026-11-20T00:00:00Z" });
  });
});

describe("anotaBorrados (F125)", () => {
  it("anota los items que ya no están", () => {
    const antes = { expenses: [{ id: "a" }, { id: "b" }], cardPayments: [{ id: "p" }] };
    const despues = { expenses: [{ id: "a" }], cardPayments: [] };
    expect(anotaBorrados(antes, despues, "2026-11-29T12:00:00.000Z")).toEqual({ b: "2026-11-29T12:00:00.000Z", p: "2026-11-29T12:00:00.000Z" });
  });
  it("si no se borró nada, null (no ensucia los datos)", () => {
    expect(anotaBorrados({ expenses: [{ id: "a" }] }, { expenses: [{ id: "a" }, { id: "c" }] }, "2026-11-29T12:00:00.000Z")).toBeNull();
  });
  it("conserva los borrados anteriores", () => {
    const r = anotaBorrados({ expenses: [{ id: "a" }], borrados: { z: "2026-11-28T00:00:00.000Z" } }, { expenses: [], borrados: { z: "2026-11-28T00:00:00.000Z" } }, "2026-11-29T12:00:00.000Z");
    expect(Object.keys(r).sort()).toEqual(["a", "z"]);
  });
});

describe("F130: un celular con datos viejos no revierte lo editado", () => {
  const g = (id, extra = {}) => ({ id, amount: 10, description: id, date: "2026-12-10T12:00:00.000Z", month: "Diciembre 2026", ...extra });
  const tarjeta = (linea) => ({ id: "amex", type: "credito", creditLine: linea });
  const compu = blob({ expenses: [g("a", { paymentMethodId: "amex" })], paymentMethods: [tarjeta(10000)],
    modificados: { amex: "2026-12-10T20:00:00.000Z", a: "2026-12-10T20:00:00.000Z" }, updatedAt: "2026-12-10T20:00:00.000Z" });
  const celular = blob({ expenses: [g("a", { paymentMethodId: "deb" }), g("nuevo")], paymentMethods: [tarjeta(6000)], updatedAt: "2026-12-11T02:25:00.000Z" });
  it("se queda con la línea nueva y la corrección, y suma el gasto del celular", () => {
    const m = mergeData(celular, compu);
    expect(m.data.paymentMethods[0].creditLine).toBe(10000);
    expect(m.data.expenses.find(e => e.id === "a").paymentMethodId).toBe("amex");
    expect(m.data.expenses.map(e => e.id).sort()).toEqual(["a", "nuevo"]);
    expect(m.fuente).toBe("union");
  });
  it("si el otro lado editó después, gana su edición", () => {
    const despues = { ...celular, paymentMethods: [tarjeta(12000)], modificados: { amex: "2026-12-11T02:00:00.000Z" } };
    expect(mergeData(despues, compu).data.paymentMethods[0].creditLine).toBe(12000);
  });
  it("anotaCambios marca solo lo nuevo o editado", () => {
    const a = g("a"), b = g("b");
    const r = anotaCambios({ expenses: [a, b] }, { expenses: [a, { ...b, amount: 20 }, g("c")] }, "2026-12-11T00:00:00.000Z");
    expect(Object.keys(r).sort()).toEqual(["b", "c"]);
    expect(anotaCambios({ expenses: [a] }, { expenses: [a] }, "2026-12-11T00:00:00.000Z")).toBeNull();
  });
});

describe("F131: un celular con copia vieja no borra fijos ni topes", () => {
  const AYER = "2026-12-25T12:00:00.000Z", ANTES = "2026-12-26T10:00:00.000Z", DESPUES = "2026-12-26T11:00:00.000Z";
  const base = () => ({ ...vacio(), expenses: exps(2), budgets: { comida: 1600 }, updatedAt: AYER });
  const conCambios = (antes, cambios, ahora) => {
    const next = { ...antes, ...cambios };
    const modificados = anotaCambios(antes, next, ahora);
    const borrados = anotaBorrados(antes, next, ahora);
    return { ...next, ...(modificados ? { modificados } : {}), ...(borrados ? { borrados } : {}), updatedAt: ahora };
  };
  const depa = { id: "f1", name: "Depa", amount: 1400, month: "Enero 2027" };

  it("conserva el fijo y el tope nuevos aunque el otro lado sea más reciente", () => {
    const compu = conCambios(base(), { fixed: [depa], budgets: { comida: 1600, familia: 1200 } }, ANTES);
    const celu = conCambios(base(), { expenses: exps(3) }, DESPUES);
    const { data } = mergeData(celu, compu);
    expect(data.fixed).toEqual([depa]);
    expect(data.budgets).toEqual({ comida: 1600, familia: 1200 });
    expect(data.expenses).toHaveLength(3);
  });

  it("gana el tope editado más tarde y lo quitado no vuelve", () => {
    const con = { ...base(), fixed: [depa], budgets: { comida: 1600, ocio: 700 } };
    const compu = conCambios(con, { fixed: [], budgets: { comida: 1000 } }, ANTES);
    const celu = conCambios(con, { expenses: exps(3) }, DESPUES);
    const { data } = mergeData(celu, compu);
    expect(data.fixed).toEqual([]);
    expect(data.budgets).toEqual({ comida: 1000 });
  });

  it("no duplica el mismo fijo traído en los dos equipos", () => {
    const compu = conCambios(base(), { fixed: [depa] }, ANTES);
    const celu = conCambios(base(), { fixed: [{ ...depa, id: "f2" }] }, DESPUES);
    expect(mergeData(celu, compu).data.fixed).toHaveLength(1);
  });
});
