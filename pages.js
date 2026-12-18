// About, Projects and project pages: brings Cargo's page tags to life (columns, pictures, videos, moving text, slideshow, zoom).
(function () {
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // columns: Cargo uses 12 columns; units without "span" share the row equally
  for (const set of $$('column-set')) {
    const units = $$(':scope > column-unit', set);
    const given = units.reduce((a, u) => a + (+u.getAttribute('span') || 0), 0);
    const free = units.filter(u => !u.hasAttribute('span'));
    for (const u of units) u.style.setProperty('--span', u.getAttribute('span') || Math.max(1, Math.round((12 - given) / free.length)));
    if (set.hasAttribute('gutter')) set.style.setProperty('--gutter', set.getAttribute('gutter') + 'rem');
  }

  // pictures, videos (files and Vimeo)
  for (const m of $$('media-item')) {
    let el;
    if (m.dataset.src) { el = document.createElement('img'); el.src = m.dataset.src; el.loading = 'lazy'; el.alt = ''; el.width = m.dataset.w; el.height = m.dataset.h; }
    else if (m.dataset.embed) { el = document.createElement('div'); el.className = 'embed'; el.innerHTML = '<iframe src="' + m.dataset.embed + '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>'; }
    else if (m.getAttribute('src') || m.dataset.video) {   // video file (Cargo 'src', or one of our own copies)
      el = document.createElement('video'); el.src = m.getAttribute('src') || m.dataset.video; el.playsInline = true;
      el.muted = m.getAttribute('muted') !== 'false'; el.loop = m.getAttribute('loop') !== 'false'; el.autoplay = m.getAttribute('autoplay') !== 'false';
      if (m.getAttribute('browser-default') === 'true') el.controls = true;
      el.preload = 'metadata';
    } else continue;
    const href = m.getAttribute('href');
    if (href) { const a = document.createElement('a'); a.href = href; a.appendChild(el); m.prepend(a); } else m.prepend(el);
    const sc = m.getAttribute('scale');
    if (sc && !m.closest('gallery-justify, gallery-slideshow')) {
      if (m.getAttribute('limit-by') === 'height' && /rem$/.test(sc)) { m.style.width = 'auto'; el.style.height = sc; el.style.width = 'auto'; }
      else m.style.width = /%$/.test(sc) ? sc : sc + '%';
    }
    if (m.classList.contains('zoomable') && el.tagName === 'IMG') el.addEventListener('click', () => {
      const box = document.createElement('div'); box.className = 'lightbox';
      const big = document.createElement('img'); big.src = el.src; box.appendChild(big);
      box.addEventListener('click', () => box.remove()); document.body.appendChild(box);
    });
  }

  // Laura 2026-12-07: on EVERY page both moving lines ('Back to were I was' + 'Take me home') have spinning stars that turn toward the words:
  // the left star clockwise, the right star anticlockwise (Cargo's animate 2 / -2 = one turn in 6 s, like her rotating-star pages)
  for (const a of $$('marquee-set a.unifraktur')) {
    if (!/Take me home|Back to were I was/.test(a.textContent)) continue;
    const stars = [...a.querySelectorAll('span')].filter(s => s.textContent.trim() === '☆');
    stars.forEach((s, i) => { s.setAttribute('rotation', '45'); s.setAttribute('animate', i === stars.length - 1 && i > 0 ? '-2' : '2'); });
  }

  // moving text lines: one copy travels across the whole width (speed < 0 = to the right), like the home page title
  for (const mq of $$('marquee-set')) {
    const inner = mq.querySelector('marquee-inner'); if (!inner) continue;
    const track = document.createElement('div'); track.className = 'track';
    while (inner.firstChild) track.appendChild(inner.firstChild);
    inner.replaceWith(track);
    const speed = +mq.getAttribute('speed') || 10;
    if (mq.getAttribute('behavior') === 'bounce') {           // picture floating around inside its column (Samsara)
      const vh = +mq.getAttribute('vertical-height') || 56; mq.style.setProperty('--bh', vh + 'vh');
      const sizeIt = () => {
        const W = mq.clientWidth || 1, H = mq.clientHeight || 1, w = track.offsetWidth, h = track.offsetHeight;
        mq.style.setProperty('--iw', w + 'px'); mq.style.setProperty('--ih', h + 'px');
        mq.style.setProperty('--dx', Math.max(2, (W - w) / (Math.abs(speed) * 4)) + 's');
        mq.style.setProperty('--dy', Math.max(2, (H - h) / (Math.abs(speed) * 3.3)) + 's');
      };
      addEventListener('load', sizeIt); addEventListener('resize', sizeIt); sizeIt();
      continue;
    }
    if (speed < 0) mq.dataset.dir = 'right';
    const sizeIt = () => {
      const W = mq.clientWidth, w = track.offsetWidth;
      mq.style.setProperty('--w', W + 'px');
      mq.style.setProperty('--dur', ((W + w) / (Math.abs(speed) * 5)) + 's');   // ~50 px per second at speed 10
    };
    addEventListener('load', sizeIt); addEventListener('resize', sizeIt); sizeIt();
  }

  // little spinning stars (Cargo "animate" + "rotation")
  for (const s of $$('[animate][rotation]')) { const a = +s.getAttribute('animate') || 1; s.dataset.spin = a < 0 ? -1 : 1; s.style.setProperty('--spin', (12 / Math.abs(a)) + 's'); }

  // Projects thumbnails
  for (const g of $$('gallery-justify')) {
    const rh = g.getAttribute('row-height'), mrh = g.getAttribute('mobile-row-height');
    if (rh) g.style.setProperty('--thumb', rh); if (mrh) g.style.setProperty('--mthumb', mrh);
    if (g.getAttribute('gutter')) g.style.setProperty('--gutter', g.getAttribute('gutter'));
    if (g.getAttribute('mobile-gutter')) g.style.setProperty('--mgutter', g.getAttribute('mobile-gutter'));
  }

  // slideshow: next picture every few seconds, fading
  for (const s of $$('gallery-slideshow')) {
    const items = $$(':scope > media-item', s); if (!items.length) continue;
    if (s.getAttribute('limit-by') === 'height' && s.getAttribute('scale')) s.style.setProperty('--sh', s.getAttribute('scale'));
    s.style.setProperty('--fade', (+s.getAttribute('transition-speed') || 0.5) + 's');
    let i = 0; items[0].classList.add('on');
    setInterval(() => { items[i].classList.remove('on'); i = (i + 1) % items.length; items[i].classList.add('on'); }, (+s.getAttribute('autoplay-delay') || 3) * 1000);
  }
})();

// 'Back to were I was' goes back to the page you came from on this site (its own link is the fallback, e.g. opened from outside)
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a');
  if (!a || !/Back to were I was/.test(a.textContent)) return;
  if (history.length > 1 && document.referrer && new URL(document.referrer).origin === location.origin) { e.preventDefault(); history.back(); }
});
// Laura 2026-12-07 'center all project titles': on the project pages the title sits over the middle of the text below it
// (on some pages Cargo's text column starts one grid column in, so its middle is right of the page middle)
(function () {
  if (!document.body.classList.contains('project')) return;
  const row = document.querySelector('[data-title-row]'), label = document.querySelector('.label-line');
  if (!row || !label) return;
  const title = [...row.children].find(u => u.textContent.trim());
  const text = label.closest('column-unit') || label.parentElement;
  if (!title || !text) return;
  const fit = () => {
    title.style.transform = '';
    const t = title.getBoundingClientRect(), c = text.getBoundingClientRect();
    const dx = (c.left + c.right) / 2 - (t.left + t.right) / 2;
    if (Math.abs(dx) > 0.5) title.style.transform = 'translateX(' + dx.toFixed(1) + 'px)';
  };
  fit(); addEventListener('resize', fit); addEventListener('load', fit); addEventListener('textfit', fit);
})();
// Laura 2026-12-07: photos that sit inside the (justified) project text stay centred, e.g. Flare's process photos:
// each run of pictures inside a text block gets its own centred line
(function () {
  if (!document.body.classList.contains('project')) return;
  for (const m of document.querySelectorAll('.body-text media-item')) {
    if (m.closest('.media-row, gallery-slideshow, gallery-justify')) continue;
    const row = document.createElement('span'); row.className = 'media-row';
    m.before(row);
    let n = m;
    while (n && (n.nodeName === 'MEDIA-ITEM' || (n.nodeType === 3 && !n.textContent.trim()))) { const next = n.nextSibling; row.appendChild(n); n = next; }
  }
})();
// Laura 2026-12-07: Contemplation's text is exactly as wide as the photo in the slideshow below it.
// The slideshow keeps a fixed height, so on wide/short windows the photo gets narrower than the column - follow it.
(function () {
  const lab = document.querySelector('[data-width-of-slides]'); if (!lab) return;
  const unit = lab.closest('column-unit'), show = document.querySelector('gallery-slideshow'); if (!unit || !show) return;
  const fit = () => {
    unit.style.maxWidth = ''; unit.style.marginLeft = unit.style.marginRight = '';
    const bw = show.clientWidth, bh = show.clientHeight; let w = 0;
    for (const m of show.querySelectorAll(':scope > media-item')) { const r = +m.dataset.w / +m.dataset.h; if (r) w = Math.max(w, Math.min(bw, bh * r)); }
    if (w && w < unit.clientWidth - 1) { unit.style.maxWidth = w + 'px'; unit.style.marginLeft = unit.style.marginRight = 'auto'; unit.style.width = '100%'; }
    dispatchEvent(new Event('textfit'));
  };
  fit(); addEventListener('resize', fit); addEventListener('load', fit);
})();

/* the cycling left side (Samsara): picture for 5 s, then the video fades in and plays once, then back to the picture */
(function () {
  const box = document.querySelector('[data-cycle]'); if (!box) return;
  const v = box.querySelector('video'); if (!v || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let timer = 0;
  const toPicture = () => { box.classList.remove('on-video'); clearTimeout(timer); timer = setTimeout(toVideo, 5000); };
  const toVideo = () => {
    try { v.currentTime = 0; } catch (e) {}
    const p = v.play();
    if (p && p.catch) p.catch(toPicture);            // the browser refused to play it: stay on the picture
    box.classList.add('on-video');
  };
  v.addEventListener('ended', toPicture);
  /* Laura 2026-12-18: the VIDEO comes first (page starts with class on-video), then the picture 5 s, then the video again... */
  const first = v.play();
  if (first && first.catch) first.catch(toPicture);   // autoplay refused: show the picture, keep cycling
  else if (v.paused) toPicture();
})();

/* backdrop videos that the browser refused to start by themselves (phones in Low Power Mode...) start at the first touch / click */
(function () {
  const vids = [...document.querySelectorAll('video.bd-media[autoplay]')]; if (!vids.length) return;
  const go = () => vids.forEach(v => { if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } });
  vids.forEach(v => { const p = v.play(); if (p && p.catch) p.catch(() => {}); });
  ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown', 'scroll'].forEach(e => addEventListener(e, go, { once: true, passive: true }));
})();
