import { useState } from "react";
import { C, FONT_TITLE } from "../../theme";
import { useStore } from "../../state/store";
import { fmtWith, genId } from "../../lib/format";
import { totalInversiones, repartoInversiones, resumenInversion, TIPOS_INVERSION, emojiInversion, labelInversion, conValor, conAporte } from "../../lib/patrimonio";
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
                <div style={{ fontSize: 14.5, fontWeight: 800, color: C.chocolate }}>{inv.name}</div>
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
  const v = aNumero(valor), a = aNumero(aportado);
  const ok = name.trim().length > 0 && (inv || (v !== null && valor !== ""));
  const guarda = () => {
    if (inv) return onGuardar({ ...inv, name: name.trim(), plataforma: plataforma.trim(), tipo, moneda });
    const f = new Date(desde + "T12:00:00").toISOString();
    const base = { id: genId(), name: name.trim(), plataforma: plataforma.trim(), tipo, moneda, aportes: [], valores: [] };
    let nueva = conValor(base, v, hoyISO(), genId());
    if (a !== null && a > 0) {
      nueva = { ...nueva, aportes: [{ id: genId(), fecha: f, monto: a }] };
      if (desde !== hoyDia()) nueva = conValor(nueva, a, f, genId()); // el valor del primer día = lo que aportó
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
        </>
      )}
      <BotonLima disabled={!ok} onClick={guarda}>Guardar</BotonLima>
      {inv && <BotonTexto onClick={() => onBorrar(inv.id)}>Eliminar esta inversión</BotonTexto>}
    </Hoja>
  );
}
