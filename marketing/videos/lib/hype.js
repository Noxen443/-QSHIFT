// High-energy helpers for the bullish series (04–06). Deterministic: everything is a function of t.
// Cuts are timed to 120 BPM (one beat = 0.5 s) so a 120 BPM track added later lands on the cuts.
const H = (window.H = {});
H.BEAT = 0.5;
H.GREEN = '158,244,58'; // logo green #9EF43A

// Text that slams in: scales down from `from` to 1 with a sharp ease.
H.punch = (t, s, html, o = {}) => {
  if (t < s) return '';
  const d = o.d ?? 0.35, from = o.from ?? 1.4;
  const p = E.outExpo(E.p(t, s, d));
  const sc = from + (1 - from) * p;
  return `<div style="opacity:${E.p(t, s, 0.05)};transform:scale(${sc});transform-origin:${o.origin || 'left center'};${o.style || ''}">${html}</div>`;
};

// Full-frame colour flash on the given times.
H.flash = (t, times, o = {}) => {
  const dur = o.dur ?? 0.14, max = o.max ?? 0.5, color = o.color || H.GREEN;
  let a = 0;
  for (const s of times) if (t >= s && t < s + dur) a = Math.max(a, max * (1 - (t - s) / dur));
  return a ? `<div class="abs" style="inset:0;z-index:40;background:rgba(${color},${a.toFixed(3)})"></div>` : '';
};

// Small random camera shake, changes every frame.
H.shake = (t, amp) => {
  const r = E.rng(Math.floor(t * 30) * 977 + 5);
  return `translate(${((r() - 0.5) * 2 * amp).toFixed(1)}px,${((r() - 0.5) * 2 * amp).toFixed(1)}px)`;
};

// A noisy line that trends up and to the right.
H.chartPoints = (seed = 7, n = 48, x0 = -20, x1 = 1100, y0 = 980, y1 = 160) => {
  const r = E.rng(seed);
  const pts = [];
  let drift = 0;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    drift = drift * 0.55 + (r() - 0.42) * 80;
    pts.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * Math.pow(f, 1.3) + drift * (1 - f * 0.6)]);
  }
  return pts;
};

// Glowing chart drawn from s over d seconds, with a soft area fill and a leading dot.
H.chart = (t, s, d, o = {}) => {
  if (t < s) return '';
  const pts = o.pts || H.chartPoints(o.seed);
  const p = o.ease ? o.ease(E.p(t, s, d)) : E.p(t, s, d);
  const pos = p * (pts.length - 1);
  const k = Math.floor(pos);
  const vis = pts.slice(0, k + 1);
  if (k < pts.length - 1) {
    const [a, b] = [pts[k], pts[k + 1]], f = pos - k;
    vis.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  if (vis.length < 2) return '';
  const line = vis.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
  const last = vis[vis.length - 1];
  const area = `${line} L${last[0].toFixed(1)} 1080 L${vis[0][0].toFixed(1)} 1080 Z`;
  const id = 'g' + (o.seed || 7);
  return `<svg class="abs" style="inset:0;opacity:${o.alpha ?? 1}" viewBox="0 0 1080 1080">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9ef43a" stop-opacity="${o.fill ?? 0.2}"/><stop offset="1" stop-color="#9ef43a" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#${id})"/>
    <path d="${line}" stroke="#9ef43a" stroke-width="${o.w ?? 5}" fill="none" stroke-linejoin="round" stroke-linecap="round"
      style="filter:drop-shadow(0 0 14px rgba(158,244,58,.75))"/>
    <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="${o.dot ?? 11}" fill="#9ef43a" style="filter:drop-shadow(0 0 20px rgba(158,244,58,.95))"/>
  </svg>`;
};

// Rising green sparks across the frame.
H.sparks = (t, o = {}) => {
  const n = o.n ?? 40, r = E.rng(o.seed ?? 3), alpha = o.alpha ?? 1, speed = o.speed ?? 1;
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * 1080, sp = (60 + r() * 170) * speed, ph = r() * 1180, sz = 2 + r() * 5, op = (0.15 + r() * 0.5) * alpha;
    const y = 1080 - ((ph + t * sp) % 1180);
    out += `<i class="abs" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;width:${sz.toFixed(1)}px;height:${sz.toFixed(1)}px;background:#9ef43a;opacity:${op.toFixed(2)}"></i>`;
  }
  return out;
};

// Burst of sparks flying out from a point, starting at s.
H.burst = (t, s, cx, cy, o = {}) => {
  const lt = t - s;
  if (lt < 0 || lt > (o.life ?? 1.2)) return '';
  const r = E.rng(o.seed ?? 21), n = o.n ?? 36;
  let out = '';
  for (let i = 0; i < n; i++) {
    const ang = r() * Math.PI * 2, sp = 300 + r() * 700, sz = 3 + r() * 6;
    const q = E.outCubic(E.clamp(lt / (o.life ?? 1.2)));
    const x = cx + Math.cos(ang) * sp * q, y = cy + Math.sin(ang) * sp * q;
    out += `<i class="abs" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;width:${sz.toFixed(1)}px;height:${sz.toFixed(1)}px;background:#9ef43a;opacity:${(1 - q).toFixed(2)}"></i>`;
  }
  return out;
};

// Flickering candlestick chaos (refreshes 12x per second).
H.candles = (t, o = {}) => {
  const frame = Math.floor(t * 12);
  const r = E.rng(frame * 131 + (o.seed ?? 11));
  const n = 24, w = 1080 / n, alpha = o.alpha ?? 1;
  let out = '', y = 540;
  for (let i = 0; i < n; i++) {
    const up = r() > 0.45, body = 30 + r() * 170, wick = body + 20 + r() * 90;
    y = Math.min(860, Math.max(220, y + (r() - 0.5) * 140));
    const col = up ? '#9ef43a' : '#ff705d';
    out += `<div class="abs" style="left:${(i * w + w / 2 - 1).toFixed(0)}px;top:${(y - wick / 2).toFixed(0)}px;width:2px;height:${wick.toFixed(0)}px;background:${col};opacity:${0.55 * alpha}"></div>
      <div class="abs" style="left:${(i * w + 7).toFixed(0)}px;top:${(y - body / 2).toFixed(0)}px;width:${(w - 14).toFixed(0)}px;height:${body.toFixed(0)}px;background:${col};opacity:${0.32 * alpha}"></div>`;
  }
  return out;
};

// Visible only inside [s, e), with quick fades.
H.scene = (t, s, e, html, o = {}) => {
  const a = E.win(t, s, e, o.fi ?? 0.06, o.fo ?? 0.12);
  if (!a) return '';
  return `<div class="abs" style="inset:0;opacity:${a};${o.style || ''}">${html}</div>`;
};
