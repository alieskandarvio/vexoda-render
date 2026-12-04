// THUMB — «حرّك إبهامك على الإيقاع» (Ali 12-04, after the «Move your thumb to the beat» Pinterest reel: a black intro with
// a line-drawn thumb that flips on every beat, then one hard cut per beat, then the logo). For VEXODA the cuts are the markets:
// each beat is one market on the app's native chart (#111110 field, #10b981 / #ef4444 candles, Geist axis, lime price tag),
// drawn from VEXODA's own 1-hour candles; three app screens close it, then the lockup. Music only (Mixkit 235 «Try Me», 136 BPM).
//   beats 0–7    the thumb (lime line art) flips up ↔ left on every beat; «حرّك / إبهامك / على الإيقاع»
//   beats 8–21   14 markets, one per beat — name, symbol, last price, 24 h change, the last 48 hourly candles
//   beats 22–27  three app screens, two beats each: today's gold analysis (drawn, real levels) · the wallet · home
//   beats 28–    the lockup, «كل الأسواق. في تطبيق واحد.», vexoda.com, the risk line
// Everything is a pure function of t; the cuts sit exactly on the beat grid (k · P).
import type * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { FSPass, Layer2D, W, H } from '../engine/gl';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog, pulse, MOTION } from '../engine/util';
import { loadLogo, drawLockup, type Logo } from './_vx';

const LANG = 'en' as 'ar' | 'en';
const AR = LANG === 'ar';
const P = 0.44118;                                     // one beat (136 BPM)
const B0 = 8, NM = 14, B1 = B0 + NM, B2 = B1 + 6;      // the drop · the app screens · the end card
const INK = '#0D0D0C', FIELD_C = '#111110', UP = '#10b981', DN = '#ef4444', LIME = '#92C720', TXT = '#F3F1EC', TXT2 = '#A9A59C', AX = '#77736B';
const RISK = AR ? 'التداول ينطوي على مخاطر عالية، وقد تخسر رأس مالك.' : 'Trading involves high risk, and you may lose your capital.';
const T = AR
  ? { l1: 'حرّك', l2: 'إبهامك', l3: 'على الإيقاع', s: ['تحليل يومي لكل سوق', 'محفظة واحدة لكل حساباتك', 'كل صفقاتك في مكان واحد'],
      e1: 'كل الأسواق.', e2: 'في تطبيق واحد.', card: 'تحليل اليوم · الذهب', bias: { bull: 'صاعد ▲', bear: 'هابط ▼', neutral: 'محايد' } as Record<string, string>,
      foot: 'من تحليل VEXODA اليومي', h1: '1H', d24: '24H' }
  : { l1: 'Move your', l2: 'THUMB', l3: 'to the beat', s: ['Daily analysis for every market', 'One wallet for all your accounts', 'All your trades in one place'],
      e1: 'Every market.', e2: 'One app.', card: "Today's analysis · Gold", bias: { bull: 'Bullish ▲', bear: 'Bearish ▼', neutral: 'Neutral' } as Record<string, string>,
      foot: "From VEXODA's daily analysis", h1: '1H', d24: '24H' };
const DF = (wt: number) => (AR ? `CairoV@${wt}` : `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`);

const FIELD = /* glsl */ `
uniform float t; uniform float lift;
void main() {
  vec2 p = vUv - 0.5;
  vec3 c = vec3(0.0060, 0.0060, 0.0056) * (1.0 + lift);           // #111110 (linear)
  c *= 1.0 - 0.45 * smoothstep(0.30, 0.85, length(p * vec2(1.0, 0.62)));
  fragColor = vec4(c, 1.0);
}`;

type Mk = { sym: string; ar: string; en: string; lab: string; dec: number; price: number; chg: number; c: number[][] };
type Data = { markets: Mk[]; an: { pivots: Record<string, number>; bias: string; price: number; c: number[][] } };
const h01 = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const fmt = (v: number, d: number) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

export default class Thumb extends Scene {
  bg = new FSPass(FIELD, { t: { value: 0 }, lift: { value: 0 } });
  ui = new Layer2D();
  logo!: Logo; d!: Data; img: Record<string, HTMLImageElement> = {};

  override async init() {
    this.logo = await loadLogo();
    this.d = await (await fetch('thumb.json')).json();
    const load = async (s: string) => { const m = new Image(); m.src = `img/${s}.jpg`; await m.decode(); return m; };
    for (const k of ['home', 'wallet']) this.img[k] = await load(`${k}-${LANG}`);
  }

  // ---------------------------------------------------------------- the intro: the thumb flips on every beat
  intro(c: CanvasRenderingContext2D, t: number) {
    const k = Math.floor(t / P), u = t - k * P;
    // the pose snaps in 0.1 s on each beat: even beats up, odd beats sideways
    const from = k % 2 ? 0 : 1, to = k % 2 ? 1 : 0, s = ease.outBack(prog(u, 0, 0.11));
    const pose = k === 0 ? lerp(1, 0, ease.outBack(prog(t, 0.0, 0.12))) : lerp(from, to, s);
    const ang = lerp(-1.66, -2.98, pose);                            // up ↔ pointing left
    const bx = 790, by = 1640, L = 380;
    const dir = [Math.cos(ang), Math.sin(ang)], nrm = [-dir[1]!, dir[0]!];
    const a = ease.outCubic(prog(t, 0, 0.3)), out = ease.inCubic(prog(t, B0 * P - 0.08, B0 * P));
    // the thumb tapers from the knuckle (72) to the tip (58); +n is the side facing the curled fingers
    const wAt = (s_: number) => lerp(72, 58, clamp(s_ / L));
    const P0 = (sx: number, along: number) => [bx + dir[0]! * along + nrm[0]! * sx, by + dir[1]! * along + nrm[1]! * sx];
    c.save(); c.globalAlpha = a * (1 - out);
    c.strokeStyle = LIME; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round'; c.shadowColor = 'rgba(146,199,32,0.55)'; c.shadowBlur = 22;
    const tipW = wAt(L - 58), tc = P0(0, L - tipW);
    // the finger side runs from the curled index finger up the thumb, round the tip, down the palm side
    const [f0x, f0y] = P0(wAt(60), 60), [f1x, f1y] = P0(tipW, L - tipW), [p1x, p1y] = P0(-tipW, L - tipW), [p0x, p0y] = P0(-wAt(40), 40);
    c.beginPath();
    c.moveTo(W + 40, by + 70);
    c.bezierCurveTo(1000, by + 40, f0x! + 90 * nrm[0]! + 60 * dir[0]!, f0y! + 90 * nrm[1]! + 60 * dir[1]!, f0x!, f0y!);   // the index finger's top edge into the thumb
    c.lineTo(f1x!, f1y!);
    c.arc(tc[0]!, tc[1]!, tipW, ang + Math.PI / 2, ang - Math.PI / 2, true);
    c.lineTo(p0x!, p0y!);
    c.bezierCurveTo(p0x! - 70 * nrm[0]! - 80 * dir[0]!, p0y! - 70 * nrm[1]! - 80 * dir[1]!, bx - 140, H - 120, bx - 120, H + 40);   // the palm's edge, off the bottom
    c.stroke();
    // the nail: a rounded U on the back of the tip, open towards the knuckle
    c.save(); c.translate(...(P0(-tipW * 0.12, L - tipW * 1.25) as [number, number])); c.rotate(ang);
    const nl = tipW * 1.45, nw = tipW * 0.62; c.lineWidth = 6;
    c.beginPath(); c.moveTo(-nl / 2, -nw); c.lineTo(nl / 2 - nw, -nw); c.arc(nl / 2 - nw, 0, nw, -Math.PI / 2, Math.PI / 2); c.lineTo(-nl / 2, nw); c.stroke(); c.restore();
    // the knuckle crease of the curled finger, and the thumb's own joint crease
    c.lineWidth = 7;
    c.beginPath(); c.moveTo(W + 40, by + 210); c.bezierCurveTo(1010, by + 180, 950, by + 150, 905, by + 160); c.stroke();
    const [k0x, k0y] = P0(wAt(150) * 0.55, 150), [k1x, k1y] = P0(-wAt(150) * 0.15, 158);
    c.lineWidth = 5; c.beginPath(); c.moveTo(k0x!, k0y!); c.quadraticCurveTo((k0x! + k1x!) / 2 - 8 * dir[0]!, (k0y! + k1y!) / 2 - 8 * dir[1]!, k1x!, k1y!); c.stroke();
    c.restore();
    // a tap ring where the thumb lands on each beat
    if (k > 0 && k < B0) {
      const r = prog(u, 0.02, 0.32), tip = P0(0, L - 10);
      c.save(); c.globalAlpha = (1 - r) * 0.8 * (1 - out); c.strokeStyle = LIME; c.lineWidth = 4; c.beginPath(); c.arc(tip[0]!, tip[1]!, 30 + 70 * ease.outCubic(r), 0, Math.PI * 2); c.stroke(); c.restore();
    }
    // the title, top start (right in Arabic, left in English)
    const x = AR ? W - 110 : 110;
    c.save(); c.globalAlpha = 1 - out; c.textAlign = AR ? 'right' : 'left'; c.direction = AR ? 'rtl' : 'ltr'; c.textBaseline = 'alphabetic'; c.fillStyle = TXT;
    const tk = (i: number) => ease.outCubic(prog(t, 0.05 + i * 0.12, 0.3 + i * 0.12));
    c.globalAlpha = tk(0) * (1 - out); c.font = font(DF(700), AR ? 64 : 52); c.fillText(T.l1, x, 380);
    c.globalAlpha = tk(1) * (1 - out); c.font = font(DF(900), AR ? 190 : 150); c.fillText(T.l2, x, AR ? 560 : 535);
    // the big word pulses a touch on every beat
    c.globalAlpha = tk(2) * (1 - out); c.font = font(DF(600), AR ? 60 : 46); c.fillStyle = LIME; c.fillText(T.l3, x, AR ? 715 : 630);
    c.restore();
    MOTION.fast = true;
  }

  // ---------------------------------------------------------------- one market on the native chart
  market(c: CanvasRenderingContext2D, t: number, i: number, t0: number) {
    const m = this.d.markets[i]!, u = t - t0;
    // stop-motion: every cut its own small camera (tilt, zoom, offset), a slow push-in inside the beat
    const rot = (h01(i * 3.1) - 0.5) * 0.035, sc = 1.0 + 0.05 * h01(i * 7.7) + 0.02 * (u / P), ox = (h01(i * 5.3) - 0.5) * 40, oy = (h01(i * 9.9) - 0.5) * 30;
    c.save(); c.translate(W / 2 + ox, H / 2 + oy); c.rotate(rot); c.scale(sc, sc); c.translate(-W / 2, -H / 2);
    const X0 = 70, X1 = 860, Y0 = 860, Y1 = 1500;
    const C = m.c, n = C.length, lo = Math.min(...C.map((k) => k[2]!)), hi = Math.max(...C.map((k) => k[1]!)), pad = (hi - lo) * 0.08;
    const yOf = (v: number) => lerp(Y1, Y0, (v - (lo - pad)) / (hi - lo + 2 * pad)), pitch = (X1 - X0) / (n + 2), xOf = (k: number) => X0 + (k + 0.5) * pitch;
    // grid + the price axis (native style)
    c.font = font('Geist-400', 24); c.textBaseline = 'middle'; c.direction = 'ltr'; c.textAlign = 'left';
    for (let g = 0; g <= 4; g++) {
      const v = lerp(lo - pad, hi + pad, g / 4), y = yOf(v);
      c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X0 - 20, y); c.lineTo(X1 + 10, y); c.stroke();
      c.fillStyle = AX; c.fillText(fmt(v, m.dec > 3 ? 4 : m.dec), X1 + 24, y);
    }
    // the candles draw in fast from the left (the first 0.16 s of the beat)
    const shown = n * ease.outCubic(prog(u, 0, 0.16));
    for (let k = 0; k < Math.min(n, Math.ceil(shown)); k++) {
      const [o, h, l, cl] = C[k]!, up = cl! >= o!, x = xOf(k);
      c.globalAlpha = clamp(shown - k); c.strokeStyle = up ? UP : DN; c.fillStyle = c.strokeStyle; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x, yOf(h!)); c.lineTo(x, yOf(l!)); c.stroke();
      const a = yOf(Math.max(o!, cl!)), b = yOf(Math.min(o!, cl!)); c.beginPath(); c.roundRect(x - pitch * 0.34, a, pitch * 0.68, Math.max(3, b - a), 3); c.fill();
    }
    c.globalAlpha = 1;
    // the last price: the blue line + the lime tag on the axis
    const yP = yOf(m.price);
    c.strokeStyle = 'rgba(59,130,246,0.85)'; c.lineWidth = 2.5; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(X0 - 20, yP); c.lineTo(X1 + 10, yP); c.stroke(); c.setLineDash([]);
    c.font = font('Geist-600', 26); const tw = c.measureText(fmt(m.price, m.dec)).width;
    c.fillStyle = LIME; c.beginPath(); c.roundRect(X1 + 12, yP - 24, tw + 28, 48, 10); c.fill();
    c.fillStyle = '#141414'; c.textAlign = 'left'; c.fillText(fmt(m.price, m.dec), X1 + 26, yP + 1);
    // the header: the name (big), the symbol and timeframe, the price and its 24 h change
    const xs = AR ? W - 90 : 90, al: CanvasTextAlign = AR ? 'right' : 'left';
    c.textBaseline = 'alphabetic';
    c.font = font(DF(900), AR ? 132 : 104); c.direction = AR ? 'rtl' : 'ltr'; c.textAlign = al; c.fillStyle = TXT;
    let nm = AR ? m.ar : m.en; let fs = AR ? 132 : 104;
    while (c.measureText(nm).width > W - 180 && fs > 60) { fs -= 4; c.font = font(DF(900), fs); }
    c.fillText(nm, xs, 470);
    c.font = font('Artegra-700', 40); c.direction = 'ltr'; c.fillStyle = TXT2;
    const lab = `${m.lab}  ·  ${T.h1}`; c.textAlign = al; c.fillText(lab, xs, 545);
    c.font = font('Geist-600', 112); c.fillStyle = TXT; c.fillText(fmt(m.price, m.dec), xs, 690);
    const up = m.chg >= 0, pill = `${up ? '▲' : '▼'} ${up ? '+' : '−'}${Math.abs(m.chg).toFixed(2)}%  ${T.d24}`;
    c.font = font('Geist-600', 38); const pw = c.measureText(pill).width + 44, px = AR ? xs - pw : xs;
    c.fillStyle = up ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)'; c.beginPath(); c.roundRect(px, 728, pw, 62, 31); c.fill();
    c.fillStyle = up ? UP : DN; c.textAlign = 'left'; c.fillText(pill, px + 22, 772);
    c.restore();
    // the brand, small and steady at the top (outside the camera move)
    const lw = 220, lh = lw * (this.logo.H / this.logo.W);
    c.save(); c.globalAlpha = 0.9; c.translate(W / 2 - lw / 2, 200 - lh / 2); drawLockup(c, this.logo, lw, { vCol: LIME, lCol: TXT }); c.restore();
    // the market counter, bottom (outside the safe zone of the app's buttons)
    c.save(); c.font = font('Geist-500', 30); c.fillStyle = 'rgba(243,241,236,0.45)'; c.textAlign = 'center'; c.direction = 'ltr';
    c.fillText(`${String(i + 1).padStart(2, '0')} / ${NM}`, W / 2, 1580); c.restore();
    if (u < 0.2) MOTION.fast = true;
  }

  // ---------------------------------------------------------------- a phone with an app screen
  phone(c: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
    c.save(); c.translate(cx - w / 2, cy - h / 2);
    c.save(); c.shadowColor = 'rgba(146,199,32,0.30)'; c.shadowBlur = 60; c.fillStyle = '#050505'; c.beginPath(); c.roundRect(0, 0, w, h, 78); c.fill(); c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.14)'; c.lineWidth = 3; c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 3, 77); c.stroke();
    c.save(); c.beginPath(); c.roundRect(16, 16, w - 32, h - 32, 64); c.clip(); c.translate(16, 16); draw(c, w - 32, h - 32); c.restore();
    c.fillStyle = '#050505'; c.beginPath(); c.roundRect(w / 2 - 78, 34, 156, 44, 22); c.fill();
    c.restore();
  }
  app(c: CanvasRenderingContext2D, t: number, j: number, t0: number) {
    const u = t - t0, k = ease.outCubic(prog(u, 0, 0.22));
    const pw = 600, ph = 1226, cy = 1130 + (1 - k) * 60;
    // the caption above
    c.save(); c.globalAlpha = k; let fs = AR ? 72 : 56; c.font = font(DF(800), fs); c.direction = AR ? 'rtl' : 'ltr'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = TXT;
    while (c.measureText(T.s[j]!).width > W - 180 && fs > 30) { fs -= 2; c.font = font(DF(800), fs); }   // the English lines run longer
    c.fillText(T.s[j]!, W / 2, 400); c.restore();
    c.save(); c.globalAlpha = clamp(k * 1.3);
    this.phone(c, W / 2, cy, pw, ph, (cc, w, h) => {
      if (j === 0) { this.analysis(cc, w, h, u); return; }
      const im = this.img[j === 1 ? 'wallet' : 'home']!, s = Math.max(w / im.width, h / im.height);
      cc.drawImage(im, (w - im.width * s) / 2, 0, im.width * s, im.height * s);
    });
    c.restore();
    if (u < 0.3) MOTION.fast = true;
  }
  // today's gold analysis, drawn the way the app shows it (the real levels for today)
  analysis(c: CanvasRenderingContext2D, w: number, h: number, u: number) {
    const A = this.d.an, Pv = A.pivots;
    c.fillStyle = '#0F1216'; c.fillRect(0, 0, w, h);
    c.direction = AR ? 'rtl' : 'ltr'; c.textAlign = AR ? 'right' : 'left'; c.textBaseline = 'middle';
    const xs = AR ? w - 40 : 40;
    c.fillStyle = TXT; c.font = font(DF(800), AR ? 40 : 32); c.fillText(T.card, xs, 150);
    const bias = T.bias[A.bias] ?? T.bias.neutral!, bcol = A.bias === 'bull' ? '#2DBFA8' : A.bias === 'bear' ? '#F0715A' : '#E8B83A';
    c.font = font(DF(800), AR ? 28 : 24); const bw = c.measureText(bias).width + 40, bx = AR ? xs - bw : xs;
    c.fillStyle = bcol; c.beginPath(); c.roundRect(bx, 186, bw, 50, 25); c.fill(); c.fillStyle = '#0F1216'; c.textAlign = 'center'; c.fillText(bias, bx + bw / 2, 212);
    const C = A.c, lv = [Pv.s1!, Pv.pp!, Pv.r1!], lo = Math.min(...C.map((k) => k[2]!), ...lv) - 15, hi = Math.max(...C.map((k) => k[1]!), ...lv) + 15;
    const Y = (v: number) => lerp(h - 250, 300, (v - lo) / (hi - lo)), pitch = (w - 190) / C.length;
    ([['R1', Pv.r1!, '#F0715A'], ['P', Pv.pp!, '#E8B83A'], ['S1', Pv.s1!, '#2DBFA8']] as [string, number, string][]).forEach(([tg, v, col], i) => {
      const k = ease.outCubic(prog(u, 0.12 + i * 0.07, 0.4 + i * 0.07)); if (k <= 0) return;
      c.save(); c.globalAlpha = k; c.strokeStyle = col; c.lineWidth = 3; c.setLineDash(tg === 'P' ? [] : [12, 9]); c.beginPath(); c.moveTo(20, Y(v)); c.lineTo(lerp(20, w - 170, k), Y(v)); c.stroke(); c.setLineDash([]);
      c.fillStyle = col; c.beginPath(); c.roundRect(w - 166, Y(v) - 22, 150, 44, 10); c.fill(); c.fillStyle = '#0F1216'; c.font = font('Geist-600', 22); c.textAlign = 'center'; c.direction = 'ltr';
      c.fillText(`${tg} ${v.toFixed(2)}`, w - 91, Y(v) + 1); c.restore();
    });
    C.forEach((k, i) => {
      const x = 30 + (i + 0.5) * pitch, up = k[3]! >= k[0]!; c.strokeStyle = up ? UP : DN; c.fillStyle = c.strokeStyle; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(x, Y(k[1]!)); c.lineTo(x, Y(k[2]!)); c.stroke();
      const a = Y(Math.max(k[0]!, k[3]!)), b = Y(Math.min(k[0]!, k[3]!)); c.fillRect(x - pitch * 0.3, a, pitch * 0.6, Math.max(3, b - a));
    });
    c.direction = AR ? 'rtl' : 'ltr'; c.textAlign = 'center'; c.font = font(DF(600), AR ? 24 : 20); c.fillStyle = 'rgba(233,236,239,0.55)'; c.fillText(T.foot, w / 2, h - 120);
  }

  // ---------------------------------------------------------------- the end card
  end(c: CanvasRenderingContext2D, t: number, t0: number) {
    const vx = t0 + 0.05, k = prog(t, vx, vx + 0.9);
    const lw = 700, Lg = this.logo, lh = lw * (Lg.H / Lg.W);
    c.save(); c.translate(W / 2 - lw / 2, H / 2 - lh / 2 - 160 + (1 - ease.outCubic(prog(t, vx, vx + 0.5))) * 24);
    drawLockup(c, Lg, lw, { vk: [ease.outCubic(prog(t, vx, vx + 0.3)), ease.outCubic(prog(t, vx + 0.1, vx + 0.4))], lk: [0, 1, 2, 3, 4].map((i) => prog(t, vx + 0.15 + i * 0.06, vx + 0.45 + i * 0.06)), vCol: LIME, lCol: TXT });
    c.restore();
    const a1 = ease.outCubic(prog(t, t0 + P * 2, t0 + P * 2 + 0.25)), a2 = ease.outCubic(prog(t, t0 + P * 3, t0 + P * 3 + 0.25));
    c.save(); c.direction = AR ? 'rtl' : 'ltr'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.globalAlpha = a1; c.font = font(DF(800), AR ? 84 : 66); c.fillStyle = TXT; c.fillText(T.e1, W / 2, H / 2 + 60 + (1 - a1) * 16);
    c.globalAlpha = a2; c.font = font(DF(900), AR ? 96 : 76); c.fillStyle = LIME; c.fillText(T.e2, W / 2, H / 2 + 175 + (1 - a2) * 16);
    const k2 = ease.outCubic(prog(t, t0 + P * 4, t0 + P * 4 + 0.3));
    c.globalAlpha = k2 * 0.85; c.font = font('Artegra-600', 36); c.direction = 'ltr'; c.fillStyle = TXT; c.fillText('vexoda.com', W / 2, H / 2 + 280);
    c.globalAlpha = k2 * 0.55; c.font = font(DF(500), AR ? 30 : 24); c.direction = AR ? 'rtl' : 'ltr'; c.fillText(RISK, W / 2, H - 330);
    c.restore();
    if (k < 1 || k2 < 1) MOTION.fast = true;
  }

  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t; const U = this.ui; U.clear(); const c = U.ctx;
    const k = Math.floor(t / P + 1e-6);
    if (k < B0) this.intro(c, t);
    else if (k < B1) this.market(c, t, k - B0, k * P);
    else if (k < B2) { const j = Math.floor((k - B1) / 2); this.app(c, t, j, (B1 + j * 2) * P); }
    else this.end(c, t, B2 * P);
    const bu = this.bg.u; bu.t!.value = t; bu.lift!.value = k >= B0 && k < B1 ? 0.25 : 0;
    this.bg.render(renderer, out); comp.draw(renderer, U.upload(), out);
    // a flash of chromatic aberration on every cut after the drop, a stronger one on the drop itself
    const onCut = k >= B0 ? pulse(t, k * P, 0.07) : 0, drop = pulse(t, B0 * P, 0.16);
    return { flat: 1, bloom: 0.12, halation: 0, ca: 0.06 + 0.5 * onCut + 1.2 * drop, grain: 0.018, vignette: 0.05, zoom: 1 + 0.01 * onCut + 0.03 * drop, zblur: 0.25 * onCut, fade: 0 };
  }
}
