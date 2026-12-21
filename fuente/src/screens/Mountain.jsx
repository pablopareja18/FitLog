import React, { useRef, useState } from 'react';
import { useStore, setState, getState } from '../store.js';
import { Icon } from '../icons.jsx';
import { TopBar, Section, Sheet, toast, confirmDialog } from '../ui.jsx';
import { fmtNum, fmtDate, todayISO, fmtDuration, parseNum } from '../utils.js';
import { ACT_TYPES, actLabel, parseGPX, parseSuuntoJSON, newActivity, paceText } from '../activities.js';
import { activityKcal, kcalText } from '../energy.js';
import { queueUpload, queueRemoteDelete, remotePath } from '../coachProgram.js';

// "1:45" o "105" (min) → segundos
const parseHM = v => {
  const t = String(v || '').trim();
  if (!t) return null;
  const m = t.match(/^(\d+)[:h.,](\d{1,2})$/);
  if (m) return (Number(m[1]) * 60 + Number(m[2])) * 60;
  const n = parseNum(t);
  return n > 0 ? Math.round(n * 60) : null;
};
const fmtHM = s => s ? `${Math.floor(s / 3600)}:${String(Math.round((s % 3600) / 60)).padStart(2, '0')}` : '';

export function activitySummary(a, s) {
  return [a.km ? `${fmtNum(a.km, 1)} km` : null, a.gain ? `${a.gain} m+` : null, a.duration ? fmtDuration(a.duration) : null, s ? kcalText(activityKcal(a, s)) : null].filter(Boolean).join(' · ');
}

// Hoja para registrar o editar una salida
export function ActivitySheet({ open, onClose, editing, defaults }) {
  const [a, setA] = useState(null);
  const [dur, setDur] = useState('');
  const fileRef = useRef(null);
  React.useEffect(() => {
    if (!open) return;
    const base = editing || newActivity({ date: todayISO(), ...(defaults || {}) });
    setA(base);
    setDur(fmtHM(base.duration));
  }, [open]);
  if (!a) return null;
  const upd = patch => setA(x => ({ ...x, ...patch }));

  const importGPX = async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const text = await f.text();
      const isJson = /\.json$/i.test(f.name) || text.trim().startsWith('{');
      const r = isJson ? parseSuuntoJSON(text) : parseGPX(text);
      const clean = Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null && v !== ''));
      setA(x => ({ ...x, ...clean, date: r.date || x.date, name: x.name || r.gpxName, source: isJson ? 'suunto' : 'gpx' }));
      setDur(fmtHM(r.duration));
      toast(`Importado: ${[r.km ? `${fmtNum(r.km, 1)} km` : null, r.gain != null ? `${r.gain} m+` : null, r.kcal ? `${r.kcal} kcal` : null].filter(Boolean).join(', ')}`);
    } catch (err) { toast(err.message || 'No se pudo leer el archivo', 'error', 4000); }
  };

  const save = () => {
    const duration = parseHM(dur);
    const km = a.km === '' || a.km === null ? null : parseNum(a.km);
    const gain = a.gain === '' || a.gain === null ? null : Math.round(parseNum(a.gain));
    if (!a.date) return toast('Pon la fecha', 'error');
    if (!duration && !km) return toast('Pon al menos la duración o los km', 'error');
    const kcal = a.kcal === '' || a.kcal === null ? null : Math.round(parseNum(a.kcal));
    const act = { ...a, duration, km: km || null, gain: isNaN(gain) ? null : gain, kcal: kcal > 0 ? kcal : null, notes: (a.notes || '').trim(), name: (a.name || '').trim() };
    const old = editing && getState().activities.find(x => x.id === act.id);
    setState(x => ({ ...x, activities: [...x.activities.filter(y => y.id !== act.id), act].sort((p, q) => p.date.localeCompare(q.date)) }));
    if (old && old.date !== act.date) queueRemoteDelete(remotePath('a', old));
    queueUpload(act.id);
    toast(editing ? 'Salida actualizada' : 'Salida guardada');
    onClose(act);
  };

  return (
    <Sheet open={open} onClose={() => onClose(null)} title={editing ? 'Editar salida' : 'Registrar salida'}>
      <div className="form">
        <input ref={fileRef} type="file" accept=".gpx,.json,application/gpx+xml,application/json,application/xml,text/xml" hidden onChange={importGPX} />
        <button className="btn btn-secondary btn-block" onClick={() => fileRef.current.click()}>
          <Icon name="upload" size={18} /> {a.source !== 'manual' ? 'Importado del reloj · cambiar archivo' : 'Importar del reloj (JSON o GPX de Suunto)'}
        </button>
        <div className="muted small">El JSON de Suunto trae las kcal del reloj; el GPX solo recorrido, distancia y desnivel. Guárdalo en Archivos y elígelo aquí. El recorrido no se guarda, solo el resumen.</div>

        <div className="seg-row">
          {ACT_TYPES.map(t => (
            <button key={t.value} className={`chip ${a.type === t.value ? 'on' : ''}`} onClick={() => upd({ type: t.value })}>{t.label}</button>
          ))}
        </div>
        <div className="grid2">
          <label className="field"><span>Fecha</span><input className="input" type="date" value={a.date || ''} max={todayISO()} onChange={e => upd({ date: e.target.value })} /></label>
          <label className="field"><span>Duración (h:mm)</span><input className="input" inputMode="numeric" placeholder="1:45" value={dur} onChange={e => setDur(e.target.value)} /></label>
          <label className="field"><span>Distancia (km)</span><input className="input" inputMode="decimal" placeholder="11" value={a.km ?? ''} onChange={e => upd({ km: e.target.value })} /></label>
          <label className="field"><span>Desnivel + (m)</span><input className="input" inputMode="numeric" placeholder="300" value={a.gain ?? ''} onChange={e => upd({ gain: e.target.value })} /></label>
          <label className="field"><span>Kcal (del reloj)</span><input className="input" inputMode="numeric" placeholder="Si lo dejas vacío, se estima" value={a.kcal ?? ''} onChange={e => upd({ kcal: e.target.value })} /></label>
        </div>
        <div className="field"><span>Sensación (RPE 1-10: 1 paseo, 10 al límite)</span>
          <div className="rpe-row">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
              <button key={n} className={`rpe ${a.rpe === n ? 'on' : ''}`} onClick={() => upd({ rpe: a.rpe === n ? null : n })} aria-label={`RPE ${n}`}>{n}</button>
            ))}
          </div>
        </div>
        <label className="field"><span>Nombre (opcional)</span><input className="input" placeholder="Sierra de Orihuela" value={a.name || ''} onChange={e => upd({ name: e.target.value })} /></label>
        <label className="field"><span>Notas para el entrenador</span><textarea className="input" rows={3} placeholder="Piernas cargadas en la bajada, gemelos bien…" value={a.notes || ''} onChange={e => upd({ notes: e.target.value })} /></label>
        <button className="btn btn-primary btn-block btn-lg" onClick={save}>Guardar</button>
      </div>
    </Sheet>
  );
}

// Fila de historial
export function ActivityRow({ a, onClick }) {
  const s = useStore();
  return (
    <button className="card hist-card act-card" onClick={onClick}>
      <div className="row-between">
        <div className="row-gap">
          <span className="act-badge"><Icon name="mountain" size={18} /></span>
          <div className="text-left">
            <div className="row-title">{a.name || actLabel(a.type)}</div>
            <div className="muted small">{fmtDate(a.date, { weekday: true })}{a.name ? ` · ${actLabel(a.type)}` : ''}</div>
          </div>
        </div>
        <Icon name="chevronR" size={16} className="muted" />
      </div>
      <div className="act-stats mt8">{activitySummary(a, s) || 'Sin datos'}{a.rpe ? <span className="pill">RPE {a.rpe}</span> : null}</div>
    </button>
  );
}

export function ActivityDetail({ id, onBack }) {
  const s = useStore();
  const a = s.activities.find(x => x.id === id);
  const [edit, setEdit] = useState(false);
  if (!a) return <div className="page"><TopBar title="Salida" onBack={onBack} /><div className="page-body muted">Esta salida ya no existe.</div></div>;
  const pace = paceText(a);
  const del = async () => {
    if (!(await confirmDialog({ title: '¿Eliminar salida?', message: 'También se borra del registro del entrenador.', confirm: 'Eliminar', danger: true }))) return;
    setState(x => ({ ...x, activities: x.activities.filter(y => y.id !== a.id) }));
    queueRemoteDelete(remotePath('a', a));
    onBack();
  };
  const stat = (k, v) => v ? <div><div className="ws-v">{v}</div><div className="ws-k">{k}</div></div> : null;
  return (
    <div className="page">
      <TopBar title={a.name || actLabel(a.type)} sub={fmtDate(a.date, { weekday: true, year: true })} onBack={onBack}
        right={<button className="icon-btn" onClick={() => setEdit(true)} aria-label="Editar"><Icon name="edit" size={20} /></button>} />
      <div className="page-body">
        <div className="card">
          <div className="stat-grid">
            {stat('km', a.km ? fmtNum(a.km, 1) : null)}
            {stat('desnivel +', a.gain ? `${a.gain} m` : null)}
            {stat('duración', a.duration ? fmtDuration(a.duration) : null)}
            {stat('en movimiento', a.moving ? fmtDuration(a.moving) : null)}
            {stat('ritmo', pace)}
            {stat('desnivel −', a.loss ? `${a.loss} m` : null)}
            {stat('altitud máx.', a.maxEle ? `${a.maxEle} m` : null)}
            {stat('sensación', a.rpe ? `RPE ${a.rpe}` : null)}
            {stat(a.kcal ? 'kcal (reloj)' : 'kcal (estimadas)', (activityKcal(a, s) || {}).kcal)}
          </div>
        </div>
        {a.notes ? <Section title="Notas"><div className="card">{a.notes}</div></Section> : null}
        <div className="muted small mt12">{actLabel(a.type)} · {a.source === 'gpx' ? 'importada de GPX' : a.source === 'suunto' ? 'importada de Suunto' : 'registrada a mano'}</div>
        <button className="btn btn-ghost-danger btn-block mt24" onClick={del}>Eliminar salida</button>
      </div>
      <ActivitySheet open={edit} editing={a} onClose={() => setEdit(false)} />
    </div>
  );
}

// Tarjeta en Hoy: la montaña de la semana (según el programa) y botón para registrar
export function MountainCard({ nav }) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const plan = s.plan && s.plan.coach ? s.plan : null;
  const dow = (new Date().getDay() + 6) % 7;
  const planned = (plan && plan.actividades) || [];
  const today = planned.find(x => x.dia === dow);
  const doneToday = s.activities.some(x => x.date === todayISO());
  const last = [...s.activities].sort((p, q) => q.date.localeCompare(p.date))[0];
  return (
    <div className="card mountain-card">
      <div className="row-between">
        <div className="row-gap">
          <span className="act-badge"><Icon name="mountain" size={18} /></span>
          <div>
            <div className="plan-k">Montaña</div>
            <div className="row-title">{today ? `Hoy: ${today.nombre || actLabel(today.tipo)}` : 'Trail y rutas'}</div>
          </div>
        </div>
        {doneToday && <span className="pill accent">Hecho hoy</span>}
      </div>
      {today && today.nota ? <div className="muted small mt8">{today.nota}</div> : null}
      {!today && last ? <div className="muted small mt8">Última: {fmtDate(last.date)} · {activitySummary(last, s)}</div> : null}
      <button className={`btn ${today && !doneToday ? 'btn-primary' : 'btn-secondary'} btn-block mt12`} onClick={() => setOpen(true)}>
        <Icon name="plus" size={18} /> Registrar salida
      </button>
      <ActivitySheet open={open} defaults={today ? { type: today.tipo || 'trail' } : undefined}
        onClose={act => { setOpen(false); if (act) nav.push('activity', { id: act.id }); }} />
    </div>
  );
}
