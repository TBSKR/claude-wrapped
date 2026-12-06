// The shared system of the story: the field (one WebGL canvas behind every slide), the pen (hand-drawn SVG marks),
// the motion clock (one clock per beat, driven by requestAnimationFrame) and the type fitting.
// A slide can add to its definition:
//   field: { pal, blobs: [[x, y, rx, ry, strength], ...], clear, gain, ripple, rings }
//     blobs are in design px of a 390x693 stage; on a taller stage the field moves them down in proportion.
//     clear: [x0, y0, x1, y1, level] is a fixed oval, or { sel, pad: [x, y], level } is a soft box around the
//     elements that match sel, measured from the real layout (sel can be a list with one entry per beat).
//     'a | b' in a sel makes two boxes at once: the setup line above the object and the meaning line below it.
//     A blob with a selector as a sixth entry, [x, y, rx, ry, s, '.title'], sits y px from the middle of that element.
//   layout(el, sys): fit the type (runs after the fonts load and on resize)
//   pen(el, sys): a list of marks, measured from the real layout. A mark or a note with out: N fades when beat N starts.
//     The ink draws behind the type, so a stroke never covers a letter. A mark with host: '.sel' (or an element)
//     draws inside that element, above its own background and behind its text (a paper page, a pill, a box).
//     alpha: 0..1 makes the ink lighter, for a highlight behind a word. nib: 'marker' gives a flat felt tip (G.swipe).
//     A circle encloses its word with clear room: G.loop(sys.textBox(...), padX, padY) goes around the ink of the letters.
//     sys.textBox(el, root, 'word') measures one word inside a quote; sys.fitBox fits wrapped text into a box.
//   frame(el, sys): a custom render for each frame
// Elements animate with data-m="slam|rise|fade|type|count|words", data-b (beat), data-at (ms in the beat), data-dur, data-out (beat).
// A look (src/themes/<name>.js) can replace the palettes (pal) and tune the field (field: see FX below).
(() => {
  const { api } = Wrapped;
  const { SHOT, VERIFY, reduce } = api;
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const eo3 = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const rng = (seed) => { let s = (seed * 9301 + 49297) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const DW = 390, DH = 390 * 16 / 9; // the 9:16 design height; a taller phone stage stretches the field positions
  const LOOK = Wrapped.useLook();
  // the field settings of a look; each one left out keeps the Voice value
  //   th, el: the contour levels and the glow of each line (same length); tw: the softness of a step; ew: the line width
  //   band: steps (1) or a smooth ramp (0); white: how far a lit line goes to white; core: the light in the middle
  //   fill: the strength of the color between the lines; grain; warp: the noise that bends the shapes; speed: the drift
  const FX = LOOK.field || {};
  const fl = (v) => (Number.isInteger(v) ? v + '.' : String(v)); // a GLSL float

  // ---------- palettes: a near-black ground and the hues of each story (never the pen red) ----------
  const PAL = {
    key: { base: '#0b0a12', c: ['#4528c4', '#8aa2ff', '#6f9b1f', '#e9f6dc', '#f6c453'] },    // violet, periwinkle, olive, saffron
    night: { base: '#07081a', c: ['#2c1f9e', '#6b7ff7', '#3fc6e0', '#bff3ff', '#eefcff'] },  // indigo, periwinkle, cyan
    growth: { base: '#090c07', c: ['#35530e', '#86b524', '#c7ef8a', '#f3f0c4', '#f6cf5a'] }, // olive, lime, saffron
    listen: { base: '#0b0a15', c: ['#4f34e6', '#8597ff', '#76a524', '#d6f3a4', '#f2fbe0'] }, // violet, periwinkle, olive
    fleet: { base: '#061011', c: ['#125563', '#2fbfbe', '#8fe8d2', '#d9fbef', '#f6fbd8'] },  // teal, cyan, mint
    coral: { base: '#0d0912', c: ['#3d1fa6', '#ff7d5e', '#ffc2a1', '#c9f6ff', '#62d6ee'] },  // violet, coral, peach, cyan
    mint: { base: '#06100c', c: ['#1d4fd0', '#33c49a', '#a9f2c6', '#f1fbe3', '#f6c453'] },   // blue, mint, saffron
    pool: { base: '#050c16', c: ['#1a3aa8', '#3d8bff', '#4fdcef', '#dcfbff', '#f6c453'] },   // blue, azure, cyan, saffron
    ember: { base: '#12060a', c: ['#6d0f3f', '#ff3b5c', '#ff9a5a', '#ffe1c2', '#ffd43b'] },  // wine, red, orange, gold
    citrus: { base: '#0a0d05', c: ['#2d4f12', '#a8dc1c', '#ecff7a', '#fbfde0', '#53d6c4'] }, // moss, lime, lemon, teal
    berry: { base: '#0e0714', c: ['#5a1a9e', '#d14fd8', '#ff9ad5', '#ffe6f4', '#8fa6ff'] },  // purple, magenta, pink, periwinkle
  };
  if (LOOK.pal) Object.assign(PAL, LOOK.pal);

  // ---------- the field: one height function, three painters (WebGL, Canvas 2D, export) ----------
  const NB = 5;
  const FAR = [-999, -999, 1, 1];
  const blank = () => ({ base: hex('#09090c'), c: [0, 1, 2, 3, 4].map(() => hex('#09090c')), b: Array.from({ length: NB }, () => [195, 346, 200, 200, 0]), clear: [195, 346, 1, 1], clear2: FAR, clearLevel: 1, clearBox: 0, gain: 0, ripple: 0, rings: 3 });
  function specOf(f, beat = 0) {
    const p = PAL[f.pal] || PAL.key;
    const src = f._blobs || f.blobs;
    const b = Array.from({ length: NB }, (_, i) => (src[i] ? src[i].slice(0, 5) : [195, 346, 200, 200, 0]));
    // a measured soft box (see measureClear) or a fixed oval inside the box [x0, y0, x1, y1, level]
    const mm = f._clears ? f._clears[Math.min(beat, f._clears.length - 1)] : null;
    const m = mm ? mm[0] : null, m2 = mm && mm[1];
    const c = m || (Array.isArray(f.clear) ? f.clear : null) || [194, 345, 196, 347, 1];
    const half = (c) => [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2, Math.abs(c[2] - c[0]) / 2, Math.abs(c[3] - c[1]) / 2];
    return { base: hex(p.base), c: p.c.map(hex), b, clear: half(c), clear2: m2 ? half(m2) : FAR, clearLevel: c[4] ?? 1, clearBox: m ? 1 : 0, gain: f.gain ?? 1, ripple: f.ripple ?? 0, rings: f.rings ?? 3 };
  }
  function mixSpec(a, b, k) {
    const m = (x, y) => (Array.isArray(x) ? x.map((v, i) => m(v, y[i])) : lerp(x, y, k));
    // a second box that comes or goes jumps at the end of the fade (it is far away when it is not used)
    const c2 = a.clear2 === FAR || b.clear2 === FAR ? (k < 1 ? a.clear2 : b.clear2) : m(a.clear2, b.clear2);
    return { base: m(a.base, b.base), c: m(a.c, b.c), b: m(a.b, b.b), clear: m(a.clear, b.clear), clear2: c2, clearLevel: lerp(a.clearLevel, b.clearLevel, k), clearBox: lerp(a.clearBox, b.clearBox, k), gain: lerp(a.gain, b.gain, k), ripple: lerp(a.ripple, b.ripple, k), rings: lerp(a.rings, b.rings, k) };
  }
  // the field in the coordinates of a stage that is dh design px tall: positions move down in proportion, shapes stretch half as much
  function place(S, dh) {
    const k = dh / DH, ks = 1 + (k - 1) * 0.5;
    const c2 = S.clear2 || FAR;
    return { b: S.b.map((b) => [b[0], b[1] * k, b[2], b[3] * ks, b[4]]), clear: [S.clear[0], S.clear[1] * k, S.clear[2], S.clear[3] * k], clear2: [c2[0], c2[1] * k, c2[2], c2[3] * k] };
  }

  // contour thresholds of the height: four soft steps give five bands, outer to core
  const TH = FX.th || [0.13, 0.3, 0.5, 0.75], TW = FX.tw ?? 0.045;
  const EL = FX.el || [0.28, 0.85, 0.6, 0.42], EW = FX.ew ?? 0.017; // strength of the light line on each contour, and its width in height units
  const STEP = FX.th ? 0.8 / TH.length : 0.2, BAND = FX.band ?? 0.62, WHITE = FX.white ?? 0.62, CORE = FX.core ?? 0.07, FILL = FX.fill ?? 1, WARP = FX.warp ?? 110, SPEED = FX.speed ?? 1;
  const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT, uPulse, uGain, uClearLevel, uClearBox, uRipple, uRings, uDH;
uniform vec3 uBase, uC1, uC2, uC3, uC4, uC5;
uniform vec4 uB[${NB}]; uniform float uS[${NB}]; uniform vec4 uClear, uClear2;
out vec4 o;
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.7); a *= .5; } return s; }
vec3 ramp(float v){
  vec3 c = mix(uC1, uC2, smoothstep(.04, .2, v));
  c = mix(c, uC3, smoothstep(.24, .4, v));
  c = mix(c, uC4, smoothstep(.44, .6, v));
  return mix(c, uC5, smoothstep(.64, .8, v));
}
void main(){
  vec2 q = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes * vec2(${DW}., uDH);
  float t = uT${FX.speed ? ' * ' + fl(FX.speed) : ''};
  vec2 w = vec2(fbm(q * .0046 + vec2(t * .05, -t * .03)), fbm(q * .0046 + vec2(5.2 - t * .04, 1.3 + t * .05))) - .5;
  vec2 p = q + w * ${FX.warp ? fl(FX.warp) : '110.'};
  float h = 0.;
  for (int i = 0; i < ${NB}; i++) {
    vec2 c = uB[i].xy + vec2(16. * sin(t * .21 + float(i) * 1.7), 12. * cos(t * .17 + float(i) * 2.3));
    vec2 d = (p - c) / uB[i].zw;
    h += uS[i] * exp(-dot(d, d));
  }
  h *= uGain * (1. + .16 * uPulse);
  float ce = length((q - uClear.xy) / max(uClear.zw, vec2(1.)));
  vec2 dq = abs(q - uClear.xy) - uClear.zw;
  float bd = length(max(dq, 0.)) + min(max(dq.x, dq.y), 0.);
  h *= mix(uClearLevel, 1., mix(smoothstep(.62, 1.18, ce), smoothstep(-4., 78., bd), uClearBox));
  vec2 dq2 = abs(q - uClear2.xy) - uClear2.zw;
  h *= mix(uClearLevel, 1., smoothstep(-4., 78., length(max(dq2, 0.)) + min(max(dq2.x, dq2.y), 0.)));
  float sh = .06 * uPulse;
  float st = ${FX.th ? fl(STEP) : '.2'} * (${TH.map((th) => `smoothstep(${fl(th)} - ${fl(TW)} - sh, ${fl(th)} + ${fl(TW)} - sh, h)`).join(' + ')});
  float lv = mix(clamp(h, 0., 1.) * .9, st, ${FX.band !== undefined ? fl(FX.band) : '.62'}), a = smoothstep(.02, .22, h);
  // the glow: a thin light line on each contour with a soft bloom around it, strongest between the middle bands
  float e = 0.;
  ${TH.map((th, i) => `{ float d = h - ${fl(th)} + sh; e += ${fl(EL[i])} * (exp(-d * d / ${(EW * EW).toFixed(6)}) + .3 * exp(-d * d / ${(EW * EW * 14).toFixed(6)})); }`).join(' ')}
  // ripple: rings that travel outward from each source, like sound made visible, each with a lit crest
  float rx = fract(h * uRings + t * .16 + uPulse * .2);
  float bump = smoothstep(.0, .32, rx) * (1. - smoothstep(.5, .92, rx));
  float lvR = bump * mix(.45, 1., smoothstep(.15, .85, h)), aR = smoothstep(.0, .3, bump) * smoothstep(.09, .34, h);
  float eR = exp(-pow((rx - .4) / .07, 2.)) * smoothstep(.1, .4, h) * .8;
  lv = mix(lv, lvR, uRipple); a = mix(a, aR, uRipple); e = mix(e, eR, uRipple);
  vec3 band = ramp(lv);
  vec3 col = mix(uBase, band${FX.fill !== undefined ? ' * ' + fl(FX.fill) : ''}, a);
  col = mix(col, mix(band, vec3(1.), ${FX.white !== undefined ? fl(FX.white) : '.62'}), clamp(e, 0., 1.) * a);
  col += smoothstep(.9, 1.45, h) * (1. - uRipple) * ${FX.core !== undefined ? fl(FX.core) : '.07'};
  float g = h21(gl_FragCoord.xy + floor(t * 24.) * 17.13) - .5;
  col += g * ${FX.grain !== undefined ? fl(FX.grain) : '.08'};
  o = vec4(col, 1.);
}`;
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

  // the same field on the CPU, for the Canvas 2D fallback and the share card
  const fr1 = (x) => x - Math.floor(x);
  function h21(x, y) { let a = fr1(x * 0.1031), b = fr1(y * 0.1031), c = fr1(x * 0.1031); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr1((a + b) * c); }
  function vn(x, y) { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = h21(ix, iy), b = h21(ix + 1, iy), c = h21(ix, iy + 1), d = h21(ix + 1, iy + 1); return lerp(lerp(a, b, fx), lerp(c, d, fx), fy); }
  function fbm(x, y) { let s = 0, a = 0.5; for (let i = 0; i < 4; i++) { s += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s; }
  function ramp(S, v, out) {
    const mixc = (c, d, k) => { c[0] += (d[0] - c[0]) * k; c[1] += (d[1] - c[1]) * k; c[2] += (d[2] - c[2]) * k; };
    out[0] = S.c[0][0]; out[1] = S.c[0][1]; out[2] = S.c[0][2];
    mixc(out, S.c[1], sstep(0.04, 0.2, v)); mixc(out, S.c[2], sstep(0.24, 0.4, v)); mixc(out, S.c[3], sstep(0.44, 0.6, v)); mixc(out, S.c[4], sstep(0.64, 0.8, v));
    return out;
  }
  function paintCPU(ctx, w, h, S0, t, opts = {}) {
    t *= SPEED;
    const gw = Math.max(40, Math.round(w / (opts.down || 4))), gh = Math.max(60, Math.round(h / (opts.down || 4)));
    const img = new ImageData(gw, gh);
    const col = [0, 0, 0];
    const dh = DW * h / w, S = { ...S0, ...place(S0, dh) };
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const qx = (i + 0.5) / gw * DW, qy = (j + 0.5) / gh * dh;
      const wx = fbm(qx * 0.0046 + t * 0.05, qy * 0.0046 - t * 0.03) - 0.5, wy = fbm(qx * 0.0046 + 5.2 - t * 0.04, qy * 0.0046 + 1.3 + t * 0.05) - 0.5;
      const px = qx + wx * WARP, py = qy + wy * WARP;
      let hh = 0;
      for (let k = 0; k < NB; k++) {
        const b = S.b[k]; if (!b[4]) continue;
        const cx = b[0] + 16 * Math.sin(t * 0.21 + k * 1.7), cy = b[1] + 12 * Math.cos(t * 0.17 + k * 2.3);
        const dx = (px - cx) / b[2], dy = (py - cy) / b[3];
        hh += b[4] * Math.exp(-(dx * dx + dy * dy));
      }
      hh *= S.gain;
      const ce = Math.hypot((qx - S.clear[0]) / Math.max(1, S.clear[2]), (qy - S.clear[1]) / Math.max(1, S.clear[3]));
      const dqx = Math.abs(qx - S.clear[0]) - S.clear[2], dqy = Math.abs(qy - S.clear[1]) - S.clear[3];
      const bd = Math.hypot(Math.max(dqx, 0), Math.max(dqy, 0)) + Math.min(Math.max(dqx, dqy), 0);
      hh *= lerp(S.clearLevel, 1, lerp(sstep(0.62, 1.18, ce), sstep(-4, 78, bd), S.clearBox || 0));
      const ex = Math.abs(qx - S.clear2[0]) - S.clear2[2], ey = Math.abs(qy - S.clear2[1]) - S.clear2[3];
      hh *= lerp(S.clearLevel, 1, sstep(-4, 78, Math.hypot(Math.max(ex, 0), Math.max(ey, 0)) + Math.min(Math.max(ex, ey), 0)));
      let st = 0, e = 0;
      TH.forEach((th, k) => { st += STEP * sstep(th - TW, th + TW, hh); const d = hh - th; e += EL[k] * (Math.exp(-d * d / (EW * EW)) + 0.3 * Math.exp(-d * d / (EW * EW * 14))); });
      let lv = lerp(clamp(hh) * 0.9, st, BAND), a = sstep(0.02, 0.22, hh);
      if (S.ripple > 0) {
        const rx = fr1(hh * S.rings + t * 0.16), bump = sstep(0, 0.32, rx) * (1 - sstep(0.5, 0.92, rx));
        const eR = Math.exp(-Math.pow((rx - 0.4) / 0.07, 2)) * sstep(0.1, 0.4, hh) * 0.8;
        lv = lerp(lv, bump * lerp(0.45, 1, sstep(0.15, 0.85, hh)), S.ripple); a = lerp(a, sstep(0, 0.3, bump) * sstep(0.09, 0.34, hh), S.ripple); e = lerp(e, eR, S.ripple);
      }
      ramp(S, lv, col);
      const ek = clamp(e) * a, core = sstep(0.9, 1.45, hh) * (1 - (S.ripple || 0)) * CORE;
      const o = (j * gw + i) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const c = lerp(S.base[ch], col[ch] * FILL, a);
        img.data[o + ch] = 255 * (lerp(c, lerp(col[ch], 1, WHITE), ek) + core);
      }
      img.data[o + 3] = 255;
    }
    const tmp = document.createElement('canvas'); tmp.width = gw; tmp.height = gh;
    tmp.getContext('2d').putImageData(img, 0, 0);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(tmp, 0, 0, w, h); ctx.restore();
    const ga = opts.grainAmt ?? 0.08;
    if (opts.grain !== false) grain(ctx, w, h, FX.grain !== undefined ? ga * FX.grain / 0.08 : ga, opts.seed ?? Math.floor(t * 24));
  }
  function grain(ctx, w, h, amt, seed) {
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    let s = (seed * 2654435761) >>> 0;
    for (let i = 0; i < d.length; i += 4) {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      const g = ((s & 1023) / 1023 - 0.5) * amt * 255;
      d[i] += g; d[i + 1] += g; d[i + 2] += g;
    }
    ctx.putImageData(img, 0, 0);
  }

  const Field = {
    cv: null, gl: null, U: null, mode: 'none', ctx: null,
    cur: blank(), from: blank(), to: blank(), t0: 0, dur: 650,
    pulse: 0, pulseT: 0, lastCPU: 0,
    init() {
      this.cv = document.getElementById('field');
      if (!this.cv) return;
      try { this.initGL(); } catch (e) { this.gl = null; }
      if (!this.gl) { this.ctx = this.cv.getContext('2d'); this.mode = '2d'; }
      this.resize();
    },
    initGL() {
      const gl = this.cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
      if (!gl) return;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const pl = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
      const U = {};
      for (const n of ['uRes', 'uT', 'uPulse', 'uGain', 'uClearLevel', 'uClearBox', 'uRipple', 'uRings', 'uDH', 'uBase', 'uC1', 'uC2', 'uC3', 'uC4', 'uC5', 'uB', 'uS', 'uClear', 'uClear2']) U[n] = gl.getUniformLocation(prog, n);
      this.gl = gl; this.U = U; this.mode = 'gl';
    },
    resize() {
      if (!this.cv) return;
      const r = this.cv.getBoundingClientRect();
      const scale = this.mode === 'gl' ? Math.min(1.25, devicePixelRatio || 1) : 1;
      this.cv.width = Math.max(2, Math.round(r.width * scale));
      this.cv.height = Math.max(2, Math.round(r.height * scale));
      if (this.gl) this.gl.viewport(0, 0, this.cv.width, this.cv.height);
      // the height of the stage in design px: 693 on a 9:16 stage, up to 844 and more on a tall phone
      this.dh = r.width ? DW * r.height / r.width : DH;
      document.getElementById('stage')?.style.setProperty('--dh', this.dh.toFixed(1));
    },
    set(f, instant, beat = 0) {
      if (!f) return;
      this.from = this.cur; this.to = specOf(f, beat); this.t0 = performance.now();
      if (instant) { this.from = this.to; this.cur = this.to; }
    },
    // a new target for the same slide (a measured clear zone, a new beat), without a new fade from the start
    retarget(f, beat = 0, dur = 650) {
      if (!f) return;
      const now = performance.now();
      if (Clock.final) { this.to = this.from = this.cur = specOf(f, beat); return; }
      if (now - this.t0 < this.dur) { this.to = specOf(f, beat); return; }
      this.from = this.cur; this.to = specOf(f, beat); this.t0 = now; this.dur = dur;
    },
    kick(a = 0.6) { this.pulse = Math.max(this.pulse, a); this.pulseT = performance.now(); },
    frame(now) {
      if (!this.cv || this.mode === 'none') return;
      const k = eio((now - this.t0) / this.dur);
      this.cur = k >= 1 ? this.to : mixSpec(this.from, this.to, k);
      const beat = this.pulse * Math.exp(-(now - this.pulseT) / 420);
      const music = api.Sound.level ? api.Sound.level() : 0;
      const P = clamp(Math.max(beat, music * 0.9));
      const t = reduce ? 4 : now / 1000;
      const S = this.cur, dh = this.dh || DH, L = place(S, dh);
      if (this.mode === 'gl') {
        const { gl, U } = this;
        gl.uniform2f(U.uRes, this.cv.width, this.cv.height);
        gl.uniform1f(U.uT, t); gl.uniform1f(U.uPulse, P); gl.uniform1f(U.uGain, S.gain); gl.uniform1f(U.uClearLevel, S.clearLevel); gl.uniform1f(U.uClearBox, S.clearBox); gl.uniform1f(U.uRipple, S.ripple); gl.uniform1f(U.uRings, S.rings); gl.uniform1f(U.uDH, dh);
        gl.uniform3fv(U.uBase, S.base); gl.uniform3fv(U.uC1, S.c[0]); gl.uniform3fv(U.uC2, S.c[1]); gl.uniform3fv(U.uC3, S.c[2]); gl.uniform3fv(U.uC4, S.c[3]); gl.uniform3fv(U.uC5, S.c[4]);
        gl.uniform4fv(U.uB, new Float32Array(L.b.flatMap((b) => [b[0], b[1], b[2], b[3]])));
        gl.uniform1fv(U.uS, new Float32Array(S.b.map((b) => b[4] * (1 + 0.15 * P))));
        gl.uniform4fv(U.uClear, new Float32Array(L.clear)); gl.uniform4fv(U.uClear2, new Float32Array(L.clear2));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else if (now - this.lastCPU > 80) { // the fallback paints at about 12 fps
        this.lastCPU = now;
        paintCPU(this.ctx, this.cv.width, this.cv.height, { ...S, gain: S.gain * (1 + 0.2 * P) }, t, { down: 4, grainAmt: 0.06 });
      }
    },
    // the field of a slide as a still image, for the share card
    paint(ctx, w, h, f, opts = {}) { paintCPU(ctx, w, h, specOf(f), opts.t ?? 3.2, { down: opts.down ?? 3, seed: 7, grainAmt: 0.08 }); },
  };

  // ---------- the pen: one red, hand-drawn, measured from the real layout ----------
  function catmull(pts, sub = 6) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      for (let s = 0; s < sub; s++) {
        const t = s / sub, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  const dOf = (pts) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  // a ribbon of varying width along the points: the pen presses in, varies, and lifts off
  function ribbon(pts, w, seed, nib) {
    const r = rng(seed), ph = r() * 6, n = pts.length, L = [], R = [];
    const mk = nib === 'marker';
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const u = i / (n - 1);
      // the pen presses harder in some places: the width swings about a quarter around its mean.
      // A marker has a flat felt tip: it keeps its width, with a small swing only
      const ww = mk ? w * (0.86 + 0.14 * sstep(0, 0.1, u)) * (1 + 0.07 * Math.sin(u * 5 + ph) + 0.03 * Math.sin(u * 13 + ph * 2)) / 2
        : w * (0.42 + 0.58 * sstep(0, 0.12, u)) * (1 - 0.6 * sstep(0.84, 1, u)) * (1 + 0.24 * Math.sin(u * 9 + ph) + 0.1 * Math.sin(u * 23 + ph * 2)) / 2;
      L.push([pts[i][0] - ty * ww, pts[i][1] + tx * ww]); R.push([pts[i][0] + ty * ww, pts[i][1] - tx * ww]);
    }
    return dOf(L) + 'L' + R.reverse().map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
  }
  const G = {
    oval(cx, cy, rx, ry, seed, turns = 1.12, tilt = -0.06) {
      const r = rng(seed), ph = r() * 6, a0 = -2.45 + r() * 0.4, N = 46, pts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N, a = a0 + u * turns * Math.PI * 2;
        const wob = 1 + 0.035 * Math.sin(3 * a + ph) + 0.025 * Math.sin(5 * a + ph * 2), sp = 1 + 0.075 * u;
        const x = rx * sp * wob * Math.cos(a), y = ry * sp * wob * Math.sin(a);
        pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
      }
      return [pts];
    },
    line(x1, y1, x2, y2, seed, bow = 3) {
      const r = rng(seed), pts = [], sg = r() > 0.5 ? 1 : -1;
      for (let i = 0; i <= 9; i++) { const u = i / 9; pts.push([x1 + (x2 - x1) * u + (r() - 0.5) * 0.6, y1 + (y2 - y1) * u + Math.sin(u * Math.PI) * bow * sg + (r() - 0.5) * 0.9]); }
      return [pts];
    },
    arrow(x1, y1, x2, y2, seed, bend = 0.22, head = 14) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
      const c = [mx - dy * bend, my + dx * bend], pts = [];
      const r = rng(seed);
      for (let i = 0; i <= 10; i++) { const u = i / 10, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, d = u * u; pts.push([a * x1 + b * c[0] + d * x2 + (r() - 0.5) * 0.8, a * y1 + b * c[1] + d * y2 + (r() - 0.5) * 0.8]); }
      const e = pts[pts.length - 1], s = pts[pts.length - 3], ang = Math.atan2(e[1] - s[1], e[0] - s[0]);
      const h1 = [[e[0] + Math.cos(ang + 2.55) * head, e[1] + Math.sin(ang + 2.55) * head], [e[0] + 1, e[1]]];
      const h2 = [[e[0] + 1, e[1] - 1], [e[0] + Math.cos(ang - 2.45) * head * 1.05, e[1] + Math.sin(ang - 2.45) * head * 1.05]];
      return [pts, h1, h2];
    },
    // a loop around a word, by hand: a rounded box (a superellipse) a little past the ink of its letters, one turn and a bit.
    // b is a textBox (it, ib: the ink top and bottom). px, py: the clear room at the sides and above/below the letters
    loop(b, px, py, seed, turns = 1.1, tilt = -0.025, n = 3.6) {
      const r = rng(seed), ph = r() * 6, a0 = -2.5 + r() * 0.3, N = 64, pts = [];
      const it = b.it ?? b.y, ib = b.ib ?? b.b, cx = (b.x + b.r) / 2, cy = (it + ib) / 2;
      const hw = b.w / 2 + px, hh = (ib - it) / 2, e = 2 / n;
      // the corners of the ink must stay inside: grow the height until (hw0/hw)^n + (hh0/hh')^n <= 0.86
      const rest = Math.max(0.1, 0.86 - Math.pow(b.w / 2 / hw, n));
      const ry = Math.max(hh + py, hh / Math.pow(rest, 1 / n));
      for (let i = 0; i <= N; i++) {
        const u = i / N, a = a0 + u * turns * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const wob = 1 + 0.02 * Math.sin(3 * a + ph) + 0.015 * Math.sin(5 * a + ph * 2), sp = 1 + 0.035 * u;
        const x = hw * sp * wob * Math.sign(c) * Math.pow(Math.abs(c), e), y = ry * sp * wob * Math.sign(s) * Math.pow(Math.abs(s), e);
        pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
      }
      return [pts];
    },
    // a highlighter swipe behind a word box: a short, thick stroke through the middle of the letters (use nib: 'marker').
    // A textBox with lines gives one swipe per line, so a phrase that wraps is marked whole
    swipe(b, seed) {
      const one = (l, i) => this.line(l.x - l.h * 0.08, l.cy + l.h * 0.07, l.r + l.h * 0.05, l.cy + l.h * 0.03, seed + i, l.h * 0.025)[0];
      return (b.lines && b.lines.length > 1 ? b.lines : [b]).map(one);
    },
    tick(x, y, s, seed) {
      const r = rng(seed);
      return [[[x, y], [x + s * 0.22, y + s * 0.18 + r()], [x + s * 0.38, y + s * 0.42], [x + s * 0.62, y + s * 0.05], [x + s * 1.02, y - s * 0.52 + r() * 2]]];
    },
    bracket(x, y1, y2, w) {
      const m = (y1 + y2) / 2;
      return [[[x, y1], [x + w * 0.8, y1 + 4], [x + w * 0.7, m - 6], [x + w * 1.5, m], [x + w * 0.7, m + 6], [x + w * 0.8, y2 - 4], [x, y2]]];
    },
  };

  // ---------- the motion clock ----------
  const Clock = { slide: null, el: null, beats: [], final: false };
  let ready = false;
  const bt = (b = 0) => {
    if (Clock.final) return 1e7;
    const s = Clock.beats[b];
    return s === undefined || !ready ? -1 : performance.now() - s;
  };

  // ---------- per slide: motion cache, marks, notes ----------
  const store = new WeakMap(); // el -> { motion: [], marks: [], notes: [] }
  const S = (el) => { let x = store.get(el); if (!x) store.set(el, (x = { motion: [], marks: [], notes: [] })); return x; };

  function box(el, target) {
    const t = typeof target === 'string' ? el.querySelector(target) : target;
    const a = t.getBoundingClientRect(), b = el.getBoundingClientRect();
    const x = a.left - b.left, y = a.top - b.top;
    return { x, y, w: a.width, h: a.height, cx: x + a.width / 2, cy: y + a.height / 2, r: x + a.width, b: y + a.height };
  }
  const unit = (el) => el.getBoundingClientRect().width / DW;

  function cacheMotion(el) {
    const list = [...el.querySelectorAll('[data-m]')].map((n) => {
      const d = n.dataset;
      const o = { n, m: d.m, b: +(d.b || 0), at: +(d.at || 0), dur: +(d.dur || 0), out: d.out !== undefined ? +d.out : null, pulse: d.pulse !== undefined ? +d.pulse : null, sfx: d.sfx || null, fired: false, last: '' };
      if (o.m === 'type') { o.chars = [...n.querySelectorAll('i')]; o.step = +(d.step || 22); if (!o.dur) o.dur = o.chars.length * o.step; o.caret = n.parentElement.querySelector('.caret'); }
      if (o.m === 'count') { const fe = n.matches('[data-fact]') ? n : n.querySelector('[data-fact]'); o.fe = fe; o.final = fe.textContent; o.v = Wrapped.FACTS[fe.dataset.fact].value; if (!o.dur) o.dur = 900; }
      if (o.m === 'words') { o.words = [...n.querySelectorAll('.wd')]; o.step = (d.steps || '').split(',').filter(Boolean).map(Number); }
      return o;
    });
    S(el).motion = list;
  }
  const nf = new Intl.NumberFormat('en-US');
  function slamScale(k) { return k < 0.5 ? lerp(1.12, 0.985, eo3(k / 0.5)) : lerp(0.985, 1, eio((k - 0.5) / 0.5)); }

  function renderMotion(el) {
    const u = unit(el);
    for (const o of S(el).motion) {
      const tb = bt(o.b), t = tb < 0 ? -1 : tb - o.at;
      let op = 0, sc = 1, y = 0;
      const dur = o.dur || (o.m === 'slam' ? 320 : o.m === 'rise' ? 560 : 450);
      if (t >= 0 && !o.fired) { o.fired = true; if (o.pulse !== null && !Clock.final) Field.kick(o.pulse); if (o.sfx && !Clock.final) api.Sound.sfx(o.sfx, 0.5); }
      if (t < 0) { o.fired = false; op = 0; }
      else if (reduce || o.m === 'fade') op = eo3(t / (reduce ? 260 : dur));
      else if (o.m === 'slam') { const k = clamp(t / dur); op = clamp(k * 3.5); sc = slamScale(k); }
      else if (o.m === 'rise') { const k = eo3(t / dur); op = k; y = (1 - k) * 16; }
      else op = 1;
      if (o.m === 'type') {
        const nOn = t < 0 ? 0 : reduce ? o.chars.length : Math.floor(t / o.step);
        o.chars.forEach((c, i) => { const v = i < nOn ? '1' : '0'; if (c.style.opacity !== v) c.style.opacity = v; });
        op = t < 0 ? 0 : 1;
        if (o.caret) {
          const last = o.chars[Math.min(o.chars.length, Math.max(1, nOn)) - 1];
          const done = nOn >= o.chars.length;
          if (last && t >= -300) {
            const r = box(o.caret.offsetParent, last);
            o.caret.style.transform = `translate(${(r.r + 2).toFixed(1)}px, ${r.y.toFixed(1)}px)`;
            o.caret.style.height = r.h.toFixed(1) + 'px';
            const blink = Math.floor(performance.now() / 380) % 2 === 0;
            o.caret.style.opacity = Clock.final || (done && t > o.dur + 900) ? '0' : (!done || blink ? '1' : '0');
          } else o.caret.style.opacity = '0';
        }
      }
      if (o.m === 'count') {
        const k = t < 0 ? 0 : reduce ? 1 : eo3(t / dur);
        const txt = k >= 1 ? o.final : nf.format(Math.round(o.v * k));
        if (o.fe.textContent !== txt) o.fe.textContent = txt;
        if (t >= 0 && k < 1 && !o.ticked && !Clock.final) { o.ticked = true; api.Sound.sfx('ticker', 0.35); }
        if (t < 0) o.ticked = false;
        op = t < 0 ? 0 : 1;
      }
      if (o.m === 'words') {
        o.words.forEach((w, i) => {
          const wt = t - (o.step[i] ?? i * 160);
          const k = clamp(wt / 240);
          w.style.opacity = wt < 0 ? '0' : reduce ? '1' : clamp(k * 3).toFixed(3);
          w.style.transform = wt < 0 || reduce ? 'none' : `scale(${slamScale(k).toFixed(4)})`;
        });
        op = t < 0 ? 0 : 1;
      }
      if (o.out !== null) { const to = bt(o.out); if (to >= 0) { const k = eo3(to / 300); op *= 1 - k; y -= k * 22; sc *= 1 - 0.04 * k; } }
      const key = op.toFixed(3) + '|' + sc.toFixed(4) + '|' + y.toFixed(2);
      if (key !== o.last) {
        o.last = key;
        o.n.style.opacity = op.toFixed(3);
        o.n.style.transform = sc === 1 && y === 0 ? 'none' : `translateY(${(y * u).toFixed(2)}px) scale(${sc.toFixed(4)})`;
      }
    }
  }

  // marks: build the SVG layer from the slide's list
  let maskN = 0;
  function buildPen(el, s) {
    const st = S(el);
    el.querySelectorAll('svg.pen').forEach((n) => n.remove());
    el.querySelectorAll('.pen-note').forEach((n) => n.remove());
    st.marks = []; st.notes = [];
    if (!s.pen) return;
    const list = s.pen(el, sys) || [];
    const r = el.getBoundingClientRect(), u = r.width / DW;
    // one ink layer per host: the slide itself, or an element with a background of its own
    const layers = new Map();
    const layer = (h) => {
      const node = !h ? el : typeof h === 'string' ? el.querySelector(h) : h;
      if (layers.has(node)) return layers.get(node);
      let o = { x: 0, y: 0 }, w = r.width, hh = r.height;
      if (node !== el) {
        node.classList.add('pen-host');
        if (getComputedStyle(node).position === 'static') node.style.position = 'relative';
        // the svg fills the padding box of the host: start inside its border
        const hb = box(el, node), k = hb.w / (node.offsetWidth || 1);
        o = { x: hb.x + node.clientLeft * k, y: hb.y + node.clientTop * k };
        w = node.clientWidth * k; hh = node.clientHeight * k;
      }
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'pen'); svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${hh.toFixed(1)}`);
      svg.setAttribute('aria-hidden', 'true');
      const defs = document.createElementNS(NS, 'defs'); svg.appendChild(defs);
      node.appendChild(svg);
      const L = { svg, defs, x: o.x, y: o.y };
      layers.set(node, L);
      return L;
    };
    for (const m of list) {
      if (m.k === 'note') { st.notes.push(addNote(el, m, u)); continue; }
      const L = layer(m.host);
      const { svg, defs } = L;
      const strokes = m.strokes.map((pts) => pts.map(([x, y]) => [x - L.x, y - L.y]));
      const w = (m.w || 4.4) * u;
      let at = m.at;
      strokes.forEach((pts, si) => {
        const dense = catmull(pts, pts.length > 20 ? 4 : 8);
        const id = 'pm' + (++maskN);
        const mask = document.createElementNS(NS, 'mask'); mask.id = id;
        mask.setAttribute('maskUnits', 'userSpaceOnUse'); mask.setAttribute('x', (-L.x).toFixed(1)); mask.setAttribute('y', (-L.y).toFixed(1)); mask.setAttribute('width', r.width); mask.setAttribute('height', r.height);
        const mp = document.createElementNS(NS, 'path');
        mp.setAttribute('d', dOf(dense)); mp.setAttribute('fill', 'none'); mp.setAttribute('stroke', '#fff'); mp.setAttribute('stroke-width', (w * 2.6 + 2).toFixed(1));
        mp.setAttribute('stroke-linecap', 'round'); mp.setAttribute('stroke-linejoin', 'round');
        mask.appendChild(mp); defs.appendChild(mask);
        const ink = document.createElementNS(NS, 'path');
        ink.setAttribute('d', ribbon(dense, w * (si === 0 || m.nib === 'marker' ? 1 : 0.9), (m.seed || 1) + si * 7, m.nib)); ink.setAttribute('mask', `url(#${id})`);
        ink.setAttribute('class', 'ink');
        svg.appendChild(ink);
        const segDur = si === 0 ? m.dur : Math.max(90, m.dur * 0.28);
        st.marks.push({ mp, ink, len: 0, b: m.b || 0, at, dur: segDur, sfx: si === 0 ? m.sfx : null, out: m.out ?? null, alpha: m.alpha ?? 1 });
        at += segDur + (si === 0 ? 40 : 20);
      });
    }
    for (const mk of st.marks) { mk.len = mk.mp.getTotalLength() + 2; mk.mp.style.strokeDasharray = `${mk.len} ${mk.len + 10}`; mk.mp.style.strokeDashoffset = mk.len; mk.ink.style.opacity = 0; }
  }
  function addNote(el, m, u) {
    const n = document.createElement('div');
    n.className = 'pen-note';
    n.setAttribute('aria-hidden', 'true');
    const r = rng(m.seed || 3);
    // each letter gets its own small turn, lift and size, so the hand does not repeat itself
    n.innerHTML = [...m.text].map((c) => c === ' ' ? ' ' : `<i style="transform:translateY(${((r() - 0.5) * 3).toFixed(1)}px) rotate(${((r() - 0.5) * 9).toFixed(1)}deg) scale(${(0.93 + r() * 0.14).toFixed(2)})">${api.esc(c)}</i>`).join('');
    n.style.left = m.x + 'px'; n.style.top = m.y + 'px';
    n.style.fontSize = ((m.size || 28) * u).toFixed(1) + 'px';
    n.style.transform = `rotate(${m.rot ?? -6}deg)`;
    if (m.align === 'right') n.style.translate = '-100% 0';
    el.appendChild(n);
    return { n, b: m.b || 0, at: m.at, dur: m.dur || 420, out: m.out ?? null };
  }
  // a mark with out: N fades when beat N starts (a page that turns takes its marks with it)
  const gone = (mk) => (mk.out === null ? 1 : 1 - clamp(bt(mk.out) / 180));
  function renderPen(el) {
    const st = S(el);
    for (const mk of st.marks) {
      const t = bt(mk.b) - mk.at;
      const k = t < 0 ? 0 : reduce ? 1 : eio(t / mk.dur);
      if (t >= 0 && !mk.fired) { mk.fired = true; if (mk.sfx && !Clock.final) api.Sound.sfx(mk.sfx, 0.35); }
      if (t < 0) mk.fired = false;
      mk.mp.style.strokeDashoffset = (mk.len * (1 - k)).toFixed(1);
      mk.ink.style.opacity = ((reduce ? (t < 0 ? 0 : eo3(t / 300)) : k > 0.012 ? 1 : 0) * gone(mk) * mk.alpha).toFixed(3);
    }
    for (const nt of st.notes) {
      const t = bt(nt.b) - nt.at;
      const k = t < 0 ? 0 : reduce ? 1 : eio(t / nt.dur);
      nt.n.style.opacity = (reduce ? (t < 0 ? 0 : eo3(t / 300)) : k > 0 ? 1 : 0) * gone(nt);
      // the wipe ends past the right edge, so the overhang of the last letter stays
      nt.n.style.clipPath = reduce || k >= 1 ? 'none' : `inset(-30% ${(100 - k * 115).toFixed(1)}% -30% -10%)`;
    }
  }

  // ---------- type fitting ----------
  // fit a nowrap line to a measure: the largest size (design px) that fits, up to max
  function fit(node, measure, max, min = 10) {
    const el = node.closest('.slide');
    const u = unit(el);
    const prev = node.style.display;
    node.style.display = 'inline-block'; node.style.whiteSpace = 'nowrap';
    let lo = min, hi = max;
    for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; node.style.fontSize = (mid * u).toFixed(2) + 'px'; if (node.getBoundingClientRect().width > measure * u) hi = mid; else lo = mid; }
    node.style.fontSize = (lo * u).toFixed(2) + 'px';
    node.style.display = prev;
    return lo;
  }

  // fit wrapped text into a box: the largest size (design px) at which the node is no taller than maxH; layout sizes, so transforms do not count
  function fitBox(node, maxW, maxH, max, min = 10) {
    const u = unit(node.closest('.slide'));
    node.style.width = (maxW * u).toFixed(2) + 'px';
    let lo = min, hi = max;
    for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; node.style.fontSize = (mid * u).toFixed(2) + 'px'; if (node.scrollHeight > maxH * u || node.scrollWidth > maxW * u + 1) hi = mid; else lo = mid; }
    node.style.fontSize = (lo * u).toFixed(2) + 'px';
    return lo;
  }
  // the box of a piece of text inside a node (the first match), for a pen mark on one word of a quote
  const inkCtx = document.createElement('canvas').getContext('2d');
  function textBox(el, root, text) {
    const r0 = typeof root === 'string' ? el.querySelector(root) : root;
    const tw = document.createTreeWalker(r0, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const i = n.nodeValue.indexOf(text);
      if (i < 0) continue;
      const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + text.length);
      const rs = rg.getClientRects(), a = rs[0] || rg.getBoundingClientRect(), b = el.getBoundingClientRect();
      const x = a.left - b.left, y = a.top - b.top;
      const rel = (q) => { const qx = q.left - b.left, qy = q.top - b.top; return { x: qx, y: qy, w: q.width, h: q.height, cx: qx + q.width / 2, cy: qy + q.height / 2, r: qx + q.width, b: qy + q.height }; };
      // the ink of the letters: the text box starts at the font ascent above the baseline
      const cs = getComputedStyle(n.parentElement);
      inkCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = inkCtx.measureText(text.split(/\s+/)[0]), base = y + m.fontBoundingBoxAscent;
      return { x, y, w: a.width, h: a.height, cx: x + a.width / 2, cy: y + a.height / 2, r: x + a.width, b: y + a.height, it: base - m.actualBoundingBoxAscent, ib: base + m.actualBoundingBoxDescent, lines: [...rs].filter((q) => q.width > 0.5).map(rel) };
    }
    return null;
  }
  // **word** in a prompt shows as bold; the stars stay in the text (hidden), so the quote is still exact
  const md = (h) => h.replace(/\*\*([^*<]+)\*\*/g, '<b class="md"><i class="mk">**</i>$1<i class="mk">**</i></b>');

  // ---------- markup helpers (the fact ids are listed by each slide in a @facts comment) ----------
  // a quote typed out, one character at a time
  function typed(id, cls = '') {
    const v = String(Wrapped.FACTS[id].value);
    const body = v.split(/(\s+)/).map((tok) => /^\s+$/.test(tok) ? tok : `<span class="tw">${[...tok].map((c) => `<i>${api.esc(c)}</i>`).join('')}</span>`).join('');
    return `<span class="quote typed ${cls}" data-fact="${id}" data-quote>${body}</span>`;
  }
  // a quote set in lines (word counts per line), each word its own landing
  function words(id, pattern, cls = '') {
    const ws = String(Wrapped.FACTS[id].value).split(' ');
    let i = 0;
    const lines = pattern.map((n, li) => {
      const part = ws.slice(i, i + n); i += n;
      const last = li === pattern.length - 1;
      return `<span class="ln ln-${li}">${part.map((w) => `<span class="wd">${api.esc(w)}</span>`).join(' ')}${last ? '' : ' '}</span>`;
    }).join('');
    return `<span class="quote words ${cls}" data-fact="${id}" data-quote>${lines}</span>`;
  }

  // ---------- lifecycle ----------
  // the clear zone of a slide: a soft box around its focal stack (one per beat when sel is a list), in 390x693 design px
  function measureClear(el, s) {
    if (!s.field) return;
    const u = unit(el), k = (Field.dh || DH) / DH;
    if (s.field.blobs.some((b) => typeof b[5] === 'string')) {
      s.field._blobs = s.field.blobs.map((b) => {
        const n = typeof b[5] === 'string' && el.querySelector(b[5]);
        return n ? [b[0], (box(el, n).cy / u + b[1]) / k, b[2], b[3], b[4]] : b;
      });
    }
    const c = s.field.clear;
    if (!c || Array.isArray(c) || !c.sel) return;
    const pad = c.pad || [18, 14];
    const one = (sel) => {
      const nodes = [...el.querySelectorAll(sel)].filter((n) => n.getClientRects().length);
      if (!nodes.length) return null;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const n of nodes) { const r = box(el, n); x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.r); y1 = Math.max(y1, r.b); }
      return [x0 / u - pad[0], (y0 / u - pad[1]) / k, x1 / u + pad[0], (y1 / u + pad[1]) / k, c.level ?? 0.16];
    };
    s.field._clears = (Array.isArray(c.sel) ? c.sel : [c.sel]).map((sel) => {
      const boxes = sel.split('|').map((x) => one(x.trim())).filter(Boolean);
      return boxes.length ? boxes.slice(0, 2) : [[194, 345, 196, 347, 1]];
    });
  }
  function prepare(el, s) {
    const st = S(el);
    const keep = el.className;
    el.classList.add('measuring');
    for (let b = 0; b <= s.beats.length; b++) el.classList.add('beat-' + b);
    s.layout?.(el, sys);
    buildPen(el, s);
    measureClear(el, s);
    el.className = keep;
    if (!st.motion.length) cacheMotion(el);
  }
  function prepareAll() {
    for (const s of Wrapped.story.slides) prepare(s.el, s);
    const cur = Clock.slide;
    if (cur && cur.field && (cur.field._clears || cur.field._blobs)) Field.retarget(cur.field, Wrapped.story.beat || 0);
  }

  function startBeat(b) { Clock.beats[b] = performance.now(); Clock.beats.length = b + 1; }
  Wrapped.on('enter', (s, el, beat, final) => {
    Clock.slide = s; Clock.el = el; Clock.final = final || false; Clock.beats = [];
    const now = performance.now();
    for (let b = 0; b <= beat; b++) Clock.beats[b] = now;
    Field.dur = Field.started ? 650 : 1400;
    Field.set(s.field, final, beat);
    Field.started = true;
    if (!final) Field.kick(0.5);
    if (ready && s.el) { S(el).motion.forEach((o) => { o.fired = false; o.ticked = false; o.last = ''; }); }
  });
  Wrapped.on('beat', (s, el, b) => { startBeat(b); if (!Clock.final) Field.kick(0.45); if (s.field && s.field._clears && s.field._clears.length > 1) Field.retarget(s.field, b, 520); });
  Wrapped.on('back', (s, el, b) => { Clock.beats.length = b + 1; if (s.field && s.field._clears && s.field._clears.length > 1) Field.retarget(s.field, b, 520); });
  Wrapped.on('leave', (s, el) => {
    el.classList.add('leaving');
    setTimeout(() => el.classList.remove('leaving'), 300);
  });

  function loop() {
    const now = performance.now();
    Field.frame(now);
    const s = Clock.slide;
    if (ready && s) { renderMotion(s.el); renderPen(s.el); s.frame?.(s.el, sys); }
    requestAnimationFrame(loop);
  }

  // one stroke as ink: the ribbon to fill and the center line to draw it on with
  const ink = (pts, w, seed) => { const dense = catmull(pts, pts.length > 20 ? 4 : 8); return { ribbon: ribbon(dense, w, seed), center: dOf(dense) }; };
  const sys = { PAL, Field, look: LOOK, G, ink, bt, box, unit, fit, fitBox, textBox, md, typed, words, clamp, lerp, eo3, eio, sstep, rng, slamScale, nf, rebuildPen: (el) => { const s = Wrapped.story.slides.find((x) => x.el === el); el.classList.add('measuring'); buildPen(el, s); el.classList.remove('measuring'); }, get final() { return Clock.final; }, get ready() { return ready; } };
  Wrapped.sys = sys;

  if (VERIFY) return;
  Field.init();
  addEventListener('DOMContentLoaded', () => {
    Promise.all([document.fonts.load('900 40px "Mona Sans"'), document.fonts.load('400 30px "Pen"'), ...(LOOK.fonts || []).map((x) => document.fonts.load(x))]).catch(() => {}).then(() => document.fonts.ready).then(() => {
      prepareAll();
      ready = true;
      const now = performance.now();
      Clock.beats = Clock.beats.map(() => now);
      document.documentElement.classList.add('ready');
    });
    requestAnimationFrame(loop);
  });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { Field.resize(); if (ready) prepareAll(); }, 150); });
})();
