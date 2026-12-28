// The background map. A modern vector map from OpenFreeMap (free, no key), recoloured in a soft
// Apple Maps style, with clear footpaths for walkers. Falls back to plain OpenStreetMap tiles
// when the phone has no WebGL or OpenFreeMap can't be reached.
const L = window.L;
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const ATTR = '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const OSM_ATTR = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const darkQ = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false, addEventListener() {} };

const PAL = {
  light: {
    bg: '#f3f1ec', park: '#cfe8c2', wood: '#c2e1b2', grass: '#d3eac6', water: '#a6d1f5', waterText: '#3d6f9e',
    building: '#e6e2db', buildingLine: '#d9d4cc', pitch: '#d6eacb', sand: '#f3ecd2', ice: '#eef4f6', hospital: '#f6e3e3', school: '#f0eddc',
    minor: '#ffffff', minorCase: '#dedad3', mid: '#ffffff', midCase: '#d6d0c6', major: '#fde8a2', majorCase: '#ecd17d', motor: '#f8c86a', motorCase: '#dfa94a',
    path: '#b79f78', rail: '#c9c6c0', boundary: '#b9b4ab',
    text: '#4f555c', textStrong: '#2b3036', halo: '#ffffff', poi: '#6b7178',
  },
  dark: {
    bg: '#141c18', park: '#1c3326', wood: '#1d3728', grass: '#1f3529', water: '#163248', waterText: '#7fb0d8',
    building: '#1f2823', buildingLine: '#28322c', pitch: '#1f3529', sand: '#2a2a22', ice: '#1d2629', hospital: '#2c2226', school: '#24271f',
    minor: '#2b3430', minorCase: '#202925', mid: '#333d38', midCase: '#25302a', major: '#4a4630', majorCase: '#3a3726', motor: '#5c5131', motorCase: '#463e26',
    path: '#7d8f7a', rail: '#39423d', boundary: '#4b554f',
    text: '#b8c4bd', textStrong: '#dfe8e2', halo: '#141c18', poi: '#93a19a',
  },
};

// Colour a layer by its id. Returns paint properties to set, or null to hide the layer.
function recolour(l, c) {
  const id = l.id, t = l.type;
  if (/^(natural_earth|building-3d|road_one_way|road_area_pattern|highway-shield|road_shield|aeroway)/.test(id)) return null;
  if (/_hatching$/.test(id)) return null;
  if (t === 'background') return { 'background-color': c.bg };
  if (id === 'park') return { 'fill-color': c.park, 'fill-outline-color': c.park, 'fill-opacity': 1 };
  if (id === 'park_outline') return null;
  if (id === 'landcover_wood') return { 'fill-color': c.wood, 'fill-opacity': 0.9 };
  if (id === 'landcover_grass') return { 'fill-color': c.grass, 'fill-opacity': 0.9 };
  if (id === 'landcover_ice') return { 'fill-color': c.ice };
  if (id === 'landcover_sand') return { 'fill-color': c.sand };
  if (/^landuse_(pitch|track)$/.test(id)) return { 'fill-color': c.pitch };
  if (id === 'landuse_cemetery') return { 'fill-color': c.grass };
  if (id === 'landuse_hospital') return { 'fill-color': c.hospital };
  if (id === 'landuse_school') return { 'fill-color': c.school };
  if (/^landuse_residential|landcover_wetland/.test(id)) return t === 'fill' ? { 'fill-color': c.bg, 'fill-opacity': 0 } : {};
  if (id === 'water') return { 'fill-color': c.water };
  if (/^waterway/.test(id) && t === 'line') return { 'line-color': c.water };
  if (id === 'building') return { 'fill-color': c.building, 'fill-outline-color': c.buildingLine };
  if (/^boundary/.test(id)) return { 'line-color': c.boundary };
  if (t === 'line' && /rail/.test(id)) return { 'line-color': c.rail };
  if (t === 'line' && /path_pedestrian/.test(id)) {
    if (/casing/.test(id)) return null;
    return { 'line-color': c.path, 'line-opacity': 0.9 };
  }
  if (t === 'line' && /(road|tunnel|bridge)_/.test(id)) {
    const cas = /casing/.test(id);
    if (/motorway/.test(id)) return { 'line-color': cas ? c.motorCase : c.motor };
    if (/trunk_primary|_link/.test(id)) return { 'line-color': cas ? c.majorCase : c.major };
    if (/secondary_tertiary/.test(id)) return { 'line-color': cas ? c.midCase : c.mid };
    return { 'line-color': cas ? c.minorCase : c.minor };
  }
  if (t === 'symbol') {
    const p = {};
    if (l.paint && 'text-color' in l.paint) p['text-color'] = /^label_(city|town|country)/.test(id) ? c.textStrong : /^water/.test(id) ? c.waterText : /^poi/.test(id) ? c.poi : c.text;
    if (l.paint && 'text-halo-color' in l.paint || /^(label|highway-name|poi|water)/.test(id)) { p['text-halo-color'] = c.halo; p['text-halo-width'] = 1.4; }
    return p;
  }
  return {};
}

// The style is cached on the phone for a week, so repeat visits skip that download.
let baseStyle = null;
async function loadStyle() {
  if (baseStyle) return baseStyle;
  try { const c = JSON.parse(localStorage.getItem('detour.mapstyle') || 'null'); if (c && Date.now() - c.t < 7 * 864e5) return (baseStyle = c.s); } catch {}
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15000);
  const r = await fetch(STYLE_URL, { signal: ac.signal }).finally(() => clearTimeout(t));
  if (!r.ok) throw new Error('Map style server said ' + r.status);
  baseStyle = await r.json();
  try { localStorage.setItem('detour.mapstyle', JSON.stringify({ t: Date.now(), s: baseStyle })); } catch {}
  return baseStyle;
}
// The map-drawing library is big (about 200 KB zipped), so it loads after the app is already usable.
const script = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
let libP = null;
function loadLib() {
  if (!libP) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/maplibre/maplibre-gl.css'; document.head.appendChild(css);
    libP = script('vendor/maplibre/maplibre-gl.js').then(() => script('vendor/maplibre/leaflet-maplibre-gl.js'));
  }
  return libP;
}
function themed(dark) {
  const c = dark ? PAL.dark : PAL.light, s = JSON.parse(JSON.stringify(baseStyle));
  s.layers = s.layers.filter((l) => {
    const p = recolour(l, c);
    if (p === null) return false;
    l.paint = { ...(l.paint || {}), ...p };
    // Walkers need paths: make footpaths a clear dashed line from street level, like a trail map.
    if (l.type === 'line' && /path_pedestrian/.test(l.id) && !/casing/.test(l.id)) {
      l.paint['line-dasharray'] = [2, 1.2];
      l.paint['line-width'] = ['interpolate', ['exponential', 1.4], ['zoom'], 14, 1, 16, 2, 18, 3.5];
      l.minzoom = Math.min(l.minzoom ?? 14, 13);
    }
    return true;
  });
  delete s.sources.ne2_shaded;
  return s;
}
// MapLibre 4 needs WebGL 2 (iPhone iOS 15+, any recent Android); older phones get the plain map.
const hasWebGL = () => { try { return !!(window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2')); } catch { return false; } };

function rasterFallback(m) {
  m.getContainer().classList.add('osmbase');
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: OSM_ATTR }).addTo(m);
}

// Adds the background map to a Leaflet map. Never throws: the worst case is the plain OSM map.
export async function addBasemap(m) {
  if (!hasWebGL()) return rasterFallback(m);
  let gl;
  try {
    await Promise.all([loadLib(), loadStyle()]);
    if (!window.maplibregl || !L.maplibreGL) throw new Error('no map library');
    gl = L.maplibreGL({ style: themed(darkQ.matches), attributionControl: false, interactive: false }).addTo(m);
  } catch {
    return rasterFallback(m);
  }
  m.attributionControl && m.attributionControl.addAttribution(ATTR);
  m.getContainer().classList.add('glbase');
  const glMap = gl.getMaplibreMap();
  let errs = 0;
  glMap.on('error', () => { if (++errs === 12) { m.removeLayer(gl); m.attributionControl && m.attributionControl.removeAttribution(ATTR); rasterFallback(m); } });
  darkQ.addEventListener('change', () => { if (m.hasLayer(gl)) glMap.setStyle(themed(darkQ.matches)); });
  return gl;
}
