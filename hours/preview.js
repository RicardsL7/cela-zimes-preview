// PREVIEW / TESTS — ģenerēts ar tools/build-preview.mjs
window.CZ_PREVIEW = true;
// Darba laiku tests: ?cz_now=GGGG-MM-DDTHH:MM (Rīgas laiks) — saglabājas šai cilnei (sessionStorage); ?cz_now=off — izslēdz
(function () {
  var q = location.search, m = /[?&]cz_now=(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(q), v = null;
  try {
    if (/[?&]cz_now=off/.test(q)) sessionStorage.removeItem('cz.now');
    else if (m) sessionStorage.setItem('cz.now', m.slice(1).join(','));
    v = sessionStorage.getItem('cz.now');
  } catch (e) { v = m ? m.slice(1).join(',') : null; }
  if (!v) return;
  var p = v.split(',').map(Number), guess = Date.UTC(p[0], p[1] - 1, p[2], p[3], p[4]);
  var f = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Riga', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  var w = {}; f.formatToParts(new Date(guess)).forEach(function (x) { w[x.type] = +x.value; });
  var start = guess - (Date.UTC(w.year, w.month - 1, w.day, w.hour % 24, w.minute) - guess), t0 = Date.now();
  window.czPreviewNow = function () { return start + (Date.now() - t0); };
  window.CZ_PREVIEW_NOW = p[2] + '.' + p[1] + ' ' + String(p[3]).padStart(2, '0') + ':' + String(p[4]).padStart(2, '0');
})();
(function () {
  var add = function () {
    if (document.getElementById('czPreviewBadge')) return;
    var b = document.createElement('div');
    b.id = 'czPreviewBadge';
    b.textContent = 'PREVIEW / TESTS · h12f7b87' + (window.CZ_PREVIEW_NOW ? ' · laiks ' + window.CZ_PREVIEW_NOW : '');
    b.setAttribute('role', 'note');
    b.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:2147483647;pointer-events:none;' +
      'background:#c62828;color:#fff;font:700 12px/1 system-ui,sans-serif;letter-spacing:.06em;padding:5px 10px;' +
      'border-radius:0 0 8px 8px;box-shadow:0 2px 6px rgba(0,0,0,.35);padding-top:calc(5px + env(safe-area-inset-top))';
    document.body.appendChild(b);
  };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();

window.CZ_PREVIEW_TESTDB = true;
