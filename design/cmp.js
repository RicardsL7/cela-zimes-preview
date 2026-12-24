// Salīdzinājums (25.12.2026): /design/ paraugs („3D” bulta) pret lietotnes bultu un maršruta līniju — tā pati vieta, tā pati karte
// (A „Naktszils”, OpenFreeMap), tā pati kamera. ?v=sample | old (lietotne 76ad340) | new (labojums); &line=1|2|3 (tikai new);
// &mode=night|day; &d=40 (metri līdz pagriezienam uz Jūrmalas gatvi); &z=17.1.
/* global maplibregl, DZ_ROUTE, DZ_ARROWS, dzArrowGeo, dzThemeStyle, CMP_STEPS, parseOsrmRoute, routePointAt */
const Q = new URLSearchParams(location.search);
const V = Q.get('v') || 'new', MODE = Q.get('mode') || 'night', LINE = Q.get('line') || '1', D = +(Q.get('d') || 40), Z = +(Q.get('z') || 17.1);
window.ALERT_THEME = MODE === 'day' ? 'light' : 'dark';
window.metersBetween = (la1, lo1, la2, lo2) => { const R = 6371000, r = Math.PI / 180, a = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(a)); };
window.state = { nav: {} };
const EMPTY = { type: 'FeatureCollection', features: [] };
const W = (a, b, c) => ['interpolate', ['exponential', 1.5], ['zoom'], 10, a, 15, b, 18, c];
function load(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
const LABEL = { sample: 'Paraugs /design/ (bulta 2 „3D”)', old: 'Lietotne tagad (76ad340)', new: 'Labojums' };
const LINES = { 1: 'Gaišzils (Waze)', 2: 'Debeszils', 3: 'Klasiskais zils' };

(async () => {
  if (!window.maplibregl) await new Promise(r => window.addEventListener('ml-ready', r, { once: true }));
  if (V !== 'sample') await load('app/' + V + '/nav-arrow.js?v=4');
  const route = parseOsrmRoute({ legs: [{ steps: JSON.parse(JSON.stringify(CMP_STEPS)) }], distance: 1000, duration: 100 });
  const step = route.steps[2], at = route.cum[step._start], along = at - D;
  const p = routePointAt(route, along), ahead = routePointAt(route, along + 30), b = routePointAt(route, along + 12).bearing;
  const base = await fetch('https://tiles.openfreemap.org/styles/liberty').then(r => r.json());
  const style = dzThemeStyle(base, 'a', MODE, {});
  const map = new maplibregl.Map({ container: 'map', style, maxPitch: 65, fadeDuration: 0, attributionControl: false, pixelRatio: Math.min(devicePixelRatio || 1, 2),
    center: [ahead.lng, ahead.lat], bearing: b, pitch: 55, zoom: Z, padding: { top: 120, bottom: 140, left: 0, right: 0 }, interactive: true });
  window.cmpMap = map;
  map.on('load', () => {
    const before = map.getLayer('road_label') ? undefined : undefined;
    map.addSource('route', { type: 'geojson', data: EMPTY });
    map.addSource('route-done', { type: 'geojson', data: EMPTY });
    const L = { 'line-join': 'round', 'line-cap': 'round' }, day = MODE === 'day';
    let cover = null;
    if (V === 'sample') {
      // tieši kā design.js (karte A): nobrauktā, ārmala, apmale, līnija; bulta „solid” — 1,1 m fill-extrusion, ēna 5 px, apmale 3/4 px
      map.addLayer({ id: 'route-done', type: 'line', source: 'route-done', layout: L, paint: { 'line-color': day ? '#a3acb9' : '#4a5363', 'line-opacity': 0.85, 'line-width': W(3, 7, 17) } }, before);
      map.addLayer({ id: 'route-halo', type: 'line', source: 'route', layout: L, paint: { 'line-color': day ? '#ffffff' : 'rgba(255,255,255,.18)', 'line-width': W(8, 16, 38) } }, before);
      map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: L, paint: { 'line-color': day ? '#0a56c2' : '#0a4fb5', 'line-width': W(6, 13, 31) } }, before);
      map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: L, paint: { 'line-color': day ? '#1a7cff' : '#2f8bff', 'line-width': W(4, 9.5, 23) } }, before);
      map.addSource('arrow', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'ar-shadow', type: 'fill', source: 'arrow', paint: { 'fill-color': '#000', 'fill-opacity': 0.32, 'fill-translate': [0, 5], 'fill-translate-anchor': 'viewport' } });
      map.addLayer({ id: 'ar-casing', type: 'line', source: 'arrow', layout: { 'line-join': 'round' }, paint: { 'line-color': '#173252', 'line-width': day ? 4 : 3 } });
      map.addLayer({ id: 'ar-fill', type: 'fill-extrusion', source: 'arrow', paint: { 'fill-extrusion-color': '#ffffff', 'fill-extrusion-height': 1.1, 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': true } });
      const sat = DZ_ROUTE.steps[2] && window.dzRouteAt ? window.dzRouteAt(DZ_ROUTE.coords, DZ_ROUTE.steps[2].loc) : at;
      map.getSource('arrow').setData({ type: 'FeatureCollection', features: [dzArrowGeo(DZ_ROUTE.coords, sat, Object.assign({}, DZ_ARROWS.solid, { before: Math.min(DZ_ARROWS.solid.before, Math.max(12, D)) }))] });
    } else {
      // lietotnes kods: app-gl.js installRouteLayers (tās pašas vērtības) + nav-arrow.js czTurnArrowLayers / arrowShape / arrowTrim
      const c = czRouteColors(+LINE);
      map.addLayer({ id: 'route-done-line', type: 'line', source: 'route-done', layout: L, paint: { 'line-color': c.done, 'line-opacity': 0.85, 'line-width': W(3, 7, 17) } });
      if (V === 'old') {
        map.addLayer({ id: 'route-halo', type: 'line', source: 'route', layout: L, paint: { 'line-color': c.halo, 'line-width': W(8, 16, 38) } });
        map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: L, paint: { 'line-color': c.casing, 'line-width': W(6, 13, 31) } });
        map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: L, paint: { 'line-color': c.line, 'line-width': W(4, 9.5, 23) } });
      } else {
        map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: L, paint: { 'line-color': c.casing, 'line-width': W(...CZ_ROUTE_WIDTHS.casing) } });
        map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: L, paint: { 'line-color': c.line, 'line-width': W(...CZ_ROUTE_WIDTHS.line) } });
      }
      czTurnArrowLayers(map, EMPTY);
      const shape = arrowShape(route, step, { zoom: Math.round(Z * 2) / 2, speedMs: 10, pitch: 55 });
      const ring = arrowTrim(shape, along);
      map.getSource('turn-arrow').setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} });
      cover = { a0: shape.a0, a1: shape.a1, cover: shape.cover, join: shape.join };
    }
    const rest = cover ? routeRestMinusSpan(route, along, cover) : null;
    const remain = rest ? { type: 'MultiLineString', coordinates: rest } : { type: 'LineString', coordinates: route.coords.filter((_, i) => route.cum[i] >= along) };
    if (!cover) remain.coordinates.unshift([p.lng, p.lat]);
    map.getSource('route').setData({ type: 'Feature', geometry: remain, properties: {} });
    const done = route.coords.filter((_, i) => route.cum[i] < along).concat([[p.lng, p.lat]]);
    if (done.length > 1) map.getSource('route-done').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: done }, properties: {} });
    const el = document.createElement('div'); el.className = 'me';
    el.innerHTML = '<svg viewBox="0 0 64 64" width="54" height="54"><path d="M32 8 52 52 32 42 12 52Z" fill="#2f8bff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>';
    new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([p.lng, p.lat]).setRotation(b).addTo(map);
    map.once('idle', () => { document.documentElement.dataset.ready = '1'; });
  });
  document.getElementById('tag').innerHTML = LABEL[V] + (V === 'new' ? ' · līnija ' + LINE + ' — ' + LINES[LINE] : '') + `<small>${MODE === 'day' ? 'Diena' : 'Nakts'} · ${D} m līdz pagriezienam</small>`;
  const link = (o, t) => { const q = new URLSearchParams(location.search); for (const [k, v] of Object.entries(o)) q.set(k, v); const on = Object.entries(o).every(([k, v]) => (Q.get(k) || { v: 'new', mode: 'night', line: '1' }[k]) === v); return `<a href="?${q}"${on ? ' class="on"' : ''}>${t}</a>`; };
  document.getElementById('bar').innerHTML = [link({ v: 'sample' }, 'Paraugs'), link({ v: 'old' }, 'Tagad'), link({ v: 'new', line: '1' }, 'Jauns 1'), link({ v: 'new', line: '2' }, 'Jauns 2'), link({ v: 'new', line: '3' }, 'Jauns 3'), link({ mode: MODE === 'day' ? 'night' : 'day' }, MODE === 'day' ? 'Nakts' : 'Diena')].join('');
})();
