(function () {
  // Analytics: only on the production host, and never after ?notrack=1 (cleared by ?notrack=0).
  var cfg = window.VIBELIST || {};
  try {
    var q = new URLSearchParams(location.search).get('notrack');
    if (q === '1') localStorage.setItem('notrack', '1');
    if (q === '0') localStorage.removeItem('notrack');
  } catch (err) { /* storage blocked: ignore */ }
  var notrack = null;
  try { notrack = localStorage.getItem('notrack'); } catch (err) { /* ignore */ }
  if (cfg.gtm && location.hostname === cfg.gaHost && !notrack) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + cfg.gtm;
    document.head.appendChild(s);
  }

  // Catalog filter on the home page.
  document.addEventListener('DOMContentLoaded', function () {
    var table = document.querySelector('table.tools');
    if (!table) return;
    var rows = Array.prototype.slice.call(table.tBodies[0].rows);
    var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
    var search = document.querySelector('[data-search]');
    var openOnly = document.querySelector('[data-open-only]');
    var countEl = document.querySelector('[data-count]');
    var nounEl = document.querySelector('[data-noun]');
    var empty = document.querySelector('[data-empty]');
    var meta = JSON.parse(document.getElementById('kind-meta').textContent);
    var kind = 'builders';
    try { var saved = new URLSearchParams(location.search).get('kind'); if (saved) kind = saved; } catch (err) { /* ignore */ }

    function apply() {
      var term = (search.value || '').trim().toLowerCase();
      var shown = 0;
      rows.forEach(function (r) {
        var ok = (kind === 'all' || r.dataset.kind === kind) &&
          (!term || r.dataset.name.indexOf(term) !== -1) &&
          (!openOnly.checked || r.dataset.open === '1');
        r.hidden = !ok;
        if (ok) shown++;
      });
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.kind === kind)); });
      countEl.textContent = shown;
      nounEl.textContent = kind === 'all' ? (shown === 1 ? 'tool' : 'tools') : meta.nouns[kind];
      empty.hidden = shown !== 0;
    }
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        kind = c.dataset.kind;
        try { history.replaceState(null, '', kind === 'builders' ? location.pathname : '?kind=' + kind); } catch (err) { /* ignore */ }
        apply();
      });
    });
    search.addEventListener('input', apply);
    openOnly.addEventListener('change', apply);
    apply();
  });
})();
