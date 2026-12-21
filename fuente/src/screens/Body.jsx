import React, { useEffect, useRef, useState } from 'react';
import { useStore, setState } from '../store.js';
import { Icon } from '../icons.jsx';
import { TopBar, Section, Sheet, toast, confirmDialog } from '../ui.jsx';
import { TrendChart } from '../charts.jsx';
import { fmtNum, fmtDate, toUnit, fromUnit, parseNum, todayISO, uid, compressImage } from '../utils.js';
import { putPhoto, getPhoto, deletePhoto } from '../photoStore.js';
import { bmr, ageOn, exerciseLastDays, bodyKg } from '../energy.js';

const POSES = [{ value: 'frente', label: 'Frente' }, { value: 'perfil', label: 'Perfil' }, { value: 'espalda', label: 'Espalda' }];

// Imagen guardada en IndexedDB
function PhotoImg({ p, className, alt = '' }) {
  const [url, setUrl] = useState(p.url || null);
  useEffect(() => { let on = true; if (!p.url) getPhoto(p.id).then(u => on && setUrl(u || null)).catch(() => {}); return () => { on = false; }; }, [p.id]);
  return url ? <img className={className} src={url} alt={alt} loading="lazy" /> : <div className={`${className || ''} photo-ph`} />;
}

export function BodyTab() {
  const s = useStore();
  const unit = s.settings.unit;
  const [wOpen, setWOpen] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [compare, setCompare] = useState(false);
  const [pose, setPose] = useState('frente');
  const fileRef = useRef(null);
  const body = [...s.bodyLog].sort((a, b) => a.date.localeCompare(b.date));
  const lastW = body[body.length - 1];
  const photos = [...s.photos].sort((a, b) => b.date.localeCompare(a.date));
  const days = lastW ? Math.round((Date.parse(todayISO()) - Date.parse(lastW.date)) / 86400000) : null;
  const d30 = (() => { if (!lastW) return null; const ref = body.filter(b => b.date <= todayISO()).find(b => Date.parse(lastW.date) - Date.parse(b.date) <= 35 * 86400000); return lastW && ref && ref !== lastW ? { d: lastW.weight - ref.weight, date: ref.date } : null; })();

  const addPhoto = async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const url = await compressImage(f);
      const id = uid('p_');
      await putPhoto(id, url);
      setState(x => ({ ...x, photos: [...x.photos, { id, date: todayISO(), pose }] }));
      toast('Foto guardada en este móvil');
    } catch (err) { toast('No se pudo guardar la foto', 'error'); }
  };

  const byPose = photos.filter(p => (p.pose || 'frente') === pose);
  const first = byPose[byPose.length - 1], latest = byPose[0];

  return (
    <div className="page">
      <TopBar title="Cuerpo" large />
      <div className="page-body">
        <Section title="Peso corporal" action={<button className="text-btn" onClick={() => setWOpen(true)}><Icon name="plus" size={16} /> Registrar</button>}>
          <div className="card">
            {lastW ? (
              <>
                <div className="row-between">
                  <div><div className="big-number">{fmtNum(toUnit(lastW.weight, unit), 1)}<span className="unit"> {unit}</span></div>
                    <div className={`small ${days > 10 ? 'warn-text' : 'muted'}`}>{fmtDate(lastW.date)}{lastW.source === 'bascula' ? ' · báscula' : ''}{days > 10 ? ` · hace ${days} días` : ''}</div></div>
                  {d30 && <span className="pill">{d30.d >= 0 ? '+' : ''}{fmtNum(toUnit(d30.d, unit), 1)} {unit} desde {fmtDate(d30.date)}</span>}
                </div>
                {body.length >= 2 && <div className="mt12"><TrendChart data={body.slice(-40).map(b => ({ date: b.date, value: Math.round(toUnit(b.weight, unit) * 10) / 10 }))} xMode="date" fit height={150} format={v => `${fmtNum(v, 1)} ${unit}`} axisFormat={v => fmtNum(v, 0)} /></div>}
                <div className="mt8">
                  {[...body].reverse().slice(0, 5).map(b => (
                    <div key={b.date} className="row-between row-line">
                      <span className="tnum">{fmtNum(toUnit(b.weight, unit), 1)} {unit}</span>
                      <span className="row-gap"><span className="muted small">{fmtDate(b.date)}</span>
                        <button className="icon-btn" aria-label="Eliminar" onClick={async () => { if (await confirmDialog({ title: '¿Eliminar registro?', confirm: 'Eliminar', danger: true })) setState(x => ({ ...x, bodyLog: x.bodyLog.filter(y => y.date !== b.date) })); }}><Icon name="trash" size={16} /></button></span>
                    </div>
                  ))}
                </div>
              </>
            ) : <div className="muted small">Pésate en ayunas, mismo día de la semana, y regístralo aquí.</div>}
            <button className="btn btn-primary btn-block mt12" onClick={() => setWOpen(true)}><Icon name="scale" size={18} /> Registrar peso de hoy</button>
          </div>
        </Section>

        <Section title="Fotos de progreso" action={<button className="text-btn" onClick={() => fileRef.current.click()}><Icon name="camera" size={16} /> Añadir</button>}>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={addPhoto} />
          <div className="chips-row">
            {POSES.map(o => <button key={o.value} className={`chip ${pose === o.value ? 'on' : ''}`} onClick={() => setPose(o.value)}>{o.label}</button>)}
          </div>
          {byPose.length === 0 ? (
            <button className="card card-btn mt12 photo-empty" onClick={() => fileRef.current.click()}>
              <Icon name="camera" size={28} />
              <div className="row-title mt8">Primera foto de {POSES.find(p => p.value === pose).label.toLowerCase()}</div>
              <div className="muted small">Misma luz, misma distancia, cada 2-4 semanas. Se guardan solo en este móvil y no se envían a nadie.</div>
            </button>
          ) : (
            <>
              {byPose.length >= 2 && <button className="btn btn-secondary btn-block mt12" onClick={() => setCompare(true)}><Icon name="swap" size={18} /> Comparar primera y última</button>}
              <div className="photo-grid mt12">
                {byPose.map(p => (
                  <button key={p.id} className="photo" onClick={() => setPhoto(p)}>
                    <PhotoImg p={p} alt={`Foto del ${fmtDate(p.date)}`} />
                    <span>{fmtDate(p.date)}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </Section>

        <EnergySection />

        <Section title="Nutrición">
          <div className="card soon-card">
            <div className="row-gap"><span className="act-badge"><Icon name="flame" size={18} /></span><div className="row-title">Próximamente</div></div>
            <div className="muted small mt8">Aquí irá el seguimiento de la alimentación (calorías, proteína y pauta) junto al peso, para que el entrenador lo tenga todo en un sitio.</div>
          </div>
        </Section>
        <div style={{ height: 24 }} />
      </div>

      <WeightSheet open={wOpen} onClose={() => setWOpen(false)} unit={unit} last={lastW} />
      <Sheet open={!!photo} onClose={() => setPhoto(null)} title={photo ? fmtDate(photo.date, { weekday: true, year: true }) : ''}>
        {photo && <>
          <PhotoImg p={photo} className="photo-full" />
          <button className="btn btn-ghost-danger btn-block mt12" onClick={async () => {
            if (await confirmDialog({ title: '¿Eliminar foto?', confirm: 'Eliminar', danger: true })) {
              setState(x => ({ ...x, photos: x.photos.filter(p => p.id !== photo.id) }));
              deletePhoto(photo.id).catch(() => {});
              setPhoto(null);
            }
          }}>Eliminar foto</button>
        </>}
      </Sheet>
      <Sheet open={compare} onClose={() => setCompare(false)} title="Comparar" full>
        {compare && first && latest && (
          <div className="compare">
            <div><PhotoImg p={first} className="photo-full" /><div className="muted small center mt8">{fmtDate(first.date, { year: true })}</div></div>
            <div><PhotoImg p={latest} className="photo-full" /><div className="muted small center mt8">{fmtDate(latest.date, { year: true })}</div></div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

export function WeightSheet({ open, onClose, unit, last }) {
  const [v, setV] = useState('');
  const [date, setDate] = useState(todayISO());
  useEffect(() => { if (open) { setV(last ? String(fmtNum(toUnit(last.weight, unit), 1)).replace(/\./g, '') : ''); setDate(todayISO()); } }, [open]);
  const save = () => {
    const n = parseNum(v);
    if (!(n > 20 && n < 700)) return toast('Introduce un peso válido', 'error');
    setState(x => ({ ...x, bodyLog: [...x.bodyLog.filter(b => b.date !== date), { date, weight: Math.round(fromUnit(n, unit) * 10) / 10 }] }));
    toast('Peso registrado');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Registrar peso">
      <div className="form">
        <div className="grid2">
          <label className="field"><span>Peso ({unit})</span><input className="input" inputMode="decimal" value={v} onChange={e => setV(e.target.value)} autoFocus /></label>
          <label className="field"><span>Fecha</span><input className="input" type="date" value={date} max={todayISO()} onChange={e => setDate(e.target.value)} /></label>
        </div>
        <button className="btn btn-primary btn-block" onClick={save}>Guardar</button>
      </div>
    </Sheet>
  );
}

// Gasto energético: basal (Mifflin-St Jeor) + ejercicio registrado
function EnergySection() {
  const s = useStore();
  const [edit, setEdit] = useState(false);
  const p = s.settings.body || {};
  const base = bmr(s);
  const ex = exerciseLastDays(s, 7);
  const daily = base ? Math.round(base * 1.2) : null; // vida diaria con poca actividad, sin contar el ejercicio
  return (
    <Section title="Gasto energético" action={<button className="text-btn" onClick={() => setEdit(true)}><Icon name="edit" size={16} /> Datos</button>}>
      <div className="card">
        {base ? (
          <>
            <div className="stat-grid">
              <div><div className="ws-v">{base}</div><div className="ws-k">kcal basal / día</div></div>
              <div><div className="ws-v">{ex.perDay}</div><div className="ws-k">kcal ejercicio / día (media 7 días)</div></div>
              <div><div className="ws-v">{daily}</div><div className="ws-k">basal + vida diaria (×1,2)</div></div>
              <div><div className="ws-v accent-text">{daily + ex.perDay}</div><div className="ws-k">gasto total estimado / día</div></div>
            </div>
            <div className="muted small mt12">Basal con la fórmula de Mifflin-St Jeor ({fmtNum(bodyKg(s), 1)} kg, {p.heightCm} cm, {ageOn(p.birth)} años). Ejercicio: últimos 7 días ({ex.total} kcal), con las kcal del reloj cuando las hay y estimadas en el resto. Es una aproximación de ±10-15 %.</div>
          </>
        ) : (
          <>
            <div className="muted small">Para calcular tu gasto basal faltan {!bodyKg(s) ? 'tu peso, ' : ''}altura, fecha de nacimiento y sexo. Se guardan solo en este móvil.</div>
            <button className="btn btn-primary btn-block mt12" onClick={() => setEdit(true)}>Completar datos</button>
          </>
        )}
      </div>
      <BodyDataSheet open={edit} onClose={() => setEdit(false)} />
    </Section>
  );
}

function BodyDataSheet({ open, onClose }) {
  const s = useStore();
  const p = s.settings.body || {};
  const [h, setH] = useState(''); const [b, setB] = useState(''); const [sex, setSex] = useState('h');
  useEffect(() => { if (open) { setH(p.heightCm ? String(p.heightCm) : ''); setB(p.birth || ''); setSex(p.sex || 'h'); } }, [open]);
  const save = () => {
    let cm = parseNum(h); if (cm > 0 && cm < 3) cm = cm * 100; // admite 1,68
    if (!(cm > 120 && cm < 230)) return toast('Pon una altura válida en cm', 'error');
    if (!b) return toast('Pon tu fecha de nacimiento', 'error');
    setState(x => ({ ...x, settings: { ...x.settings, body: { heightCm: Math.round(cm), birth: b, sex } } }));
    toast('Datos guardados'); onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Tus datos">
      <div className="form">
        <div className="grid2">
          <label className="field"><span>Altura (cm)</span><input className="input" inputMode="decimal" placeholder="168" value={h} onChange={e => setH(e.target.value)} /></label>
          <label className="field"><span>Nacimiento</span><input className="input" type="date" value={b} max={todayISO()} onChange={e => setB(e.target.value)} /></label>
        </div>
        <div className="seg-row">
          {[['h', 'Hombre'], ['m', 'Mujer']].map(([v, l]) => <button key={v} className={`chip ${sex === v ? 'on' : ''}`} onClick={() => setSex(v)}>{l}</button>)}
        </div>
        <div className="muted small">El peso se toma del último registro de esta pantalla.</div>
        <button className="btn btn-primary btn-block" onClick={save}>Guardar</button>
      </div>
    </Sheet>
  );
}
