// «سباق 2026» — $100 on 1 January 2026 in six markets, raced day by day to Friday 11 December 2026 on the REAL closes of
// Vexoda's own MT5 feed (data/race.json; cross-checked against Binance + Yahoo). Ali 12-13: «ابدى بالاولى… بموشن غرافك حديث متل
// الموجودين باللينكات» — the language of his five Pinterest references: near-black, glass pills whose border carries a travelling
// light, soft colour auras, luminous thin ribbons, buttery morphs (point → pill → six pills), precise ripple rings. No voice: music
// + sound design; the on-screen text is Fusha.
//
//   b0–8    two light curves converge on one point; the point opens into a glass pill «$100».
//                                                   «100 دولار في 1 يناير 2026…» → «في أيّ سوقٍ كانت ستكبر أكثر؟»
//   b8–14   the pill pulses and lets go of six pills (gold, bitcoin, oil, euro, ethereum, nasdaq), each $100.
//                                                   «ستّة أسواق.» / «خمّن الرابح قبل النهاية.»
//   b14–42  the race: the six pills dock on a leaderboard; from one point six ribbons run through the year, the camera's y range
//           breathing with the data; the month pill rolls «يناير 2026» → «ديسمبر 2026»; three real moments are called out
//           (gold leads $127 · 28 Jan; oil $192 · 29 Apr; bitcoin $49 · 5 Dec).
//   (b42–   the reveal, the table, the app — after Ali has seen the trial)
// Time runs left → right in every language. Every frame is a pure function of t.
import * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT } from '../engine/gl';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog, smoothstep, MOTION, TAU } from '../engine/util';
import { loadLogo, drawLockup, type Logo } from './_vx';

const LANG = 'ar' as 'ar' | 'en';
const AR = LANG === 'ar';
// the app's own tokens (ui26/palette.ts, dark)
const TXT = '#F3F1EC', TXT2 = '#A9A59C', TXT3 = '#77736B', POS = '#17C964', NEG = '#DB3B3E';
const DF = (wt: number) => (AR ? `CairoV@${wt}` : `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`);
const NUM = (wt: number) => `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`;
const isNum = (w: string) => /\d/.test(w) && !/[؀-ۿ]/.test(w);
const MONTHS = AR ? ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
  : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MDAY = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];          // day index of each month's 1st (2026)

type Asset = { id: string; ar: string; en: string; label: string; col: string; x: number; v: number[]; lo: [number, number]; hi: [number, number] };
type Cap = { id: string; t0: number; t1: number; l1: string; l2: string; t2?: number };
type Plan = { P: number; duration: number; caps: Cap[] };

const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgba = (h: string, a: number) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
const money = (v: number) => `$${Math.round(v)}`;

// ---------------------------------------------------------------- text
/** A caption line whose words rise in one by one from t0 (blur → sharp). */
function rise(c: CanvasRenderingContext2D, s: string, cx: number, cy: number, t: number, t0: number, o: { size: number; wt: number; col: string; step?: number; alpha?: number; maxW?: number }) {
  const ws = s.split(' ');
  let size = o.size;
  const sp = () => size * 0.28;
  const meas = () => ws.map((w) => { c.font = font(isNum(w) ? NUM(o.wt) : DF(o.wt), isNum(w) ? size * 0.9 : size); c.direction = AR ? 'rtl' : 'ltr'; return c.measureText(w).width; });
  let wd = meas();
  while (o.maxW && wd.reduce((a, b) => a + b, 0) + sp() * (ws.length - 1) > o.maxW && size > 24) { size -= 2; wd = meas(); }
  const tot = wd.reduce((a, b) => a + b, 0) + sp() * (ws.length - 1);
  let x = AR ? cx + tot / 2 : cx - tot / 2;
  ws.forEach((w, i) => {
    if (AR) x -= wd[i]!;
    const k = prog(t, t0 + i * (o.step ?? 0.07), t0 + i * (o.step ?? 0.07) + 0.42);
    if (k > 0) {
      const e = ease.outCubic(k);
      c.save(); c.globalAlpha *= e * (o.alpha ?? 1);
      c.font = font(isNum(w) ? NUM(o.wt) : DF(o.wt), isNum(w) ? size * 0.9 : size); c.direction = isNum(w) || !AR ? 'ltr' : 'rtl';
      c.textAlign = 'left'; c.textBaseline = 'middle';
      if (k < 1) { c.filter = `blur(${(1 - e) * 10}px)`; MOTION.fast = true; }
      c.fillStyle = o.col; c.fillText(w, x, cy + (1 - e) * 22);
      c.restore();
    }
    if (!AR) x += wd[i]! + sp(); else x -= sp();
  });
}
/** Digits in Artegra, words in the caption face; anchored at x by `align` (reading order). Returns the width. */
function mixed(c: CanvasRenderingContext2D, s: string, x: number, cy: number, size: number, wt: number, col: string, alpha = 1, align: 'center' | 'start' | 'end' = 'center', numWt = wt) {
  const runs = s.split(/([$+\-−]?\d[\d,.:%]*\$?)/).filter((r) => r.length).map((r) => {
    const num = /\d/.test(r), fam = num ? NUM(numWt) : DF(wt), sz = num ? size * 0.92 : size;
    c.font = font(fam, sz); c.direction = num || !AR ? 'ltr' : 'rtl';
    return { r, fam, sz, num, w: c.measureText(r).width };
  });
  const tot = runs.reduce((a, q) => a + q.w, 0);
  if (alpha <= 0) return tot;
  c.save(); c.globalAlpha *= alpha; c.fillStyle = col; c.textBaseline = 'middle'; c.textAlign = 'left';
  // reading-order start edge: in Arabic the right edge
  const right = align === 'center' ? x + tot / 2 : (align === 'start') === AR ? x : x + tot;
  let p = AR ? right : right - tot;
  for (const it of runs) {
    if (AR) p -= it.w;
    c.font = font(it.fam, it.sz); c.direction = it.num || !AR ? 'ltr' : 'rtl';
    c.fillText(it.r, p, cy + (it.num ? size * 0.03 : 0));
    if (!AR) p += it.w;
  }
  c.restore();
  return tot;
}

// ---------------------------------------------------------------- icons (vector, after the app's PairIcon: base coin + quote flag)
function flagUS(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
  c.fillStyle = '#FFFFFF'; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.fillStyle = '#B22234';
  for (let i = 0; i < 13; i += 2) c.fillRect(x - r, y - r + (i * 2 * r) / 13, 2 * r, (2 * r) / 13);
  c.fillStyle = '#3C3B6E'; c.fillRect(x - r, y - r, r * 1.05, (2 * r * 7) / 13);
  c.fillStyle = '#FFFFFF';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(x - r + r * (0.16 + i * 0.25), y - r + r * (0.2 + j * 0.34), r * 0.045, 0, TAU); c.fill(); }
  c.restore();
}
function flagEU(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#003399'; c.fill();
  c.fillStyle = '#FFCC00';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, sx = x + Math.cos(a) * r * 0.58, sy = y + Math.sin(a) * r * 0.58, s = r * 0.1;
    c.beginPath();
    for (let k = 0; k < 10; k++) { const aa = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? s * 0.42 : s; c.lineTo(sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr); }
    c.closePath(); c.fill();
  }
  c.restore();
}
function ring(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save(); c.strokeStyle = 'rgba(255,255,255,0.1)'; c.lineWidth = Math.max(1, r * 0.05); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.restore();
}
/** The market's icon, d = diameter, centred on (x, y). */
function icon(c: CanvasRenderingContext2D, id: string, x: number, y: number, d: number, gold?: CanvasImageSource) {
  const r = d / 2;
  c.save();
  if (id === 'EURUSD' || id === 'XAUUSD') {
    // base top-left, quote (US) bottom-right, ~70 % each, the way PairIcon stacks them
    const rb = r * 0.72, bx = x - r * 0.28, by = y - r * 0.28, qx = x + r * 0.3, qy = y + r * 0.3;
    flagUS(c, qx, qy, rb); ring(c, qx, qy, rb);
    c.save(); c.beginPath(); c.arc(bx, by, rb + r * 0.07, 0, TAU); c.fillStyle = '#141414'; c.fill(); c.restore();
    if (id === 'EURUSD') flagEU(c, bx, by, rb);
    else if (gold) { c.save(); c.beginPath(); c.arc(bx, by, rb, 0, TAU); c.clip(); c.drawImage(gold, bx - rb, by - rb, 2 * rb, 2 * rb); c.restore(); }
    ring(c, bx, by, rb);
  } else if (id === 'WTI') {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#0F0F10'; c.fill(); ring(c, x, y, r);
    // the drop
    const s = r * 0.5;
    c.beginPath(); c.moveTo(x, y - s * 1.05);
    c.bezierCurveTo(x + s * 0.18, y - s * 0.62, x + s * 0.72, y - s * 0.02, x + s * 0.72, y + s * 0.36);
    c.arc(x, y + s * 0.36, s * 0.72, 0, Math.PI, false);
    c.bezierCurveTo(x - s * 0.72, y - s * 0.02, x - s * 0.18, y - s * 0.62, x, y - s * 1.05);
    c.closePath(); c.fillStyle = '#FFFFFF'; c.fill();
  } else if (id === 'USTEC') {
    c.beginPath(); c.roundRect(x - r * 0.92, y - r * 0.92, r * 1.84, r * 1.84, r * 0.34); c.fillStyle = '#1494D3'; c.fill();
    c.fillStyle = '#FFFFFF'; c.font = font('Artegra-700', r * 0.72); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
    c.fillText('100', x, y + r * 0.04);
  } else if (id === 'BTCUSD') {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#F7931A'; c.fill();
    c.translate(x, y); c.rotate(0.24);
    c.fillStyle = '#FFFFFF'; c.font = font('Artegra-800', r * 1.12); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
    c.fillText('B', r * 0.03, r * 0.04);
    c.fillRect(-r * 0.2, -r * 0.66, r * 0.1, r * 0.2); c.fillRect(r * 0.04, -r * 0.66, r * 0.1, r * 0.2);
    c.fillRect(-r * 0.2, r * 0.46, r * 0.1, r * 0.2); c.fillRect(r * 0.04, r * 0.46, r * 0.1, r * 0.2);
  } else if (id === 'ETHUSD') {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#ECECEC'; c.fill();
    const s = r * 0.62, top = y - s, mid = y + s * 0.12, bot = y + s, w = s * 0.62;
    const poly = (pts: number[][], col: string) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a!, b!) : c.moveTo(a!, b!))); c.closePath(); c.fillStyle = col; c.fill(); };
    poly([[x, top], [x - w, mid], [x, mid + s * 0.28]], '#8C8C8C');
    poly([[x, top], [x + w, mid], [x, mid + s * 0.28]], '#343434');
    poly([[x, mid + s * 0.42], [x - w, mid + s * 0.14], [x, bot]], '#8C8C8C');
    poly([[x, mid + s * 0.42], [x + w, mid + s * 0.14], [x, bot]], '#3C3C3B');
  }
  c.restore();
}

// ---------------------------------------------------------------- glass
/** A rounded-rect path (radius clamped). */
function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2));
}
/**
 * A glass pill / card centred on (cx, cy): dark smoked glass, a hairline, a top highlight, a soft drop shadow, and the
 * travelling border light (a conic arc that runs round the edge; `sweep` = its angle in turns, `col` its colour).
 * `g` (the glow layer) gets a wider copy of the light so the bloom picks it up.
 */
function glass(c: CanvasRenderingContext2D, g: CanvasRenderingContext2D | null, cx: number, cy: number, w: number, h: number, o: { r?: number; a?: number; sweep?: number; col?: string; light?: number; fill?: number; edge?: number }) {
  const a = o.a ?? 1; if (a <= 0.001 || w < 1 || h < 1) return;
  const r = o.r ?? h / 2, x = cx - w / 2, y = cy - h / 2;
  c.save(); c.globalAlpha *= a;
  // shadow + body
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 34; c.shadowOffsetY = 14;
  rr(c, x, y, w, h, r); c.fillStyle = `rgba(20,20,21,${0.86 * (o.fill ?? 1)})`; c.fill();
  c.shadowColor = 'transparent';
  const gb = c.createLinearGradient(0, y, 0, y + h);
  gb.addColorStop(0, `rgba(255,255,255,${0.085 * (o.fill ?? 1)})`); gb.addColorStop(0.55, `rgba(255,255,255,${0.025 * (o.fill ?? 1)})`); gb.addColorStop(1, `rgba(255,255,255,${0.04 * (o.fill ?? 1)})`);
  c.fillStyle = gb; c.fill();
  // hairline + top highlight
  c.lineWidth = 1.5; c.strokeStyle = `rgba(255,255,255,${0.09 * (o.edge ?? 1)})`; c.stroke();
  const gh = c.createLinearGradient(0, y, 0, y + Math.min(h, 60));
  gh.addColorStop(0, `rgba(255,255,255,${0.32 * (o.edge ?? 1)})`); gh.addColorStop(1, 'rgba(255,255,255,0)');
  rr(c, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75); c.strokeStyle = gh; c.lineWidth = 1.5; c.stroke();
  c.restore();
  // the travelling light
  const L = o.light ?? 0;
  if (L > 0.001) {
    const col = o.col ?? '#FFFFFF', ang = (o.sweep ?? 0) * TAU;
    const mk = (cc: CanvasRenderingContext2D, lw: number, k: number) => {
      const cg = cc.createConicGradient(ang, cx, cy);
      cg.addColorStop(0, rgba(col, 0)); cg.addColorStop(0.07, rgba(col, 0.9 * k)); cg.addColorStop(0.1, `rgba(255,255,255,${k})`);
      cg.addColorStop(0.13, rgba(col, 0.9 * k)); cg.addColorStop(0.22, rgba(col, 0)); cg.addColorStop(0.5, rgba(col, 0));
      cg.addColorStop(0.57, rgba(col, 0.35 * k)); cg.addColorStop(0.61, rgba(col, 0)); cg.addColorStop(1, rgba(col, 0));
      cc.save(); cc.globalAlpha *= a * L; rr(cc, x, y, w, h, r); cc.strokeStyle = cg; cc.lineWidth = lw; cc.stroke(); cc.restore();
    };
    mk(c, 2.4, 1);
    if (g) mk(g, 7, 0.55);
  }
}
/** Expanding ripple rings from (x, y) started at t0. */
function ripple(c: CanvasRenderingContext2D, t: number, t0: number, x: number, y: number, r0: number, r1: number, col: string, n = 2, dur = 0.9) {
  for (let i = 0; i < n; i++) {
    const k = prog(t, t0 + i * 0.12, t0 + i * 0.12 + dur);
    if (k <= 0 || k >= 1) continue;
    const e = ease.outCubic(k);
    c.save(); c.globalAlpha *= (1 - k) * (i ? 0.45 : 0.8); c.strokeStyle = col; c.lineWidth = lerp(2.2, 0.8, k);
    c.beginPath(); c.arc(x, y, lerp(r0, r1, e), 0, TAU); c.stroke(); c.restore();
  }
}

// ---------------------------------------------------------------- the race layout
const XL = 100, XR = 566;                  // the chart's x band (the heads ride the right edge: the year compresses behind them)
const YT = 540, YB = 1370;                 // the chart's y band
const PX = 806, PW = 300, PH = 86;         // the leaderboard column (pill centre x, width, height) — clear of the reel's right-hand buttons
const SLOT = (i: number) => YT + 34 + i * ((YB - YT - 68) / 5);
const WINNER = 'WTI';
const ORDER6 = ['XAUUSD', 'BTCUSD', 'WTI', 'EURUSD', 'ETHUSD', 'USTEC'];   // the order the six pills appear in (not the result)
const GRID = (i: number) => ({ x: i % 2 === 0 ? 780 : 300, y: 860 + Math.floor(i / 2) * 150 });

export default class Race extends Scene {
  ui = new Layer2D();
  glowL = new Layer2D(W, H, 1);
  logo!: Logo;
  gold!: ImageBitmap;
  plan!: Plan;
  A: Asset[] = [];
  N = 344;
  runLo: number[] = []; runHi: number[] = [];

  override async init() {
    this.logo = await loadLogo();
    this.plan = await (await fetch('data/race-plan.json')).json();
    const d = await (await fetch('data/race.json')).json();
    this.A = d.assets; this.N = d.days;
    this.gold = await createImageBitmap(await (await fetch('img/race/xau.png')).blob());
    let lo = 100, hi = 100;
    for (let k = 0; k <= this.N; k++) {
      for (const a of this.A) { lo = Math.min(lo, a.v[k]!); hi = Math.max(hi, a.v[k]!); }
      this.runLo.push(lo); this.runHi.push(hi);
    }
  }

  B(k: number) { return k * this.plan.P; }
  get T6() { return this.B(8); }            // the six
  get TR() { return this.B(14); }           // the race
  get TE() { return this.B(42); }           // the race ends (the reveal)

  /** Race day (0…N, fractional) at film time t: a gentle ease in and out over the race. */
  day(t: number) {
    const k = prog(t, this.TR + 0.35, this.TE - 0.25);
    const e = lerp(k, ease.inOutSine(k), 0.55);
    return e * this.N;
  }
  val(a: Asset, u: number) { const i = Math.floor(clamp(u, 0, this.N)), j = Math.min(i + 1, this.N); return lerp(a.v[i]!, a.v[j]!, clamp(u, 0, this.N) - i); }
  /** The chart's y range at race day u: the running extremes, eased over the last ~3 weeks so the camera breathes, never jumps. */
  range(u: number): [number, number] {
    let lo = 0, hi = 0; const n = 12;
    for (let s = 0; s < n; s++) {
      const uu = clamp(u - 22 + (22 * s) / (n - 1), 0, this.N), i = Math.floor(uu), j = Math.min(i + 1, this.N), f = uu - i;
      lo += lerp(this.runLo[i]!, this.runLo[j]!, f); hi += lerp(this.runHi[i]!, this.runHi[j]!, f);
    }
    lo /= n; hi /= n;
    const span = Math.max(hi - lo, 26), mid = (hi + lo) / 2;
    return [mid - span * 0.56, mid + span * 0.56];
  }
  rank(u: number) {
    const m3 = (a: Asset) => (this.val(a, u) + this.val(a, u - 1) + this.val(a, u - 2)) / 3;
    const s = [...this.A].sort((p, q) => m3(q) - m3(p));
    const m: Record<string, number> = {}; s.forEach((a, i) => (m[a.id] = i)); return m;
  }
  /** Each market's leaderboard slot, smoothed over the last 0.3 s so swaps glide. */
  slots(t: number) {
    const out: Record<string, number> = {}; const n = 12;
    for (const a of this.A) out[a.id] = 0;
    for (let s = 0; s < n; s++) {
      const r = this.rank(this.day(t - 0.36 + (0.36 * s) / (n - 1)));
      for (const a of this.A) out[a.id]! += r[a.id]! / n;
    }
    // before the first race day: the order the pills docked in
    const dock = prog(t, this.TR + 0.35, this.TR + 0.9);
    for (const a of this.A) out[a.id] = lerp(ORDER6.indexOf(a.id), out[a.id]!, ease.inOutCubic(dock));
    return out;
  }

  /** One market pill (race or grid size): icon at the reading start, name, then the value at the far end. */
  pill(c: CanvasRenderingContext2D, g: CanvasRenderingContext2D | null, a: Asset, cx: number, cy: number, w: number, h: number, value: number, o: { a?: number; light?: number; sweep?: number; lead?: number; name?: number }) {
    const al = o.a ?? 1; if (al <= 0.001) return;
    glass(c, g, cx, cy, w, h, { a: al, light: o.light ?? 0, sweep: o.sweep ?? 0, col: a.col });
    const d = h * 0.6, pad = h * 0.2;
    const ix = AR ? cx + w / 2 - pad - d / 2 : cx - w / 2 + pad + d / 2;
    c.save(); c.globalAlpha *= al; icon(c, a.id, ix, cy, d, this.gold); c.restore();
    const nx = AR ? ix - d / 2 - h * 0.16 : ix + d / 2 + h * 0.16;
    mixed(c, AR ? a.ar : a.en, nx, cy - h * 0.02, h * 0.34, 700, TXT, al * (o.name ?? 1), 'start');
    const vx = AR ? cx - w / 2 + pad * 1.1 : cx + w / 2 - pad * 1.1;
    const vs = money(value);
    c.save(); c.font = font(NUM(600), h * 0.3); const vw = c.measureText(vs).width; c.restore();
    mixed(c, vs, AR ? vx + vw / 2 : vx - vw / 2, cy + h * 0.01, h * 0.32, 600, value >= 100 ? TXT : TXT2, al, 'center', 600);
  }

  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t, U = this.ui; U.clear(); const c = U.ctx;
    const G = this.glowL; G.clear('#000'); const g = G.ctx;
    clearRT(renderer, out, [0.0035, 0.0035, 0.0042], 1);
    const T6 = this.T6, TR = this.TR, B = (k: number) => this.B(k);

    // ------------------------------------------------------------ the room: two slow colour auras on near-black
    {
      const k = 0.5 + 0.5 * Math.sin(t * 0.31);
      const blob = (x: number, y: number, r: number, col: string, a: number) => {
        const rg = c.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, rgba(col, a)); rg.addColorStop(1, rgba(col, 0));
        c.fillStyle = rg; c.fillRect(x - r, y - r, 2 * r, 2 * r);
      };
      const on = prog(t, 0.2, 2.2);
      blob(220 + 60 * Math.sin(t * 0.21), 560 + 80 * k, 760, '#2A2F6B', 0.22 * on);
      blob(900 - 70 * Math.cos(t * 0.17), 1500 - 60 * k, 820, '#0F4C5C', 0.2 * on);
    }

    // ------------------------------------------------------------ the hook: two light curves converge on one point → the $100 pill
    const PC = { x: 540, y: 1000 };
    const eMorph = ease.inOutCubic(prog(t, 0.95, 1.75));
    const hookOut = ease.inOutCubic(prog(t, T6 + 0.2, T6 + 1.1));     // the $100 pill lets go of the six
    if (t < T6 + 1.2) {
      // the curves: from the left edge, above and below, into the point (drawn on, then their light runs off)
      for (const sgn of [-1, 1]) {
        const k = ease.outCubic(prog(t, 0.05 + (sgn > 0 ? 0.08 : 0), 0.95));
        const fade = 1 - prog(t, 1.4, 2.6);
        if (k <= 0 || fade <= 0) continue;
        const p0 = { x: -40, y: PC.y + sgn * 520 }, c1 = { x: 200, y: PC.y + sgn * 470 }, c2 = { x: 360, y: PC.y + sgn * 40 };
        const pts: [number, number][] = [];
        const n = 60;
        for (let i = 0; i <= n * k; i++) {
          const s = i / n, m = 1 - s;
          pts.push([m * m * m * p0.x + 3 * m * m * s * c1.x + 3 * m * s * s * c2.x + s * s * s * PC.x, m * m * m * p0.y + 3 * m * m * s * c1.y + 3 * m * s * s * c2.y + s * s * s * PC.y]);
        }
        if (pts.length < 2) continue;
        const col = sgn < 0 ? '#7C8CFF' : '#E26BFF';
        const lg = c.createLinearGradient(p0.x, 0, PC.x, 0); lg.addColorStop(0, rgba(col, 0)); lg.addColorStop(0.7, rgba(col, 0.55 * fade)); lg.addColorStop(1, `rgba(255,255,255,${0.95 * fade})`);
        for (const [cc, lw, gr] of [[c, 2, lg], [g, 8, lg]] as const) {
          cc.save(); cc.beginPath(); pts.forEach(([x, y], i) => (i ? cc.lineTo(x, y) : cc.moveTo(x, y))); cc.strokeStyle = gr; cc.lineWidth = lw; cc.lineCap = 'round';
          if (cc === g) cc.globalAlpha = 0.6; cc.stroke(); cc.restore();
        }
      }
      // the point, then the pill it opens into
      const dotA = prog(t, 0.7, 0.95);
      if (dotA > 0 && eMorph < 1) {
        const r = lerp(7, 3, eMorph);
        c.save(); c.globalAlpha = dotA * (1 - eMorph); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(PC.x, PC.y, r, 0, TAU); c.fill(); c.restore();
        g.save(); g.globalAlpha = dotA; const rg = g.createRadialGradient(PC.x, PC.y, 0, PC.x, PC.y, 60); rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(PC.x - 60, PC.y - 60, 120, 120); g.restore();
      }
      ripple(c, t, 0.92, PC.x, PC.y, 10, 190, 'rgba(255,255,255,0.7)');
      if (eMorph > 0) {
        const pulse = 1 + 0.05 * Math.sin(Math.PI * prog(t, T6 - 0.05, T6 + 0.25));
        const w = lerp(14, 360, eMorph) * pulse * lerp(1, 0.6, hookOut), h = lerp(14, 124, eMorph) * pulse * lerp(1, 0.6, hookOut);
        const a = 1 - hookOut;
        glass(c, g, PC.x, PC.y, w, h, { a, light: prog(t, 1.3, 2.0), sweep: (t - 1.3) / 2.6, col: '#B9C2FF' });
        const kt = prog(t, 1.35, 1.95);
        if (kt > 0) {
          const e = ease.outCubic(kt);
          c.save(); c.globalAlpha = e * a; if (kt < 1) { c.filter = `blur(${(1 - e) * 8}px)`; MOTION.fast = true; }
          c.font = font(NUM(700), 66 * pulse); c.fillStyle = TXT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
          c.fillText('$100', PC.x, PC.y + 3 + (1 - e) * 14); c.restore();
        }
        ripple(c, t, T6, PC.x, PC.y, 70, 420, 'rgba(185,194,255,0.8)', 3, 1.1);
      }
    }

    // ------------------------------------------------------------ the six pills: born from the $100 pill, then they dock on the leaderboard
    const u = this.day(t);
    const dockE = ease.inOutCubic(prog(t, TR - 0.55, TR + 0.35));
    // b42: the drop — the race freezes, everyone but the winner steps back (the reveal grows from here)
    const rv = ease.outCubic(prog(t, this.TE - 0.04, this.TE + 0.4));
    const dim = (id: string) => (id === WINNER ? 1 : 1 - 0.72 * rv);
    const sl = this.slots(t), slP = this.slots(t - 0.12);
    const vel = (id: string) => (t > TR + 0.4 ? (sl[id]! - slP[id]!) / 0.12 : 0);      // slots per second (− = climbing)
    const drawOrder = [...ORDER6].sort((p, q) => vel(q) - vel(p));                  // the climber last (on top)
    if (t >= T6 + 0.15) {
      drawOrder.forEach((id) => {
        const i = ORDER6.indexOf(id);
        const a = this.A.find((q) => q.id === id)!;
        const t0 = T6 + 0.18 + i * 0.5 * this.plan.P;
        const k = ease.outCubic(prog(t, t0, t0 + 0.75));
        if (k <= 0) return;
        const gp = GRID(i);
        // a slight arc on the way out of the parent
        const ax = lerp(PC.x, gp.x, k), ay = lerp(PC.y, gp.y, k) - Math.sin(Math.PI * k) * 40;
        const w0 = lerp(160, 420, k), h0 = lerp(60, 112, k);
        const rx = PX, ry = SLOT(sl[id]!);
        const vv = vel(id), up = clamp(-vv / 2.2), down = clamp(vv / 2.2);
        const cx = lerp(ax, rx, dockE) - 30 * ease.outSine(up), cy = lerp(ay, ry, dockE);
        const w = lerp(w0, PW, dockE) * (1 - 0.05 * down + 0.03 * up), h = lerp(h0, PH, dockE) * (1 - 0.05 * down + 0.03 * up);
        const lead = t > TR ? clamp(1 - Math.abs(sl[id]!) * 2) * prog(t, TR + 1, TR + 1.6) : 0;
        this.pill(c, g, a, cx, cy, w, h, t > TR ? this.val(a, u) : 100, { a: k * (1 - 0.25 * down) * dim(id), light: lead > 0.01 ? lead : prog(t, t0 + 0.2, t0 + 0.7) * (1 - dockE) * 0.8, sweep: (t - t0) / 2.4 + i * 0.17, lead });
        ripple(c, t, t0 + 0.45, gp.x, gp.y, 40, 210, rgba(a.col, 0.8), 1, 0.7);
      });
    }

    // ------------------------------------------------------------ the race chart
    if (t >= TR - 0.4) {
      const showA = ease.outCubic(prog(t, TR - 0.4, TR + 0.4));
      const [lo, hi] = this.range(u);
      // the x domain grows with the race (smooth max of today and 40 days): early on a few weeks fill the width, later the whole
      // year compresses behind heads that ride the right edge
      const dom = Math.hypot(u, 40);
      const X = (day: number) => XL + (day / dom) * (XR - XL);
      const Y = (v: number) => YB - ((v - lo) / (hi - lo)) * (YB - YT);
      // guides: the $100 line (dashed), faint price lines every 10/25/50 by span
      const span = hi - lo, step = span > 120 ? 50 : span > 60 ? 25 : 10;
      c.save(); c.globalAlpha = showA;
      for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
        if (Math.abs(v - 100) < 0.01) continue;
        const y = Y(v), ea = smoothstep(YT - 10, YT + 40, y) * (1 - smoothstep(YB - 40, YB + 10, y));
        if (ea <= 0) continue;
        c.strokeStyle = `rgba(255,255,255,${0.05 * ea})`; c.lineWidth = 1; c.beginPath(); c.moveTo(XL, y); c.lineTo(XR, y); c.stroke();
        c.font = font(NUM(500), 20); c.fillStyle = `rgba(169,165,156,${0.55 * ea})`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.direction = 'ltr';
        c.fillText(`$${v}`, XL - 14, y);
      }
      const y100 = Y(100);
      c.setLineDash([3, 7]); c.strokeStyle = 'rgba(243,241,236,0.32)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(XL, y100); c.lineTo(XR, y100); c.stroke(); c.setLineDash([]);
      c.font = font(NUM(600), 21); c.fillStyle = 'rgba(243,241,236,0.75)'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.direction = 'ltr';
      c.fillText('$100', XL - 14, y100);
      // the month axis: ticks, the year's progress line
      const axY = YB + 46;
      c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 2; c.beginPath(); c.moveTo(XL, axY); c.lineTo(XR, axY); c.stroke();
      c.strokeStyle = 'rgba(243,241,236,0.55)'; c.beginPath(); c.moveTo(XL, axY); c.lineTo(X(u), axY); c.stroke();
      for (let m = 0; m < 12; m++) {
        if (MDAY[m]! > u + 0.5) continue;
        const x = X(MDAY[m]!), past = true;
        c.fillStyle = past ? 'rgba(243,241,236,0.7)' : 'rgba(243,241,236,0.18)';
        c.beginPath(); c.arc(x, axY, past ? 3 : 2.2, 0, TAU); c.fill();
        c.font = font(NUM(500), 19); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = past ? 'rgba(169,165,156,0.85)' : 'rgba(119,115,107,0.5)';
        c.fillText(String(m + 1), x, axY + 30);
      }
      c.restore();

      // the ribbons, one per market, from the shared point to today
      const iu = Math.floor(u);
      for (const a of this.A) {
        const hx = X(u), hy = Y(this.val(a, u));
        // the drawn ribbon: a 3-day centred average (closes are noisy; the reference ribbons are silk), through quadratic
        // midpoints; its last stretch blends back to the exact close so the head and the pill agree
        const sm = (k: number) => { const v = a.v; const q = (j: number) => v[clamp(j, 0, iu)]!; return k >= iu - 2 ? lerp((q(k - 1) + q(k) + q(k + 1)) / 3, q(k), (k - (iu - 3)) / 3) : (q(k - 1) + q(k) + q(k + 1)) / 3; };
        const path = (cc: CanvasRenderingContext2D) => {
          cc.beginPath(); cc.moveTo(X(0), Y(a.v[0]!));
          let px = X(0), py = Y(a.v[0]!);
          for (let k = 1; k <= iu; k++) { const x = X(k), y = Y(sm(k)); cc.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); px = x; py = y; }
          cc.quadraticCurveTo(px, py, hx, hy);
        };
        const lg = c.createLinearGradient(XL, 0, Math.max(XL + 1, hx), 0);
        lg.addColorStop(0, rgba(a.col, 0.12)); lg.addColorStop(0.6, rgba(a.col, 0.55)); lg.addColorStop(1, rgba(a.col, 1));
        c.save(); c.globalAlpha = showA * dim(a.id); path(c); c.strokeStyle = lg; c.lineWidth = 3.2; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); c.restore();
        g.save(); g.globalAlpha = 0.5 * showA * dim(a.id) * (a.id === WINNER ? 1 + 0.8 * rv : 1); path(g); g.strokeStyle = lg; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke(); g.restore();
      }
      // leader lines to the leaderboard, the heads on top
      for (const a of this.A) {
        const hx = X(u), hy = Y(this.val(a, u)), py = SLOT(sl[a.id]!), px = PX - PW / 2 - 6;
        c.save(); c.globalAlpha = 0.42 * showA * dockE * dim(a.id); c.strokeStyle = a.col; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(hx + 8, hy); c.bezierCurveTo(hx + (px - hx) * 0.55, hy, hx + (px - hx) * 0.45, py, px, py); c.stroke(); c.restore();
        if (a.id === WINNER) ripple(c, t, this.TE, hx, hy, 10, 300, rgba(a.col, 0.95), 3, 1.2);
        c.save(); c.globalAlpha = showA * dim(a.id); c.fillStyle = a.col; c.beginPath(); c.arc(hx, hy, 6.5, 0, TAU); c.fill();
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(hx, hy, 2.6, 0, TAU); c.fill(); c.restore();
        g.save(); g.globalAlpha = showA * dim(a.id); const rg = g.createRadialGradient(hx, hy, 0, hx, hy, 26); rg.addColorStop(0, rgba(a.col, 0.9)); rg.addColorStop(1, rgba(a.col, 0)); g.fillStyle = rg; g.fillRect(hx - 26, hy - 26, 52, 52); g.restore();
      }
      // three real moments, called out where they happened
      const EV: [string, number, string][] = [['XAUUSD', 27, AR ? 'الذهب يتصدّر' : 'Gold leads'], ['WTI', 118, AR ? 'قمّة النفط' : 'Oil peaks'], ['BTCUSD', 338, AR ? 'قاع بيتكوين' : 'Bitcoin bottoms']];
      for (const [id, dd, txt] of EV) {
        const a = this.A.find((q) => q.id === id)!;
        const tEv = this.tOfDay(dd);
        const k = prog(t, tEv, tEv + 0.35) * (1 - prog(t, tEv + 1.45, tEv + 1.8));
        if (k <= 0) continue;
        const e = ease.outCubic(prog(t, tEv, tEv + 0.35));
        const x = X(dd), y = Y(a.v[dd]!), up = id !== 'BTCUSD';
        const s = `${txt}  ${money(a.v[dd]!)}`;
        const tw = mixed(c, s, -9999, -9999, 25, 700, TXT, 0) + 34;
        const left = x - 26 - tw > XL - 60;                      // room on the left (the past) → the label sits there
        const cx = left ? x - 26 - tw / 2 : x + 26 + tw / 2;
        const cy = clamp(y + (up ? -40 : 40), YT - 20, YB + 10) + (1 - e) * (up ? 12 : -12);
        c.save(); c.globalAlpha = k; c.strokeStyle = rgba(a.col, 0.75); c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + (left ? -7 : 7), y + (up ? -7 : 7)); c.lineTo(left ? cx + tw / 2 - 6 : cx - tw / 2 + 6, cy + (up ? 14 : -14)); c.stroke(); c.restore();
        glass(c, g, cx, cy, tw, 46, { a: k, light: 1, sweep: (t - tEv) / 1.6, col: a.col });
        mixed(c, s, cx, cy, 25, 700, TXT, k, 'center', 600);
        ripple(c, t, tEv, x, y, 8, 70, rgba(a.col, 0.9), 2, 0.8);
      }
      // the month pill
      const m = Math.min(11, MDAY.findLastIndex((d0) => u >= d0));
      const mA = ease.outCubic(prog(t, TR, TR + 0.5));
      if (mA > 0) {
        const my = 400;
        glass(c, g, 540, my, 380, 84, { a: mA, light: 1, sweep: (t - TR) / 2.2, col: '#C9CFFF' });
        const tm = this.tOfDay(MDAY[m]!), km = m === 0 ? 1 : prog(t, tm, tm + 0.28);
        c.save(); rr(c, 540 - 186, my - 40, 372, 80, 40); c.clip();
        if (km < 1 && m > 0) mixed(c, `${MONTHS[m - 1]} 2026`, 540, my - 48 * ease.outCubic(km), 38, 700, TXT, mA * (1 - km), 'center', 600);
        mixed(c, `${MONTHS[m]} 2026`, 540, my + 48 * (1 - ease.outCubic(km)), 38, 700, TXT, mA * km, 'center', 600);
        c.restore();
      }
    }

    // ------------------------------------------------------------ captions + the small lockup
    for (const cp of this.plan.caps) {
      if (t < cp.t0 || t > cp.t1 + 0.01) continue;
      const out1 = 1 - prog(t, cp.t1 - 0.16, cp.t1);
      const t2 = cp.t2 ?? cp.t0 + 0.25;
      if (!cp.l2) rise(c, cp.l1, W / 2, 392, t, cp.t0, { size: 64, wt: 700, col: TXT, alpha: out1, maxW: W - 150 });
      else {
        rise(c, cp.l1, W / 2, 342, t, cp.t0, { size: 56, wt: 600, col: TXT2, alpha: out1, maxW: W - 160 });
        rise(c, cp.l2, W / 2, 428, t, t2, { size: 68, wt: 700, col: TXT, alpha: out1, maxW: W - 130 });
      }
    }
    // the source line under the race (small, honest)
    {
      const fa = prog(t, TR + 0.4, TR + 1.0) * (1 - prog(t, this.TE - 0.3, this.TE));
      if (fa > 0) mixed(c, AR ? 'أسعار إغلاق يومية حقيقية · 2026' : 'Real daily closes · 2026', (XL + PX + PW / 2) / 2, YB + 128, 26, 500, TXT3, fa, 'center', 500);
    }
    const la = 0.8 * ease.outCubic(prog(t, 0.5, 1.2));
    if (la > 0) { c.save(); c.translate(W / 2 - 110, 150); drawLockup(c, this.logo, 220, { alpha: la, vCol: '#92C720', lCol: TXT }); c.restore(); }

    comp.draw(renderer, G.upload(), out, { mode: 'add', tint: [1.5, 1.5, 1.5] });
    comp.draw(renderer, U.upload(), out);
    return { bloom: 0.7, bloomThreshold: 0.75, bloomRadius: 0.8, vignette: 0.42, grain: 0.022, ca: 0.25, fade: prog(t, this.plan.duration - 0.6, this.plan.duration) };
  }

  /** Film time at which the race reaches day d (inverse of day()). */
  tOfDay(d: number) {
    let a = this.TR, b = this.TE;
    for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (this.day(m) < d) a = m; else b = m; }
    return (a + b) / 2;
  }
}
