import { STYLES, PALETTES, render, renderImage, rng, randomPalette as randomPaletteNew, randomPaletteClassic } from './art.js';
const randomPalette = (r) => (state.style === 'fractal' ? randomPaletteClassic(r) : randomPaletteNew(r));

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
// картинки из нейросети: в памяти + в Cache Storage (для избранного)
const aiImgs = new Map();
const aiBlobs = new Map();
let aiBusy = false;
const aiKey = (seed) => './__data/ai/' + seed;
async function aiPut(seed, blob) { try { const c = await caches.open('oboi-data'); await c.put(aiKey(seed), new Response(blob, { headers: { 'Content-Type': blob.type || 'image/jpeg' } })); } catch {} }
async function aiDel(seed) { try { const c = await caches.open('oboi-data'); await c.delete(aiKey(seed)); } catch {} }
async function aiGet(seed) {
  if (aiImgs.has(seed)) return aiImgs.get(seed);
  try { const c = await caches.open('oboi-data'); const r = await c.match(aiKey(seed)); if (r) { const bmp = await createImageBitmap(await r.blob()); aiImgs.set(seed, bmp); return bmp; } } catch {}
  return null;
}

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
  lastStyle: saved.style || 'mesh',
  ai: null,
  palId: saved.palId || 'any',
  palette: null,
  seed: 0,
  res: saved.res || 'auto',
  grain: saved.grain ?? true,
  lock: saved.lock ?? true,
  photo: saved.photo ?? true,
  aiKey: saved.aiKey || '',
};
const snap = () => ({ style: state.style, palette: state.palette, seed: state.seed, palId: state.palId, ai: state.ai });
const history = [];
let favs = store.get('oboi.favs', []);
const persist = () => store.set('oboi.settings', { aiKey: state.aiKey, style: state.style === 'ai' ? state.lastStyle : state.style, palId: state.palId, res: state.res, grain: state.grain, lock: state.lock, photo: state.photo });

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
  b.onclick = () => { const prev = snap(); state.style = s.id; state.lastStyle = s.id; state.ai = null; persist(); syncChips(); generate({ keepPalette: true, prev }); };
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
  b.onclick = () => { const prev = snap(); const wasAi = state.style === 'ai'; if (wasAi) { state.style = state.lastStyle; state.ai = null; } state.palId = p.id; persist(); syncChips(); generate({ keepSeed: !wasAi, prev }); };
  palsEl.append(b);
});
function syncChips() {
  stylesEl.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.id === state.style));
  palsEl.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-selected', b.dataset.id === state.palId));
}

// ---------- рендер ----------
function paint(c, w, h, { grain = state.grain, photo = state.photo } = {}) {
  if (state.style === 'ai') {
    const img = aiImgs.get(state.seed);
    if (img) { renderImage(c, w, h, img, { useGrain: grain }); return; }
    c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#17171a'; x.fillRect(0, 0, w, h); return;
  }
  render(c, w, h, { style: state.style, palette: state.palette, seed: state.seed, useGrain: grain, usePhoto: photo });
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
    paint(canvas, pw, ph);
    if (!aiBusy) phone.classList.remove('loading');
    syncFav();
  }, 16));
}
function pushHistory() {
  if (state.seed) history.push(snap());
  if (history.length > 50) history.shift();
  $('#backBtn').disabled = history.length === 0;
}
function generate({ keepSeed = false, keepPalette = false, prev = null } = {}) {
  if (!prev && state.seed) prev = snap();
  if (state.style === 'ai') { state.style = state.lastStyle; state.ai = null; state.palette = null; syncChips(); }
  if (prev && prev.seed) history.push(prev);
  if (history.length > 50) history.shift();
  $('#backBtn').disabled = history.length === 0;
  if (!keepSeed) state.seed = newSeed();
  if (!(keepPalette && state.palette && state.palId === 'any')) state.palette = pickPalette(state.seed);
  drawPreview();
}
function back() {
  const prev = history.pop();
  if (!prev) return;
  Object.assign(state, prev); persist(); syncChips();
  $('#backBtn').disabled = history.length === 0;
  if (state.style === 'ai' && !aiImgs.has(state.seed)) aiGet(state.seed).then(drawPreview); else drawPreview();
}

$('#newBtn').onclick = () => (state.style === 'ai' && state.ai ? runPrompt(state.ai.prompt) : generate());
$('#backBtn').onclick = back;

// свайп
let sx = null, sy = null;
phone.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
phone.addEventListener('pointerup', (e) => {
  if (sx == null) return;
  const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) $('#newBtn').click(); else back();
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
    paint(c, w, h);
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
const sameAsCurrent = (f) => f.seed === state.seed && f.style === state.style && (f.style === 'ai' || (f.palette || []).join() === (state.palette || []).join());
function syncFav() { $('#favBtn').setAttribute('aria-pressed', favs.some(sameAsCurrent)); }
$('#favBtn').onclick = () => {
  const i = favs.findIndex(sameAsCurrent);
  if (i >= 0) { const [f] = favs.splice(i, 1); if (f.style === 'ai') aiDel(f.seed); toast('Убрано из избранного'); }
  else {
    const c = document.createElement('canvas');
    const [w, h] = resolution(state.res);
    paint(c, 240, Math.round(240 * h / w), { grain: false });
    favs.unshift({ style: state.style, palette: state.palette, seed: state.seed, ai: state.ai, thumb: c.toDataURL('image/jpeg', 0.8) });
    if (state.style === 'ai' && aiBlobs.has(state.seed)) aiPut(state.seed, aiBlobs.get(state.seed));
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
    d.querySelector('img').onclick = async () => {
      if (f.style === 'ai' && !(await aiGet(f.seed))) { toast('Картинка не найдена на устройстве'); return; }
      pushHistory();
      Object.assign(state, { style: f.style, palette: f.palette, seed: f.seed, ai: f.ai || null });
      if (f.style !== 'ai') state.lastStyle = f.style;
      syncChips(); drawPreview(); $('#favSheet').hidden = true;
    };
    d.querySelector('.del').onclick = () => { favs.splice(i, 1); if (f.style === 'ai') aiDel(f.seed); store.set('oboi.favs', favs); renderFavs(); syncFav(); };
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
$('#aiKeyInp').value = state.aiKey;
$('#aiKeyInp').onchange = (e) => { state.aiKey = e.target.value.trim(); persist(); };
$('#settingsBtn').onclick = () => open('#settingsSheet');

let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawPreview, 200); });

// ---------- по запросу (нейросеть) ----------
const KW_STYLE = [
  [/мор|океан|пляж|прибо/i, 'sea'], [/звёзд|звезд|космос|галакт|ноч/i, 'starry'], [/гор|скал|вершин/i, 'mountains'],
  [/сияни|аврор/i, 'aurora'], [/планет|луна|сатурн/i, 'planet'], [/фрактал|мандельброт/i, 'fractal'], [/волн/i, 'waves'],
  [/перелив|шёлк|шелк|ткан/i, 'silk'], [/геометр|баухаус|круг|квадрат/i, 'bauhaus'], [/поток|лини|ветер/i, 'flow'],
  [/тессеракт|4d|куб|измерен/i, 'tesseract'], [/градиент|туман|облак/i, 'mesh'],
];
const KW_PAL = [
  [/закат|рассвет|вечер/i, 'dusk'], [/розов|сакур|вишн/i, 'sakura'], [/син|голуб/i, 'cobalt'], [/зел|лес|лайм/i, 'citrus'],
  [/огон|огн|красн|пламя|лава/i, 'ember'], [/сер|чёрн|черн|бел|монохром/i, 'mono'], [/бирюз|лагун|тропи/i, 'lagoon'],
  [/пустын|песок|песк/i, 'desert'], [/фиолет|ягод|пурпур/i, 'berry'], [/север|фьорд|снег|зим|лёд|лед/i, 'fjord'], [/петербург|нев/i, 'neva'],
];
function offlineFromPrompt(text) {
  const st = (KW_STYLE.find(([re]) => re.test(text)) || [, STYLES[Math.floor(Math.random() * STYLES.length)].id])[1];
  const pal = (KW_PAL.find(([re]) => re.test(text)) || [])[1];
  pushHistory();
  state.style = st; state.lastStyle = st; state.ai = null; state.seed = newSeed();
  state.palette = pal ? PALETTES.find((p) => p.id === pal).c : pickPalette(state.seed);
  persist(); syncChips(); drawPreview();
  $('#aiSheet').hidden = true;
  toast('Нарисовано без нейросети: ' + STYLES.find((s) => s.id === st).name);
}

async function translate(text) {
  if (!/[а-яё]/i.test(text)) return text;
  try {
    const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=' + encodeURIComponent(text), { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    const out = j[0].map((x) => x[0]).join('').trim();
    if (out) return out;
  } catch {}
  return text;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let aiRun = 0;
const aiStatus = (msg, err = false) => { const el = $('#aiStatus'); el.textContent = msg; el.classList.toggle('err', err); };
function setAiBusy(on) {
  aiBusy = on;
  phone.classList.toggle('loading', on);
  $('#aiGo').disabled = on;
  $('#aiGo').textContent = on ? 'Рисую…' : 'Создать';
}

async function runPrompt(text) {
  text = (text || '').trim();
  if (!text) { aiStatus('Напишите, что нарисовать', true); $('#aiText').focus(); return; }
  const run = ++aiRun;
  setAiBusy(true); $('#aiOffline').hidden = true;
  try {
    aiStatus('Перевожу запрос…');
    const en = await translate(text);
    if (run !== aiRun) return;
    const [W, H] = resolution(state.res);
    const seed = Math.floor(Math.random() * 1e9) + 1;
    const full = `${en}, vertical phone wallpaper, highly detailed, photorealistic, beautiful light, no text`;
    const enc = encodeURIComponent(full);
    const key = state.aiKey;
    let w = 768, h = Math.round(768 * H / W / 8) * 8;
    if (key) { w = 1080; h = Math.round(1080 * H / W / 8) * 8; }
    const url = key
      ? `https://gen.pollinations.ai/image/${enc}?model=flux&width=${w}&height=${h}&seed=${seed}&nologo=true&key=${encodeURIComponent(key)}`
      : `https://image.pollinations.ai/prompt/${enc}?width=${w}&height=${h}&seed=${seed}&nologo=true`;
    let blob = null;
    for (let attempt = 0; attempt < 8 && !blob; attempt++) {
      aiStatus(attempt ? 'Пробую ещё раз…' : 'Нейросеть рисует картинку, обычно 10–40 секунд…');
      let res;
      try { res = await fetch(url, { signal: AbortSignal.timeout(120000) }); }
      catch { throw new Error('нет связи с сервисом'); }
      if (run !== aiRun) return;
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.startsWith('image/')) { blob = await res.blob(); break; }
      let body = ''; try { body = await res.text(); } catch {}
      if (res.status === 401 || res.status === 403) throw new Error(key ? 'ключ Pollinations не подошёл' : 'сервис отклонил запрос');
      if ([402, 429, 502, 503, 504].includes(res.status)) {
        const m = body.match(/after\s*(\d+)\s*s/i) || body.match(/(\d+)\s*sec/i);
        let wait = Number(res.headers.get('retry-after')) || (m ? Number(m[1]) : 0) || (res.status === 402 ? 45 : 10);
        wait = Math.min(Math.max(wait, 3), 90);
        const why = res.status === 402 || res.status === 429 ? 'Бесплатный лимит: 1 картинка в 45 с.' : 'Сервис перегружен.';
        $('#aiOffline').hidden = false;
        for (let t = wait; t > 0; t--) { if (run !== aiRun) return; aiStatus(`${why} Повтор через ${t} с`); await sleep(1000); }
        continue;
      }
      throw new Error('сервис ответил ошибкой ' + res.status);
    }
    if (!blob) throw new Error('сервис занят, попробуйте позже');
    const bmp = await createImageBitmap(blob);
    if (run !== aiRun) return;
    pushHistory();
    aiImgs.set(seed, bmp); aiBlobs.set(seed, blob);
    if (aiBlobs.size > 30) aiBlobs.delete(aiBlobs.keys().next().value);
    state.style = 'ai'; state.ai = { prompt: text }; state.seed = seed; state.palette = null;
    setAiBusy(false); syncChips(); drawPreview();
    $('#aiSheet').hidden = true; aiStatus('');
    toast('Готово');
  } catch (e) {
    if (run !== aiRun) return;
    setAiBusy(false); phone.classList.remove('loading');
    aiStatus('Не получилось: ' + e.message + '. Можно нарисовать похожее без нейросети.', true);
    $('#aiOffline').hidden = false;
    if ($('#aiSheet').hidden) toast('Не получилось нарисовать по запросу');
  }
}
const AI_EXAMPLES = ['Рыжий кот на подоконнике, зимний Петербург', 'Маяк на скале в шторм, закат', 'Неоновый ночной Токио под дождём', 'Горное озеро на рассвете, туман', 'Цветущая сакура и луна', 'Медуза в глубоком синем океане'];
const exEl = $('#aiExamples');
AI_EXAMPLES.forEach((t) => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = t; b.onclick = () => { $('#aiText').value = t; $('#aiText').focus(); }; exEl.append(b); });
$('#aiBtn').onclick = () => { open('#aiSheet'); if (!aiBusy) { aiStatus(''); $('#aiOffline').hidden = true; } if (state.ai && !$('#aiText').value) $('#aiText').value = state.ai.prompt; };
$('#aiGo').onclick = () => runPrompt($('#aiText').value);
$('#aiText').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#aiGo').click(); } });
$('#aiOffline').onclick = () => { aiRun++; setAiBusy(false); phone.classList.remove('loading'); aiStatus(''); offlineFromPrompt($('#aiText').value || (state.ai && state.ai.prompt) || ''); };

// ---------- старт ----------
syncChips(); syncLock(); applyAspect();
state.seed = newSeed(); state.palette = pickPalette(state.seed);
drawPreview();

try {
  if (location.protocol === 'https:' && window.self === window.top && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
} catch {}
