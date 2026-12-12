/* phone and tablet menu: the burger in the site header opens the side panel (markup in scripts/glass_common.py) */
(function () {
  var btn = document.querySelector('.nav-burger'), nav = document.getElementById('side-nav');
  if (!btn || !nav) return;
  nav.hidden = false;
  function set(open) {
    nav.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    var lt = /^lt/.test(document.documentElement.lang || '');
    btn.setAttribute('aria-label', lt ? (open ? 'Uždaryti meniu' : 'Atidaryti meniu') : (open ? 'Close menu' : 'Open menu'));
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); set(!nav.classList.contains('is-open')); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  document.addEventListener('click', function (e) { if (nav.classList.contains('is-open') && !nav.contains(e.target)) set(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { set(false); btn.focus(); }
  });
  window.addEventListener('resize', function () { if (window.innerWidth >= 992) set(false); });
})();

/* desktop "More" dropdown in the site header (markup in scripts/glass_common.py, topbar()):
   click or Enter opens it; Escape, a click outside or moving focus out closes it */
(function () {
  var box = document.querySelector('.top .nav-more');
  if (!box) return;
  var btn = box.querySelector('.nav-more-btn'), menu = box.querySelector('.nav-more-menu');
  function set(open, focusBtn) {
    menu.hidden = !open;
    box.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open && focusBtn) btn.focus();
  }
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    var open = menu.hidden;
    set(open);
    if (open && e.detail === 0) { var first = menu.querySelector('a'); if (first) first.focus(); } // opened by keyboard
  });
  document.addEventListener('click', function (e) { if (!menu.hidden && !box.contains(e.target)) set(false); });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); set(false, true); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !menu.hidden) {
      var items = [].slice.call(menu.querySelectorAll('a')), i = items.indexOf(document.activeElement);
      e.preventDefault();
      items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
    }
  });
  box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget)) set(false); });
})();
