// Piekrišanas plūsmas paraugs (25.12.2026). Nekas netiek sūtīts; „Gatavs” lapā — ieraksts, kāds tiktu saglabāts.
// Uzvedība, kas būs arī lietotnē:
//  • „Piekrītu” iedegas (krāsa + vienreizējs spīdums), kad noritināts līdz beigām; ja teksts ietilpst — uzreiz.
//  • Poga NEKAD nav atslēgta (ne disabled, ne aria-disabled): ekrāna lasītājs un tastatūra to var nospiest jebkad.
//    Pieskaroties pirms beigām — maigi noritina līdz beigām (nevis atsaka); otrais pieskāriens piekrīt.
//  • 2. lapa: „Nē, paldies” — tikpat liela un redzama; „Pielāgot” — divi slēdži, abi izslēgti, līdz lietotājs izvēlas.
(() => {
  const app = document.getElementById('app');
  const pages = [...app.querySelectorAll('.page')];
  const P = n => pages.find(p => p.dataset.p === String(n));
  const choice = { speed: null, map: null };
  let short = false;

  function watch(page) {
    const sc = page.querySelector('.scroll');
    if (!sc) return;
    const check = () => { if (sc.scrollHeight - sc.clientHeight - sc.scrollTop <= 24) page.classList.add('read'); };
    sc.addEventListener('scroll', check, { passive: true });
    new ResizeObserver(check).observe(sc);
    page._check = check;
    requestAnimationFrame(check);
  }
  pages.forEach(watch);

  function show(n, back) {
    app.classList.toggle('back', !!back);
    for (const p of pages) p.hidden = p.dataset.p !== String(n);
    app.dataset.page = n;
    const p = P(n), sc = p.querySelector('.scroll');
    if (sc) sc.scrollTop = 0;
    p.classList.remove('read');
    requestAnimationFrame(() => { p._check && p._check(); const h = p.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } });
  }
  function needRead(page) {
    if (page.classList.contains('read')) return false;
    const sc = page.querySelector('.scroll');
    sc.scrollTo({ top: sc.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return true;
  }
  function finish(speed, map, via) {
    const rec = { terms: '2026-12-23', privacy: '2026-12-24', at: new Date().toISOString(),
      features: { speed_share: { accepted: speed, version: '1', via }, show_on_map: { accepted: map, version: '1', via } } };
    document.getElementById('proof').textContent = JSON.stringify(rec, null, 2);
    document.getElementById('doneTxt').textContent = speed || map
      ? 'Paldies! ' + [speed && 'Ātrums sastrēgumu kartei', map && 'tavs tēls kartē'].filter(Boolean).join(' un ') + ' ieslēgts. Mainīt vari „Privātums”.'
      : 'Kopienas funkcijas izslēgtas — lietotne strādā pilnībā. Ieslēgt vari jebkad „Privātums”.';
    show(3);
  }

  app.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const page = b.closest('.page');
    if (b.closest('.lang')) { for (const x of b.parentNode.children) x.setAttribute('aria-pressed', String(x === b)); return; }
    const a = b.dataset.act;
    if (a === 'p1') { if (!needRead(page)) show(2); }
    else if (a === 'back') show(1, true);
    else if (a === 'yes') {
      if (needRead(page)) return;
      const cu = document.getElementById('custom');
      if (!cu.hidden) finish(document.getElementById('cSpeed').checked, document.getElementById('cMap').checked, 'custom');
      else finish(true, true, 'all');
    }
    else if (a === 'no') finish(false, false, 'none');
    else if (a === 'custom') {
      const cu = document.getElementById('custom'); cu.hidden = !cu.hidden; b.setAttribute('aria-expanded', String(!cu.hidden));
      const go = page.querySelector('.go'); go.textContent = cu.hidden ? 'Piekrītu' : 'Saglabāt izvēli';
      if (!cu.hidden) cu.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      page._check();
    }
  });
  app.addEventListener('click', ev => {
    const l = ev.target.closest('a[data-doc]'); if (!l) return;
    ev.preventDefault();
    let t = document.getElementById('pkToast');
    if (!t) { t = document.createElement('div'); t.id = 'pkToast'; t.setAttribute('role', 'status'); t.style.cssText = 'position:fixed;z-index:60;left:50%;top:16px;transform:translateX(-50%);max-width:90vw;padding:10px 14px;border-radius:14px;background:#111;color:#fff;font:500 15px/1.35 Barlow,sans-serif;box-shadow:0 6px 22px rgba(0,0,0,.3)'; document.body.appendChild(t); }
    t.textContent = 'Paraugā: šeit atvērtos pilnais ' + (l.dataset.doc === 'terms' ? 'lietošanas noteikumu' : 'privātuma politikas') + ' teksts (arī bezsaistē — no ierīces).';
    t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => { t.hidden = true; }, 3500);
  });

  // Parauga izvēlne
  const qs = new URLSearchParams(location.search);
  const setV = v => { app.className = 'flow v-' + v; for (const x of document.querySelectorAll('.picker [data-v]')) x.setAttribute('aria-pressed', String(x.dataset.v === v)); };
  document.querySelector('.picker').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.v) setV(b.dataset.v);
    if (b.dataset.act === 'restart') { document.getElementById('custom').hidden = true; show(1); }
    if (b.dataset.act === 'short') {
      short = !short; b.setAttribute('aria-pressed', String(short));
      for (const el of document.querySelectorAll('.long')) el.hidden = short;
      pages.forEach(p => { p.classList.remove('read'); p._check && p._check(); });
    }
  });
  setV(qs.get('v') || 'a');
  if (qs.get('p')) show(+qs.get('p'));
  if (qs.get('read')) pages.forEach(p => p.classList.add('read'));
  if (qs.get('custom')) { const cb = document.querySelector('[data-act=custom]'); if (cb) cb.click(); }
  if (qs.get('nopicker')) document.body.classList.add('picker-off');
})();
