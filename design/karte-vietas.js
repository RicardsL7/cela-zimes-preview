// Gaišā karte — 2 varianti (26.12.2026) pret tagadējo A dienā. Atvasināts no karte.js.
// Salīdzinājums (5. posms, 25.12.2026): lietotnes karte tagad (OpenFreeMap dark / positron, basemap-gl.js tuneStyle) pret jauno
// (mapstyle-gl.js czMapStyle: A „Naktszils”, C saules režīms, 3D ēkas). Īstas flīzes, tā pati kamera, maršruta līnija (tonis 1).
// ?v=old | a | c; &mode=night|day; &b3d=1|0; &at=imanta|centrs|krastmala|kurzemes. window.cmpPerf() — ielāde un kadri.
/* global maplibregl, CMP_STEPS, parseOsrmRoute, routePointAt, czMapStyle, tuneStyle, czRouteColors, CZ_ROUTE_W, CZ_ROUTE_WIDTHS */
const Q = new URLSearchParams(location.search);
const V = Q.get('v') || 'a', MODE = Q.get('mode') || 'night', B3D = Q.get('b3d') !== '0', AT = Q.get('at') || 'imanta';
window.ALERT_THEME = MODE === 'day' ? 'light' : 'dark';
window.metersBetween = (la1, lo1, la2, lo2) => { const R = 6371000, r = Math.PI / 180, a = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(a)); };
window.czLang = () => 'lv';
const PLACES = {
  imanta: { label: 'Imanta — pagrieziens uz Jūrmalas gatvi', route: true },
  centrs: { label: 'Centrs — Brīvības iela pie Brīvības pieminekļa', c: [24.1132, 56.9516], b: 35, z: 16.4 },
  krastmala: { label: 'Krasta iela / Akmens tilts', c: [24.1072, 56.9440], b: 120, z: 15.8 },
  kurzemes: { label: 'Kurzemes prospekts (šķērsiela, zaļā zona)', c: [24.0055, 56.9585], b: 260, z: 16.2 },
  pilseta: { label: 'Rīga no augšas (kā tavā ekrānuzņēmumā)', c: [24.10, 56.925], b: 0, z: 11.3, pitch: 0 },
};
const LABEL = { a: 'Tagad (A dienā, ar dzelteniem ceļiem)', w1: '1 — „Balti pelēks”', w2: '2 — „Silti pelēks”' };
(async () => {
  if (!window.maplibregl) await new Promise(r => window.addEventListener('ml-ready', r, { once: true }));
  const t0 = performance.now();
  let style;
  if (V === 'old') style = tuneStyle(await fetch('https://tiles.openfreemap.org/styles/' + (MODE === 'day' ? 'positron' : 'dark')).then(r => r.json()), MODE === 'day' ? 'light' : 'dark');
  else style = czMapStyle(await fetch('https://tiles.openfreemap.org/styles/liberty').then(r => r.json()), { variant: V, mode: MODE, buildings3d: B3D });
  const P = PLACES[AT] || PLACES.imanta;
  let route = null, cam;
  if (P.route) {
    route = parseOsrmRoute({ legs: [{ steps: JSON.parse(JSON.stringify(CMP_STEPS)) }], distance: 1000, duration: 100 });
    const at = route.cum[route.steps[2]._start], along = at - 60, ahead = routePointAt(route, along + 40);
    cam = { center: [ahead.lng, ahead.lat], bearing: routePointAt(route, along + 12).bearing, zoom: 16.8, me: routePointAt(route, along) };
  } else cam = { center: P.c, bearing: P.b, zoom: P.z };
  const map = new maplibregl.Map({ container: 'map', style, maxPitch: 65, fadeDuration: 0, attributionControl: false, pixelRatio: Math.min(devicePixelRatio || 1, 2),
    center: cam.center, bearing: cam.bearing, pitch: P.pitch !== undefined ? P.pitch : 55, zoom: cam.zoom, padding: { top: 120, bottom: 140, left: 0, right: 0 } });
  window.cmpMap = map;
  map.on('load', () => {
    if (route) {
      const c = czRouteColors(1), W = CZ_ROUTE_W, L = { 'line-join': 'round', 'line-cap': 'round' };
      map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [[cam.me.lng, cam.me.lat]].concat(route.coords.filter((_, i) => route.cum[i] > route.cum[route.steps[2]._start] - 60)) }, properties: {} } });
      map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: L, paint: { 'line-color': c.casing, 'line-width': W(...CZ_ROUTE_WIDTHS.casing) } });
      map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: L, paint: { 'line-color': c.line, 'line-width': W(...CZ_ROUTE_WIDTHS.line) } });
      const el = document.createElement('div'); el.className = 'me';
      el.innerHTML = '<svg viewBox="0 0 64 64" width="54" height="54"><path d="M32 8 52 52 32 42 12 52Z" fill="#2f8bff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>';
      new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([cam.me.lng, cam.me.lat]).setRotation(cam.bearing).addTo(map);
    }
    map.once('idle', () => { window.cmpLoadMs = Math.round(performance.now() - t0); document.documentElement.dataset.ready = '1'; });
  });
  // Kadri: kamera griežas 6 s (kā braucot līkumā); mediāna un p95 (ms)
  window.cmpPerf = () => new Promise(res => {
    const dts = []; let last = 0; const start = performance.now(), b0 = map.getBearing();
    const f = ts => { if (last) dts.push(ts - last); last = ts; map.jumpTo({ bearing: b0 + (ts - start) / 6000 * 90 }); if (ts - start < 6000) requestAnimationFrame(f); else { dts.sort((a, b) => a - b); res({ load: window.cmpLoadMs, frames: dts.length, p50: +dts[dts.length >> 1].toFixed(1), p95: +dts[Math.floor(dts.length * 0.95)].toFixed(1), layers: map.getStyle().layers.length }); } };
    requestAnimationFrame(f);
  });
  document.getElementById('tag').innerHTML = LABEL[V] + (V !== 'old' ? (B3D ? ' · 3D ēkas' : ' · bez 3D ēkām') : '') + `<small>${MODE === 'day' ? 'Diena' : 'Nakts'} · ${P.label}</small>`;
  const link = (o, t) => { const q = new URLSearchParams(location.search); for (const [k, v] of Object.entries(o)) q.set(k, v); const cur = { v: V, mode: MODE, at: AT, b3d: B3D ? '1' : '0' }; const on = Object.entries(o).every(([k, v]) => cur[k] === v); return `<a href="?${q}"${on ? ' class="on"' : ''}>${t}</a>`; };
  document.getElementById('bar').innerHTML = [link({ v: 'a' }, 'Tagad'), link({ v: 'w1' }, '1 Balti pelēks'), link({ v: 'w2' }, '2 Silti pelēks'), link({ b3d: B3D ? '0' : '1' }, B3D ? '3D izsl.' : '3D iesl.'),
    link({ at: 'pilseta' }, 'Rīga'), link({ at: 'imanta' }, 'Imanta'), link({ at: 'centrs' }, 'Centrs'), link({ at: 'krastmala' }, 'Krastmala'), link({ at: 'kurzemes' }, 'Kurzemes')].join('');
})();
