// FitLog service worker: red primero con límite de 3 s (con mala cobertura abre la copia guardada)
const CACHE = 'fitlog-mxx7hw3o';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // El programa siempre de la red; la app ya guarda el último en sus datos
  if (url.pathname.endsWith('/programa.json')) return;
  const key = url.search ? new Request(url.origin + url.pathname) : req;
  const net = fetch(req, { cache: 'no-store' }).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  });
  const cached = () => caches.match(key).then(r => r || caches.match('./index.html') || caches.match('./'));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const t = setTimeout(() => cached().then(r => { if (r && !done) { done = true; resolve(r); } }), 3000);
    net.then(r => { if (!done) { done = true; clearTimeout(t); resolve(r); } })
       .catch(() => cached().then(r => { if (!done) { done = true; clearTimeout(t); resolve(r || Response.error()); } }));
  }));
});
