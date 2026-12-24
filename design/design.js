// Dizaina paraugu lapa: kartes stils, manevra bulta, manevra lauks, brīdinājuma kartīte, bīdīšana, demo brauciens.
/* global maplibregl, DZ_ROUTE, DZ_LANES, dzThemeStyle, dzCurrentStyle, dzArrowGeo, dzArrowCurrent, dzRouteAt, dzProj, dzCum, DZ_ARROWS, alertDataUrl */
const Q = new URLSearchParams(location.search);
const S = {
  map: Q.get('map') || 'a', mode: Q.get('mode') || 'night', arrow: Q.get('arrow') || 'smooth', banner: Q.get('banner') || 'a',
  alert: Q.get('alert') || 'a', lanes: Q.get('lanes') || '0', b3d: Q.get('b3d') || '0',
  along: +(Q.get('at') || 170), follow: true, driving: false, panned: false,
};
if (Q.get('shot') === '1') document.body.classList.add('shot');
const $ = id => document.getElementById(id);
const OFM = 'https://tiles.openfreemap.org/styles/';
const styleCache = {};
async function getStyle(name) { return styleCache[name] || (styleCache[name] = fetch(OFM + name).then(r => r.json())); }

// ---------- Maršruts metros ----------
const R = (() => {
  const P = dzProj(DZ_ROUTE.coords[0][1]), pts = DZ_ROUTE.coords.map(P.to), cum = dzCum(pts);
  const steps = DZ_ROUTE.steps.map(s => Object.assign({}, s, { at: dzRouteAt(DZ_ROUTE.coords, s.loc) }));
  return { P, pts, cum, total: cum[cum.length - 1], steps };
})();
function pointAt(d) {
  d = Math.max(0, Math.min(d, R.total));
  let i = 1; while (i < R.cum.length - 1 && R.cum[i] < d) i++;
  const t = (d - R.cum[i - 1]) / Math.max(R.cum[i] - R.cum[i - 1], 1e-9), a = R.pts[i - 1], b = R.pts[i];
  return R.P.from([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
}
function bearingAt(d) {
  const a = R.P.to(pointAt(d - 4)), b = R.P.to(pointAt(d + 12));
  return (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360;
}
function slice(a, b) {
  const out = [pointAt(a)];
  for (let i = 0; i < R.cum.length; i++) if (R.cum[i] > a && R.cum[i] < b) out.push(DZ_ROUTE.coords[i]);
  out.push(pointAt(b)); return out;
}

// ---------- Ikonas (noapaļotas, kā lielajās navigācijās) ----------
const SW = 'fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
function dzKind(st) {
  if (!st) return 'straight';
  if (st.type === 'arrive') return 'arrive';
  if (/roundabout|rotary/.test(st.type)) return 'roundabout';
  const m = st.mod || '';
  if (m === 'uturn') return 'uturn';
  if (!/left|right/.test(m)) return 'straight';
  return (m.startsWith('slight') ? 'slight-' : m.startsWith('sharp') ? 'sharp-' : '') + (/left/.test(m) ? 'left' : 'right');
}
function dzIcon(kind, exit) {
  const flip = /left/.test(kind) ? ' transform="translate(48 0) scale(-1 1)"' : '';
  const k = kind.replace(/-?(left|right)$/, '') || 'turn';
  let body;
  if (kind === 'arrive') return `<svg viewBox="0 0 48 48"><path d="M24 4c-7.7 0-14 6-14 13.6C10 28 24 44 24 44s14-16 14-26.4C38 10 31.7 4 24 4Z" fill="currentColor"/><circle cx="24" cy="17.5" r="5.5" fill="rgba(0,0,0,.35)"/></svg>`;
  if (kind === 'straight') body = `<path d="M24 43V8" ${SW}/><path d="m14 17 10-10 10 10" ${SW}/>`;
  else if (kind === 'uturn') body = `<path d="M31 43V19a9 9 0 0 0-18 0v10" ${SW}/><path d="m6 22 7 8 7-8" ${SW}/>`;
  else if (kind === 'roundabout') return `<svg viewBox="0 0 48 48"><circle cx="24" cy="28" r="9" ${SW}/><path d="M30.4 21.6 39 13" ${SW}/><path d="M31 12h8.5v8.5" ${SW}/><path d="M24 37v8" ${SW}/>${exit ? `<text x="24" y="32.5" text-anchor="middle" font-size="12" font-weight="800" fill="currentColor" font-family="system-ui">${exit}</text>` : ''}</svg>`;
  else if (k === 'slight') body = `<path d="M17 43V29c0-4 1.6-7 4.8-9.8L33 10" ${SW}/><path d="M23.5 8.5H34V19" ${SW}/>`;
  else if (k === 'sharp') body = `<path d="M15 43V17a7 7 0 0 1 12.6-4.2L36 26" ${SW}/><path d="M37.5 15.5V27H26" ${SW}/>`;
  else body = `<path d="M15 43V26a9 9 0 0 1 9-9h14" ${SW}/><path d="m31 9 8 8-8 8" ${SW}/>`;
  return `<svg viewBox="0 0 48 48"><g${flip}>${body}</g></svg>`;
}
function laneIcon(ind) {
  const k = ind.includes('left') || ind.includes('slight left') ? 'left' : ind.includes('right') || ind.includes('slight right') ? 'right' : 'straight';
  return dzIcon(k);
}

// ---------- Teksti ----------
function dist(m) { if (m >= 975) return (m / 1000).toLocaleString('lv-LV', { maximumFractionDigits: 1 }) + ' km'; if (m >= 200) return Math.round(m / 50) * 50 + ' m'; return Math.max(10, Math.round(m / 10) * 10) + ' m'; }
function action(st) {
  const k = dzKind(st), l = /left/.test(k);
  if (k === 'arrive') return 'Galamērķis';
  if (k === 'roundabout') return st.exit ? `Aplī ${st.exit}. izbrauktuve` : 'Aplis';
  if (k === 'uturn') return 'Apgriezies';
  if (k === 'straight') return 'Turpini taisni';
  if (/^slight/.test(k)) return l ? 'Nogriezies pa kreisi' : 'Nogriezies pa labi';
  if (/^sharp/.test(k)) return l ? 'Strauji pa kreisi' : 'Strauji pa labi';
  return l ? 'Pagriezies pa kreisi' : 'Pagriezies pa labi';
}
// Pašreizējā lietotnes formulējuma kopija (maneuverText): „Pagriezies pa labi: Jūrmalas gatve”
function actionCur(st) { const n = st.name || st.ref || ''; return action(st) + (n ? ': ' + n : ''); }

function nextSteps(along) {
  const i = R.steps.findIndex(s => s.type !== 'depart' && s.at > along + 3);
  const st = R.steps[i] || R.steps[R.steps.length - 1], then = R.steps[i + 1];
  return { st, d: Math.max(0, st.at - along), then: then && then.at - st.at < 250 ? then : null };
}

// ---------- Manevra lauks ----------
function renderBanner() {
  const b = $('banner'), { st, d, then } = nextSteps(S.along), kind = dzKind(st);
  const name = st.name || st.ref || '';           // bez nosaukuma — ceļa numurs vai nekas („Ceļš bez nosaukuma” — nekad)
  const now = d <= 20 && kind !== 'arrive';
  b.className = 'bn v-' + S.banner;
  b.setAttribute('aria-label', (now ? 'Tagad: ' : 'Pēc ' + dist(d) + ': ') + action(st) + (name ? ', ' + name : '') + (then ? '. Un tad: ' + action(then) : ''));
  const lanes = S.lanes === '1' ? `<div class="bn-lanes" aria-label="Brauc vienā no 3 labajām joslām">${DZ_LANES.map(l => `<span class="lane${l.valid ? ' ok' : ''}">${laneIcon(l.indications)}</span>`).join('')}</div>` : '';
  if (S.banner === 'cur') {
    b.innerHTML = `<div class="bn-ico">${dzIconCur(kind)}</div><div><div class="bn-dist">${d <= 40 ? 'Tagad' : dist(d)}</div><div class="bn-instr">${actionCur(st)}</div>${then ? `<div class="bn-then">Pēc tam ${actionCur(then)}</div>` : ''}</div>`;
  } else {
    const main = `<div class="bn-main"><div class="bn-ico">${dzIcon(kind, st.exit)}</div><div style="min-width:0"><div class="bn-dist${now ? ' now' : ''}">${now ? 'Tagad' : dist(d)}</div><div class="bn-street">${name || action(st)}</div></div></div>`;
    const th = then ? `<div class="bn-then">un tad ${dzIcon(dzKind(then), then.exit)}</div>` : '';
    b.innerHTML = S.banner === 'a' ? main + lanes + th : S.banner === 'b' ? `<div class="bn-card">${main}${lanes}</div>${th}` : `<div class="bn-card">${main}${lanes}${th}</div>`;
  }
  document.documentElement.style.setProperty('--banner-h', b.getBoundingClientRect().height + 'px');
}
// Pašreizējā ikona (taisna bulta, pagriezta) — kā nav.js maneuverIcon
function dzIconCur(kind) {
  const rot = { straight: 0, 'slight-right': 35, right: 90, 'sharp-right': 135, 'slight-left': -35, left: -90, 'sharp-left': -135 }[kind] || 0;
  return `<svg viewBox="0 0 48 48"><g transform="rotate(${rot} 24 26)"><path d="M24 44V10" stroke="currentColor" stroke-width="5.5" stroke-linecap="round"/><path d="m13 20 11-12 11 12" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
}

// ---------- Brīdinājumi (esošie dati: ziņojumi, zīmes, kameras) ----------
const ALERTS = [{ type: 'crossing', title: 'Gājēju pāreja', at: 330 }, { type: 'camera-fixed', title: 'Ātruma kamera', at: 560 }];
let alertCur = null, alertTimer = null;
function showAlert(a, d) {
  const el = $('alert');
  el.className = 'al v-' + S.alert;
  el.hidden = false;
  const img = typeof alertDataUrl === 'function' ? alertDataUrl(a.type) : '';
  const txt = 'pēc ' + dist(d);
  if (S.alert === 'b') el.innerHTML = `<img src="${img}" alt=""><div><b>${a.title}</b><span>${a.type === 'camera-fixed' ? 'Ierobežojums 50 km/h' : 'Uzmanies'}</span></div><div class="al-d">${dist(d)}</div><div class="al-bar"><i style="width:${Math.max(0, Math.min(100, d / 3))}%"></i></div>`;
  else el.innerHTML = `<img src="${img}" alt=""><div><b>${a.title}</b> <span>${txt}</span></div>`;
  el.setAttribute('aria-label', a.title + ' ' + txt);
  if (S.alert !== 'c') document.body.classList.add('al-on');
  requestAnimationFrame(() => el.classList.add('show'));
}
function hideAlert() {
  const el = $('alert');
  if (el.hidden) return;
  el.classList.remove('show'); el.classList.add('hide'); document.body.classList.remove('al-on');
  clearTimeout(alertTimer); alertTimer = setTimeout(() => { el.hidden = true; el.classList.remove('hide'); }, 420);
  alertCur = null;
}
function tickAlerts() {
  const a = ALERTS.find(x => x.at - S.along <= 300 && x.at - S.along > -5);
  if (!a) { if (alertCur) hideAlert(); return; }
  const d = Math.max(0, a.at - S.along);
  if (alertCur !== a) { alertCur = a; showAlert(a, d); return; }
  const el = $('alert'), s = el.querySelector('span'), dd = el.querySelector('.al-d'), bar = el.querySelector('.al-bar i');
  if (S.alert === 'b') { if (dd) dd.textContent = dist(d); if (bar) bar.style.width = Math.max(0, Math.min(100, d / 3)) + '%'; }
  else if (s) s.textContent = 'pēc ' + dist(d);
}

// ---------- Karte ----------
let map = null, me = null;
const EMPTY = { type: 'FeatureCollection', features: [] };
async function buildStyle() {
  if (S.map === 'cur') return dzCurrentStyle(await getStyle(S.mode === 'night' ? 'dark' : 'positron'));
  return dzThemeStyle(await getStyle('liberty'), S.map, S.mode, { buildings3d: S.b3d === '1' });
}
function addLayers() {
  const cur = S.map === 'cur';
  map.addSource('route', { type: 'geojson', data: EMPTY });
  map.addSource('route-done', { type: 'geojson', data: EMPTY });
  map.addSource('arrow', { type: 'geojson', data: EMPTY });
  const W = (a, b, c) => ['interpolate', ['exponential', 1.5], ['zoom'], 10, a, 15, b, 18, c];
  const label = map.getStyle().layers.find(l => l.type === 'symbol' && /name|label|poi/.test(l.id));
  const before = label ? label.id : undefined;
  if (cur) {   // kā lietotnē tagad
    map.addLayer({ id: 'route-done', type: 'line', source: 'route-done', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#5a8fd6', 'line-opacity': 0.22, 'line-width': W(3, 7, 18) } }, before);
    map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#0b4fb8', 'line-width': W(5, 11, 26) } }, before);
    map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#3d93ff', 'line-width': W(3, 7, 18) } }, before);
  } else {     // jaunais: biezāks, ar gaišu ārmalu un tumšāku apmali; nobrauktā daļa — pelēka
    const day = S.mode === 'day';
    map.addLayer({ id: 'route-done', type: 'line', source: 'route-done', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': day ? '#a3acb9' : '#4a5363', 'line-opacity': 0.85, 'line-width': W(3, 7, 17) } }, before);
    map.addLayer({ id: 'route-halo', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': day ? '#ffffff' : 'rgba(255,255,255,.18)', 'line-width': W(8, 16, 38) } }, before);
    map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': day ? '#0a56c2' : '#0a4fb5', 'line-width': W(6, 13, 31) } }, before);
    map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': day ? '#1a7cff' : '#2f8bff', 'line-width': W(4, 9.5, 23) } }, before);
  }
  // Bulta — virs maršruta līnijas un nosaukumiem
  if (S.arrow === 'cur') {
    if (!map.hasImage('head')) map.addImage('head', headImage(), { pixelRatio: 2 });
    map.addLayer({ id: 'ar-casing', type: 'line', source: 'arrow', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-join': 'round', 'line-cap': 'butt' }, paint: { 'line-color': '#16324f', 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 13, 6, 15, 13, 18, 32] } });
    map.addLayer({ id: 'ar-line', type: 'line', source: 'arrow', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-join': 'round', 'line-cap': 'butt' }, paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 13, 4, 15, 9, 18, 23] } });
    map.addLayer({ id: 'ar-head', type: 'symbol', source: 'arrow', filter: ['==', ['geometry-type'], 'Point'], layout: { 'icon-image': 'head', 'icon-rotate': ['get', 'bearing'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-size': ['interpolate', ['exponential', 1.5], ['zoom'], 13, 0.55, 15, 1.15, 18, 2.7] } });
  } else {
    map.addLayer({ id: 'ar-shadow', type: 'fill', source: 'arrow', paint: { 'fill-color': '#000', 'fill-opacity': S.arrow === 'bold' ? 0 : 0.32, 'fill-translate': [0, 5], 'fill-translate-anchor': 'viewport' } });
    map.addLayer({ id: 'ar-casing', type: 'line', source: 'arrow', layout: { 'line-join': 'round' }, paint: { 'line-color': S.arrow === 'bold' ? '#0a1626' : '#173252', 'line-width': S.arrow === 'bold' ? 5 : S.mode === 'day' ? 4 : 3 } });
    if (S.arrow === 'solid') map.addLayer({ id: 'ar-fill', type: 'fill-extrusion', source: 'arrow', paint: { 'fill-extrusion-color': '#ffffff', 'fill-extrusion-height': 1.1, 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': true } });
    else map.addLayer({ id: 'ar-fill', type: 'fill', source: 'arrow', paint: { 'fill-color': '#ffffff' } });
  }
}
function headImage() {
  const W = 64, H = 56, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.lineJoin = 'round';
  g.beginPath(); g.moveTo(W / 2, 4); g.lineTo(W - 5, H - 6); g.lineTo(5, H - 6); g.closePath();
  g.fillStyle = '#fff'; g.strokeStyle = '#16324f'; g.lineWidth = 5; g.stroke(); g.fill();
  return g.getImageData(0, 0, W, H);
}
function updateMap() {
  if (!map || !map.getSource('route')) return;
  map.getSource('route').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: slice(S.along, R.total) }, properties: {} });
  map.getSource('route-done').setData(S.along > 2 ? { type: 'Feature', geometry: { type: 'LineString', coordinates: slice(0, S.along) }, properties: {} } : EMPTY);
  const { st, d } = nextSteps(S.along), k = dzKind(st);
  let geo = EMPTY;
  if (d <= 220 && k !== 'arrive' && k !== 'straight') {
    if (S.arrow === 'cur') geo = dzArrowCurrent(DZ_ROUTE.coords, st.at);
    else geo = { type: 'FeatureCollection', features: [dzArrowGeo(DZ_ROUTE.coords, st.at, Object.assign({}, DZ_ARROWS[S.arrow], { before: Math.min(DZ_ARROWS[S.arrow].before, Math.max(12, st.at - S.along)) }))] };
  }
  map.getSource('arrow').setData(geo);
  if (me) me.setLngLat(pointAt(S.along)).setRotation(bearingAt(S.along));
}
function camOpts() {
  return { center: pointAt(S.along + 30), bearing: bearingAt(S.along), pitch: 55, zoom: +(Q.get('z') || 17.1), padding: { top: 120, bottom: 140, left: 0, right: 0 } };
}
async function rebuild() {
  document.body.className = document.body.className.replace(/\b(night|day)\b/g, '') + ' ' + S.mode;
  const style = await buildStyle();
  if (!map) {
    map = new maplibregl.Map(Object.assign({ container: 'map', style, maxPitch: 65, fadeDuration: 200, attributionControl: { compact: true }, pixelRatio: Math.min(devicePixelRatio || 1, 2) }, camOpts()));
    map.on('style.load', () => { addLayers(); updateMap(); });
    wireGestures();
    const el = document.createElement('div'); el.className = 'me';
    el.innerHTML = '<svg viewBox="0 0 64 64" width="54" height="54"><path d="M32 8 52 52 32 42 12 52Z" fill="#2f8bff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>';
    me = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(pointAt(S.along)).addTo(map);
  } else map.setStyle(style, { diff: false });
  renderBanner(); updateMap(); syncPicker();
}

// ---------- Bīdīšana: ar 1. pieskārienu ----------
// Pamatcēlonis lietotnē: braucot kamera seko katrā kadrā ar map.jumpTo (nav-guide.js), un jumpTo → camera.stop() →
// _stopHandlers() atiestata MapLibre žestu apstrādātājus. Pirksts uzlikts, bet līdz „dragstart” (pēc dažiem px) nākamais
// kadrs jau ir atcēlis vilkšanu — sanāk tikai, ja starp diviem kadriem paspēj pavilkt pietiekami. Labojums: sekošanu
// aptur jau pie pirmā pieskāriena (pointerdown), nevis pie dragstart.
let backTimer = null;
function wireGestures() {
  const canvas = map.getCanvasContainer();
  const pause = () => { S.follow = false; document.body.classList.add('panned'); clearTimeout(backTimer); backTimer = setTimeout(recenter, 8000); };
  canvas.addEventListener('pointerdown', pause, { capture: true, passive: true });
  canvas.addEventListener('touchstart', pause, { capture: true, passive: true });
  map.on('move', e => { if (e.originalEvent && !S.follow) { clearTimeout(backTimer); backTimer = setTimeout(recenter, 8000); } });
  $('recenter').addEventListener('click', recenter);
  $('overview').addEventListener('click', () => {
    pause();
    const b = DZ_ROUTE.coords.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(DZ_ROUTE.coords[0], DZ_ROUTE.coords[0]));
    map.fitBounds(b, { padding: { top: 160, bottom: 180, left: 40, right: 40 }, pitch: 0, bearing: 0, duration: 700 });
  });
}
function recenter() {
  clearTimeout(backTimer);
  document.body.classList.remove('panned');
  map.easeTo(Object.assign(camOpts(), { duration: 900, essential: true }));
  setTimeout(() => { S.follow = true; }, 900);
}

// ---------- Demo brauciens ----------
let last = 0;
function frame(t) {
  if (!S.driving) return;
  const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t;
  const { d } = nextSteps(S.along);
  const v = d < 40 ? 4.2 : 8.3;                       // pirms pagrieziena — lēnāk
  S.along = Math.min(R.total, S.along + v * dt);
  $('spdV').textContent = Math.round(v * 3.6);
  const left = R.total - S.along;
  $('etaMeta').textContent = Math.max(1, Math.round(left / 8.3 / 60)) + ' min · ' + dist(left);
  renderBanner(); updateMap(); tickAlerts();
  if (S.follow) map.jumpTo(camOpts());
  if (S.along >= R.total) { S.driving = false; $('drive').textContent = '▶ Demo brauciens'; return; }
  requestAnimationFrame(frame);
}
function toggleDrive() {
  S.driving = !S.driving;
  $('drive').textContent = S.driving ? '❚❚ Pauze' : '▶ Demo brauciens';
  if (S.driving) { if (S.along >= R.total - 1) S.along = 0; last = 0; $('picker').hidden = true; $('pickBtn').setAttribute('aria-expanded', 'false'); requestAnimationFrame(frame); }
}

// ---------- Izvēle ----------
function syncPicker() {
  for (const seg of document.querySelectorAll('.seg')) for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(S[seg.dataset.k] === b.dataset.v));
}
function wirePicker() {
  $('pickBtn').addEventListener('click', () => { const p = $('picker'); p.hidden = !p.hidden; $('pickBtn').setAttribute('aria-expanded', String(!p.hidden)); });
  for (const seg of document.querySelectorAll('.seg')) seg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    S[seg.dataset.k] = b.dataset.v;
    const u = new URL(location.href); u.searchParams.set(seg.dataset.k, b.dataset.v); history.replaceState(null, '', u);
    if (['map', 'mode', 'b3d', 'arrow'].includes(seg.dataset.k)) rebuild(); else { renderBanner(); if (alertCur) showAlert(alertCur, Math.max(0, alertCur.at - S.along)); syncPicker(); }
  });
  $('drive').addEventListener('click', toggleDrive);
  $('showAlert').addEventListener('click', () => { $('picker').hidden = true; showAlert(ALERTS[0], 130); alertCur = ALERTS[0]; setTimeout(hideAlert, 4500); });
}
wirePicker();
rebuild().then(() => { if (Q.get('alertShow') === '1') { showAlert(ALERTS[0], 130); alertCur = ALERTS[0]; } });
