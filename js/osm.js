// Street graph from OpenStreetMap, loop planning, routing and directions. Runs on the phone.
const RAD = Math.PI / 180, R = 6371000;
export const hav = (a, b) => {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
// Local flat projection in metres around a point, good to a few km.
export const proj = (o) => {
  const kx = 111320 * Math.cos(o.lat * RAD), ky = 110574;
  return {
    xy: (p) => [(p.lon - o.lon) * kx, (o.lat - p.lat) * ky],
    ll: (x, y) => ({ lat: o.lat - y / ky, lon: o.lon + x / kx }),
  };
};

const HW = 'footway|path|pedestrian|living_street|residential|service|unclassified|tertiary|secondary|primary|track|steps|cycleway|bridleway|tertiary_link|secondary_link|primary_link|trunk|trunk_link|road';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
// Asks one map data server, and if it hasn't answered within a few seconds asks the next as well,
// taking whichever answers first. Busy servers are the main cause of slow loading.
export function fetchArea(lat, lon, radius, signal) {
  // Rounded to about 100 m: the map data server never gets your exact spot.
  const R = Math.round(radius) + 120, at = `${lat.toFixed(3)},${lon.toFixed(3)}`;
  // Streets and paths, their nodes, the stiles and cattle grids on them, and things dog walkers look for.
  const q = `[out:json][timeout:50];way["highway"~"^(${HW})$"](around:${R},${at})->.w;.w out body qt;node(w.w)->.n;.n out skel qt;node.n["barrier"~"^(stile|cattle_grid)$"];out body qt;` +
    `(node["amenity"="drinking_water"](around:${R},${at});node["amenity"="water_point"](around:${R},${at});node["amenity"="waste_basket"]["waste"~"dog"](around:${R},${at});node["amenity"="dog_toilet"](around:${R},${at});node["vending"="excrement_bags"](around:${R},${at});node["leisure"="dog_park"](around:${R},${at});way["leisure"="dog_park"](around:${R},${at}););out tags center qt;`;
  return new Promise((resolve, reject) => {
    const ctrls = [];
    let next = 0, live = 0, done = false, lastErr = null, timer = 0;
    const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); ctrls.forEach((c) => c.abort()); fn(v); };
    const launch = () => {
      if (done || next >= OVERPASS.length) return;
      const url = OVERPASS[next++], ac = new AbortController(), cap = setTimeout(() => ac.abort(), 40000);
      ctrls.push(ac); live++;
      clearTimeout(timer); timer = setTimeout(launch, 6000);
      fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ac.signal })
        .then(async (r) => {
          if (!r.ok) throw new Error('Map data server said ' + r.status);
          const j = await r.json();
          if (j.remark && /error|timed out|out of memory/i.test(j.remark)) throw new Error('Map data server was too busy');
          clearTimeout(cap); finish(resolve, j);
        })
        .catch((e) => {
          clearTimeout(cap); live--;
          if (e.name === 'AbortError' && !done) e = new Error(navigator.onLine === false ? "You're offline." : 'The map data server is too slow right now.');
          else if (e instanceof TypeError) e = new Error(navigator.onLine === false ? "You're offline." : "Couldn't reach the map data server.");
          if (done) return;
          lastErr = e;
          if (next < OVERPASS.length) launch();
          else if (!live) finish(reject, lastErr || new Error('No map data server answered'));
        });
    };
    if (signal) signal.addEventListener('abort', () => finish(reject, new DOMException('Aborted', 'AbortError')));
    launch();
  });
}

const FOOT_OK = /^(yes|designated|permissive)$/;
function usable(t) {
  if (t.area === 'yes' && t.highway !== 'pedestrian') return false;
  if (t.foot === 'no' || t.foot === 'private') return false;
  if (/^(private|no|customers|delivery)$/.test(t.access || '') && !FOOT_OK.test(t.foot || '')) return false;
  if (t.highway === 'service' && /^(driveway|parking_aisle|drive-through|emergency_access)$/.test(t.service || '')) return false; // never route up someone's drive
  if (/^(trunk|trunk_link)$/.test(t.highway) && !/^(both|left|right|yes|separate)$/.test(t.sidewalk || '') && !FOOT_OK.test(t.foot || '')) return false;
  if (t.indoor === 'yes') return false;
  return true;
}
function kindOf(t) {
  const h = t.highway;
  if (/^(footway|cycleway)$/.test(h) && /^(sidewalk|crossing|access_aisle)$/.test(t.footway || '')) return 'street';
  if (/^(footway|path|track|bridleway|cycleway|steps)$/.test(h)) return 'green';
  if (/^(primary|primary_link|secondary|secondary_link|tertiary|tertiary_link)$/.test(h)) return 'main';
  if (/^(trunk|trunk_link)$/.test(h)) return 'major';
  return 'street';
}

export function buildGraph(data) {
  const pos = new Map();
  const bars = new Map(), pois = [];
  for (const e of data.elements) {
    const t = e.tags;
    if (e.type === 'node' && !pos.has(e.id)) pos.set(e.id, { lat: e.lat, lon: e.lon });
    if (!t) continue;
    if (e.type === 'node' && /^(stile|cattle_grid)$/.test(t.barrier || '')) bars.set(e.id, t.barrier === 'stile' && (t.dog_gate === 'yes' || t.dog === 'yes') ? 'stile-gate' : t.barrier);
    const type = t.leisure === 'dog_park' ? 'park' : /^(drinking_water|water_point)$/.test(t.amenity || '') ? 'water' : t.amenity === 'waste_basket' || t.amenity === 'dog_toilet' || t.vending === 'excrement_bags' ? 'bin' : '';
    const c = e.type === 'node' ? e : e.center;
    if (type && c && c.lat != null) pois.push({ type, lat: c.lat, lon: c.lon, name: t.name || '', dog: t.dog || '' });
  }
  // Edges live in each node's adjacency list (a node has only a few), so there is no big string-keyed map to build.
  const g = { nodes: [], idx: new Map(), adj: [], edgeList: [], pois };
  let byOsm = null; // built only when first needed (finishing a walk)
  Object.defineProperty(g, 'byOsm', { get() { if (!byOsm) { byOsm = new Map(); for (const e of g.edgeList) byOsm.set(e.ok, e); } return byOsm; } });
  const ni = (id) => {
    let i = g.idx.get(id);
    if (i === undefined) { i = g.nodes.length; const p = pos.get(id); g.nodes.push({ id, lat: p.lat, lon: p.lon }); g.adj.push([]); g.idx.set(id, i); }
    return i;
  };
  for (const w of data.elements) {
    if (w.type !== 'way' || !w.nodes) continue;
    const t = w.tags || {};
    if (!t.highway || !usable(t)) continue;
    const kind = kindOf(t);
    const lit = /^(yes|24\/7|automatic|sunset-sunrise|limited)$/.test(t.lit || '') ? 1 : t.lit === 'no' ? 0 : -1;
    const noPave = (kind === 'main' || kind === 'major' || t.highway === 'unclassified') && /^(no|none)$/.test(t.sidewalk || '') && !FOOT_OK.test(t.foot || '');
    const name = t.name || t.ref || '', hw = t.highway, steps = hw === 'steps', surface = t.surface || '', dog = t.dog || '', track = hw === 'track' || hw === 'bridleway';
    for (let k = 1; k < w.nodes.length; k++) {
      const a = w.nodes[k - 1], b = w.nodes[k], pa = pos.get(a), pb = pos.get(b);
      if (!pa || !pb || a === b) continue;
      const ia = ni(a), ib = ni(b), adjA = g.adj[ia];
      let dup = false; for (let q = 0; q < adjA.length; q++) if (adjA[q][0] === ib) { dup = true; break; }
      if (dup) continue;
      // flat-earth distance: plenty accurate over a few metres and much cheaper than haversine
      const dx = (pb.lon - pa.lon) * Math.cos(((pa.lat + pb.lat) / 2) * RAD) * 111320, dy = (pb.lat - pa.lat) * 110574;
      const e = { i: g.edgeList.length, a: ia, b: ib, ok: a < b ? a + '-' + b : b + '-' + a, len: Math.sqrt(dx * dx + dy * dy), kind, lit, name, hw, steps, noPave, surface, dog, bar: bars.get(b) || bars.get(a) || '', track };
      g.edgeList.push(e);
      adjA.push([ib, e]); g.adj[ib].push([ia, e]);
    }
  }
  return g;
}
// Is this edge lit? OSM often leaves town streets untagged; UK streets are almost always lit, footpaths often aren't.
export const isLit = (e) => e.lit === 1 || (e.lit === -1 && e.kind !== 'green');
export const key = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
export const E = (g, a, b) => { const l = g.adj[a]; for (let q = 0; q < l.length; q++) if (l[q][0] === b) return l[q][1]; return undefined; };

export function component(g, s) {
  const seen = new Uint8Array(g.nodes.length), q = [s]; seen[s] = 1;
  while (q.length) { const u = q.pop(); for (const [v] of g.adj[u]) if (!seen[v]) { seen[v] = 1; q.push(v); } }
  return seen;
}
export function nearest(g, p, comp, filter) {
  let b = -1, bd = Infinity;
  for (let i = 0; i < g.nodes.length; i++) {
    if (comp && !comp[i]) continue;
    if (filter && !filter(i)) continue;
    const n = g.nodes[i], d = (n.lat - p.lat) ** 2 + ((n.lon - p.lon) * Math.cos(p.lat * RAD)) ** 2;
    if (d < bd) { bd = d; b = i; }
  }
  return b;
}

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(p, v) { const a = this.a; a.push([p, v]); let i = a.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; } }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } }
    return top;
  }
}
export function shortest(g, s, t, w) {
  if (s === t) return [s];
  const n = g.nodes.length, d = new Float64Array(n).fill(Infinity), pr = new Int32Array(n).fill(-1), h = new Heap();
  d[s] = 0; h.push(0, s);
  while (h.size) {
    const [du, u] = h.pop();
    if (du > d[u]) continue;
    if (u === t) break;
    for (const [v, e] of g.adj[u]) { const nd = du + w(e); if (nd < d[v]) { d[v] = nd; pr[v] = u; h.push(nd, v); } }
  }
  if (d[t] === Infinity) return null;
  const p = [t]; while (p[p.length - 1] !== s) p.push(pr[p[p.length - 1]]);
  return p.reverse();
}

// prefs: scenic quiet lit flat fresh icy wet windy dog hot. ctx: used Set, walked Set of osm keys, block/soft Sets of osm keys.
export function weigher(p, ctx) {
  return (e) => {
    if (e.noPave || ctx.block.has(e.ok) || (p.dog && e.dog === 'no')) return e.len * 1e4;
    let x = ctx.soft.has(e.ok) ? 2.5 : 1;
    const g = e.kind === 'green';
    if (p.scenic) x *= g ? (p.lit && !isLit(e) ? 1 : 0.4) : e.kind === 'main' ? 1.6 : e.kind === 'major' ? 2.5 : 1;
    if (p.quiet) x *= e.kind === 'main' ? 2.6 : e.kind === 'major' ? 4 : g ? 0.8 : 1;
    if (p.lit) x *= isLit(e) ? (e.kind === 'main' ? 0.85 : 1) : 4;
    if (p.flat && e.steps) x *= 8;
    if (p.icy) { if (e.steps) x *= 5; if (g) x *= 1.5; }
    if (p.wet && g && !/^(asphalt|paved|concrete|paving_stones)$/.test(e.surface)) x *= 2;
    if (p.windy && g) x *= 1.6;
    if (p.fresh && ctx.walked && ctx.walked.has(e.ok)) x *= 1.9;
    if (e.kind === 'major') x *= 1.5;
    if (p.dog) {
      if (e.bar === 'cattle_grid') x *= 12; // paws and legs get caught
      else if (e.bar === 'stile') x *= 3; // most dogs have to be lifted over
      if (e.kind === 'major') x *= 2; else if (e.kind === 'main') x *= 1.3;
    }
    if (p.hot) x *= g && !/^(asphalt|paved|concrete|paving_stones)$/.test(e.surface) ? 0.7 : 1.3; // grass and earth stay cooler than tarmac
    if (ctx.used.has(e.i)) x *= 5;
    return e.len * x;
  };
}
export const plen = (g, p) => { let l = 0; for (let q = 1; q < p.length; q++) l += E(g, p[q - 1], p[q]).len; return l; };

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function chain(g, stops, prefs, ctx) {
  const used = new Set(), w = weigher(prefs, { ...ctx, used }), path = [stops[0]];
  for (let i = 1; i < stops.length; i++) {
    const p = shortest(g, path[path.length - 1], stops[i], w);
    if (!p) continue;
    for (let q = 1; q < p.length; q++) { used.add(E(g, p[q - 1], p[q]).i); path.push(p[q]); }
  }
  return path;
}
// A loop of about D metres from start through optional stops.
export function makeLoop(g, start, D, prefs, seed, ctx, vias = [], comp) {
  const r0 = rng(seed), o = g.nodes[start], P = proj(o);
  const greenNode = (i) => g.adj[i].some(([, e]) => e.kind === 'green');
  const pick = (x, y) => {
    const p = P.ll(x, y);
    if (prefs.scenic) { const b = nearest(g, p, comp, greenNode); if (b >= 0 && hav(g.nodes[b], p) < 250) return b; }
    return nearest(g, p, comp);
  };
  const ang = (n, th) => { const [x, y] = P.xy(g.nodes[n]); return (((Math.atan2(y, x) - th) % 6.2832) + 6.2832) % 6.2832; };
  let best = null;
  for (let c = 0; c < 5; c++) {
    const th = r0() * Math.PI * 2, spr = 0.8 + r0() * 0.7;
    let r = D / 3.7;
    for (let it = 0; it < 4; it++) {
      const A = pick(Math.cos(th) * r, Math.sin(th) * r), B = pick(Math.cos(th + spr) * r, Math.sin(th + spr) * r);
      const wps = [A, B, ...vias].sort((m, n) => ang(m, th) - ang(n, th));
      const path = chain(g, [start, ...wps, start], prefs, ctx), len = plen(g, path), err = Math.abs(len - D) / D;
      if (path.length > 2 && (!best || err < best.err)) best = { path, len, err };
      if (err < 0.07) return best;
      r *= Math.min(1.5, Math.max(0.65, D / Math.max(len, D * 0.3)));
    }
  }
  return best;
}

export function stats(g, path, walked) {
  let len = 0, green = 0, lit = 0, fresh = 0, steps = 0, main = 0, lead = 0, stiles = 0, grids = 0, track = 0;
  let lastBar = '';
  for (let q = 1; q < path.length; q++) {
    const e = E(g, path[q - 1], path[q]);
    len += e.len;
    if (e.kind === 'green') green += e.len;
    if (isLit(e)) lit += e.len;
    if (!walked || !walked.has(e.ok)) fresh += e.len;
    if (e.steps) steps++;
    if (e.kind === 'main' || e.kind === 'major') main += e.len;
    if (e.dog === 'leashed' || e.kind === 'main' || e.kind === 'major') lead += e.len;
    if (e.track) track += e.len;
    if (e.bar && e.bar !== lastBar) { if (e.bar === 'cattle_grid') grids++; else stiles++; }
    lastBar = e.bar;
  }
  return { len, green: green / len || 0, lit: lit / len || 0, fresh: fresh / len || 0, steps, main: main / len || 0, lead: lead / len || 0, stiles, grids, track: track / len || 0 };
}

export function ename(e) {
  if (!e) return '';
  if (e.name) return e.name;
  if (e.steps) return 'the steps';
  if (e.hw === 'track') return 'the track';
  if (e.kind === 'green') return 'the footpath';
  if (e.hw === 'footway') return 'the pavement';
  if (e.hw === 'service') return 'the lane';
  return 'the unnamed road';
}
// Turn-by-turn steps. darkAt(metresIn) says if it will be dark at that point; hazards is a Map osmKey -> type.
export function directions(g, p, { darkAt = () => false, hazards = new Map(), back = 'Arrive back at the start', dog = false } = {}) {
  if (p.length < 2) return [];
  const cum = [0];
  for (let q = 1; q < p.length; q++) cum.push(cum[q - 1] + E(g, p[q - 1], p[q]).len);
  const P = proj(g.nodes[p[0]]), out = [];
  let prev = ename(E(g, p[0], p[1]));
  out.push({ d: 0, dir: 0, v: 'Head off', t: 'Head off along ' + prev });
  for (let q = 1; q < p.length; q++) {
    const e = E(g, p[q - 1], p[q]), hz = hazards.get(e.ok), pe = q > 1 ? E(g, p[q - 2], p[q - 1]) : null;
    if (hz && !(pe && hazards.get(pe.ok) === hz)) out.push({ d: cum[q - 1], dir: 0, warn: 1, v: hz + ' ahead', t: `${hz} reported ahead`, tail: 'Take care, or tap Head home now' });
    if (!isLit(e) && darkAt(cum[q - 1]) && !(pe && !isLit(pe))) out.push({ d: cum[q - 1], dir: 0, warn: 1, v: 'Unlit path ahead', t: 'Unlit path ahead. Use a torch', tail: 'Use a torch, or tap Head home now for a lit way back' });
    if (e.steps && !(pe && pe.steps)) out.push({ d: cum[q - 1], dir: 0, warn: 1, v: 'Steps ahead', t: 'Steps ahead', tail: 'Take care, especially in the wet or ice' });
    if (dog) {
      if (e.bar && !(pe && pe.bar === e.bar)) out.push(e.bar === 'cattle_grid'
        ? { d: cum[q - 1], dir: 0, warn: 1, v: 'Cattle grid ahead', t: 'Cattle grid ahead. Use the side gate', tail: 'Never let your dog walk over it. Use the gate at the side' }
        : { d: cum[q - 1], dir: 0, warn: 1, v: 'Stile ahead', t: e.bar === 'stile-gate' ? 'Stile ahead, with a dog gate' : 'Stile ahead. You may need to lift your dog', tail: e.bar === 'stile-gate' ? 'Use the dog gate at the side' : 'Lift your dog over, or look for a gap at the side' });
      const lead = (x) => x && (x.dog === 'leashed' || x.kind === 'main' || x.kind === 'major');
      if (lead(e) && !lead(pe)) out.push({ d: cum[q - 1], dir: 0, warn: 1, v: 'Lead on ahead', t: e.dog === 'leashed' ? 'Dogs on leads from here' : 'Busy road ahead. Lead on', tail: e.dog === 'leashed' ? 'Signs say dogs on leads along here' : 'Clip the lead on before the road' });
    }
    if (q === p.length - 1) break;
    const [ax0, ay0] = P.xy(g.nodes[p[q - 1]]), [bx0, by0] = P.xy(g.nodes[p[q]]), [cx0, cy0] = P.xy(g.nodes[p[q + 1]]);
    const ax = bx0 - ax0, ay = by0 - ay0, bx = cx0 - bx0, by = cy0 - by0;
    const angle = (Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * 180) / Math.PI;
    const nm = ename(E(g, p[q], p[q + 1]));
    if (nm === prev && Math.abs(angle) < 50) continue;
    if (nm !== prev && Math.abs(angle) < 25 && E(g, p[q], p[q + 1]).len < 15) continue; // tiny kinks at crossings
    const sd = angle > 0 ? 'right' : 'left', a = Math.abs(angle);
    const v = a < 25 ? 'Carry on' : a < 60 ? 'Bear ' + sd : a < 135 ? 'Turn ' + sd : 'Sharp ' + sd;
    out.push({ d: cum[q], dir: a < 25 ? 0 : Math.round(angle), v, t: `${v} ${nm === prev ? 'along' : 'onto'} ${nm}` });
    prev = nm;
  }
  out.push({ d: cum[cum.length - 1], dir: 0, end: 1, v: 'Arrive', t: back });
  return out.sort((a, b) => a.d - b.d);
}

// Evenly spaced points along a path, for elevation lookups.
export function samplePoints(g, p, n) {
  const pts = p.map((i) => g.nodes[i]), cum = [0];
  for (let q = 1; q < pts.length; q++) cum.push(cum[q - 1] + hav(pts[q - 1], pts[q]));
  const T = cum[cum.length - 1], out = [];
  let q = 1;
  for (let k = 0; k < n; k++) {
    const d = (T * k) / (n - 1);
    while (q < cum.length - 1 && cum[q] < d) q++;
    const a = pts[q - 1], b = pts[q], u = Math.max(0, Math.min(1, (d - cum[q - 1]) / (cum[q] - cum[q - 1] || 1)));
    out.push({ lat: a.lat + (b.lat - a.lat) * u, lon: a.lon + (b.lon - a.lon) * u, d });
  }
  return out;
}
