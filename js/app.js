import * as O from './osm.js';
import * as S from './services.js';
import { addBasemap } from './basemap.js';
import * as X from './extras.js';

const L = window.L;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* ---------- region and units: UK, US, Canada and elsewhere ---------- */
// Where you are decides the emergency number and local wording; the phone's language is the fallback.
const LANG_REG = (navigator.language || 'en-GB').split('-')[1] || 'GB';
let regionPt = null;
function region() {
  const p = regionPt;
  if (p && p.lat != null) {
    if (p.lat >= 49.8 && p.lat <= 61 && p.lon >= -8.7 && p.lon <= 1.9) return 'GB';
    if (p.lon < -52 && p.lon > -170 && p.lat > 14 && p.lat < 84) return p.lat >= 49 || LANG_REG === 'CA' ? 'CA' : 'US';
    return 'XX';
  }
  return ['GB', 'US', 'CA'].includes(LANG_REG) ? LANG_REG : 'XX';
}
const EMERG = {
  GB: { n: '999', also: '112 also works.', mute: "If you can't speak, stay on the line and press 55 when asked.", water: 'coastguard', strays: "the council's dog warden and local vets" },
  US: { n: '911', also: '', mute: "If you can't speak, stay on the line so they can try to find you. In many areas you can also text 911.", water: 'Coast Guard', strays: 'local animal control, shelters and vets' },
  CA: { n: '911', also: '', mute: "If you can't speak, stay on the line so they can try to find you. In some areas you can also text 911.", water: 'Coast Guard', strays: 'local animal services, shelters and vets' },
  XX: { n: '112', also: 'If 112 does not work here, use the local emergency number.', mute: "If you can't speak, stay on the line.", water: 'coastguard', strays: 'local animal services and vets' },
};
const em = () => EMERG[region()];
// Units: miles and °F in the US by default, kilometres and °C elsewhere; changeable in You.
const imperial = () => { const u = store.get('units', 'auto'); return u === 'auto' ? region() === 'US' : u === 'imperial'; };
const tmp = (c) => (imperial() ? Math.round((c * 9) / 5 + 32) + '°F' : c + '°C');
const gustTxt = (mph) => (region() === 'GB' || region() === 'US' || imperial() ? mph + ' mph' : Math.round(mph * 1.609) + ' km/h');
const km = (m) => (imperial() ? (m / 1609.344).toFixed(1).replace(/\.0$/, '') + ' mi' : (m / 1000).toFixed(1).replace(/\.0$/, '') + ' km');
const mins = (m) => Math.max(1, Math.round((m / 1000) * 12.5)); // 4.8 km/h
const LOC = () => (region() === 'US' ? 'en-US' : region() === 'CA' ? 'en-CA' : 'en-GB');
const hm = (d) => d.toLocaleTimeString(LOC(), { hour: 'numeric', minute: '2-digit' });
const dstr = (d) => (imperial() ? (d >= 161 ? km(d) : Math.max(30, Math.round((d * 3.281) / 10) * 10) + ' ft') : d >= 1000 ? km(d) : Math.max(10, Math.round(d / 10) * 10) + ' m');
const P = (v) => Math.round(v * 100) + '%';
const tick = () => new Promise((r) => { let d = false; const go = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 80); }); // let the screen update before heavy work
const lcFirst = (s) => s[0].toLowerCase() + s.slice(1);
const andList = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const ico = (d, extra = '') => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"${extra}>${d}</svg>`;
const ICON = {
  clock: ico('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  leaf: ico('<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/>'),
  up: ico('<path d="M3 19l6-9 4 5 3-4 5 8z"/>'),
  lamp: ico('<path d="M9 21h6M12 17v4M8 9a4 4 0 1 1 8 0c0 3-2 4-2 8h-4c0-4-2-5-2-8z"/>'),
  comp: ico('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  sun: ico('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  cloud: ico('<path d="M7 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.4 1.5A3.3 3.3 0 0 1 17.5 18z"/>'),
  pin: ico('<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
  shield: ico('<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>'),
  warn: ico('<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17v.01"/>'),
  home: ico('<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>'),
  phone: ico('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'),
  cross: ico('<circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="2"/>'),
  plus: ico('<path d="M12 5v14M5 12h14"/>'),
  search: ico('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'),
  share: ico('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/>'),
  save: ico('<path d="M6 3h12v18l-6-4-6 4z"/>'),
  file: ico('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>'),
  check: ico('<path d="M5 12l4.5 4.5L19 7"/>'),
  paw: ico('<circle cx="7" cy="10" r="1.8"/><circle cx="11" cy="6.5" r="1.8"/><circle cx="16" cy="7.5" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/><path d="M9 19c-2 0-2.5-2-1.2-3.6 1.4-1.8 2.4-3.4 4.4-3.4s3.2 1.6 4.4 3.4C17.8 17 17 19 15 19c-1.3 0-2-.6-3-.6s-1.7.6-3 .6z"/>'),
  drop: ico('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'),
  bin: ico('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
  trash: ico('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
};
const HAZ_TYPES = ['Path closed', 'Flooded', 'No pavement', 'Unsafe at night', 'Overgrown', 'Icy', 'Livestock in field', 'Aggressive dog', 'Broken glass'];
const HAZ_BLOCK = new Set(['Path closed', 'Flooded', 'No pavement']);

/* ---------- state ---------- */
const store = S.store;
let settings = store.get('settings', null); // {voice, keep}
const S0 = () => settings || { voice: true, keep: 30 };
let home = store.get('home', null);
let hazards = store.get('hazards', []).filter((h) => Date.now() - h.t < 30 * 864e5);
let walked = new Map(store.get('walked', [])); // osmKey -> [lat1,lon1,lat2,lon2,len]
let hist = store.get('history', []);
let saved = store.get('saved', []);
let weeks = store.get('weeks', {});
let goal = store.get('goal', 3);
let graph = null, area = null, comp = null, startNode = -1;
let here = null, wx = null;
let start = { kind: 'gps', name: 'your location' };
let vias = [];
const prefs = { scenic: true, dog: false, fresh: true, quiet: false, lit: false, flat: false };
let dog = store.get('dog', { name: '', sensitive: false }); // sensitive: flat-faced, old, young or thick-coated, so heat matters sooner
const hotLimit = () => (dog.sensitive ? 20 : 25);
const dogName = () => (dog.name ? esc(dog.name) : 'your dog');
let mystery = false, autoLit = false;
let D = 3000, mode = 'd', seed = Math.floor(Math.random() * 1e6), cur = null, prevRoutes = [], planTok = 0;
let nav = null, pick = null, wakeLock = null;

const walkedSet = () => new Set(walked.keys());
const hazMap = () => new Map(hazards.map((h) => [h.ok, h.type]));
const hazSets = () => ({ block: new Set(hazards.filter((h) => HAZ_BLOCK.has(h.type)).map((h) => h.ok)), soft: new Set(hazards.filter((h) => !HAZ_BLOCK.has(h.type)).map((h) => h.ok)) });

/* ---------- map ---------- */
const map = L.map('map', { zoomControl: false, attributionControl: true }).setView(home ? [home.lat, home.lon] : [54.0, -2.5], home ? 15 : 6);
addBasemap(map);
const lay = { walked: L.layerGroup().addTo(map), haz: L.layerGroup().addTo(map), route: L.layerGroup().addTo(map), marks: L.layerGroup().addTo(map), me: L.layerGroup().addTo(map) };
const ll = (p) => [p.lat, p.lon];
const nodeLL = (i) => ll(graph.nodes[i]);
const label = (latlng, text) => L.tooltip({ permanent: true, direction: 'top', className: 'lbl', offset: [0, -8] }).setLatLng(latlng).setContent(esc([...String(text)].length > 26 ? [...String(text)].slice(0, 25).join('') + '…' : text));
const hzIcon = L.divIcon({ className: 'hzi', iconSize: [26, 26], html: '<svg viewBox="0 0 24 24"><path d="M12 2.5l10.5 18.5H1.5z" fill="#f2a33a" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 9v5M12 17.2v.01" stroke="#3a2100" stroke-width="2.2" stroke-linecap="round"/></svg>' });

function drawWalked() {
  lay.walked.clearLayers();
  const segs = [...walked.values()].map((v) => [[v[0], v[1]], [v[2], v[3]]]);
  if (segs.length) L.polyline(segs, { className: 'wkd', weight: 6, interactive: false }).addTo(lay.walked);
}
function drawHazards() {
  lay.haz.clearLayers();
  for (const h of hazards) L.marker([h.lat, h.lon], { icon: hzIcon, title: h.type, keyboard: false }).bindTooltip(esc(h.type)).addTo(lay.haz);
}
function drawRoute(fit) {
  lay.route.clearLayers(); lay.marks.clearLayers();
  if (!cur || !graph) return;
  const pts = cur.path.map(nodeLL), hide = cur.mystery && !cur.revealed;
  if (!hide) {
    L.polyline(pts, { className: 'rtc', weight: 11, interactive: false, lineJoin: 'round' }).addTo(lay.route);
    L.polyline(pts, { className: 'rt', weight: 6, interactive: false, lineJoin: 'round' }).addTo(lay.route);
    if (cur.dark) {
      const segs = [];
      for (let q = 1; q < cur.path.length; q++) if (!O.isLit(O.E(graph, cur.path[q - 1], cur.path[q]))) segs.push([nodeLL(cur.path[q - 1]), nodeLL(cur.path[q])]);
      if (segs.length) L.polyline(segs, { className: 'unlit', weight: 3, dashArray: '1 9', lineCap: 'round', interactive: false }).addTo(lay.route);
    }
  }
  const s = nodeLL(cur.path[0]);
  L.circleMarker(s, { radius: 8, className: 'hm', interactive: false }).addTo(lay.marks);
  label(s, cur.headingHome ? (cur.from.kind === 'home' ? 'Home' : 'Start') : 'Start').addTo(lay.marks);
  if (cur.pois && !hide) {
    const nm = { water: 'Drinking water', bin: 'Dog bin', park: 'Dog park' };
    for (const k of ['park', 'water', 'bin']) for (const p of cur.pois[k]) L.circleMarker([p.lat, p.lon], { radius: k === 'park' ? 8 : 6, className: 'poi-' + k, keyboard: false }).bindTooltip(esc(p.name || nm[k])).addTo(lay.marks);
  }
  for (const v of cur.vias || []) { L.circleMarker([v.lat, v.lon], { radius: 7, className: 'via', interactive: false }).addTo(lay.marks); label([v.lat, v.lon], v.name).addTo(lay.marks); }
  if (fit) {
    const top = ($('#rcard').hidden ? $('#wcard').offsetHeight : $('#rcard').offsetHeight) + 90;
    const o = { paddingTopLeft: [24, top], paddingBottomRight: [70, isFull() ? $('#fullbar').offsetHeight + 130 : 30], maxZoom: 17 };
    if (calm() || hide || nav) { map.fitBounds(L.latLngBounds(pts), o); return; }
    // hide the line, glide the camera over, then draw the line once the view has settled
    const box = map.getContainer(); box.classList.add('drawing');
    let went = false; const go = () => { if (went) return; went = true; drawOn(); };
    map.once('moveend', () => setTimeout(go, 30)); setTimeout(go, 1100);
    map.flyToBounds(L.latLngBounds(pts), { ...o, duration: 0.7, easeLinearity: 0.2 });
  }
}
// Motion: honour the phone's Reduce Motion setting everywhere.
const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
// The route line draws itself from the start, like a pen on paper.
function drawOn() {
  const box = map.getContainer();
  if (calm()) { box.classList.remove('drawing'); return; }
  requestAnimationFrame(() => {
    const el = box.querySelector('.leaflet-overlay-pane path.rt'), cs = box.querySelector('.leaflet-overlay-pane path.rtc');
    if (!el || !el.getTotalLength) { box.classList.remove('drawing'); return; }
    const len = el.getTotalLength();
    for (const p of [el, cs]) { if (!p) continue; p.style.transition = 'none'; p.style.strokeDasharray = len; p.style.strokeDashoffset = len; }
    el.getBoundingClientRect(); box.classList.remove('drawing');
    requestAnimationFrame(() => {
      for (const p of [el, cs]) { if (!p) continue; p.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.45,.05,.25,1)'; p.style.strokeDashoffset = 0; }
      setTimeout(() => { for (const p of [el, cs]) { if (p) { p.style.transition = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; } } }, 1200);
    });
  });
}
// iPhone Safari only shows a button's pressed state (:active) if the page listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true });
// Segmented switches: a thumb slides under the chosen option and springs into place.
const segRO = new ResizeObserver((es) => es.forEach((e) => placeThumb(e.target, true)));
function placeThumb(seg, instant) {
  const on = seg.querySelector('[aria-pressed="true"]');
  if (!on || !seg.offsetWidth) return;
  if (!seg.classList.contains('seg-on')) { instant = true; seg.classList.add('seg-on'); segRO.observe(seg); }
  if (instant) seg.classList.add('seg-now');
  seg.style.setProperty('--sx', on.offsetLeft + 'px'); seg.style.setProperty('--sw', on.offsetWidth + 'px'); seg.style.setProperty('--so', 1);
  if (instant) requestAnimationFrame(() => requestAnimationFrame(() => seg.classList.remove('seg-now')));
}
new MutationObserver((ms) => {
  const segs = new Set();
  for (const m of ms) {
    if (m.type === 'attributes') { const g = m.target.closest && m.target.closest('.seg'); if (g) segs.add(g); }
    else for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches('.seg')) segs.add(n); n.querySelectorAll && n.querySelectorAll('.seg').forEach((g) => segs.add(g)); }
  }
  segs.forEach((g) => placeThumb(g));
}).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] });
requestAnimationFrame(() => document.querySelectorAll('.seg').forEach((g) => placeThumb(g, true)));
// Numbers count up to their value.
function countUp(root) {
  if (calm()) return;
  for (const el of root.querySelectorAll('[data-count]')) {
    const to = parseFloat(el.dataset.count), fmt = el.dataset.fmt, t0 = performance.now(), dur = 700;
    if (!(to > 0)) continue;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = fmt === 'km' ? km(v) : Math.round(v); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}
/* ---------- you on the map: a dot, or an arrow once Mossway knows which way you're heading ---------- */
let meMark = null, accMark = null, meRot = null;
const ME_HTML = '<div class="mearr"><svg viewBox="0 0 40 40" aria-hidden="true"><circle class="me-pulse" cx="20" cy="20" r="9"/><circle class="me-halo" cx="20" cy="20" r="17"/><path class="me-arrow" d="M20 6l10.5 25L20 25.5 9.5 31z"/><circle class="me-dot" cx="20" cy="20" r="8"/></svg></div>';
const bearing = (a, b) => { const R = Math.PI / 180, y = Math.sin((b.lon - a.lon) * R) * Math.cos(b.lat * R), x = Math.cos(a.lat * R) * Math.sin(b.lat * R) - Math.sin(a.lat * R) * Math.cos(b.lat * R) * Math.cos((b.lon - a.lon) * R); return ((Math.atan2(y, x) / R) + 360) % 360; };
// Where you're heading: GPS course while you're moving, else the compass, else the way you last moved.
const head = { gps: null, gpsT: 0, compass: null, compassT: 0, moved: null, last: null };
function headingNow() {
  const now = Date.now();
  if (head.gps != null && now - head.gpsT < 5000) return head.gps;
  if (head.compass != null && now - head.compassT < 3000) return head.compass;
  if (head.moved != null && head.last && now - head.last.t < 20000) return head.moved;
  return null;
}
function noteMove(p) {
  if (Number.isFinite(p.heading) && (p.speed ?? 0) > 0.6) { head.gps = p.heading; head.gpsT = Date.now(); }
  if (!head.last || O.hav(head.last, p) >= 8) { if (head.last) head.moved = bearing(head.last, p); head.last = { lat: p.lat, lon: p.lon, t: Date.now() }; }
}
let compassOn = false;
function onCompass(e) {
  let h = null;
  if (Number.isFinite(e.webkitCompassHeading)) h = e.webkitCompassHeading; // iPhone
  else if (e.absolute && Number.isFinite(e.alpha)) h = 360 - e.alpha; // Android
  if (h == null) return;
  const so = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  head.compass = (h + so + 360) % 360; head.compassT = Date.now();
  if (meMark) turnMe();
}
// iPhone only shows the compass after a tap, so this is called from button presses.
function askCompass() {
  if (compassOn) return;
  const DOE = window.DeviceOrientationEvent;
  const listen = () => { compassOn = true; window.addEventListener('deviceorientationabsolute', onCompass); window.addEventListener('deviceorientation', onCompass); };
  if (DOE && typeof DOE.requestPermission === 'function') DOE.requestPermission().then((r) => { if (r === 'granted') listen(); }).catch(() => {});
  else if (DOE) listen();
}
function turnMe() {
  const h = headingNow(), el = meMark && meMark.getElement();
  if (!el) return;
  const box = el.firstChild;
  if (h == null) { box.classList.remove('dir'); return; }
  // turn the short way round, so 350° to 10° doesn't spin the whole way back
  meRot = meRot == null ? h : meRot + ((((h - meRot) % 360) + 540) % 360) - 180;
  box.classList.add('dir'); box.style.transform = `rotate(${meRot.toFixed(1)}deg)`;
}
function drawMe() { if (here) drawMeAt(here); else if (meMark) { lay.me.clearLayers(); meMark = null; } }
function drawMeAt(here) {
  if (!meMark) {
    accMark = L.circle(ll(here), { radius: here.acc || 20, className: 'acc', interactive: false }).addTo(lay.me);
    meMark = L.marker(ll(here), { icon: L.divIcon({ className: 'me-ic', html: ME_HTML, iconSize: [40, 40] }), interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(lay.me);
  }
  meMark.setLatLng(ll(here)); accMark.setLatLng(ll(here)).setRadius(Math.min(here.acc || 20, 200));
  turnMe();
}

/* ---------- status, sheets, toasts ---------- */
function busy(text) { const el = $('#status'); el.hidden = false; el.innerHTML = `<div class="spin"></div><span>${esc(text)}</span>`; }
function idle() { $('#status').hidden = true; }
function fail(title, text, buttons = []) {
  const el = $('#status'); el.hidden = false;
  el.innerHTML = `<span>${esc(title)}</span><p>${esc(text)}</p>${buttons.length ? `<div class="row2">${buttons.map((b, i) => `<button class="btn${i ? '' : ' go'}" data-b="${i}">${esc(b[0])}</button>`).join('')}</div>` : ''}`;
  $$('#status [data-b]').forEach((b) => (b.onclick = () => { idle(); buttons[+b.dataset.b][1](); }));
}
let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3000); }
let sheetHist = false, sheetClosable = true, ownBack = false, sheetFrom = null;
function openSheet(html, { closable = true } = {}) {
  if ($('#sheet').hidden) sheetFrom = document.activeElement;
  if (!sheetHist) { history.pushState({ detour: 'sheet' }, ''); sheetHist = true; }
  sheetClosable = closable;
  clearTimeout(closeT); $('#sheet').classList.remove('out'); $('#scrim').classList.remove('out');
  $('#sc').innerHTML = html; $('#sheet').hidden = false; $('#scrim').hidden = false; $('#sx').hidden = !closable;
  const h = $('#sc h2'); $('#sheet').setAttribute('aria-label', h ? h.textContent : 'Details');
  $('#sheet').scrollTop = 0; $('#sheet').focus();
  $$('#sc [data-close]').forEach((b) => (b.onclick = closeSheet));
}
// VoiceOver: read out a new direction or warning once, without repeating the distance every second.
function announce(text, urgent) {
  const el = $(urgent ? '#sra' : '#srp');
  el.textContent = '';
  setTimeout(() => { el.textContent = text; }, 60);
}
let closeT = 0;
function closeSheet(fromBack) {
  const sh = $('#sheet'), sc = $('#scrim');
  if (sheetFrom && document.contains(sheetFrom) && sheetFrom.offsetParent) { try { sheetFrom.focus({ preventScroll: true }); } catch {} } sheetFrom = null;
  if (calm() || sh.hidden) { sh.hidden = true; sc.hidden = true; }
  else { sh.classList.add('out'); sc.classList.add('out'); clearTimeout(closeT); closeT = setTimeout(() => { sh.hidden = true; sc.hidden = true; sh.classList.remove('out'); sc.classList.remove('out'); }, 230); }
  if (sheetHist && fromBack !== true) { sheetHist = false; ownBack = true; history.back(); } else sheetHist = false;
}
// Android back button and back swipes: close what's open instead of leaving the app, and never end a walk by accident.
window.addEventListener('popstate', () => {
  if (ownBack) { ownBack = false; return; } // our own tidy-up after closing a popup
  if (sheetHist) {
    if (sheetClosable && !$('#sheet').hidden) { closeSheet(true); return; }
    if (!$('#sheet').hidden) { history.pushState({ detour: 'sheet' }, ''); return; }
    sheetHist = false;
  }
  if (nav) { history.pushState({ detour: 'walk' }, ''); $('#stop').click(); return; }
  if (typeof isFull === 'function' && isFull()) { setFull(false); return; }
  if ($('#v-walk').hidden) show('walk');
});
$('#sx').onclick = closeSheet;
$('#scrim').onclick = () => { if (!$('#sx').hidden) closeSheet(); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden && !$('#sx').hidden) closeSheet(); });
// Tab and Shift+Tab stay inside an open popup, as they do in native dialogs.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || $('#sheet').hidden) return;
  const f = [...$('#sheet').querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === $('#sheet'))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
async function shareOrCopy(text, title) {
  if (navigator.share) { try { await navigator.share({ title, text }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  try { await navigator.clipboard.writeText(text); toast('Copied. Paste it into a message'); return true; } catch { toast('Select the text to copy it'); return false; }
}

/* ---------- location ---------- */
function locate() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('This browser has no location'));
    navigator.geolocation.getCurrentPosition((p) => { here = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; drawMe(); res(here); },
      (e) => rej(e), { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
  });
}
function locFail(e) {
  const denied = e && e.code === 1;
  fail(denied ? 'Location is turned off for Mossway' : "Couldn't find where you are",
    denied ? 'Allow location for this site in your browser settings, or choose a place to start from.' : 'Check location is on and try again, or choose a place to start from.',
    [['Choose a place', openStart], ['Try again', () => useGps()]]);
}
async function useGps() {
  busy('Finding where you are…');
  try { await locate(); setStart({ kind: 'gps', name: 'your location', lat: here.lat, lon: here.lon }); }
  catch (e) { locFail(e); }
}
$('#locbtn').onclick = async () => {
  askCompass();
  try { await locate(); map.setView(ll(here), Math.max(map.getZoom(), 16)); } catch (e) { toast(e.code === 1 ? 'Location is turned off for Mossway' : "Couldn't find where you are"); }
};

/* ---------- weather and light ---------- */
const sunToday = () => {
  const d = wx && wx.days.find((x) => x.rise.toDateString() === new Date().toDateString());
  return d || S.sunCalc(start.lat ?? 51.5, start.lon ?? -0.1);
};
const darkAt = (t) => { const s = sunToday(); return t < s.rise || t > s.set; };
const darkFor = (len) => darkAt(new Date()) || darkAt(new Date(Date.now() + mins(len) * 6e4));
const wxWin = (len) => (wx ? S.wxWindow(wx, mins(len)) : null);
async function ensureWeather(p) { try { wx = await S.weather(p.lat, p.lon); } catch { /* keep going without weather */ } }

/* ---------- planning ---------- */
// How far from the start a loop of `len` metres can reach, with room for detours.
const reach = (len) => Math.min(4800, len * 0.38 + 350);
async function ensureGraph(c, len) {
  const need = reach(len);
  if (graph && area && O.hav(area, c) + need <= area.r) return;
  const hit = S.areas.find(c, need);
  if (hit) {
    busy('Opening the map…'); await tick();
    const data = await S.areas.get(hit.k);
    if (data) { const g = O.buildGraph(data); if (g.nodes.length >= 20) { graph = g; area = { lat: hit.lat, lon: hit.lon, r: hit.r }; return; } }
  }
  busy(graph ? 'Loading more streets…' : 'Loading streets and footpaths near you…');
  const r = need + 250, data = await O.fetchArea(c.lat, c.lon, r);
  busy('Getting the map ready…'); await tick();
  const g = O.buildGraph(data);
  if (g.nodes.length < 20) throw new Error('There are hardly any streets or paths mapped here.');
  graph = g; area = { lat: c.lat, lon: c.lon, r };
  S.areas.put(c, r, data);
}
let lastImp = null;
function setStart(s) {
  start = s; if (s.lat != null) regionPt = { lat: s.lat, lon: s.lon };
  // once we know the country, show the right units (miles in the US)
  if (lastImp !== imperial()) { const first = lastImp === null && !store.get('dist', null); lastImp = imperial(); if (first) D = imperial() ? 2 * 1609.344 : 3000; if (mode === 'd') distSlider(); upd(); renderPicks(); }
  $('#fromv').textContent = s.kind === 'gps' ? 'your location' : s.name;
  prevRoutes = [];
  plan(false);
}
async function plan(fresh) {
  if (start.lat == null) return;
  const tok = ++planTok;
  const wxP = wx ? null : ensureWeather(start); // fetch weather while the map loads
  try { await ensureGraph(start, D); }
  catch (e) { if (tok === planTok) fail("Couldn't load the map here", (e.message || '') + ' Check your signal and try again.', [['Try again', () => plan(fresh)]]); return; }
  if (tok !== planTok) return;
  if (wxP) { if (!wx) busy('Checking the weather and daylight…'); await wxP; }
  if (tok !== planTok) return;
  const dark = darkFor(D);
  if (dark && !autoLit && !prefs.lit) { autoLit = true; prefs.lit = true; $('#prefs [data-p=lit]').setAttribute('aria-pressed', 'true'); toast("It's dark, so Well-lit is on"); }
  busy('Planning a loop…'); await tick();
  startNode = O.nearest(graph, start);
  if (O.hav(graph.nodes[startNode], start) > 250) { fail('No paths near this start', 'Pick a start point on a street or path.', [['Choose a place', openStart]]); return; }
  comp = O.component(graph, startNode);
  const w = wxWin(D), pr = { ...prefs, icy: !!(w && w.ice), wet: !!(w && (w.heavy || w.wet)), windy: !!(w && w.gust), hot: !!(prefs.dog && w && w.maxT >= hotLimit()) };
  const ctx = { walked: walkedSet(), ...hazSets() }, vs = vias.map((v) => O.nearest(graph, v, comp));
  const prev = fresh && cur && !cur.title ? cur.path.join(',') : '';
  const cands = [];
  for (let t = 0; t < 8 && cands.length < (prefs.flat ? 3 : 1); t++) {
    if (fresh || t > 0) seed = Math.floor(Math.random() * 1e6);
    const r = O.makeLoop(graph, startNode, D, pr, seed, ctx, vs, comp);
    if (!r || (prev && r.path.join(',') === prev)) continue;
    cands.push(r);
  }
  if (tok !== planTok) return;
  if (!cands.length) { fail("Couldn't make a loop from here", 'Try a different distance or start point.', [['Try again', () => plan(true)]]); return; }
  let best = cands[0], prof = null;
  if (cands.length > 1) {
    busy('Checking the hills…');
    const profs = await Promise.all(cands.map((c) => profile(c.path).catch(() => null)));
    let bi = 0;
    profs.forEach((p, i) => { if (p && (!profs[bi] || p.climb / cands[i].len < profs[bi].climb / cands[bi].len)) bi = i; });
    best = cands[bi]; prof = profs[bi];
  }
  if (tok !== planTok) return;
  if (fresh && cur && !cur.title) prevRoutes = [...prevRoutes, cur].slice(-10); else if (!fresh) prevRoutes = [];
  $('#undo').hidden = !prevRoutes.length;
  cur = { path: best.path, len: best.len, from: { ...start }, vias: vias.slice(), mystery, wx: w, dark, prof };
  idle(); render(true);
  if (!prof) { const c = cur; profile(c.path).then((p) => { c.prof = p; if (cur === c) { drawCard(); drawSum(); } }).catch(() => { c.prof = false; if (cur === c) drawSum(); }); }
}
async function profile(path) {
  const pts = O.samplePoints(graph, path, Math.max(12, Math.min(100, Math.round(O.plen(graph, path) / 40))));
  const hs = await S.heights(pts);
  let climb = 0; const steep = [];
  for (let i = 1; i < hs.length; i++) { const dh = hs[i] - hs[i - 1], dd = pts[i].d - pts[i - 1].d; if (dh > 0) climb += dh; if (dd > 0 && Math.abs(dh) / dd > 0.08) steep.push(i); }
  return { pts, hs, climb: Math.round(climb), steep, max: Math.round(Math.max(...hs)), min: Math.round(Math.min(...hs)) };
}
// Water, dog bins and dog parks within a short step of the route.
function routePois(path) {
  const out = { water: [], bin: [], park: [] };
  if (!graph.pois || !graph.pois.length) return out;
  const pts = path.filter((_, i) => i % 2 === 0 || i === path.length - 1).map((i) => graph.nodes[i]);
  for (const p of graph.pois) {
    if (p.type === 'water' && p.dog === 'no') continue;
    const lim = p.type === 'park' ? 250 : 60;
    if (pts.some((q) => Math.abs(q.lat - p.lat) < 0.004 && O.hav(q, p) < lim)) out[p.type].push(p);
  }
  return out;
}
function render(fit) {
  cur.st = O.stats(graph, cur.path, walkedSet());
  cur.pois = prefs.dog ? routePois(cur.path) : null;
  drawCard(); drawSum(); drawRoute(fit); drawFullbar();
}

/* ---------- route card and summary ---------- */
function fromLabel(s) { return s.kind === 'gps' ? 'your location' : s.kind === 'home' ? 'home' : s.kind === 'pin' ? 'your pin' : s.name; }
function wxText(w) {
  if (!w) return 'Weather unavailable right now';
  const n = w.now;
  return `${tmp(n.temp)}, ${S.wxWord(n.code)}${w.heavy ? ', heavy rain' : w.wet ? ', some rain' : ''}${w.gust ? `, gusts to ${gustTxt(w.gmax)}` : ''}${w.ice ? ', icy patches likely' : ''}`;
}
function drawCard() {
  const st = cur.st, hide = cur.mystery && !cur.revealed, home_ = cur.from.kind === 'home', s = sunToday(), now = new Date(), back = new Date(+now + mins(cur.len) * 6e4), by = home_ ? 'Back by' : 'Finish by';
  const darkNow = darkAt(now), darkBack = !darkNow && back > s.set, w = cur.wx;
  const sunTxt = darkNow ? `It's dark out. ${by} ${hm(back)}` : darkBack ? `${by} ${hm(back)}, after sunset at ${hm(s.set)}` : `${by} ${hm(back)}, before sunset at ${hm(s.set)}`;
  const climb = cur.prof ? `<span>${ICON.up}${cur.prof.climb} m up</span>` : '';
  const title = cur.title ? esc(cur.title) : `A ${km(cur.len)} ${hide ? 'mystery loop' : 'loop'} from ${esc(fromLabel(cur.from))}`;
  $('#rcard').hidden = !!nav;
  $('#rcard').innerHTML = `<h1>${title}</h1>${hide ? `<p class="rs">The route stays hidden. Mossway tells you each turn as you go.</p>` : `<p class="rs"><span>${ICON.clock}${mins(cur.len)} min</span>${climb}<span style="color:var(--gink)">${ICON.leaf}${P(st.green)} paths</span><span style="color:var(--rink)">${ICON.comp}${P(st.fresh)} new</span></p>${cur.pois ? `<p class="rs dogl"><span>${ICON.paw}With ${dogName()}</span><span>${ICON.drop}${cur.pois.water.length} water</span><span>${ICON.bin}${cur.pois.bin.length} dog bins</span>${st.stiles ? `<span class="w">${st.stiles} stile${st.stiles > 1 ? 's' : ''}</span>` : ''}${st.grids ? `<span class="w">${st.grids} cattle grid${st.grids > 1 ? 's' : ''}</span>` : ''}</p>` : ''}`}<p class="sun${darkNow || darkBack ? ' warn' : ''}">${ICON.sun}${sunTxt}</p><p class="sun${w && w.warn ? ' warn' : ''}">${ICON.cloud}${esc(wxText(w))}</p>`;
}
function drawSum() {
  const st = cur.st, hide = cur.mystery && !cur.revealed, w = cur.wx, dark = cur.dark;
  const hot = !!(cur.pois && w && w.maxT >= hotLimit());
  const bt = w && (w.warn || hot) && wx ? S.betterTime(wx, mins(cur.len), sunToday(), cur.pois ? hotLimit() : Infinity) : null;
  const adj = w ? [w.ice && 'avoids steps and goes easy on footpaths', (w.heavy || w.wet) && 'avoids muddy unpaved paths where it can', w.gust && 'keeps off open paths where it can'].filter(Boolean) : [];
  const steps = hide ? [] : O.directions(graph, cur.path, { darkAt: (d) => darkAt(new Date(Date.now() + mins(d) * 6e4)), hazards: hazMap(), back: cur.from.kind === 'home' ? 'Arrive back home' : 'Arrive back at the start', dog: !!cur.pois });
  const darkBox = dark && !cur.title ? (prefs.lit ? (1 - st.lit < 0.08 ? `<div class="safe">${ICON.shield}<span>It's dark, so this route sticks to lit streets as far as the map knows.</span></div>` : `<div class="dusk"><b>Unlit paths in the dark</b><span>${P(1 - st.lit)} of this route has no street lighting${cur.vias.length ? ', because of your stops' : ''}. ${cur.vias.length ? 'Pick a stop on a lit street, or bring a torch.' : 'Try New route, or bring a torch.'}</span></div>`) : `<div class="dusk"><b>Walking in the dark?</b><span>${P(1 - st.lit)} of this route has no street lighting.</span><button class="btn" id="golit">Switch to well-lit streets</button></div>`) : '';
  const wxBox = w && w.warn ? `<div class="dusk"><b>Weather to watch</b>${w.ice ? `<span>Down to ${tmp(w.minT)} while you're out. Bridges, steps and footpaths ice over first.</span>` : ''}${w.heavy ? `<span>Heavy rain from ${hm(new Date(w.heavy.t))}. Riverside and unpaved paths can flood.</span>` : ''}${w.gust ? `<span>Gusts up to ${gustTxt(w.gmax)}. Branches can come down under trees.</span>` : ''}${!cur.title && adj.length ? `<span>This route already ${andList(adj)}.</span>` : ''}${bt && !hot ? `<span><b>It looks better from ${hm(bt)}</b>: dry, calmer and above freezing.</span>` : ''}</div>` : '';
  const dogBox = cur.pois ? dogSafety(st, w, hot, bt) : '';
  const pr = cur.prof;
  const height = pr ? `<div class="hrow" style="margin-bottom:4px"><h2 class="h-s">Height</h2><span class="note" style="margin:0">${pr.climb} m of climbing</span></div><div class="prof" id="prof"></div>${pr.steep.length ? `<p class="note" style="margin-top:-8px">Orange marks steep sections${w && w.ice ? ', which ice over first' : ''}.${prefs.flat ? '' : ' Tap Flat to avoid hills and steps.'}</p>` : ''}` : pr === false ? '' : '<p class="note">Checking the hills…</p>';
  $('#sum').innerHTML = `${darkBox}${wxBox}${dogBox}
  ${cur.vias.length && cur.len > D * 1.25 ? `<p class="note">Your stops make this loop ${km(cur.len)}, longer than the ${km(D)} you asked for.</p>` : ''}
  ${height}
  ${hide ? '' : `<div class="bars">${bar('Footpaths', st.green, 'var(--gink)')}${bar('Street lighting', st.lit, 'var(--brown)')}${bar('New to you', st.fresh, 'var(--route)')}${bar('Busy roads', st.main, 'var(--muted)')}</div>`}
  ${st.steps ? `<p class="note">This route has steps in ${st.steps} ${st.steps === 1 ? 'place' : 'places'}.</p>` : ''}
  ${steps.length ? `<details class="dirs"><summary>Directions, ${steps.length} steps</summary><ol>${steps.map((s) => `<li${s.warn ? ' class="w"' : ''}>${esc(s.t)} <span>at ${km(s.d)}</span></li>`).join('')}</ol></details>` : ''}
  <div class="acts"><button class="btn" id="tell">${ICON.share}Tell someone</button><button class="btn" id="savew">${ICON.save}Save</button></div>
  <button class="opt" id="gpxb" style="margin-top:12px">${ICON.file}<span><b>Download as GPX</b><small>For a watch or another map app</small></span></button>
  <button class="opt" id="rephz">${ICON.warn}<span><b>Report a path problem</b><small>Closed, flooded, no pavement or unsafe at night</small></span></button>
  <p class="note">Map data © OpenStreetMap contributors. Weather and heights from Open-Meteo. Lighting comes from OpenStreetMap and can be wrong.</p>`;
  drawProf();
  $('#tell').onclick = openTell; $('#savew').onclick = openSave; $('#gpxb').onclick = () => openGpx(cur.title || `Mossway ${km(cur.len)} loop`, cur.path.map((i) => graph.nodes[i]), cur.from.kind === 'home' || cur.from.kind === 'gps');
  $('#rephz').onclick = openHazard;
  const g = $('#golit'); if (g) g.onclick = () => { prefs.lit = true; $('#prefs [data-p=lit]').setAttribute('aria-pressed', 'true'); plan(false); };
}
function dogSafety(st, w, hot, bt) {
  const ps = cur.pois, n = dogName(), items = [];
  if (st.lead > 0.02) items.push(`${ICON.paw}<span><b>Lead on for ${P(st.lead)}</b><small>Along roads and paths signed dogs-on-leads. Mossway tells you before each one.</small></span>`);
  if (st.grids) items.push(`${ICON.warn}<span><b>${st.grids} cattle grid${st.grids > 1 ? 's' : ''}</b><small>Never let ${n} walk over one. Legs and paws get caught. Use the gate at the side.</small></span>`);
  if (st.stiles) items.push(`${ICON.warn}<span><b>${st.stiles} stile${st.stiles > 1 ? 's' : ''}</b><small>Some have a dog gate at the side. If not, you may need to lift ${n} over.</small></span>`);
  if (st.track > 0.05 || st.stiles) items.push(`${ICON.warn}<span><b>Fields may have livestock</b><small>Keep ${n} on a short lead near cows and sheep. If cattle chase you, let go of the lead and get to safety. Dogs can usually outrun cattle.</small></span>`);
  items.push(`${ICON.drop}<span><b>${ps.water.length ? `${ps.water.length} drinking water point${ps.water.length > 1 ? 's' : ''} on the way` : 'No mapped water on this route'}</b><small>${ps.water.length ? 'Shown as blue dots on the map. ' : ''}Bring water for ${n}${w && w.maxT >= 18 ? ', especially today' : ''}.</small></span>`);
  items.push(`${ICON.bin}<span><b>${ps.bin.length ? `${ps.bin.length} dog bin${ps.bin.length > 1 ? 's' : ''} near the route` : 'No mapped dog bins'}</b><small>${ps.bin.length ? 'Shown as brown dots. ' : ''}Bring bags. Any public bin is fine for bagged waste.</small></span>`);
  if (ps.park.length) items.push(`${ICON.leaf}<span><b>${ps.park.map((p) => esc(p.name || 'Dog park')).join(', ')}</b><small>A fenced dog area near the route, good for time off the lead.</small></span>`);
  if (cur.dark) items.push(`${ICON.lamp}<span><b>Make ${n} easy to see</b><small>A light-up collar or reflective lead helps drivers and cyclists spot your dog in the dark.</small></span>`);
  if (w && w.frost) items.push(`${ICON.cloud}<span><b>Grit and ice</b><small>Road grit stings paws. Wipe ${n}'s paws when you get home, and keep off frozen ponds.</small></span>`);
  const heat = hot ? `<div class="dusk"><b>Too warm for paws?</b><span>Up to ${tmp(w.maxT)} while you're out. Tarmac gets much hotter than the air. Put the back of your hand on the pavement for 7 seconds: if it's too hot for you, it's too hot for ${n}.</span><span>This route already sticks to grass and earth paths where it can.</span>${bt ? `<span><b>It's cooler from ${hm(bt)}</b>. Early morning and evening are best.</span>` : '<span>Early morning and late evening are the coolest times. Bring water and keep it short.</span>'}</div>` : '';
  return `${heat}<h2 class="h-s" style="margin:4px 0 0">Walking with ${n}</h2><ul class="pl-list" style="margin-top:8px">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
}
const bar = (l, v, c) => `<div class="bar"><span>${l}</span><i><b style="width:${P(v)};background:${c}"></b></i><span>${P(v)}</span></div>`;
function drawProf() {
  const el = $('#prof'), pr = cur && cur.prof; if (!el || !pr) return;
  const W = el.clientWidth || 320, H = 80, T = pr.pts[pr.pts.length - 1].d || 1, lo = pr.min - 4, hi = Math.max(pr.max, lo + 30);
  const X = (d) => ((d / T) * W).toFixed(1), Y = (h) => (H - 4 - ((h - lo) / (hi - lo)) * (H - 24)).toFixed(1);
  const line = pr.hs.map((h, i) => (i ? 'L' : 'M') + X(pr.pts[i].d) + ' ' + Y(h)).join('');
  const steep = pr.steep.map((i) => `M${X(pr.pts[i - 1].d)} ${Y(pr.hs[i - 1])}L${X(pr.pts[i].d)} ${Y(pr.hs[i])}`).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Height profile, from ${pr.min} to ${pr.max} metres"><path d="${line}L${W} ${H}L0 ${H}Z" fill="var(--soft)"/><path d="${line}" fill="none" stroke="var(--muted)" stroke-width="2" stroke-linejoin="round"/>${steep ? `<path d="${steep}" fill="none" stroke="var(--wink)" stroke-width="4" stroke-linecap="round"/>` : ''}<text x="2" y="13" class="pft">Highest ${pr.max} m, lowest ${pr.min} m</text></svg>`;
}

/* ---------- start points and stops ---------- */
function searchBox(id) { return `<form class="srch" id="${id}f"><input id="${id}" placeholder="Search a place, street or postcode" autocomplete="off" aria-label="Search places"><button class="btn" type="submit">${ICON.search}<span class="vh-only">Search</span></button></form><div id="${id}r"></div>`; }
function bindSearch(id, onPick) {
  $('#' + id + 'f').onsubmit = async (e) => {
    e.preventDefault();
    const q = $('#' + id).value.trim(); if (!q) return;
    $('#' + id + 'r').innerHTML = '<p class="note">Searching…</p>';
    try {
      const rs = await S.searchPlaces(q, here || (start.lat != null ? start : null));
      $('#' + id + 'r').innerHTML = rs.map((r, i) => `<button class="opt" data-r="${i}">${ICON.pin}<span><b style="font-weight:600">${esc(r.name)}</b><small>${esc(r.sub)}</small></span></button>`).join('') || '<p class="note">Nothing found. Try another name.</p>';
      $$('#' + id + 'r [data-r]').forEach((b) => (b.onclick = () => onPick(rs[+b.dataset.r])));
    } catch { $('#' + id + 'r').innerHTML = '<p class="note">Search isn\'t working right now. Check your signal.</p>'; }
  };
}
function openStart() {
  const o = (k, icon, t, sub, on) => `<button class="opt" data-o="${k}"${on ? ' aria-current="true"' : ''}>${icon}<span><b>${t}</b><small>${sub}</small></span></button>`;
  openSheet(`<h2>Start from</h2><p class="sub">Your loop starts and finishes here.</p><div id="sopts" style="margin-top:12px">
   ${o('gps', ICON.cross, 'Where I am now', 'Uses your phone\'s location', start.kind === 'gps')}
   ${home ? o('home', ICON.home, 'Home', 'Saved on this phone only', start.kind === 'home') : ''}
   ${o('pick', ICON.pin, 'Pick a spot on the map', 'Tap anywhere to drop a pin', start.kind === 'pin')}</div>
   <div class="fld" style="margin-top:16px">Search${searchBox('ss')}</div>`);
  $$('#sopts [data-o]').forEach((b) => (b.onclick = () => { const k = b.dataset.o; closeSheet(); if (k === 'gps') useGps(); else if (k === 'home') setStart({ kind: 'home', name: 'Home', lat: home.lat, lon: home.lon }); else startPick('start'); }));
  bindSearch('ss', (r) => { closeSheet(); map.setView([r.lat, r.lon], 15); setStart({ kind: 'place', name: r.name, lat: r.lat, lon: r.lon }); });
}
$('#from').onclick = openStart;
function renderVias() {
  $('#vias').innerHTML = vias.map((v, i) => `<span class="via-c">${ICON.pin}<span class="vtx">Via ${esc(v.name)}</span><button data-vx="${i}" aria-label="Remove stop: ${esc(v.name)}">×</button></span>`).join('') + (vias.length < 2 ? `<button class="chip" id="addvia">${ICON.plus}Add a stop</button>` : '');
  $$('#vias [data-vx]').forEach((b) => (b.onclick = () => { vias.splice(+b.dataset.vx, 1); renderVias(); plan(false); }));
  const a = $('#addvia'); if (a) a.onclick = openVia;
}
function openVia() {
  openSheet(`<h2>Add a stop</h2><p class="sub">Your loop goes through it on the way round.</p><button class="opt" id="vpick" style="margin-top:12px">${ICON.pin}<span><b>Pick a spot on the map</b><small>Tap anywhere on the map</small></span></button><div class="fld">Search${searchBox('vs')}</div><p class="note">Choose public places, like a café, park or viewpoint, not someone's address.</p>`);
  $('#vpick').onclick = () => { closeSheet(); startPick('via'); };
  bindSearch('vs', (r) => { closeSheet(); addVia({ name: r.name, lat: r.lat, lon: r.lon }); });
}
function addVia(v) {
  if (start.lat != null && O.hav(start, v) > D * 0.6) { toast('That stop is too far for this distance. Try a longer walk'); return; }
  vias.push(v); renderVias(); plan(false); toast('Added a stop');
}
function startPick(kind) {
  pick = kind;
  $('#picktxt').textContent = kind === 'hazard' ? 'Tap where the problem is' : kind === 'via' ? 'Tap where you want to go via' : 'Tap where you want to start';
  $('#pickbar').hidden = false; $('#rcard').hidden = true; document.body.classList.add('picking'); window.scrollTo(0, 0);
}
function endPick() { pick = null; $('#pickbar').hidden = true; if (cur && !nav) $('#rcard').hidden = false; document.body.classList.remove('picking'); }
$('#pickx').onclick = endPick;
map.on('click', (e) => {
  if (!pick) return;
  const k = pick, p = { lat: e.latlng.lat, lon: e.latlng.lng }; endPick();
  if (k === 'start') setStart({ kind: 'pin', name: 'Dropped pin', lat: p.lat, lon: p.lon });
  else if (k === 'via') addVia({ name: 'Dropped pin', lat: p.lat, lon: p.lon });
  else if (k === 'hazard') addHazard(p);
});

/* ---------- hazards ---------- */
let pendingHaz = '';
function openHazard(atHere) {
  openSheet(`<h2>Report a path problem</h2><p class="sub">${atHere ? 'It will be pinned where you are now.' : 'Pick the problem, then tap where it is on the map.'} Mossway will route around it for 30 days.</p><div id="hzopts" style="margin-top:12px">${HAZ_TYPES.map((t, i) => `<button class="opt" data-h="${i}">${ICON.warn}<span><b>${t}</b><small>${HAZ_BLOCK.has(t) ? 'Routes avoid this path completely' : 'Routes avoid it where they can'}</small></span></button>`).join('')}</div><p class="note">Reports are saved on this phone for now. Sharing them with other walkers needs accounts, which are the next step.</p>`);
  $$('#hzopts [data-h]').forEach((b) => (b.onclick = () => { pendingHaz = HAZ_TYPES[+b.dataset.h]; closeSheet(); if (atHere === true && here) addHazard(here); else startPick('hazard'); }));
}
function addHazard(p) {
  if (!graph) return;
  let best = null, bd = 60;
  const pr = O.proj(p), [px, py] = [0, 0];
  for (const e of graph.edgeList) {
    const [ax, ay] = pr.xy(graph.nodes[e.a]), [bx, by] = pr.xy(graph.nodes[e.b]);
    if (Math.min(ax, bx) > 80 || Math.max(ax, bx) < -80 || Math.min(ay, by) > 80 || Math.max(ay, by) < -80) continue;
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + dx * t - px, ay + dy * t - py);
    if (d < bd) { bd = d; best = e; }
  }
  if (!best) { toast('No path there. Tap closer to the path'); return; }
  const mid = { lat: (graph.nodes[best.a].lat + graph.nodes[best.b].lat) / 2, lon: (graph.nodes[best.a].lon + graph.nodes[best.b].lon) / 2 };
  hazards.unshift({ type: pendingHaz, ok: best.ok, lat: mid.lat, lon: mid.lon, t: Date.now() });
  store.set('hazards', hazards); drawHazards();
  toast(HAZ_BLOCK.has(pendingHaz) ? 'Thanks. Routes will avoid that path' : 'Thanks. Routes will avoid it where they can');
  if (!nav) plan(false);
}

/* ---------- tell someone, save, GPX ---------- */
function openTell() {
  const back = new Date(Date.now() + mins(cur.len) * 6e4), s = graph.nodes[cur.path[0]];
  const msg = `I'm heading out for a ${km(cur.len)} walk${cur.pois ? (dog.name ? ` with ${dog.name}` : ' with the dog') : ''}${cur.title ? ` (${cur.title})` : ''}, starting here: https://www.openstreetmap.org/?mlat=${s.lat.toFixed(5)}&mlon=${s.lon.toFixed(5)}#map=16/${s.lat.toFixed(5)}/${s.lon.toFixed(5)} . It should take about ${mins(cur.len)} minutes, so I'll be back by ${hm(back)}. If you haven't heard from me by then, please give me a call.`;
  openSheet(`<h2>Tell someone</h2><p class="sub">Send this to a friend before you head out.</p><textarea class="msg" id="msg" readonly>${esc(msg)}</textarea><div class="row2"><button class="btn go" id="tshare">${ICON.share}Send</button><a class="btn" id="tsms" href="sms:?&body=${encodeURIComponent(msg)}">Text</a></div><p class="note">Live location sharing that switches off when you get home needs a server, which is the next step.</p>`);
  $('#tshare').onclick = async () => { if (await shareOrCopy(msg, 'My walk')) { cur.told = true; if (nav) drawSafe(); } };
  $('#tsms').onclick = () => { cur.told = true; };
}
function openSave() {
  openSheet(`<h2>Save this walk</h2><label class="fld">Name it<input id="svn" maxlength="48" placeholder="Sunday loop by the river" autocomplete="off"></label><button class="btn go wide" id="svb">Save walk</button>`);
  $('#svb').onclick = () => {
    const i = $('#svn'), name = i.value.trim(); if (!name) { i.classList.add('err'); i.focus(); return; }
    if ($('#svb').disabled) return; $('#svb').disabled = true;
    saved.unshift({ id: 'w' + Date.now(), name, t: Date.now(), len: cur.len, ids: cur.path.map((n) => graph.nodes[n].id), pts: cur.path.map((n) => [+graph.nodes[n].lat.toFixed(6), +graph.nodes[n].lon.toFixed(6)]), from: cur.from.kind });
    store.set('saved', saved) ? toast('Saved to Your walks') : toast('This phone is out of space');
    cur.title = name; closeSheet(); drawCard();
  };
}
function trimEnds(pts, m = 400) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + O.hav(pts[i - 1], pts[i]));
  const T = cum[cum.length - 1]; return pts.filter((_, i) => cum[i] >= m && T - cum[i] >= m);
}
function openGpx(name, pts, nearHome) {
  openSheet(`<h2>Download as GPX</h2><p class="sub">A route file for a watch, Komoot, OS Maps and most map apps.</p><label class="switch" style="margin-top:12px"><input type="checkbox" id="gtrim" ${nearHome ? 'checked' : ''}><span>Hide the first and last 400 m<small>Turn this on if you'll share the file, so it doesn't show your front door</small></span></label><button class="btn go wide" id="gdl" style="margin-top:10px">Download</button>`);
  $('#gdl').onclick = () => { const p = $('#gtrim').checked ? trimEnds(pts) : pts; S.download(name.replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') + '.gpx', S.gpx(name, p), 'application/gpx+xml'); closeSheet(); toast('GPX downloaded'); };
}

/* ---------- walking ---------- */
const speak = (t) => { if (!S0().voice || !window.speechSynthesis) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} };
async function keepAwake() { try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (nav && document.visibilityState === 'visible') keepAwake(); });

function setNavPath(path, opts = {}) {
  const pts = path.map((i) => graph.nodes[i]), cum = [0];
  for (let q = 1; q < pts.length; q++) cum.push(cum[q - 1] + O.hav(pts[q - 1], pts[q]));
  Object.assign(nav, { path, pts, cum, total: cum[cum.length - 1], progress: 0, off: 0, said: new Set(), lastSi: -1,
    steps: O.directions(graph, path, { darkAt: (d) => darkAt(new Date(Date.now() + mins(d) * 6e4)), hazards: hazMap(), back: cur.from.kind === 'home' ? 'Arrive back home' : 'Arrive back at the start', dog: !!cur.pois }), ...opts });
}
function beginWalk(preview) {
  if (!cur || !graph || nav) return;
  history.pushState({ detour: 'walk' }, '');
  if (!preview) askCompass();
  nav = { preview, t0: Date.now(), done: 0, doneKeys: new Set(), headingHome: false, simD: 0, routePts: cur.path.map((i) => ({ lat: graph.nodes[i].lat, lon: graph.nodes[i].lon })) };
  setNavPath(cur.path);
  document.body.classList.add('walking');
  $('#controls').hidden = true; $('#walking').hidden = false; $('#sum').hidden = true; $('#rcard').hidden = true; $('#pills').hidden = true; $('#wcard').hidden = false;
  $('#voice').checked = S0().voice;
  $('#gpsnote').textContent = preview ? 'Preview: Mossway walks the route for you, quickly, so you can see how it works.' : 'Keep Mossway open while you walk. Your screen stays on.';
  updateGoHome(); drawSafe(); keepAwake(); drawFullbar();
  speak(preview ? 'Preview starting.' : 'Starting your walk. ' + (nav.steps[1] ? nav.steps[1].t : ''));
  window.scrollTo(0, 0); map.invalidateSize();
  if (preview) {
    nav.timer = setInterval(() => { nav.simD += Math.max(12, nav.total / 140); const p = posAt(nav.simD), q = posAt(Math.min(nav.total, nav.simD + 15)); head.gps = bearing(p, q); head.gpsT = Date.now(); onPos({ lat: p.lat, lon: p.lon, acc: 5 }, true); }, 250);
  } else {
    nav.watch = navigator.geolocation.watchPosition((p) => onPos({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, heading: p.coords.heading, speed: p.coords.speed }), (e) => { $('#gpsnote').textContent = e.code === 1 ? 'Location is off, so Mossway can\'t follow you. Turn it on in your browser settings.' : 'Waiting for a GPS signal…'; }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 25000 });
  }
  if (here && !preview) onPos(here);
  map.setView(nodeLL(cur.path[0]), 17);
}
function posAt(d) {
  const { pts, cum } = nav; let q = 1; while (q < cum.length - 1 && cum[q] < d) q++;
  const a = pts[q - 1], b = pts[q], u = Math.max(0, Math.min(1, (d - cum[q - 1]) / (cum[q] - cum[q - 1] || 1)));
  return { lat: a.lat + (b.lat - a.lat) * u, lon: a.lon + (b.lon - a.lon) * u, q };
}
function locateOnRoute(p) {
  const { pts, cum, progress } = nav, pr = O.proj(p);
  let best = { d: Infinity, along: progress };
  for (let q = 1; q < pts.length; q++) {
    if (cum[q] < progress - 80) continue;
    if (cum[q - 1] > progress + 500) break;
    const [ax, ay] = pr.xy(pts[q - 1]), [bx, by] = pr.xy(pts[q]), dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)), d = Math.hypot(ax + dx * t, ay + dy * t);
    if (d < best.d) best = { d, along: cum[q - 1] + t * (cum[q] - cum[q - 1]) };
  }
  return best;
}
function onPos(p, sim) {
  if (!sim) here = { ...p, t: Date.now() };
  if (!nav) { drawMe(); return; }
  if (!sim) noteMove(p);
  nav.pos = p; drawMeAt(p);
  if (!sim) $('#gpsnote').textContent = `GPS accurate to about ${Math.round(p.acc || 0)} m. Keep Mossway open while you walk.`;
  const m = locateOnRoute(p), tol = Math.max(35, Math.min(p.acc || 0, 60));
  if (m.d <= tol) { nav.progress = Math.max(nav.progress, m.along); nav.off = 0; $('#offroute').hidden = true; }
  else if (!nav.preview && (p.acc || 99) < 50) { nav.off++; if (nav.off >= 3) { if ($('#offroute').hidden) speak("You're off the route."); $('#offroute').hidden = false; } }
  if (!pick) map.panTo(ll(p), { animate: true });
  const dist = nav.progress, total = nav.total, hide = cur.mystery && !cur.revealed;
  $('#wk').textContent = ((nav.done + dist) / 1000).toFixed(1) + ' km';
  $('#wkt').textContent = 'of ' + km(nav.done + total);
  { const f = $('#fbk'); if (f) { f.textContent = $('#wk').textContent; $('#fbt').textContent = $('#wkt').textContent; } }
  $('#prog').style.width = Math.min(100, (dist / total) * 100).toFixed(1) + '%';
  let si = nav.steps.findIndex((s) => s.d > dist + 3); if (si < 0) si = nav.steps.length - 1;
  const s = nav.steps[si], to = Math.max(0, s.d - dist), left = km(Math.max(0, total - dist)) + ' to go';
  $('#wtitle').textContent = s.warn || (hide && !s.end) ? s.v : s.t;
  $('#wsub').textContent = s.warn ? `${to < 20 ? 'Now' : 'In ' + dstr(to)}. ${s.tail}` : s.end ? left : `${to < 20 ? 'Now' : 'In ' + dstr(to)}. ${left}`;
  $('#wcard').classList.toggle('warn', !!s.warn);
  if (nav.lastSi !== si) { nav.lastSi = si; const wc = $('#wcard'); wc.classList.remove('bump'); void wc.offsetWidth; wc.classList.add('bump'); const said = s.warn || (hide && !s.end) ? s.v : s.t; announce(s.warn ? `${said}. ${s.tail}` : s.end ? said : `${$('#wsub').textContent.split('.')[0]}, ${lcFirst(said)}`, !!s.warn); }
  $('#warr').style.transform = `rotate(${s.warn || s.end ? 0 : s.dir}deg)`;
  if (hide) { const a = posAt(dist), b = []; for (let d = dist; d <= Math.min(total, dist + 150); d += 10) b.push(ll(posAt(d))); lay.route.clearLayers(); if (b.length > 1) L.polyline([ll(a), ...b], { className: 'ahd', weight: 5, dashArray: '1 9', lineCap: 'round', interactive: false }).addTo(lay.route); }
  if (!nav.preview || S0().voice) {
    const say = s.warn || (hide && !s.end) ? s.v : s.t;
    if (to <= (s.warn ? 90 : 60) && to > 20 && !nav.said.has(si + 'f')) { nav.said.add(si + 'f'); speak(`In ${dstr(to)}, ${lcFirst(say)}`); if (!nav.preview && !s.end) X.buzz(s.warn ? 'warn' : 'turn'); }
    else if (to <= 20 && !nav.said.has(si + 'n') && !s.end) { nav.said.add(si + 'n'); nav.said.add(si + 'f'); speak(say); if (!nav.preview) X.buzz(s.warn ? 'warn' : 'turn'); }
  }
  const atStart = O.hav(p, nav.pts[nav.pts.length - 1]) < 60;
  if (dist >= total - 30 && (atStart || nav.preview)) finishWalk(true);
}
function drawSafe() {
  $('#safe').innerHTML = cur.told ? `${ICON.shield}<span><b>You've told someone</b> where you're going.</span>` : `${ICON.shield}<span>Let someone know where you're going</span><button id="tell2">Tell someone</button>`;
  const t = $('#tell2'); if (t) t.onclick = openTell;
}
function updateGoHome() {
  const toHome = cur.from.kind === 'home';
  $('#gohome').disabled = nav.headingHome;
  $('#gohomet').textContent = nav.headingHome ? (toHome ? 'Heading home the quickest way' : 'Heading back the quickest way') : toHome ? 'Head home now' : 'Head back to the start now';
}
function commitProgress() {
  for (let q = 1; q < nav.path.length && nav.cum[q] <= nav.progress + 5; q++) nav.doneKeys.add(O.E(graph, nav.path[q - 1], nav.path[q]).ok);
  nav.done += nav.progress;
}
function fromHere() { const p = nav.pos || posAt(nav.progress); return O.nearest(graph, p, comp); }
function headHome() {
  if (!nav || nav.headingHome) return;
  const dark = darkAt(new Date()), { block, soft } = hazSets();
  const dg = !!cur.pois;
  const w = (e) => { if (e.noPave || block.has(e.ok) || (dg && e.dog === 'no')) return e.len * 1e4; let x = soft.has(e.ok) ? 3 : 1; if (dark && !O.isLit(e)) x *= 4; if (e.kind === 'major') x *= 1.5; if (dg && e.bar === 'cattle_grid') x *= 12; return e.len * x; };
  const ret = O.shortest(graph, fromHere(), nav.path[nav.path.length - 1], w);
  if (!ret) { toast('No other way back was found. Keep following the route'); return; }
  commitProgress();
  nav.headingHome = true; cur.revealed = true;
  setNavPath(ret);
  cur = { ...cur, path: ret, headingHome: true };
  $('#offroute').hidden = true; updateGoHome(); drawRoute(false);
  if (nav.preview) nav.simD = 0;
  const msg = `Quickest way back: ${km(nav.total)}, about ${mins(nav.total)} minutes${dark ? ', on lit streets' : ''}.`;
  toast(msg); speak(msg); announce(msg, true);
}
function rejoin() {
  const ahead = nav.path.map((n, i) => [n, i]).filter(([, i]) => nav.cum[i] >= nav.progress && nav.cum[i] <= nav.progress + 800);
  const p = nav.pos || posAt(nav.progress);
  const target = ahead.reduce((b, x) => (O.hav(graph.nodes[x[0]], p) < O.hav(graph.nodes[b[0]], p) ? x : b), ahead[0] || [nav.path[nav.path.length - 1], nav.path.length - 1]);
  const w = O.weigher({}, { used: new Set(), ...hazSets() });
  const back = O.shortest(graph, fromHere(), target[0], w);
  if (!back) { toast("Couldn't find a way back to the route"); return; }
  commitProgress();
  const np = back.concat(nav.path.slice(target[1] + 1));
  setNavPath(np); cur = { ...cur, path: np };
  $('#offroute').hidden = true; drawRoute(false); toast('Routing you back'); speak('Routing you back to your walk.');
}
function endWalkUi() {
  store.del('activeWalk');
  if (nav) { clearInterval(nav.timer); if (nav.watch != null) navigator.geolocation.clearWatch(nav.watch); }
  try { wakeLock && wakeLock.release(); } catch {} wakeLock = null;
  document.body.classList.remove('walking');
  $('#controls').hidden = false; $('#walking').hidden = true; $('#sum').hidden = false; $('#pills').hidden = false; $('#wcard').hidden = true; $('#offroute').hidden = true; $('#wcard').classList.remove('warn');
  map.invalidateSize(); drawFullbar();
}
function finishWalk(arrived) {
  if (!nav) return;
  commitProgress();
  const n = nav, walkedM = n.done, minsTaken = Math.max(1, Math.round((Date.now() - n.t0) / 6e4)), preview = n.preview, cut = n.headingHome;
  endWalkUi(); nav = null;
  speak(preview ? 'Preview finished.' : arrived ? 'You made it back. Nice walk.' : 'Walk ended.');
  let fresh = 0;
  const tooShort = !preview && walkedM < 100;
  if (!preview && !tooShort) {
    for (const k of n.doneKeys) { const e = graph.byOsm.get(k); if (!e) continue; if (!walked.has(k)) fresh += e.len; const a = graph.nodes[e.a], b = graph.nodes[e.b]; walked.set(k, [+a.lat.toFixed(6), +a.lon.toFixed(6), +b.lat.toFixed(6), +b.lon.toFixed(6), Math.round(e.len)]); }
    store.set('walked', [...walked]);
    hist.unshift({ t: Date.now(), len: walkedM, mins: minsTaken, fresh: walkedM ? fresh / walkedM : 0, name: cur.title || '', dark: darkAt(new Date()), lit: prefs.lit, dog: !!cur.pois });
    applyRetention(); store.set('history', hist);
    const k = wkKey(Date.now()); weeks[k] = (weeks[k] || 0) + 1; store.set('weeks', weeks);
    drawWalked();
  }
  const start0 = cur.from;
  cur = { ...cur, path: n.path, revealed: true };
  if (cut || !preview) plan(false); else render(false);
  drawMe();
  if (tooShort) { openSheet(`<h2>Walk ended</h2><p class="lead">You'd only gone ${Math.round(walkedM)} m, so Mossway hasn't added it to your history.</p><button class="btn go wide" data-close>OK</button>`); return; }
  if (preview) { openSheet(`<h2>Preview finished</h2><p class="lead">That's how Mossway guides you. On a real walk it follows your GPS, speaks each turn and keeps your screen on.</p><button class="btn go wide" data-close>OK</button>`); return; }
  const fresh_ = walkedM ? fresh / walkedM : 0;
  const before = store.get('badges', []), now = X.earned(X.badgeStats({ hist, exploredM: exploredM(), streak: streak(), photos: store.get('photoCount', 0) }));
  const newB = X.BADGES.filter((b) => now.includes(b.id) && !before.includes(b.id));
  store.set('badges', now);
  if (arrived || newB.length) X.celebrate();
  const goalHit = weeks[wkKey(Date.now())] === goal;
  openSheet(`<h2>${arrived ? 'Walk done' : 'Walk ended'}</h2>${goalHit ? `<div class="safe">${ICON.check}<span><b>Weekly goal reached.</b> ${goal} walks this week.</span></div>` : ''}${newB.map((b) => `<div class="badge-new">${badgeIcon(b.id)}<span><b>New badge: ${esc(b.t)}</b><small>${esc(b.d)}</small></span></div>`).join('')}${cut ? '<p class="lead">You headed back early. That\'s always the right call when something feels off.</p>' : ''}<p class="lead">${km(walkedM)} in ${minsTaken} minute${minsTaken === 1 ? '' : 's'}. ${Math.round((walkedM ? fresh / walkedM : 0) * 100)}% of it was new to you.</p><p>You've walked ${km(exploredM())} of different streets and paths, and done ${weeks[wkKey(Date.now())]} of ${goal} walks this week.</p>
   <div class="fld">Add a photo to your diary<label class="pick"><input type="file" id="dph" accept="image/*"><span id="dphl">Choose a photo</span></label></div><p class="note" style="margin-top:-6px">It's pinned where you are now. Photos stay on this phone.</p>
   <button class="btn go wide" id="sharew">${ICON.share}Share this walk</button><p class="note">Makes a picture for stories with your walk's shape and numbers. The first and last 400 m are left off, so it doesn't show where you started.</p>
   <button class="btn wide" data-close>Close</button>`);
  $('#sharew').onclick = () => shareWalk({ pts: n.routePts, title: cur.title || `My ${km(walkedM)} Mossway`, lines: [km(walkedM), `${minsTaken} min${minsTaken === 1 ? '' : 's'} · ${Math.round(fresh_ * 100)}% new to me`] });
  renderPicks();
  $('#dph').onchange = (e) => addPhoto(e.target.files[0], here || start0, () => { $('#dphl').textContent = 'Added. Choose another'; });
}
async function shareWalk({ pts, title, lines }) {
  const b = $('#sharew'); if (b) { b.disabled = true; b.lastChild.textContent = 'Making your picture…'; }
  try {
    const blob = await X.shareCard({ pts: trimEnds(pts || []), title, lines, date: new Date().toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }) });
    const file = new File([blob], 'mossway-walk.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'My walk' });
    else { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = 'mossway-walk.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Picture saved'); }
  } catch (e) { if (e && e.name !== 'AbortError') toast("Couldn't make the picture"); }
  if (b) { b.disabled = false; b.lastChild.textContent = 'Share this walk'; }
}
const BADGE_ICONS = { first: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/>', k10: '<path d="M4 18h16M7 18V9M12 18V5M17 18v-6"/>', k50: '<path d="M4 18h16M7 18V9M12 18V5M17 18v-6"/>', k100: '<path d="M4 18h16M7 18V9M12 18V5M17 18v-6"/>', long: '<path d="M3 19l6-9 4 5 3-4 5 8z"/>', trail: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>', explore: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z"/><path d="M9 4v14M15 6v14"/>', streak: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 1 1 2 2 3 2 0-2-1-4 0-6z"/>', early: '<circle cx="12" cy="14" r="4"/><path d="M12 4v3M4 14h2M18 14h2M6.3 8.3l1.4 1.4M17.7 8.3l-1.4 1.4M3 20h18"/>', night: '<path d="M9 21h6M12 17v4M8 9a4 4 0 1 1 8 0c0 3-2 4-2 8h-4c0-4-2-5-2-8z"/>', dog: '<circle cx="7" cy="10" r="1.8"/><circle cx="11" cy="6.5" r="1.8"/><circle cx="16" cy="7.5" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/><path d="M9 19c-2 0-2.5-2-1.2-3.6 1.4-1.8 2.4-3.4 4.4-3.4s3.2 1.6 4.4 3.4C17.8 17 17 19 15 19c-1.3 0-2-.6-3-.6s-1.7.6-3 .6z"/>', photo: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', five: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>' };
const badgeIcon = (id) => `<span class="bico">${ico(BADGE_ICONS[id] || BADGE_ICONS.five)}</span>`;
/* ---------- quick picks: shaped by the time of day and your habits ---------- */
function renderPicks() {
  const el = $('#picks'); if (!el) return;
  const ps = X.quickPicks({ hist, hour: new Date().getHours(), imperial: imperial() });
  el.innerHTML = ps.map((q, i) => `<button class="chip pick-c" data-q="${i}">${esc(q.label)}${q.dist && q.k === 'usual' ? ` · ${km(q.dist)}` : ''}</button>`).join('');
  $$('#picks [data-q]').forEach((b) => (b.onclick = () => applyPick(ps[+b.dataset.q])));
}
function applyPick(q) {
  const want = q.mins ? 't' : 'd';
  if (want !== mode) { mode = want; $('#byd').setAttribute('aria-pressed', mode === 'd'); $('#byt').setAttribute('aria-pressed', mode === 't'); if (mode === 't') { kmEl.min = 15; kmEl.max = 120; kmEl.step = 5; $('#kml').textContent = 'How long?'; } else { $('#kml').textContent = 'How far?'; } }
  if (q.mins) kmEl.value = q.mins;
  if (q.dist) { D = q.dist; distSlider(); }
  upd(); store.set('dist', D);
  if (q.fresh) { prefs.fresh = true; prefs.scenic = true; $$('#prefs .chip[data-p]').forEach((c) => c.setAttribute('aria-pressed', prefs[c.dataset.p])); store.set('prefs', prefs); }
  plan(!!q.fresh);
  toast(q.label);
}
async function addPhoto(file, p, done) {
  if (!file || !p) return;
  try { const blob = await S.shrink(file); await S.photos.add({ id: 'p' + Date.now(), t: Date.now(), lat: p.lat, lon: p.lon, blob }); toast('Added to your photo diary'); done && done(); }
  catch { toast('That photo could not be saved. Try another'); }
}
$('#start').onclick = () => { if (!cur) return; beginWalk(false); };
$('#preview').onclick = () => { if (!cur) return; beginWalk(true); };
$('#stop').onclick = () => {
  openSheet(`<h2>End this walk?</h2><p>Mossway will save what you've walked so far.</p><div class="row2"><button class="btn" data-close>Keep walking</button><button class="btn go" id="endw">End walk</button></div>`);
  $('#endw').onclick = () => { closeSheet(); finishWalk(false); };
};
/* ---------- full-screen map ---------- */
const ICON_EXP = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>', ICON_SHR = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
const isFull = () => document.body.classList.contains('mapfull');
function setFull(on) {
  document.body.classList.toggle('mapfull', on);
  $('#fullbar').hidden = !on;
  const b = $('#fullbtn'); b.innerHTML = on ? ICON_SHR : ICON_EXP; b.setAttribute('aria-label', on ? 'Smaller map' : 'Bigger map'); b.setAttribute('aria-pressed', on);
  if (on) drawFullbar();
  window.scrollTo(0, 0);
  // keep the map sized correctly on every frame while it grows or shrinks
  const t0 = performance.now(), tick = () => { map.invalidateSize({ pan: false }); if (performance.now() - t0 < 520) requestAnimationFrame(tick); else if (nav && nav.pos) map.panTo(ll(nav.pos)); };
  requestAnimationFrame(tick);
}
function drawFullbar() {
  if (!isFull()) return;
  const fb = $('#fullbar'), toHome = cur && cur.from.kind === 'home';
  if (nav) {
    fb.innerHTML = `<button class="fbgrip" id="fbup" aria-label="Show the walk panel"><i></i></button><div class="fbrow"><span class="fbk"><b id="fbk">${esc($('#wk').textContent)}</b><small id="fbt">${esc($('#wkt').textContent)}</small></span><button class="btn" id="fbhelp">${ICON.phone}Help</button><button class="btn home" id="fbhome"${nav.headingHome ? ' disabled' : ''}>${ICON.home}${nav.headingHome ? 'Heading back' : toHome ? 'Head home' : 'Head back'}</button></div>`;
    $('#fbhelp').onclick = openHelp;
    $('#fbhome').onclick = () => { headHome(); drawFullbar(); };
  } else {
    fb.innerHTML = `<button class="fbgrip" id="fbup" aria-label="Show walk options"><i></i></button><div class="fbrow"><button class="btn" id="fbopts">Options</button><button class="btn" id="fbagain" aria-label="New route">${ICON_SHUF}</button><button class="btn go" id="fbgo"${cur ? '' : ' disabled'}>Start walk</button></div>`;
    $('#fbopts').onclick = () => setFull(false);
    $('#fbagain').onclick = () => $('#again').click();
    $('#fbgo').onclick = () => $('#start').click();
  }
  swipe($('#fbup'), (dy) => { if (dy < -25) setFull(false); }, () => setFull(false));
}
const ICON_SHUF = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3c4 0 6 10 10 10h4M17 14l3 3-3 3M3 17h3c1.6 0 2.8-1.5 4-3.4M13.9 9.4C15 8 16.2 7 18 7h2M17 4l3 3-3 3"/></svg>';
// A drag on a grip calls onMove with how far it moved (down is positive); a plain tap calls onTap.
function swipe(el, onMove, onTap) {
  let y0 = null;
  el.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', (e) => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; if (Math.abs(dy) > 25) { e.preventDefault(); onMove(dy); } });
  el.onclick = onTap;
}
$('#fullbtn').onclick = () => setFull(!isFull());
swipe($('#grip'), (dy) => { if (dy > 25) setFull(true); }, () => setFull(true));
$('#gohome').onclick = headHome; $('#offhome').onclick = headHome; $('#rejoin').onclick = rejoin;
$('#help').onclick = openHelp;
$('#photo').onclick = () => $('#cam').click();
$('#cam').onchange = (e) => { addPhoto(e.target.files[0], here); e.target.value = ''; };
$('#voice').onchange = (e) => { settings = { ...S0(), voice: e.target.checked }; store.set('settings', settings); if (!e.target.checked) try { speechSynthesis.cancel(); } catch {} };
$('#rephere').onclick = () => openHazard(true);

function openHelp() {
  const p = here || (cur && graph.nodes[cur.path[0]]) || start;
  const where = p && p.lat != null ? `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}` : 'unknown';
  const link = p && p.lat != null ? `https://www.google.com/maps?q=${p.lat.toFixed(5)},${p.lon.toFixed(5)}` : '';
  const txt = `I need help. This is where I am: ${link}`;
  const E = em();
  openSheet(`<h2>Get help</h2><p class="sub">If you or someone else is in danger, call ${E.n}.</p>
   <a class="btn danger wide" href="tel:${E.n}" style="margin-top:14px">${ICON.phone}Call ${E.n}</a>
   <p class="note">${E.mute} ${E.also}</p>
   <div class="tip">${ICON.pin}<span>Your location<small>${esc(where)}${here && here.acc ? `, accurate to about ${Math.round(here.acc)} m` : ''}</small></span></div>
   <button class="btn wide" id="sloc">${ICON.share}Send my location</button>
   ${nav && !nav.headingHome ? `<button class="btn home wide" id="hh2" style="margin-top:10px">${ICON.home}${cur.from.kind === 'home' ? 'Head home now' : 'Head back to the start now'}</button>` : ''}`);
  $('#sloc').onclick = () => shareOrCopy(txt, 'My location');
  const h = $('#hh2'); if (h) h.onclick = () => { closeSheet(); headHome(); };
  if (prefs.dog) {
    $('#sc').insertAdjacentHTML('beforeend', `<h3 style="font-size:1rem;margin:20px 0 4px">${ICON.paw.replace('class="ic"', 'class="ic" style="vertical-align:-3px;margin-right:6px"')}Help with ${dogName()}</h3><button class="opt" id="vet">${ICON.cross}<span><b>Find a vet nearby</b><small>For an injury, a bite, or if ${dogName()} ate something bad</small></span></button><button class="opt" id="lost">${ICON.search}<span><b>Lost ${dog.name ? esc(dog.name) : 'your dog'}?</b><small>What to do in the first hour</small></span></button>`);
    $('#vet').onclick = openVet; $('#lost').onclick = openLost;
  }
}
async function openVet() {
  const p = here || start;
  openSheet(`<h2>Vets nearby</h2><p class="sub">Call ahead so they can get ready. Out of hours, most vets' phone lines tell you which emergency vet is open.</p><div id="vets" style="margin-top:12px"><p class="note">Searching…</p></div>`);
  try {
    const rs = (await S.searchPlaces('vet', p && p.lat != null ? p : null)).filter((r) => p && p.lat != null && O.hav(p, r) < 15000).sort((a, b) => O.hav(p, a) - O.hav(p, b));
    $('#vets').innerHTML = rs.map((r) => `<a class="opt" target="_blank" rel="noopener" href="https://www.openstreetmap.org/directions?route=${p.lat.toFixed(5)}%2C${p.lon.toFixed(5)}%3B${r.lat.toFixed(5)}%2C${r.lon.toFixed(5)}">${ICON.pin}<span><b>${esc(r.name)}</b><small>${km(O.hav(p, r))} away. ${esc(r.sub)}</small></span></a>`).join('') || '<p class="note">No vets found nearby on the map. Search the web for "emergency vet" and your town.</p>';
  } catch { $('#vets').innerHTML = '<p class="note">Search isn\'t working right now. Check your signal, or search the web for "emergency vet" and your town.</p>'; }
}
function openLost() {
  const n = dog.name ? esc(dog.name) : 'your dog';
  openSheet(`<h2>Lost ${n}?</h2><ul class="pl-list">
   <li>${ICON.pin}<span><b>Stay near where you lost them</b><small>Dogs often come back to the last place they saw you. Call their name calmly, and don't chase: they may run further.</small></span></li>
   <li>${ICON.home}<span><b>Get someone home</b><small>Many dogs head home. Ask someone to wait there, or leave a door to a safe garden open.</small></span></li>
   <li>${ICON.phone}<span><b>Call ${em().strays}</b><small>Found dogs are usually taken to one of these first.</small></span></li>
   <li>${ICON.file}<span><b>Report them missing to the microchip database</b><small>So whoever scans the chip knows to call you.</small></span></li>
   <li>${ICON.share}<span><b>Post in local groups</b><small>With a recent photo and where they were last seen.</small></span></li>
   <li>${ICON.warn}<span><b>Stay safe yourself</b><small>Don't follow your dog onto roads, railways, cliffs or into water. Call ${em().n} if a person is in danger.</small></span></li></ul>
   <button class="btn go wide" id="lostloc">${ICON.share}Send where they went missing</button>`);
  const p = here || start;
  $('#lostloc').onclick = () => shareOrCopy(`${dog.name || 'My dog'} has gone missing near here: ${p && p.lat != null ? `https://www.openstreetmap.org/?mlat=${p.lat.toFixed(5)}&mlon=${p.lon.toFixed(5)}#map=17/${p.lat.toFixed(5)}/${p.lon.toFixed(5)}` : ''} . Please call me if you see them.`, 'Lost dog');
}

/* ---------- controls ---------- */
const kmEl = $('#km');
const UNIT = () => (imperial() ? 1609.344 : 1000);
function distSlider() { const mi = imperial(); kmEl.min = mi ? 0.5 : 1; kmEl.max = mi ? 6 : 10; kmEl.step = mi ? 0.25 : 0.5; const st = +kmEl.step; kmEl.value = Math.min(+kmEl.max, Math.max(+kmEl.min, Math.round(D / UNIT() / st) * st)); }
function upd() {
  const v = +kmEl.value;
  if (mode === 'd') { D = v * UNIT(); $('#kmv').textContent = km(D); $('#kmt').textContent = 'about ' + mins(D) + ' min'; }
  else { D = (v / 12.5) * 1000; $('#kmv').textContent = v + ' min'; $('#kmt').textContent = 'about ' + km(D); }
}
function setMode(m) {
  if (m === mode) return; mode = m;
  $('#byd').setAttribute('aria-pressed', m === 'd'); $('#byt').setAttribute('aria-pressed', m === 't');
  if (m === 't') { kmEl.min = 15; kmEl.max = 120; kmEl.step = 5; kmEl.value = Math.min(120, Math.max(15, Math.round((D / 1000) * 12.5 / 5) * 5)); $('#kml').textContent = 'How long?'; }
  else { distSlider(); $('#kml').textContent = 'How far?'; }
  upd(); plan(false);
}
$('#byd').onclick = () => setMode('d'); $('#byt').onclick = () => setMode('t');
kmEl.addEventListener('input', upd); kmEl.addEventListener('change', () => { upd(); store.set('dist', D); plan(false); });
$$('#prefs .chip[data-p]').forEach((c) => (c.onclick = () => { const k = c.dataset.p; prefs[k] = !prefs[k]; c.setAttribute('aria-pressed', prefs[k]); store.set('prefs', prefs); plan(false); }));
$('#mys').onclick = (e) => { mystery = !mystery; e.currentTarget.setAttribute('aria-pressed', mystery); if (cur) { cur.mystery = mystery; cur.revealed = false; render(false); } if (mystery) toast('Route hidden. Mossway tells you each turn as you go'); };
$('#again').onclick = async () => { const had = !!cur; await plan(true); if (had && cur) toast("Here's a different route. The back arrow brings the last one back"); };
$('#undo').onclick = () => { if (!prevRoutes.length) return; cur = prevRoutes[prevRoutes.length - 1]; prevRoutes = prevRoutes.slice(0, -1); $('#undo').hidden = !prevRoutes.length; render(true); toast('Back to your previous route'); };

/* ---------- your walks ---------- */
function renderSaved() {
  $('#savedlist').innerHTML = saved.map((w, i) => `<div class="item"><span style="flex:1"><strong>${esc(w.name)}</strong><small>${km(w.len)}, about ${mins(w.len)} min. Saved ${new Date(w.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small></span><button class="btn go" data-open="${i}">Open</button><button class="sq" data-more="${i}" aria-label="More for ${esc(w.name)}">⋯</button></div>`).join('') || '<p class="note">Nothing saved yet. Plan a walk you like, then tap Save.</p>';
  $$('#savedlist [data-open]').forEach((b) => (b.onclick = () => openSaved(saved[+b.dataset.open])));
  $$('#savedlist [data-more]').forEach((b) => (b.onclick = () => {
    const w = saved[+b.dataset.more];
    openSheet(`<h2>${esc(w.name)}</h2><p class="sub">${km(w.len)} loop</p><button class="opt" id="mgpx" style="margin-top:12px">${ICON.file}<span><b>Download as GPX</b></span></button><button class="opt" id="mdel">${ICON.trash}<span><b>Delete this walk</b></span></button>`);
    $('#mgpx').onclick = () => openGpx(w.name, w.pts.map(([lat, lon]) => ({ lat, lon })), w.from !== 'place');
    $('#mdel').onclick = () => { saved = saved.filter((x) => x !== w); store.set('saved', saved); closeSheet(); renderSaved(); toast('Walk deleted'); };
  }));
  $('#hist').innerHTML = hist.slice(0, 20).map((h) => `<div><b>${new Date(h.t).toLocaleDateString(LOC(), { weekday: 'short', day: 'numeric', month: 'short' })}</b><span>${km(h.len)}, ${h.mins} min${h.name ? ', ' + esc(h.name) : ''}</span><span>${Math.round(h.fresh * 100)}% new</span></div>`).join('') || '<p class="note">Your finished walks show up here.</p>';
}
// Save the walk in progress now and then, so if the phone closes the app it can carry on later.
function keepWalk() {
  if (!nav || nav.preview) return;
  store.set('activeWalk', { ts: Date.now(), t0: nav.t0, done: nav.done, progress: nav.progress, headingHome: nav.headingHome,
    title: cur.title || '', from: cur.from.kind, ids: nav.path.map((i) => graph.nodes[i].id), pts: nav.path.map((i) => [+graph.nodes[i].lat.toFixed(6), +graph.nodes[i].lon.toFixed(6)]) });
}
setInterval(keepWalk, 15000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keepWalk(); });
function offerResume() {
  const a = store.get('activeWalk', null);
  if (!a || Date.now() - a.ts > 4 * 36e5 || !a.pts || a.pts.length < 2) { store.del('activeWalk'); return false; }
  openSheet(`<h2>Carry on your walk?</h2><p class="lead">Mossway closed during a walk ${Math.max(1, Math.round((Date.now() - a.ts) / 6e4))} min ago. You'd done ${km(a.done + a.progress)}.</p><div class="row2"><button class="btn" id="rsno">End it</button><button class="btn go" id="rsgo">Carry on</button></div>`);
  $('#rsno').onclick = () => { store.del('activeWalk'); closeSheet(); useGps(); };
  $('#rsgo').onclick = async () => {
    closeSheet();
    const ok = await openSaved({ name: a.title || 'Your walk', pts: a.pts, ids: a.ids, len: 0, from: a.from });
    if (!ok) return;
    if (!a.title) cur.title = '';
    beginWalk(false);
    if (nav) { nav.t0 = a.t0; nav.done = a.done; nav.progress = a.progress; nav.headingHome = !!a.headingHome; updateGoHome(); }
  };
  return true;
}
async function openSaved(w) {
  show('walk');
  const s = { lat: w.pts[0][0], lon: w.pts[0][1] };
  let maxD = 0; for (const [lat, lon] of w.pts) maxD = Math.max(maxD, O.hav(s, { lat, lon }));
  try { await ensureGraph(s, Math.max(D, (maxD + 200) / 0.38)); } catch (e) { fail("Couldn't load the map for this walk", ((e && e.message) || '') + ' Check your signal and try again.', [['Try again', () => openSaved(w)]]); return false; }
  const idx = w.ids.map((id) => graph.idx.get(id));
  const path = [];
  for (let i = 0; i < idx.length; i++) {
    let n = idx[i];
    if (n === undefined) n = O.nearest(graph, { lat: w.pts[i][0], lon: w.pts[i][1] });
    if (path.length && n !== path[path.length - 1] && !O.E(graph, path[path.length - 1], n)) { const gap = O.shortest(graph, path[path.length - 1], n, (e) => e.len); if (gap) path.push(...gap.slice(1)); continue; }
    if (!path.length || n !== path[path.length - 1]) path.push(n);
  }
  idle();
  const kind = w.from === 'home' && home && O.hav(home, s) < 100 ? 'home' : 'place';
  start = { kind, name: kind === 'home' ? 'Home' : w.name, lat: s.lat, lon: s.lon }; $('#fromv').textContent = start.name;
  startNode = path[0]; comp = O.component(graph, startNode);
  cur = { path, len: O.plen(graph, path), from: { ...start }, vias: [], mystery: false, title: w.name, wx: wxWin(w.len), dark: darkFor(w.len), prof: null };
  render(true);
  const c = cur; profile(path).then((p) => { c.prof = p; if (cur === c) { drawCard(); drawSum(); } }).catch(() => { c.prof = false; });
  return true;
}

/* ---------- you ---------- */
const monday = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
const wkKey = (t) => { const d = monday(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const exploredM = () => { let s = 0; for (const v of walked.values()) s += v[4] || 0; return s; };
function streak() { let s = 0, t = Date.now(); if ((weeks[wkKey(t)] || 0) >= goal) s++; for (t -= 6048e5; (weeks[wkKey(t)] || 0) >= goal; t -= 6048e5) s++; return s; }
function weekRecap() {
  const k = wkKey(Date.now()), lk = wkKey(Date.now() - 6048e5);
  const sum = (key) => hist.filter((h) => wkKey(h.t) === key).reduce((a, h) => a + h.len, 0);
  const a = sum(k), b = sum(lk);
  if (!a && !b) return '';
  const diff = b ? Math.round(((a - b) / b) * 100) : null;
  return `<p class="note" style="margin:10px 0 0">This week: <b>${km(a)}</b> walked${diff == null ? '' : diff >= 0 ? `, up ${diff}% on last week` : `, ${-diff}% less than last week. Rest weeks count too`}.</p>`;
}
function applyRetention() { const keep = S0().keep * 864e5; hist = hist.filter((h) => Date.now() - h.t < keep); }
let mmap = null, mlay = null, photoUrls = [];
async function renderMe() {
  const tot = hist.reduce((a, h) => a + h.len, 0);
  $('#mh1').textContent = walked.size ? `${km(exploredM())} of streets explored` : 'You';
  $('#msub').textContent = walked.size ? 'Every different street and path you\'ve walked with Mossway.' : 'Your walks, goals and photos. All of it is kept on this phone, not on any server.';
  if (!mmap) {
    mmap = L.map('mmap', { zoomControl: false, attributionControl: true }).setView(home ? [home.lat, home.lon] : here ? ll(here) : [54, -2.5], home || here ? 14 : 6);
    addBasemap(mmap);
    mlay = L.layerGroup().addTo(mmap);
  }
  setTimeout(() => mmap.invalidateSize(), 50);
  mlay.clearLayers();
  const segs = [...walked.values()].map((v) => [[v[0], v[1]], [v[2], v[3]]]);
  if (segs.length) { const pl = L.polyline(segs, { className: 'mwk', weight: 4, interactive: false }).addTo(mlay); mmap.fitBounds(pl.getBounds(), { padding: [20, 20], maxZoom: 16 }); }
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], m = monday(Date.now()), ti = (new Date().getDay() + 6) % 7, n = weeks[wkKey(Date.now())] || 0, st = streak();
  $('#goal').innerHTML = `<div class="stats"><div><b data-count="${hist.length}">${hist.length}</b><span>walks</span></div><div><b data-count="${tot}" data-fmt="km">${km(tot)}</b><span>walked</span></div><div><b data-count="${exploredM()}" data-fmt="km">${km(exploredM())}</b><span>different streets</span></div></div>
   <div class="goal"><div class="hrow"><b style="font-size:1rem">Weekly goal</b><div class="seg" role="group" aria-label="Walks a week">${[2, 3, 5].map((g) => `<button data-g="${g}" aria-pressed="${goal === g}" aria-label="${g} walks a week">${g}</button>`).join('')}</div></div><p class="big"><b>${n} of ${goal}</b>walks this week${st ? `, ${st}-week streak` : ''}</p><div class="days">${days.map((l, i) => { const d = new Date(m); d.setDate(m.getDate() + i); const on = hist.some((h) => new Date(h.t).toDateString() === d.toDateString()); return `<span class="${on ? 'on' : ''}${ti === i ? ' td' : ''}"><i></i>${l}</span>`; }).join('')}</div>${weekRecap()}<p class="note" style="margin-bottom:0">Goals are weekly, so a wet or dark evening never breaks your streak. Skip any walk that doesn't feel safe.</p></div>`;
  countUp($('#goal'));
  $$('#goal [data-g]').forEach((b) => (b.onclick = () => { goal = +b.dataset.g; store.set('goal', goal); renderMe(); }));
  photoUrls.forEach((u) => URL.revokeObjectURL(u)); photoUrls = [];
  let ph = []; try { ph = await S.photos.all(); } catch {}
  store.set('photoCount', ph.length);
  { const st = X.badgeStats({ hist, exploredM: exploredM(), streak: streak(), photos: ph.length }), got = X.earned(st); store.set('badges', got);
    $('#badges').innerHTML = `<p class="note" style="margin-top:0">${got.length} of ${X.BADGES.length} earned</p><div class="badges">${X.BADGES.map((b, bi) => `<div class="badge${got.includes(b.id) ? '' : ' off'}" style="--i:${bi}">${badgeIcon(b.id)}<b>${esc(b.t)}</b><small>${esc(b.d)}</small></div>`).join('')}</div>`; }
  ph.forEach((p, i) => { L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', html: `<span class="pin-n">${i + 1}</span>`, iconSize: [28, 28] }), keyboard: false }).addTo(mlay); });
  $('#diary').innerHTML = ph.length ? `<div class="diary">${ph.map((p, i) => { const u = URL.createObjectURL(p.blob); photoUrls.push(u); return `<figure><img src="${u}" alt="Diary photo ${i + 1}, taken ${new Date(p.t).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' })} at ${hm(new Date(p.t))}"><span class="n">${i + 1}</span><button class="del" data-dd="${esc(p.id)}" aria-label="Delete photo ${i + 1}">×</button><figcaption>${new Date(p.t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}<span>${hm(new Date(p.t))}</span></figcaption></figure>`; }).join('')}</div><p class="note">Only you can see your diary. The numbers match the pins on your map.</p>` : '<p class="note">Take a photo during a walk, or add one when you finish, and it gets pinned to your map. Photos stay on this phone.</p>';
  $$('#diary [data-dd]').forEach((b) => (b.onclick = async () => { await S.photos.del(b.dataset.dd); renderMe(); toast('Photo deleted'); }));
  $('#homebox').innerHTML = home ? `<div class="item"><span style="flex:1"><strong>Home is set</strong><small>Saved on this phone only. Used for "Start from home" and Head home.</small></span><button class="btn" id="clrhome">Clear</button></div>` : `<p class="note" style="margin-top:0">Set home to start loops from your door in one tap. It's saved on this phone only.</p><button class="btn wide" id="sethome">${ICON.home}Set home to where I am now</button>`;
  const sh = $('#sethome'); if (sh) sh.onclick = async () => { try { await locate(); home = { lat: here.lat, lon: here.lon }; store.set('home', home); toast('Home saved on this phone'); renderMe(); } catch { toast("Couldn't find where you are"); } };
  const ch = $('#clrhome'); if (ch) ch.onclick = () => { home = null; store.del('home'); if (start.kind === 'home') start.kind = 'place'; renderMe(); toast('Home cleared'); };
  $('#dogbox').innerHTML = `<label class="switch"><input type="checkbox" id="dogon" role="switch"${prefs.dog ? ' checked' : ''}><span>I walk with a dog<small>Plans around cattle grids and stiles, shows water and dog bins, and warns about lead-only paths and hot pavements</small></span></label>
   <label class="fld" style="margin-top:6px">Your dog's name<input id="dogn" maxlength="24" placeholder="Optional" value="${esc(dog.name)}" autocomplete="off"></label>
   <label class="switch"><input type="checkbox" id="dogs" role="switch"${dog.sensitive ? ' checked' : ''}><span>Feels the heat more<small>Flat-faced, older, a puppy, or thick-coated. Mossway warns about heat from ${tmp(20)} instead of ${tmp(25)}</small></span></label>`;
  $('#dogon').onchange = (e) => setDog(e.target.checked);
  $('#dogn').onchange = (e) => { dog = { ...dog, name: e.target.value.trim() }; store.set('dog', dog); if (cur && !nav) render(false); };
  $('#dogs').onchange = (e) => { dog = { ...dog, sensitive: e.target.checked }; store.set('dog', dog); if (cur && !nav) plan(false); };
  $('#safety').innerHTML = `<label class="switch"><input type="checkbox" id="setvoice" role="switch"${S0().voice ? ' checked' : ''}><span>Spoken directions<small>Hear each turn and every warning</small></span></label><button class="opt" id="tips">${ICON.shield}<span><b>Safety tips</b><small>Walking alone, after dark, in bad weather</small></span></button><a class="opt" href="tel:${em().n}">${ICON.phone}<span><b>Emergency: ${em().n}</b><small>${em().mute}</small></span></a>`;
  $('#setvoice').onchange = (e) => { settings = { ...S0(), voice: e.target.checked }; store.set('settings', settings); };
  $('#tips').onclick = openTips;
  const s0 = S0();
  const uset = store.get('units', 'auto');
  $('#privacy').innerHTML = `<div class="hrow" style="min-height:58px"><span style="font-weight:700">Units<small style="display:block;font-weight:400;font-size:0.765rem;color:var(--muted)">${imperial() ? 'Miles, feet and °F' : 'Kilometres, metres and °C'}</small></span><div class="seg" role="group" aria-label="Units"><button data-u="auto" aria-pressed="${uset === 'auto'}">Auto</button><button data-u="metric" aria-pressed="${uset === 'metric'}">km</button><button data-u="imperial" aria-pressed="${uset === 'imperial'}">mi</button></div></div>
   <div class="hrow" style="min-height:58px"><span style="font-weight:700">Keep walk history<small style="display:block;font-weight:400;font-size:0.765rem;color:var(--muted)">Older walks are deleted automatically</small></span><div class="seg" role="group" aria-label="Keep walk history for"><button data-k="30" aria-pressed="${s0.keep === 30}">30 days</button><button data-k="365" aria-pressed="${s0.keep === 365}">1 year</button></div></div>
   <button class="opt" id="mydata">${ICON.file}<span><b>Download my data</b><small>Everything Mossway keeps, in one file</small></span></button>
   <button class="opt" id="wipe">${ICON.trash}<span><b>Delete everything</b><small>Walks, photos, home, reports and settings on this phone</small></span></button>
   <a class="opt" href="privacy.html">${ICON.shield}<span><b>Privacy notice</b><small>What Mossway keeps, what it sends and your rights</small></span></a>
   <a class="opt" href="terms.html">${ICON.file}<span><b>Terms and safety</b><small>Routes are suggestions. Use your own judgement</small></span></a>`;
  $$('#privacy [data-u]').forEach((b) => (b.onclick = () => { store.set('units', b.dataset.u); if (mode === 'd') distSlider(); upd(); renderMe(); if (cur && !nav) render(false); }));
  $$('#privacy [data-k]').forEach((b) => (b.onclick = () => { settings = { ...S0(), keep: +b.dataset.k }; store.set('settings', settings); applyRetention(); store.set('history', hist); renderMe(); }));
  $('#mydata').onclick = () => { S.download('mossway-data.json', JSON.stringify({ exported: new Date().toISOString(), settings: S0(), home, history: hist, savedWalks: saved.map(({ name, t, len, pts }) => ({ name, saved: new Date(t).toISOString(), metres: Math.round(len), points: pts })), streetsWalked: walked.size, pathReports: hazards, weeklyGoal: goal, weeks, dog, photos: ph.map((p) => ({ taken: new Date(p.t).toISOString(), lat: p.lat, lon: p.lon })) }, null, 2), 'application/json'); toast('Downloaded'); };
  $('#wipe').onclick = () => {
    openSheet(`<h2>Delete everything?</h2><p>This removes your walks, photos, home, saved walks, reports and settings from this phone. It can't be undone.</p><div class="row2"><button class="btn" data-close>Cancel</button><button class="btn danger" id="wipey">Delete everything</button></div>`);
    $('#wipey').onclick = async () => { S.store.keys().forEach((k) => localStorage.removeItem(k)); try { await S.photos.clear(); } catch {} await S.areas.clear(); location.reload(); };
  };
}
function setDog(on) {
  prefs.dog = on; store.set('prefs', prefs);
  $('#prefs [data-p=dog]').setAttribute('aria-pressed', on);
  if (!nav) plan(false);
  toast(on ? 'Routes now plan for walking with a dog' : 'Dog walking turned off');
}
function openTips() {
  openSheet(`<h2>Safety tips</h2><ul class="pl-list">
   <li>${ICON.share}<span><b>Tell someone</b><small>Send your route and the time you'll be back before you set off.</small></span></li>
   <li>${ICON.home}<span><b>Turn back early</b><small>Tap Head home now at any point for the quickest way back, on lit streets as far as the map knows.</small></span></li>
   <li>${ICON.sun}<span><b>Check the light</b><small>Leave time to finish before sunset, or switch on Well-lit.</small></span></li>
   <li>${ICON.cloud}<span><b>Check the weather</b><small>Mossway flags ice, heavy rain and strong wind. Footpaths and bridges ice over first.</small></span></li>
   <li>${ICON.warn}<span><b>Trust what you see</b><small>The map can be out of date. If a path looks closed, flooded or unsafe, turn back and report it.</small></span></li>
   <li>${ICON.phone}<span><b>Keep your phone charged</b><small>GPS and a lit screen use battery. Carry a power bank on longer walks.</small></span></li>
   <li>${ICON.cross}<span><b>In an emergency</b><small>Call ${em().n}. Near the coast or water, ask for the ${em().water}.</small></span></li></ul>
   ${prefs.dog ? `<h3 style="font-size:1rem;margin:4px 0 0">With ${dogName()}</h3><ul class="pl-list">
   <li>${ICON.warn}<span><b>Cows and sheep</b><small>Keep a short lead in fields with livestock. If cattle chase you, let go of the lead. Never get between cows and their calves.</small></span></li>
   <li>${ICON.sun}<span><b>Heat</b><small>If the pavement is too hot for the back of your hand after 7 seconds, it's too hot for paws. Walk early or late on warm days.</small></span></li>
   <li>${ICON.drop}<span><b>Water</b><small>Bring water. Avoid letting your dog drink from or swim in still water in summer: it can carry toxic blue-green algae.</small></span></li>
   <li>${ICON.warn}<span><b>Rivers and the sea</b><small>If your dog gets into trouble in water, don't go in after them. Call ${em().n} and ask for the fire service or ${em().water}.</small></span></li></ul>` : ''}`);
}

/* ---------- navigation between views ---------- */
function show(v) {
  if (nav && v !== 'walk') return;
  $$('.view').forEach((s) => (s.hidden = s.id !== 'v-' + v));
  $$('.tabs button').forEach((b) => (b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  $('.tabs').style.setProperty('--ti', ['walk', 'saved', 'me'].indexOf(v));
  window.scrollTo(0, 0);
  if (v === 'walk') setTimeout(() => map.invalidateSize(), 30);
  if (v === 'saved') renderSaved();
  if (v === 'me') renderMe();
}
$$('.tabs button').forEach((b) => (b.onclick = () => { if (b.dataset.v !== 'walk' && !$('#v-walk').hidden) history.pushState({ detour: 'tab' }, ''); show(b.dataset.v); }));
new ResizeObserver(() => { map.invalidateSize(); if (cur && !nav) drawProf(); }).observe($('#map'));

/* ---------- first run ---------- */
function onboard() {
  // A full-screen welcome with a flowing wave header, instead of a popup.
  const w = $('#welcome');
  $('#welbody').innerHTML = `<ul class="pl-list">
   <li>${ICON.shield}<span><b>Routes are suggestions</b><small>Maps can be out of date. Follow signs and closures, and use your own judgement near water and roads.</small></span></li>
   <li>${ICON.home}<span><b>Head home any time</b><small>During a walk, one tap finds the quickest way back, sticking to lit streets as far as the map knows.</small></span></li>
   <li>${ICON.sun}<span><b>Light and weather</b><small>Mossway checks sunset, ice, rain and wind, and sticks to lit streets after dark.</small></span></li>
   <li>${ICON.pin}<span><b>Your walks stay on this phone</b><small>Mossway has no accounts and no servers of its own. To draw maps and check the weather, it sends an approximate location to the map and weather services. <a href="privacy.html">Privacy notice</a></small></span></li></ul>
   <div class="wel-cta"><button class="btn go wide" id="obloc">${ICON.cross}Use my location</button><button class="btn wide" id="obplace" style="margin-top:10px">Choose a place instead</button>
   <p class="note" style="text-align:center;margin-bottom:0">By continuing you agree to the <a href="terms.html">terms and safety notes</a>.</p></div>`;
  w.hidden = false; document.body.classList.add('welcoming');
  requestAnimationFrame(() => { const b = $('#obloc'); try { b.focus({ preventScroll: true }); } catch {} });
  const done = () => {
    settings = S0(); store.set('settings', settings);
    if (calm()) { w.hidden = true; document.body.classList.remove('welcoming'); return; }
    w.classList.add('out'); setTimeout(() => { w.hidden = true; w.classList.remove('out'); document.body.classList.remove('welcoming'); }, 420);
  };
  $('#obloc').onclick = () => { done(); useGps(); };
  $('#obplace').onclick = () => { done(); openStart(); };
}
// Splash: the logo on deep green while the app wakes up, then it lifts away. Never holds the app up.
function splashAway() {
  const sp = $('#splash'); if (!sp) return;
  const gone = () => sp.remove();
  if (calm()) { sp.classList.add('fade'); setTimeout(gone, 260); return; }
  setTimeout(() => { sp.classList.add('lift'); setTimeout(gone, 700); }, 650);
}

/* ---------- offline and back online ---------- */
function netState() {
  $('#netbar').hidden = navigator.onLine !== false;
  if (navigator.onLine === false) return;
  // Back online: retry whatever was waiting on the network.
  if (!nav && !$('#status').hidden && start.lat != null) plan(false);
  if (!wx && start.lat != null) ensureWeather(start).then(() => { if (cur && !nav) render(false); });
}
window.addEventListener('online', netState); window.addEventListener('offline', netState);

/* ---------- boot ---------- */
window.detour = { route: () => (cur && graph ? cur.path.map((i) => ({ lat: graph.nodes[i].lat, lon: graph.nodes[i].lon })) : []) };
{
  const sp = store.get('prefs', null); if (sp) for (const k in prefs) if (k in sp) prefs[k] = !!sp[k];
  $$('#prefs .chip[data-p]').forEach((c) => c.setAttribute('aria-pressed', prefs[c.dataset.p]));
  const sd = store.get('dist', null); if (sd) D = sd; distSlider();
  applyRetention(); upd(); renderVias(); renderPicks(); drawWalked(); drawHazards(); netState();
  splashAway();
  if (!settings) onboard();
  else if (offerResume()) { /* waiting for an answer */ }
  else if (home) setStart({ kind: 'home', name: 'Home', lat: home.lat, lon: home.lon });
  else useGps();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    // A new version took over: reload once, but only at start-up and never mid-walk or with a sheet open.
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && !nav && $('#sheet').hidden && performance.now() < 20000 && !sessionStorage.getItem('detour.reloaded')) { sessionStorage.setItem('detour.reloaded', '1'); location.reload(); } });
  }
}
