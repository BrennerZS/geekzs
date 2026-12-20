/* Service worker do GeekZS: guarda só os arquivos do site (para abrir mais rápido e instalar como app).
   Nunca guarda /api: conversas, contas e arena sempre vêm do servidor. */
const V = 'gz-shell-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((ch) => ch.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then((m) => m || new Response('Sem conexão. Abra o GeekZS de novo quando a internet voltar.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }))));
});
