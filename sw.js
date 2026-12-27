/* Keeps a copy of the page so that saved papers open without a connection. The newest version always wins when there is one. */
const NAME = 'lyuchang-1', here = new URL('./', location.href).href;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(here)) return;
  const key = q.mode === 'navigate' ? here : q.url;
  e.respondWith((async () => {
    const c = await caches.open(NAME), old = await c.match(key); if (old && /\/lib\//.test(q.url)) return old;
    try { const r = await fetch(q.mode === 'navigate' ? new Request(q.url, { cache: 'no-cache', credentials: 'same-origin' }) : q); if (r.ok && r.status === 200) c.put(key, r.clone()); return r; } catch (x) { if (old) return old; throw x; }
  })());
});
