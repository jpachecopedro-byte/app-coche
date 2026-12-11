/* Mi garaje: funciona sin conexión y se actualiza sola.
   Cada vez que abres la app con internet, descarga la última versión publicada;
   sin internet, usa la copia guardada. Al publicar cambios, sube también APP_VERSION en js/main.js. */
const CACHE = 'mi-garaje';
const SHELL = ['./', 'index.html', 'style.css', 'js/core.js', 'js/ui.js', 'js/report.js', 'js/forms.js', 'js/sync.js', 'js/extra.js', 'js/main.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(r => { clearTimeout(t); res(r); }, err => { clearTimeout(t); rej(err); }); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/googleapis\.com$|accounts\.google\.com$/.test(u.hostname) && !/fonts\.googleapis\.com$/.test(u.hostname)) return;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !font) return;
  if (font) { // las fuentes no cambian: primero la copia
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; })));
    return;
  }
  // archivos de la app: primero internet (para tener siempre la última versión), si no hay, la copia
  e.respondWith(withTimeout(fetch(e.request, { cache: 'no-cache' }), 4000).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
});
self.addEventListener('periodicsync', e => { if (e.tag === 'avisos') e.waitUntil(checkAvisos()); });
async function checkAvisos() {
  try {
    importScripts('js/core.js');
    await Store.open();
    S = await loadState(); if (!S) return;
    const sent = new Set((await Store.get('kv', 'notified')) || []);
    for (const a of dueAlerts().filter(x => !sent.has(x.key)).slice(0, 6)) { await self.registration.showNotification(a.title, { body: a.body, tag: a.tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: './#avisos' } }); sent.add(a.key); }
    await Store.put('kv', 'notified', [...sent].slice(-400));
  } catch (err) { }
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs[0]; if (c) { c.focus(); return c.navigate ? c.navigate(e.notification.data?.url || './') : null; } return self.clients.openWindow(e.notification.data?.url || './'); }));
});
