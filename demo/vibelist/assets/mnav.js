/* Metability bottom menu: opens and closes the More card. */
(function () {
  var nav = document.querySelector(".mnav");
  if (!nav) return;
  document.body.classList.add("has-mnav");
  var btn = nav.querySelector(".mnav-more"), card = nav.querySelector(".mnav-card");
  function set(open) {
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    card.hidden = !open;
  }
  btn.addEventListener("click", function () { set(card.hidden); });
  document.addEventListener("click", function (e) { if (!card.hidden && !nav.contains(e.target)) set(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !card.hidden) { set(false); btn.focus(); } });
})();
