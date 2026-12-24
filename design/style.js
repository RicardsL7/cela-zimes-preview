// Kartes stila paraugi: OpenFreeMap „liberty” (pilnā OpenMapTiles shēma: ceļu klases, POI, ēkas) pārkrāsots pēc paletes.
// Lietotnē tagad — OpenFreeMap „dark” / „positron” bez izmaiņām (tajos nav POI un ceļu hierarhija ir vāja).
const DZ_PALETTES = {
  // A — „Naktszils”: Waze sajūta (tumši zils, zaļi parki, gaiši ceļi), dienā — vēss, tīrs
  a: {
    night: { bg: '#1b2638', res: '#202d42', park: '#1d4a3c', wood: '#1f4a38', water: '#0e3254', bld: '#27364d', bldLine: '#30425e', bld3d: '#2c3c56',
      path: '#33445e', svc: '#2f3f58', svcCase: '#1b2638', min: '#3b4e6c', minCase: '#1a2435', sec: '#4f6487', secCase: '#18212f', pri: '#6a80a8', priCase: '#151d2a', mw: '#8aa0c8', mwCase: '#121926',
      rail: '#3d4b63', label: '#d5e0f0', labelHalo: '#1b2638', road: '#c3d0e3', roadHalo: '#1b2638', poi: '#a9bddc', poiHalo: '#1b2638', waterLabel: '#6f9cc8', place: '#e7eef9' },
    day: { bg: '#eef2f6', res: '#e7ecf2', park: '#c9e8bf', wood: '#bfe0b2', water: '#a8d2f3', bld: '#dde3ea', bldLine: '#ccd4de', bld3d: '#e2e7ee',
      path: '#d7dde6', svc: '#ffffff', svcCase: '#d3dae4', min: '#ffffff', minCase: '#c8d0db', sec: '#ffffff', secCase: '#b3bfcf', pri: '#fff3c4', priCase: '#e0c264', mw: '#ffd88a', mwCase: '#d9a441',
      rail: '#c2c9d3', label: '#33445c', labelHalo: '#ffffff', road: '#3e4d62', roadHalo: '#ffffff', poi: '#56677f', poiHalo: '#ffffff', waterLabel: '#3f7fb5', place: '#1f2d40' },
  },
  // B — „Grafīts”: Google Maps sajūta (neitrāli pelēks, zeltaini galvenie ceļi)
  b: {
    night: { bg: '#202226', res: '#24272b', park: '#1f3b2c', wood: '#213d2e', water: '#0d2b40', bld: '#2b2e33', bldLine: '#34373d', bld3d: '#30333a',
      path: '#35383e', svc: '#33363c', svcCase: '#202226', min: '#41454c', minCase: '#1c1e21', sec: '#5a5f68', secCase: '#1a1c1f', pri: '#8c7b4f', priCase: '#1a1814', mw: '#b8934a', mwCase: '#1a160f',
      rail: '#43464c', label: '#dcdcdc', labelHalo: '#202226', road: '#c8c8c8', roadHalo: '#202226', poi: '#b0b0b0', poiHalo: '#202226', waterLabel: '#5f8fb3', place: '#ececec' },
    day: { bg: '#f4f3f0', res: '#efede9', park: '#c6e6bd', wood: '#bfe0b4', water: '#a6d8fb', bld: '#e6e3de', bldLine: '#d9d5cf', bld3d: '#ebe8e3',
      path: '#e2dfd9', svc: '#ffffff', svcCase: '#dcd8d1', min: '#ffffff', minCase: '#d4d0c9', sec: '#ffffff', secCase: '#c9c4bc', pri: '#fde28f', priCase: '#ebc048', mw: '#f9b955', mwCase: '#d98f22',
      rail: '#cfcac2', label: '#3a3a3a', labelHalo: '#ffffff', road: '#4a4a4a', roadHalo: '#ffffff', poi: '#5f6368', poiHalo: '#ffffff', waterLabel: '#4f8fc0', place: '#202124' },
  },
  // C — „Kontrasts”: maksimāla salasāmība (saule dienā, tumsa naktī), mazāk krāsu
  c: {
    night: { bg: '#0c1016', res: '#10151d', park: '#10301f', wood: '#113321', water: '#082238', bld: '#161c25', bldLine: '#1e2632', bld3d: '#19202a',
      path: '#2a323e', svc: '#2c3542', svcCase: '#0c1016', min: '#465263', minCase: '#05070a', sec: '#8b98ab', secCase: '#05070a', pri: '#c7d1de', priCase: '#05070a', mw: '#e8edf3', mwCase: '#05070a',
      rail: '#2c3440', label: '#ffffff', labelHalo: '#000000', road: '#ffffff', roadHalo: '#000000', poi: '#d9e2ee', poiHalo: '#000000', waterLabel: '#7fb2e0', place: '#ffffff' },
    day: { bg: '#ffffff', res: '#f6f7f8', park: '#bfe5ae', wood: '#b2dc9f', water: '#86c4f0', bld: '#e4e7eb', bldLine: '#c3c9d1', bld3d: '#e9ecef',
      path: '#c9cfd7', svc: '#ffffff', svcCase: '#8c96a3', min: '#ffffff', minCase: '#7d8794', sec: '#ffffff', secCase: '#5e6874', pri: '#ffe98f', priCase: '#7a6a2a', mw: '#ffc966', mwCase: '#6b4a10',
      rail: '#9aa3ae', label: '#0d1117', labelHalo: '#ffffff', road: '#111111', roadHalo: '#ffffff', poi: '#2c3440', poiHalo: '#ffffff', waterLabel: '#1f6aa8', place: '#000000' },
  },
};

// Ceļi platāki (lai karte nav „tukša” un ielas lasāmas): reizina platuma izteiksmes izvades vērtības
function dzScaleWidth(w, k) {
  if (typeof w === 'number') return w * k;
  if (Array.isArray(w) && w[0] === 'interpolate') return w.map((v, i) => (i > 3 && i % 2 === 0 && typeof v === 'number' ? v * k : v));
  if (w && Array.isArray(w.stops)) return Object.assign({}, w, { stops: w.stops.map(([z, v]) => [z, typeof v === 'number' ? v * k : v]) });
  return w;
}
// Kurai ceļu klasei pieder slānis (liberty slāņu nosaukumi)
function dzRoadClass(id) {
  if (/rail/.test(id)) return 'rail';
  if (/motorway/.test(id)) return 'mw';
  if (/trunk_primary/.test(id)) return 'pri';
  if (/secondary_tertiary/.test(id)) return 'sec';
  if (/service_track/.test(id)) return 'svc';
  if (/path_pedestrian/.test(id)) return 'path';
  if (/minor|street|link/.test(id)) return 'min';
  return null;
}
const DZ_LABEL = ['coalesce', ['get', 'name:lv'], ['get', 'name'], ['get', 'name:latin'], ['get', 'name_en']];
// Noderīgie POI (kā Waze: veikali, degviela, stāvvietas, slimnīcas…), ne visi
const DZ_POI_CLASSES = ['grocery', 'shop', 'fuel', 'parking', 'hospital', 'pharmacy', 'fast_food', 'restaurant', 'cafe', 'car', 'school', 'college', 'police', 'fire_station', 'town_hall', 'stadium', 'attraction', 'museum', 'theatre', 'cinema', 'lodging', 'bus', 'railway', 'charging_station'];

function dzThemeStyle(base, variant, mode, opts = {}) {
  const s = JSON.parse(JSON.stringify(base));
  const P = DZ_PALETTES[variant][mode];
  s.layers = s.layers.filter(l => l.type !== 'raster' && (opts.buildings3d || l.type !== 'fill-extrusion'));
  const set = (l, k, v) => { l.paint = l.paint || {}; l.paint[k] = v; };
  for (const l of s.layers) {
    const id = l.id, sl = l['source-layer'];
    if (l.type === 'symbol' && l.layout && l.layout['text-field'] && /name/.test(JSON.stringify(l.layout['text-field']))) l.layout['text-field'] = DZ_LABEL;
    if (id === 'background') set(l, 'background-color', P.bg);
    else if (id === 'landuse_residential') { set(l, 'fill-color', P.res); set(l, 'fill-opacity', 1); }
    else if (id === 'park') { set(l, 'fill-color', P.park); set(l, 'fill-opacity', 1); }
    else if (id === 'park_outline') set(l, 'line-opacity', 0);
    else if (/landcover_(wood|grass|wetland)|landuse_(pitch|track|cemetery)/.test(id)) { set(l, 'fill-color', P.wood); set(l, 'fill-opacity', 0.8); }
    else if (/landuse_(school|hospital)/.test(id)) { set(l, 'fill-color', P.res); }
    else if (id === 'water') set(l, 'fill-color', P.water);
    else if (/^waterway/.test(id) && l.type === 'line') set(l, 'line-color', P.water);
    else if (id === 'building') { set(l, 'fill-color', P.bld); set(l, 'fill-outline-color', P.bldLine); set(l, 'fill-opacity', 1); }
    else if (id === 'building-3d') { set(l, 'fill-extrusion-color', P.bld3d); set(l, 'fill-extrusion-opacity', 0.75); }
    else if (l.type === 'line' && sl === 'transportation') {
      const c = dzRoadClass(id);
      if (!c) continue;
      if (c === 'rail') { set(l, 'line-color', P.rail); continue; }
      const casing = /casing/.test(id);
      set(l, 'line-color', casing ? P[c + 'Case'] || P.minCase : P[c]);
      if (c !== 'path' && l.paint['line-width'] != null) l.paint['line-width'] = dzScaleWidth(l.paint['line-width'], c === 'mw' ? 1.2 : 1.4);
      if (/tunnel/.test(id)) set(l, 'line-opacity', 0.5);
    } else if (l.type === 'fill' && sl === 'transportation') set(l, 'fill-color', P.svc);
    else if (/^highway-name/.test(id)) { set(l, 'text-color', P.road); set(l, 'text-halo-color', P.roadHalo); set(l, 'text-halo-width', 1.6); }
    else if (/^highway-shield|road_shield/.test(id)) { /* ceļu numuri — atstāj */ }
    else if (/^label_/.test(id)) { set(l, 'text-color', P.place); set(l, 'text-halo-color', P.labelHalo); set(l, 'text-halo-width', 1.8); }
    else if (/^water(way_line|_name)/.test(id)) { set(l, 'text-color', P.waterLabel); set(l, 'text-halo-color', P.bg); }
    else if (/^poi_/.test(id) && id !== 'poi_transit') {
      set(l, 'text-color', P.poi); set(l, 'text-halo-color', P.poiHalo); set(l, 'text-halo-width', 1.4); l.layout['text-font'] = ['Noto Sans Regular']; l.layout['text-size'] = 12.5;
      l.filter = ['all', l.filter || true, ['in', ['get', 'class'], ['literal', DZ_POI_CLASSES]]];
      l.minzoom = Math.max(l.minzoom || 0, 15);
    } else if (id === 'airport') { set(l, 'text-color', P.poi); set(l, 'text-halo-color', P.poiHalo); }
    else if (/^boundary/.test(id) && l.type === 'line') set(l, 'line-color', P.rail);
    else if (/oneway|one_way/.test(id)) set(l, 'icon-opacity', mode === 'night' ? 0.35 : 0.5);
  }
  return s;
}

// Pašreizējais (kā lietotnē: OpenFreeMap dark / positron, bez 3D ēkām, nosaukumi latviski)
function dzCurrentStyle(base) {
  const s = JSON.parse(JSON.stringify(base));
  s.layers = s.layers.filter(l => l.type !== 'fill-extrusion');
  for (const l of s.layers) if (l.type === 'symbol' && l.layout && l.layout['text-field'] && /name/.test(JSON.stringify(l.layout['text-field']))) l.layout['text-field'] = DZ_LABEL;
  return s;
}
