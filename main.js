/* Casa De Clipss: header state, today's hours, booking click tracking */
(function () {
  "use strict";
  var top = document.getElementById("top");
  var onScroll = function () { top.classList.toggle("scrolled", window.scrollY > 40); };
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
  var today = String(new Date().getDay());
  document.querySelectorAll('.hours tr[data-day="' + today + '"]').forEach(function (tr) { tr.classList.add("today"); });
  document.querySelectorAll("[data-book]").forEach(function (a) {
    a.addEventListener("click", function () { (window.dataLayer = window.dataLayer || []).push({ event: "book_call_click" }); });
  });
})();

/* Reviews carousel: one row, arrows, swipe, slow auto-advance (pauses on hover/touch/focus; off for reduced motion) */
(function () {
  "use strict";
  var c = document.querySelector("[data-carousel]");
  if (!c) return;
  var track = c.querySelector(".car-track");
  var step = function () { var card = track.querySelector(".quote"); return card ? card.getBoundingClientRect().width + 20 : 300; };
  // Own tween (native smooth scrolling stalls in some embedded browsers); snapping is paused while it runs.
  var anim = 0;
  var to = function (x) {
    var from = track.scrollLeft, d = x - from, t0 = performance.now(), id = ++anim;
    track.classList.add("moving");
    var done = function () { if (id !== anim) return; track.scrollLeft = x; track.classList.remove("moving"); };
    var tick = function (now) {
      if (id !== anim) return;
      var p = Math.min(1, (now - t0) / 550), e = 1 - Math.pow(1 - p, 3);
      track.scrollLeft = from + d * e;
      if (p < 1) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
    setTimeout(done, 700); // guarantees the final position even if animation frames are throttled
  };
  var go = function (dir) {
    var max = track.scrollWidth - track.clientWidth;
    var x = Math.round(track.scrollLeft / step()) * step() + dir * step();
    if (dir > 0 && track.scrollLeft >= max - 4) x = 0;
    else if (dir < 0 && track.scrollLeft <= 4) x = max;
    to(Math.max(0, Math.min(max, x)));
  };
  c.querySelector("[data-car-prev]").addEventListener("click", function () { go(-1); });
  c.querySelector("[data-car-next]").addEventListener("click", function () { go(1); });
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var paused = false;
  ["mouseenter", "touchstart", "focusin"].forEach(function (e) { c.addEventListener(e, function () { paused = true; }, { passive: true }); });
  ["mouseleave", "focusout"].forEach(function (e) { c.addEventListener(e, function () { paused = false; }); });
  setInterval(function () { if (!paused && !document.hidden) go(1); }, 6000);
})();
