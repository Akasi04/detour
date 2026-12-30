// Things that keep walking fun: badges, a shareable walk card, quick picks and haptics.
// All of it works on the phone alone, with nothing uploaded.

/* ---------- badges ---------- */
// Each badge is earned from your own walk history. `t` is a short title, `d` how to earn it.
export const BADGES = [
  { id: 'first', t: 'First steps', d: 'Finish your first walk', ok: (s) => s.walks >= 1 },
  { id: 'five', t: 'Getting going', d: 'Finish 5 walks', ok: (s) => s.walks >= 5 },
  { id: 'k10', t: '10 km club', d: 'Walk 10 km in total', ok: (s) => s.total >= 10000 },
  { id: 'k50', t: 'Half century', d: 'Walk 50 km in total', ok: (s) => s.total >= 50000 },
  { id: 'k100', t: 'Hundred club', d: 'Walk 100 km in total', ok: (s) => s.total >= 100000 },
  { id: 'long', t: 'Long haul', d: 'Walk 8 km in one go', ok: (s) => s.longest >= 8000 },
  { id: 'trail', t: 'Trailblazer', d: 'A walk that was 90% new to you', ok: (s) => s.bestFresh >= 0.9 && s.walks >= 2 },
  { id: 'explore', t: 'Explorer', d: 'Walk 25 km of different streets', ok: (s) => s.explored >= 25000 },
  { id: 'streak', t: 'In the habit', d: 'Hit your weekly goal 3 weeks running', ok: (s) => s.streak >= 3 },
  { id: 'early', t: 'Early bird', d: 'Finish a walk before 8am', ok: (s) => s.early },
  { id: 'night', t: 'Bright idea', d: 'Walk after dark on well-lit streets', ok: (s) => s.litNight },
  { id: 'dog', t: "Dog's best friend", d: 'Finish 5 walks with your dog', ok: (s) => s.dogWalks >= 5 },
  { id: 'photo', t: 'Snapshot', d: 'Add 5 photos to your diary', ok: (s) => s.photos >= 5 },
];
export function badgeStats({ hist, exploredM, streak, photos }) {
  return {
    walks: hist.length,
    total: hist.reduce((a, h) => a + h.len, 0),
    longest: hist.reduce((a, h) => Math.max(a, h.len), 0),
    bestFresh: hist.reduce((a, h) => Math.max(a, h.len > 500 ? h.fresh : 0), 0),
    explored: exploredM,
    streak,
    early: hist.some((h) => new Date(h.t).getHours() < 8 && new Date(h.t).getHours() >= 4),
    litNight: hist.some((h) => h.dark && h.lit),
    dogWalks: hist.filter((h) => h.dog).length,
    photos,
  };
}
export const earned = (st) => BADGES.filter((b) => b.ok(st)).map((b) => b.id);

/* ---------- celebration ---------- */
// A short burst of leaves, skipped when the phone asks for reduced motion.
export function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const cols = ['#2f7a55', '#7fd3a3', '#f8c86a', '#1a73e8', '#bfe9cf'];
  for (let i = 0; i < 36; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + '%';
    s.style.background = cols[i % cols.length];
    s.style.animationDelay = Math.random() * 0.4 + 's';
    s.style.animationDuration = 1.4 + Math.random() * 1 + 's';
    s.style.setProperty('--r', (Math.random() * 720 - 360).toFixed(0) + 'deg');
    s.style.setProperty('--x', (Math.random() * 120 - 60).toFixed(0) + 'px');
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3000);
}

/* ---------- haptics ---------- */
// Buzz before a turn, longer for a warning. Android phones support this; iPhones ignore it.
export function buzz(kind) {
  try { if (navigator.vibrate) navigator.vibrate(kind === 'warn' ? [180, 80, 180, 80, 180] : [70, 60, 70]); } catch {}
}

/* ---------- share card ---------- */
// A 1080 x 1920 picture for stories: the shape of your walk and its numbers, with no map behind it.
// `pts` should already have the first and last 400 m removed, so the card doesn't show where you started.
export async function shareCard({ pts, title, lines, date }) {
  const W = 1080, H = 1920, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2f7a55'); g.addColorStop(1, '#0f3322');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // soft hills
  x.fillStyle = 'rgba(255,255,255,0.06)';
  x.beginPath(); x.moveTo(0, H * 0.82); x.quadraticCurveTo(W * 0.3, H * 0.72, W * 0.6, H * 0.8); x.quadraticCurveTo(W * 0.85, H * 0.86, W, H * 0.78); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  try { await document.fonts.load('900 80px Nunito'); } catch {}
  const F = (w, s) => `${w} ${s}px Nunito, ui-rounded, system-ui, sans-serif`;
  // route shape
  if (pts && pts.length > 1) {
    const la = pts.map((p) => p.lat), lo = pts.map((p) => p.lon), k = Math.cos((la[0] * Math.PI) / 180);
    const minX = Math.min(...lo) * k, maxX = Math.max(...lo) * k, minY = Math.min(...la), maxY = Math.max(...la);
    const box = { x: 140, y: 420, w: W - 280, h: 760 }, sc = Math.min(box.w / (maxX - minX || 1e-6), box.h / (maxY - minY || 1e-6));
    const ox = box.x + (box.w - (maxX - minX) * sc) / 2, oy = box.y + (box.h - (maxY - minY) * sc) / 2;
    const P = (p) => [ox + (p.lon * k - minX) * sc, oy + (maxY - p.lat) * sc];
    x.lineJoin = x.lineCap = 'round';
    x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 26;
    x.beginPath(); pts.forEach((p, i) => { const [a, b] = P(p); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke();
    x.strokeStyle = '#5aa9ff'; x.lineWidth = 14; x.stroke();
  }
  x.fillStyle = '#ffffff'; x.textAlign = 'left';
  x.font = F(900, 64); x.fillText('Mossway', 110, 190);
  x.font = F(600, 38); x.globalAlpha = 0.8; x.fillText(date, 110, 250); x.globalAlpha = 1;
  x.font = F(800, 58); wrap(x, title, 110, 1300, W - 220, 70);
  x.font = F(900, 120); x.fillText(lines[0], 110, 1500);
  x.font = F(700, 48); x.globalAlpha = 0.9; lines.slice(1).forEach((l, i) => x.fillText(l, 110, 1590 + i * 66)); x.globalAlpha = 1;
  x.font = F(600, 32); x.globalAlpha = 0.65; x.fillText('Start and finish hidden for privacy', 110, H - 90); x.globalAlpha = 1;
  return new Promise((res) => c.toBlob(res, 'image/png'));
}
function wrap(x, text, l, y, w, lh) {
  const words = String(text).split(' '); let line = '';
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > w && line) { x.fillText(line, l, y); y += lh; line = wd; } else line = t; }
  if (line) x.fillText(line, l, y);
}

/* ---------- quick picks ---------- */
// Suggestions shaped by the time of day and what you usually do.
export function quickPicks({ hist, hour, imperial }) {
  const out = [];
  const recent = hist.slice(0, 8).map((h) => h.len).sort((a, b) => a - b);
  if (recent.length >= 3) out.push({ k: 'usual', label: 'Your usual', dist: recent[Math.floor(recent.length / 2)] });
  const u = imperial ? 1609.344 : 1000;
  if (hour >= 5 && hour < 10) out.push({ k: 'morning', label: 'Morning 20 min', mins: 20 });
  else if (hour >= 11 && hour < 14) out.push({ k: 'lunch', label: 'Lunch loop 30 min', mins: 30 });
  else if (hour >= 17 && hour < 21) out.push({ k: 'evening', label: 'Evening stroll 40 min', mins: 40 });
  out.push({ k: 'short', label: imperial ? 'Quick mile' : 'Quick 2 km', dist: imperial ? u : 2 * u });
  out.push({ k: 'new', label: 'Somewhere new', fresh: true });
  return out;
}
