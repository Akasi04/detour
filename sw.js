// Keeps the app quick to open and usable with a weak signal.
// - Libraries, fonts and icons (vendor/, icons/) rarely change: served straight from the phone.
//   A new version of the app (a new V below) fetches fresh copies.
// - The app's own files: fetched fresh, but if the network hasn't answered in 2.5 seconds the
//   saved copy is used, so a poor signal never leaves you staring at a blank screen.
// Map tiles, map data and weather are not handled here; they always come from the network.
const V = 'detour-v12';
const SHELL = ['./', 'index.html', 'app.css', 'js/app.js', 'js/osm.js', 'js/services.js', 'js/basemap.js', 'js/extras.js', 'privacy.html', 'terms.html', 'legal.css', 'vendor/maplibre/maplibre-gl.js', 'vendor/maplibre/maplibre-gl.css', 'vendor/maplibre/leaflet-maplibre-gl.js', 'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'vendor/fonts/nunito-latin-wght-normal.woff2', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });

const save = (req, r) => { if (r && r.ok) { const copy = r.clone(); caches.open(V).then((c) => c.put(req, copy)); } return r; };
self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  const path = u.pathname;
  if (/\/(vendor|icons)\//.test(path)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => save(req, r))));
    return;
  }
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const fallback = () => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
    const timer = setTimeout(() => fallback().then((hit) => { if (hit && !done) { done = true; resolve(hit); } }), 2500);
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then((r) => { save(req, r); if (!done) { done = true; clearTimeout(timer); resolve(r); } })
      .catch(() => fallback().then((hit) => { if (!done) { done = true; clearTimeout(timer); resolve(hit || Response.error()); } }));
  }));
});
