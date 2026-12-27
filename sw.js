// A stored copy of the app, so that it opens fast. Using it needs a connection (js/gate.js). Bump V whenever a file changes, and the first entry of js/news.js with it.
const V = 'notemate-4.3', FILES = ['./', 'index.html', 'css/app.css', ...['main', 'store', 'editor', 'ink', 'commands', 'claude', 'chat', 'md', 'pictures', 'handmade', 'summary', 'preview', 'config', 'sync', 'drive', 'gate', 'pdfs', 'find', 'space', 'tex', 'news', 'lang', 'en', 'rows', 'files', 'ui', 'colors', 'wheel', 'covers', 'talks', 'chatlist', 'usage', 'study', 'fonts', 'papers', 'paperpick', 'looks', 'drag', 'home', 'pagelist', 'go', 'anim', 'viewer', 'design', 'guard', 'tidy', 'steps', 'cover', 'formula', 'flow', 'stickers', 'stickers2', 'styles', 'goods', 'shop'].map(f => `js/${f}.js`), ...['freehand', 'anthropic', 'supabase', 'pdf', 'pdf.worker'].map(f => `vendor/${f}.js`), 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && /^(claudenote|notemate)-/.test(x)).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(caches.open('fonts').then(async c => await c.match(e.request) || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; })));
});
