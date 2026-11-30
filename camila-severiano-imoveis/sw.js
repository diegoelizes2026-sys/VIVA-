/* Service worker — Camila Severiano Imóveis
 * Páginas e arquivos do site: busca primeiro na internet (sempre a versão mais nova) e guarda uma cópia
 * para abrir mesmo com internet fraca ou sem sinal. Dados do Supabase (imóveis, leads, login) nunca
 * passam pelo cache. */
const VERSION = 'cs-v1';
const CORE = [
  './', 'index.html', 'admin.html', 'manifest.webmanifest', 'admin.webmanifest',
  'assets/css/site.css', 'assets/css/admin.css',
  'assets/js/config.js', 'assets/js/store.js', 'assets/js/site.js', 'assets/js/assistant.js', 'assets/js/admin.js', 'assets/js/pwa.js',
  'assets/img/logo.svg', 'assets/img/logo-light.svg', 'assets/img/logo-mark.svg', 'assets/img/favicon.svg',
  'assets/img/camila-retrato.jpg', 'assets/img/camila-avatar.jpg', 'assets/img/camila.jpg',
  'assets/icons/icon-192.png', 'assets/icons/crm-192.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.allSettled(CORE.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const STATIC_CDN = /^(https:\/\/fonts\.(googleapis|gstatic)\.com|https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@)/;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fontes e biblioteca do Supabase (versão fixa): cache primeiro
  if (STATIC_CDN.test(req.url)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  if (url.origin !== self.location.origin) return; // Supabase, YouTube etc.: direto da internet

  // Arquivos do site: internet primeiro, cópia guardada como reserva
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => {
    if (hit) return hit;
    if (req.mode === 'navigate') return caches.match(url.pathname.endsWith('admin.html') ? 'admin.html' : 'index.html');
    return Response.error();
  })));
});
