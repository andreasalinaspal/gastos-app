import { create } from "zustand";
import { DEFAULT_CATS_GASTOS, DEFAULT_CATS_INGRESOS, initData } from "../constants";
import { genId } from "../lib/format";
import { migrateData } from "../lib/migrate";
import { loadLocalSession } from "../lib/localSession";
import { hasSignificantData } from "../lib/sync";
import { anotaBorrados, anotaCambios } from "../lib/reconcile";

// Replica la inicialización original del useState de `data` en GastosApp:
// lee localStorage 'gastos-data', repara categories faltantes, fallback initData().
const loadInitialData = () => {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('gastos-data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!parsed.categories) {
          parsed.categories = {
            gastos: DEFAULT_CATS_GASTOS.map(c => ({ id: genId(), ...c })),
            ingresos: DEFAULT_CATS_INGRESOS.map(c => ({ id: genId(), ...c })),
          };
        }
        return migrateData(parsed);
      }
    } catch (e) {}
  }
  return migrateData(initData());
};

// Arranque local-first: entrar NO depende de que Supabase responda.
// Si hay sesión local guardada y datos en este dispositivo, entramos directo a
// la app; la nube se reconcilia después, en segundo plano.
const loadInitialAuthPhase = () => {
  if (typeof window === 'undefined') return "loading";
  try {
    if (localStorage.getItem('qori-demo')) return "app"; // sesión demo activa sobrevive recargas
    if (loadLocalSession() && hasSignificantData(loadInitialData())) return "app";
    return localStorage.getItem('qori-onboarding') ? "auth" : "onboarding";
  } catch (e) {
    return "onboarding";
  }
};

// Todos los setters aceptan valor o función (estilo setState) para migración mecánica.
const settable = (key, set) => (updaterOrValue) =>
  set((state) => ({
    [key]: typeof updaterOrValue === 'function' ? updaterOrValue(state[key]) : updaterOrValue,
  }));

// setData estampa `updatedAt` por defecto: casi todos los call sites son
// mutaciones del usuario y esa marca es la que permite reconciliar con la nube
// sin perder cambios. Con { stamp: false } NO estampa — sólo para data que
// viene de la nube (loadUserData), que ya trae su propia marca.
const setDataWith = (set) => (updaterOrValue, opts) =>
  set((state) => {
    const next = typeof updaterOrValue === 'function' ? updaterOrValue(state.data) : updaterOrValue;
    if (opts && opts.stamp === false) return { data: next };
    if (!next || typeof next !== 'object') return { data: next };
    // F125: lo que ella borra se anota en `borrados`, para que al juntar los datos
    // del celular y la compu un gasto borrado no resucite desde el otro lado.
    const ahora = new Date().toISOString();
    const borrados = anotaBorrados(state.data, next, ahora);
    const modificados = anotaCambios(state.data, next, ahora);
    return { data: { ...next, ...(borrados ? { borrados } : {}), ...(modificados ? { modificados } : {}), updatedAt: ahora } };
  });

const loadOcultar = () => { try { return typeof window !== 'undefined' && localStorage.getItem('qori-ocultar') === '1'; } catch (e) { return false; } };

export const useStore = create((set) => ({
  // Privacidad: ocultar montos grandes (se recuerda entre sesiones)
  ocultarSaldos: loadOcultar(),
  toggleOcultarSaldos: () => set((state) => {
    const next = !state.ocultarSaldos;
    try { localStorage.setItem('qori-ocultar', next ? '1' : '0'); } catch (e) {}
    return { ocultarSaldos: next };
  }),
  // Datos (blob completo de la app)
  data: loadInitialData(),
  setData: setDataWith(set),
  // Auth
  authUser: null,
  setAuthUser: settable('authUser', set),
  authPhase: loadInitialAuthPhase(), // loading | onboarding | auth | pin-setup | app
  setAuthPhase: settable('authPhase', set),
  // Nube
  cloudStatus: "syncing", // syncing | synced | offline
  setCloudStatus: settable('cloudStatus', set),
  // Navegación top-level
  tab: "home",
  setTab: settable('tab', set),
}));
