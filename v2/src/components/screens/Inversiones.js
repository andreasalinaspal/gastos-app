import { useState } from "react";
import { C, FONT_TITLE } from "../../theme";
import { useStore } from "../../state/store";
import { fmtWith, genId } from "../../lib/format";
import { totalInversiones, repartoInversiones, resumenInversion, resumenCuotas, TIPOS_INVERSION, emojiInversion, labelInversion, conValor, conValorCuota, conAporte, rescateSinComision, parseRentabilidades, formatRentabilidades } from "../../lib/patrimonio";
import { MONTHS_SHORT } from "../../lib/dates";
import { PantallaCompleta, Hoja, Campo, Chips, BotonLima, BotonCrema, BotonTexto, inputPlata, fechaCorta, hoyISO, aNumero } from "../shared/PlataUI";

// F120: Mis inversiones. Dónde está la plata invertida, cuánto aportó y cuánto va
// ganando o perdiendo. Cada valor que anota queda guardado con su fecha (esa es la
// trazabilidad). Ver el diseño aprobado en cuentas-inversiones-preview.html.
const COLORES = ["#2B0A0F", "#D4DE2E", "#9DBBE3", "#FF8A4C", "#7A5C9E"];
const ROJO = "#E8461E";
const hoyDia = () => new Date().toISOString().slice(0, 10);
const fechaLarga = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.getDate() + " " + MONTHS_SHORT[d.getMonth()].toLowerCase(); };
const signo = (n, mon) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmtWith(Math.abs(n), mon);

export default function Inversiones({ onClose }) {
  const data = useStore(s => s.data);
  const setData = useStore(s => s.setData);
  const lista = data.inversiones || [];
  const tot = totalInversiones(lista);
  const [edit, setEdit] = useState(null);     // hoja de alta / edición
  const [verId, setVerId] = useState(null);   // detalle abierto
  const ver = lista.find(i => i.id === verId);

  const reemplaza = (inv) => setData(p => ({ ...p, inversiones: (p.inversiones || []).map(x => x.id === inv.id ? inv : x) }));
  const agrega = (inv) => setData(p => ({ ...p, inversiones: [...(p.inversiones || []), inv] }));
  const borra = (id) => { setData(p => ({ ...p, inversiones: (p.inversiones || []).filter(x => x.id !== id) })); setVerId(null); setEdit(null); };

  const bloque = (m, titulo) => {
    const en = lista.filter(i => (i.moneda === "USD" ? "USD" : "PEN") === m);
    if (!en.length) return null;
    const t = tot[m], rep = repartoInversiones(lista, m);
    return (
      <div key={m}>
        <div style={{ textAlign: "center", margin: "6px 0 14px" }}>
          <div style={{ fontFamily: FONT_TITLE, fontSize: 36, fontWeight: 800, letterSpacing: -1, color: C.chocolate }}>{fmtWith(t.valor, m)}</div>
          <div style={{ fontSize: 12, color: C.muted, fontWeight: 700 }}>Total invertido · {titulo}</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "14px 16px", marginBottom: 6 }}>
          <div style={{ display: "flex", height: 14, borderRadius: 7, overflow: "hidden", gap: 3, marginBottom: 10 }}>
            {rep.map((r, i) => <i key={r.tipo} style={{ display: "block", height: "100%", width: r.pct + "%", background: COLORES[i % COLORES.length], boxShadow: COLORES[i % COLORES.length] === "#D4DE2E" ? "inset 0 0 0 1px rgba(43,10,15,0.3)" : "none" }} />)}
          </div>
          {rep.map((r, i) => (
            <div key={r.tipo} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, marginBottom: 5, color: C.chocolate }}>
              <span><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: "50%", background: COLORES[i % COLORES.length], marginRight: 7, boxShadow: COLORES[i % COLORES.length] === "#D4DE2E" ? "inset 0 0 0 1px rgba(43,10,15,0.3)" : "none" }} />{labelInversion(r.tipo)}</span><b>{r.pct}%</b>
            </div>
          ))}
          {t.ganancia !== null && (
            <div style={{ fontSize: 12, fontWeight: 800, marginTop: 8, color: t.ganancia < 0 ? ROJO : C.chocolate }}>
              En total vas {signo(t.ganancia, m)} ({t.pct > 0 ? "+" : ""}{t.pct}%) sobre lo que aportaste
            </div>
          )}
        </div>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: C.muted, margin: "18px 4px 10px" }}>Dónde está tu plata</div>
        {en.map(inv => {
          const r = resumenInversion(inv);
          return (
            <div key={inv.id} onClick={() => setVerId(inv.id)} style={{ display: "flex", alignItems: "center", gap: 12, background: "rgba(255,255,255,0.32)", borderRadius: 16, padding: "13px 14px", marginBottom: 8, cursor: "pointer" }}>
              <div style={{ width: 42, height: 42, borderRadius: 13, background: C.lime, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, flex: "none" }}>{emojiInversion(inv.tipo)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: C.chocolate }}>{inv.name}{(resumenCuotas(inv) || {}).disparado ? " ⚠️" : ""}</div>
                <div style={{ fontSize: 11.5, color: C.muted, fontWeight: 700 }}>{[labelInversion(inv.tipo), inv.plataforma].filter(Boolean).join(" · ")}</div>
                {r.ganancia !== null
                  ? <div style={{ fontSize: 11.5, fontWeight: 800, color: r.ganancia < 0 ? ROJO : C.chocolate, marginTop: 2 }}>{r.ganancia < 0 ? "▼" : r.ganancia > 0 ? "▲" : ""} {fmtWith(Math.abs(r.ganancia), m)} · {r.pct > 0 ? "+" : ""}{r.pct}%</div>
                  : <div style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, marginTop: 2 }}>Falta cuánto aportaste</div>}
              </div>
              <div style={{ fontFamily: FONT_TITLE, fontSize: 17, fontWeight: 800, color: C.chocolate, whiteSpace: "nowrap", textAlign: "right" }}>{fmtWith(r.actual, m)}{r.aportado > 0 && <div style={{ fontFamily: "inherit", fontSize: 10.5, color: C.muted, fontWeight: 700 }}>aportaste {fmtWith(r.aportado, m)}</div>}</div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <PantallaCompleta titulo="Mis inversiones" onClose={onClose}>
      {lista.length === 0 && (
        <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: 22, textAlign: "center", color: C.muted, fontSize: 14, lineHeight: 1.45, marginTop: 8 }}>
          Anota tus fondos mutuos, depósitos u otras inversiones. Cada vez que actualices el valor queda guardado, y verás cómo fue cambiando.
        </div>
      )}
      {bloque("PEN", "en soles")}
      {bloque("USD", "en dólares")}
      <div style={{ marginTop: 16 }}><BotonCrema onClick={() => setEdit({ nueva: true })}>+ Agregar inversión</BotonCrema></div>
      <div style={{ fontSize: 11.5, lineHeight: 1.45, color: C.muted, margin: "12px 4px 0", textAlign: "center" }}>Qori no se conecta al banco: tú actualizas el valor cuando quieras, y cada vez queda guardado.</div>
      {edit && <HojaInversion inv={edit.nueva ? null : edit} onClose={() => setEdit(null)} onGuardar={(i) => { edit.nueva ? agrega(i) : reemplaza(i); setEdit(null); }} onBorrar={borra} />}
      {ver && <DetalleInversion inv={ver} onClose={() => setVerId(null)} onCambia={reemplaza} onEditar={() => setEdit(ver)} />}
    </PantallaCompleta>
  );
}

function DetalleInversion({ inv, onClose, onCambia, onEditar }) {
  const rc = resumenCuotas(inv);
  if (rc && rc.valorCuota !== null) return <DetalleFondo inv={inv} rc={rc} onClose={onClose} onCambia={onCambia} onEditar={onEditar} />;
  const m = inv.moneda === "USD" ? "USD" : "PEN";
  const r = resumenInversion(inv);
  const [hoja, setHoja] = useState(null); // "valor" | "aporte"
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(hoyDia());
  const n = aNumero(monto);
  const ok = n !== null && monto !== "" && n >= 0 && (hoja === "valor" || n > 0);
  const cierra = () => { setHoja(null); setMonto(""); setFecha(hoyDia()); };
  const guarda = () => {
    const f = fecha === hoyDia() ? hoyISO() : new Date(fecha + "T12:00:00").toISOString();
    onCambia(hoja === "valor" ? conValor(inv, n, f, genId()) : conAporte(inv, n, f, { aporte: genId(), valor: genId() }));
    cierra();
  };
  const pts = r.valores.map(v => Number(v.valor));
  const grafico = (() => {
    if (pts.length < 2) return null;
    const w = 300, h = 90, p = 8, mn = Math.min(...pts) - 8, mx = Math.max(...pts) + 8;
    const xy = pts.map((v, i) => [p + i * (w - 2 * p) / (pts.length - 1), h - p - (v - mn) / (mx - mn) * (h - 2 * p)]);
    return (
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", marginTop: 10, display: "block" }}>
        <polyline fill="none" stroke="#D4DE2E" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={xy.map(a => a.join(",")).join(" ")} />
        {xy.map((a, i) => <circle key={i} cx={a[0]} cy={a[1]} r={i === xy.length - 1 ? 5 : 3.5} fill={i === xy.length - 1 ? "#D4DE2E" : "#2B0A0F"} stroke="#D4DE2E" strokeWidth="2" />)}
      </svg>
    );
  })();
  const dato = (t, v) => (
    <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 16, padding: "12px 14px" }}>
      <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: C.muted }}>{t}</div>
      <div style={{ fontFamily: FONT_TITLE, fontSize: 17, fontWeight: 800, marginTop: 3, color: C.chocolate }}>{v}</div>
    </div>
  );
  return (
    <PantallaCompleta titulo={inv.name} onClose={onClose}>
      <div style={{ background: C.chocolate, borderRadius: 22, padding: "16px 18px", color: "#FBF3E8", marginBottom: 12 }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase", opacity: 0.7 }}>Valor actual</div>
        <div style={{ fontFamily: FONT_TITLE, fontSize: 34, fontWeight: 800, letterSpacing: -1, color: C.lime, margin: "2px 0 4px" }}>{fmtWith(r.actual, m)}</div>
        {r.ganancia !== null
          ? <div style={{ fontSize: 12.5, fontWeight: 800, color: r.ganancia < 0 ? "#FF9A7A" : "#FBF3E8" }}>{r.ganancia < 0 ? "▼" : r.ganancia > 0 ? "▲" : ""} {fmtWith(Math.abs(r.ganancia), m)} ({r.pct > 0 ? "+" : ""}{r.pct}%) desde que empezaste</div>
          : <div style={{ fontSize: 12.5, opacity: 0.8 }}>Anota un aporte para ver cuánto ganas o pierdes.</div>}
        {grafico}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10, marginBottom: 14 }}>
        {dato("Aportaste", r.aportado > 0 ? fmtWith(r.aportado, m) : "—")}
        {dato("Desde", r.desde ? fechaLarga(r.desde) : "—")}
        {dato("Mejor valor", r.mejor !== null ? fmtWith(r.mejor, m) : "—")}
        {dato("Peor valor", r.peor !== null ? fmtWith(r.peor, m) : "—")}
      </div>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: C.muted, margin: "6px 4px 10px" }}>Historial de valores</div>
      <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "4px 16px" }}>
        {r.valores.length === 0 && <div style={{ padding: "12px 0", fontSize: 13, color: C.muted }}>Aún no anotaste ningún valor.</div>}
        {[...r.valores].reverse().map((v, i, arr) => {
          const esAporte = r.aportes.some(a => String(a.fecha).slice(0, 10) === String(v.fecha).slice(0, 10));
          return (
            <div key={v.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: i < arr.length - 1 ? "1px solid rgba(43,10,15,0.12)" : "none", fontSize: 13 }}>
              <span style={{ color: C.muted, fontWeight: 700 }}>{fechaLarga(v.fecha)}{esAporte ? " · aporte" : ""}</span>
              <b style={{ fontFamily: FONT_TITLE, color: C.chocolate }}>{fmtWith(v.valor, m)}</b>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 14 }}><BotonLima onClick={() => setHoja("valor")}>Actualizar valor</BotonLima></div>
      <div style={{ marginTop: 10 }}><BotonCrema onClick={() => setHoja("aporte")}>+ Registrar un aporte</BotonCrema></div>
      <BotonTexto onClick={onEditar}>Editar o eliminar</BotonTexto>
      {hoja && (
        <Hoja titulo={hoja === "valor" ? "Valor de " + inv.name : "Nuevo aporte"} sub={hoja === "valor" ? "Copia el valor que ves hoy en el banco. Se guarda con su fecha." : "La plata que pusiste. El valor sube lo mismo ese día, para que no se vea como ganancia."} onClose={cierra}>
          <Campo etiqueta={hoja === "valor" ? "Valor actual" : "Monto aportado"}><input type="number" inputMode="decimal" step="0.01" value={monto} onChange={e => setMonto(e.target.value)} placeholder="0.00" style={inputPlata} /></Campo>
          <Campo etiqueta="Fecha"><input type="date" value={fecha} max={hoyDia()} onChange={e => setFecha(e.target.value || hoyDia())} style={inputPlata} /></Campo>
          <BotonLima disabled={!ok} onClick={guarda}>Guardar</BotonLima>
        </Hoja>
      )}
    </PantallaCompleta>
  );
}

function HojaInversion({ inv, onClose, onGuardar, onBorrar }) {
  const [name, setName] = useState(inv ? inv.name : "");
  const [plataforma, setPlataforma] = useState(inv ? inv.plataforma || "" : "");
  const [tipo, setTipo] = useState(inv ? inv.tipo || "fondo" : "fondo");
  const [moneda, setMoneda] = useState(inv ? inv.moneda || "PEN" : "PEN");
  const [valor, setValor] = useState("");
  const [aportado, setAportado] = useState("");
  const [desde, setDesde] = useState(hoyDia());
  const [cuotas, setCuotas] = useState("");
  const [precio, setPrecio] = useState("");
  const [vcHoy, setVcHoy] = useState("");
  const [maxCuota, setMaxCuota] = useState(inv && inv.maxCuota ? String(inv.maxCuota) : "");
  const fd = (inv && inv.fondo) || {};
  const [riesgo, setRiesgo] = useState(fd.riesgo || "");
  const [horizonte, setHorizonte] = useState(fd.horizonteAnios ? String(fd.horizonteAnios) : "");
  const [permanencia, setPermanencia] = useState(fd.permanenciaDias ? String(fd.permanenciaDias) : "");
  const [comisionRescate, setComisionRescate] = useState(fd.comisionRescate || "");
  const [rentTxt, setRentTxt] = useState(formatRentabilidades(fd.rentabilidades));
  // Lo que copió de la hoja resumen del fondo; si no puso nada, no se guarda nada.
  const armaFondo = () => {
    const h = aNumero(horizonte), pe = aNumero(permanencia), rents = parseRentabilidades(rentTxt);
    if (!riesgo && !(h > 0) && !(pe > 0) && !comisionRescate.trim() && !rents.length) return undefined;
    return { ...fd, riesgo: riesgo || undefined, horizonteAnios: h > 0 ? h : undefined, permanenciaDias: pe > 0 ? pe : undefined, comisionRescate: comisionRescate.trim() || undefined, rentabilidades: rents };
  };
  const v = aNumero(valor), a = aNumero(aportado), nc = aNumero(cuotas), pc = aNumero(precio), vch = aNumero(vcHoy);
  const porCuotas = tipo === "fondo" && nc > 0 && pc > 0 && a > 0;
  const ok = name.trim().length > 0 && (inv || (v !== null && valor !== ""));
  const guarda = () => {
    if (inv) { const mc = aNumero(maxCuota); return onGuardar({ ...inv, name: name.trim(), plataforma: plataforma.trim(), tipo, moneda, maxCuota: mc > 0 ? mc : undefined, fondo: tipo === "fondo" ? armaFondo() : inv.fondo }); }
    const f = new Date(desde + "T12:00:00").toISOString();
    const base = { id: genId(), name: name.trim(), plataforma: plataforma.trim(), tipo, moneda, aportes: [], valores: [], ...(tipo === "fondo" && armaFondo() ? { fondo: armaFondo() } : {}) };
    let nueva = conValor(base, v, hoyISO(), genId());
    if (a !== null && a > 0) {
      nueva = { ...nueva, aportes: [{ id: genId(), fecha: f, monto: a, ...(porCuotas ? { cuotas: nc, precioCuota: pc } : {}) }] };
      if (desde !== hoyDia()) nueva = conValor(nueva, a, f, genId(), porCuotas ? { valorCuota: pc } : {}); // el valor del primer día = lo que aportó
    }
    if (porCuotas) {
      // El valor de hoy lleva su valor cuota: el que escribió o, si no, el que sale del total.
      const vcActual = vch > 0 ? vch : v / nc;
      nueva = conValor(nueva, v, hoyISO(), genId(), { valorCuota: Math.round(vcActual * 10000) / 10000 });
      const mc = aNumero(maxCuota); if (mc > 0) nueva = { ...nueva, maxCuota: mc };
    }
    onGuardar(nueva);
  };
  return (
    <Hoja titulo={inv ? "Editar inversión" : "Nueva inversión"} sub={inv ? null : "Anota cuánto vale hoy y, si lo sabes, cuánto aportaste y desde cuándo."} onClose={onClose}>
      <Campo etiqueta="Nombre"><input value={name} onChange={e => setName(e.target.value)} placeholder="IF Acciones FMIV" style={inputPlata} /></Campo>
      <Campo etiqueta="Dónde está (opcional)"><input value={plataforma} onChange={e => setPlataforma(e.target.value)} placeholder="Interfondos" style={inputPlata} /></Campo>
      <Campo etiqueta="Tipo"><Chips opciones={TIPOS_INVERSION} valor={tipo} onChange={setTipo} /></Campo>
      <Campo etiqueta="Moneda"><Chips opciones={[{ id: "PEN", label: "Soles" }, { id: "USD", label: "Dólares" }]} valor={moneda} onChange={setMoneda} /></Campo>
      {!inv && (
        <>
          <Campo etiqueta="Valor actual"><input type="number" inputMode="decimal" step="0.01" value={valor} onChange={e => setValor(e.target.value)} placeholder="0.00" style={inputPlata} /></Campo>
          <Campo etiqueta="Cuánto aportaste (opcional)"><input type="number" inputMode="decimal" step="0.01" value={aportado} onChange={e => setAportado(e.target.value)} placeholder="0.00" style={inputPlata} /></Campo>
          {a !== null && a > 0 && <Campo etiqueta="Desde cuándo"><input type="date" value={desde} max={hoyDia()} onChange={e => setDesde(e.target.value || hoyDia())} style={inputPlata} /></Campo>}
          {tipo === "fondo" && a > 0 && (
            <>
              <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.45, margin: "2px 0 10px" }}>¿Quieres seguirlo por cuotas? Copia de tu banco las cuotas y el precio al que las compraste. Si no, déjalos vacíos.</div>
              <Campo etiqueta="Cuotas compradas (opcional)"><input type="number" inputMode="decimal" step="0.0001" value={cuotas} onChange={e => setCuotas(e.target.value)} placeholder="2.9968" style={inputPlata} /></Campo>
              <Campo etiqueta="Precio de la cuota al comprar (opcional)"><input type="number" inputMode="decimal" step="0.0001" value={precio} onChange={e => setPrecio(e.target.value)} placeholder="166.8420" style={inputPlata} /></Campo>
              {porCuotas && <Campo etiqueta="Valor cuota hoy (opcional)"><input type="number" inputMode="decimal" step="0.0001" value={vcHoy} onChange={e => setVcHoy(e.target.value)} placeholder="157.9829" style={inputPlata} /></Campo>}
              {porCuotas && <Campo etiqueta="Su valor cuota máximo, si lo conoces (opcional)"><input type="number" inputMode="decimal" step="0.0001" value={maxCuota} onChange={e => setMaxCuota(e.target.value)} placeholder="169.0777" style={inputPlata} /></Campo>}
            </>
          )}
        </>
      )}
      {inv && resumenCuotas(inv) && <Campo etiqueta="Su valor cuota máximo, si lo conoces (opcional)"><input type="number" inputMode="decimal" step="0.0001" value={maxCuota} onChange={e => setMaxCuota(e.target.value)} placeholder="169.0777" style={inputPlata} /></Campo>}
      {tipo === "fondo" && (
        <>
          <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.45, margin: "4px 0 10px" }}>De la hoja resumen del fondo (opcional). Con esto Qori te explica si una baja es normal y cuándo puedes rescatar sin comisión.</div>
          <Campo etiqueta="Riesgo"><Chips opciones={[{ id: "Bajo", label: "Bajo" }, { id: "Medio", label: "Medio" }, { id: "Alto", label: "Alto" }]} valor={riesgo} onChange={(v) => setRiesgo(riesgo === v ? "" : v)} /></Campo>
          <Campo etiqueta="Horizonte sugerido (años)"><input type="number" inputMode="decimal" step="0.5" value={horizonte} onChange={e => setHorizonte(e.target.value)} placeholder="5" style={inputPlata} /></Campo>
          <Campo etiqueta="Plazo mínimo sin comisión (días)"><input type="number" inputMode="numeric" value={permanencia} onChange={e => setPermanencia(e.target.value)} placeholder="30" style={inputPlata} /></Campo>
          <Campo etiqueta="Comisión de rescate anticipado"><input value={comisionRescate} onChange={e => setComisionRescate(e.target.value)} placeholder="0.5% + IGV" style={inputPlata} /></Campo>
          <Campo etiqueta="Rentabilidad por año"><input value={rentTxt} onChange={e => setRentTxt(e.target.value)} placeholder="2022: -7.43, 2023: 13.98" style={inputPlata} /></Campo>
        </>
      )}
      <BotonLima disabled={!ok} onClick={guarda}>Guardar</BotonLima>
      {inv && <BotonTexto onClick={() => onBorrar(inv.id)}>Eliminar esta inversión</BotonTexto>}
    </Hoja>
  );
}

// F121: el detalle de un fondo seguido por cuotas. Ver el diseño aprobado en
// seguimiento-fondo-preview.html.
function DetalleFondo({ inv, rc, onClose, onCambia, onEditar }) {
  const m = inv.moneda === "USD" ? "USD" : "PEN";
  const r = resumenInversion(inv);
  const [hoja, setHoja] = useState(null); // "valor" | "aporte"
  const [vc, setVc] = useState("");
  const [monto, setMonto] = useState("");
  const [cuotas, setCuotas] = useState("");
  const [precio, setPrecio] = useState("");
  const [fecha, setFecha] = useState(hoyDia());
  const [explica, setExplica] = useState(false);
  const f4 = (n) => Number(n).toFixed(4);
  const sim = m === "USD" ? "US$ " : "S/ ";
  const neg = rc.pct < 0;
  const n4 = (x) => aNumero(x);
  const vcN = n4(vc);
  const cierra = () => { setHoja(null); setVc(""); setMonto(""); setCuotas(""); setPrecio(""); setFecha(hoyDia()); };
  const iso = () => (fecha === hoyDia() ? hoyISO() : new Date(fecha + "T12:00:00").toISOString());
  const guardaValor = () => { onCambia(conValorCuota(inv, vcN, iso(), genId())); cierra(); };
  const guardaAporte = () => { onCambia(conAporte(inv, n4(monto), iso(), { aporte: genId(), valor: genId() }, { cuotas: n4(cuotas), precioCuota: n4(precio) })); cierra(); };
  const okAporte = n4(monto) > 0 && n4(cuotas) > 0 && n4(precio) > 0;

  // Gráfico del valor cuota: puntos reales, con la línea de tu compra y la del máximo.
  const grafico = (() => {
    const pts = rc.puntos;
    const w = 300, h = 120, p = 14;
    const todos = [...pts.map(x => Number(x.valorCuota)), rc.precioPromedio, ...(rc.mostrarMaximo ? [rc.maximo] : [])];
    const mn = Math.min(...todos) - 4, mx = Math.max(...todos) + 3;
    const y = (v) => h - p - (v - mn) / (mx - mn) * (h - 2 * p);
    const t0 = new Date(pts[0].fecha).getTime(), t1 = new Date(pts[pts.length - 1].fecha).getTime();
    const x = (f) => pts.length < 2 || t1 === t0 ? w / 2 : p + 24 + (new Date(f).getTime() - t0) / (t1 - t0) * (w - 2 * p - 36);
    const ult = pts[pts.length - 1];
    return (
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", marginTop: 12, display: "block" }}>
        {rc.mostrarMaximo && <line x1={p} x2={w - p} y1={y(rc.maximo)} y2={y(rc.maximo)} stroke="#FBF3E8" strokeOpacity=".35" strokeDasharray="3 4" />}
        {rc.mostrarMaximo && <text x={w - p} y={y(rc.maximo) - 4} textAnchor="end" fontSize="8.5" fontWeight="700" fill="#FBF3E8" fillOpacity=".7">máximo {rc.maximo.toFixed(2)}</text>}
        <line x1={p} x2={w - p} y1={y(rc.precioPromedio)} y2={y(rc.precioPromedio)} stroke="#D4DE2E" strokeOpacity=".45" strokeDasharray="3 4" />
        <text x={p} y={y(rc.precioPromedio) - 4} fontSize="8.5" fontWeight="700" fill="#D4DE2E" fillOpacity=".85">tu compra {rc.precioPromedio.toFixed(2)}</text>
        {pts.length > 1 && <polyline fill="none" stroke="#D4DE2E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={pts.map(q => x(q.fecha) + "," + y(Number(q.valorCuota))).join(" ")} />}
        {pts.map((q, i) => <circle key={q.id} cx={x(q.fecha)} cy={y(Number(q.valorCuota))} r={i === pts.length - 1 ? 5.5 : 4} fill={i === pts.length - 1 ? "#D4DE2E" : "#2B0A0F"} stroke="#D4DE2E" strokeWidth="2" />)}
        <text x={Math.min(x(ult.fecha), w - p)} y={y(Number(ult.valorCuota)) + 16} textAnchor="end" fontSize="9.5" fontWeight="800" fill="#FBF3E8">{f4(ult.valorCuota)}</text>
      </svg>
    );
  })();

  const dato = (t, v, sub, rojo) => (
    <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 16, padding: "12px 14px", minWidth: 0 }}>
      <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: C.muted }}>{t}</div>
      <div style={{ fontFamily: FONT_TITLE, fontSize: 17, fontWeight: 800, marginTop: 3, color: C.chocolate, whiteSpace: "nowrap" }}>{v}</div>
      <div style={{ fontSize: 11, fontWeight: 700, color: rojo ? ROJO : C.muted }}>{sub}</div>
    </div>
  );
  const etiq = { fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: C.muted, margin: "20px 4px 10px" };
  const hist = [...rc.puntos].reverse();
  const avisoOn = Number(inv.avisoCaidaPct) > 0;
  return (
    <PantallaCompleta titulo={inv.name} onClose={onClose}>
      <div style={{ background: C.chocolate, borderRadius: 22, padding: "16px 18px", color: "#FBF3E8", marginBottom: 12 }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.3, textTransform: "uppercase", opacity: 0.7 }}>Valor actual de tu inversión</div>
        <div style={{ fontFamily: FONT_TITLE, fontSize: 34, fontWeight: 800, letterSpacing: -1, color: C.lime, margin: "2px 0 6px" }}>{fmtWith(r.actual, m)}</div>
        <span style={{ display: "inline-block", borderRadius: 12, padding: "5px 11px", fontSize: 12.5, fontWeight: 800, background: neg ? "rgba(255,154,122,0.18)" : "rgba(212,222,46,0.2)", color: neg ? "#FF9A7A" : C.lime }}>{neg ? "▼ " : "▲ "}{rc.pct > 0 ? "+" : ""}{rc.pct}% desde que compraste</span>
        {r.aportado > 0 && <div style={{ fontSize: 12, opacity: 0.8, marginTop: 8, lineHeight: 1.4 }}>Pusiste {fmtWith(r.aportado, m)} y hoy vale {fmtWith(r.actual, m)}: {r.ganancia < 0 ? "vas " : "ganas "}<b>{r.ganancia < 0 ? "−" : "+"}{fmtWith(Math.abs(r.ganancia), m)}</b>.</div>}
        {grafico}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800, opacity: 0.7, marginTop: 2 }}><span>{fechaLarga(rc.puntos[0].fecha)}</span><span>{fechaLarga(rc.puntos[rc.puntos.length - 1].fecha)}</span></div>
      </div>
      <CarruselFondo inv={inv} rc={rc} onAbrir={() => setExplica(true)} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10 }}>
        {dato("Compraste a", sim + f4(rc.precioPromedio), rc.cuotas + " cuotas · " + fechaLarga(rc.desde))}
        {dato("Valor cuota hoy", f4(rc.valorCuota), (rc.pct > 0 ? "+" : "") + rc.pct + "% vs tu compra", neg)}
        {rc.mostrarMaximo
          ? dato("Su máximo", f4(rc.maximo), rc.distMax < 0 ? "hoy está " + rc.distMax + "% abajo" : "¡en su máximo!", rc.distMax < 0)
          : dato("Llevas", rc.dias + (rc.dias === 1 ? " día" : " días"), "desde tu compra")}
        {dato("Tus cuotas", String(rc.cuotas), "no cambian si no aportas")}
      </div>

      <div style={etiq}>Para quedar en cero</div>
      <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "14px 16px" }}>
        {rc.recuperada ? (
          <>
            <b style={{ fontFamily: FONT_TITLE, fontSize: 15, color: C.chocolate }}>Ya recuperaste tu compra ✓</b>
            <div style={{ fontSize: 12.5, lineHeight: 1.45, color: C.muted, margin: "4px 0 0" }}>El valor cuota está por encima del precio al que compraste.</div>
          </>
        ) : (
          <>
            <b style={{ fontFamily: FONT_TITLE, fontSize: 15, color: C.chocolate }}>El valor cuota tiene que subir +{rc.faltaPct}%</b>
            <div style={{ fontSize: 12.5, lineHeight: 1.45, color: C.muted, margin: "4px 0 12px" }}>De {f4(rc.valorCuota)} a {f4(rc.precioPromedio)}, el precio al que compraste. Un fondo de acciones puede tardar semanas o meses en hacerlo.</div>
            <div style={{ position: "relative", height: 10, borderRadius: 5, background: "rgba(43,10,15,0.15)" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 5, background: C.chocolate, width: Math.max(2, Math.min(100, rc.valorCuota / rc.precioPromedio * 100)) + "%" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800, color: C.muted, marginTop: 8 }}><span>Hoy {rc.valorCuota.toFixed(2)}</span><span>Tu compra {rc.precioPromedio.toFixed(2)}</span></div>
          </>
        )}
      </div>

      <div style={etiq}>Qué tan pronto es para juzgar</div>
      <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "14px 16px" }}>
        <div style={{ position: "relative", height: 10, borderRadius: 5, background: "rgba(43,10,15,0.15)" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 5, background: C.lime, boxShadow: "inset 0 0 0 1px rgba(43,10,15,0.3)", width: Math.max(2, Math.min(100, rc.dias / rc.horizonteDias * 100)) + "%" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800, color: C.muted, marginTop: 8 }}><span>{rc.dias} {rc.dias === 1 ? "día" : "días"}</span><span>{rc.horizonteAnios ? rc.horizonteAnios + (rc.horizonteAnios === 1 ? " año sugerido" : " años sugeridos") : rc.horizonteDias + " días"}</span></div>
        <div style={{ fontSize: 12, lineHeight: 1.45, color: C.muted, marginTop: 8 }}>
          {rc.horizonteAnios
            ? (rc.pocoTiempo ? `Llevas ${rc.dias} ${rc.dias === 1 ? "día" : "días"} de los ${rc.horizonteAnios} ${rc.horizonteAnios === 1 ? "año" : "años"} que se sugieren para este fondo. Todavía es muy pronto para juzgar su resultado.` : `Ya cumpliste el horizonte de ${rc.horizonteAnios} ${rc.horizonteAnios === 1 ? "año" : "años"} que se sugiere para este fondo.`)
            : (rc.pocoTiempo ? `Llevas ${rc.dias} ${rc.dias === 1 ? "día" : "días"}. Antes de los ${rc.horizonteDias} Qori no te muestra una rentabilidad por año: con tan poco tiempo daría un número que asusta o ilusiona sin decir nada.` : `Ya pasaron más de ${rc.horizonteDias} días: el resultado empieza a decir algo sobre cómo le va al fondo.`)}
        </div>
      </div>

      <div style={etiq}>Tus compras</div>
      <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "4px 16px" }}>
        {[...rc.aportes].reverse().map((a, i, arr) => (
          <div key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: i < arr.length - 1 ? "1px solid rgba(43,10,15,0.12)" : "none", fontSize: 13 }}>
            <span style={{ color: C.muted, fontWeight: 700 }}>{fechaLarga(a.fecha)}<div style={{ fontSize: 11 }}>{a.cuotas} cuotas a {sim}{f4(a.precioCuota)}</div></span>
            <b style={{ fontFamily: FONT_TITLE, color: C.chocolate }}>{fmtWith(a.monto, m)}</b>
          </div>
        ))}
      </div>

      <div style={etiq}>Valor cuota en el tiempo</div>
      <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "4px 16px" }}>
        {hist.map((q, i) => (
          <div key={q.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: i < hist.length - 1 ? "1px solid rgba(43,10,15,0.12)" : "none", fontSize: 13 }}>
            <span style={{ color: C.muted, fontWeight: 700 }}>{fechaLarga(q.fecha)}{rc.aportes.some(a => String(a.fecha).slice(0, 10) === String(q.fecha).slice(0, 10)) ? " · compra" : ""}</span>
            <b style={{ fontFamily: FONT_TITLE, color: C.chocolate }}>{f4(q.valorCuota)}</b>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11.5, lineHeight: 1.45, color: C.muted, margin: "6px 6px 0" }}>Cada vez que actualices el valor cuota, se suma un punto al gráfico.</div>

      <div style={etiq}>Avisos</div>
      <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "14px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.chocolate }}>Avisarme si cae más de {avisoOn ? inv.avisoCaidaPct : 10}%
            <div style={{ fontSize: 11.5, color: C.muted, fontWeight: 600, marginTop: 2 }}>Desde el precio al que compraste{avisoOn ? " (" + sim + f4(rc.umbral) + ")" : ""}.</div>
          </div>
          <button onClick={() => onCambia({ ...inv, avisoCaidaPct: avisoOn ? null : 10 })} aria-label="Aviso de caída" style={{ width: 46, height: 28, borderRadius: 14, border: "none", background: avisoOn ? C.chocolate : "rgba(43,10,15,0.25)", position: "relative", cursor: "pointer", flex: "none" }}>
            <span style={{ position: "absolute", top: 3, left: avisoOn ? 21 : 3, width: 22, height: 22, borderRadius: "50%", background: avisoOn ? C.lime : "#fff" }} />
          </button>
        </div>
        {avisoOn && (
          <div style={{ marginTop: 12 }}>
            <Chips opciones={[5, 10, 15, 20].map(n => ({ id: n, label: n + "%" }))} valor={Number(inv.avisoCaidaPct)} onChange={(n) => onCambia({ ...inv, avisoCaidaPct: n })} />
            <div style={{ fontSize: 11.5, color: C.muted, fontWeight: 600, marginTop: 8, lineHeight: 1.4 }}>El aviso sale en las notificaciones del Inicio (la campana), la próxima vez que actualices el valor cuota.</div>
          </div>
        )}
        {rc.disparado && <div style={{ fontSize: 12.5, fontWeight: 800, color: ROJO, marginTop: 10 }}>⚠️ El valor cuota ya cayó más de {inv.avisoCaidaPct}% desde tu compra.</div>}
      </div>

      <div style={{ marginTop: 16 }}><BotonLima onClick={() => setHoja("valor")}>Actualizar valor cuota</BotonLima></div>
      <div style={{ marginTop: 10 }}><BotonCrema onClick={() => setHoja("aporte")}>+ Registrar un aporte</BotonCrema></div>
      <BotonTexto onClick={onEditar}>Editar o eliminar</BotonTexto>

      {explica && <ExplicaCaida inv={inv} rc={rc} onClose={() => setExplica(false)} />}
      {hoja === "valor" && (
        <Hoja titulo="Actualizar valor cuota" sub="Copia el valor cuota que ves en la app del banco. Qori calcula el total con tus cuotas." onClose={cierra}>
          <Campo etiqueta="Valor cuota"><input type="number" inputMode="decimal" step="0.0001" value={vc} onChange={e => setVc(e.target.value)} placeholder={f4(rc.valorCuota)} style={inputPlata} /></Campo>
          <Campo etiqueta="Fecha"><input type="date" value={fecha} max={hoyDia()} onChange={e => setFecha(e.target.value || hoyDia())} style={inputPlata} /></Campo>
          {vcN > 0 && (
            <div style={{ background: C.chocolate, color: "#FBF3E8", borderRadius: 16, padding: "12px 16px", marginBottom: 12, fontSize: 12.5, lineHeight: 1.5 }}>
              Tus {rc.cuotas} cuotas × {f4(vcN)} = <b style={{ fontFamily: FONT_TITLE, color: C.lime, fontSize: 18 }}>{fmtWith(Math.round(rc.cuotas * vcN * 100) / 100, m)}</b><br />
              {vcN < rc.precioPromedio ? "▼ " : "▲ "}{Math.round((vcN / rc.precioPromedio - 1) * 10000) / 100}% vs tu compra
            </div>
          )}
          <BotonLima disabled={!(vcN > 0)} onClick={guardaValor}>Guardar</BotonLima>
        </Hoja>
      )}
      {hoja === "aporte" && (
        <Hoja titulo="Nuevo aporte" sub="Copia de tu banco lo que compraste. El valor sube lo mismo ese día, para que no se vea como ganancia." onClose={cierra}>
          <Campo etiqueta="Monto aportado"><input type="number" inputMode="decimal" step="0.01" value={monto} onChange={e => setMonto(e.target.value)} placeholder="0.00" style={inputPlata} /></Campo>
          <Campo etiqueta="Cuotas compradas"><input type="number" inputMode="decimal" step="0.0001" value={cuotas} onChange={e => setCuotas(e.target.value)} placeholder="0.0000" style={inputPlata} /></Campo>
          <Campo etiqueta="Precio de la cuota"><input type="number" inputMode="decimal" step="0.0001" value={precio} onChange={e => setPrecio(e.target.value)} placeholder="0.0000" style={inputPlata} /></Campo>
          <Campo etiqueta="Fecha"><input type="date" value={fecha} max={hoyDia()} onChange={e => setFecha(e.target.value || hoyDia())} style={inputPlata} /></Campo>
          <BotonLima disabled={!okAporte} onClick={guardaAporte}>Guardar</BotonLima>
        </Hoja>
      )}
    </PantallaCompleta>
  );
}

// F123: avisos del fondo en un carrusel (no empujan la pantalla hacia abajo).
// El de "¿Es normal esta caída?" es solo un adelanto: al tocarlo se abre la explicación.
function CarruselFondo({ inv, rc, onAbrir }) {
  const [activa, setActiva] = useState(0);
  const fd = inv.fondo || {};
  const hayRents = (fd.rentabilidades || []).length > 0;
  const resc = rescateSinComision(inv);
  const tarjetas = [];
  if (hayRents || fd.riesgo || fd.horizonteAnios) {
    tarjetas.push({
      id: "caida", bg: C.lime, fg: C.chocolate, onClick: onAbrir,
      titulo: rc.pct < 0 ? "¿Es normal esta caída?" : "Cómo le ha ido al fondo",
      texto: [fd.riesgo ? "Riesgo " + String(fd.riesgo).toLowerCase() : null, fd.horizonteAnios ? "se sugiere mantenerlo " + fd.horizonteAnios + (fd.horizonteAnios === 1 ? " año" : " años") : null].filter(Boolean).join(" · ") || "Mira su historia año a año",
      pie: "Toca para ver la explicación ›",
    });
  }
  if (resc) {
    tarjetas.push({
      id: "rescate", bg: "#FBF3E8", fg: C.chocolate,
      titulo: resc.libre ? "Ya puedes rescatar sin comisión" : "Rescate sin comisión desde el " + fechaLarga(resc.desde),
      texto: resc.libre ? "Pasaron los " + fd.permanenciaDias + " días de tu última compra." : "Antes del plazo" + (resc.comision ? ", el rescate cuesta " + resc.comision : " hay comisión de rescate") + ".",
      pie: resc.libre ? "" : "Faltan " + resc.faltan + (resc.faltan === 1 ? " día" : " días"),
    });
  }
  if (!tarjetas.length) return null;
  return (
    <div style={{ marginBottom: 12 }}>
      <div onScroll={(e) => { const el = e.currentTarget; const i = Math.round(el.scrollLeft / (el.clientWidth * 0.82 + 10)); if (i !== activa) setActiva(Math.min(i, tarjetas.length - 1)); }}
        style={{ display: "flex", gap: 10, overflowX: "auto", margin: "0 -16px", padding: "0 16px", scrollPaddingLeft: 16, scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch" }}>
        {tarjetas.map(t => (
          <div key={t.id} onClick={t.onClick} style={{ flex: tarjetas.length === 1 ? "0 0 100%" : "0 0 82%", scrollSnapAlign: "start", boxSizing: "border-box", borderRadius: 18, padding: "13px 16px", background: t.bg, color: t.fg, cursor: t.onClick ? "pointer" : "default", minHeight: 96, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontFamily: FONT_TITLE, fontSize: 15, fontWeight: 800, lineHeight: 1.25 }}>{t.titulo}</div>
              <div style={{ fontSize: 12.5, lineHeight: 1.4, marginTop: 4, opacity: 0.85 }}>{t.texto}</div>
            </div>
            {t.pie ? <div style={{ fontSize: 12, fontWeight: 800, marginTop: 6 }}>{t.pie}</div> : null}
          </div>
        ))}
      </div>
      {tarjetas.length > 1 && (
        <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 8 }}>
          {tarjetas.map((t, i) => <i key={t.id} style={{ display: "block", height: 7, width: i === activa ? 20 : 7, borderRadius: 4, background: i === activa ? C.chocolate : "rgba(43,10,15,0.25)", transition: "all .2s" }} />)}
        </div>
      )}
    </div>
  );
}

// La explicación completa, en otra pantalla.
function ExplicaCaida({ inv, rc, onClose }) {
  const fd = inv.fondo || {};
  const rents = fd.rentabilidades || [];
  const maxAbs = Math.max(1, ...rents.map(r => Math.abs(r.pct)));
  const neg = rc.pct < 0;
  const años = fd.horizonteAnios;
  return (
    <PantallaCompleta titulo={neg ? "¿Es normal esta caída?" : "Cómo le ha ido al fondo"} onClose={onClose}>
      <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "16px", marginBottom: 12, fontSize: 14, lineHeight: 1.5, color: C.chocolate }}>
        {inv.name} es {inv.tipo === "fondo" ? "un fondo mutuo" : "una inversión (" + labelInversion(inv.tipo).toLowerCase() + ")"}{fd.riesgo ? " de riesgo " + String(fd.riesgo).toLowerCase() : ""}.
        {años ? ` Se sugiere mantenerlo ${años} ${años === 1 ? "año" : "años"} para buscar mejores resultados.` : ""}
        {neg ? " Una baja de unas semanas es parte de cómo se mueve." : ""}
      </div>

      <div style={{ background: C.chocolate, borderRadius: 18, padding: "14px 18px", color: "#FBF3E8", marginBottom: 12 }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", opacity: 0.75 }}>Tu inversión</div>
        <div style={{ fontFamily: FONT_TITLE, fontSize: 26, fontWeight: 800, color: neg ? "#FF9A7A" : C.lime, marginTop: 2 }}>{neg ? "▼ " : "▲ "}{rc.pct > 0 ? "+" : ""}{rc.pct}%</div>
        <div style={{ fontSize: 12.5, opacity: 0.85 }}>en {rc.dias} {rc.dias === 1 ? "día" : "días"}{años ? ", de " + años + (años === 1 ? " año" : " años") + " sugeridos" : ""}</div>
      </div>

      {rents.length > 0 && (
        <>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: C.muted, margin: "16px 4px 10px" }}>Así le ha ido año a año</div>
          <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: "10px 16px" }}>
            {rents.map(r => (
              <div key={r.periodo} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0" }}>
                <div style={{ width: 64, fontSize: 12.5, fontWeight: 800, color: C.chocolate, flex: "none" }}>{r.periodo}</div>
                <div style={{ flex: 1, height: 10, borderRadius: 5, background: "rgba(43,10,15,0.1)", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: Math.max(3, Math.abs(r.pct) / maxAbs * 100) + "%", borderRadius: 5, background: r.pct < 0 ? ROJO : C.chocolate }} />
                </div>
                <div style={{ width: 74, textAlign: "right", fontFamily: FONT_TITLE, fontSize: 12.5, fontWeight: 800, color: r.pct < 0 ? ROJO : C.chocolate, flex: "none" }}>{r.pct > 0 ? "+" : ""}{r.pct}%</div>
              </div>
            ))}
          </div>
        </>
      )}
      <div style={{ fontSize: 11.5, lineHeight: 1.45, color: C.muted, margin: "12px 6px 0" }}>Lo que rindió en el pasado no asegura lo que rendirá. Los datos los copiaste de la hoja resumen del fondo.</div>
    </PantallaCompleta>
  );
}
