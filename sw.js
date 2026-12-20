// Network first for our own files, the cached copy when offline.
// Google sign-in and Drive calls go to other origins and are not touched.
const CACHE = 'kolong-saju-v19';
const SHELL = ['./', 'index.html', 'test.html', 'card.html', 'next.html', 'balance.html', 'island.html', 'js/island.js', 'js/island-texts.js', 'css/fun.css', 'js/play.js', 'js/card.js', 'js/card-art.js', 'js/posters.js', 'js/next.js', 'js/balance.js', 'js/balance-texts.js', 'js/fun-texts.js', 'js/odds.js', 'manifest.webmanifest', 'css/base.css', 'css/app.css', 'css/devnotes.css',
  'js/app.js', 'js/config.js', 'js/core.js', 'js/ui.js', 'js/store.js', 'js/drive.js', 'js/shell.js', 'js/bones.js', 'js/texts.js', 'js/reading.js', 'js/dev.js', 'js/devnotes-core.js', 'js/devnotes.js', 'js/saju.js',
  ...['front', 'main', 'main-hearts', 'love', 'curious', 'tired', 'lying', 'default', 'surprised'].map(n => `sprites/${n}.webp`),
  'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE.replace(/\d+$/, '')) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request)
    .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
