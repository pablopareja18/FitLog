// Fotos de progreso en IndexedDB (no en localStorage: allí ocupan la cuota de los entrenos).
// En el estado solo queda { id, date }; la imagen vive en la base de datos 'fitlog' > 'photos'.
import { getState, setState } from './store.js';

const DB = 'fitlog', STORE = 'photos';
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
function tx(mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => res(req && req.result);
    t.onerror = () => rej(t.error);
  }));
}

export const putPhoto = (id, url) => tx('readwrite', s => s.put(url, id));
export const getPhoto = id => tx('readonly', s => s.get(id));
export const deletePhoto = id => tx('readwrite', s => s.delete(id));

// Pasa a IndexedDB las fotos que aún estén dentro del estado (versiones antiguas o una copia importada)
export async function migratePhotos() {
  const inline = (getState().photos || []).filter(p => p.url);
  if (!inline.length) return 0;
  for (const p of inline) await putPhoto(p.id, p.url);
  setState(x => ({ ...x, photos: x.photos.map(p => p.url ? { id: p.id, date: p.date } : p) }));
  return inline.length;
}

// Para exportar la copia de seguridad con las fotos dentro
export async function photosWithData() {
  const out = [];
  for (const p of getState().photos || []) {
    try { const url = p.url || await getPhoto(p.id); if (url) out.push({ id: p.id, date: p.date, url }); } catch (e) {}
  }
  return out;
}

// Pide al navegador que no borre los datos de la app si falta espacio
export function askPersistent() {
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
}
