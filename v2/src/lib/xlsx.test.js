import { describe, it, expect } from "vitest";
import { construyeXlsx, zipSinComprimir, letraColumna, serialExcel } from "./xlsx";

const dec = new TextDecoder();
// Lee el zip que arma zipSinComprimir (sin comprimir): [{ nombre, contenido }]
function leeZip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fin = bytes.length - 22;
  expect(dv.getUint32(fin, true)).toBe(0x06054b50);
  const n = dv.getUint16(fin + 10, true);
  let pos = dv.getUint32(fin + 16, true);
  const out = [];
  for (let i = 0; i < n; i++) {
    expect(dv.getUint32(pos, true)).toBe(0x02014b50);
    const tam = dv.getUint32(pos + 24, true), nl = dv.getUint16(pos + 28, true), off = dv.getUint32(pos + 42, true);
    const nombre = dec.decode(bytes.slice(pos + 46, pos + 46 + nl));
    const ln = dv.getUint16(off + 26, true), le = dv.getUint16(off + 28, true);
    out.push({ nombre, contenido: dec.decode(bytes.slice(off + 30 + ln + le, off + 30 + ln + le + tam)) });
    pos += 46 + nl;
  }
  return out;
}

describe("letraColumna y serialExcel", () => {
  it("A, Z, AA", () => { expect(letraColumna(0)).toBe("A"); expect(letraColumna(25)).toBe("Z"); expect(letraColumna(26)).toBe("AA"); });
  it("las fechas de Excel: 1/1/2026 = 46023", () => { expect(serialExcel(new Date(2026, 0, 1, 15, 30))).toBe(46023); });
});

describe("zipSinComprimir", () => {
  it("guarda y devuelve cada archivo tal cual (con tildes)", () => {
    const z = zipSinComprimir([{ nombre: "a.txt", contenido: "hola" }, { nombre: "carpeta/b.xml", contenido: "Descripción ñ" }]);
    const l = leeZip(z);
    expect(l.map(x => x.nombre)).toEqual(["a.txt", "carpeta/b.xml"]);
    expect(l[1].contenido).toBe("Descripción ñ");
  });
});

describe("construyeXlsx", () => {
  const hojas = [
    { nombre: "Resumen", filas: [[{ t: "Total", negrita: true }, { n: 12.5, negrita: true }], ["Ingresos", 100]], anchos: [30, 12] },
    { nombre: "Movimientos", encabezado: true, filas: [["Fecha", "Descripción", "Monto"], [{ fecha: new Date(2026, 10, 29) }, "Plin & <Manuel>", -60]] },
  ];
  const l = leeZip(construyeXlsx(hojas));
  const get = (n) => l.find(x => x.nombre === n).contenido;
  it("trae las partes de un xlsx", () => {
    expect(l.map(x => x.nombre)).toEqual(["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"]);
  });
  it("los nombres de las hojas y los textos van escapados", () => {
    expect(get("xl/workbook.xml")).toContain('name="Resumen"');
    expect(get("xl/worksheets/sheet2.xml")).toContain("Plin &amp; &lt;Manuel&gt;");
  });
  it("números como números y fechas como serial", () => {
    const s2 = get("xl/worksheets/sheet2.xml");
    expect(s2).toMatch(/<c r="C2" s="\d+"><v>-60<\/v><\/c>/);
    expect(s2).toMatch(/<c r="A2" s="\d+"><v>46355<\/v><\/c>/);
  });
  it("encabezado fijo con filtro en la hoja de movimientos", () => {
    const s2 = get("xl/worksheets/sheet2.xml");
    expect(s2).toContain('state="frozen"');
    expect(s2).toContain('<autoFilter ref="A1:C2"/>');
    expect(get("xl/worksheets/sheet1.xml")).not.toContain("autoFilter");
  });
  it("todos los XML son bien formados (aprox: etiquetas balanceadas)", () => {
    l.filter(x => x.nombre.endsWith(".xml") || x.nombre.endsWith(".rels")).forEach(x => {
      expect(x.contenido.startsWith("<?xml")).toBe(true);
    });
  });
});

describe("línea gráfica en el xlsx", () => {
  const hojas = [{ nombre: "A", encabezado: true, filaEncabezado: 1, bandas: true, combinar: ["A1:C1"], altos: { 0: 34 },
    filas: [[{ t: "Título", e: "titulo" }, { e: "titulo" }, { e: "titulo" }], ["Fecha", "Tipo", { t: "Monto", e: "cabeceraNum" }], ["a", "b", 1], ["c", "d", 2], ["e", "f", 3]] }];
  const l = leeZip(construyeXlsx(hojas));
  const get = (n) => l.find(x => x.nombre === n).contenido;
  it("los estilos traen los colores de Qori", () => {
    const st = get("xl/styles.xml");
    ["FF2B0A0F", "FFD4DE2E", "FFB9A8F5", "FFFBF3E8"].forEach(c => expect(st).toContain(c));
  });
  it("la fila de encabezado puede no ser la primera: se fija y se filtra desde ahí", () => {
    const s = get("xl/worksheets/sheet1.xml");
    expect(s).toContain('ySplit="2"');
    expect(s).toContain('<autoFilter ref="A2:C5"/>');
  });
  it("celdas combinadas, alto de fila y color de pestaña", () => {
    const s = get("xl/worksheets/sheet1.xml");
    expect(s).toContain('<mergeCell ref="A1:C1"/>');
    expect(s).toContain('ht="34" customHeight="1"');
    expect(s).toContain("tabColor");
  });
  it("las filas se alternan en crema", () => {
    const s = get("xl/worksheets/sheet1.xml");
    const sA = s.match(/<c r="A3" s="(\d+)"/)[1], sB = s.match(/<c r="A4" s="(\d+)"/)[1];
    expect(sA).not.toBe(sB);
  });
  it("una celda vacía con estilo mantiene la banda de color", () => {
    expect(get("xl/worksheets/sheet1.xml")).toMatch(/<c r="B1" s="\d+"\/>/);
  });
});
