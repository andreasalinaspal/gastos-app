import { describe, it, expect } from "vitest";
import { parseMoney, normalizeTransaction, normalizeName, matchPaymentMethod, normalizaFuente, monedaDeTexto } from "./ingest";

describe("parseMoney", () => {
  it("acepta números tal cual", () => {
    expect(parseMoney(25.5)).toBe(25.5);
    expect(parseMoney(0)).toBe(0);
  });
  it("acepta punto decimal", () => {
    expect(parseMoney("25.50")).toBe(25.5);
    expect(parseMoney("0.99")).toBe(0.99);
  });
  it("acepta coma decimal", () => {
    expect(parseMoney("25,50")).toBe(25.5);
  });
  it("acepta símbolo de moneda y espacios", () => {
    expect(parseMoney("S/ 25,50")).toBe(25.5);
    expect(parseMoney("S/25.50")).toBe(25.5);
    expect(parseMoney("US$ 12.00")).toBe(12);
    expect(parseMoney("  PEN 8  ")).toBe(8);
  });
  it("acepta miles con coma y decimal con punto", () => {
    expect(parseMoney("1,234.50")).toBe(1234.5);
    expect(parseMoney("S/ 12,345.67")).toBe(12345.67);
  });
  it("acepta miles con punto y decimal con coma", () => {
    expect(parseMoney("1.234,50")).toBe(1234.5);
    expect(parseMoney("1.234.567,89")).toBe(1234567.89);
  });
  it("trata un separador con 3 dígitos detrás como miles", () => {
    expect(parseMoney("1,500")).toBe(1500);
    expect(parseMoney("1.500")).toBe(1500);
  });
  it("conserva el signo negativo", () => {
    expect(parseMoney("-25.50")).toBe(-25.5);
  });
  it("devuelve null con basura", () => {
    expect(parseMoney("")).toBe(null);
    expect(parseMoney("abc")).toBe(null);
    expect(parseMoney("S/")).toBe(null);
    expect(parseMoney(null)).toBe(null);
    expect(parseMoney(undefined)).toBe(null);
    expect(parseMoney({})).toBe(null);
    expect(parseMoney(NaN)).toBe(null);
  });
});

describe("normalizeTransaction", () => {
  it("normaliza un cuerpo completo", () => {
    const r = normalizeTransaction({
      amount: "S/ 25,50",
      merchant: "  Starbucks Larcomar  ",
      occurredAt: "2026-09-20T15:04:00.000Z",
      cardHint: " Visa BCP ••1234 ",
    });
    expect(r.ok).toBe(true);
    expect(r.value.amount).toBe(25.5);
    expect(r.value.merchant).toBe("Starbucks Larcomar");
    expect(r.value.occurredAt).toBe("2026-09-20T15:04:00.000Z");
    expect(r.value.cardHint).toBe("Visa BCP ••1234");
  });

  it("acepta también las llaves en español del atajo", () => {
    const r = normalizeTransaction({ monto: "12.90", comercio: "Wong", fecha: "2026-09-01T12:00:00Z", tarjeta: "Amex" });
    expect(r.ok).toBe(true);
    expect(r.value.amount).toBe(12.9);
    expect(r.value.merchant).toBe("Wong");
    expect(r.value.cardHint).toBe("Amex");
  });

  it("toma un cargo negativo como gasto positivo", () => {
    expect(normalizeTransaction({ amount: "-30" }).value.amount).toBe(30);
  });

  it("rechaza monto ausente", () => {
    expect(normalizeTransaction({}).ok).toBe(false);
    expect(normalizeTransaction({ amount: null }).ok).toBe(false);
    expect(normalizeTransaction({ amount: "" }).ok).toBe(false);
    expect(normalizeTransaction({}).error).toMatch(/monto/i);
  });

  it("rechaza monto no numérico", () => {
    const r = normalizeTransaction({ amount: "no es plata" });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/número/i);
  });

  it("rechaza monto cero o negativo-cero", () => {
    expect(normalizeTransaction({ amount: 0 }).ok).toBe(false);
    expect(normalizeTransaction({ amount: "0,00" }).ok).toBe(false);
  });

  it("rechaza montos absurdos", () => {
    expect(normalizeTransaction({ amount: 1000001 }).ok).toBe(false);
    expect(normalizeTransaction({ amount: 1000000 }).ok).toBe(true);
    expect(normalizeTransaction({ amount: 1000001 }).error).toMatch(/grande/i);
  });

  it("rechaza cuerpos que no son objeto", () => {
    expect(normalizeTransaction(null).ok).toBe(false);
    expect(normalizeTransaction("hola").ok).toBe(false);
    expect(normalizeTransaction([]).ok).toBe(false);
  });

  it("pone 'Compra' si no hay comercio", () => {
    expect(normalizeTransaction({ amount: 10 }).value.merchant).toBe("Compra");
    expect(normalizeTransaction({ amount: 10, merchant: "   " }).value.merchant).toBe("Compra");
  });

  it("recorta el comercio a 120 caracteres", () => {
    const r = normalizeTransaction({ amount: 10, merchant: "x".repeat(300) });
    expect(r.value.merchant.length).toBe(120);
  });

  it("usa ahora si no viene fecha", () => {
    const before = Date.now();
    const r = normalizeTransaction({ amount: 10 });
    const t = new Date(r.value.occurredAt).getTime();
    expect(t).toBeGreaterThanOrEqual(before - 1000);
    expect(t).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it("rechaza fecha inválida", () => {
    const r = normalizeTransaction({ amount: 10, occurredAt: "no-es-fecha" });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/fecha/i);
  });

  it("cardHint queda vacío si no viene", () => {
    expect(normalizeTransaction({ amount: 10 }).value.cardHint).toBe("");
  });

  it("recorta el cardHint largo", () => {
    expect(normalizeTransaction({ amount: 10, cardHint: "y".repeat(400) }).value.cardHint.length).toBe(120);
  });
});

describe("normalizeName", () => {
  it("baja, saca tildes, espacios y signos", () => {
    expect(normalizeName("Visa BCP ••1234")).toBe("visabcp1234");
    expect(normalizeName("Crédito Interbank")).toBe("creditointerbank");
    expect(normalizeName(null)).toBe("");
  });
});

describe("matchPaymentMethod", () => {
  const methods = [
    { id: "pm-cash", name: "Efectivo", type: "efectivo" },
    { id: "pm-visa", name: "Visa BCP", type: "credito" },
    { id: "pm-amex", name: "Amex Interbank", type: "credito" },
  ];

  it("empareja por nombre contenido en el hint", () => {
    expect(matchPaymentMethod("Visa BCP ••1234", methods)).toBe("pm-visa");
    expect(matchPaymentMethod("VISA BCP", methods)).toBe("pm-visa");
    expect(matchPaymentMethod("amex interbank (Apple Pay)", methods)).toBe("pm-amex");
  });

  it("empareja al revés: el hint contenido en el nombre", () => {
    expect(matchPaymentMethod("Amex", methods)).toBe("pm-amex");
  });

  it("gana el match por últimos 4 dígitos", () => {
    const conDigitos = [
      { id: "pm-a", name: "Tarjeta 1234", type: "credito" },
      { id: "pm-b", name: "Tarjeta 9999", type: "credito" },
    ];
    expect(matchPaymentMethod("Mastercard •••• 9999", conDigitos)).toBe("pm-b");
    expect(matchPaymentMethod("Mastercard ...1234", conDigitos)).toBe("pm-a");
  });

  it("los dígitos mandan por encima de la coincidencia de nombre", () => {
    const mixto = [
      { id: "pm-nombre", name: "Visa BCP", type: "credito" },
      { id: "pm-digitos", name: "Otra 4321", type: "credito" },
    ];
    expect(matchPaymentMethod("Visa BCP 4321", mixto)).toBe("pm-digitos");
  });

  it("prefiere el nombre más específico", () => {
    const parecidos = [
      { id: "pm-corto", name: "Visa", type: "credito" },
      { id: "pm-largo", name: "Visa Signature BCP", type: "credito" },
    ];
    expect(matchPaymentMethod("Visa Signature BCP", parecidos)).toBe("pm-largo");
  });

  it("nunca empareja con medios archivados", () => {
    const archivados = [{ id: "pm-old", name: "Visa BCP", type: "credito", archived: true }];
    expect(matchPaymentMethod("Visa BCP ••1234", archivados)).toBe(null);
  });

  it("elige el activo cuando hay un archivado con el mismo nombre", () => {
    const mix = [
      { id: "pm-old", name: "Visa BCP", type: "credito", archived: true },
      { id: "pm-new", name: "Visa BCP", type: "credito" },
    ];
    expect(matchPaymentMethod("Visa BCP", mix)).toBe("pm-new");
  });

  it("hint vacío o ausente → null", () => {
    expect(matchPaymentMethod("", methods)).toBe(null);
    expect(matchPaymentMethod(null, methods)).toBe(null);
    expect(matchPaymentMethod(undefined, methods)).toBe(null);
    expect(matchPaymentMethod("   ", methods)).toBe(null);
  });

  it("sin coincidencia → null", () => {
    expect(matchPaymentMethod("Diners Club", methods)).toBe(null);
  });

  it("tolera lista vacía, null o entradas rotas", () => {
    expect(matchPaymentMethod("Visa BCP", [])).toBe(null);
    expect(matchPaymentMethod("Visa BCP", null)).toBe(null);
    expect(matchPaymentMethod("Visa BCP", [null, {}, { name: "Visa BCP" }])).toBe(null);
  });

  it("no empareja por nombres de menos de 3 letras", () => {
    expect(matchPaymentMethod("Visa BCP ••1234", [{ id: "pm-tc", name: "TC", type: "credito" }])).toBe(null);
  });

  it("ignora tildes al emparejar", () => {
    expect(matchPaymentMethod("credito interbank", [{ id: "pm-x", name: "Crédito Interbank" }])).toBe("pm-x");
  });
});

// ── F26: de dónde vino el aviso, y el id para no duplicar ──
describe("fuente e id externo", () => {
  it("por defecto el aviso es de Apple Pay", () => {
    expect(normalizeTransaction({ amount: 25 }).value.source).toBe("apple-pay");
  });

  it("reconoce el correo escrito de varias formas", () => {
    for (const v of ["correo", "email", "gmail", "GMAIL", " Correo "]) {
      expect(normalizeTransaction({ amount: 25, source: v }).value.source).toBe("correo");
    }
  });

  it("una fuente desconocida no se cuela: cae a apple-pay", () => {
    expect(normalizeTransaction({ amount: 25, source: "hackeado" }).value.source).toBe("apple-pay");
    expect(normalizaFuente(null)).toBe("apple-pay");
  });

  it("guarda el id del correo para cortar el mismo aviso dos veces", () => {
    expect(normalizeTransaction({ amount: 25, externalId: "18f2ab9c" }).value.externalId).toBe("18f2ab9c");
    expect(normalizeTransaction({ amount: 25, idExterno: "18f2ab9c" }).value.externalId).toBe("18f2ab9c");
    expect(normalizeTransaction({ amount: 25 }).value.externalId).toBe("");
  });

  it("recorta un id absurdamente largo en vez de guardarlo entero", () => {
    const largo = "x".repeat(500);
    expect(normalizeTransaction({ amount: 25, externalId: largo }).value.externalId.length).toBe(200);
  });
});

// ── F27: en qué moneda vino la compra ──
//
// Sus correos de Interbank traen el símbolo pegado al monto ("Monto: $ 4.86").
// Confundir dólares con soles sería un error grande y silencioso, así que la
// moneda se deduce del texto y además se puede corregir al confirmar.

describe("monedaDeTexto", () => {
  it("reconoce los soles", () => {
    for (const t of ["S/ 25.50", "s/25", "25.50 PEN", "25 soles"]) {
      expect(monedaDeTexto(t)).toBe("PEN");
    }
  });

  it("reconoce los dólares", () => {
    for (const t of ["$ 4.86", "US$ 120", "120 USD", "4.86 dólares", "$2012.00"]) {
      expect(monedaDeTexto(t)).toBe("USD");
    }
  });

  it("si aparecen los dos, manda el soles", () => {
    // "S/ 50 (equivalente a $ 13)" es un aviso en soles, no en dólares.
    expect(monedaDeTexto("S/ 50 (equivalente a $ 13)")).toBe("PEN");
  });

  it("sin símbolo asume soles, que es lo habitual", () => {
    expect(monedaDeTexto("25.50")).toBe("PEN");
    expect(monedaDeTexto("")).toBe("PEN");
    expect(monedaDeTexto(null)).toBe("PEN");
    expect(monedaDeTexto(25.5)).toBe("PEN");
  });
});

describe("la moneda llega hasta el gasto", () => {
  it("deduce dólares del monto de un aviso de Interbank", () => {
    const v = normalizeTransaction({ amount: "$ 4.86", merchant: "UBER BV USD-USD PERU" }).value;
    expect(v.amount).toBe(4.86);
    expect(v.currency).toBe("USD");
  });

  it("deduce soles cuando el aviso trae S/", () => {
    expect(normalizeTransaction({ amount: "S/ 25.50" }).value.currency).toBe("PEN");
  });

  it("la moneda explícita manda sobre el símbolo", () => {
    expect(normalizeTransaction({ amount: "$ 10", currency: "PEN" }).value.currency).toBe("PEN");
    expect(normalizeTransaction({ amount: "S/ 10", moneda: "USD" }).value.currency).toBe("USD");
  });

  it("una moneda desconocida cae a soles, no se cuela", () => {
    expect(normalizeTransaction({ amount: "10", currency: "EUR" }).value.currency).toBe("PEN");
  });
});

// ── F27: los formatos REALES de sus correos de Interbank ──
//
// Copiados tal cual de los avisos que ella recibe. Interbank escribe los soles
// con "S/." (con punto) y los dólares con "$".

describe("montos tal como los escribe Interbank", () => {
  const casos = [
    ["S/. 38.00", 38, "PEN"],       // Cineplanet
    ["$ 4.86", 4.86, "USD"],        // UBER BV USD-USD PERU
    ["$ 2012.00", 2012, "USD"],
    ["S/. 1,234.50", 1234.5, "PEN"],
    ["S/.38.00", 38, "PEN"],        // sin espacio
    ["S/ 38.00", 38, "PEN"],        // sin el punto
  ];

  for (const [texto, monto, moneda] of casos) {
    it(`"${texto}" → ${monto} ${moneda}`, () => {
      const v = normalizeTransaction({ amount: texto, merchant: "Cineplanet" });
      expect(v.ok).toBe(true);
      expect(v.value.amount).toBe(monto);
      expect(v.value.currency).toBe(moneda);
    });
  }

  // El punto de "S/." se pegaba al número y lo invalidaba: TODAS las compras en
  // soles se rechazaban con "El monto no es un número válido".
  it("el punto de S/. no invalida el monto", () => {
    expect(parseMoney("S/. 38.00")).toBe(38);
  });

  // Un separador suelto de verdad sigue siendo inválido: mejor rechazarlo que
  // adivinar si ".50" son 50 céntimos o 50 soles.
  it("un separador suelto sin moneda sigue siendo inválido", () => {
    expect(parseMoney(".50")).toBe(null);
    expect(parseMoney(",")).toBe(null);
  });
});

// F56: un separador colgando al final es puntuación de la frase, no del número.
describe("parseMoney — separador al final", () => {
  it("no convierte 219.90 en 21,990 por una coma de la frase", () => {
    expect(parseMoney("S/ 219.90,")).toBe(219.9);
    expect(parseMoney("S/ 219.90.")).toBe(219.9);
  });
  it("los montos normales siguen igual", () => {
    expect(parseMoney("S/. 38.00")).toBe(38);
    expect(parseMoney("S/ 1,274.71")).toBe(1274.71);
    expect(parseMoney("US$ 4.86")).toBe(4.86);
  });
});

import { matchPaymentMethod as matchPM } from "./ingest";
describe("los últimos 4 guardados en la tarjeta (F98)", () => {
  const medios = [
    { id: "bbva1", type: "credito", name: "BBVA Visa Free", ultimos4: "1849" },
    { id: "bbva2", type: "credito", name: "BBVA Otra", ultimos4: "5555" },
  ];
  it("reconoce la tarjeta exacta aunque el banco sea el mismo", () => {
    expect(matchPM("BBVA ••1849", medios)).toBe("bbva1");
    expect(matchPM("BBVA ••5555", medios)).toBe("bbva2");
  });
  it("sin últimos 4 sigue reconociendo por el nombre, como antes", () => {
    expect(matchPM("BBVA", [{ id: "x", type: "credito", name: "BBVA Visa" }])).toBe("x");
  });
  it("una tarjeta archivada no se reconoce", () => {
    expect(matchPM("BBVA ••1849", [{ ...medios[0], archived: true }])).toBeNull();
  });
});

describe("matchPaymentMethod con los avisos reales del banco (F129)", () => {
  const suyos = [
    { id: "efe", name: "Efectivo", type: "efectivo" },
    { id: "deb", name: "Débito", type: "debito" },
    { id: "amex", name: "AMEX Black IBK", type: "credito", ultimos4: "7709" },
    { id: "bcp", name: "BCP Latam Pass", type: "credito", ultimos4: "6957" },
    { id: "bbva", name: "BBVA Visa Free", type: "credito", ultimos4: "1849" },
    { id: "rip", name: "Ripley Crédito", type: "credito", ultimos4: "1862" },
  ];
  it("'Tarjeta Amex' es la AMEX", () => { expect(matchPaymentMethod("Tarjeta Amex", suyos)).toBe("amex"); });
  it("las cuentas (Plin, débito) van a Débito", () => {
    ["Ahorro Sueldo", "TD Benefit", "Tarjeta Interbank Visa Débito Benefit", "Cuenta Simple", "Débito Benefit ••3915", "Millonaria"]
      .forEach(h => expect(matchPaymentMethod(h, suyos)).toBe("deb"));
  });
  it("por últimos 4 y por banco", () => {
    expect(matchPaymentMethod("BBVA ••1849", suyos)).toBe("bbva");
    expect(matchPaymentMethod("Tarjeta BCP", suyos)).toBe("bcp");
    expect(matchPaymentMethod("Ripley ••1862", suyos)).toBe("rip");
  });
  it("con dos tarjetas de la misma marca no adivina", () => {
    expect(matchPaymentMethod("Tarjeta Amex", [...suyos, { id: "amex2", name: "Amex Gold", type: "credito" }])).toBeNull();
  });
});
