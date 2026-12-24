// Manevra bulta: pašreizējā (kā lietotnē) un jaunie varianti.
// Pamatcēlonis „lauztajai” bultai lietotnē: (1) līnija iet tieši pa maršruta virsotnēm — krustojumā OSRM ģeometrijā ir
// sīki lūzumi (≈ 1–3 m posmi), tāpēc veidojas „Z”; (2) līnijas gals ir 'butt' un bultas gals ir atsevišķs ikonas slānis
// ar savu pagriezienu (pēdējo 3 m virziens) — tie nesakrīt; (3) platums pikseļos, nevis metros — slīpumā (3D) gals un
// līnija neizskatās kā viens priekšmets uz ceļa. Jaunajos variantos bulta ir VIENS daudzstūris metros uz kartes plaknes:
// izlīdzināta ass (Chaikin), noapaļots aste, proporcionāls gals, apmale un ēna (vai 3D biezums).

const DZ_M_LAT = 110540;
function dzProj(lat0) { const k = 111320 * Math.cos(lat0 * Math.PI / 180); return { k, to: (p) => [p[0] * k, p[1] * DZ_M_LAT], from: (x) => [x[0] / k, x[1] / DZ_M_LAT] }; }
function dzCum(pts) { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; }
function dzAt(pts, cum, d) {
  d = Math.max(0, Math.min(d, cum[cum.length - 1]));
  let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
  const t = (d - cum[i - 1]) / Math.max(cum[i] - cum[i - 1], 1e-9);
  return { p: [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t], i };
}
// Maršruta daļa [a, b] metros (ar visām virsotnēm starp)
function dzSlice(pts, cum, a, b) {
  const A = dzAt(pts, cum, a), B = dzAt(pts, cum, b), out = [A.p];
  for (let i = A.i; i < B.i; i++) if (cum[i] > a && cum[i] < b) out.push(pts[i]);
  out.push(B.p); return out;
}
// Izmet virsotnes, kas tuvāk par minM (krustojuma „drupačas”), tad Chaikin n reizes
function dzSmooth(line, minM = 4, n = 4) {
  let p = [line[0]];
  for (let i = 1; i < line.length - 1; i++) if (Math.hypot(line[i][0] - p[p.length - 1][0], line[i][1] - p[p.length - 1][1]) >= minM) p.push(line[i]);
  p.push(line[line.length - 1]);
  for (let k = 0; k < n; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p[p.length - 1]); p = q;
  }
  return p;
}
// Bulta kā viens daudzstūris (metros): ass → kreisā mala, gals, labā mala atpakaļ, noapaļota aste
function dzArrowPolygon(axis, o) {
  const cum = dzCum(axis), L = cum[cum.length - 1], hw = o.shaftW / 2, headL = o.headL, headW = o.headW / 2;
  const shaftEnd = L - headL * 0.82;
  const left = [], right = [];
  const n = Math.max(12, Math.round(shaftEnd / 1.2));
  for (let k = 0; k <= n; k++) {
    const d = shaftEnd * k / n, a = dzAt(axis, cum, d), b = dzAt(axis, cum, Math.min(L, d + 1.5)), c = dzAt(axis, cum, Math.max(0, d - 1.5));
    const dx = b.p[0] - c.p[0], dy = b.p[1] - c.p[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    left.push([a.p[0] + nx * hw, a.p[1] + ny * hw]); right.push([a.p[0] - nx * hw, a.p[1] - ny * hw]);
  }
  const tip = axis[axis.length - 1], base = dzAt(axis, cum, L - headL).p;
  const dx = tip[0] - base[0], dy = tip[1] - base[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const hl = [base[0] + nx * headW, base[1] + ny * headW], hr = [base[0] - nx * headW, base[1] - ny * headW];
  // aste — pusaplis
  const t0 = axis[0], t1 = dzAt(axis, cum, 1.5).p, tx = t1[0] - t0[0], ty = t1[1] - t0[1], tl = Math.hypot(tx, ty) || 1;
  const ang = Math.atan2(ty / tl, tx / tl), cap = [];
  for (let k = 1; k < 10; k++) { const a = ang - Math.PI / 2 - Math.PI * k / 10; cap.push([t0[0] + Math.cos(a) * hw, t0[1] + Math.sin(a) * hw]); }
  return [...left, hl, tip, hr, ...right.reverse(), ...cap, left[0]];
}
// Galvenā funkcija: route coords (lng/lat), manevra vieta metros (at), varianta izmēri → GeoJSON
function dzArrowGeo(coords, at, o) {
  const P = dzProj(coords[0][1]), pts = coords.map(P.to), cum = dzCum(pts);
  const a0 = Math.max(0, at - o.before), a1 = Math.min(cum[cum.length - 1], at + o.after);
  const axis = dzSmooth(dzSlice(pts, cum, a0, a1), o.minM, o.chaikin);
  const poly = dzArrowPolygon(axis, o).map(P.from);
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [poly] }, properties: {} };
}
// Pašreizējā (lietotnes turnArrowGeom + setTurnArrow loģika): līnija pa virsotnēm 35 m pirms, 30 m pēc + gala ikona
function dzArrowCurrent(coords, at) {
  const P = dzProj(coords[0][1]), pts = coords.map(P.to), cum = dzCum(pts);
  const a0 = Math.max(0, at - 35), a1 = Math.min(cum[cum.length - 1], at + 30);
  const line = dzSlice(pts, cum, a0, a1).map(P.from);
  const t0 = dzAt(pts, cum, a1 - 3).p, t1 = dzAt(pts, cum, a1).p;
  const bearing = (Math.atan2(t1[0] - t0[0], t1[1] - t0[1]) * 180 / Math.PI + 360) % 360;
  return { type: 'FeatureCollection', features: [
    { type: 'Feature', geometry: { type: 'LineString', coordinates: line }, properties: {} },
    { type: 'Feature', geometry: { type: 'Point', coordinates: P.from(t1) }, properties: { bearing } }] };
}
function dzRouteAt(coords, lngLat) {   // manevra vieta metros pa maršrutu (tuvākā virsotne)
  const P = dzProj(coords[0][1]), pts = coords.map(P.to), cum = dzCum(pts), q = P.to(lngLat);
  let best = 0, bd = Infinity;
  pts.forEach((p, i) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; best = i; } });
  return cum[best];
}
const DZ_ARROWS = {
  // 1 — „Gluda”: balta, tumša apmale, maiga ēna
  smooth: { label: 'Gluda ar ēnu', before: 40, after: 30, minM: 4, chaikin: 4, shaftW: 5.6, headW: 13.5, headL: 10.5 },
  // 2 — „3D”: balta ar biezumu (fill-extrusion) — kā Waze
  solid: { label: '3D biezums (Waze)', before: 38, after: 28, minM: 4, chaikin: 4, shaftW: 5.2, headW: 12.5, headL: 10 },
  // 3 — „Kontrasts”: platāka, bieza tumša apmale, bez ēnas (saulē)
  bold: { label: 'Kontrasts (saulē)', before: 42, after: 32, minM: 4, chaikin: 4, shaftW: 6.6, headW: 15.5, headL: 11.5 },
};
if (typeof module !== 'undefined') module.exports = { dzArrowGeo, dzArrowCurrent, dzRouteAt, dzSmooth, dzArrowPolygon, dzProj, dzCum, DZ_ARROWS };
