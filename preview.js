// PREVIEW / TESTS — ģenerēts ar tools/build-preview.mjs
window.CZ_PREVIEW = true;
window.CZ_B1_URL = 'https://imhewfxwxkxfdxxenugz.supabase.co/functions/v1/b1-read';
(function () {
  var add = function () {
    if (document.getElementById('czPreviewBadge')) return;
    var b = document.createElement('div');
    b.id = 'czPreviewBadge';
    b.textContent = 'PREVIEW / TESTS · audit2312bd8';
    b.setAttribute('role', 'note');
    b.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:2147483647;pointer-events:none;' +
      'background:#c62828;color:#fff;font:700 12px/1 system-ui,sans-serif;letter-spacing:.06em;padding:5px 10px;' +
      'border-radius:0 0 8px 8px;box-shadow:0 2px 6px rgba(0,0,0,.35);padding-top:calc(5px + env(safe-area-inset-top))';
    document.body.appendChild(b);
  };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();

window.CZ_PREVIEW_TESTDB = true;
