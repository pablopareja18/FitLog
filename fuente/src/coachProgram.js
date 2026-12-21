// Programa del entrenador: se descarga de ./programa.json (en el mismo repositorio de GitHub)
// y se convierte en el plan activo con sus rutinas. Las series traen peso, reps y RIR objetivo.
import { getState, setState, getExercise } from './store.js';
import { todayISO, fmtNum } from './utils.js';
import { activityPayload } from './activities.js';
import { workoutKcal, activityKcal } from './energy.js';

export const COACH_PLAN_ID = 'coach';
const rid = id => `coach_${id}`;

const repRange = r => { if (Array.isArray(r)) return [Number(r[0]), Number(r[r.length - 1])]; const m = String(r).match(/(\d+)\D+(\d+)/); return m ? [Number(m[1]), Number(m[2])] : [Number(r), Number(r)]; };

export function applyProgram(p) {
  setState(st => {
    const routines = p.sesiones.map(ses => ({
      id: rid(ses.id),
      name: ses.nombre,
      notes: 'Programa del entrenador',
      planId: COACH_PLAN_ID,
      exercises: (ses.ejercicios || []).filter(e => e && e.id && Array.isArray(e.series) && e.series.length).map(e => {
        const series = e.series.map(x => { const [min, max] = repRange(x.reps); return { kg: Number(x.kg) || 0, min, max, rir: x.rir ?? null }; });
        return {
          exId: e.id,
          sets: series.length,
          rest: e.descanso ?? 120,
          repMin: Math.min(...series.map(x => x.min)),
          repMax: Math.max(...series.map(x => x.max)),
          role: 'acc',
          coachSets: series,
          coachNote: e.nota || '',
        };
      }),
    }));
    const prev = st.plan || {};
    const plan = {
      id: COACH_PLAN_ID,
      coach: true,
      name: 'Programa del entrenador',
      goal: 'hipertrofia', level: 'avanzado', equip: 'gym', split: 'coach', days: p.sesiones.length, priorities: [],
      lifts: prev.lifts, known: prev.known,
      schedule: p.sesiones.map(ses => ({ weekday: ses.dia, routineId: rid(ses.id) })).sort((a, b) => a.weekday - b.weekday),
      deloadEvery: 1000,
      startDate: p.inicio || todayISO(),
      createdAt: todayISO(),
      note: p.nota || '',
      updated: p.actualizado,
      actividades: Array.isArray(p.actividades) ? p.actividades : [],
    };
    // Las rutinas del entrenador se sustituyen; las demás rutinas del usuario se conservan.
    // Las rutinas de un plan antiguo pasan a ser rutinas normales.
    const others = st.routines
      .filter(r => r.planId !== COACH_PLAN_ID)
      .map(r => r.planId && r.planId !== COACH_PLAN_ID ? { ...r, planId: undefined } : r);
    return { ...st, plan, routines: [...routines, ...others], coachProgram: { updated: p.actualizado } };
  });
}

// Devuelve el programa si había uno nuevo y se ha aplicado; null si no hay cambios o no hay red.
export async function syncProgram() {
  try {
    const res = await fetch(`./programa.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const p = await res.json();
    if (!p || !Array.isArray(p.sesiones)) return null;
    const s = getState();
    if (s.coachProgram && s.coachProgram.updated === p.actualizado && s.plan && s.plan.coach) return null;
    applyProgram(p);
    return p;
  } catch (e) {
    return null;
  }
}

// Texto de las series objetivo de un ejercicio del programa, p. ej. "1×90 kg 8-10 (RIR 1) · 2×75 kg 8-10 (RIR 1-2)"
export function coachTargetText(coachSets) {
  const groups = [];
  coachSets.forEach(x => {
    const key = `${x.kg}|${x.min}|${x.max}|${x.rir}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.n++;
    else groups.push({ key, n: 1, x });
  });
  return groups.map(({ n, x }) => {
    const reps = x.min === x.max ? `${x.min}` : `${x.min}-${x.max}`;
    const kg = x.kg > 0 ? `${fmtNum(x.kg, 2)} kg ` : '';
    return `${n}×${kg}${reps}${x.rir !== null && x.rir !== '' ? ` (RIR ${x.rir})` : ''}`;
  }).join(' · ');
}

// Resumen en texto para pegar en el chat del entrenador
export function workoutToCoachText(w, s = getState()) {
  const d = new Date(w.date + 'T12:00:00');
  const fecha = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' });
  const mins = w.duration ? ` · ${Math.round(w.duration / 60)} min` : '';
  const lines = [`FitLog · ${w.name} · ${fecha}${mins}`];
  w.exercises.forEach(e => {
    const sets = e.sets.map(x => {
      const kg = x.kg > 0 ? `${fmtNum(x.kg, 2)}` : 'PC';
      const rir = x.rir !== null && x.rir !== undefined ? ` RIR${x.rir}` : '';
      const tipo = x.type === 'W' ? ' (calent.)' : x.type === 'D' ? ' (drop)' : x.type === 'F' ? ' (fallo)' : '';
      return `${kg}×${x.reps}${rir}${tipo}`;
    }).join(', ');
    lines.push(`- ${getExercise(e.exId, s).name}: ${sets}${e.notes ? ` · nota: ${e.notes}` : ''}`);
  });
  if (w.notes) lines.push(`Notas: ${w.notes}`);
  return lines.join('\n');
}

export async function copyForCoach(w) {
  const text = workoutToCoachText(w);
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch (e) {
    try { if (navigator.share) { await navigator.share({ text }); return 'shared'; } } catch (err) { return null; }
  }
  return null;
}

// ---------- Envío automático de entrenos al repositorio (para el entrenador) ----------
const REPO = 'pablopareja18/fitlog';
const TOKEN_KEY = 'fitlog_gh_token'; // fuera del estado: no sale en las copias exportadas
const QUEUE_KEY = 'fitlog_upload_queue';

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } };
export const setToken = t => { try { t ? localStorage.setItem(TOKEN_KEY, t.trim()) : localStorage.removeItem(TOKEN_KEY); } catch (e) {} };
const getQueue = () => { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch (e) { return []; } };
const setQueue = q => { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch (e) {} };
export const pendingUploads = () => getQueue().length;

const b64 = str => btoa(unescape(encodeURIComponent(str)));
const api = (path, opts = {}) => fetch(`https://api.github.com/repos/${REPO}${path ? `/${path}` : ""}`, {
  cache: 'no-store',
  signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined,
  ...opts,
  headers: { Authorization: `Bearer ${getToken()}`, Accept: 'application/vnd.github+json', ...(opts.headers || {}) },
});

// Estado de la conexión con el entrenador: 'ok' | 'auth' (clave caducada o sin permiso) | 'net'
let lastStatus = 'ok';
export const uploadStatus = () => lastStatus;

export async function checkToken() {
  try { const r = await api(''); if (!r.ok) return false; const j = await r.json(); return !!(j.permissions && j.permissions.push); } catch (e) { return false; }
}

function workoutPayload(w, s) {
  const r = w.routineId && s.routines.find(x => x.id === w.routineId);
  return {
    fecha: w.date,
    sesion: w.name,
    rutina: w.routineId || null,
    programa: w.programa || (s.coachProgram ? s.coachProgram.updated : null),
    duracionMin: w.duration ? Math.round(w.duration / 60) : null,
    kcal: (workoutKcal(w, s) || {}).kcal || null,
    kcalEstimadas: !w.kcal,
    notas: w.notes || '',
    ejercicios: w.exercises.map(e => {
      const re = r && r.exercises.find(x => x.exId === e.exId);
      return {
        id: e.exId,
        nombre: getExercise(e.exId, s).name,
        notas: e.notes || '',
        objetivo: e.objetivo || (re && re.coachSets ? re.coachSets : null),
        series: e.sets.map(x => ({ tipo: x.type || 'N', kg: x.kg, reps: x.reps, rir: x.rir ?? null })),
      };
    }),
    resumen: workoutToCoachText(w, s),
  };
}

// Elementos de la cola: id de entreno ('w_…'), de salida de montaña ('a_…') o borrado ('del:<ruta>')
async function putFile(path, content, message) {
  let sha;
  const g = await api(`contents/${path}`);
  if (g.ok) sha = (await g.json()).sha;
  else if (g.status === 401 || g.status === 403) { lastStatus = 'auth'; return false; }
  else if (g.status !== 404) return false;
  const res = await api(`contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content: b64(content), ...(sha ? { sha } : {}) }) });
  if (res.status === 401 || res.status === 403) lastStatus = 'auth';
  return res.ok;
}
async function deleteFile(path) {
  const g = await api(`contents/${path}`);
  if (g.status === 404) return true;
  if (!g.ok) { if (g.status === 401 || g.status === 403) lastStatus = 'auth'; return false; }
  const { sha } = await g.json();
  const res = await api(`contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message: `Borrado ${path}`, sha }) });
  return res.ok || res.status === 404;
}

export const remotePath = (kind, x) => kind === 'a' ? `actividades/${x.date}_${x.id}.json` : `entrenos/${x.date}_${x.id}.json`;

async function uploadOne(item) {
  const s = getState();
  if (item.startsWith('del:')) return deleteFile(item.slice(4));
  if (item.startsWith('a_')) {
    const a = s.activities.find(x => x.id === item);
    if (!a) return true;
    return putFile(remotePath('a', a), JSON.stringify({ ...activityPayload(a), kcal: (activityKcal(a, s) || {}).kcal || null, kcalEstimadas: !a.kcal }, null, 2), `Montaña ${a.date} · ${a.type}${a.km ? ` ${a.km} km` : ''}`);
  }
  const w = s.workouts.find(x => x.id === item);
  if (!w) return true; // borrado: nada que subir
  return putFile(remotePath('w', w), JSON.stringify(workoutPayload(w, s), null, 2), `Entreno ${w.date} · ${w.name}`);
}

let flushing = null;
export function flushUploads() {
  if (!getToken()) return Promise.resolve(0);
  if (flushing) return flushing.then(() => flushUploads()); // si llega algo nuevo durante un envío, se envía después
  flushing = (async () => {
    let sent = 0;
    for (const id of getQueue()) {
      let ok = false;
      try { ok = await uploadOne(id); } catch (e) { ok = false; lastStatus = 'net'; }
      if (!ok) { if (lastStatus === 'ok') lastStatus = 'net'; break; }
      lastStatus = 'ok';
      setQueue(getQueue().filter(x => x !== id));
      sent++;
    }
    return sent;
  })().finally(() => { flushing = null; });
  return flushing;
}

if (typeof window !== 'undefined') window.addEventListener('online', () => flushUploads());

export function queueUpload(id) {
  setQueue([...getQueue().filter(x => x !== id), id]);
  return flushUploads();
}

// Si se borra o cambia de fecha algo ya subido, se borra también su archivo en el repositorio
export function queueRemoteDelete(path) { setQueue([...getQueue().filter(x => x !== `del:${path}`), `del:${path}`]); return flushUploads(); }

// ---------- Pesos de la báscula (Zepp Life → Salud → Atajos → carpeta pesos/ del repositorio) ----------
// Cada archivo se llama AAAA-MM-DD_71,4.json (o 71.4): la fecha y el peso van en el nombre.
export async function syncWeights() {
  if (!getToken()) return 0;
  try {
    const r = await api('contents/pesos');
    if (!r.ok) return 0;
    const files = await r.json();
    if (!Array.isArray(files)) return 0;
    const found = {};
    files.forEach(f => {
      const m = decodeURIComponent(f.name || '').match(/^(\d{4}-\d{2}-\d{2})[_ ](\d{2,3}(?:[.,]\d+)?)/);
      if (!m) return;
      const kg = Math.round(parseFloat(m[2].replace(',', '.')) * 10) / 10;
      if (kg > 30 && kg < 250) found[m[1]] = kg; // si hay varias el mismo día, se queda la última de la lista
    });
    const s = getState();
    const have = new Set(s.bodyLog.map(b => b.date));
    const add = Object.entries(found).filter(([d]) => !have.has(d)).map(([date, weight]) => ({ date, weight, source: 'bascula' }));
    if (!add.length) return 0;
    setState(x => ({ ...x, bodyLog: [...x.bodyLog, ...add].sort((a, b) => a.date.localeCompare(b.date)) }));
    return add.length;
  } catch (e) { return 0; }
}
