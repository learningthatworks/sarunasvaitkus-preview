/* Header controls shared by every page: theme switch (clock / sun / moon), blinds button, rain link.
   The theme itself is set before first paint by the small inline script in each page's <head>. */
(function () {
  var d = document.documentElement;
  var LT = /^lt/.test(d.lang || '');
  var NAMES = LT ? { morning: 'lietingas rytas', day: 'saulėta diena', night: 'naktis' } : { morning: 'rainy morning', day: 'sunny day', night: 'night' };

  // ---------- theme: sun (rainy morning) <-> moon (night). Dark by default. ----------
  // The automatic theme by the visitor's clock is off for now (owner, 25 Nov 2026); THEME_AUTO = true brings back the third step.
  var THEME_AUTO = false;
  function apply(mode) {
    var scene = mode === 'dark' ? 'night' : mode === 'light' ? 'morning' : window.svByClock();
    var changed = scene !== d.getAttribute('data-scene');
    d.setAttribute('data-theme-mode', mode); d.setAttribute('data-scene', scene); d.setAttribute('data-theme', scene === 'night' ? 'dark' : 'light');
    document.querySelectorAll('.theme-toggle').forEach(function (btn) {
      var next = LT ? (mode === 'auto' ? 'ryto vaizdą' : mode === 'light' ? 'nakties vaizdą' : THEME_AUTO ? 'automatinį pagal paros laiką' : 'ryto vaizdą')
        : (mode === 'auto' ? 'morning view' : mode === 'light' ? 'night view' : THEME_AUTO ? 'automatic, by time of day' : 'morning view');
      btn.setAttribute('aria-label', LT ? 'Vaizdas: ' + (mode === 'auto' ? 'automatinis, dabar ' + NAMES[scene] : NAMES[scene]) + '. Perjungti į ' + next
        : 'View: ' + (mode === 'auto' ? 'automatic, now ' + NAMES[scene] : NAMES[scene]) + '. Switch to ' + next);
      btn.title = btn.getAttribute('aria-label');
    });
    if (changed) window.dispatchEvent(new CustomEvent('sv-themechange', { detail: scene }));
  }
  function cycle() {
    var cur = d.getAttribute('data-theme-mode');
    var mode = THEME_AUTO ? (cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto') : (cur === 'light' ? 'dark' : 'light');
    try { if (mode === 'auto') localStorage.removeItem('sv-theme'); else localStorage.setItem('sv-theme', mode); } catch (e) {}
    apply(mode);
  }
  // another tab or the popup frame changed the theme
  window.addEventListener('storage', function (e) { if (e.key === 'sv-theme') apply(e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : THEME_AUTO ? 'auto' : 'dark'); });

  function ready() {
    document.querySelectorAll('.theme-toggle').forEach(function (b) { b.addEventListener('click', cycle); });
    if (THEME_AUTO) setInterval(function () { if (d.getAttribute('data-theme-mode') === 'auto') apply('auto'); }, 60000);
    apply(d.getAttribute('data-theme-mode') || 'dark');

    var wb = window.windowBg;
    // ---------- blinds button ----------
    var bt = document.querySelector('.blinds-toggle');
    if (bt && wb && wb.params.blinds) {
      var label = function () { var shut = wb.blinds() > 0.5; bt.textContent = LT ? (shut ? 'Atitraukti žaliuzes' : 'Užtraukti žaliuzes') : (shut ? 'Open blinds' : 'Close blinds'); bt.setAttribute('aria-pressed', String(shut)); };
      bt.addEventListener('click', function () {
        d.classList.add('blinds-anim'); setTimeout(function () { d.classList.remove('blinds-anim'); }, 1000);
        wb.setBlinds(wb.blinds() > 0.5 ? 0 : 1); label();
      });
      window.addEventListener('sv-blinds', label); label();
    } else if (bt) bt.hidden = true;
    // ---------- rain link: "Stop rain" while it rains, "Rain" when stopped or wiped ----------
    document.querySelectorAll('.rain-toggle').forEach(function (rl) {
      if (!wb) { rl.hidden = true; return; }
      var label = function () {
        var on = wb.rain(), t = LT ? (on ? 'Sustabdyti lietų' : 'Įjungti lietų') : (on ? 'Stop rain' : 'Start rain');
        if (rl.classList.contains('rain-icon')) { rl.setAttribute('aria-label', t); rl.title = t; rl.classList.toggle('is-off', !on); }  // header: drop icon
        else rl.textContent = LT ? (on ? 'Sustabdyti lietų' : 'Lietus') : (on ? 'Stop rain' : 'Rain');                                 // footer: text link
        rl.setAttribute('aria-pressed', String(!on));
      };
      rl.addEventListener('click', function (e) { e.preventDefault(); wb.setRain(!wb.rain()); label(); });
      window.addEventListener('sv-windowwiped', label); label();
    });
  }
  // ---------- rain and blinds switches inside the page (phone and tablet menu; the hidden homepage welcome slide) ----------
  // They work on every screen size, also where the header has no blinds button, and stay in step with the header.
  function pageButtons() {
    var wb = window.windowBg;
    document.querySelectorAll('[data-sv-rain]').forEach(function (b) {
      if (!wb) { b.hidden = true; return; }
      var label = function () {
        var on = wb.rain();
        if (b.classList.contains('in-text')) b.classList.toggle('is-done', !on);   // words in a sentence: struck through once done
        else b.textContent = LT ? (on ? 'Sustabdyti lietų' : 'Įjungti lietų') : (on ? 'Stop the rain' : 'Start the rain');
        b.setAttribute('aria-pressed', String(!on));
      };
      b.addEventListener('click', function () {
        wb.setRain(!wb.rain()); label();   // setRain tells the header drop icon too
      });
      window.addEventListener('sv-windowwiped', label); label();
    });
    document.querySelectorAll('[data-sv-blinds]').forEach(function (b) {
      if (!wb || !wb.params.blinds) { b.hidden = true; return; }
      var label = function () {
        var shut = wb.blinds() > 0.5;
        if (b.classList.contains('in-text')) b.classList.toggle('is-done', shut);
        else b.textContent = LT ? (shut ? 'Atitraukti žaliuzes' : 'Užtraukti žaliuzes') : (shut ? 'Open the blinds' : 'Close the blinds');
        b.setAttribute('aria-pressed', String(shut));
      };
      b.addEventListener('click', function () {
        d.classList.add('blinds-anim'); setTimeout(function () { d.classList.remove('blinds-anim'); }, 1000);
        wb.setBlinds(wb.blinds() > 0.5 ? 0 : 1); label();
      });
      window.addEventListener('sv-blinds', label); label();
    });
  }
  // ---------- count-up numbers ("Where I have worked" table: homepage and CV) ----------
  // Elements with data-count roll up from 0 to their value when their group scrolls into view, each a little
  // later and longer than the one before (recipe: MotionSites web-builder skill, MIT). The final value is already
  // in the HTML, so without scripts, or with reduced motion, visitors simply see the real numbers.
  function countUps() {
    var groups = document.querySelectorAll('[data-count-group]');
    if (!groups.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    function run(el, duration, delay) {
      var to = parseFloat(el.getAttribute('data-count'));
      if (isNaN(to)) return;
      el.textContent = '0';
      setTimeout(function () {
        var t0 = performance.now();
        requestAnimationFrame(function f(now) {
          var t = Math.min(1, (now - t0) / duration);
          el.textContent = String(Math.round(to * (1 - Math.pow(1 - t, 3))));   // ease-out cubic
          if (t < 1) requestAnimationFrame(f);
        });
      }, delay);
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        e.target.querySelectorAll('[data-count]').forEach(function (el, i) { run(el, 1200 + i * 60, 150 + i * 50); });
      });
    }, { threshold: 0.25 });
    groups.forEach(function (g) { io.observe(g); });
  }
  function start() { ready(); pageButtons(); countUps(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* Demo window (owner, 18 Dec 2026: every demo opens in a full-window modal with a close button,
   as on the original site). Any same-origin link with data-demo opens its page in a <dialog> that
   fills the window with a small margin and follows it as it resizes. The bar has the demo's name, a
   maximise toggle (edge to edge), "open in a new tab" and Close; Escape and the backdrop also close.
   Inside the homepage popup, a project page asks the top window to open the demo, so it always
   gets the whole screen. A cross-origin demo (another site, such as metability.ai) cannot load in
   that frame, so the click is left alone and the link opens in a new tab. Without JavaScript the
   link opens the demo page itself. */
(function () {
  'use strict';
  var LT = /^lt/.test(document.documentElement.lang || '');
  var T = LT
    ? { close: 'Uždaryti demonstraciją', max: 'Per visą langą', restore: 'Grąžinti dydį', tab: 'Atidaryti naujame skirtuke', name: 'Demonstracija' }
    : { close: 'Close the demo', max: 'Fill the window', restore: 'Restore size', tab: 'Open in a new tab', name: 'Demo' };
  // Icons come from the one sprite (scripts/icons.py). Its address is read from an icon already on
  // the page, so the version number and the preview's base path stay right.
  function svIcon(name, size) {
    var u = document.querySelector('use[href*="icons.svg"]');
    var base = u ? u.getAttribute('href').split('#')[0] : '/sarunasvaitkus-preview/assets/icons/icons.svg';
    return '<svg class="i ' + (size || 'i-20') + '" aria-hidden="true" focusable="false"><use href="' + base + '#' + name + '"/></svg>';
  }
  var ICON = {
    max: svIcon('fill-window'),
    restore: svIcon('restore'),
    tab: svIcon('new-tab'),
    close: svIcon('close')
  };
  var dlg, frame, title, maxBtn, tab, opener;

  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'sv-demo';
    dlg.setAttribute('aria-label', T.name);
    dlg.innerHTML =
      '<div class="sv-demo-bar"><span class="sv-demo-title"></span>' +
      '<button type="button" class="sv-demo-max"></button>' +
      '<a class="sv-demo-tab" target="_blank" rel="noopener" aria-label="' + T.tab + '" title="' + T.tab + '">' + ICON.tab + '</a>' +
      '<button type="button" class="sv-demo-x" autofocus aria-label="' + T.close + '" title="' + T.close + '">' + ICON.close + '</button></div>' +
      '<iframe class="sv-demo-frame" allow="fullscreen; autoplay; encrypted-media" allowfullscreen></iframe>';
    document.body.appendChild(dlg);
    frame = dlg.querySelector('.sv-demo-frame');
    title = dlg.querySelector('.sv-demo-title');
    maxBtn = dlg.querySelector('.sv-demo-max');
    tab = dlg.querySelector('.sv-demo-tab');
    setMax(false);
    maxBtn.addEventListener('click', function () { setMax(!dlg.classList.contains('is-max')); });
    dlg.querySelector('.sv-demo-x').addEventListener('click', close);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    dlg.addEventListener('close', function () {
      frame.src = 'about:blank'; // stops sound, video and animation
      document.documentElement.classList.remove('demo-open');
      if (opener && opener.focus) { try { opener.focus(); } catch (e) {} }
      opener = null;
    });
  }
  function setMax(on) {
    dlg.classList.toggle('is-max', on);
    maxBtn.innerHTML = on ? ICON.restore : ICON.max;
    maxBtn.setAttribute('aria-label', on ? T.restore : T.max);
    maxBtn.title = on ? T.restore : T.max;
    maxBtn.setAttribute('aria-pressed', String(on));
  }
  function crossOrigin(href) {
    try { return new URL(href, location.href).origin !== location.origin; } catch (err) { return false; }
  }
  function open(src, name, from) {
    if (crossOrigin(src)) {
      window.open(src, '_blank', 'noopener');
      return;
    }
    if (!dlg) build();
    var x = document.querySelector('.sva-panel.open .sva-close'); // the AI assistant: one cover at a time
    if (x) x.click();
    opener = from || document.activeElement;
    title.textContent = name || T.name;
    frame.title = name || T.name;
    tab.href = src;
    frame.src = src;
    document.documentElement.classList.add('demo-open');
    if (!dlg.open) dlg.showModal();
  }
  function close() { if (dlg && dlg.open) dlg.close(); }
  window.svDemo = { open: open, close: close };

  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[data-demo]') : null;
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (crossOrigin(a.href)) {
      a.target = '_blank';
      a.rel = 'noopener';
      return;
    }
    e.preventDefault();
    var api = window.svDemo;
    try { if (window.top !== window.self && window.top.svDemo) api = window.top.svDemo; } catch (err) {}
    api.open(a.href, a.getAttribute('data-demo') || a.textContent.trim(), a);
  });
})();
