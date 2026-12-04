// Tiny deterministic animation helpers. A video page defines window.DURATION (seconds)
// and window.render(t): every frame is computed from t alone, so renders are exact and repeatable.
const E = (window.E = {});

E.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
E.lerp = (a, b, p) => a + (b - a) * p;
// Progress of an animation that starts at s and lasts d seconds, clamped to 0..1.
E.p = (t, s, d) => E.clamp((t - s) / d);

E.outCubic = p => 1 - Math.pow(1 - p, 3);
E.outQuart = p => 1 - Math.pow(1 - p, 4);
E.outExpo = p => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
E.inOut = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
E.inCubic = p => p * p * p;

// Visibility window: fades in over fi after s, fades out over fo before e.
E.win = (t, s, e, fi = 0.25, fo = 0.25) => {
  if (t < s || t > e) return 0;
  const a = fi ? E.clamp((t - s) / fi) : 1;
  const b = fo ? E.clamp((e - t) / fo) : 1;
  return Math.min(a, b);
};

E.rng = seed => {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
};

E.type = (txt, p) => txt.slice(0, Math.round(txt.length * E.clamp(p)));
E.caret = (t, on = true) => (on && Math.floor(t * 2.5) % 2 === 0 ? '<span style="opacity:.9">▍</span>' : '');

// Characters resolve left to right; unresolved ones flicker through `chars`.
E.scramble = (txt, p, t, chars = '0123456789abcdef', seed = 1) => {
  const frame = Math.floor(t * 30);
  const r = E.rng(frame * 7919 + seed * 104729 + txt.length);
  const n = Math.floor(txt.length * E.clamp(p));
  let o = '';
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    o += i < n || c === ' ' || c === '·' ? c : chars[Math.floor(r() * chars.length)];
  }
  return o;
};

// A line of text that rises out of a clipping mask.
E.line = (t, s, html, d = 0.6, cls = '', style = '') => {
  const q = E.outExpo(E.p(t, s, d));
  return `<div class="mask ${cls}" style="${style}"><div style="transform:translateY(${(1 - q) * 108}%)">${html}</div></div>`;
};

// Fade + rise style string.
E.rise = (t, s, d = 0.5, dist = 40) => {
  const q = E.outExpo(E.p(t, s, d));
  return `opacity:${q};transform:translateY(${(1 - q) * dist}px)`;
};

// Same as rise, but uses the independent `translate` property so an element's own transform (rotate) survives.
E.riseT = (t, s, d = 0.5, dist = 40) => {
  const q = E.outExpo(E.p(t, s, d));
  return `opacity:${q};translate:0 ${(1 - q) * dist}px`;
};

// Official logo revealed by a clockwise sweep (conic mask) with a slight scale-in.
E.logoReveal = (t, s, d, style) => {
  const p = E.inOut(E.p(t, s, d));
  const z = 0.86 + 0.14 * E.outExpo(E.p(t, s, d + 0.3));
  const deg = p >= 1 ? 361 : p * 360;
  const mask = p >= 1 ? '' : `-webkit-mask-image:conic-gradient(from 20deg, #000 ${deg}deg, transparent ${deg}deg)`;
  return `<img class="logo-xl" src="assets/logo-qshift.png" alt="" style="${style};opacity:${E.p(t, s, 0.12)};transform:scale(${z});${mask}">`;
};

E.count = (from, to, p, digits = 0) => (from + (to - from) * E.clamp(p)).toFixed(digits);

// Shared frame chrome: grid, brand bar, captions and progress bar.
E.chrome = (t, D, o = {}) => `
  ${o.noGrid ? '' : '<div class="grid"></div>'}
  <div class="topbar" style="opacity:${o.chromeAlpha ?? 1}">
    <span class="brand"><img class="logo" src="assets/logo-qshift.png" alt="">QSHIFT<b>/</b><span class="qtag">Quantum Shift</span></span>
    <span>${o.label || ''}</span>
  </div>
  <div class="bottombar" style="opacity:${o.chromeAlpha ?? 1}">
    <span>${o.left || ''}</span><span>${o.right || ''}</span>
  </div>
  <div class="progress" style="width:${(t / D) * 100}%"></div>`;
