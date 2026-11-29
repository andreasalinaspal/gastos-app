// F127: escribe un archivo .xlsx (Excel / Google Sheets) sin librerías.
// Un .xlsx es un zip de XMLs; acá el zip va sin comprimir ("stored"), que Excel
// abre sin problema. Solo lo necesario: varias hojas, texto, números, fechas,
// negritas, fila de encabezado fija y filtro.
//
// Una hoja: { nombre, filas: [[celda,...],...], anchos: [n,...], encabezado: bool }
// Una celda: string | number | null | { n: número, negrita } | { t: texto, negrita } | { fecha: Date }
//   o { t / n, e: 'estilo' } con un estilo de la línea gráfica (titulo, seccion, totalTxt…)

const enc = new TextEncoder();

// ── CRC32 ────────────────────────────────────────────────────────────────────
let TABLA = null;
function crc32(bytes) {
  if (!TABLA) {
    TABLA = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      TABLA[n] = c >>> 0;
    }
  }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = TABLA[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

// ── Zip (sin comprimir) ──────────────────────────────────────────────────────
export function zipSinComprimir(archivos) {
  const partes = [], central = [];
  let offset = 0;
  const u16 = (v) => [v & 255, (v >>> 8) & 255];
  const u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  // Fecha fija (1/1/2026 00:00): el zip no necesita la real.
  const hora = u16(0), fecha = u16(((2026 - 1980) << 9) | (1 << 5) | 1);
  archivos.forEach(({ nombre, contenido }) => {
    const nom = enc.encode(nombre);
    const datos = typeof contenido === "string" ? enc.encode(contenido) : contenido;
    const crc = crc32(datos);
    const local = Uint8Array.from([
      ...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...hora, ...fecha,
      ...u32(crc), ...u32(datos.length), ...u32(datos.length), ...u16(nom.length), ...u16(0),
    ]);
    partes.push(local, nom, datos);
    central.push(Uint8Array.from([
      ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...hora, ...fecha,
      ...u32(crc), ...u32(datos.length), ...u32(datos.length), ...u16(nom.length), ...u16(0), ...u16(0),
      ...u16(0), ...u16(0), ...u32(0), ...u32(offset),
    ]), nom);
    offset += local.length + nom.length + datos.length;
  });
  const tamCentral = central.reduce((s, p) => s + p.length, 0);
  const fin = Uint8Array.from([
    ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(archivos.length), ...u16(archivos.length),
    ...u32(tamCentral), ...u32(offset), ...u16(0),
  ]);
  const todo = [...partes, ...central, fin];
  const out = new Uint8Array(todo.reduce((s, p) => s + p.length, 0));
  let pos = 0;
  todo.forEach(p => { out.set(p, pos); pos += p.length; });
  return out;
}

// ── XML ──────────────────────────────────────────────────────────────────────
// eslint-disable-next-line no-control-regex
const limpia = (s) => String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
const esc = (s) => limpia(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function letraColumna(i) {
  let s = "", n = i + 1;
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

// ── Estilos (la línea gráfica de Qori) ───────────────────────────────────────
// Chocolate para título y encabezados con letra lima, lavanda para las secciones,
// crema para las filas alternas y lima para los totales.
const CHOC = "2B0A0F", LIME = "D4DE2E", LAV = "B9A8F5", CREMA = "FBF3E8", MUTED = "5E4A50";
const FUENTES = [], RELLENOS = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], BORDES = [
  "<border><left/><right/><top/><bottom/><diagonal/></border>",
  `<border><left/><right/><top/><bottom style="thin"><color rgb="FF${LAV}"/></bottom><diagonal/></border>`,
];
const XFS = [], ESTILO = {};
const unico = (arr, x) => { let i = arr.indexOf(x); if (i < 0) { arr.push(x); i = arr.length - 1; } return i; };
function def(nombre, { b = false, i = false, sz = 11, c = CHOC, bg = null, fmt = 0, h = null, v = "center", wrap = false, borde = 0 } = {}) {
  const f = unico(FUENTES, `<font>${b ? "<b/>" : ""}${i ? "<i/>" : ""}<sz val="${sz}"/><color rgb="FF${c}"/><name val="Calibri"/></font>`);
  const r = bg ? unico(RELLENOS, `<fill><patternFill patternType="solid"><fgColor rgb="FF${bg}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
  const al = `<alignment${h ? ` horizontal="${h}"` : ""} vertical="${v}"${wrap ? ' wrapText="1"' : ""}/>`;
  XFS.push(`<xf numFmtId="${fmt}" fontId="${f}" fillId="${r}" borderId="${borde}" xfId="0" applyFont="1"${r ? ' applyFill="1"' : ""}${fmt ? ' applyNumberFormat="1"' : ""}${borde ? ' applyBorder="1"' : ""} applyAlignment="1">${al}</xf>`);
  ESTILO[nombre] = XFS.length - 1;
}
def("normal");
def("titulo", { b: true, sz: 18, c: LIME, bg: CHOC });
def("subtitulo", { sz: 10.5, c: CREMA, bg: CHOC });
def("cabecera", { b: true, c: LIME, bg: CHOC, wrap: true });
def("cabeceraNum", { b: true, c: LIME, bg: CHOC, h: "right", wrap: true });
def("seccion", { b: true, c: CHOC, bg: LAV });
def("texto", { borde: 1 });
def("textoAlt", { bg: CREMA, borde: 1 });
def("num", { fmt: 164, borde: 1 });
def("numAlt", { fmt: 164, bg: CREMA, borde: 1 });
def("fecha", { fmt: 165, h: "left", borde: 1 });
def("fechaAlt", { fmt: 165, h: "left", bg: CREMA, borde: 1 });
def("textoBold", { b: true });
def("numBold", { b: true, fmt: 164 });
def("totalTxt", { b: true, bg: LIME });
def("totalNum", { b: true, bg: LIME, fmt: 164 });
def("nota", { i: true, sz: 10, c: MUTED, wrap: true, v: "top" });
def("pct", { h: "right", borde: 1 });
def("pctAlt", { h: "right", bg: CREMA, borde: 1 });
const NUM = { texto: "num", textoAlt: "numAlt" };

function estilosXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00;[Red]-#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts>
<fonts count="${FUENTES.length}">${FUENTES.join("")}</fonts>
<fills count="${RELLENOS.length}">${RELLENOS.join("")}</fills>
<borders count="${BORDES.length}">${BORDES.join("")}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${XFS.length}">${XFS.join("")}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

// Días desde el 30/12/1899, que es como Excel guarda las fechas.
export function serialExcel(d) {
  const f = new Date(d);
  return Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()) / 86400000 + 25569;
}

// ctx: { encabezado: es la fila de encabezado, alt: fila alterna }
function celdaXml(ref, c, ctx) {
  const s = (k) => ESTILO[k];
  if (c && typeof c === "object" && c.e && (c.t === undefined && c.n === undefined && !c.fecha)) return `<c r="${ref}" s="${s(c.e)}"/>`; // celda vacía con estilo
  if (c === null || c === undefined || c === "") return ctx.encabezado ? `<c r="${ref}" s="${s("cabecera")}"/>` : "";
  if (ctx.encabezado && (typeof c === "string" || (c && c.t !== undefined))) {
    const txt = typeof c === "string" ? c : c.t;
    return `<c r="${ref}" s="${s(c && c.e ? c.e : "cabecera")}" t="inlineStr"><is><t>${esc(txt)}</t></is></c>`;
  }
  const base = ctx.alt ? "textoAlt" : "texto";
  if (typeof c === "number") return Number.isFinite(c) ? `<c r="${ref}" s="${s(NUM[base])}"><v>${c}</v></c>` : "";
  if (typeof c === "string") return `<c r="${ref}" s="${s(base)}" t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>`;
  if (c.fecha) { const d = new Date(c.fecha); return isNaN(d) ? "" : `<c r="${ref}" s="${s(ctx.alt ? "fechaAlt" : "fecha")}"><v>${serialExcel(d)}</v></c>`; }
  if (typeof c.n === "number") return `<c r="${ref}" s="${s(c.e || (c.negrita ? "numBold" : NUM[base]))}"><v>${c.n}</v></c>`;
  if (c.t !== undefined) return `<c r="${ref}" s="${s(c.e || (c.negrita ? "textoBold" : base))}" t="inlineStr"><is><t xml:space="preserve">${esc(c.t)}</t></is></c>`;
  return "";
}

// Una hoja: { nombre, filas, anchos, encabezado: bool, filaEncabezado: n (0 por defecto),
//             bandas: bool, combinar: ["A1:C1"], altos: { 0: 34 }, sinCuadricula: bool }
function hojaXml(h) {
  const filas = h.filas || [];
  const ancho = Math.max(1, ...filas.map(f => f.length));
  const fe = h.filaEncabezado || 0;
  const cols = (h.anchos || []).length
    ? `<cols>${h.anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : "";
  const grid = h.sinCuadricula === false ? "" : ' showGridLines="0"';
  const vista = h.encabezado
    ? `<sheetViews><sheetView${grid} workbookViewId="0"><pane ySplit="${fe + 1}" topLeftCell="A${fe + 2}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : `<sheetViews><sheetView${grid} workbookViewId="0"/></sheetViews>`;
  const datos = filas.map((fila, r) => {
    const ctx = { encabezado: !!h.encabezado && r === fe, alt: !!h.bandas && h.encabezado && r > fe && (r - fe) % 2 === 0 };
    const celdas = fila.map((c, i) => celdaXml(letraColumna(i) + (r + 1), c, ctx)).join("");
    const alto = h.altos && h.altos[r] ? ` ht="${h.altos[r]}" customHeight="1"` : "";
    return `<row r="${r + 1}"${alto}>${celdas}</row>`;
  }).join("");
  const filtro = h.encabezado && filas.length > fe + 1 ? `<autoFilter ref="A${fe + 1}:${letraColumna(ancho - 1)}${filas.length}"/>` : "";
  const merges = (h.combinar || []).length ? `<mergeCells count="${h.combinar.length}">${h.combinar.map(m => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><tabColor rgb="FF${LAV}"/></sheetPr>${vista}${cols}<sheetData>${datos}</sheetData>${filtro}${merges}</worksheet>`;
}

const nombreHoja = (n, i) => (limpia(n || "Hoja " + (i + 1)).replace(/[\[\]:*?\/\\]/g, " ").trim().slice(0, 31) || "Hoja " + (i + 1));

// → Uint8Array con el .xlsx
export function construyeXlsx(hojas) {
  const lista = (hojas && hojas.length ? hojas : [{ nombre: "Hoja 1", filas: [] }]);
  const archivos = [
    { nombre: "[Content_Types].xml", contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${lista.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
    { nombre: "_rels/.rels", contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nombre: "xl/workbook.xml", contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${lista.map((h, i) => `<sheet name="${esc(nombreHoja(h.nombre, i))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>` },
    { nombre: "xl/_rels/workbook.xml.rels", contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${lista.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${lista.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { nombre: "xl/styles.xml", contenido: estilosXml() },
    ...lista.map((h, i) => ({ nombre: `xl/worksheets/sheet${i + 1}.xml`, contenido: hojaXml(h) })),
  ];
  return zipSinComprimir(archivos);
}
