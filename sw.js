// Зберігає всю гру на пристрої, щоб вона відкривалася без інтернету.
// Після будь-якої зміни у файлах гри збільш номер версії, інакше гравці бачитимуть стару.
const VERSION = 1;
const PREFIX = 'perehony-kotykiv-', CACHE = PREFIX + VERSION;
const FILES = ['./', 'manifest.webmanifest', 'lib/three.min.js', 'js/art.js', 'js/world.js', 'js/audio.js', 'js/game.js', 'js/install.js',
  'fonts/shantell-cyrillic.woff2', 'fonts/shantell-latin.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // на тій самій адресі github.io можуть жити інші сайти, тож чіпаємо лише свої кеші
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
