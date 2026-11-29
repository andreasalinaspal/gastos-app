import { useStore } from "../../state/store";

// Botón para ocultar los montos grandes (saldos, ingresos, disponibles).
// Ojo lineal: abierto = se ven, cerrado = ocultos. Mismo estado en toda la app.
export function OjoSaldos({ fondo = "rgba(255,255,255,0.15)" }) {
  const oculto = useStore(s => s.ocultarSaldos);
  const toggle = useStore(s => s.toggleOcultarSaldos);
  return (
    <button onClick={toggle} aria-label={oculto ? "Mostrar saldos" : "Ocultar saldos"} aria-pressed={oculto}
      style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: fondo, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      {oculto ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2B0A0F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10c2.2 3.4 5.2 5 9 5s6.8-1.6 9-5" /><path d="M6.2 14.2L4.4 16.6M12 15.8V18.6M17.8 14.2l1.8 2.4" /></svg>
      ) : (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2B0A0F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.8 12C3.4 8.2 7.2 5.6 12 5.6s8.6 2.6 10.2 6.4c-1.6 3.8-5.4 6.4-10.2 6.4S3.4 15.8 1.8 12z" /><circle cx="12" cy="12" r="3" /></svg>
      )}
    </button>
  );
}
