// Генераторы обоев. Все функции рисуют в координатах, зависящих от W/H,
// поэтому превью и полноразмерная картинка совпадают при одинаковом seed.

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + f() * (b - a);
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

function makeNoise(r) {
  const p = new Uint8Array(512);
  const g = new Float32Array(512);
  const perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) { p[i] = perm[i & 255]; g[i] = r() * Math.PI * 2; }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y) => Math.cos(g[h]) * x + Math.sin(g[h]) * y;
  const n2 = (x, y) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y);
    const aa = p[p[X] + Y], ab = p[p[X] + Y + 1], ba = p[p[X + 1] + Y], bb = p[p[X + 1] + Y + 1];
    const l1 = grad(aa, x, y) + u * (grad(ba, x - 1, y) - grad(aa, x, y));
    const l2 = grad(ab, x, y - 1) + u * (grad(bb, x - 1, y - 1) - grad(ab, x, y - 1));
    return l1 + v * (l2 - l1);
  };
  n2.fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * n2(x * f, y * f); f *= 2; a *= 0.5; } return s; };
  return n2;
}

// ---------- цвет ----------
export function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const rgba = (h, a) => { const [r, g, b] = hex2rgb(h); return `rgba(${r},${g},${b},${a})`; };
function mix(h1, h2, t) {
  const a = hex2rgb(h1), b = hex2rgb(h2);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const lum = (h) => { const [r, g, b] = hex2rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const byLum = (pal) => [...pal].sort((a, b) => lum(a) - lum(b));

export const PALETTES = [
  { id: 'dusk', name: 'Сумерки', c: ['#1b1036', '#4b1d6b', '#c2417a', '#f6845c', '#ffd29a'] },
  { id: 'fjord', name: 'Фьорд', c: ['#06141f', '#0f3a4f', '#2d7f8f', '#8cc7c4', '#e8f1ec'] },
  { id: 'neva', name: 'Белые ночи', c: ['#2a2f4f', '#5a6aa0', '#a9b4e0', '#f2d7e6', '#fff4ea'] },
  { id: 'citrus', name: 'Цитрус', c: ['#14321f', '#1f7a4d', '#9fd356', '#ffe066', '#ff8b3d'] },
  { id: 'ember', name: 'Угли', c: ['#0d0907', '#3b1209', '#9c2a0e', '#ee6a1b', '#ffc15e'] },
  { id: 'lagoon', name: 'Лагуна', c: ['#03203c', '#0a5c8a', '#13a8b5', '#7fe0c5', '#f4f9e9'] },
  { id: 'sakura', name: 'Сакура', c: ['#3b1f2b', '#a8476b', '#f08fb0', '#fbd3df', '#fff7f2'] },
  { id: 'mono', name: 'Графит', c: ['#0b0b0c', '#26272b', '#55575e', '#a2a4ab', '#ecebe8'] },
  { id: 'aurora', name: 'Северное', c: ['#020812', '#0a2a3a', '#19c39b', '#7cf2a6', '#b58cff'] },
  { id: 'desert', name: 'Пустыня', c: ['#3d2314', '#8a4b2a', '#d08a4e', '#efc08a', '#f9e8cf'] },
  { id: 'cobalt', name: 'Кобальт', c: ['#050a30', '#0b2fa8', '#3d7bff', '#9ec5ff', '#fff2cc'] },
  { id: 'berry', name: 'Ягоды', c: ['#1a0a24', '#4a0f4f', '#9b1d64', '#e2557c', '#ffb3a1'] },
];

export function randomPalette(r) {
  const h = r() * 360, spread = r.range(70, 200) * (r() < 0.5 ? 1 : -1), s = r.range(55, 90);
  const cols = [];
  for (let i = 0; i < 5; i++) {
    const t = i / 4, wob = r.range(-18, 18);
    cols.push(hsl2hex(((h + spread * t + wob) % 360 + 360) % 360, Math.min(95, s + r.range(-10, 10) - t * 8), 10 + t * 76));
  }
  return cols;
}
function hsl2hex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}

// ---------- зерно ----------
let grainTile = null;
function grain(ctx, W, H, amount) {
  if (!grainTile) {
    grainTile = document.createElement('canvas');
    grainTile.width = grainTile.height = 256;
    const g = grainTile.getContext('2d');
    const d = g.createImageData(256, 256);
    let s = 12345;
    for (let i = 0; i < d.data.length; i += 4) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const v = s >>> 24;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  }
  ctx.save();
  ctx.globalAlpha = amount;
  ctx.globalCompositeOperation = 'overlay';
  const pat = ctx.createPattern(grainTile, 'repeat');
  const sc = Math.max(0.3, W / 1100);
  ctx.scale(sc, sc);
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, W / sc, H / sc);
  ctx.restore();
}

function vignette(ctx, W, H, a = 0.35) {
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function vgrad(ctx, W, H, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  stops.forEach(([t, c]) => g.addColorStop(t, c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function stars(ctx, W, H, r, n, maxY = 1) {
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = Math.pow(r(), 1.4) * H * maxY, s = Math.pow(r(), 3) * W * 0.0028 + W * 0.0004;
    ctx.fillStyle = `rgba(255,255,255,${r.range(0.25, 0.95)})`;
    ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- стили ----------
const S = {};

S.mesh = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  ctx.fillStyle = mix(p[0], '#000000', 0.2); ctx.fillRect(0, 0, W, H);
  const cols = [...pal.slice(1)].sort(() => r() - 0.5);
  const n = r.int(5, 7);
  for (let i = 0; i < n; i++) {
    const x = r.range(-0.15, 1.15) * W, y = (i + r.range(-0.3, 0.6)) / n * H, rad = r.range(0.75, 1.15) * W;
    const c = cols[i % cols.length];
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rgba(c, 0.9)); g.addColorStop(0.4, rgba(c, 0.5)); g.addColorStop(0.75, rgba(c, 0.12)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  vignette(ctx, W, H, 0.25);
  return { grain: 0.2 };
};

S.waves = (ctx, W, H, r, pal) => {
  const p = byLum(pal), dark = r() < 0.6;
  vgrad(ctx, W, H, dark ? [[0, p[1]], [1, p[0]]] : [[0, p[4]], [1, p[3]]]);
  const layers = r.int(7, 11), amp = H * r.range(0.02, 0.05);
  const f = [r.range(1, 2.5), r.range(2.5, 5), r.range(5, 9)], ph = [r() * 9, r() * 9, r() * 9];
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const base = H * (0.28 + t * 0.72);
    const col = dark ? mix(p[4], p[0], t * 0.9) : mix(p[2], p[0], t);
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += W / 120) {
      const u = x / W;
      const y = base + amp * (Math.sin(u * f[0] * Math.PI + ph[0] + i * 0.7) + 0.5 * Math.sin(u * f[1] * Math.PI + ph[1] - i * 0.4) + 0.2 * Math.sin(u * f[2] * Math.PI + ph[2] + i));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = W * 0.04; ctx.shadowOffsetY = -W * 0.01;
    ctx.fillStyle = col; ctx.fill();
  }
  ctx.shadowColor = 'transparent';
  return { grain: 0.12 };
};

S.mountains = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  vgrad(ctx, W, H, [[0, p[1]], [0.55, p[3]], [1, p[4]]]);
  // солнце
  const sx = r.range(0.25, 0.75) * W, sy = r.range(0.2, 0.3) * H, sr = W * r.range(0.12, 0.2);
  const halo = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 4);
  halo.addColorStop(0, rgba(p[4], 0.6)); halo.addColorStop(1, rgba(p[4], 0));
  ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = mix(p[4], '#ffffff', 0.5); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  const n = makeNoise(r), layers = r.int(5, 7);
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const base = H * (0.5 + t * 0.4), amp = H * (0.17 - t * 0.09);
    const col = mix(mix(p[3], p[2], 0.4), p[0], 0.25 + t * 0.75);
    ctx.beginPath(); ctx.moveTo(0, H);
    const sc = 1.6 + i * 0.5;
    for (let x = 0; x <= W; x += W / 300) {
      const u = x / W;
      const v = n.fbm(u * sc + i * 10, i * 3.3, 5);
      const ridge = 1 - Math.abs(v * 2);
      ctx.lineTo(x, base - amp * ridge);
    }
    ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    // дымка
    const hz = ctx.createLinearGradient(0, base - amp, 0, base + H * 0.12);
    hz.addColorStop(0, rgba(p[4], 0)); hz.addColorStop(1, rgba(p[4], 0.18 * (1 - t)));
    ctx.fillStyle = hz; ctx.fill();
  }
  return { grain: 0.14 };
};

S.aurora = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  vgrad(ctx, W, H, [[0, '#000000'], [0.6, mix(p[0], '#000', 0.3)], [1, p[1]]]);
  stars(ctx, W, H, r, 260, 0.9);
  const n = makeNoise(r);
  ctx.globalCompositeOperation = 'lighter';
  const bands = r.int(2, 4);
  for (let b = 0; b < bands; b++) {
    const c1 = p[r.int(2, 4)], c2 = r.pick(pal.slice(2));
    const baseY = H * r.range(0.35, 0.72), amp = H * r.range(0.08, 0.18), len = H * r.range(0.22, 0.45);
    const step = Math.max(1, W / 420);
    for (let x = -W * 0.1; x < W * 1.1; x += step) {
      const u = x / W;
      const y = baseY + amp * n.fbm(u * 1.4 + b * 7, b, 3) * 2;
      const inten = Math.max(0, n(u * 6 + b * 3, 4.2 + b) * 0.5 + 0.55);
      const h = len * (0.5 + inten);
      const foot = h * 0.1;
      const g = ctx.createLinearGradient(0, y + foot, 0, y - h);
      g.addColorStop(0, rgba(c1, 0));
      g.addColorStop(0.12, rgba(c1, 0.32 * inten));
      g.addColorStop(0.45, rgba(c2, 0.12 * inten));
      g.addColorStop(1, rgba(c2, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x, y - h, step * 1.6, h + foot);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  // силуэт леса
  ctx.fillStyle = '#020305';
  ctx.beginPath(); ctx.moveTo(0, H);
  let x = 0;
  while (x <= W) {
    const hgt = H * (0.06 + 0.05 * Math.abs(n(x / W * 3, 9))) + r() * H * 0.03;
    const w = W * r.range(0.012, 0.03);
    ctx.lineTo(x, H * 0.92 - hgt * 0.2); ctx.lineTo(x + w / 2, H * 0.92 - hgt); ctx.lineTo(x + w, H * 0.92 - hgt * 0.2);
    x += w * 0.8;
  }
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  return { grain: 0.1 };
};

S.planet = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  vgrad(ctx, W, H, [[0, '#000'], [1, mix(p[0], '#000', 0.2)]]);
  stars(ctx, W, H, r, 380);
  const cx = W * r.range(0.3, 0.7), cy = H * r.range(0.4, 0.6), R = W * r.range(0.32, 0.46);
  const tilt = r.range(-0.5, 0.5), ringR = R * r.range(1.6, 2.1), hasRing = r() < 0.75;
  const drawRing = (front) => {
    if (!hasRing) return;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt); ctx.scale(1, 0.22);
    ctx.beginPath(); ctx.rect(-ringR * 1.1, front ? 0 : -ringR * 1.1, ringR * 2.2, ringR * 1.1); ctx.clip();
    for (let i = 0; i < 40; i++) {
      const rr = R * 1.2 + (ringR - R * 1.2) * (i / 40);
      ctx.strokeStyle = rgba(mix(p[3], p[4], r()), r.range(0.05, 0.35));
      ctx.lineWidth = (ringR - R * 1.2) / 40 * 1.2 / 0.22 * 0.22;
      ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  };
  // свечение
  const glow = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.6);
  glow.addColorStop(0, rgba(p[3], 0.35)); glow.addColorStop(1, rgba(p[3], 0));
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  drawRing(false);
  // тело планеты с полосами
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = p[2]; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  const n = makeNoise(r);
  ctx.translate(cx, cy); ctx.rotate(tilt);
  for (let y = -R; y < R; y += R / 90) {
    const v = n.fbm(y / R * 3, 1.7, 3);
    ctx.fillStyle = rgba(v > 0 ? p[4] : p[1], Math.min(0.7, Math.abs(v) * 1.8));
    ctx.fillRect(-R * 1.5, y, R * 3, R / 80);
  }
  ctx.rotate(-tilt); ctx.translate(-cx, -cy);
  const sh = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.45, R * 0.1, cx, cy, R * 1.05);
  sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.85)');
  ctx.fillStyle = sh; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();
  drawRing(true);
  return { grain: 0.1 };
};

S.flow = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  ctx.fillStyle = p[0]; ctx.fillRect(0, 0, W, H);
  const n = makeNoise(r), sc = r.range(1.2, 2.6), lines = 1400, steps = 120, stepLen = W * 0.006;
  ctx.lineCap = 'round';
  for (let i = 0; i < lines; i++) {
    let x = r() * W, y = r() * H;
    ctx.strokeStyle = rgba(p[1 + Math.floor(r() * 4)], r.range(0.25, 0.8));
    ctx.lineWidth = W * r.range(0.0008, 0.0035);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < steps; s++) {
      const a = n.fbm(x / W * sc, y / W * sc, 2) * Math.PI * 4;
      x += Math.cos(a) * stepLen; y += Math.sin(a) * stepLen;
      ctx.lineTo(x, y);
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) break;
    }
    ctx.stroke();
  }
  vignette(ctx, W, H, 0.4);
  return { grain: 0.12 };
};

S.bauhaus = (ctx, W, H, r, pal) => {
  const cols = r.int(3, 5), cell = W / cols, rows = Math.ceil(H / cell);
  const p = [...pal];
  const bg = byLum(pal)[r() < 0.5 ? 4 : 0];
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const others = () => { let c; do { c = r.pick(p); } while (c === bg && p.length > 1); return c; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * cell, y = j * cell, c1 = others(), c2 = others();
    ctx.fillStyle = c1; ctx.fillRect(x, y, cell + 1, cell + 1);
    ctx.fillStyle = c2;
    const k = r.int(0, 5), rot = r.int(0, 3) * Math.PI / 2;
    ctx.save(); ctx.translate(x + cell / 2, y + cell / 2); ctx.rotate(rot); ctx.translate(-cell / 2, -cell / 2);
    ctx.beginPath();
    if (k === 0) { ctx.arc(cell / 2, cell / 2, cell * 0.42, 0, Math.PI * 2); }
    else if (k === 1) { ctx.moveTo(0, 0); ctx.arc(0, 0, cell, 0, Math.PI / 2); }
    else if (k === 2) { ctx.moveTo(0, 0); ctx.lineTo(cell, 0); ctx.lineTo(0, cell); }
    else if (k === 3) { ctx.arc(cell / 2, cell, cell / 2, Math.PI, 0); }
    else if (k === 4) { ctx.rect(0, 0, cell / 2, cell); }
    else { ctx.arc(cell / 2, cell / 2, cell * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(cell / 2, cell / 2, cell * 0.2, 0, Math.PI * 2); }
    ctx.fill(); ctx.restore();
  }
  return { grain: 0.16 };
};

S.tesseract = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  const bg = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, H * 0.8);
  bg.addColorStop(0, mix(p[1], '#000', 0.2)); bg.addColorStop(1, '#000');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  stars(ctx, W, H, r, 140);
  const verts = [];
  for (let i = 0; i < 16; i++) verts.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
  const edges = [];
  for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) { const j = i ^ (1 << b); if (j > i) edges.push([i, j]); }
  const planes = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
  const ang0 = planes.map(() => r.range(0, Math.PI * 2)), dAng = planes.map(() => r.range(-0.05, 0.05));
  const ghosts = r.int(10, 22), cx = W / 2, cy = H * r.range(0.42, 0.55), size = W * r.range(0.3, 0.38);
  const project = (v, ang) => {
    let q = v.slice();
    planes.forEach(([a, b], k) => { const c = Math.cos(ang[k]), s = Math.sin(ang[k]); const x = q[a], y = q[b]; q[a] = x * c - y * s; q[b] = x * s + y * c; });
    const w = 1 / (2.6 - q[3]); const x3 = q[0] * w, y3 = q[1] * w, z3 = q[2] * w;
    const z = 1 / (2.2 - z3);
    return [cx + x3 * z * size * 2.4, cy + y3 * z * size * 2.4, w];
  };
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let g = 0; g <= ghosts; g++) {
    const t = g / ghosts, ang = ang0.map((a, k) => a + dAng[k] * (g - ghosts));
    const pts = verts.map((v) => project(v, ang));
    const col = mix(p[2], p[4], t), last = g === ghosts;
    const passes = last ? [[0.06, 0.05], [0.025, 0.12], [0.006, 0.9]] : [[0.004, 0.06 + 0.12 * t]];
    for (const [lw, a] of passes) {
      ctx.strokeStyle = rgba(last ? mix(col, '#ffffff', lw < 0.01 ? 0.5 : 0) : col, a);
      ctx.lineWidth = W * lw;
      ctx.beginPath();
      edges.forEach(([i, j]) => { ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[j][0], pts[j][1]); });
      ctx.stroke();
    }
    if (last) pts.forEach(([x, y, w]) => {
      ctx.fillStyle = rgba('#ffffff', 0.9); ctx.beginPath(); ctx.arc(x, y, W * 0.006 * w * 2, 0, Math.PI * 2); ctx.fill();
    });
  }
  ctx.globalCompositeOperation = 'source-over';
  return { grain: 0.1 };
};


S.starry = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  vgrad(ctx, W, H, [[0, '#010104'], [0.55, mix(p[0], '#000', 0.45)], [1, mix(p[1], '#000', 0.3)]]);
  const n = makeNoise(r);
  // Млечный Путь: диагональная полоса
  const ang = r.range(-1.25, -0.6) + (r() < 0.5 ? 0 : Math.PI / 2 + 0.3);
  const cx = W * r.range(0.35, 0.65), cy = H * r.range(0.3, 0.5);
  const dx = Math.cos(ang), dy = Math.sin(ang), bw = W * r.range(0.22, 0.32);
  const L = Math.hypot(W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const t = r.range(-0.6, 0.6) * L, off = (r() + r() - 1) * bw * 0.6;
    const x = cx + dx * t - dy * off, y = cy + dy * t + dx * off, rad = bw * r.range(0.4, 1.1);
    const c = r.pick(pal.slice(2));
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rgba(c, 0.1)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // пыль и мелкие звёзды в полосе
  for (let i = 0; i < 9000; i++) {
    const t = r.range(-0.6, 0.6) * L, off = (r() + r() + r() - 1.5) * bw * 0.9;
    const x = cx + dx * t - dy * off, y = cy + dy * t + dx * off;
    if (n.fbm(x / W * 4, y / W * 4, 3) < -0.12) continue; // тёмные пылевые прожилки
    const s = W * (0.0004 + Math.pow(r(), 6) * 0.0022);
    ctx.fillStyle = `rgba(255,255,255,${r.range(0.15, 0.8)})`;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalCompositeOperation = 'source-over';
  stars(ctx, W, H, r, 500);
  // яркие звёзды с ореолом и лучами
  for (let i = 0; i < r.int(6, 12); i++) {
    const x = r() * W, y = r() * H * 0.8, s = W * r.range(0.003, 0.007), c = mix(r.pick(pal.slice(3)), '#ffffff', 0.6);
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 8);
    g.addColorStop(0, rgba(c, 0.9)); g.addColorStop(0.15, rgba(c, 0.35)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - s * 8, y - s * 8, s * 16, s * 16);
    ctx.strokeStyle = rgba(c, 0.5); ctx.lineWidth = Math.max(1, s * 0.18);
    ctx.beginPath(); ctx.moveTo(x - s * 9, y); ctx.lineTo(x + s * 9, y); ctx.moveTo(x, y - s * 9); ctx.lineTo(x, y + s * 9); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, s * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  // падающая звезда
  if (r() < 0.7) {
    const x = W * r.range(0.2, 0.8), y = H * r.range(0.1, 0.4), len = W * r.range(0.2, 0.35), a = r.range(0.35, 0.7) * (r() < 0.5 ? 1 : -1) + (r() < 0.5 ? 0 : 0);
    const ex = x - Math.cos(a) * len * Math.sign(a), ey = y - Math.abs(Math.sin(a)) * len;
    const g = ctx.createLinearGradient(x, y, ex, ey);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = W * 0.0025; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
  }
  // свечение горизонта и холмы
  const hy = H * r.range(0.87, 0.92);
  const hg = ctx.createLinearGradient(0, hy - H * 0.15, 0, hy);
  hg.addColorStop(0, rgba(p[2], 0)); hg.addColorStop(1, rgba(p[2], 0.35));
  ctx.fillStyle = hg; ctx.fillRect(0, hy - H * 0.15, W, H * 0.15);
  for (let k = 0; k < 2; k++) {
    ctx.fillStyle = k ? '#010103' : mix(p[0], '#000', 0.6);
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += W / 200) ctx.lineTo(x, hy + k * H * 0.03 - H * 0.05 * (n.fbm(x / W * (1.5 + k), 5 + k * 3, 4) + 0.5));
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
  return { grain: 0.08 };
};

S.sea = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  const hz = H * r.range(0.42, 0.52);
  // небо
  const sky = ctx.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, p[1]); sky.addColorStop(0.65, p[3]); sky.addColorStop(1, mix(p[4], '#ffffff', 0.2));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hz);
  const n = makeNoise(r);
  // солнце у горизонта
  const sx = W * r.range(0.3, 0.7), sr = W * r.range(0.09, 0.14), sy = hz - sr * r.range(0.2, 0.9);
  const halo = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 5);
  halo.addColorStop(0, rgba(p[4], 0.7)); halo.addColorStop(1, rgba(p[4], 0));
  ctx.fillStyle = halo; ctx.fillRect(0, 0, W, hz);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, hz); ctx.clip();
  ctx.fillStyle = mix(p[4], '#ffffff', 0.55); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  // облака-полосы
  for (let i = 0; i < r.int(4, 8); i++) {
    const y = hz * r.range(0.15, 0.85), w = W * r.range(0.3, 0.8), x = r.range(-0.2, 1) * W, h = H * r.range(0.004, 0.012);
    ctx.fillStyle = rgba(r() < 0.5 ? p[2] : p[4], r.range(0.25, 0.55));
    ctx.beginPath(); ctx.ellipse(x + w / 2, y, w / 2, h, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // море
  const sea = ctx.createLinearGradient(0, hz, 0, H);
  sea.addColorStop(0, mix(p[2], p[3], 0.3)); sea.addColorStop(0.4, p[1]); sea.addColorStop(1, mix(p[0], '#000', 0.2));
  ctx.fillStyle = sea; ctx.fillRect(0, hz, W, H - hz);
  // ряды волн: с перспективой (дальше — мельче и чаще)
  const rows = 70;
  for (let i = 0; i < rows; i++) {
    const t = i / rows, d = Math.pow(t, 2.1);
    const y0 = hz + d * (H - hz) + 1;
    const amp = H * (0.0015 + d * 0.03), freq = 30 - 25 * d;
    const crest = mix(mix(p[3], p[4], 0.5), p[1], d * 0.7);
    ctx.beginPath(); ctx.moveTo(0, y0);
    for (let x = 0; x <= W; x += W / 160) {
      const u = x / W;
      ctx.lineTo(x, y0 - amp * (0.6 + n(u * freq * 0.25 + i * 1.7, i * 0.37) * 1.4) * (0.5 + 0.5 * Math.sin(u * freq + i * 2.1)));
    }
    ctx.lineTo(W, y0 + amp * 4); ctx.lineTo(0, y0 + amp * 4); ctx.closePath();
    const g = ctx.createLinearGradient(0, y0 - amp * 2, 0, y0 + amp * 4);
    g.addColorStop(0, rgba(crest, 0.85 - d * 0.3)); g.addColorStop(0.35, rgba(p[1], 0.5)); g.addColorStop(1, rgba(p[0], 0.25));
    ctx.fillStyle = g; ctx.fill();
  }
  // солнечная дорожка
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 900; i++) {
    const d = Math.pow(r(), 1.6), y = hz + d * (H - hz);
    const spread = sr * (0.8 + d * 4.5);
    const x = sx + (r() + r() + r() - 1.5) * spread;
    const w = W * (0.006 + d * 0.05) * r.range(0.3, 1), h = Math.max(1, H * (0.0006 + d * 0.0025));
    ctx.fillStyle = rgba(mix(p[4], '#ffffff', 0.5), r.range(0.15, 0.6) * (1 - d * 0.6));
    ctx.fillRect(x - w / 2, y, w, h);
  }
  ctx.globalCompositeOperation = 'source-over';
  // лёгкая дымка у горизонта
  const mist = ctx.createLinearGradient(0, hz - H * 0.03, 0, hz + H * 0.05);
  mist.addColorStop(0, rgba(p[4], 0)); mist.addColorStop(0.45, rgba(p[4], 0.3)); mist.addColorStop(1, rgba(p[4], 0));
  ctx.fillStyle = mist; ctx.fillRect(0, hz - H * 0.03, W, H * 0.08);
  return { grain: 0.1 };
};

S.fractal = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  // палитра-LUT: плавный проход по цветам туда и обратно
  const seq = r() < 0.5 ? [p[0], p[1], p[2], p[3], p[4], p[3], p[2], p[1]] : [p[0], p[2], p[4], p[3], p[1], p[0]];
  const N = 1024, lut = new Uint8Array(N * 3);
  for (let i = 0; i < N; i++) {
    const t = i / N * seq.length, k = Math.floor(t), f = t - k;
    const a = hex2rgb(seq[k % seq.length]), b = hex2rgb(seq[(k + 1) % seq.length]);
    const e = f * f * (3 - 2 * f);
    for (let j = 0; j < 3; j++) lut[i * 3 + j] = a[j] + (b[j] - a[j]) * e;
  }
  const inside = hex2rgb(mix(p[0], '#000000', 0.5));
  const julia = r() < 0.55;
  let cx, cy, span, maxIt, jr = 0, ji = 0;
  if (julia) {
    const C = [[-0.8, 0.156], [-0.7269, 0.1889], [0.285, 0.01], [-0.4, 0.6], [0.355, 0.355], [-0.70176, -0.3842], [-0.835, -0.2321], [-0.1, 0.651], [-0.75, 0.11], [0.3, -0.5]];
    [jr, ji] = r.pick(C); jr += r.range(-0.003, 0.003); ji += r.range(-0.003, 0.003);
    cx = r.range(-0.15, 0.15); cy = r.range(-0.2, 0.2); span = r.range(1.5, 2.6); maxIt = 300;
  } else {
    const T = [[-0.743643887037151, 0.13182590420533], [-0.7453, 0.1127], [-0.16070135, 1.0375665], [-1.25066, 0.02012], [0.001643721971153, -0.822467633298876], [-0.235125, 0.827215], [-0.10109636384562, 0.95628651080914]];
    [cx, cy] = r.pick(T);
    span = Math.pow(10, -r.range(1.3, 3.3)); maxIt = Math.round(250 + 120 * Math.log10(1 / span));
  }
  const rot = r.range(0, Math.PI * 2), cr = Math.cos(rot), sr = Math.sin(rot);
  const scale = span / W, freq = r.range(0.025, 0.06), shift = r();
  const img = ctx.createImageData(W, H), d = img.data;
  const LOG2 = Math.log(2);
  for (let py = 0; py < H; py++) {
    const oy = (py - H / 2) * scale;
    for (let px = 0; px < W; px++) {
      const ox = (px - W / 2) * scale;
      const x0 = cx + ox * cr - oy * sr, y0 = cy + ox * sr + oy * cr;
      let x, y, ar, ai;
      if (julia) { x = x0; y = y0; ar = jr; ai = ji; } else { x = 0; y = 0; ar = x0; ai = y0; }
      let i = 0, x2 = x * x, y2 = y * y;
      while (x2 + y2 < 256 && i < maxIt) { y = 2 * x * y + ai; x = x2 - y2 + ar; x2 = x * x; y2 = y * y; i++; }
      const o = (py * W + px) * 4;
      if (i >= maxIt) { d[o] = inside[0]; d[o + 1] = inside[1]; d[o + 2] = inside[2]; }
      else {
        const nu = i + 1 - Math.log(Math.log(x2 + y2) / 2 / LOG2) / LOG2;
        let t = Math.sqrt(nu) * freq * 6 + shift; t -= Math.floor(t);
        const k = (t * N | 0) * 3;
        d[o] = lut[k]; d[o + 1] = lut[k + 1]; d[o + 2] = lut[k + 2];
      }
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  vignette(ctx, W, H, 0.3);
  return { grain: 0.06 };
};

S.silk = (ctx, W, H, r, pal) => {
  const p = byLum(pal);
  const seq = r() < 0.5 ? [p[0], p[1], p[2], p[3], p[4], p[3], p[2], p[1]] : [p[1], p[2], p[4], p[3], p[2], p[0]];
  const N = 1024, lut = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const t = i / N * seq.length, k = Math.floor(t), f = t - k, e = f * f * (3 - 2 * f);
    const a = hex2rgb(seq[k % seq.length]), b = hex2rgb(seq[(k + 1) % seq.length]);
    for (let j = 0; j < 3; j++) lut[i * 3 + j] = a[j] + (b[j] - a[j]) * e;
  }
  const n = makeNoise(r);
  // считаем в пониженном разрешении: картинка плавная, апскейл незаметен
  const w = Math.max(120, Math.round(W / 4)), h = Math.round(w * H / W);
  const off = document.createElement('canvas'); off.width = w; off.height = h;
  const octx = off.getContext('2d'), img = octx.createImageData(w, h), d = img.data;
  const sc = r.range(0.55, 0.85), warp = r.range(0.35, 0.7), bands = r.range(0.7, 1.15);
  const ang = r.range(-0.9, 0.9), ca = Math.cos(ang), sa = Math.sin(ang), shift = r(), sheen = r.range(0.18, 0.32);
  const ox = r() * 50, oy = r() * 50;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w * sc, v = y / w * sc;
    const qx = n.fbm(u + ox, v + oy, 2), qy = n.fbm(u + 5.2 + ox, v + 1.3 + oy, 2);
    const wv = n.fbm(u + warp * 2 * qx + 1.7, v + warp * 2 * qy + 9.2, 2);
    const along = (u * sa + v * ca) * bands;
    const ph = along + wv * 1.3 + shift;
    let t = ph - Math.floor(ph);
    const k = (t * N | 0) * 3;
    // мягкий блеск на гребнях «ткани»
    const light = 1 + sheen * Math.sin((ph * 3 + qx * 0.5) * Math.PI * 2) * (0.7 + 0.3 * qy);
    const o = (y * w + x) * 4;
    d[o] = Math.min(255, lut[k] * light); d[o + 1] = Math.min(255, lut[k + 1] * light); d[o + 2] = Math.min(255, lut[k + 2] * light); d[o + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(off, 0, 0, W, H);
  vignette(ctx, W, H, 0.22);
  return { grain: 0.12 };
};

// ---------- фотообработка ----------
function hex2hsl(hex) {
  let [r, g, b] = hex2rgb(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  }
  return [h, s * 100, l * 100];
}
// дополнительные оттенки: соседние по цветовому кругу и тёплые/холодные сдвиги
function extraHues(pal, r) {
  const out = [];
  for (let i = 0; i < 6; i++) {
    const [h, s, l] = hex2hsl(r.pick(pal));
    const dh = r.pick([-50, -30, 30, 50, 180]) + r.range(-12, 12);
    out.push(hsl2hex(((h + dh) % 360 + 360) % 360, Math.min(95, Math.max(45, s + 15)), Math.min(72, Math.max(38, l))));
  }
  return out;
}
// размытие через цепочку уменьшений/увеличений (аналог гауссова)
function blurCanvas(src, W, H, levels) {
  let cur = src, w = W, h = H;
  const chain = [];
  for (let i = 0; i < levels; i++) {
    w = Math.max(4, Math.round(w / 2)); h = Math.max(4, Math.round(h / 2));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(cur, 0, 0, w, h); chain.push(c); cur = c;
  }
  for (let i = chain.length - 2; i >= 0; i--) {
    const c = chain[i], x = c.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.globalAlpha = 0.6; x.drawImage(cur, 0, 0, c.width, c.height); x.globalAlpha = 1; cur = c;
  }
  return cur;
}
function layer(W, H) { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }

function photo(canvas, ctx, W, H, pal, seed, k, useGrain) {
  const r = rng(seed ^ 0x7f4a7c15);
  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  // 1. дополнительные оттенки — цветные пятна света
  const ex = extraHues(pal, r);
  ctx.globalCompositeOperation = 'soft-light';
  for (let i = 0; i < 6; i++) {
    const x = r() * W, y = r() * H, rad = Math.max(W, H) * r.range(0.3, 0.6), c = ex[i];
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rgba(c, Math.min(1, 1.2 * k))); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // 2. цветокоррекция: тёплый свет / холодные тени
  const warm = r.pick(['#ffb26b', '#ffc98a', '#ff9e7a', '#ffd6a0']), cool = r.pick(['#2f6bff', '#2bb3c9', '#5a4bff', '#1f8a9e']);
  const sky = r() < 0.5;
  const gr = ctx.createLinearGradient(0, sky ? 0 : H, 0, sky ? H : 0);
  gr.addColorStop(0, rgba(warm, 0.6 * k)); gr.addColorStop(0.5, rgba(warm, 0)); gr.addColorStop(1, rgba(cool, 0.55 * k));
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';

  // 3. общая мягкость оптики: убираем «векторную» резкость
  const soft = blurCanvas(canvas, W, H, 2);
  ctx.globalAlpha = 0.35 * k; ctx.drawImage(soft, 0, 0, W, H); ctx.globalAlpha = 1;

  // 4. глубина резкости: резкая полоса фокуса, к краям размытие
  const dof = blurCanvas(canvas, W, H, 4);
  const [mc, mx] = layer(W, H);
  mx.imageSmoothingEnabled = true; mx.imageSmoothingQuality = 'high';
  mx.drawImage(dof, 0, 0, W, H);
  const fy = r.range(0.35, 0.65), fw = r.range(0.12, 0.22);
  const m = mx.createLinearGradient(0, 0, 0, H);
  m.addColorStop(0, 'rgba(0,0,0,1)');
  m.addColorStop(Math.max(0.01, fy - fw * 1.8), 'rgba(0,0,0,0.85)');
  m.addColorStop(Math.max(0.02, fy - fw * 0.5), 'rgba(0,0,0,0)');
  m.addColorStop(Math.min(0.98, fy + fw * 0.5), 'rgba(0,0,0,0)');
  m.addColorStop(Math.min(0.99, fy + fw * 1.8), 'rgba(0,0,0,0.85)');
  m.addColorStop(1, 'rgba(0,0,0,1)');
  mx.globalCompositeOperation = 'destination-in'; mx.fillStyle = m; mx.fillRect(0, 0, W, H);
  ctx.globalAlpha = Math.min(1, 0.85 * k); ctx.drawImage(mc, 0, 0); ctx.globalAlpha = 1;

  // 5. свечение и плёночный ореол (halation) вокруг ярких мест
  try {
    const [bc, bx] = layer(Math.round(W / 6), Math.round(H / 6));
    bx.imageSmoothingEnabled = true; bx.drawImage(canvas, 0, 0, bc.width, bc.height);
    const id = bx.getImageData(0, 0, bc.width, bc.height), d = id.data;
    const [hc, hx] = layer(bc.width, bc.height), hid = hx.createImageData(bc.width, bc.height), hd = hid.data;
    let sum = 0; for (let i = 0; i < d.length; i += 16) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const avg = sum / (d.length / 16) / 255, bk = Math.max(0.15, Math.min(1, 1.35 - avg * 1.6)); // светлым кадрам — меньше свечения
    for (let i = 0; i < d.length; i += 4) {
      const L = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255, t = Math.max(0, (L - 0.45) / 0.55), f = t * t * 1.6;
      d[i] *= f; d[i + 1] *= f; d[i + 2] *= f;
      hd[i] = 255 * t; hd[i + 1] = 90 * t; hd[i + 2] = 40 * t; hd[i + 3] = 255;
    }
    bx.putImageData(id, 0, 0); hx.putImageData(hid, 0, 0);
    const b1 = blurCanvas(bc, bc.width, bc.height, 2), b2 = blurCanvas(bc, bc.width, bc.height, 4), h1 = blurCanvas(hc, hc.width, hc.height, 2);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, 0.7 * k * bk); ctx.drawImage(b1, 0, 0, W, H);
    ctx.globalAlpha = Math.min(1, 0.9 * k * bk); ctx.drawImage(b2, 0, 0, W, H);
    ctx.globalAlpha = Math.min(1, 0.5 * k * Math.max(0.4, bk)); ctx.drawImage(h1, 0, 0, W, H);
    ctx.globalAlpha = 1;
  } catch {}

  // 6. засветка плёнки у края кадра
  if (r() < 0.85) {
    const lx = r() < 0.5 ? r.range(-0.15, 0.1) * W : r.range(0.9, 1.15) * W, ly = r() * H, lr = W * r.range(0.6, 1.0);
    const lc = r.pick(['#ff6a3d', '#ff3d7f', '#ffb347', '#ff8a5c']);
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
    g.addColorStop(0, rgba(lc, 0.55 * k)); g.addColorStop(0.5, rgba(lc, 0.15 * k)); g.addColorStop(1, rgba(lc, 0));
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // 7. виньетка объектива
  ctx.globalCompositeOperation = 'multiply';
  const v = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.3, W / 2, H * 0.48, Math.hypot(W, H) * 0.6);
  const vk = Math.min(1, k);
  v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(1, `rgb(${Math.round(255 - 150 * vk)},${Math.round(255 - 155 * vk)},${Math.round(255 - 140 * vk)})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // 8. пиксельный проход: хроматические аберрации, плёночная кривая, насыщенность, зерно
  try {
    const id = ctx.getImageData(0, 0, W, H), d = id.data, src = new Uint8ClampedArray(d);
    const sat = 1 + 0.3 * k, ca = 0.004 * k, cx = W / 2, cy = H / 2, inv = 1 / Math.hypot(cx, cy);
    const curve = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      let y = x + 0.14 * k * (x - 0.5) * (1 - Math.abs(2 * x - 1)) * 2;   // S-кривая
      y = 0.045 * k + y * (1 - 0.045 * k - 0.03 * k);                     // приподнятые чёрные, мягкие света
      curve[i] = Math.round(Math.min(1, Math.max(0, y)) * 255);
    }
    const gAmp = useGrain ? 22 * Math.min(1.3, k) * Math.max(0.6, W / 1200) : 0;
    let sd = (seed ^ 0x2545f491) >>> 0;
    for (let y = 0; y < H; y++) {
      const dy = y - cy;
      for (let x = 0; x < W; x++) {
        const dx = x - cx, rr = Math.hypot(dx, dy) * inv, o = (y * W + x) * 4;
        let R = d[o], G = d[o + 1], B = d[o + 2];
        if (ca > 0) {
          const sh = ca * rr * rr * W;
          const xr = Math.min(W - 1, Math.max(0, Math.round(x + dx * inv * sh))), yr = Math.min(H - 1, Math.max(0, Math.round(y + dy * inv * sh)));
          const xb = Math.min(W - 1, Math.max(0, Math.round(x - dx * inv * sh))), yb = Math.min(H - 1, Math.max(0, Math.round(y - dy * inv * sh)));
          R = src[(yr * W + xr) * 4]; B = src[(yb * W + xb) * 4 + 2];
        }
        const L = 0.299 * R + 0.587 * G + 0.114 * B;
        let n = 0;
        if (gAmp) {
          sd = (sd * 1664525 + 1013904223) >>> 0; const a1 = sd / 4294967296;
          sd = (sd * 1664525 + 1013904223) >>> 0; const a2 = sd / 4294967296;
          n = (a1 + a2 - 1) * gAmp * (0.5 + (1 - Math.abs(L / 127.5 - 1)) * 0.8);
        }
        d[o] = curve[Math.max(0, Math.min(255, L + (R - L) * sat + n)) | 0];
        d[o + 1] = curve[Math.max(0, Math.min(255, L + (G - L) * sat + n)) | 0];
        d[o + 2] = curve[Math.max(0, Math.min(255, L + (B - L) * sat + n)) | 0];
      }
    }
    ctx.putImageData(id, 0, 0);
  } catch {}
}
// стили без фотоэффекта (как в первой версии)
const NO_PHOTO = new Set(['fractal']);
const PHOTO_STRENGTH = { bauhaus: 1.1, tesseract: 1.2, fractal: 1.2, flow: 1.2 };

export const STYLES = [
  { id: 'mesh', name: 'Градиент' },
  { id: 'fractal', name: 'Фракталы' },
  { id: 'silk', name: 'Переливы' },
  { id: 'mountains', name: 'Горы' },
  { id: 'aurora', name: 'Сияние' },
  { id: 'starry', name: 'Звёздное небо' },
  { id: 'sea', name: 'Море' },
  { id: 'waves', name: 'Волны' },
  { id: 'planet', name: 'Планета' },
  { id: 'tesseract', name: 'Тессеракт' },
  { id: 'flow', name: 'Потоки' },
  { id: 'bauhaus', name: 'Баухаус' },
];

export function render(canvas, W, H, { style, palette, seed, useGrain = true, usePhoto = true }) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.save();
  const r = rng(seed);
  const out = S[style](ctx, W, H, r, palette) || {};
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowColor = 'transparent';
  if (usePhoto && !NO_PHOTO.has(style)) photo(canvas, ctx, W, H, palette, seed, PHOTO_STRENGTH[style] ?? 1.3, useGrain);
  else if (useGrain && out.grain) grain(ctx, W, H, out.grain);
}

// Готовая картинка (например, из нейросети): заполнение по размеру экрана + лёгкое плёночное зерно.
export function renderImage(canvas, W, H, img, { useGrain = true } = {}) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const iw = img.width, ih = img.height;
  const s = Math.max(W / iw, H / ih);
  const dw = iw * s, dh = ih * s;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  if (useGrain) grain(ctx, W, H, 0.035);
}

// Случайная палитра первой версии (спокойнее) — для фракталов
export function randomPaletteClassic(r) {
  const h = r() * 360, spread = r.range(30, 160), s = r.range(45, 85);
  const cols = [];
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    cols.push(hsl2hex((h + spread * t) % 360, s - t * 10 + 5, 8 + t * 80));
  }
  return cols;
}
