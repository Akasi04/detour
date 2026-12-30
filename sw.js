// Makes Mossway open instantly and work with a weak or no signal.
// Every file of the app is saved on the phone as one complete version and served from there.
// A release changes V below; the phone then downloads the whole new version in the background,
// swaps to it in one go, and the app reloads into it at start-up (see app.js). Page and code
// therefore always come from the same version.
// RELEASE RULE: change V on every deploy, or phones keep the old version.
// Map tiles, map data and weather are not handled here; they always come from the network.
const V = 'detour-v18';
const SHELL = ['./', 'index.html', 'app.css', 'js/app.js', 'js/osm.js', 'js/services.js', 'js/basemap.js', 'js/extras.js', 'privacy.html', 'terms.html', 'legal.css', 'vendor/maplibre/maplibre-gl.js', 'vendor/maplibre/maplibre-gl.css', 'vendor/maplibre/leaflet-maplibre-gl.js', 'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'vendor/fonts/nunito-latin-wght-normal.woff2', 'vendor/fonts/nunito-latin-ext-wght-normal.woff2', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png'];
self.addEventListener('install', (e) => {
  // cache: 'reload' so the new version is fetched fresh, never from the browser's HTTP cache
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });

self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then((c) => c.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) c.put(req, r.clone());
    return r;
  }).catch(() => (req.mode === 'navigate' ? c.match('index.html') : Response.error())))));
});
