// Laura 2026-12-07: every page loads the same way - white, then the page fades in (0.8 s, CSS 'body.shown').
// Never sooner than MIN after the click (no flash), never later than MAX. 2026-12-10: MIN 1.5 s -> 0.25 s, so fast pages feel snappy.
// Pages with 3D (home, Projects menu) set <html data-wait> and call window.__reveal() when their picture is drawn;
// the other pages appear once their text fonts are ready.
(function () {
  var MIN = 250, MAX = 8000, done = false;
  function show() {
    if (done) return; done = true;
    setTimeout(function () { document.body.classList.add('shown'); }, Math.max(0, MIN - performance.now()));
  }
  window.__reveal = show;
  setTimeout(show, MAX);
  if (!document.documentElement.hasAttribute('data-wait')) {
    document.addEventListener('DOMContentLoaded', function () {
      var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      Promise.race([fonts, new Promise(function (r) { setTimeout(r, 1200); })]).then(show, show);   // fonts, but don't wait long for them
    });
  }
  // coming back with the browser's back button: show at once
  addEventListener('pageshow', function (e) { if (e.persisted) document.body.classList.add('shown'); });
})();
