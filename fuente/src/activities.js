// Montaña: salidas de trail y rutas. Se importan del GPX que exporta Suunto (o se meten a mano).
// La traza GPS no se guarda: solo el resumen (fecha, tiempo, km, desnivel, sensación, notas).
import { uid } from './utils.js';

export const ACT_TYPES = [
  { value: 'trail', label: 'Trail', icon: 'mountain' },
  { value: 'ruta', label: 'Ruta', icon: 'mountain' },
];
export const actLabel = t => (ACT_TYPES.find(x => x.value === t) || ACT_TYPES[0]).label;

const R = 6371000;
const rad = d => d * Math.PI / 180;
function hav(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Fecha local (Europe/Madrid u otra del móvil) a partir de un instante
const localISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Lee un GPX (texto) y devuelve el resumen. Lanza un Error con mensaje en español si no sirve.
export function parseGPX(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('El archivo no es un GPX válido');
  const nodes = [...doc.getElementsByTagName('trkpt'), ...(doc.getElementsByTagName('trkpt').length ? [] : doc.getElementsByTagName('rtept'))];
  const pts = nodes.map(n => {
    const ele = n.getElementsByTagName('ele')[0];
    const time = n.getElementsByTagName('time')[0];
    return {
      lat: parseFloat(n.getAttribute('lat')), lon: parseFloat(n.getAttribute('lon')),
      ele: ele ? parseFloat(ele.textContent) : null,
      t: time ? Date.parse(time.textContent) : null,
    };
  }).filter(p => isFinite(p.lat) && isFinite(p.lon));
  if (pts.length < 2) throw new Error('El GPX no tiene puntos de recorrido');

  let dist = 0, moving = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = hav(pts[i - 1], pts[i]);
    dist += d;
    if (pts[i].t && pts[i - 1].t) {
      const dt = (pts[i].t - pts[i - 1].t) / 1000;
      if (dt > 0 && dt < 600 && d / dt > 0.3) moving += dt; // parado si va a menos de ~1 km/h
    }
  }

  // Desnivel: altitud suavizada y umbral de 3 m para no sumar el ruido del barómetro/GPS
  const eles = pts.map(p => p.ele).filter(e => e !== null && isFinite(e));
  let gain = 0, loss = 0, maxEle = null, minEle = null;
  if (eles.length > 1) {
    const sm = eles.map((_, i) => { const w = eles.slice(Math.max(0, i - 2), i + 3); return w.reduce((a, b) => a + b, 0) / w.length; });
    let ref = sm[0];
    for (const e of sm) {
      if (e - ref >= 3) { gain += e - ref; ref = e; }
      else if (ref - e >= 3) { loss += ref - e; ref = e; }
    }
    maxEle = Math.max(...eles); minEle = Math.min(...eles);
  }

  const times = pts.map(p => p.t).filter(Boolean);
  const start = times.length ? new Date(Math.min(...times)) : null;
  const end = times.length ? new Date(Math.max(...times)) : null;
  const nameEl = doc.getElementsByTagName('name')[0];
  return {
    date: start ? localISO(start) : null,
    startedAt: start ? start.getTime() : null,
    duration: start && end ? Math.round((end - start) / 1000) : null,
    moving: moving ? Math.round(moving) : null,
    km: Math.round(dist / 10) / 100,
    gain: Math.round(gain),
    loss: Math.round(loss),
    maxEle: maxEle !== null ? Math.round(maxEle) : null,
    minEle: minEle !== null ? Math.round(minEle) : null,
    gpxName: nameEl ? nameEl.textContent.trim().slice(0, 80) : '',
  };
}

export function newActivity(patch = {}) {
  return { id: uid('a_'), type: 'trail', date: null, name: '', duration: null, moving: null, km: null, gain: null, loss: null, maxEle: null, kcal: null, rpe: null, notes: '', source: 'manual', ...patch };
}

export const paceText = a => (a.km > 0 && (a.moving || a.duration)) ? (() => { const s = (a.moving || a.duration) / a.km; return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')} /km`; })() : null;

// Resumen para el entrenador (sin coordenadas)
export function activityPayload(a) {
  return {
    tipo: a.type, fecha: a.date, nombre: a.name || '',
    duracionMin: a.duration ? Math.round(a.duration / 60) : null,
    movimientoMin: a.moving ? Math.round(a.moving / 60) : null,
    km: a.km, desnivelPositivo: a.gain, desnivelNegativo: a.loss, altitudMax: a.maxEle,
    kcal: a.kcal || null, rpe: a.rpe, notas: a.notes || '', origen: a.source,
  };
}

// Exportación JSON de Suunto (DeviceLog.Header): trae las kcal medidas por el reloj (Energy en julios)
export function parseSuuntoJSON(text) {
  let d;
  try { d = JSON.parse(text); } catch (e) { throw new Error('El archivo no es un JSON válido'); }
  const h = d && d.DeviceLog && d.DeviceLog.Header;
  if (!h) throw new Error('No parece una exportación de Suunto');
  const start = h.DateTime ? new Date(h.DateTime) : null;
  const pause = h.PauseDuration || 0;
  return {
    date: start && !isNaN(start) ? localISO(start) : null,
    startedAt: start && !isNaN(start) ? start.getTime() : null,
    duration: h.Duration ? Math.round(h.Duration + pause) : null,
    moving: h.Duration ? Math.round(h.Duration) : null,
    km: h.Distance ? Math.round(h.Distance / 10) / 100 : null,
    gain: h.Ascent != null ? Math.round(h.Ascent) : null,
    loss: h.Descent != null ? Math.round(h.Descent) : null,
    maxEle: h.Altitude && h.Altitude.Max != null ? Math.round(h.Altitude.Max) : null,
    kcal: h.Energy ? Math.round(h.Energy / 4184) : null,
    gpxName: '',
  };
}
