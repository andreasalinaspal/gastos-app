import { useState } from "react";
import { C, FONT_TITLE, cardStyleBlanca as cardStyle, inputStyle } from "../../theme";
import { fmtWith } from "../../lib/format";
import { sugerirCategoria } from "../../lib/comercios";

// "S/20 + US$5": cada moneda con su signo, nunca sumadas entre sí.
export function totalPorMoneda(items) {
  const t = { PEN: 0, USD: 0 };
  (items || []).forEach(i => { t[i.currency === "USD" ? "USD" : "PEN"] += i.amount; });
  return [t.PEN > 0 ? fmtWith(t.PEN, "PEN") : null, t.USD > 0 ? fmtWith(t.USD, "USD") : null].filter(Boolean).join(" + ") || fmtWith(0, "PEN");
}
import { toDateInput } from "../../lib/dates";
import { useStore } from "../../state/store";
import { CategoryPicker } from "./CategoryPicker";
import { PaymentMethodPicker, getDefaultPaymentMethodId } from "./PaymentMethodPicker";
import { matchPaymentMethod } from "../../lib/ingest";
import { buscaParecido } from "../../lib/parecidos";

// Banner compacto en Inicio. Solo existe cuando hay pendientes: si la bandeja
// está vacía no ocupa ni un pixel ni cambia nada de lo que ya ve la usuaria.
export function InboxBanner({ items, total, onOpen, fmt }) {
  if (!items || items.length === 0) return null;
  const n = items.length;
  return (
    <div style={{ padding: "18px 20px 0" }}>
      <div onClick={onOpen} style={{ background: "rgba(255,255,255,0.94)", borderRadius: 16, padding: "11px 14px", cursor: "pointer", display: "flex", alignItems: "center", gap: 11, boxShadow: "0 3px 14px rgba(0,0,0,0.14)" }}>
        <div style={{ width: 36, height: 36, borderRadius: 11, background: C.purpleSoft, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, flexShrink: 0 }}>📥</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.black, lineHeight: 1.3 }}>
            {n} {n === 1 ? "gasto por confirmar" : "gastos por confirmar"}
          </div>
          <div style={{ fontSize: 12, color: C.muted, fontWeight: 600, marginTop: 1 }}>
            <span style={{ fontFamily: FONT_TITLE, fontWeight: 900, color: C.orange }}>{totalPorMoneda(items)}</span> de tus compras con la tarjeta
          </div>
        </div>
        <div style={{ fontSize: 20, color: C.muted, flexShrink: 0 }}>›</div>
      </div>
    </div>
  );
}

// Aviso de posible repetido. No bloquea ni borra: ella decide con Descartar o Registrar.
function AvisoParecido({ item, data }) {
  const x = buscaParecido(item, data);
  if (!x) return null;
  const cuando = new Date(x.date).toLocaleDateString("es-PE", { day: "numeric", month: "short" });
  const que = item.esPago ? "un pago de tarjeta" : x.description || "un gasto";
  return (
    <div role="alert" style={{ background: "#FFF1E6", borderLeft: "3px solid " + C.orange, borderRadius: 10, padding: "10px 12px", marginBottom: 14, fontSize: 13, lineHeight: 1.45, color: C.chocolate }}>
      <b>¿Repetido?</b> Ya registraste {que} de {fmtWith(x.amount, x.currency === "USD" ? "USD" : "PEN")} el {cuando}. Si es el mismo, toca Descartar.
    </div>
  );
}

// Formulario de UN pendiente. Va con key={item.id} desde la hoja para que el
// estado se reinicie limpio al pasar al siguiente.
function InboxItemForm({ item, data, onRegister, onDiscard }) {
  const [amt, setAmt] = useState(String(item.amount));
  const [desc, setDesc] = useState(item.merchant);
  const [dateStr, setDateStr] = useState(toDateInput(new Date(item.occurredAt)));
  // F96: si ya pagó en este comercio, la categoría que más usó llega puesta.
  const sugerida = sugerirCategoria(data.expenses, item.merchant, data.categories?.gastos);
  const [cat, setCat] = useState(sugerida ? sugerida.category : null);
  const [sub, setSub] = useState(sugerida ? sugerida.subcategory : null);
  // Apple Pay dice con qué tarjeta se pagó → preseleccionamos ese medio para
  // que el gasto actualice el disponible y el próximo pago de ESA tarjeta.
  // Si no hay match, el default de siempre.
  const matched = matchPaymentMethod(item.cardHint, data.paymentMethods);
  const [pm, setPm] = useState(matched || getDefaultPaymentMethodId(data));
  // F27: la moneda viene del aviso del banco, pero se puede corregir acá. Un
  // consumo en dólares registrado como soles sería un error enorme y mudo.
  const [cur, setCur] = useState(item.currency === "USD" ? "USD" : "PEN");
  const puedeRegistrar = Number(amt) > 0;
  const matchedName = matched ? (data.paymentMethods || []).find(m => m.id === matched)?.name : null;

  return (
    <div style={{ ...cardStyle, padding: "16px 16px 18px" }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>Comercio</div>
      <input type="text" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Comercio" style={{ ...inputStyle, color: C.black, marginBottom: 12 }} />

      <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>Monto</div>
      <input type="number" value={amt} onChange={e => setAmt(e.target.value)} inputMode="decimal" placeholder="Monto" style={{ ...inputStyle, color: C.black, marginBottom: 8 }} />
      <div style={{ display: "flex", background: "#F0EDE4", borderRadius: 12, padding: 4, marginBottom: 12 }}>
        {[["PEN", "S/ Soles"], ["USD", "US$ Dólares"]].map(([v, l]) => (
          <button key={v} onClick={() => setCur(v)}
            style={{ flex: 1, padding: "8px 0", borderRadius: 9, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: cur === v ? 800 : 600, color: cur === v ? C.black : C.muted, background: cur === v ? "#fff" : "transparent", boxShadow: cur === v ? "0 1px 4px rgba(0,0,0,0.08)" : "none" }}>
            {l}
          </button>
        ))}
      </div>

      <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>Fecha</div>
      <div style={{ overflow: "hidden", borderRadius: 10, marginBottom: 12 }}><input type="date" value={dateStr} onChange={e => setDateStr(e.target.value)} style={{ ...inputStyle, color: C.black, display: "block", width: "100%", minWidth: 0, maxWidth: "100%", WebkitAppearance: "none", appearance: "none", textAlign: "left" }} /></div>

      <div style={{ marginBottom: 12 }}>
        <CategoryPicker value={cat} onChange={setCat} subValue={sub} onSubChange={setSub} />
        {sugerida && cat && sugerida.category.id === cat.id && (
          <div style={{ fontSize: 11, color: C.green, fontWeight: 600, marginTop: 6 }}>
            Sugerida: {sugerida.total === 1 ? "la última vez que pagaste aquí" : sugerida.n === sugerida.total ? "las " + sugerida.total + " veces que pagaste aquí" : sugerida.n + " de las " + sugerida.total + " veces que pagaste aquí"} la pusiste en {sugerida.category.emoji} {sugerida.category.name}
          </div>
        )}
      </div>

      <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>Medio de pago</div>
      <PaymentMethodPicker value={pm} onChange={setPm} />
      {matchedName && (
        <div style={{ fontSize: 11, color: C.green, fontWeight: 600, marginTop: 6 }}>
          Reconocimos “{item.cardHint}” como {matchedName}
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
        <button onClick={() => onDiscard(item)} style={{ flex: 1, padding: 15, borderRadius: 14, background: "#E0DCD4", color: "#666", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Descartar</button>
        <button
          onClick={() => puedeRegistrar && onRegister(item, { amt, desc, dateStr, cat, sub, pm, cur })}
          disabled={!puedeRegistrar}
          style={{ flex: 1, padding: 15, borderRadius: 14, background: puedeRegistrar ? C.lime : "#C8C4BC", color: C.chocolate, border: "none", fontSize: 15, fontWeight: 700, cursor: puedeRegistrar ? "pointer" : "default", fontFamily: "inherit" }}
        >Registrar</button>
      </div>
    </div>
  );
}

// F91: formulario de un PAGO de tarjeta que avisó el banco. Pide a qué tarjeta
// fue (preseleccionada por los últimos 4 o el nombre del banco), el monto, la
// moneda y la fecha. Al registrar baja el saldo de esa tarjeta.
function InboxPagoForm({ item, data, onRegisterPayment, onDiscard }) {
  const tarjetas = (data.paymentMethods || []).filter(m => m && m.type === "credito" && !m.archived);
  const matched = matchPaymentMethod(item.cardHint, tarjetas);
  const [cardId, setCardId] = useState(matched || (tarjetas[0] && tarjetas[0].id) || null);
  const [amt, setAmt] = useState(String(item.amount));
  const [cur, setCur] = useState(item.currency === "USD" ? "USD" : "PEN");
  const [dateStr, setDateStr] = useState(toDateInput(new Date(item.occurredAt)));
  const puede = Number(amt) > 0 && !!cardId;
  const etiqueta = { fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 };
  return (
    <div style={{ ...cardStyle, padding: "16px 16px 18px" }}>
      <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.45, marginBottom: 14 }}>
        Tu banco avisó que pagaste una tarjeta ({item.merchant.replace(/^pago de tarjeta\s*/i, "") || "sin últimos 4"}). Se registra como pago: baja lo que debes en esa tarjeta.
      </div>
      <div style={etiqueta}>¿A qué tarjeta?</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
        {tarjetas.map(m => (
          <button key={m.id} onClick={() => setCardId(m.id)}
            style={{ padding: "8px 14px", borderRadius: 20, border: "2px solid " + (cardId === m.id ? C.chocolate : "#D4D0C8"), background: cardId === m.id ? C.lime : "#fff", color: C.chocolate, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>{m.name}</button>
        ))}
      </div>
      {matched
        ? <div style={{ fontSize: 11, color: C.green, fontWeight: 600, marginBottom: 12 }}>Reconocimos “{item.cardHint}” como {(tarjetas.find(m => m.id === matched) || {}).name}</div>
        : <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, marginBottom: 12 }}>No pude saber cuál es: elígela tú.</div>}
      <div style={etiqueta}>Monto</div>
      <input type="number" value={amt} onChange={e => setAmt(e.target.value)} inputMode="decimal" style={{ ...inputStyle, color: C.black, marginBottom: 8 }} />
      <div style={{ display: "flex", background: "#F0EDE4", borderRadius: 12, padding: 4, marginBottom: 12 }}>
        {[["PEN", "S/ Soles"], ["USD", "US$ Dólares"]].map(([v, l]) => (
          <button key={v} onClick={() => setCur(v)}
            style={{ flex: 1, padding: "8px 0", borderRadius: 9, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: cur === v ? 800 : 600, color: cur === v ? C.black : C.muted, background: cur === v ? "#fff" : "transparent" }}>{l}</button>
        ))}
      </div>
      <div style={etiqueta}>Fecha</div>
      <div style={{ overflow: "hidden", borderRadius: 10, marginBottom: 6 }}><input type="date" value={dateStr} onChange={e => setDateStr(e.target.value)} style={{ ...inputStyle, color: C.black, display: "block", width: "100%", minWidth: 0, maxWidth: "100%", WebkitAppearance: "none", appearance: "none", textAlign: "left" }} /></div>
      <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
        <button onClick={() => onDiscard(item)} style={{ flex: 1, padding: 15, borderRadius: 14, background: "#E0DCD4", color: "#666", border: "none", fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Descartar</button>
        <button onClick={() => puede && onRegisterPayment(item, { cardId, amt, cur, dateStr })} disabled={!puede}
          style={{ flex: 1, padding: 15, borderRadius: 14, background: puede ? C.lime : "#C8C4BC", color: C.chocolate, border: "none", fontSize: 15, fontWeight: 700, cursor: puede ? "pointer" : "default", fontFamily: "inherit" }}>Registrar pago</button>
      </div>
    </div>
  );
}

/**
 * Hoja de confirmación de la bandeja. Va de uno en uno: siempre muestra el
 * primero de `items`; el padre lo saca de la lista al registrar o descartar, y
 * cierra la hoja cuando ya no queda ninguno. Mismo flujo que confirmar un
 * escaneo, pero con categoría por compra (cada tienda es una categoría distinta).
 */
export function InboxSheet({ items, onRegister, onRegisterPayment, onDiscard, onDiscardAll, onClose }) {
  const data = useStore(s => s.data);
  const item = items?.[0];
  if (!item) return null;
  const fmt = (n) => fmtWith(n, data.currency);
  const total = items.reduce((s, i) => s + i.amount, 0);

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 400, display: "flex", flexDirection: "column", background: C.lavender, overflow: "auto" }}>
      <div style={{ padding: "calc(max(env(safe-area-inset-top, 0px), 36px) + 16px) 24px 12px", display: "flex", alignItems: "flex-start", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontSize: 26, fontWeight: 900, color: C.black, fontStyle: "italic", margin: 0, fontFamily: FONT_TITLE }}>Gastos por confirmar</h2>
          <p style={{ fontSize: 13, color: C.muted, marginTop: 6, marginBottom: 0 }}>
            {/* La bandeja trae 50 como mucho: con el tope lleno hay más esperando
                y decir "quedan 50" sería mentira. */}
            {items.length === 1 ? "Queda 1 compra" : `Quedan ${items.length}${items.length >= 50 ? " o más" : ""} compras`} · {totalPorMoneda(items)}. Elige la categoría y registra.
          </p>
        </div>
        <button onClick={onClose} style={{ background: "#E0DCD4", border: "none", borderRadius: "50%", width: 32, height: 32, fontSize: 17, fontWeight: 700, color: "#666", cursor: "pointer", fontFamily: "inherit", flexShrink: 0, lineHeight: 1 }}>×</button>
      </div>
      <div style={{ flex: 1, padding: "8px 20px 40px" }}>
        <div style={{ display: "inline-block", background: C.chocolate, borderRadius: 16, padding: "6px 18px 8px", marginBottom: 14, fontSize: 34, fontWeight: 900, color: "#FFA46B", fontFamily: FONT_TITLE, letterSpacing: -1 }}>{fmtWith(item.amount, item.currency === "USD" ? "USD" : "PEN")}{item.esPago ? <span style={{ fontSize: 12, fontWeight: 700, color: "#FBF3E8", letterSpacing: 0, marginLeft: 10, fontFamily: "inherit" }}>💳 pago</span> : null}</div>
        <AvisoParecido item={item} data={data} />
        {item.esPago && onRegisterPayment
          ? <InboxPagoForm key={item.id} item={item} data={data} onRegisterPayment={onRegisterPayment} onDiscard={onDiscard} />
          : <InboxItemForm key={item.id} item={item} data={data} onRegister={onRegister} onDiscard={onDiscard} />}
        {/* F38: con una tanda grande (sumar un banco al filtro arrastra meses de
            correo viejo), ir de a una no es viable. Va abajo y discreto: lo
            normal es confirmarlas, no barrerlas. */}
        {onDiscardAll && items.length > 1 && (
          <button onClick={onDiscardAll}
            style={{ width: "100%", marginTop: 14, padding: 13, borderRadius: 14, background: "transparent", color: C.muted, border: "1px solid #D8D4CC", fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
            Descartar todas las pendientes
          </button>
        )}
      </div>
    </div>
  );
}
