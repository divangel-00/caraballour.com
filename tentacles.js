// About picture: the porcelain strings move slowly like tentacles (Laura 2026-12-06, example = her Blender render 0010-0180.mp4).
// The picture stays a photo: each string's centre line is traced by hand (image pixels of the 1080x1350 jpg); a WebGL shader bends
// the picture around each line (a wave that travels from the knot at her chest out to the ends, ends move most, knot stays still).
// Pixels close to a string move WITH it (so the string keeps its shape), further out the bend fades to nothing.
// ?tentacles=debug shows the traced lines. Reduced-motion visitors / no WebGL = the still picture.
(function () {
  const img = document.querySelector('img.bd-media[data-tentacles]');
  if (!img || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const DEBUG = /tentacles=debug/.test(location.search);
  // [x, y, half-width] along each string, starting at the knot (580,540)
  const STRINGS = [   // measured from brightness profiles across each string (2026-12-06)
    { amp: 16, pts: [[585, 535, 12], [570, 530, 12], [545, 522, 12], [515, 512, 12], [495, 497, 12], [486, 480, 12], [478, 462, 12], [470, 447, 13], [461, 430, 14], [450, 412, 15], [424, 390, 16], [395, 362, 16], [294, 280, 18], [198, 202, 22], [96, 117, 25], [0, 37, 27], [-150, -90, 27]] },   // upper left (thick); neck part re-measured row by row
    { amp: 14, pts: [[585, 545, 10], [560, 564, 12], [523, 563, 11], [473, 546, 11], [410, 512, 12], [337, 475, 14], [288, 447, 13], [193, 389, 14], [98, 334, 15], [1, 286, 15], [-150, 230, 15]] },   // lower left
    { amp: 13, pts: [[595, 522, 10], [600, 480, 12], [612, 400, 13], [627, 325, 14], [640, 250, 15], [652, 175, 16], [661, 100, 16], [666, 25, 17], [674, -150, 17]] },   // top middle
    { amp: 15, pts: [[588, 532, 12], [625, 519, 14], [700, 512, 13], [800, 510, 17], [900, 494, 21], [998, 467, 21], [1100, 440, 22], [1250, 400, 22]] },   // right
    { amp: 20, pts: [[577, 540, 10], [575, 560, 10], [573, 581, 11], [573, 625, 15], [600, 652, 18], [635, 670, 18], [672, 695, 21], [692, 748, 29], [718, 802, 32], [757, 862, 35], [796, 913, 39], [823, 954, 42], [867, 1012, 44], [901, 1054, 45], [936, 1100, 46], [971, 1150, 46], [1006, 1200, 46], [1036, 1250, 46], [1063, 1300, 46], [1086, 1340, 46], [1130, 1450, 46]] },   // big one down to the right
  ];
  const SEGS = 2;   // keep the uniform count low (phones allow ~256 vectors)   // smooth (Catmull-Rom) pieces between two traced points
  // sample each string into a fine polyline: x, y, half-width, distance from the knot
  const segs = [];
  STRINGS.forEach((st, si) => {
    const P = st.pts, line = [];
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < (i === P.length - 2 ? SEGS + 1 : SEGS); k++) {
      const t = k / SEGS, p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      const cr = j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t * t * t);
      line.push([cr(0), cr(1), p1[2] + (p2[2] - p1[2]) * t]);
    }
    let s = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push([a[0], a[1], b[0], b[1], s, s + l, a[2], b[2], si, st.amp]); s += l;
    }
  });
  const N = segs.length;

  const canvas = document.createElement('canvas');
  canvas.className = 'bd-media tentacles';
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false });
  if (!gl) return;
  const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';
  const FS = `precision highp float;
    varying vec2 v; uniform sampler2D tex; uniform vec2 imgSize, scale, offset; uniform float time, debug;
    const float EDGE = 1.5;   // mask a little wider than the traced half-width so no string edge is left behind
    uniform vec4 segA[${N}]; uniform vec4 segB[${N}];   // segA = x0 y0 x1 y1 ; segB = arc s0, halfwidth0, halfwidth1, string index + amplitude/100
    void main() {
      vec2 p = (vec2(v.x, 1.0 - v.y) * scale + offset);  // image pixel under this screen pixel
      // nearest point on each of the 5 strings
      float bestD[5]; vec4 best[5]; vec2 bestQ[5];   // best = arc distance, half-width, normal x, normal y ; bestQ = nearest point
      float amp[5];
      for (int i = 0; i < 5; i++) { bestD[i] = 1e9; best[i] = vec4(0.0); bestQ[i] = vec2(0.0); amp[i] = 0.0; }
      for (int i = 0; i < ${N}; i++) {
        vec2 a = segA[i].xy, b = segA[i].zw, ab = b - a; float L = max(length(ab), 1e-3);
        float h = clamp(dot(p - a, ab) / (L * L), 0.0, 1.0); vec2 q = a + ab * h; float d = length(p - q);
        float sc = segB[i].w; int si = int(floor(sc)); float ampI = fract(sc) * 100.0;
        for (int k = 0; k < 5; k++) if (k == si && d < bestD[k]) {
          bestD[k] = d; vec2 t = ab / L; best[k] = vec4(segB[i].x + L * h, mix(segB[i].y, segB[i].z, h), -t.y, t.x); bestQ[k] = q; amp[k] = ampI;
        }
      }
      // 1. the picture WITHOUT the strings: inside a string's traced band, fill across from its two edges (only seen where a string moves away)
      vec3 c = texture2D(tex, clamp(p / imgSize, 0.0, 1.0)).rgb;
      for (int k = 0; k < 5; k++) {
        float hw = best[k].y + EDGE, sd = dot(p - bestQ[k], best[k].zw); vec2 n = best[k].zw;
        if (bestD[k] < hw + 2.0) {   // (real distance: past a string's ends the signed distance would run on forever)
          vec2 tg = vec2(n.y, -n.x), p1 = p + n * (hw + 2.0 - sd), p2 = p - n * (hw + 2.0 + sd);
          vec3 e1 = vec3(0.0), e2 = vec3(0.0);   // a little blurred along the string, so the fill has no streaks
          for (int u = -3; u <= 3; u++) { vec2 o = tg * float(u) * 3.0;
            e1 += texture2D(tex, clamp((p1 + o) / imgSize, 0.0, 1.0)).rgb; e2 += texture2D(tex, clamp((p2 + o) / imgSize, 0.0, 1.0)).rgb; }
          e1 /= 7.0; e2 /= 7.0;
          vec3 fill = mix(e2, e1, clamp((sd + hw) / (2.0 * hw), 0.0, 1.0));
          c = mix(fill, c, smoothstep(hw, hw + 2.0, abs(sd)));
        }
      }
      // 2. the strings themselves, moved sideways (a wave travelling from the knot to the ends); nothing else moves
      float line = 0.0;
      for (int k = 0; k < 5; k++) {
        float s = best[k].x, hw = best[k].y + EDGE, A = amp[k], ph = float(k) * 1.7;
        float grow = smoothstep(0.0, 260.0, s) * (0.55 + 0.45 * clamp(s / 900.0, 0.0, 1.0));      // knot still, ends move most
        float w = 0.62 * sin(s / 380.0 * 6.2832 - time * 1.15 + ph)                                // wave travelling out from the knot
                + 0.38 * sin(s / 900.0 * 6.2832 + time * 0.53 + ph * 2.3);                         // slow sway of the whole string
        float off = debug > 0.5 ? 0.0 : A * grow * w;   // debug: strings still, outlines drawn
        vec2 n = best[k].zw; float sd = dot(p - bestQ[k], n);
        float inside = (1.0 - smoothstep(hw - 1.0, hw + 0.5, abs(sd - off))) * step(bestD[k], hw + abs(off) + 2.0);
        if (inside > 0.0) c = mix(c, texture2D(tex, clamp((p - n * off) / imgSize, 0.0, 1.0)).rgb, inside);
        line = max(line, 1.0 - smoothstep(0.5, 1.5, abs(bestD[k] - hw)));
      }
      if (debug > 0.5) c = mix(c, vec3(1.0, 0.0, 0.3), line);
      gl_FragColor = vec4(c, 1.0);
    }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog;
  try { prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); }
  catch (e) { console.warn('tentacles:', e); return; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  gl.uniform4fv(U('segA'), new Float32Array(segs.flatMap(s => [s[0], s[1], s[2], s[3]])));
  gl.uniform4fv(U('segB'), new Float32Array(segs.flatMap(s => [s[4], s[6], s[7], s[8] + s[9] / 100 + 0.001])));
  gl.uniform1f(U('debug'), DEBUG ? 1 : 0);
  const uTime = U('time'), uScale = U('scale'), uOff = U('offset'), uImg = U('imgSize');

  function start() {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // the strings are traced in the 1080x1350 picture's pixels; a bigger picture of the same framing (e.g. 2160x2700) uses the same units
    const iw = 1080, ih = Math.round(1080 * img.naturalHeight / img.naturalWidth); gl.uniform2f(uImg, iw, ih);
    // same framing as the <img>: object-fit cover + object-position
    const pos = (getComputedStyle(img).objectPosition || '50% 50%').split(' ').map(v => parseFloat(v) / 100);
    img.parentNode.insertBefore(canvas, img.nextSibling); img.style.visibility = 'hidden';
    let W = 0, H = 0;
    function resize() {
      const r = img.parentNode.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, img.naturalWidth > 1080 ? 2 : 1.5);   // full Retina sharpness for the high-res picture
      W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); }
      const k = Math.max(r.width / iw, r.height / ih);            // screen px per image px
      const sw = r.width / k, sh2 = r.height / k;                  // visible part of the image, in image px
      gl.uniform2f(uScale, sw, sh2); gl.uniform2f(uOff, (iw - sw) * pos[0], (ih - sh2) * pos[1]);
    }
    const t0 = performance.now();
    function frame(now) { resize(); gl.uniform1f(uTime, (now - t0) / 1000); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); requestAnimationFrame(frame); }
    requestAnimationFrame(frame);
  }
  if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start, { once: true });
})();
