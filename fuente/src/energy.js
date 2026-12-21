// Gasto energético aproximado.
// - Basal: ecuación de Mifflin-St Jeor con peso, altura, edad y sexo.
// - Fuerza: MET 5 (entreno de pesas con descansos) × kg × horas, restando 1 MET (el basal ya se cuenta aparte).
// - Montaña: las kcal del reloj si se importan; si no, MET 8,5 en trail y 6 en ruta, más un extra por desnivel.
import { todayISO, toISO, addDays } from './utils.js';

export function bodyKg(s) {
  const b = [...(s.bodyLog || [])].sort((a, c) => a.date.localeCompare(c.date));
  return b.length ? b[b.length - 1].weight : null;
}

export function ageOn(birth, date = todayISO()) {
  if (!birth) return null;
  const [y, m, d] = birth.split('-').map(Number), [Y, M, D] = date.split('-').map(Number);
  return Y - y - ((M < m || (M === m && D < d)) ? 1 : 0);
}

export function bmr(s) {
  const p = (s.settings && s.settings.body) || {};
  const kg = bodyKg(s), age = ageOn(p.birth);
  if (!kg || !p.heightCm || !age || !p.sex) return null;
  return Math.round(10 * kg + 6.25 * p.heightCm - 5 * age + (p.sex === 'm' ? -161 : 5));
}

const roundK = v => Math.round(v / 5) * 5;

// { kcal, est } — est: true si es estimado
export function workoutKcal(w, s) {
  if (w.kcal) return { kcal: w.kcal, est: false };
  const kg = bodyKg(s);
  if (!kg) return null;
  const sets = w.exercises.reduce((a, e) => a + e.sets.length, 0);
  const h = w.duration ? Math.min(w.duration, 3 * 3600) / 3600 : sets * 2.5 / 60;
  if (!h) return null;
  return { kcal: roundK((5 - 1) * kg * h), est: true };
}

export function activityKcal(a, s) {
  if (a.kcal) return { kcal: a.kcal, est: false };
  const kg = bodyKg(s);
  const h = (a.moving || a.duration || 0) / 3600;
  if (!kg || !h) return null;
  const met = a.type === 'trail' ? 8.5 : 6;
  const climb = (a.gain || 0) * kg * 9.81 / 4184 / 0.22; // trabajo para subir el desnivel con ~22 % de eficiencia
  return { kcal: roundK((met - 1) * kg * h * 0.85 + climb), est: true };
}

// Ejercicio de los últimos n días (fuerza + montaña), en kcal por día de media
export function exerciseLastDays(s, n = 7) {
  const from = toISO(addDays(new Date(), -(n - 1)));
  let tot = 0;
  (s.workouts || []).filter(w => w.date >= from).forEach(w => { const k = workoutKcal(w, s); if (k) tot += k.kcal; });
  (s.activities || []).filter(a => a.date >= from).forEach(a => { const k = activityKcal(a, s); if (k) tot += k.kcal; });
  return { total: Math.round(tot), perDay: Math.round(tot / n) };
}

export const kcalText = k => k ? `${k.est ? '≈' : ''}${k.kcal} kcal` : null;
