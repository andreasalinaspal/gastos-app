import { useState, useRef, useEffect } from "react";
import { C } from "../../theme";
import { MONTHS_SHORT } from "../../lib/dates";

// F110: el gráfico del Inicio para "Este mes": una línea con el gasto día a día.
// Toca o desliza el dedo y un marcador va a ese día, con una burbuja que dice
// cuánto gastaste ese día y cuánto llevas acumulado. "Acumulado | Por día" cambia
// entre la línea y las barras. Diseño aprobado en grafico-inicio-preview.html.
const W = 300, H = 96, P = 8;

export default function GraficoMes({ items, hoy, fmt }) {
  const [modo, setModo] = useState("acum");
  const [sel, setSel] = useState(null);
  const ref = useRef(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const diasDelMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const n = hoy.getDate(); // días transcurridos: la línea llega hasta hoy
  const dia = Array.from({ length: n }, () => 0);
  const catsDia = Array.from({ length: n }, () => ({})); // por día: categoría → { emoji, monto }
  (items || []).forEach(e => {
    const d = new Date(e.date);
    if (isNaN(d.getTime()) || d.getMonth() !== hoy.getMonth() || d.getFullYear() !== hoy.getFullYear()) return;
    const i = d.getDate() - 1;
    if (i < 0 || i >= n) return;
    const monto = Number(e.amount) || 0;
    dia[i] += monto;
    const nombre = (e.category && e.category.name) || "Otros";
    const c = catsDia[i][nombre] || (catsDia[i][nombre] = { emoji: (e.category && e.category.emoji) || "📦", monto: 0 });
    c.monto += monto;
  });
  // Las 3 categorías en que más gastaste ese día.
  const top3Dia = (i) => Object.entries(catsDia[i] || {}).sort((a, b) => b[1].monto - a[1].monto).slice(0, 3);
  const acum = []; let t = 0;
  dia.forEach(x => { t += x; acum.push(Math.round(t * 100) / 100); });
  const vals = modo === "acum" ? acum : dia;
  const max = Math.max(1, ...vals);
  const X = (i) => P + (diasDelMes > 1 ? i / (diasDelMes - 1) : 0) * (W - 2 * P);
  const Y = (v) => H - P - (v / max) * (H - 2 * P - 6);
  // La burbuja y el marcador solo salen mientras ella toca o desliza (y un momento
  // después), no por defecto.
  const activo = sel !== null;
  const s = activo ? Math.min(sel, n - 1) : n - 1;

  const desde = (e) => {
    clearTimeout(timer.current);
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W;
    const i = Math.round(((x - P) / (W - 2 * P)) * (diasDelMes - 1));
    setSel(Math.max(0, Math.min(n - 1, i)));
  };

  const ANCHO = 156;
  const ancho = ref.current ? ref.current.clientWidth : 300;
  const px = X(s) / W * ancho;
  const izquierda = s < n / 2 ? Math.min(px + 12, ancho - ANCHO) : Math.max(px - ANCHO - 12, 0);
  const marcadorY = Y(vals[s]);
  const puntos = vals.map((v, i) => X(i) + " " + Y(v));

  return (
    <div style={{ margin: "6px 20px 0" }}>
      <div ref={ref} style={{ position: "relative", height: H, touchAction: "pan-y", cursor: "crosshair" }}
        onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} desde(e); }}
        onPointerMove={(e) => { if (e.buttons || e.pointerType === "mouse") desde(e); }}
        onPointerUp={() => { clearTimeout(timer.current); timer.current = setTimeout(() => setSel(null), 2500); }}
        onPointerLeave={() => { clearTimeout(timer.current); timer.current = setTimeout(() => setSel(null), 600); }}>
        {activo && <div style={{ position: "absolute", top: 0, left: izquierda, width: ANCHO, zIndex: 5, background: C.chocolate, color: "#FBF3E8", borderRadius: 12, padding: "7px 10px", fontSize: 11.5, lineHeight: 1.45, boxShadow: "0 6px 18px rgba(43,10,15,0.3)", pointerEvents: "none" }}>
          <b style={{ display: "block", fontSize: 12, color: C.lime }}>{s + 1} {MONTHS_SHORT[hoy.getMonth()].toLowerCase()}</b>
          {dia[s] > 0 ? "Gastaste " + fmt(dia[s]) : "No gastaste"}
          {top3Dia(s).map(([nombre, c]) => (
            <div key={nombre} style={{ display: "flex", justifyContent: "space-between", gap: 8, opacity: 0.9, fontSize: 11 }}>
              <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.emoji} {nombre}</span><span style={{ whiteSpace: "nowrap" }}>{fmt(c.monto)}</span>
            </div>
          ))}
          <div style={{ marginTop: 3, paddingTop: 3, borderTop: "1px solid rgba(251,243,232,0.25)" }}>Llevas {fmt(acum[s])}</div>
        </div>}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height: "100%", display: "block" }}>
          {modo === "acum" ? (
            <>
              <path d={"M" + puntos.join(" L") + ` L${X(n - 1)} ${H} L${X(0)} ${H}Z`} fill={C.lime} opacity="0.55" />
              <path d={"M" + puntos.join(" L")} fill="none" stroke={C.chocolate} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </>
          ) : (
            vals.map((v, i) => {
              const bw = (W - 2 * P) / diasDelMes * 0.62;
              const hh = Math.max(v > 0 ? 3 : 0, H - P - Y(v));
              return <rect key={i} x={X(i) - bw / 2} y={H - P - hh} width={bw} height={hh} rx="2" fill={C.chocolate} opacity={!activo || i === s ? 1 : 0.55} />;
            })
          )}
          {activo && <line x1={X(s)} x2={X(s)} y1="4" y2={H - P} stroke={C.chocolate} strokeWidth="1.5" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" opacity="0.6" />}
          {activo && modo === "acum" && <circle cx={X(s)} cy={marcadorY} r="5" fill={C.chocolate} stroke={C.lime} strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        </svg>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, fontWeight: 800, color: C.muted, marginTop: 2, padding: "0 4px" }}>
        <span>1</span><span>{Math.round(diasDelMes / 4)}</span><span>{Math.round(diasDelMes / 2)}</span><span>{Math.round(diasDelMes * 3 / 4)}</span><span>{diasDelMes}</span>
      </div>
      <div style={{ display: "flex", gap: 6, justifyContent: "center", marginTop: 10 }}>
        {[["acum", "Acumulado"], ["dia", "Por día"]].map(([v, l]) => (
          <button key={v} onClick={() => setModo(v)} style={{ border: "none", borderRadius: 14, padding: "6px 13px", fontFamily: "inherit", fontSize: 12, fontWeight: 800, cursor: "pointer", background: modo === v ? C.chocolate : "rgba(255,255,255,0.45)", color: modo === v ? C.lime : C.chocolate }}>{l}</button>
        ))}
      </div>
    </div>
  );
}
