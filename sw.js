/* Service worker : l'appli s'ouvre et fonctionne sans réseau (vestiaire, car).
   Les fichiers de l'appli sont gardés en cache ; à chaque nouvelle version, changer VERSION.
   Mise en ligne : les réponses envoyées sans réseau seront mises en file et envoyées au Google Sheet dès que ça capte. */
const VERSION = 'f18-v0.7.5';
const FICHIERS = [
  './', './index.html', './app.css', './manifest.webmanifest',
  './logo-srr.jpg', './coq-pole.png', './regles-affiche.png', './icone-192.png', './icone-512.png',
  './js/logo.js', './js/coq.js', './js/poings.js', './js/photos-trame.js', './js/regles.js', './js/planif.js',
  './js/config.js', './js/ui.js', './js/api.js', './js/demo.js', './js/store.js', './js/charts.js', './js/render.js', './js/schema.js',
  './js/joueuse.js', './js/staff.js', './js/main.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Réseau d'abord (pour avoir la dernière version), le cache si pas de réseau */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then((r) => { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copie)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
});
