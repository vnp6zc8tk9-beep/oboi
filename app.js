import { STYLES, PALETTES, render, rng, randomPalette } from './art.js';

const $ = (s) => document.querySelector(s);
// Хранилище на Cache Storage: работает в установленном PWA; в песочнице просто ничего не сохраняет.
const mem = {};
const store = {
  async load(k) {
    try { const c = await caches.open('oboi-data'); const r = await c.match('./__data/' + k); if (r) mem[k] = await r.json(); } catch {}
    return mem[k];
  },
  get(k, d) { return mem[k] ?? d; },
  set(k, v) {
    mem[k] = v;
    try { caches.open('oboi-data').then((c) => c.put('./__data/' + k, new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json' } }))).catch(() => {}); } catch {}
    return true;
  },
};
await Promise.all([store.load('oboi.settings'), store.load('oboi.favs')]);

// ---------- размеры ----------
const RES = [
  { id: 'auto', name: 'Мой экран (авто)' },
  { id: '1320x2868', name: 'iPhone 16 Pro Max · 1320×2868' },
  { id: '1290x2796', name: 'iPhone 14–15 Pro Max, 15–16 Plus · 1290×2796' },
  { id: '1206x2622', name: 'iPhone 16 Pro · 1206×2622' },
  { id: '1179x2556', name: 'iPhone 14–15 Pro, 15–16 · 1179×2556' },
  { id: '1170x2532', name: 'iPhone 12–14 · 1170×2532' },
  { id: '1284x2778', name: 'iPhone 12–13 Pro Max, 14 Plus · 1284×2778' },
  { id: '1080x2340', name: 'iPhone 12–13 mini · 1080×2340' },
  { id: '828x1792', name: 'iPhone 11, XR · 828×1792' },
  { id: '750x1334', name: 'iPhone SE · 750×1334' },
];
function resolution(id) {
  if (id === 'auto') {
    const dpr = window.devicePixelRatio || 1;
    let w = Math.round(screen.width * dpr), h = Math.round(screen.height * dpr);
    if (w > h) [w, h] = [h, w];
    const mobile = /iPhone|iPod|Android/i.test(navigator.userAgent);
    if (!mobile || h / w < 1.6) return [1290, 2796];
    return [w, h];
  }
  return id.split('x').map(Number);
}

// ---------- состояние ----------
const saved = store.get('oboi.settings', {});
const state = {
  style: saved.style || 'mesh',
  palId: saved.palId || 'any',
  palette: null,
  seed: 0,
  res: saved.res || 'auto',
  grain: saved.grain ?? true,
  lock: saved.lock ?? true,
  photo: saved.photo ?? true,
};
const history = [];
let favs = store.get('oboi.favs', []);
const persist = () => store.set('oboi.settings', { style: state.style, palId: state.palId, res: state.res, grain: state.grain, lock: state.lock, photo: state.photo });

const newSeed = () => (Math.random() * 2 ** 32) >>> 0;
function pickPalette(seed) {
  if (state.palId === 'any') {
    const r = rng(seed ^ 0x9e3779b9);
    return r() < 0.6 ? r.pick(PALETTES).c : randomPalette(r);
  }
  if (state.palId === 'gen') return randomPalette(rng(seed ^ 0x51ed27));
  return PALETTES.find((p) => p.id === state.palId).c;
}

// ---------- UI: стили и палитры ----------
const stylesEl = $('#styles'), palsEl = $('#palettes');
STYLES.forEach((s) => {
  const b = document.createElement('button');
  b.className = 'chip'; b.textContent = s.name; b.dataset.id = s.id; b.setAttribute('role', 'tab');
  b.onclick = () => { state.style = s.id; persist(); syncChips(); generate({ keepPalette: true }); };
  stylesEl.append(b);
});
const palItems = [
  { id: 'any', name: 'Любая', c: ['#f6845c', '#2d7f8f', '#9fd356', '#c2417a'] },
  { id: 'gen', name: 'Новая палитра', c: ['#ff7a59', '#ffd166', '#06d6a0', '#118ab2'] },
  ...PALETTES,
];
palItems.forEach((p) => {
  const b = document.createElement('button');
  b.className = 'swatch'; b.dataset.id = p.id;
  b.innerHTML = `<span class="dots">${p.c.map((c) => `<i style="background:${c}"></i>`).join('')}</span>${p.name}`;
  b.onclick = () => { state.palId = p.id; persist(); syncChips(); generate({ keepSeed: true }); };
  palsEl.append(b);
});
function syncChips() {
  stylesEl.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.id === state.style));
  palsEl.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-selected', b.dataset.id === state.palId));
}

// ---------- рендер превью ----------
const phone = $('#phone'), canvas = $('#preview');
function applyAspect() {
  const [w, h] = resolution(state.res);
  phone.style.setProperty('--ar', (w / h).toFixed(4));
}
let pending = 0;
function drawPreview() {
  const id = ++pending;
  phone.classList.add('loading');
  requestAnimationFrame(() => setTimeout(() => {
    if (id !== pending) return;
    const [w, h] = resolution(state.res);
    const cssW = phone.clientWidth || 300;
    const pw = Math.min(w, Math.round(cssW * Math.min(2, window.devicePixelRatio || 1)));
    const ph = Math.round(pw * h / w);
    render(canvas, pw, ph, { style: state.style, palette: state.palette, seed: state.seed, useGrain: state.grain, usePhoto: state.photo });
    phone.classList.remove('loading');
    syncFav();
  }, 16));
}
function generate({ keepSeed = false, keepPalette = false } = {}) {
  if (state.seed) history.push({ style: state.style, palette: state.palette, seed: state.seed, palId: state.palId });
  if (history.length > 50) history.shift();
  $('#backBtn').disabled = history.length === 0;
  if (!keepSeed) state.seed = newSeed();
  if (!(keepPalette && state.palette && state.palId === 'any')) state.palette = pickPalette(state.seed);
  drawPreview();
}
function back() {
  const prev = history.pop();
  if (!prev) return;
  Object.assign(state, prev); persist(); syncChips(); drawPreview();
  $('#backBtn').disabled = history.length === 0;
}

$('#newBtn').onclick = () => generate();
$('#backBtn').onclick = back;

// свайп
let sx = null, sy = null;
phone.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
phone.addEventListener('pointerup', (e) => {
  if (sx == null) return;
  const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) generate(); else back();
    $('#hint').classList.add('gone');
  }
});

// ---------- часы ----------
function tick() {
  const d = new Date();
  $('#lockTime').textContent = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const s = d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#lockDate').textContent = s.charAt(0).toUpperCase() + s.slice(1);
}
tick(); setInterval(tick, 15000);
const syncLock = () => $('#lock').classList.toggle('off', !state.lock);

// ---------- листы ----------
function open(id) { $(id).hidden = false; }
document.querySelectorAll('.sheet').forEach((sh) => {
  sh.addEventListener('click', (e) => { if (e.target === sh || e.target.closest('[data-close]')) sh.hidden = true; });
});
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }

// ---------- сохранение ----------
let lastBlob = null, lastUrl = null;
$('#saveBtn').onclick = () => {
  phone.classList.add('loading');
  setTimeout(() => {
    const [w, h] = resolution(state.res);
    const c = document.createElement('canvas');
    render(c, w, h, { style: state.style, palette: state.palette, seed: state.seed, useGrain: state.grain, usePhoto: state.photo });
    c.toBlob((blob) => {
      phone.classList.remove('loading');
      if (!blob) { toast('Не удалось создать картинку'); return; }
      lastBlob = blob;
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      lastUrl = URL.createObjectURL(blob);
      $('#saveImg').src = lastUrl;
      $('#saveInfo').textContent = `${w} × ${h} px · ${(blob.size / 1048576).toFixed(1)} МБ`;
      open('#saveSheet');
    }, 'image/png');
  }, 30);
};
$('#shareBtn').onclick = async () => {
  if (!lastBlob) return;
  const name = `oboi-${state.style}-${state.seed}.png`;
  const file = new File([lastBlob], name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = lastUrl; a.download = name; document.body.append(a); a.click(); a.remove();
  toast('Картинка скачана');
};

// ---------- избранное ----------
const sameAsCurrent = (f) => f.seed === state.seed && f.style === state.style && f.palette.join() === state.palette.join();
function syncFav() { $('#favBtn').setAttribute('aria-pressed', favs.some(sameAsCurrent)); }
$('#favBtn').onclick = () => {
  const i = favs.findIndex(sameAsCurrent);
  if (i >= 0) { favs.splice(i, 1); toast('Убрано из избранного'); }
  else {
    const c = document.createElement('canvas');
    const [w, h] = resolution(state.res);
    render(c, 240, Math.round(240 * h / w), { style: state.style, palette: state.palette, seed: state.seed, useGrain: false, usePhoto: state.photo });
    favs.unshift({ style: state.style, palette: state.palette, seed: state.seed, thumb: c.toDataURL('image/jpeg', 0.8) });
    favs = favs.slice(0, 60);
    toast('Добавлено в избранное');
  }
  store.set('oboi.favs', favs);
  syncFav();
};
function renderFavs() {
  const g = $('#favGrid'); g.innerHTML = '';
  $('#favEmpty').hidden = favs.length > 0;
  favs.forEach((f, i) => {
    const d = document.createElement('div'); d.className = 'fav-item';
    d.innerHTML = `<img alt="Обои из избранного" src="${f.thumb}"><button class="del" aria-label="Удалить">✕</button>`;
    d.querySelector('img').onclick = () => {
      if (state.seed) history.push({ style: state.style, palette: state.palette, seed: state.seed, palId: state.palId });
      $('#backBtn').disabled = false;
      Object.assign(state, { style: f.style, palette: f.palette, seed: f.seed });
      syncChips(); drawPreview(); $('#favSheet').hidden = true;
    };
    d.querySelector('.del').onclick = () => { favs.splice(i, 1); store.set('oboi.favs', favs); renderFavs(); syncFav(); };
    g.append(d);
  });
}
$('#favListBtn').onclick = () => { renderFavs(); open('#favSheet'); };

// ---------- настройки ----------
const resSel = $('#resSel');
RES.forEach((r) => resSel.add(new Option(r.name, r.id)));
resSel.value = state.res;
resSel.onchange = () => { state.res = resSel.value; persist(); applyAspect(); drawPreview(); };
$('#grainChk').checked = state.grain;
$('#grainChk').onchange = (e) => { state.grain = e.target.checked; persist(); drawPreview(); };
$('#photoChk').checked = state.photo;
$('#photoChk').onchange = (e) => { state.photo = e.target.checked; persist(); drawPreview(); };
$('#lockChk').checked = state.lock;
$('#lockChk').onchange = (e) => { state.lock = e.target.checked; persist(); syncLock(); };
$('#settingsBtn').onclick = () => open('#settingsSheet');

let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawPreview, 200); });

// ---------- старт ----------
syncChips(); syncLock(); applyAspect();
state.seed = newSeed(); state.palette = pickPalette(state.seed);
drawPreview();

try {
  if (location.protocol === 'https:' && window.self === window.top && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
} catch {}
