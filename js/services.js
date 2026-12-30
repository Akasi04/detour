// Weather, heights, place search, storage on the phone, sun times and GPX.
// fetch with a time limit, so a stalled connection (one bar, a train tunnel) never spins forever.
export async function tfetch(url, opts = {}, ms = 12000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  if (opts.signal) opts.signal.addEventListener('abort', () => ac.abort());
  try { return await fetch(url, { ...opts, signal: ac.signal }); }
  catch (e) {
    if (e.name === 'AbortError' && !(opts.signal && opts.signal.aborted)) throw new Error(navigator.onLine === false ? "You're offline." : 'The connection is too slow right now.');
    if (e instanceof TypeError) throw new Error(navigator.onLine === false ? "You're offline." : "Couldn't connect.");
    throw e;
  }
  finally { clearTimeout(t); }
}
export const store = {
  get(k, d) { try { const v = localStorage.getItem('detour.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('detour.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem('detour.' + k); } catch {} },
  keys() { try { return Object.keys(localStorage).filter((k) => k.startsWith('detour.')); } catch { return []; } },
};

// Open-Meteo: free, no key. Hourly temperature, rain and gusts, plus today's sunrise and sunset for this exact place.
let wxCache = null;
export async function weather(lat, lon) {
  if (wxCache && Date.now() - wxCache.t < 20 * 60e3 && Math.abs(wxCache.lat - lat) < 0.05 && Math.abs(wxCache.lon - lon) < 0.05) return wxCache.v;
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&hourly=temperature_2m,precipitation,wind_gusts_10m,weather_code&daily=sunrise,sunset&timezone=auto&timeformat=unixtime&forecast_days=2&wind_speed_unit=mph`;
  // A forecast fetched in the last 20 minutes for (roughly) the same place is reused, even after reopening the app.
  let j = null;
  try { const c = store.get('wx', null); if (c && Date.now() - c.t < 20 * 60e3 && Math.abs(c.lat - lat) < 0.05 && Math.abs(c.lon - lon) < 0.05) j = c.j; } catch {}
  if (!j) {
    const r = await tfetch(u, {}, 12000);
    if (!r.ok) throw new Error('Weather server said ' + r.status);
    j = await r.json();
    store.set('wx', { t: Date.now(), lat, lon, j });
  }
  const h = j.hourly;
  const v = {
    hours: h.time.map((t, i) => ({ t: t * 1000, temp: Math.round(h.temperature_2m[i]), rain: h.precipitation[i], gust: Math.round(h.wind_gusts_10m[i]), code: h.weather_code[i] })),
    days: j.daily.time.map((t, i) => ({ rise: new Date(j.daily.sunrise[i] * 1000), set: new Date(j.daily.sunset[i] * 1000) })),
  };
  wxCache = { t: Date.now(), lat, lon, v };
  return v;
}
// What the weather does during a walk from now for `minutes`.
export function wxWindow(wx, minutes, from = Date.now()) {
  const end = from + minutes * 60e3, hs = wx.hours.filter((h) => h.t + 36e5 > from && h.t < end);
  if (!hs.length) return null;
  const now = hs[0], minT = Math.min(...hs.map((h) => h.temp)), maxT = Math.max(...hs.map((h) => h.temp)), gmax = Math.max(...hs.map((h) => h.gust));
  const wet = hs.find((h) => h.rain >= 0.2), heavy = hs.find((h) => h.rain >= 2.5);
  const recentRain = wx.hours.some((h) => h.t <= from && h.t > from - 6 * 36e5 && h.rain >= 0.2);
  const ice = minT <= 1 && (minT <= -1 || recentRain || !!wet);
  return { now, minT, maxT, gmax, wet, heavy, gust: gmax >= 40, ice, frost: minT <= 1, warn: !!heavy || gmax >= 40 || ice };
}
// The next start time today that is dry, calm, above freezing, not too hot (hotMax, for dogs) and back before sunset.
export function betterTime(wx, minutes, sun, hotMax = Infinity) {
  const now = Date.now();
  for (const h of wx.hours) {
    if (h.t <= now || h.t < sun.rise || h.t + minutes * 60e3 > sun.set) continue;
    const w = wxWindow(wx, minutes, h.t);
    if (w && !w.wet && !w.gust && w.minT > 1 && w.maxT < hotMax) return new Date(h.t);
  }
  return null;
}
const CODES = [[0, 'clear'], [3, 'cloudy'], [48, 'fog'], [57, 'drizzle'], [67, 'rain'], [77, 'snow'], [82, 'showers'], [86, 'snow showers'], [99, 'thunderstorms']];
export const wxWord = (c) => (CODES.find(([n]) => c <= n) || [0, ''])[1];

// Fallback sun times when the weather can't be fetched.
export function sunCalc(lat, lng, day = new Date()) {
  const R = Math.PI / 180, noon = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
  const d = noon / 864e5 - 0.5 + 2440588 - 2451545, lw = -lng * R, phi = lat * R, n = Math.round(d - 0.0009 - lw / (2 * Math.PI));
  const ds = 0.0009 + lw / (2 * Math.PI) + n, M = R * (357.5291 + 0.98560028 * ds);
  const L = M + R * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + R * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(L) * Math.sin(R * 23.4397)), Jnoon = 2451545 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const w = Math.acos((Math.sin(-0.833 * R) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
  const Jset = 2451545 + (0.0009 + (w + lw) / (2 * Math.PI) + n) + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const toD = (j) => new Date((j + 0.5 - 2440588) * 864e5);
  return { rise: toD(Jnoon - (Jset - Jnoon)), set: toD(Jset) };
}

// Heights along a route, up to 100 points in one call.
export async function heights(pts) {
  const u = `https://api.open-meteo.com/v1/elevation?latitude=${pts.map((p) => p.lat.toFixed(4)).join(',')}&longitude=${pts.map((p) => p.lon.toFixed(4)).join(',')}`;
  const r = await tfetch(u, {}, 15000);
  if (!r.ok) throw new Error('Height server said ' + r.status);
  return (await r.json()).elevation;
}

// Place search through OpenStreetMap's Nominatim, near a point. One search at a time, on submit only.
export async function searchPlaces(q, near) {
  const vb = near ? `&viewbox=${near.lon - 0.08},${near.lat + 0.05},${near.lon + 0.08},${near.lat - 0.05}` : '';
  const r = await tfetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&q=${encodeURIComponent(q)}${vb}`, { headers: { 'Accept-Language': 'en-GB' } }, 12000);
  if (!r.ok) throw new Error('Search server said ' + r.status);
  return (await r.json()).map((p) => ({ name: p.name || p.display_name.split(',')[0], sub: p.display_name.split(',').slice(1, 3).join(',').trim(), lat: +p.lat, lon: +p.lon, kind: p.addresstype || p.type }));
}

// Photos live in IndexedDB on the phone, never uploaded.
const dbp = () => new Promise((res, rej) => {
  const r = indexedDB.open('detour', 2);
  r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' }); if (!db.objectStoreNames.contains('areas')) db.createObjectStore('areas', { keyPath: 'k' }); };
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const tx = async (mode, fn, name = 'photos') => { const db = await dbp(); return new Promise((res, rej) => { const t = db.transaction(name, mode), s = t.objectStore(name), out = fn(s); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); };
export const photos = {
  add: (p) => tx('readwrite', (s) => s.put(p)),
  all: async () => ((await tx('readonly', (s) => s.getAll())) || []).sort((a, b) => b.t - a.t),
  del: (id) => tx('readwrite', (s) => s.delete(id)),
  clear: () => tx('readwrite', (s) => s.clear()),
};
// Map data for places you've walked, kept on the phone for a week so the map opens straight away next time.
const AREA_DAYS = 7, AREA_MAX = 4;
const near = (a, b) => { const R = Math.PI / 180, x = (b.lon - a.lon) * R * Math.cos(((a.lat + b.lat) / 2) * R), y = (b.lat - a.lat) * R; return Math.hypot(x, y) * 6371000; };
export const areas = {
  list: () => store.get('areas', []).filter((a) => Date.now() - a.t < AREA_DAYS * 864e5),
  // A saved area that covers a circle of radius `need` around c, if there is one.
  find(c, need) { return this.list().find((a) => near(a, c) + need <= a.r) || null; },
  async get(k) { try { const v = await tx('readonly', (s) => s.get(k), 'areas'); return v ? v.data : null; } catch { return null; } },
  async put(c, r, data) {
    try {
      const k = 'a' + Date.now(), keep = this.list().slice(0, AREA_MAX - 1), drop = store.get('areas', []).filter((a) => !keep.some((b) => b.k === a.k));
      await tx('readwrite', (s) => s.put({ k, data }), 'areas');
      for (const a of drop) await tx('readwrite', (s) => s.delete(a.k), 'areas');
      store.set('areas', [{ k, lat: c.lat, lon: c.lon, r, t: Date.now() }, ...keep]);
    } catch { /* no space: just don't cache */ }
  },
  async clear() { try { await tx('readwrite', (s) => s.clear(), 'areas'); } catch {} store.del('areas'); },
};
export function shrink(file, max = 1280) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob((b) => (b ? res(b) : rej()), 'image/jpeg', 0.8); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(); };
    img.src = u;
  });
}

export function gpx(name, pts) {
  const x = (s) => String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Mossway" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${x(name)}</name><trkseg>\n${pts.map((p) => `<trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"/>`).join('\n')}\n</trkseg></trk>\n</gpx>\n`;
}
export function download(name, text, type) {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type }));
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
