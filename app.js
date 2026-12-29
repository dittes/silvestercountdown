/* Silvester-Countdown: Zeit, Designs, Feuerwerk, Ton, Vollbild, PWA. Ohne Abhängigkeiten. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const stage = $('[data-stage]');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad = (n, l = 2) => String(n).padStart(l, '0');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

/* Per Doppelklick geöffnet (file://): Links ohne Endung auf die HTML-Dateien umbiegen */
if (location.protocol === 'file:') $$('a[href]').forEach(a => { const h = a.getAttribute('href'); if (/^([a-z]+:|#|\/)/i.test(h)) return; const [p, q] = h.split('#'); a.setAttribute('href', (p === './' ? 'index' : p || location.pathname.split('/').pop().replace('.html', '')) + '.html' + (q ? '#' + q : '')); });
const HOME = $('link[rel=canonical]')?.href || location.origin + '/';

/* ---------- Ziffern: Mittellinien in einer 60x100-Box ---------- */
const GLYPH = {
  0: 'M8 30A22 22 0 0 1 52 30V70A22 22 0 0 1 8 70Z',
  1: 'M15 27L35 9V92',
  2: 'M8 30A22 22 0 0 1 52 30C52 46 40 54 9 92H54',
  3: 'M9 27A21 20 0 0 1 51 28C51 40 42 48 28 48C43 48 52 57 52 70A22 22 0 0 1 8 71',
  4: 'M42 92V9L7 71H56',
  5: 'M49 8H14L11 46C16 41 23 38 30 38C43 38 52 49 52 64C52 81 43 92 30 92C19 92 10 86 8 75',
  6: 'M50 24A21 17 0 0 0 8 30V70A22 22 0 0 0 52 70V62A22 20 0 0 0 8 62',
  7: 'M6 8H52L24 92',
  8: 'M30 48A20 20 0 1 1 30 8A20 20 0 1 1 30 48ZM30 48A22 22 0 1 1 30 92A22 22 0 1 1 30 48Z',
  9: 'M10 76A21 17 0 0 0 52 70V30A22 22 0 0 0 8 30V38A22 20 0 0 0 52 38'
};
const P2D = {}, PTS = {};
for (const k in GLYPH) P2D[k] = new Path2D(GLYPH[k]);
function points(ch, n) {
  const key = ch + n;
  if (PTS[key]) return PTS[key];
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', GLYPH[ch]);
  const L = p.getTotalLength();
  return PTS[key] = Array.from({ length: n }, (_, i) => { const q = p.getPointAtLength(L * i / (n - 1)); return [q.x, q.y]; });
}
const glyphSVG = ch => `<svg viewBox="0 0 60 100" preserveAspectRatio="none" aria-hidden="true"><path d="${GLYPH[ch]}"/></svg>`;

/* ---------- Zeit ---------- */
let offset = 0, testing = false, syncOffset = 0;
const now = () => Date.now() + offset;
const PARTY_MS = 3 * 3600e3;
function state(t = now()) {
  const d = new Date(t), y = d.getFullYear(), start = new Date(y, 0, 1).getTime();
  if (t - start < PARTY_MS) return { party: true, next: y, ms: 0, total: 0 };
  const target = new Date(y + 1, 0, 1).getTime(), ms = target - t, total = Math.ceil(ms / 1000);
  return { party: false, next: y + 1, ms, total, d: Math.floor(total / 86400), h: Math.floor(total / 3600) % 24, m: Math.floor(total / 60) % 60, s: total % 60 };
}
const w = (n, one, many) => `${n.toLocaleString('de-DE')} ${n === 1 ? one : many}`;
function phrase(s = state()) {
  if (s.party) return `Frohes neues Jahr ${s.next}!`;
  const a = [];
  if (s.d) a.push(w(s.d, 'Tag', 'Tage'));
  if (s.d || s.h) a.push(w(s.h, 'Stunde', 'Stunden'));
  a.push(w(s.m, 'Minute', 'Minuten'));
  if (!s.d && !s.h) a.push(w(s.s, 'Sekunde', 'Sekunden'));
  return a.slice(0, -1).join(', ') + ' und ' + a.at(-1);
}
/* Kalendertage bis zum 31.12. */
function daysToEve(t = now()) { const d = new Date(t); return Math.round((Date.UTC(d.getFullYear(), 11, 31) - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); }

/* Geräteuhr mit dem Server vergleichen; nur bei echter Abweichung korrigieren. */
async function syncClock() {
  try {
    const t0 = Date.now(), r = await fetch(location.pathname + '?zeit=' + t0, { method: 'HEAD', cache: 'no-store' }), t1 = Date.now();
    const srv = Date.parse(r.headers.get('date')), age = +(r.headers.get('age') || 0);
    if (!srv || age > 0 || t1 - t0 > 3000) return;
    const diff = srv + 500 - (t0 + t1) / 2;
    if (Math.abs(diff) > 2500) { syncOffset = diff; if (!testing) offset = diff; }
  } catch {}
}

/* ---------- Ton (WebAudio, standardmäßig aus) ---------- */
const Snd = {
  on: false, ac: null, noise: null,
  toggle() {
    this.on = !this.on;
    if (this.on && !this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.on = false; return; }
      this.ac = new AC();
      const b = this.noise = this.ac.createBuffer(1, this.ac.sampleRate * 2, this.ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.on) { this.ac.resume(); this.tone(880, .12, .08); }
  },
  env(g, v, dur, t) { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); },
  tone(f, dur, v = .2, delay = 0, type = 'sine') {
    if (!this.on) return;
    const t = this.ac.currentTime + delay, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.value = f; this.env(g, v, dur, t); o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + dur);
  },
  hiss(freq, dur, v, delay = 0, type = 'lowpass') {
    if (!this.on) return;
    const t = this.ac.currentTime + delay, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * .2), t + dur);
    this.env(g, v, dur, t); s.connect(f).connect(g).connect(this.ac.destination); s.start(t, Math.random()); s.stop(t + dur);
  },
  boom(p = 1) { this.hiss(700, 1.1, .5 * p, .12); this.tone(58, .5, .35 * p, .12); },
  crackle() { for (let i = 0; i < 14; i++) this.hiss(5200, .05, .12, .3 + Math.random() * .8, 'highpass'); },
  tick(last) { this.tone(last ? 1320 : 880, .14, .2, 0, 'triangle'); },
  bells() { for (let i = 0; i < 12; i++) [1, 2, 2.4, 3, 4.5].forEach((m, j) => this.tone(196 * m, 3.2 / (j + 1), .13 / (j + 1), i * 1.9)); }
};

/* ---------- Feuerwerk ---------- */
const R = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
class Fireworks {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.p = []; this.r = []; this.q = []; this.flash = 0; this.size(); new ResizeObserver(() => this.size()).observe(cv); }
  size() {
    const b = this.cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2);
    if (b.width === this.W && b.height === this.H) return;
    this.W = b.width; this.H = b.height; this.cv.width = b.width * k; this.cv.height = b.height * k; this.c.setTransform(k, 0, 0, k, 0, 0);
    this.u = Math.max(.75, Math.min(1.9, Math.min(this.W, this.H) / 430)); this.max = this.W < 700 ? 1900 : 3400;
  }
  get busy() { return this.p.length || this.r.length || this.q.length; }
  rocket(x = R(.12, .88) * this.W, y = R(.12, .5) * this.H, type, quiet) {
    const y0 = this.H + 8, T = R(.8, 1.15), x0 = x + R(-.09, .09) * this.W;
    this.r.push({ x: x0, y: y0, px: x0, py: y0, x0, y0, tx: x, ty: y, t: 0, T, type, quiet });
    if (!quiet) Snd.hiss(2600, .7, .05, 0, 'bandpass');
  }
  add(o) { if (this.p.length < this.max) { o.px = o.x; o.py = o.y; o.t = 0; this.p.push(o); } }
  burst(x, y, type, quiet) {
    const u = this.u, types = ['paeonie', 'paeonie', 'ring', 'weide', 'knister', 'palme', 'doppel', 'herz'];
    type = type || types[Math.random() * types.length | 0];
    const h = [8, 24, 42, 48, 150, 190, 338][Math.random() * 7 | 0], h2 = [44, 190, 338, 0, 160][Math.random() * 5 | 0], k = quiet ? .5 : 1;
    const col = (hue, l = 62) => `hsl(${hue} 96% ${l}%)`;
    const ball = (n, v, o) => { for (let i = 0; i < n; i++) { const a = R(0, TAU), s = v * Math.sqrt(R(.25, 1)) * u; this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: R(1, 1.7), drag: 1.7, g: 55, w: 2.1 * u, col: col(h), ...o }); } };
    if (type === 'weide') ball(110 * k, 250, { col: col(44, 66), life: R(2.2, 3), drag: 1.5, g: 62, w: 1.6 * u, tw: 1 });
    else if (type === 'ring') { const tilt = R(.3, 1), n = 64, rot = R(0, TAU); for (let i = 0; i < n; i++) { const a = TAU * i / n, cx = Math.cos(a) * 260 * u, cy = Math.sin(a) * 260 * u * tilt; this.add({ x, y, vx: cx * Math.cos(rot) - cy * Math.sin(rot), vy: cx * Math.sin(rot) + cy * Math.cos(rot), life: 1.5, drag: 1.7, g: 45, w: 2.4 * u, col: col(h2) }); } ball(30 * k, 90, { col: col(h) }); }
    else if (type === 'palme') for (let i = 0; i < 11; i++) { const a = TAU * i / 11 + R(-.1, .1); for (let j = 0; j < 9; j++) { const s = (150 + j * 17) * u; this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 1.4 + j * .07, drag: 1.3, g: 85, w: 2.7 * u, col: col(h, 58 + j * 2) }); } }
    else if (type === 'herz') for (let i = 0; i < 74; i++) { const a = TAU * i / 74, hx = 16 * Math.sin(a) ** 3, hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)); this.add({ x, y, vx: hx * 15 * u, vy: hy * 15 * u, life: 1.7, drag: 1.7, g: 32, w: 2.5 * u, col: col(352, 64) }); }
    else if (type === 'doppel') { ball(90 * k, 300, { col: col(h) }); ball(50 * k, 140, { col: col(h2, 70) }); }
    else if (type === 'knister') { ball(80 * k, 240, { col: col(48, 76), tw: 1, pop: 1, life: R(1.1, 1.5) }); if (!quiet) Snd.crackle(); }
    else ball(125 * k, 290, {});
    if (!quiet) { Snd.boom(R(.5, 1)); if (!REDUCED) { this.flash = .16; this.fx = x; this.fy = y; this.fh = h; } }
  }
  /* Jahreszahl aus Funken */
  text(str) {
    const H = Math.min(this.H * .3, this.W * .92 / (str.length * .68)), x0 = this.W / 2 - str.length * .68 * H / 2, y0 = this.H * .14, n = this.W < 700 ? 70 : 110;
    [...str].forEach((ch, i) => points(ch, n).forEach(([a, b]) => this.add({ x: this.W / 2, y: y0 + H / 2, tx: x0 + (i * .68 + a / 100) * H + R(-2, 2), ty: y0 + b / 100 * H + R(-2, 2), vx: 0, vy: 0, life: R(3, 4), drag: 1, g: 70, w: 3 * this.u, col: `hsl(${R(38, 50)} 98% ${R(62, 82)}%)`, tw: 1 })));
    Snd.boom(1);
  }
  after(ms, fn) { this.q.push({ t: ms / 1000, fn }); }
  step(dt) {
    const c = this.c;
    if (!this.busy && !this.flash) { if (!this.clean) { c.clearRect(0, 0, this.W, this.H); this.clean = 1; } return; }
    this.clean = 0;
    c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1 - Math.pow(.8, dt * 60); c.fillStyle = '#000'; c.fillRect(0, 0, this.W, this.H);
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    this.q = this.q.filter(q => (q.t -= dt) > 0 || (q.fn(), false));
    if (this.flash > 0) {
      c.globalAlpha = Math.max(0, this.flash); this.flash -= dt * 1.6; if (this.flash < 0) this.flash = 0;
      const g = c.createRadialGradient(this.fx, this.fy, 0, this.fx, this.fy, 260 * this.u); g.addColorStop(0, `hsl(${this.fh} 90% 70%)`); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
    }
    this.r = this.r.filter(r => {
      r.t += dt; const k = Math.min(1, r.t / r.T), e = 1 - (1 - k) ** 2.2; r.px = r.x; r.py = r.y;
      r.x = r.x0 + (r.tx - r.x0) * k; r.y = r.y0 + (r.ty - r.y0) * e;
      c.globalAlpha = .9; c.strokeStyle = 'hsl(42 100% 78%)'; c.lineWidth = 2.4 * this.u; c.beginPath(); c.moveTo(r.px, r.py); c.lineTo(r.x, r.y); c.stroke();
      if (Math.random() < .6) this.add({ x: r.x, y: r.y, vx: R(-14, 14), vy: R(10, 60), life: R(.2, .5), drag: 1, g: 40, w: 1.3 * this.u, col: 'hsl(36 100% 66%)' });
      if (k >= 1) { this.burst(r.x, r.y, r.type, r.quiet); return false; } return true;
    });
    const pops = [];
    this.p = this.p.filter(p => {
      p.t += dt; const k = p.t / p.life; if (k >= 1) { if (p.pop && Math.random() < .5) pops.push(p); return false; }
      p.px = p.x; p.py = p.y;
      if (p.tx !== undefined && k < .72) { const e = 1 - Math.exp(-4.5 * dt); p.x += (p.tx - p.x) * e; p.y += (p.ty - p.y) * e; }
      else { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      let a = k < .55 ? 1 : (1 - k) / .45; if (p.tw && k > .3 && Math.random() < .45) a *= .2;
      c.globalAlpha = a; c.strokeStyle = p.col; c.lineWidth = p.w * (1 - k * .5); c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(p.x + .01, p.y); c.stroke(); return true;
    });
    for (const p of pops) for (let i = 0; i < 3; i++) this.add({ x: p.x, y: p.y, vx: R(-70, 70), vy: R(-70, 70), life: R(.12, .3), drag: 2, g: 20, w: 1.4 * this.u, col: 'hsl(50 100% 86%)' });
    c.globalAlpha = 1;
  }
}

/* ---------- Layout: Gruppen so groß wie möglich ---------- */
const DW = .66, DG = .05;
const cellStd = (g, lab) => ({ w: g.v.length * DW + (g.v.length - 1) * DG, d: 1, f: g.label ? lab : 0 });
/* u = Breiteneinheit, dh = Ziffernhöhe (bis 1,5-fach gestreckt), lh = Höhe der Beschriftung */
const wideScreen = () => innerWidth > innerHeight;
function layout(gs, W, H, cell = cellStd, maxStretch = 1.5, gx = .2, gy = .14, lab = .2) {
  /* Querformat: immer genau eine Zeile. Hochformat: die Anordnung mit den größten Ziffern. */
  const one = gs.length > 1 && (wideScreen() || W > Math.max(700, H)); if (one && maxStretch === 1.5) maxStretch = 1.8;
  let best = null;
  const cells = gs.map(g => cell(g, lab));
  for (let cols = one ? gs.length : 1; cols <= gs.length; cols++) {
    const rows = []; for (let i = 0; i < gs.length; i += cols) rows.push(cells.slice(i, i + cols));
    const uw = Math.max(...rows.map(r => r.reduce((a, c) => a + c.w, 0) + (r.length - 1) * gx)), f = rows.map(r => Math.max(...r.map(c => c.f))), d = rows.map(r => Math.max(...r.map(c => c.d)));
    const fix = f.reduce((a, b) => a + b, 0) + (rows.length - 1) * gy, dig = d.reduce((a, b) => a + b, 0), u = Math.min(W / uw, H / (dig + fix)), k = Math.max(1, Math.min(maxStretch, (H / u - fix) / dig));
    if (!best || u * u * k > best.u * best.u * best.k * 1.001) best = { u, k, rows, f, d, uh: fix + dig * k };
  }
  const { u, k, rows, f, d, uh } = best, out = []; if (lab * u < 20 && lab === .2 && gs.some(g => g.label)) return layout(gs, W, H, cell, maxStretch, gx, gy, 20.5 / u);
  let y = (H - uh * u) / 2;
  rows.forEach((r, ri) => { const h = (d[ri] * k + f[ri]) * u; let x = (W - (r.reduce((a, c) => a + c.w, 0) + (r.length - 1) * gx) * u) / 2; r.forEach(c => { out.push({ x, y, w: c.w * u, h }); x += (c.w + gx) * u; }); y += h + gy * u; });
  return { u, dh: u * k, lh: lab * u, pos: out };
}

/* ---------- Designs ---------- */
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const SEGP = { a: '12,5 48,5 42,13 18,13', b: '50,7 55,12 55,45 51,48 44,42 44,15', c: '51,52 55,55 55,88 50,93 44,85 44,58', d: '18,87 42,87 48,95 12,95', e: '9,52 16,58 16,85 10,93 5,88 5,55', f: '10,7 16,15 16,42 9,48 5,45 5,12', g: '17,46 43,46 49,50 43,54 17,54 11,50' };
const setPath = (el, ch) => $$('path', el).forEach(p => p.setAttribute('d', GLYPH[ch]));
const DIGIT = {
  svg: { make: ch => glyphSVG(ch), set: (el, ch) => setPath(el, ch) },
  neon: { make: ch => `<svg viewBox="-6 -6 72 112" preserveAspectRatio="none">${'<path/>'.repeat(4)}</svg>`, init: setPath, set: setPath },
  ballon: { make: () => `<svg viewBox="-6 -6 72 112" preserveAspectRatio="none">${'<path/>'.repeat(4)}</svg>`, init: setPath, set(el, ch) { setPath(el, ch); if (!REDUCED && el.firstChild.animate) el.firstChild.animate([{ transform: 'scale(.86)' }, { transform: 'scale(1.05)', offset: .6 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); } },
  led: { make: () => `<svg viewBox="0 0 60 100" preserveAspectRatio="none">${Object.keys(SEGP).map(k => `<polygon data-k="${k}" points="${SEGP[k]}"/>`).join('')}</svg>`, init(el, ch) { this.set(el, ch); }, set: (el, ch) => $$('polygon', el).forEach(p => p.classList.toggle('on', SEG[ch].includes(p.dataset.k))) },
  flip: {
    make: ch => ['t', 'b', 't flap', 'b flap'].map(c => `<i class="half ${c}">${glyphSVG(ch)}</i>`).join(''),
    set(el, ch, old) {
      const [t, b, ft, fb] = el.children;
      setPath(t, ch); setPath(ft, old); setPath(b, old); setPath(fb, ch);
      el.getAnimations({ subtree: true }).forEach(a => a.cancel());
      if (REDUCED || !ft.animate) { setPath(b, ch); setPath(ft, ch); return; }
      ft.animate([{ transform: 'rotateX(0)', filter: 'brightness(1)' }, { transform: 'rotateX(-90deg)', filter: 'brightness(.45)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
      fb.animate([{ transform: 'rotateX(90deg)', filter: 'brightness(1.12)' }, { transform: 'rotateX(0)', filter: 'brightness(1)' }], { duration: 340, delay: 260, easing: 'cubic-bezier(.3,1.5,.6,1)', fill: 'both' }).onfinish = () => setPath(b, ch);
    }
  }
};
function domStyle(kind, cell, extra = {}, stretch) {
  return {
    mount(root) { root.innerHTML = ''; this.sig = ''; },
    render(root, gs, st) {
      const sig = gs.map(g => g.k + g.v.length).join() + root.clientWidth + 'x' + root.clientHeight;
      if (sig !== this.sig) {
        this.sig = sig;
        const L = layout(gs, root.clientWidth, root.clientHeight, cell, stretch);
        for (const v of ['u', 'dh', 'lh']) root.style.setProperty('--' + v, L[v] + 'px');
        root.innerHTML = gs.map((g, i) => `<div class="g g-${g.k}" style="left:${L.pos[i].x}px;top:${L.pos[i].y}px;width:${L.pos[i].w}px;height:${L.pos[i].h}px">${extra.pre ? extra.pre(g) : ''}<div class="ds">${[...g.v].map(ch => `<span class="dg" data-v="${ch}">${DIGIT[kind].make(ch)}</span>`).join('')}</div>${g.label ? `<div class="lb">${g.label}</div>` : ''}</div>`).join('') + (extra.extra ? extra.extra() : '');
        if (DIGIT[kind].init) $$('.dg', root).forEach(el => DIGIT[kind].init(el, el.dataset.v));
      }
      gs.forEach((g, i) => {
        const box = root.children[i], ds = $$('.dg', box);
        [...g.v].forEach((ch, j) => { const el = ds[j], old = el.dataset.v; if (old !== ch) { el.dataset.v = ch; DIGIT[kind].set(el, ch, old); } });
        const lb = $('.lb', box); if (lb && lb.textContent !== g.label) lb.textContent = g.label;
      });
      extra.post && extra.post(root, gs, st);
    }
  };
}
function canvasStyle(draw, init) {
  return {
    mount(root) { root.innerHTML = '<canvas class="full"></canvas>'; this.cv = root.firstChild; this.c = this.cv.getContext('2d'); this.W = 0; this.mem = {}; init && init(this.mem); },
    render(root, gs, st, t, dt) {
      const W = root.clientWidth, H = root.clientHeight, k = Math.min(devicePixelRatio || 1, 2);
      if (W !== this.W || H !== this.H) { this.W = W; this.H = H; this.cv.width = W * k; this.cv.height = H * k; this.mem.sig = ''; }
      this.c.setTransform(k, 0, 0, k, 0, 0); this.c.clearRect(0, 0, W, H);
      draw(this.c, W, H, gs, st, t, Math.min(dt, .05), this.mem);
    }, live: true
  };
}
const cvFont = px => `700 ${px}px "Avenir Next Condensed","DIN Condensed",Bahnschrift,"sans-serif-condensed","Arial Narrow",sans-serif`;
function drawDigits(c, L, gs, color, lw = 15) {
  c.strokeStyle = c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineCap = 'butt'; c.lineWidth = lw * L.u / 100;
  gs.forEach((g, i) => { const p = L.pos[i]; [...g.v].forEach((ch, j) => { const q = new Path2D(); q.addPath(P2D[ch], { a: L.u / 100, d: L.dh / 100, e: p.x + (j * (DW + DG) + .03) * L.u, f: p.y }); c.stroke(q); }); if (g.label) { c.font = cvFont(Math.max(14, L.u * .115)); c.fillText(g.label, p.x + p.w / 2, p.y + L.dh + L.lh * .55); } });
}
/* Fester Zufallswert je Schlüssel, 0 bis 1 */
const HASH = {}; const hash = k => { if (HASH[k] !== undefined) return HASH[k]; let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
/* Fläche teilen: a = Bild, b = Ziffern. Nebeneinander bei niedrigem Querformat oder auf Wunsch. */
function zones(W, H, part, side) {
  const p = W * .03, q = H * .03;
  if (wideScreen() && (side || H < 330)) { const aw = Math.min(W * .24, H * .72); return { a: { x: p, y: q, w: aw, h: H - 2 * q }, b: { x: p * 1.8 + aw, y: q, w: W - aw - p * 2.8, h: H - 2 * q } }; }
  const ah = H * part; return { a: { x: p, y: 0, w: W - 2 * p, h: ah }, b: { x: p, y: ah + q, w: W - 2 * p, h: H - ah - 2 * q } };
}
const DISCO = ['#ff5fa8', '#5fe0ff', '#ffd35f', '#b28cff'];
const DOT = { 0: '01110100011000110001100011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100110010001000011111', 3: '01110100010000100110000011000101110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '01110100001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010000101110' };
const STYLES = {
  flip: { name: 'Flipclock', ...domStyle('flip') },
  neon: { name: 'Neon', ...domStyle('neon') },
  funken: {
    name: 'Wunderkerze', ...canvasStyle((c, W, H, gs, st, t, dt, m) => {
      const L = layout(gs, W * .96, H * .97), ox = W * .02, oy = H * .015, n = W < 700 ? 52 : 80, sig = gs.map(g => g.v.length).join() + W + H;
      if (m.sig !== sig) { m.sig = sig; m.dig = {}; m.sp = []; }
      c.save(); c.translate(ox, oy);
      drawDigits(c, L, gs, 'rgba(255,176,74,.22)', 13); drawDigits(c, L, gs, '#ffe2a6', 3.5);
      c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      gs.forEach((g, i) => [...g.v].forEach((ch, j) => {
        const key = i + '-' + j; let D = m.dig[key];
        if (!D) D = m.dig[key] = { ch: null, p: Array.from({ length: n }, () => ({ x: R(-60, 120), y: R(-60, 160) })) };
        if (D.ch !== ch) { if (D.ch !== null) D.p.forEach(p => { p.x += R(-26, 26); p.y += R(-26, 26); }); D.ch = ch; }
        const pts = points(ch, n), bx = L.pos[i].x + (j * (DW + DG) + .03) * L.u, by = L.pos[i].y, s = L.u / 100, sy = L.dh / 100, e = 1 - Math.exp(-9 * dt);
        D.p.forEach((p, q) => {
          p.x += (pts[q][0] - p.x) * e; p.y += (pts[q][1] - p.y) * e;
          const X = bx + p.x * s, Y = by + p.y * sy, z = R(.4, 1) * Math.max(3, L.u * .035), a = R(0, TAU);
          c.globalAlpha = R(.35, 1); c.strokeStyle = q % 3 ? '#ffc766' : '#fff6dc'; c.lineWidth = Math.max(1, s * 1.1); c.beginPath(); c.moveTo(X - Math.cos(a) * z, Y - Math.sin(a) * z); c.lineTo(X + Math.cos(a) * z, Y + Math.sin(a) * z); c.stroke();
          if (!REDUCED && m.sp.length < 260 && Math.random() < .02) { const b = R(0, TAU), v = R(30, 130); m.sp.push({ x: X, y: Y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, t: 0, l: R(.25, .75) }); }
        });
      }));
      m.sp = m.sp.filter(p => { p.t += dt; if (p.t > p.l) return false; const x = p.x, y = p.y; p.vy += 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = 1 - p.t / p.l; c.strokeStyle = '#ffd58a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - p.vx * .02, y - p.vy * .02); c.lineTo(p.x, p.y); c.stroke(); return true; });
      c.restore(); c.globalAlpha = 1;
    })
  },
  sekt: {
    name: 'Sektglas', ...canvasStyle((c, W, H, gs, st, t, dt, m) => {
      const goal = st.party ? .9 : 1 - ((st.ms / 1000) % 60) / 60; m.lv = m.lv === undefined ? goal : m.lv + (goal - m.lv) * (1 - Math.exp(-4 * dt));
      const L = layout(gs, W * .94, H * .94), ox = W * .03, oy = H * .03, y0 = H * (1 - m.lv);
      const surf = x => y0 + Math.sin(x * .014 + t * 1.7) * 5 + Math.sin(x * .031 - t * 2.3) * 3;
      const shape = () => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, surf(x)); c.lineTo(W, H); c.closePath(); };
      const txt = col => { c.save(); c.translate(ox, oy); drawDigits(c, L, gs, col); c.restore(); };
      txt('#fbeccb');
      c.save(); shape(); const g = c.createLinearGradient(0, y0, 0, H); g.addColorStop(0, '#ffdf87'); g.addColorStop(1, '#d9962a'); c.fillStyle = g; c.fill(); c.clip();
      m.b = m.b || Array.from({ length: W < 700 ? 60 : 130 }, () => ({ x: Math.random(), y: Math.random(), r: R(1, 4.2), v: R(40, 130) }));
      m.b.forEach(b => { b.y -= b.v * dt / H; if (b.y * H < y0) { b.y = 1 + Math.random() * .1; b.x = Math.random(); } c.beginPath(); c.arc(b.x * W + Math.sin(t * 3 + b.x * 40) * 3, b.y * H, b.r, 0, TAU); c.fillStyle = 'rgba(255,250,226,.62)'; c.fill(); });
      txt('#3a1c02'); c.restore();
      c.strokeStyle = 'rgba(255,248,222,.95)'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, surf(x)); c.stroke();
    })
  },
  ballon: {
    name: 'Goldballons', ...domStyle('ballon', undefined, { extra: () => [[6, 13, 0, '#ff6f91'], [21, 17, 7, '#ffd166'], [44, 12, 3, '#7fe0d0'], [67, 15, 10, '#ff9e6d'], [86, 14, 5, '#ffd166'], [94, 18, 13, '#ff6f91']].map(([x, d, a, c]) => `<i class="bal" style="left:${x}%;--bc:${c};animation-duration:${d}s;animation-delay:-${a}s"></i>`).join('') })
  },
  hochhaus: {
    /* Jede Ziffer besteht aus 5 x 7 erleuchteten Fenstern */
    name: 'Hochhaus', ...canvasStyle((c, W, H, gs, st, t, dt, m) => {
      const L = layout(gs, W * .92, H * .9, g => ({ w: g.v.length * 6 - 1, d: 7, f: g.label ? 2 : 0 }), 1.7, 3, .6, 2), cw = L.u, rh = L.dh, ox = W * .04, oy = H * .07;
      const bands = []; gs.forEach((g, i) => { const p = L.pos[i]; let b = bands.find(q => q.y === p.y); if (!b) bands.push(b = { y: p.y, x: p.x, on: new Set(), end: 0 }); b.end = p.x + p.w; const c0 = Math.round((p.x - b.x) / cw); [...g.v].forEach((ch, j) => { for (let k = 0; k < 35; k++) if (DOT[ch][k] === '1') b.on.add((k / 5 | 0) + '_' + (c0 + j * 6 + k % 5)); }); });
      const left = Math.max(0, ox + Math.min(...bands.map(b => b.x)) - cw * 1.6), right = Math.min(W, ox + Math.max(...bands.map(b => b.end)) + cw * 1.6), top = Math.max(4, oy + bands[0].y - rh * .7);
      c.fillStyle = '#10182b'; c.fillRect(left, top, right - left, H - top); c.fillStyle = '#2c3957'; c.fillRect(left - 3, top - 4, right - left + 6, 6);
      c.fillStyle = `rgba(255,70,60,${.35 + .65 * Math.max(0, Math.sin(t * 2.4))})`; [left + 8, right - 8].forEach(x => { c.beginPath(); c.arc(x, top - 7, 3.5, 0, TAU); c.fill(); });
      m.a = m.a || {};
      const win = (key, x, y, lit) => { const h = hash(key), goal = lit ? .9 + h * .1 : h > .93 ? .13 : 0; let a = m.a[key]; if (a === undefined) a = goal; a += (goal - a) * (1 - Math.exp(-dt * (5 + h * 14))); m.a[key] = a; const X = x + cw * .11, Y = y + rh * .1, w = cw * .78, hh = rh * .8; c.globalAlpha = 1; c.fillStyle = '#1b2540'; c.fillRect(X, Y, w, hh); if (a > .01) { c.globalAlpha = a; c.fillStyle = h > .6 ? '#ffe39a' : h > .25 ? '#ffd36b' : '#fff0c2'; c.fillRect(X, Y, w, hh); } };
      bands.forEach((b, bi) => {
        const x0 = ox + b.x, a = Math.ceil((left - x0) / cw + .1), z = Math.floor((right - x0) / cw - .1), y0 = oy + b.y;
        for (let r = 0; r < 7; r++) for (let q = a; q < z; q++) win(bi + '_' + r + '_' + q, x0 + q * cw, y0 + r * rh, b.on.has(r + '_' + q));
        if (bi === bands.length - 1) for (let r = 0, y = y0 + 7 * rh + 2.1 * cw; y < H; r++, y += rh) for (let q = a; q < z; q++) win('u' + r + '_' + q, x0 + q * cw, y, false);
      });
      c.globalAlpha = 1; c.fillStyle = '#ffe9b8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = cvFont(Math.max(15, Math.min(cw * 1.3, 54)));
      gs.forEach((g, i) => { if (g.label) c.fillText(g.label, ox + L.pos[i].x + L.pos[i].w / 2, oy + L.pos[i].y + 7 * rh + cw * 1.05); });
    })
  },
  disco: {
    name: 'Discokugel', ...canvasStyle((c, W, H, gs, st, t, dt, m) => {
      const Z = zones(W, H, .4, false), a = Z.a, prog = st.party ? 1 : 1 - ((st.ms / 1000) % 60) / 60, r = Math.min(a.w * .42, a.h * .4), x = a.x + a.w / 2, y = a.y + r + (a.h - 2 * r) * prog, rot = t * (REDUCED ? .05 : .45);
      const far = Math.hypot(W, H) * .62;
      for (let i = 0; i < 44; i++) { const g = i * 2.39996 + rot * .5, d = far * Math.sqrt((i + 4) / 48), X = x + Math.cos(g) * d, Y = y + Math.sin(g) * d * .8, edge = Math.min(1, Math.max(0, Math.min(Y, H - Y) / 40)); if (!edge) continue; c.save(); c.translate(X, Y); c.rotate(g); c.globalAlpha = .2 * edge; c.fillStyle = DISCO[i % 4]; c.beginPath(); c.ellipse(0, 0, r * .16 + d * .03, r * .1 + d * .012, 0, 0, TAU); c.fill(); c.restore(); }
      c.strokeStyle = '#cdbfe0'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y - r); c.stroke();
      c.fillStyle = '#1a1028'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      const N = 13;
      for (let i = 0; i < N; i++) {
        const l0 = (i / N - .5) * Math.PI, l1 = ((i + .9) / N - .5) * Math.PI, lm = (l0 + l1) / 2, n = Math.max(5, Math.round(Math.cos(lm) * 30));
        for (let j = 0; j < n; j++) {
          const o0 = (j / n * TAU + rot) % TAU, o1 = o0 + .9 / n * TAU, om = (o0 + o1) / 2; if (Math.cos(o0) < 0 || Math.cos(o1) < 0) continue;
          const nx = Math.cos(lm) * Math.sin(om), ny = Math.sin(lm), nz = Math.cos(lm) * Math.cos(om), lit = Math.max(0, nx * -.45 + ny * -.6 + nz * .66), h = hash(i + '_' + j), glint = !REDUCED && hash(i + '.' + j + '.' + Math.floor(t * 4 + h * 4)) > .94;
          c.fillStyle = glint ? '#fff' : h > .72 ? DISCO[(h * 97 | 0) % 4] : `hsl(262 22% ${22 + lit * 62}%)`; c.globalAlpha = glint ? 1 : h > .72 ? .35 + lit * .65 : 1;
          c.beginPath(); [[o0, l0], [o1, l0], [o1, l1], [o0, l1]].forEach(([o, l], q) => c[q ? 'lineTo' : 'moveTo'](x + r * Math.cos(l) * Math.sin(o), y + r * Math.sin(l))); c.fill();
        }
      }
      c.globalAlpha = 1; const b = Z.b, L = layout(gs, b.w, b.h); c.save(); c.translate(b.x, b.y); drawDigits(c, L, gs, '#fff'); c.restore();
    })
  },
  sanduhr: {
    /* Eine Füllung läuft genau eine Minute, dann dreht sich das Glas */
    name: 'Sanduhr', ...canvasStyle((c, W, H, gs, st, t, dt, m) => {
      const Z = zones(W, H, .42, true), a = Z.a, sec = (st.ms / 1000) % 60, p = st.party ? 1 : 1 - sec / 60, h = Math.min(a.h * .47, a.w * .86), w = h * .56, nk = h * .035;
      const turn = !st.party && !REDUCED && p < .017 ? Math.PI * (1 - (p / .017)) ** 2 : 0;
      c.save(); c.translate(a.x + a.w / 2, a.y + a.h / 2); c.rotate(turn);
      const glass = () => { c.beginPath(); c.moveTo(-w, -h * .9); c.bezierCurveTo(-w, -h * .35, -nk, -h * .3, -nk, 0); c.bezierCurveTo(-nk, h * .3, -w, h * .35, -w, h * .9); c.lineTo(w, h * .9); c.bezierCurveTo(w, h * .35, nk, h * .3, nk, 0); c.bezierCurveTo(nk, -h * .3, w, -h * .35, w, -h * .9); c.closePath(); };
      glass(); c.fillStyle = 'rgba(226,255,246,.13)'; c.fill();
      c.save(); glass(); c.clip(); c.fillStyle = '#ff9d5c';
      const up = h * .78 * Math.pow(1 - p, .62), lo = h * .62 * Math.pow(p, .62), dip = Math.min(up * .3, h * .07) * Math.min(1, p * 8);
      if (up > .5) { c.beginPath(); c.moveTo(-w, -up); c.quadraticCurveTo(0, -up + dip * 2, w, -up); c.lineTo(w, 0); c.lineTo(-w, 0); c.fill(); }
      const peak = h * .9 - lo; c.fillStyle = '#ff8a47'; c.beginPath(); c.moveTo(-w, h * .9 - lo * .55); c.quadraticCurveTo(-w * .25, peak + lo * .06, 0, peak); c.quadraticCurveTo(w * .25, peak + lo * .06, w, h * .9 - lo * .55); c.lineTo(w, h); c.lineTo(-w, h); c.fill();
      if (!st.party && !turn) { c.fillStyle = '#ffc08f'; c.fillRect(-nk * .32, -nk, nk * .64, peak + nk); if (!REDUCED) for (let i = 0; i < 26; i++) { const k = (t * 1.6 + i / 26) % 1, s = hash('g' + i) - .5; c.fillRect(s * nk * 1.6 + s * k * k * w * .4, k * peak, 2, 2); } }
      c.restore();
      glass(); c.strokeStyle = 'rgba(236,255,250,.9)'; c.lineWidth = Math.max(2, h * .016); c.lineJoin = 'round'; c.stroke();
      c.fillStyle = '#f4d9a6'; [-1, 1].forEach(s => c.fillRect(-w * 1.14, s > 0 ? h * .9 : -h, w * 2.28, h * .1)); c.restore();
      const b = Z.b, L = layout(gs, b.w, b.h); c.save(); c.translate(b.x, b.y); drawDigits(c, L, gs, '#fff3dc'); c.restore();
    })
  },
  led: { name: 'Digital', ...domStyle('led') },
  ringe: {
    name: 'Ringe', ...domStyle('svg', g => { const s = g.v.length * .78 + .85; return { w: s, d: s, f: 0 }; }, {
      pre: () => '<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle class="arc" cx="50" cy="50" r="46" pathLength="100"/></svg>',
      post(root, gs, st) { const v = { d: st.d / 365, h: (st.h + st.m / 60) / 24, m: (st.m + st.s / 60) / 60, s: ((st.ms / 1000) % 60) / 60 }; gs.forEach((g, i) => { const a = $('.arc', root.children[i]); a.style.strokeDashoffset = 100 - 100 * (v[g.k] ?? 1); }); }
    }, 1), live: true
  },
  uhr: {
    /* Eigenes Zifferblatt: Punktkranz, Ziffern aus GLYPH, Sekunde als umlaufender Funke */
    name: 'Turmuhr', live: true, in: domStyle('svg'),
    mount(root) {
      let dots = ''; for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, big = i % 5 === 0; dots += `<circle class="${big ? 'hd' : 'md'}" cx="${100 + Math.sin(a) * 82}" cy="${100 - Math.cos(a) * 82}" r="${big ? 2.6 : 1}"/>`; }
      const num = (t, x, y) => [...t].map((ch, i) => `<path class="nu" transform="translate(${x + (i - t.length / 2) * 12.5} ${y - 9}) scale(.18)" d="${GLYPH[ch]}"/>`).join('');
      root.innerHTML = `<div class="dial"><svg viewBox="0 0 200 200"><circle class="face" cx="100" cy="100" r="96"/>${dots}${num('12', 101, 38)}${num('3', 161, 100)}${num('6', 101, 162)}${num('9', 39, 100)}<circle class="trail" cx="100" cy="100" r="91" pathLength="60" transform="rotate(-90 100 100)"/><g class="hh"><path d="M100 100V58"/></g><g class="mh"><path d="M100 100V34"/></g><circle class="hub" cx="100" cy="100" r="5"/><g class="sh"><circle cx="100" cy="9" r="4"/></g></svg></div><div class="sub"></div>`;
      this.sub = $('.sub', root); this.h = ['.hh', '.mh', '.sh'].map(q => $(q, root)); this.tr = $('.trail', root); this.in.mount(this.sub);
    },
    render(root, gs, st) {
      this.in.render(this.sub, gs, st);
      const d = new Date(now()), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = d.getHours() + m / 60;
      [(h % 12) * 30, m * 6, s * 6].forEach((a, i) => this.h[i].setAttribute('transform', `rotate(${a} 100 100)`));
      this.tr.style.strokeDasharray = `${s} 60`;
    }
  },
  mega: { name: 'Sekunden', ...domStyle('svg'), groups(st) { const p = st.total.toLocaleString('de-DE').split('.'); return p.map((v, i) => ({ k: 'x' + (p.length - i), v, label: i === p.length - 1 ? (st.total === 1 ? 'Sekunde' : 'Sekunden') : '' })); } }
};
const ORDER = ['flip', 'ballon', 'neon', 'funken', 'hochhaus', 'disco', 'sanduhr', 'sekt', 'led', 'ringe', 'uhr', 'mega'];
function groupsFor(st, style, only) {
  if (st.party) return [{ k: 'y', v: String(st.next), label: 'Frohes neues Jahr!' }];
  if (only === 'tage') { const n = daysToEve(); if (n > 0) return [{ k: 'd', v: String(n), label: n === 1 ? 'Tag bis Silvester' : 'Tage bis Silvester' }]; }
  if (style.groups) return style.groups(st);
  const g = [];
  if (st.d) g.push({ k: 'd', v: pad(st.d), label: st.d === 1 ? 'Tag' : 'Tage' });
  if (st.d || st.h) g.push({ k: 'h', v: pad(st.h), label: st.h === 1 ? 'Stunde' : 'Stunden' });
  if (st.d || st.h || st.m) g.push({ k: 'm', v: pad(st.m), label: st.m === 1 ? 'Minute' : 'Minuten' });
  g.push({ k: 's', v: st.total < 10 ? String(st.s) : pad(st.s), label: st.s === 1 ? 'Sekunde' : 'Sekunden' });
  return g;
}

/* ---------- Jahreszahlen im Text aktuell halten ---------- */
const BUILT = +document.documentElement.dataset.jahr, WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const wday = (y, m, d) => new Date(y, m, d).getDay();
const swapYear = t => t.replaceAll(String(BUILT + 1), '\u0001').replaceAll(String(BUILT), shownYear).replaceAll('\u0001', shownYear + 1);
const RAW = { title: document.title, desc: $('meta[name=description]')?.content || '' };
let shownYear = null;
function refreshText(st) {
  if (testing) return;
  $$('[data-noch]').forEach(e => { e.textContent = phrase(st); });
  $$('[data-tage]').forEach(e => { const n = daysToEve(); e.textContent = n === 0 ? 'heute' : w(n, 'Tag', 'Tage'); });
  const y = st.party ? st.next : st.next - 1;
  if (y === shownYear) return;
  shownYear = y; /* ab hier: alles, was am Jahr hängt */
  $$('[data-jahr]:not(html)').forEach(e => { e.textContent = y + +(e.dataset.jahr || 0); });
  document.title = swapYear(RAW.title); const m = $('meta[name=description]'); if (m) m.content = swapYear(RAW.desc);
  $$('[data-wt]').forEach(e => { e.textContent = e.dataset.wt === '1' ? WD[wday(y + 1, 0, 1)] : WD[wday(y, 11, 31)]; });
  $$('[data-jahre]').forEach(e => { e.innerHTML = Array.from({ length: 8 }, (_, i) => `<tr><td>${y + i}</td><td>${WD[wday(y + i, 11, 31)]}</td><td>${WD[wday(y + i + 1, 0, 1)]}</td></tr>`).join(''); });
  /* Verkauf an den letzten drei Werktagen: ab 28., wenn 29. bis 31. einen Sonntag enthält */
  $$('[data-verkauf]').forEach(e => { const d = [29, 30, 31].some(x => wday(y, 11, x) === 0) ? 28 : 29; e.textContent = `${WD[wday(y, 11, d)]}, ${d}. Dezember`; });
}

/* Sofort und danach jede Minute, unabhängig von der Animation: kein Jahr muss von Hand gepflegt werden */
refreshText(state()); setInterval(() => refreshText(state()), 60000);

/* ---------- Hinweis ---------- */
function toast(msg) { const t = $('.toast'); if (!t) return; t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 3200); }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch { const a = document.createElement('textarea'); a.value = text; (stage || document.body).append(a); a.select(); document.execCommand('copy'); a.remove(); }
  toast('Kopiert');
}
async function share(text, url = HOME) {
  if (navigator.share) { try { await navigator.share({ text, url }); } catch {} } else copy(text + ' ' + url);
}
window.SC = { HOME, $, $$, now, state, phrase, daysToEve, copy, share, toast, store, GLYPH, P2D, layout, drawDigits, cvFont, pad, w };

/* ---------- Bühne ---------- */
if (stage) {
  const cd = $('.cd', stage), only = stage.dataset.only, params = new URLSearchParams(location.search);
  const fw = new Fireworks($('.fx', stage)), picker = $('.picker', stage), sr = $('.sr', stage);
  const setBox = $('.set', stage);
  function openSet(on) { if (on === setBox.open) return; if (on) { menu.open = false; setBox.show(); } else setBox.close(); stage.classList.toggle('open', on); $$('[data-act=set]', stage).forEach(b => b.setAttribute('aria-expanded', on)); if (!on && setBox.contains(document.activeElement)) document.activeElement.blur(); }
  const menu = $('.menu', stage);
  let id, style, lastTotal = null, lastParty = null, nextShot = 0, visible = true, lastMin = -1, last = performance.now(), partyT = 0;

  function setStyle(n, save) {
    if (!STYLES[n]) n = 'flip';
    id = n; style = STYLES[n]; stage.dataset.s = n; cd.innerHTML = ''; style.mount(cd); lastTotal = null;
    $$('button', picker).forEach(b => b.setAttribute('aria-pressed', b.dataset.style === n));
    if (save) { store.set('design', n); const u = new URL(location); u.searchParams.set('design', n); u.searchParams.delete('test'); try { history.replaceState(null, '', u); } catch {} }
  }
  const IC = {
    ballon: '<path d="M12 2.5c4 0 6.5 3 6.5 6.5S15 16 12 16s-6.5-3.5-6.5-7S8 2.5 12 2.5zM12 16c-2 2 2 3.5 0 5.5"/>', hochhaus: '<path d="M5 21.5V3h14v18.5M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M3 21.5h18"/>', disco: '<circle cx="12" cy="14" r="7.5"/><path d="M12 2v4.5M4.5 14h15M12 6.5c-4.5 4-4.5 11 0 15M12 6.5c4.5 4 4.5 11 0 15"/>', sanduhr: '<path d="M5 2.5h14M5 21.5h14M7 2.5c0 5 4 6 4 9.5s-4 4.5-4 9.5M17 2.5c0 5-4 6-4 9.5s4 4.5 4 9.5"/>',
    flip: '<rect x="3" y="4" width="8" height="16" rx="1.5"/><rect x="13" y="4" width="8" height="16" rx="1.5"/><path d="M3 12h8M13 12h8"/>', neon: '<path d="M14 2L5 14h6l-1 8 9-12h-6z"/>', funken: '<path d="M12 12v10M12 2v4M5 5l3 3M19 5l-3 3M3 11h4M17 11h4"/>', sekt: '<path d="M8 2h8l-1 10a3 3 0 0 1-6 0zM12 15v6M8.5 21.5h7M8.5 7h7"/>',
    led: '<path d="M8 3h8M8 12h8M8 21h8M6 5v5M18 5v5M6 14v5M18 14v5"/>', ringe: '<circle cx="12" cy="12" r="9" opacity=".4"/><path d="M12 3a9 9 0 0 1 9 9"/>', uhr: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2.5"/>', mega: '<path d="M4 5l3-2v18M12 3h8l-5 8a5 5 0 1 1-4 8"/>' };
  picker.innerHTML = ORDER.map(k => `<button type="button" data-style="${k}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg><span>${STYLES[k].name}</span></button>`).join('');
  setStyle(params.get('design') || stage.dataset.design || store.get('design') || 'flip');
  const cycle = d => { setStyle(ORDER[(ORDER.indexOf(id) + d + ORDER.length) % ORDER.length], true); toast(style.name); };

  function startTest(sec) { openSet(false); testing = true; const n = Date.now(), y = new Date(n).getFullYear(); offset = new Date(y + 1, 0, 1).getTime() - sec * 1000 - n; lastParty = null; stage.scrollIntoView({ block: 'start' }); }
  function endTest() { testing = false; offset = syncOffset; lastParty = null; fw.q = []; }
  if (params.has('test')) startTest(Math.min(86400, Math.max(1, +params.get('test') || 10)));

  function party(on, st) {
    document.body.classList.toggle('party', on); lastTotal = null;
    if (!on) return;
    partyT = 0; nextShot = 1.6;
    $('.party-end', stage).textContent = testing ? 'Vorschau beenden' : 'Feuerwerk ausblenden';
    if (now() - new Date(st.next, 0, 1) < 20000) { fw.text(String(st.next)); Snd.bells(); if (navigator.vibrate) try { navigator.vibrate([120, 60, 120, 60, 400]); } catch {} }
  }
  function show(dt) {
    partyT += dt; nextShot -= dt; if (nextShot > 0) return;
    const calm = REDUCED ? 5 : partyT > 600 ? 3.5 : 1;
    if (!REDUCED && Math.random() < .13) { const n = 5; for (let i = 0; i < n; i++) fw.after(i * 130, () => fw.rocket(fw.W * (i + .5) / n, fw.H * R(.15, .3))); nextShot = 2.4 * calm; }
    else { fw.rocket(); if (!REDUCED && Math.random() < .45) fw.rocket(); nextShot = R(.3, .95) * calm; }
  }

  let hidden = false;
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (t - last) / 1000); last = t;
    const st = state();
    if (st.party !== lastParty) { lastParty = st.party; hidden = false; party(st.party, st); }
    if (st.total !== lastTotal || (style.live && visible)) {
      if (st.total !== lastTotal) {
        if (!st.party && st.total <= 10 && lastTotal !== null) { Snd.tick(st.total === 1); cd.classList.remove('pulse'); void cd.offsetWidth; cd.classList.add('pulse'); }
        const fin = !st.party && st.total <= 10; stage.classList.toggle('final', fin); if (fin && setBox.open) openSet(false);
        lastTotal = st.total;
        const mi = Math.floor(st.total / 60); if (mi !== lastMin) { lastMin = mi; sr.textContent = st.party ? phrase(st) : 'Noch ' + phrase(st) + ' bis Neujahr'; stage.dataset.m = mi % 4; }
        refreshText(st);
      }
      if (visible) style.render(cd, groupsFor(st, style, only), st, t / 1000, dt);
    }
    if (st.party && !hidden) show(dt);
    else if (!st.party && visible && !REDUCED && stage.dataset.size === 'full') { nextShot -= dt; if (nextShot <= 0) { fw.rocket(undefined, R(.1, .4) * fw.H, undefined, true); nextShot = R(5, 10); } }
    if (visible || st.party) fw.step(dt);
  }
  nextShot = 2.5;
  new IntersectionObserver(e => { visible = e[0].isIntersecting; if (!visible && setBox.open) openSet(false); }).observe(stage);
  new ResizeObserver(() => { lastTotal = null; }).observe(cd);
  requestAnimationFrame(frame);
  syncClock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) { syncClock(); if (locked) wake(true); } });

  /* Vollbild: echte API, sonst (iPhone) Ersatzmodus über das ganze Fenster */
  let lock = null, locked = false, idle;
  async function wake(on) { locked = on; try { if (on) lock = await navigator.wakeLock.request('screen'); else if (lock) { await lock.release(); lock = null; } } catch {} }
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const isFs = () => !!fsEl() || stage.classList.contains('pfs');
  function fsChanged() { const on = isFs(); document.body.classList.toggle('fs', on); $$('[data-act=fs]').forEach(b => { b.setAttribute('aria-pressed', on); const s = $('span', b); if (s) s.textContent = on ? 'Beenden' : 'Vollbild'; }); wake(on); poke(); }
  async function toggleFs() {
    if (isFs()) { stage.classList.remove('pfs'); if (fsEl()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else fsChanged(); return; }
    const f = stage.requestFullscreen || stage.webkitRequestFullscreen;
    try { if (!f) throw 0; await f.call(stage, { navigationUI: 'hide' }); } catch { stage.classList.add('pfs'); fsChanged(); if (!standalone) toast('Tipp: Als App installiert läuft der Countdown ganz ohne Browserleiste.'); }
  }
  document.addEventListener('fullscreenchange', fsChanged); document.addEventListener('webkitfullscreenchange', fsChanged);
  /* Bedienung blendet sich nach 4 Sekunden ohne Eingabe aus, außer ein Menü ist offen */
  const auto = () => isFs() || stage.dataset.size === 'full';
  function poke() { stage.classList.remove('idle'); clearTimeout(idle); if (auto()) idle = setTimeout(() => setBox.open || menu.open ? poke() : stage.classList.add('idle'), 4000); }
  let mx = -1, my = -1, woke = false;
  stage.addEventListener('pointermove', e => { if (e.clientX === mx && e.clientY === my) return; mx = e.clientX; my = e.clientY; poke(); });
  stage.addEventListener('focusin', poke); addEventListener('scroll', poke, { passive: true });
  /* Der Tipp, der die Knöpfe zurückholt, soll nicht gleich einen auslösen */
  stage.addEventListener('pointerdown', () => { woke = stage.classList.contains('idle'); poke(); }, true);
  stage.addEventListener('click', e => { if (woke && e.target.closest('.dock,.bar,.party-ui')) { e.preventDefault(); e.stopPropagation(); } woke = false; }, true);
  poke();

  /* PWA */
  const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone;
  let prompt = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
  if (standalone) $$('[data-act=app]').forEach(b => { b.hidden = true; });
  const install = async () => { if (prompt) { prompt.prompt(); await prompt.userChoice; prompt = null; } else { const d = $('#app-dialog'); if (d.showModal) d.showModal(); else toast('Im Browsermenü „Zum Startbildschirm“ wählen.'); } };

  const ACT = {
    set: () => openSet(!setBox.open), fs: toggleFs, app: () => { openSet(false); install(); }, test: () => startTest(10),
    ton: b => { Snd.toggle(); $$('[data-act=ton]').forEach(x => { x.setAttribute('aria-pressed', Snd.on); const s = $('span', x); if (s) s.textContent = Snd.on ? 'Ton an' : 'Ton aus'; }); },
    share: () => { const st = state(); share(st.party ? `Frohes neues Jahr ${st.next}! 🎆` : `Noch ${phrase(st)} bis ${st.next}! 🎆`); },
    end: () => { if (testing) endTest(); else { hidden = true; document.body.classList.remove('party'); } }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) { e.preventDefault(); ACT[b.dataset.act](b); return; } const s = e.target.closest('[data-style]'); if (s) { setStyle(s.dataset.style, true); if (!picker.contains(s)) stage.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' }); } });

  /* Tippen zündet eine Rakete, Wischen wechselt das Design */
  let down = null;
  stage.addEventListener('pointerdown', e => { if (setBox.open && !e.target.closest('.set,.dock')) { openSet(false); down = null; return; } down = e.target.closest('button,a,details,dialog') ? null : { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointerup', e => {
    poke(); if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) return cycle(dx < 0 ? 1 : -1);
    if (Math.hypot(dx, dy) < 12) { const b = fw.cv.getBoundingClientRect(); fw.rocket(e.clientX - b.left, Math.max(20, e.clientY - b.top)); }
  });
  addEventListener('keydown', e => {
    poke(); if (e.key === 'Escape' && setBox.open) return openSet(false);
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea,select,dialog')) return;
    if (e.key === 'ArrowRight') cycle(1); else if (e.key === 'ArrowLeft') cycle(-1); else if (e.key === 'f') toggleFs(); else if (e.key === 'Escape' && stage.classList.contains('pfs')) toggleFs();
  });
  if (params.has('vollbild')) stage.classList.add('pfs'), fsChanged();
}
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
