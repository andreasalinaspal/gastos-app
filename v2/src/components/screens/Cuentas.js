import { useState } from "react";
import { C, FONT_TITLE } from "../../theme";
import { useStore } from "../../state/store";
import { fmtWith, genId, tamanoQueCabe } from "../../lib/format";
import { totalCuentas, TIPOS_CUENTA, emojiCuenta } from "../../lib/patrimonio";
import { PantallaCompleta, Hoja, Campo, Chips, BotonLima, BotonCrema, BotonTexto, inputPlata, fechaCorta, hoyISO, aNumero } from "../shared/PlataUI";

// F120: Mis cuentas. Saldos que ella copia de la app del banco; soles y dólares
// en listas y totales aparte.
export default function Cuentas({ onClose }) {
  const data = useStore(s => s.data);
  const setData = useStore(s => s.setData);
  const cuentas = data.cuentas || [];
  const tot = totalCuentas(cuentas);
  const [edit, setEdit] = useState(null); // cuenta o { nueva: true }

  const guardar = (c) => {
    setData(p => {
      const lista = p.cuentas || [];
      const existe = lista.some(x => x.id === c.id);
      return { ...p, cuentas: existe ? lista.map(x => x.id === c.id ? c : x) : [...lista, c] };
    });
    setEdit(null);
  };
  const borrar = (id) => { setData(p => ({ ...p, cuentas: (p.cuentas || []).filter(x => x.id !== id) })); setEdit(null); };

  const grupo = (moneda, titulo) => {
    const lista = cuentas.filter(c => (c.moneda === "USD" ? "USD" : "PEN") === moneda);
    if (!lista.length) return null;
    return (
      <div key={moneda}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: C.muted, margin: "18px 4px 10px" }}>{titulo}</div>
        {lista.map(c => (
          <div key={c.id} onClick={() => setEdit(c)} style={{ display: "flex", alignItems: "center", gap: 12, background: "rgba(255,255,255,0.32)", borderRadius: 16, padding: "13px 14px", marginBottom: 8, cursor: "pointer" }}>
            <div style={{ width: 42, height: 42, borderRadius: 13, background: "rgba(185,168,245,0.55)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, flex: "none" }}>{emojiCuenta(c.tipo)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14.5, fontWeight: 800, color: C.chocolate }}>{c.name}</div>
              <div style={{ fontSize: 11.5, color: C.muted, fontWeight: 700 }}>{[c.banco, c.actualizadoEn ? "actualizado " + fechaCorta(c.actualizadoEn) : ""].filter(Boolean).join(" · ")}</div>
            </div>
            <div style={{ fontFamily: FONT_TITLE, fontSize: 17, fontWeight: 800, color: C.chocolate, whiteSpace: "nowrap" }}>{fmtWith(c.saldo, moneda)}</div>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 800, color: C.muted, margin: "2px 4px 0" }}>
          <span>Total en {moneda === "USD" ? "dólares" : "soles"}</span><b style={{ fontFamily: FONT_TITLE, color: C.chocolate }}>{fmtWith(tot[moneda], moneda)}</b>
        </div>
      </div>
    );
  };

  return (
    <PantallaCompleta titulo="Mis cuentas" onClose={onClose}>
      {cuentas.length === 0 && (
        <div style={{ background: "rgba(255,255,255,0.32)", borderRadius: 18, padding: 22, textAlign: "center", color: C.muted, fontSize: 14, lineHeight: 1.45, marginTop: 8 }}>
          Agrega tus cuentas (ahorro, sueldo, CTS…) con el saldo que ves en la app del banco, y Qori suma cuánta plata tienes.
        </div>
      )}
      {grupo("PEN", "En soles")}
      {grupo("USD", "En dólares")}
      <div style={{ marginTop: 16 }}><BotonCrema onClick={() => setEdit({ nueva: true })}>+ Agregar cuenta</BotonCrema></div>
      <div style={{ fontSize: 11.5, lineHeight: 1.45, color: C.muted, margin: "12px 4px 0", textAlign: "center" }}>Qori no se conecta al banco: cuando cambie tu saldo, toca la cuenta y cópialo.</div>
      {edit && <HojaCuenta cuenta={edit.nueva ? null : edit} onClose={() => setEdit(null)} onGuardar={guardar} onBorrar={borrar} />}
    </PantallaCompleta>
  );
}

function HojaCuenta({ cuenta, onClose, onGuardar, onBorrar }) {
  const [name, setName] = useState(cuenta ? cuenta.name : "");
  const [banco, setBanco] = useState(cuenta ? cuenta.banco || "" : "");
  const [tipo, setTipo] = useState(cuenta ? cuenta.tipo || "ahorro" : "ahorro");
  const [moneda, setMoneda] = useState(cuenta ? cuenta.moneda || "PEN" : "PEN");
  const [saldo, setSaldo] = useState(cuenta ? String(cuenta.saldo) : "");
  const n = aNumero(saldo);
  const ok = name.trim().length > 0 && n !== null && saldo !== "";
  const cambioSaldo = !cuenta || Number(cuenta.saldo) !== n;
  return (
    <Hoja titulo={cuenta ? "Editar cuenta" : "Nueva cuenta"} sub="Copia el saldo que ves en la app del banco." onClose={onClose}>
      <Campo etiqueta="Nombre"><input value={name} onChange={e => setName(e.target.value)} placeholder="Ahorro Sueldo" style={inputPlata} /></Campo>
      <Campo etiqueta="Banco (opcional)"><input value={banco} onChange={e => setBanco(e.target.value)} placeholder="Interbank" style={inputPlata} /></Campo>
      <Campo etiqueta="Tipo"><Chips opciones={TIPOS_CUENTA} valor={tipo} onChange={setTipo} /></Campo>
      <Campo etiqueta="Moneda"><Chips opciones={[{ id: "PEN", label: "Soles" }, { id: "USD", label: "Dólares" }]} valor={moneda} onChange={setMoneda} /></Campo>
      <Campo etiqueta="Saldo"><input type="number" inputMode="decimal" step="0.01" value={saldo} onChange={e => setSaldo(e.target.value)} placeholder="0.00" style={inputPlata} /></Campo>
      <BotonLima disabled={!ok} onClick={() => onGuardar({ id: cuenta ? cuenta.id : genId(), name: name.trim(), banco: banco.trim(), tipo, moneda, saldo: n, actualizadoEn: cambioSaldo ? hoyISO() : cuenta.actualizadoEn })}>Guardar</BotonLima>
      {cuenta && <BotonTexto onClick={() => onBorrar(cuenta.id)}>Eliminar esta cuenta</BotonTexto>}
    </Hoja>
  );
}
