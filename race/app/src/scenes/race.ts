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
type AppRow = { id: string; label: string; sub: string; price: string; chg: number; spark: number[] };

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
    // the app: a dark disc, a black rounded tile with a hairline, a white drop
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#262626'; c.fill();
    c.beginPath(); c.roundRect(x - r * 0.6, y - r * 0.6, r * 1.2, r * 1.2, r * 0.24); c.fillStyle = '#050505'; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = Math.max(1, r * 0.035); c.stroke();
    const s = r * 0.36, yy = y + r * 0.02;
    c.beginPath(); c.moveTo(x, yy - s * 1.1);
    c.bezierCurveTo(x + s * 0.2, yy - s * 0.66, x + s * 0.74, yy - s * 0.04, x + s * 0.74, yy + s * 0.34);
    c.arc(x, yy + s * 0.34, s * 0.74, 0, Math.PI, false);
    c.bezierCurveTo(x - s * 0.74, yy - s * 0.04, x - s * 0.2, yy - s * 0.66, x, yy - s * 1.1);
    c.closePath(); c.fillStyle = '#FFFFFF'; c.fill();
  } else if (id === 'USTEC') {
    // the app: a dark disc, a blue rounded tile, «100»
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#262626'; c.fill();
    c.beginPath(); c.roundRect(x - r * 0.64, y - r * 0.64, r * 1.28, r * 1.28, r * 0.12); c.fillStyle = '#1590C4'; c.fill();
    c.fillStyle = '#FFFFFF'; c.font = font('Artegra-700', r * 0.5); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
    c.fillText('100', x, y + r * 0.03);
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
  rr(c, x, y, w, h, r); c.fillStyle = `rgba(20,20,21,${Math.min(0.97, 0.86 * (o.fill ?? 1))})`; c.fill();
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
const PX = AR ? 806 : 792, PW = AR ? 300 : 334, PH = 86;   // English names are wider (Artegra Extended)         // the leaderboard column (pill centre x, width, height) — clear of the reel's right-hand buttons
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
  rows: AppRow[] = [];

  override async init() {
    this.logo = await loadLogo();
    this.plan = await (await fetch('data/race-plan.json')).json();
    const d = await (await fetch('data/race.json')).json();
    this.A = d.assets; this.N = d.days;
    this.rows = (await (await fetch('data/app-rows.json')).json()).rows;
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
  /**
   * The chart's y range at race day u. The data is known ahead, so the camera anticipates: a raised-cosine-weighted mean of the
   * running extremes over the NEXT 16 days. The running min only falls and the running max only rises, so this mean always
   * contains every value drawn so far (no ribbon ever leaves the band — the trial's lagging window let ETH's February crash
   * run 300 px below it) and it eases in before a crash instead of after.
   */
  range(u: number): [number, number] {
    let lo = 0, hi = 0, wsum = 0; const n = 17;
    for (let s = 0; s < n; s++) {
      const w = 0.5 - 0.5 * Math.cos((Math.PI * 2 * (s + 0.5)) / n);
      const uu = clamp(u + (16 * s) / (n - 1), 0, this.N), i = Math.floor(uu), j = Math.min(i + 1, this.N), f = uu - i;
      lo += w * lerp(this.runLo[i]!, this.runLo[j]!, f); hi += w * lerp(this.runHi[i]!, this.runHi[j]!, f); wsum += w;
    }
    lo /= wsum; hi /= wsum;
    const iu = Math.floor(clamp(u, 0, this.N)), ju = Math.min(iu + 1, this.N);
    lo = Math.min(lo, this.runLo[ju]!); hi = Math.max(hi, this.runHi[ju]!);      // belt and braces at the head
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
    // a raised-cosine-weighted mean of the rank over the last 0.6 s, densely sampled: a swap becomes an ease-in-out glide
    // (12 box samples made a 12-step staircase that doubled the pills under motion blur)
    const out: Record<string, number> = {}; const n = 60; let ws = 0;
    for (const a of this.A) out[a.id] = 0;
    for (let s = 0; s < n; s++) {
      const w = 0.5 - 0.5 * Math.cos((Math.PI * 2 * (s + 0.5)) / n); ws += w;
      const r = this.rank(this.day(t - 0.6 + (0.6 * (s + 0.5)) / n));
      for (const a of this.A) out[a.id]! += w * r[a.id]!;
    }
    for (const a of this.A) out[a.id]! /= ws;
    // before the first race day: the order the pills docked in
    const dock = prog(t, this.TR + 0.35, this.TR + 0.9);
    for (const a of this.A) out[a.id] = lerp(ORDER6.indexOf(a.id), out[a.id]!, ease.inOutCubic(dock));
    return out;
  }

  /** One market pill (race or grid size): icon at the reading start, name, then the value at the far end. */
  pill(c: CanvasRenderingContext2D, g: CanvasRenderingContext2D | null, a: Asset, cx: number, cy: number, w: number, h: number, value: number, o: { a?: number; light?: number; sweep?: number; lead?: number; name?: number; noGlass?: boolean }) {
    const al = o.a ?? 1; if (al <= 0.001) return;
    if (!o.noGlass) glass(c, g, cx, cy, w, h, { a: al, light: o.light ?? 0, sweep: o.sweep ?? 0, col: a.col, fill: 1.13 });
    const d = h * 0.6, pad = h * 0.2;
    const ix = AR ? cx + w / 2 - pad - d / 2 : cx - w / 2 + pad + d / 2;
    c.save(); c.globalAlpha *= al; icon(c, a.id, ix, cy, d, this.gold); c.restore();
    const nx = AR ? ix - d / 2 - h * 0.16 : ix + d / 2 + h * 0.16;
    const vx = AR ? cx - w / 2 + pad * 1.1 : cx + w / 2 - pad * 1.1;
    const vs = money(value);
    c.save(); c.font = font(NUM(600), h * 0.3); const vw = c.measureText(vs).width; c.restore();
    // the name fits the room between the icon and the figure (Artegra Extended is wide: «Ethereum» ran into «$64»)
    const nm = AR ? a.ar : a.en, room = w - 2 * pad - d - h * 0.16 - vw * 1.07 - h * 0.28;
    // English: one size for all six, fitted to the widest name (no pill with a smaller «Ethereum» than its neighbours)
    let ns = h * 0.34; const nw = mixed(c, AR ? nm : 'Ethereum', 0, 0, ns, 700, TXT, 0);
    if (nw > room && room > 0) ns *= room / nw;
    mixed(c, nm, nx, cy - h * 0.02, ns, 700, TXT, al * (o.name ?? 1), 'start');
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
    const uq = this.day(Math.round(t * 60) / 60);                 // the day the figures show: one per frame
    const dockE = ease.inOutCubic(prog(t, TR - 0.55, TR + 0.35));
    // b42: the drop — the race freezes, everyone but the winner steps back (the reveal grows from here)
    const rv = ease.outCubic(prog(t, this.TE - 0.04, this.TE + 0.4));
    const dim = (id: string) => (id === WINNER ? 1 : 1 - 0.72 * rv);
    const full = this.plan.duration > this.TE + 2;                  // the trial cut stops on the drop
    const raceOut = full ? ease.inOutCubic(prog(t, this.TE + 0.35, this.TE + 0.95)) : 0;
    const sl = this.slots(t), slP = this.slots(t - 0.12);
    const vel = (id: string) => (t > TR + 0.4 ? (sl[id]! - slP[id]!) / 0.12 : 0);      // slots per second (− = climbing)
    const born = (id: string) => prog(t, T6 + 0.18 + ORDER6.indexOf(id) * 0.5 * this.plan.P, T6 + 0.93 + ORDER6.indexOf(id) * 0.5 * this.plan.P);
    // the climber last (on top); while they are born, the newborn first (behind the ones already settled)
    const drawOrder = [...ORDER6].sort((p, q) => vel(q) - vel(p) || born(p) - born(q));
    if (t >= T6 + 0.15 && raceOut < 1) {
      drawOrder.forEach((id) => {
        if (full && id === WINNER && t > this.TE + 0.25) return;      // the card takes over from here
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
        const cx = lerp(ax, rx, dockE), cy = lerp(ay, ry, dockE);
        const w = lerp(w0, PW, dockE), h = lerp(h0, PH, dockE);
        const lead = t > TR ? clamp(1 - Math.abs(sl[id]!) * 2) * prog(t, TR + 1, TR + 1.6) : 0;
        this.pill(c, g, a, cx, cy, w, h, t > TR ? this.val(a, uq) : 100, { a: k * dim(id) * (1 - raceOut), light: lead > 0.01 ? lead : prog(t, t0 + 0.2, t0 + 0.7) * (1 - dockE) * 0.8, sweep: (t - t0) / 2.4 + i * 0.17, lead });
        ripple(c, t, t0 + 0.45, gp.x, gp.y, 40, 210, rgba(a.col, 0.8), 1, 0.7);
      });
    }

    // ------------------------------------------------------------ the race chart
    if (t >= TR - 0.4 && raceOut < 1) {
      const showA = ease.outCubic(prog(t, TR - 0.4, TR + 0.4)) * (1 - raceOut);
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
        const k = prog(t, tEv, tEv + 0.35) * (1 - prog(t, tEv + 1.45, tEv + 1.8)) * (1 - raceOut);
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
      const mA = ease.outCubic(prog(t, TR, TR + 0.5)) * (full ? 1 - prog(t, this.TE + 0.12, this.TE + 0.45) : 1);   // clears before the reveal caption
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

    if (full && t > this.TE + 0.2) this.reveal(c, g, t);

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
    const la = 0.8 * ease.outCubic(prog(t, 0.5, 1.2)) * (1 - prog(t, this.B(58) - 0.2, this.B(58) + 0.2));
    if (la > 0) { c.save(); c.translate(W / 2 - 110, 150); drawLockup(c, this.logo, 220, { alpha: la, vCol: '#92C720', lCol: TXT }); c.restore(); }

    comp.draw(renderer, G.upload(), out, { mode: 'add', tint: [1.5, 1.5, 1.5] });
    comp.draw(renderer, U.upload(), out);
    return { bloom: 0.7, bloomThreshold: 0.75, bloomRadius: 0.8, vignette: 0.42, grain: 0.022, ca: 0.25, fade: prog(t, this.plan.duration - 0.6, this.plan.duration) };
  }

  /**
   * b42 → b62: the winner pill flies out of the leaderboard and opens into a card ($100 → $132.94, the big blurred figure behind
   * it, ripple rings); at b48 the card settles as row 1 of the final table and the other five land under it; at b54 a phone
   * draws itself round the table and the rows become the app's own watchlist rows (the same six, in the same order); at b58 the
   * lockup and the line «الأداء السابق لا يضمن النتائج المستقبلية».
   */
  reveal(c: CanvasRenderingContext2D, g: CanvasRenderingContext2D, t: number) {
    const TE = this.TE, TT = this.B(48), TP = this.B(54), TL = this.B(58), N = this.N;
    const fin = [...this.A].sort((p, q) => q.v[N]! - p.v[N]!);            // the final order (= the app watchlist's order)
    const pct = (a: Asset) => a.v[N]! - 100;
    const pctS = (a: Asset) => `${pct(a) >= 0 ? '+' : '−'}${Math.abs(pct(a)).toFixed(1)}%`;
    const usd = (v: number) => `$${v.toFixed(2)}`;
    const win = fin[0]!;
    type R = { x: number; y: number; w: number; h: number; r: number };
    const lr = (p: R, q: R, k: number): R => ({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), w: lerp(p.w, q.w, k), h: lerp(p.h, q.h, k), r: lerp(p.r, q.r, k) });
    // geometry
    const PILL: R = { x: PX, y: SLOT(0), w: PW, h: PH, r: PH / 2 };
    const CARD: R = { x: 540, y: 990, w: 800, h: 620, r: 64 };
    const TROW = (i: number): R => ({ x: 540, y: 650 + i * 134, w: 880, h: 112, r: 56 });
    // the phone (only its upper part is seen; it runs off the bottom into the dark)
    const PH0 = { x: 540, top: 560, w: 640, r: 84 }, SCR = (PH0.w - 28) / 375;          // screen px per app pt
    const sx = PH0.x - PH0.w / 2 + 14, stop = PH0.top + 14;
    const AROW = (i: number): R => ({ x: 540, y: stop + 238 + i * 64 * SCR + 32 * SCR, w: PH0.w - 28, h: 64 * SCR, r: 0 });
    const kc = ease.inOutCubic(prog(t, TE + 0.25, TE + 0.95));       // pill → card
    const kt = ease.inOutCubic(prog(t, TT - 0.1, TT + 0.6));         // card → row 1
    const kp = ease.inOutCubic(prog(t, TP - 0.05, TP + 0.75));       // table → the app
    const out = ease.inOutCubic(prog(t, TL - 0.2, TL + 0.35));       // everything leaves for the lockup
    const outY = 260 * out;
    if (out >= 1) { this.lockup(c, g, t, TL); return; }

    // ---- the big blurred figure behind the card (p933)
    const bA = prog(t, TE + 0.6, TE + 1.1) * (1 - prog(t, TT - 0.2, TT + 0.3));
    if (bA > 0) {
      c.save(); c.globalAlpha = 0.1 * bA; c.filter = 'blur(18px)'; MOTION.fast = true;
      c.font = font(NUM(800), 430); c.fillStyle = rgba(win.col, 1); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
      c.fillText(String(Math.round(win.v[N]!)), 540, CARD.y + 20 + (1 - bA) * 40); c.restore();
    }

    // ---- the table rows 2–6 (behind row 1 while it lands), then every row → the app row
    const rowContent = (a: Asset, i: number, R0: R, al: number) => {
      if (al <= 0.001) return;
      const pad = 34, d = 64;
      const rx = AR ? R0.x + R0.w / 2 - pad : R0.x - R0.w / 2 + pad;
      mixed(c, String(i + 1), rx + (AR ? -8 : 8), R0.y, 32, 600, i === 0 ? TXT : TXT3, al, 'start', 600);
      const ix = AR ? rx - 46 - d / 2 : rx + 46 + d / 2;
      c.save(); c.globalAlpha *= al; icon(c, a.id, ix, R0.y, d, this.gold); c.restore();
      mixed(c, AR ? a.ar : a.en, AR ? ix - d / 2 - 20 : ix + d / 2 + 20, R0.y - 1, 36, 700, TXT, al, 'start');
      // the far end: the % pill, then the dollars
      const ps = pctS(a), up = pct(a) >= 0;
      c.save(); c.font = font(NUM(600), 25); const pw = c.measureText(ps).width + 30; c.restore();
      const ex = AR ? R0.x - R0.w / 2 + pad : R0.x + R0.w / 2 - pad;
      const pcx = AR ? ex + pw / 2 : ex - pw / 2;
      c.save(); c.globalAlpha *= al; rr(c, pcx - pw / 2, R0.y - 21, pw, 42, 12); c.fillStyle = up ? 'rgba(23,201,100,0.14)' : 'rgba(219,59,62,0.15)'; c.fill(); c.restore();
      mixed(c, ps, pcx, R0.y + 1, 26, 600, up ? POS : NEG, al, 'center', 600);
      const vs = usd(a.v[N]!);
      c.save(); c.font = font(NUM(600), 31); const vw = c.measureText(vs).width; c.restore();
      const vcx = AR ? pcx + pw / 2 + 22 + vw / 2 : pcx - pw / 2 - 22 - vw / 2;
      mixed(c, vs, vcx, R0.y + 1, 33, 600, TXT, al, 'center', 600);
    };
    /** One watchlist row exactly as the app draws it (PositionsPanel MarketItem, Arabic build: icon · label · spark · price). */
    const appRow = (row: AppRow, a: Asset, R0: R, al: number) => {
      if (al <= 0.001) return;
      const s = SCR, x0 = R0.x - R0.w / 2, cy = R0.y;
      const P = (pt: number) => x0 + pt * s;
      c.save(); c.globalAlpha *= al; icon(c, a.id, P(20 + 21), cy, 42 * s, this.gold); c.restore();
      // the Arabic build sets the UI in Cairo and right-aligns «الفوركس» under the label; the English build: Geist, «Forex» flush left
      c.save(); c.globalAlpha *= al; c.fillStyle = TXT; c.font = font(AR ? 'CairoV@600' : 'GeistSans-600', 15 * s); c.textAlign = 'left'; c.textBaseline = 'middle'; c.direction = 'ltr';
      c.fillText(row.label, P(74), cy - 9 * s);
      c.fillStyle = TXT3; c.font = font(AR ? 'CairoV@400' : 'GeistSans-400', 12.5 * s);
      if (AR) { c.textAlign = 'right'; c.direction = 'rtl'; c.fillText(row.sub, P(171), cy + 11.5 * s); }
      else { c.textAlign = 'left'; c.direction = 'ltr'; c.fillText('Forex', P(74), cy + 11.5 * s); }
      // the spark: 64×28 pt, a smooth line + its 12 % fill
      const sp = row.spark, lo = Math.min(...sp), hi = Math.max(...sp), col = row.chg >= 0 ? POS : NEG;
      const X = (k: number) => P(183) + (k / (sp.length - 1)) * 64 * s, Y = (v: number) => cy + 14 * s - ((v - lo) / Math.max(1e-9, hi - lo)) * 26 * s;
      const line = () => { c.beginPath(); c.moveTo(X(0), Y(sp[0]!)); for (let k = 1; k < sp.length; k++) { const xm = (X(k - 1) + X(k)) / 2; c.bezierCurveTo(xm, Y(sp[k - 1]!), xm, Y(sp[k]!), X(k), Y(sp[k]!)); } };
      line(); c.lineTo(X(sp.length - 1), cy + 14 * s); c.lineTo(X(0), cy + 14 * s); c.closePath(); c.fillStyle = rgba(col, 0.12); c.fill();
      line(); c.strokeStyle = col; c.lineWidth = 1.7 * s; c.lineJoin = 'round'; c.stroke();
      // the price block (right edge 355 pt): price over the change pill
      c.font = font('Artegra-500', 15 * s); c.fillStyle = TXT; c.textAlign = 'right'; c.direction = 'ltr'; c.fillText(row.price, P(355), cy - 10 * s);
      const cs = `${row.chg >= 0 ? '+' : '−'}${Math.abs(row.chg).toFixed(2)}%`;
      c.font = font('Artegra-600', 11.5 * s); const cw = c.measureText(cs).width + 14 * s;
      rr(c, P(355) - cw, cy + 3 * s, cw, 19 * s, 8 * s); c.fillStyle = row.chg >= 0 ? 'rgba(23,201,100,0.13)' : 'rgba(219,59,62,0.14)'; c.fill();
      c.fillStyle = col; c.textAlign = 'center'; c.fillText(cs, P(355) - cw / 2, cy + 13 * s);
      c.restore();
    };

    c.save(); c.translate(0, outY); c.globalAlpha *= 1 - out;
    // the phone: drawn on round the table at b54
    const phA = prog(t, TP + 0.05, TP + 0.55);
    if (phA > 0) {
      const top = PH0.top, x0 = PH0.x - PH0.w / 2;
      const fadeG = c.createLinearGradient(0, 1380, 0, 1760);
      fadeG.addColorStop(0, 'rgba(0,0,0,0)'); fadeG.addColorStop(1, 'rgba(0,0,0,1)');
      c.save(); c.globalAlpha *= phA;
      c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 60; c.shadowOffsetY = 24;
      rr(c, x0, top, PH0.w, 1500, PH0.r); c.fillStyle = '#0A0A0A'; c.fill(); c.shadowColor = 'transparent';
      c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 2; c.stroke();
      rr(c, x0 + 14, top + 14, PH0.w - 28, 1480, PH0.r - 14); c.fillStyle = '#111110'; c.fill();
      // the island
      rr(c, PH0.x - 62, top + 32, 124, 36, 18); c.fillStyle = '#000'; c.fill();
      c.restore();
      // its border light, travelling once round as it draws on
      const L = prog(t, TP, TP + 0.3) * (1 - prog(t, TP + 1.2, TP + 1.8));
      if (L > 0) {
        const cg = g.createConicGradient((t - TP) * 2.4, PH0.x, top + 700);
        cg.addColorStop(0, 'rgba(201,207,255,0)'); cg.addColorStop(0.08, 'rgba(201,207,255,0.9)'); cg.addColorStop(0.16, 'rgba(201,207,255,0)'); cg.addColorStop(1, 'rgba(201,207,255,0)');
        g.save(); g.globalAlpha = L * (1 - out); g.translate(0, outY); rr(g, x0, top, PH0.w, 1500, PH0.r); g.strokeStyle = cg; g.lineWidth = 6; g.stroke(); g.restore();
      }
      // the app's own header inside: the logo, the section line «الأسواق · تعديل»
      const hA = prog(t, TP + 0.35, TP + 0.75);
      if (hA > 0) {
        c.save(); c.translate(sx + 20 * SCR, stop + 92); drawLockup(c, this.logo, 92 * SCR, { alpha: hA, vCol: '#92C720', lCol: TXT }); c.restore();
        c.save(); c.globalAlpha *= hA; c.textBaseline = 'middle';
        c.font = font(AR ? 'CairoV@400' : 'GeistSans-400', 12.5 * SCR); c.fillStyle = TXT3; c.textAlign = 'left'; c.direction = AR ? 'rtl' : 'ltr'; c.fillText(AR ? 'الأسواق' : 'Markets', sx + 20 * SCR, stop + 190);
        c.font = font(AR ? 'CairoV@600' : 'GeistSans-600', 12.5 * SCR); c.fillStyle = '#B7E36E'; c.textAlign = 'right'; c.fillText(AR ? 'تعديل' : 'Edit', sx + PH0.w - 28 - 20 * SCR, stop + 190);
        c.restore();
      }
    }
    fin.forEach((a, i) => {
      const row = this.rows.find((q) => q.id === a.id)!;
      let R0: R, glassA = 1, cA = 0;
      if (i === 0) {
        R0 = kt > 0 ? lr(CARD, TROW(0), kt) : lr(PILL, CARD, kc);
        cA = smoothstep(0.5, 0.92, kt);
      } else {
        const ti = TT + 0.28 + i * 0.09;
        const ki = ease.outCubic(prog(t, ti, ti + 0.5));
        if (ki <= 0) return;
        const T0 = TROW(i); R0 = { ...T0, y: T0.y + (1 - ki) * 46 }; glassA = ki; cA = ki;
      }
      if (kp > 0) { R0 = lr(R0, AROW(i), kp); }
      const gA = glassA * (1 - smoothstep(0.35, 0.8, kp));
      glass(c, g, R0.x, R0.y, R0.w, R0.h, { a: gA, r: R0.r, light: i === 0 ? 1 - kp : 0, sweep: (t - TE) / 2.2, col: a.col });
      rowContent(a, i, R0, cA * (1 - smoothstep(0.0, 0.4, kp)));
      if (i === 0 && kt === 0) {
        // the pill's own content rides the first stretch of the flight and fades (no hard cut at the hand-over)
        const fa = 1 - prog(t, TE + 0.28, TE + 0.55);
        if (fa > 0) this.pill(c, g, a, R0.x, R0.y, Math.min(R0.w, PW * 1.25), Math.min(R0.h, PH * 1.25), a.v[N]!, { a: fa, noGlass: true });
      }
      appRow(row, a, R0, smoothstep(0.5, 0.95, kp));
      if (i > 0) ripple(c, t, TT + 0.28 + i * 0.09 + 0.3, R0.x + (AR ? R0.w / 2 - 80 : -R0.w / 2 + 80), R0.y, 10, 90, rgba(a.col, 0.7), 1, 0.6);
    });
    // the card's own content while it is a card
    const cA = prog(t, TE + 0.75, TE + 1.05) * (1 - smoothstep(0, 0.45, kt));      // shrinks with the card as it becomes row 1
    if (cA > 0) {
      const R0 = kt > 0 ? lr(CARD, TROW(0), kt) : lr(PILL, CARD, kc), cy = R0.y;
      const cs = kt > 0 ? R0.h / CARD.h : 1;
      c.save(); c.translate(R0.x, cy); c.scale(cs, cs); c.translate(-R0.x, -cy);
      c.save(); c.globalAlpha *= cA; icon(c, win.id, R0.x, cy - 184, 128, this.gold); c.restore();
      mixed(c, AR ? `${win.ar} · WTI` : `${win.en} · WTI`, R0.x, cy - 78, 46, 800, TXT, cA, 'center', 700);
      const kn = ease.outCubic(prog(Math.round(t * 60) / 60, TE + 1.0, TE + 2.2));   // one figure per frame (no ghosted digits)
      const v = lerp(100, win.v[N]!, kn);
      c.save(); c.globalAlpha *= cA; c.font = font(NUM(700), 128); c.fillStyle = TXT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
      c.fillText(usd(v), R0.x, cy + 50); c.restore();
      mixed(c, AR ? 'من 100 دولار' : 'from $100', R0.x, cy + 132, 30, 500, TXT3, cA, 'center', 500);
      // the % pill pops when the count lands
      const kq = prog(t, TE + 2.1, TE + 2.45);
      if (kq > 0) {
        const sc = ease.outBack(kq, 2.2), ps = pctS(win);
        c.save(); c.globalAlpha *= cA * clamp(kq * 3); c.translate(R0.x, cy + 212); c.scale(sc, sc);
        c.font = font(NUM(600), 36); const pw = c.measureText(ps).width + 44;
        rr(c, -pw / 2, -30, pw, 60, 18); c.fillStyle = 'rgba(23,201,100,0.16)'; c.fill();
        c.fillStyle = POS; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillText(ps, 0, 2); c.restore();
        ripple(c, t, TE + 2.1, R0.x, cy + 212, 40, 260, 'rgba(23,201,100,0.8)', 2, 0.9);
      }
      ripple(c, t, TE + 0.95, R0.x, cy, R0.h * 0.5, R0.h * 0.95, rgba(win.col, 0.75), 2, 1.1);
      c.restore();
    }
    // the date under the table
    const nA = prog(t, TT + 0.7, TT + 1.1) * (1 - prog(t, TP - 0.2, TP + 0.1));
    if (nA > 0) mixed(c, AR ? 'من 1 يناير حتى 11 ديسمبر 2026 · أسعار إغلاق يومية حقيقية' : '1 January – 11 December 2026 · real daily closes', 540, TROW(5).y + 118, 26, 500, TXT3, nA, 'center', 500);
    c.restore();
    if (out > 0) this.lockup(c, g, t, TL);
  }

  /** The closing lockup (b58): the brand, large, its border light once round; the past-performance line. */
  lockup(c: CanvasRenderingContext2D, g: CanvasRenderingContext2D, t: number, TL: number) {
    const k = ease.outCubic(prog(t, TL + 0.2, TL + 0.85));
    if (k <= 0) return;
    const w = 600, sc = lerp(0.92, 1, k);
    c.save(); c.translate(540, 900); c.scale(sc, sc); c.translate(-w / 2, -w * this.logo.H / this.logo.W / 2);
    if (k < 1) { c.filter = `blur(${(1 - k) * 12}px)`; MOTION.fast = true; }
    drawLockup(c, this.logo, w, { alpha: k, vCol: '#92C720', lCol: TXT }); c.restore();
    mixed(c, AR ? 'الأداء السابق لا يضمن النتائج المستقبلية' : 'Past performance does not guarantee future results', 540, 1210, 27, 500, TXT3, prog(t, TL + 0.8, TL + 1.3), 'center', 500);
  }

  /** Film time at which the race reaches day d (inverse of day()). */
  tOfDay(d: number) {
    let a = this.TR, b = this.TE;
    for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (this.day(m) < d) a = m; else b = m; }
    return (a + b) / 2;
  }
}
