import { hasSignificantData } from "./sync";

// Cuenta el contenido "real" de un blob para desempatar cuando no hay fechas fiables.
export function countContent(data) {
  if (!data) return { expenses: 0, movimientos: 0 };
  return {
    expenses: data.expenses?.length || 0,
    movimientos: (data.cardPayments?.length || 0) + (data.incomeExtra?.length || 0),
  };
}

const ts = (d) => {
  const raw = d?.updatedAt;
  if (!raw) return null;
  const t = new Date(raw).getTime();
  return Number.isNaN(t) ? null : t;
};

// Decide entre el blob local y el de la nube SIN descartar nada:
// siempre devuelve el perdedor cuando ambos existen, para que el llamador
// pueda guardarlo en la llave de rescate antes de pisar datos.
export function reconcileData(local, cloud) {
  const cloudOk = hasSignificantData(cloud);
  const localOk = hasSignificantData(local);

  if (!cloudOk) return { winner: local, loser: cloud || null, reason: 'sin-nube' };
  if (!localOk) return { winner: cloud, loser: local || null, reason: 'sin-local' };

  const tLocal = ts(local);
  const tCloud = ts(cloud);

  if (tLocal !== null && tCloud !== null && tLocal !== tCloud) {
    return tLocal > tCloud
      ? { winner: local, loser: cloud, reason: 'local-mas-nuevo' }
      : { winner: cloud, loser: local, reason: 'nube-mas-nueva' };
  }

  // Falta algún updatedAt o son iguales → desempate por contenido.
  const cl = countContent(local);
  const cc = countContent(cloud);
  if (cl.expenses !== cc.expenses) {
    return cl.expenses > cc.expenses
      ? { winner: local, loser: cloud, reason: 'empate-mas-contenido' }
      : { winner: cloud, loser: local, reason: 'empate-mas-contenido' };
  }
  if (cl.movimientos !== cc.movimientos) {
    return cl.movimientos > cc.movimientos
      ? { winner: local, loser: cloud, reason: 'empate-mas-contenido' }
      : { winner: cloud, loser: local, reason: 'empate-mas-contenido' };
  }
  // Empate total: preferimos lo local (es lo que la usuaria está viendo ahora).
  return { winner: local, loser: cloud, reason: 'empate-mas-contenido' };
}

// F125: UNIR en vez de elegir un ganador.
//
// Antes, si el celular y la computadora tenían cambios distintos, el bloque más
// nuevo pisaba al otro entero y los gastos que solo estaban en el perdedor se
// perdían (quedaban escondidos en una copia de rescate). Ahora las listas de
// cosas con `id` (gastos, pagos de tarjeta, ingresos, cuentas...) se juntan sin
// duplicar. Lo demás (ajustes, tarjetas, metas) lo manda el bloque más nuevo.
//
// Lo borrado no resucita: cada borrado queda anotado en `borrados` ({ id: fecha })
// y un item anotado ahí no se vuelve a traer del otro lado.
export const COLECCIONES_UNIBLES = ["paymentMethods", "expenses", "cardPayments", "incomeExtra", "cardStatements", "deudas", "suscripciones", "canceladas", "cuentas", "inversiones", "fixed", "incomeFixed"];
// F131: los fijos de un mes pueden haberse traído en los dos equipos con ids
// distintos; mismo mes y mismo nombre es el mismo fijo.
const POR_MES = ["fixed", "incomeFixed"];
const claveDeMes = (x) => x.month + "|" + String(x.name || "").trim().toLowerCase();
const DIAS_BORRADOS = 120;
// F130: además de juntar, gana la versión EDITADA más reciente de cada item. Sin
// esto, un celular con datos viejos que anotaba un gasto devolvía las líneas de
// las tarjetas y las correcciones al valor anterior. Cada edición queda en
// `modificados` ({ id: fecha }).
export const COLECCIONES_VERSIONADAS = COLECCIONES_UNIBLES;

export function unirBorrados(a, b, ahora = Date.now()) {
  const out = {};
  [a, b].forEach(m => {
    Object.entries(m || {}).forEach(([id, f]) => {
      const t = new Date(f).getTime();
      if (!Number.isFinite(t)) return;
      if (ahora - t > DIAS_BORRADOS * 86400000) return; // los viejos se olvidan
      if (!out[id] || new Date(out[id]).getTime() < t) out[id] = f;
    });
  });
  return out;
}

// → { data, fuente: 'local' | 'nube' | 'union', anadidos }
//   `data` es el MISMO objeto de uno de los dos cuando no hay nada que unir.
export function mergeData(local, cloud) {
  const cloudOk = hasSignificantData(cloud);
  const localOk = hasSignificantData(local);
  if (!cloudOk) return { data: local, fuente: "local", anadidos: 0, ...reconcileData(local, cloud) };
  if (!localOk) return { data: cloud, fuente: "nube", anadidos: 0, ...reconcileData(local, cloud) };

  const rec = reconcileData(local, cloud);
  const { winner, loser } = rec;
  const borrados = unirBorrados(winner.borrados, loser.borrados);
  let anadidos = 0, quitados = 0, cambiados = 0;
  const out = { ...winner };
  const modificados = unirBorrados(winner.modificados, loser.modificados);

  COLECCIONES_UNIBLES.forEach(key => {
    const w = Array.isArray(winner[key]) ? winner[key] : null;
    const l = Array.isArray(loser[key]) ? loser[key] : null;
    if (!w && !l) return;
    const base = (w || []).filter(x => !(x && x.id && borrados[x.id]));
    quitados += (w || []).length - base.length;
    const ids = new Set(base.map(x => x && x.id).filter(Boolean));
    const delMes = POR_MES.includes(key) ? new Set(base.map(claveDeMes)) : null;
    const nuevos = (l || []).filter(x => x && x.id && !ids.has(x.id) && !borrados[x.id]
      && !(delMes && delMes.has(claveDeMes(x))));
    if (nuevos.length || base.length !== (w || []).length) {
      out[key] = [...base, ...nuevos];
      anadidos += nuevos.length;
    }
  });
  // De lo que está en los dos lados, la edición más reciente de cada item.
  const cuando = (m, id) => (m && m[id] ? new Date(m[id]).getTime() : 0);
  COLECCIONES_VERSIONADAS.forEach(key => {
    if (!Array.isArray(out[key]) || !Array.isArray(loser[key])) return;
    const delOtro = new Map(loser[key].filter(x => x && x.id).map(x => [x.id, x]));
    let toco = false;
    const lista = out[key].map(x => {
      const o = x && x.id ? delOtro.get(x.id) : null;
      if (!o || o === x || cuando(loser.modificados, x.id) <= cuando(winner.modificados, x.id)) return x;
      if (JSON.stringify(o) === JSON.stringify(x)) return x;
      toco = true; cambiados++;
      return o;
    });
    if (toco) out[key] = lista;
  });
  // F131: los topes se juntan uno por uno; antes mandaba el bloque entero.
  if (winner.budgets || loser.budgets) {
    const w = winner.budgets || {}, l = loser.budgets || {};
    const topes = {};
    let toco = false;
    new Set([...Object.keys(w), ...Object.keys(l)]).forEach(k => {
      const tw = cuando(winner.modificados, "budget:" + k);
      const tl = cuando(loser.modificados, "budget:" + k);
      const v = tl > tw ? l[k] : tl === tw && !(k in w) ? l[k] : w[k];
      if (v !== undefined) topes[k] = v;
      if (v !== w[k]) toco = true;
    });
    if (toco) { out.budgets = topes; cambiados++; }
  }
  const hayBorrados = Object.keys(borrados).length > 0;
  if (hayBorrados) out.borrados = borrados;
  if (Object.keys(modificados).length > 0) out.modificados = modificados;

  if (anadidos === 0 && quitados === 0 && cambiados === 0 && !(hayBorrados && JSON.stringify(borrados) !== JSON.stringify(winner.borrados || {}))) {
    return { data: winner, fuente: winner === local ? "local" : "nube", anadidos: 0, ...rec };
  }
  return { data: out, fuente: "union", anadidos, ...rec };
}

// Traduce la reconciliación a la acción que debe ejecutar el orquestador.
// action: 'bajar' (adoptar la nube) | 'subir' (mandar lo local) | 'nada'.
// `rescueLocal` / `rescueCloud` son los blobs que hay que stashear ANTES de
// pisar nada; si vienen no-null, guardarlos no es opcional.
export function decideSync(local, cloud) {
  const m = mergeData(local, cloud);
  const { winner, loser, reason } = m;
  // Gana la nube sin nada que sumarle: se adopta tal cual.
  if (m.data === cloud && cloud) {
    return {
      action: 'bajar',
      data: cloud,
      reason,
      rescueLocal: hasSignificantData(loser) ? loser : null,
      rescueCloud: null,
    };
  }
  if (!hasSignificantData(m.data)) {
    return { action: 'nada', data: m.data, reason, rescueLocal: null, rescueCloud: null };
  }
  // Gana lo local, o se unieron los dos: se sube el resultado. El perdedor se
  // guarda de todos modos como copia de rescate (por si acaso).
  const union = m.fuente === 'union';
  return {
    action: 'subir',
    data: m.data,
    reason: union ? 'union' : reason,
    // En una unión se guardan las dos copias tal como estaban antes de juntarlas.
    rescueLocal: union && hasSignificantData(local) ? local : null,
    rescueCloud: union ? (hasSignificantData(cloud) ? cloud : null)
      : (reason !== 'sin-nube' && hasSignificantData(loser) ? loser : null),
    anadidos: m.anadidos,
  };
}

// Compara dos versiones de los datos y devuelve el mapa `borrados` con los items
// que estaban antes y ya no están. null si no hay cambios en lo borrado.
export function anotaBorrados(antes, despues, ahora) {
  if (!antes || !despues) return null;
  const previos = antes.borrados || {};
  const out = { ...(despues.borrados || previos) };
  let cambio = !despues.borrados && Object.keys(previos).length > 0;
  COLECCIONES_UNIBLES.forEach(key => {
    if (!Array.isArray(antes[key]) || !Array.isArray(despues[key])) return;
    const siguen = new Set(despues[key].map(x => x && x.id).filter(Boolean));
    antes[key].forEach(x => {
      if (x && x.id && !siguen.has(x.id) && !out[x.id]) { out[x.id] = ahora; cambio = true; }
    });
  });
  return cambio ? unirBorrados(out, null, new Date(ahora).getTime()) : null;
}

// F130: anota en `modificados` los items nuevos o editados. null si no hubo.
export function anotaCambios(antes, despues, ahora) {
  if (!antes || !despues) return null;
  const out = { ...(despues.modificados || antes.modificados || {}) };
  let cambio = false;
  COLECCIONES_VERSIONADAS.forEach(key => {
    if (!Array.isArray(despues[key]) || despues[key] === antes[key]) return;
    const previos = new Map((Array.isArray(antes[key]) ? antes[key] : []).filter(x => x && x.id).map(x => [x.id, x]));
    despues[key].forEach(x => {
      if (!x || !x.id) return;
      const p = previos.get(x.id);
      if (p === x) return;
      if (p && JSON.stringify(p) === JSON.stringify(x)) return;
      out[x.id] = ahora; cambio = true;
    });
  });
  // F131: cada tope lleva su propia marca, también cuando se quita.
  if (despues.budgets !== antes.budgets) {
    const a = antes.budgets || {}, d = despues.budgets || {};
    new Set([...Object.keys(a), ...Object.keys(d)]).forEach(k => {
      if (a[k] !== d[k]) { out["budget:" + k] = ahora; cambio = true; }
    });
  }
  return cambio ? unirBorrados(out, null, new Date(ahora).getTime()) : null;
}
