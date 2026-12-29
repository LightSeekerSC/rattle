// Makes the app open and play without a signal.
const VERSION = 'rattle-app-1'; // the number must match APP in app.js; bump both on every change
const SHELL = ['./', 'styles.css', 'app.js', 'words.js', 'words.txt', 'board.js', 'game.js', 'coach.js', 'store.js', 'manifest.webmanifest', 'licenses.txt',
  'fonts/atkinson.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Other apps on the same github.io address keep their files here too, so only touch our own.
  for (const k of await caches.keys()) if (k.startsWith('rattle-app-') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
// A new version waits until every window is closed, unless the person taps Update.
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => (await (await caches.open(VERSION)).match(e.request.mode === 'navigate' && !e.request.url.endsWith('.txt') ? './' : e.request, { ignoreSearch: true })) ?? fetch(e.request))());
});
