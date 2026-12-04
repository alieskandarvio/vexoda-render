// AYA — «قناة آية الخاصة مجانًا حتى نهاية العام» (Ali 12-04, after two Pinterest reels: «2026 is 24.66% completed» — a glowing
// year over a calendar that folds into a month bar — and «Today → In a year» — a stick figure pushing a heavy red block that
// rounds into a rolling green ball). For VEXODA: the year almost over, trading alone vs with a plan and a mentor, Aya, her
// November gold signals exactly as her channel's monthly results card published them (100 signals, 54 won, 46 lost, net
// +2,636.1 pips), five real winning signals drawn on VEXODA's own candles, the free channel until December 31, how to ask.
// Female voiceover (Gemini TTS «Sulafat»); the words of each line arrive as they are said.
//   SH0 lines 0–1  «2026» glows; December fills up to the publish day, the days left light up to the 31st; the card folds
//                  into the year bar (92.6 %) — «فهل ستُنهيه كما بدأته؟»
//   SH1 lines 2–3  the figure pushes the red block (alone) · with the plan it rounds and turns lime, then rolls away
//   SH2 line 4     Aya: her photo in a lime ring, her name, her handle
//   SH3 line 5     November: +2,636 pips counts up · 100 / 54 / 46 · net pips per day
//   SH4 line 6     five winning signals, one card each (side, pips, date, VIP or public, the real candles, entry → target)
//   SH5 line 7     her private channel unlocks — «مجّانًا» — until December 31
//   SH6 line 8     how: the VEXODA app → @aya → message her
//   END            the lockup, «ابدأ عامك الجديد بخطّة.», vexoda.com, the risk lines
import type * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { FSPass, Layer2D, W, H } from '../engine/gl';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog, pulse, MOTION } from '../engine/util';
import { loadLogo, drawLockup, type Logo } from './_vx';
import type { Line, Word } from '../engine/lyrics';

const LANG = 'en' as 'ar' | 'en';
const AR = LANG === 'ar';
const FIELD_C = '#111110', TXT = '#F3F1EC', TXT2 = '#A9A59C', DIM = '#55534E', LIME = '#92C720', UP = '#10b981', DN = '#ef4444', RED = '#E5484D';
const RISK = AR ? 'التداول ينطوي على مخاطر عالية، وقد تخسر رأس مالك.' : 'Trading involves high risk, and you may lose your capital.';
const PAST = AR ? 'النتائج السابقة لا تضمن النتائج المستقبلية.' : 'Past results do not guarantee future results.';
// the words each event keys to (Arabic: the word contains it; English: the bare word is it)
const K = AR
  ? { end: 'ينتهي', plan: 'خط', mentor: 'ومرشد', step: 'بخطو', easy: 'أسهل', aya: 'آية', pass: 'تجاوز', pips: 'نقطة', free: 'مج', dec: 'ديسمبر', d31: 'الحادي', msg: 'راسل', app: 'VEXODA', start: 'وابدأ', heavy: 'ثقيل', alone: 'وحد', net: 'صافي', nov: 'نوفمبر', num: 'ألف' }
  : { end: 'over', plan: 'plan', mentor: 'mentor', step: 'step', easy: 'easier', aya: 'aya', pass: 'more', pips: 'pips', free: 'free', dec: 'december', d31: 'december', msg: 'message', app: 'vexoda', start: 'start', heavy: 'heavy', alone: 'alone', net: 'netted', nov: 'november', num: 'two' };
const T = AR
  ? { month: 'ديسمبر', wd: ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'], gone: 'انقضى من العام', left: (n: number) => `بقي ${n} يومًا`, alone: 'وحدك', withPlan: 'مع خطّة ومرشدة',
      name: 'آية', role: 'مرشدة في أكاديمية VEXODA', head: 'توصيات آية على الذهب · نوفمبر 2026', unit: 'نقطة صافية', sig: (n: number) => `${n} توصية`, won: (n: number) => `${n} رابحة`,
      lost: (n: number) => `${n} خاسرة`, perDay: 'صافي النقاط في كل يوم', foot: 'من كرت النتائج الشهري في قناة آية · النقطة = حركة 0.1 في سعر الذهب',
      buy: 'شراء', sell: 'بيع', vip: 'VIP', pub: 'القناة العامة', gold: 'الذهب', pipsW: 'نقطة', hit: 'أصابت الهدف', day: (d: number) => `${d} نوفمبر`, entry: 'الدخول', target: 'الهدف',
      chan: 'القناة الخاصة', freeBig: 'مجّانًا', until: 'حتى 31 ديسمبر', step1: 'تطبيق VEXODA', step2: 'ابحث عن \u2066@aya\u2069', step3: 'راسِلها واحصل على اشتراكك', tag1: 'ابدأ عامك الجديد', tag2: 'بخطّة.' }
  : { month: 'DECEMBER', wd: ['S', 'M', 'T', 'W', 'T', 'F', 'S'], gone: 'of the year is gone', left: (n: number) => `${n} days left`, alone: 'ALONE', withPlan: 'WITH A PLAN & A MENTOR',
      name: 'Aya', role: 'Mentor · VEXODA Academy', head: "Aya's gold signals · November 2026", unit: 'net pips', sig: (n: number) => `${n} signals`, won: (n: number) => `${n} won`,
      lost: (n: number) => `${n} lost`, perDay: 'net pips per day', foot: "From the monthly results card in Aya's channel · 1 pip = a 0.1 move in gold",
      buy: 'BUY', sell: 'SELL', vip: 'VIP', pub: 'Public channel', gold: 'Gold', pipsW: 'pips', hit: 'Target hit', day: (d: number) => `Nov ${d}`, entry: 'Entry', target: 'Target',
      chan: 'Private channel', freeBig: 'FREE', until: 'Until December 31', step1: 'The VEXODA app', step2: 'Find @aya', step3: 'Message her to get access', tag1: 'Start your new year', tag2: 'with a plan.' };
const DF = (wt: number) => (AR ? `CairoV@${wt}` : `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`);
const NUM = (wt: number) => `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`;
const norm = (w: string) => w.replace(/[ً-ْـ]/g, '');
const is = (w: string, q: string) => (AR ? norm(w).includes(q) : w.toLowerCase().replace(/[^a-z']/g, '') === q.toLowerCase());
const h01 = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const fmt = (v: number, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

// the field: near black, a soft lime glow that each shot places (the reference's neon light behind the year)
const FIELD = /* glsl */ `
uniform float t; uniform float glow; uniform vec2 gc; uniform float dark;
void main() {
  vec2 p = vec2(vUv.x * ${W}.0, (1.0 - vUv.y) * ${H}.0);
  vec2 q = (p - vec2(${(W / 2).toFixed(1)}, ${(H * 0.5).toFixed(1)})) / vec2(${W.toFixed(1)}, ${H.toFixed(1)});
  vec3 c = vec3(0.0060, 0.0060, 0.0056);                                  // #111110 (linear)
  c *= 1.0 - 0.45 * smoothstep(0.30, 0.85, length(q * vec2(1.0, 0.62)));
  vec2 g = (p - gc) / ${W.toFixed(1)};
  c += vec3(0.040, 0.090, 0.004) * glow * exp(-dot(g, g) * 16.0);          // lime (#92C720, linear-ish), a soft pool of light
  fragColor = vec4(c * (1.0 - dark), 1.0);
}`;

type Pick = { side: string; pips: number; entry: number; exit: number; vip: boolean; status: string; day: number; bar: number; c: number[][]; ei: number; xi: number };
type Data = { pub: number[]; pct: number; left: number; month: { n: number; wins: number; losses: number; net: number; days: number[][] }; picks: Pick[] };

/** Words of a line in wrapped rows; each word arrives on its time (blurred, dim) and brightens to the ink. */
function words(c: CanvasRenderingContext2D, line: Line, t: number, cx: number, cy: number, o: { size?: number; wt?: number; maxW?: number; big?: (w: string) => number; accent?: (w: string) => string | null; lh?: number; alpha?: number; ink?: string } = {}) {
  const size = (o.size ?? 64) * (AR ? 1 : 0.86), sp = size * 0.27, maxW = o.maxW ?? W - 180;
  const ws = line.words.map((w) => {
    const latin = /[A-Za-z0-9]/.test(w.w) && AR, k = o.big?.(w.w) ?? 1, sz = size * k * (latin ? 0.84 : 1);
    const fam = latin ? 'Artegra-800' : DF(k > 1.2 ? 900 : o.wt ?? 800);
    c.font = font(fam, sz); c.direction = AR && !latin ? 'rtl' : 'ltr';
    // a Latin word inside Arabic keeps its trailing «،» / «.» on its left (where the Arabic sentence reads it)
    const disp = latin ? w.w.replace(/^(.*?)([،.…,:؟!]+)$/, '$2$1') : w.w;
    return { w, disp, fam, sz, k, latin, wd: c.measureText(disp).width };
  });
  const rows: (typeof ws)[] = []; let cur: typeof ws = [], cw = 0;
  for (const x of ws) { if (cur.length && cw + sp + x.wd > maxW) { rows.push(cur); cur = []; cw = 0; } cw += (cur.length ? sp : 0) + x.wd; cur.push(x); }
  if (cur.length) rows.push(cur);
  const rh = rows.map((r) => Math.max(...r.map((x) => x.sz)) * (o.lh ?? 1.25));
  let y = cy - rh.reduce((a, b) => a + b, 0) / 2;
  rows.forEach((r, ri) => {
    y += rh[ri]! / 2;
    const tot = r.reduce((a, x) => a + x.wd, 0) + sp * (r.length - 1);
    let x = AR ? cx + tot / 2 : cx - tot / 2;
    for (const it of r) {
      if (AR) x -= it.wd;
      const k = prog(t, it.w.start - 0.08, it.w.start + 0.16), dk = prog(t, it.w.start + 0.04, it.w.start + 0.4);
      if (k > 0) {
        const e = ease.outCubic(k);
        c.save(); c.globalAlpha *= e * (o.alpha ?? 1);
        c.font = font(it.fam, it.sz); c.direction = AR && !it.latin ? 'rtl' : 'ltr'; c.textAlign = 'left'; c.textBaseline = 'middle';
        if (k < 1) { c.filter = `blur(${(1 - e) * 10}px)`; MOTION.fast = true; }
        const acc = o.accent?.(it.w.w);
        c.fillStyle = mixHex(DIM, acc ?? o.ink ?? TXT, ease.inOutSine(dk));
        c.fillText(it.disp, x, y + (1 - e) * 14);
        c.restore();
      }
      x += AR ? -sp : it.wd + sp;
    }
    y += rh[ri]! / 2;
  });
}
function mixHex(a: string, b: string, k: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(lerp(v, pb[i]!, clamp(k))).toString(16).padStart(2, '0')).join('');
}
/** Red → orange → yellow → lime along m (the reference's block warming into a ball). */
function warm(m: number) {
  const st = ['#E5484D', '#F08A24', '#E9C73A', '#92C720'], x = clamp(m) * 3, i = Math.min(2, Math.floor(x));
  return mixHex(st[i]!, st[i + 1]!, x - i);
}
function txt(c: CanvasRenderingContext2D, s: string, x: number, y: number, f: string, size: number, col: string, o: { align?: CanvasTextAlign; dir?: CanvasDirection; base?: CanvasTextBaseline; alpha?: number; maxW?: number } = {}) {
  c.save(); c.globalAlpha *= o.alpha ?? 1; let sz = size; c.font = font(f, sz); c.direction = o.dir ?? (AR ? 'rtl' : 'ltr');
  if (o.maxW) while (c.measureText(s).width > o.maxW && sz > 16) { sz -= 2; c.font = font(f, sz); }
  c.textAlign = o.align ?? 'center'; c.textBaseline = o.base ?? 'middle'; c.fillStyle = col; c.fillText(s, x, y); c.restore();
}
function chip(c: CanvasRenderingContext2D, s: string, cx: number, cy: number, f: string, size: number, o: { fill?: string; stroke?: string; col?: string; padX?: number; h?: number; alpha?: number; dir?: CanvasDirection } = {}) {
  c.save(); c.globalAlpha *= o.alpha ?? 1; c.font = font(f, size); c.direction = o.dir ?? (AR ? 'rtl' : 'ltr');
  const w = c.measureText(s).width + 2 * (o.padX ?? 30), h = o.h ?? size * 1.9;
  c.beginPath(); c.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2);
  if (o.fill) { c.fillStyle = o.fill; c.fill(); }
  if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = 3; c.stroke(); }
  c.fillStyle = o.col ?? TXT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, cx, cy + 1); c.restore();
  return w;
}
/** Two-bone IK: from root a toward target b with bones l1, l2; bend picks the side. Returns the joint. */
function ik(ax: number, ay: number, bx: number, by: number, l1: number, l2: number, bend: number): [number, number] {
  const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01), a = Math.atan2(dy, dx);
  const c1 = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), th = a + bend * Math.acos(c1);
  return [ax + l1 * Math.cos(th), ay + l1 * Math.sin(th)];
}

export default class Aya extends Scene {
  bg = new FSPass(FIELD, { t: { value: 0 }, glow: { value: 0 }, gc: { value: [W / 2, 600] }, dark: { value: 0 } });
  ui = new Layer2D();
  logo!: Logo; d!: Data; img: Record<string, HTMLImageElement> = {};
  L: Line[] = []; C: number[] = [];
  dist: Float32Array = new Float32Array(1); d0 = 0; dStep = 1 / 240;

  override async init() {
    this.logo = await loadLogo();
    this.d = await (await fetch('aya.json')).json();
    const m = new Image(); m.src = 'img/aya.jpg'; await m.decode(); this.img.aya = m;
    this.L = this.ctx.lyrics.lines;
    this.C = this.L.map((l, i) => { const p = this.L[i - 1]; const gap = p ? l.start - p.end : 1; return Math.max(0, l.start - Math.min(0.22, Math.max(0.06, gap * 0.45))); });
    // SH1: the distance the block has travelled (pixels), integrated once from its speed — every frame reads the table
    const a = this.C[2]!, b = this.C[4]!; this.d0 = a;
    const n = Math.ceil((b - a) / this.dStep) + 2; this.dist = new Float32Array(n);
    for (let i = 1; i < n; i++) this.dist[i] = this.dist[i - 1]! + this.speed(a + i * this.dStep) * this.dStep;
  }
  W(li: number, q: string, nth = 0): Word { const l = this.L[li]!; return l.words.filter((w) => is(w.w, q))[nth] ?? l.words[0]!; }
  out(t: number, t1: number) { return prog(t, t1 - 0.2, t1, ease.inCubic); }
  brand(c: CanvasRenderingContext2D, a = 1) {
    const lw = 210, lh = lw * (this.logo.H / this.logo.W);
    c.save(); c.globalAlpha *= 0.9 * a; c.translate(W / 2 - lw / 2, 190 - lh / 2); drawLockup(c, this.logo, lw, { vCol: LIME, lCol: TXT }); c.restore();
  }

  // ---------------------------------------------------------------- SH0 · 2026 is almost over
  sh0(c: CanvasRenderingContext2D, t: number, t1: number) {
    const o = this.out(t, t1), D = this.d, today = D.pub[2]!, l0 = this.L[0]!, l1 = this.L[1]!;
    const endW = this.W(0, K.end), fold = prog(t, l1.start - 0.45, l1.start + 0.25, ease.inOutCubic);
    c.save(); c.globalAlpha = 1 - o;
    // «2026», glowing
    const a0 = ease.outCubic(prog(t, 0.0, 0.55));
    c.save(); c.globalAlpha *= a0; if (a0 < 1) { c.filter = `blur(${(1 - a0) * 16}px)`; MOTION.fast = true; }
    c.font = font('Artegra-900', 220); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
    c.shadowColor = 'rgba(146,199,32,0.85)'; c.shadowBlur = 70; c.fillStyle = LIME; c.fillText('2026', W / 2, 470);
    c.shadowBlur = 18; c.fillStyle = '#C8F26A'; c.fillText('2026', W / 2, 470); c.restore();
    // the card: December, a glass panel, folding into the year bar
    const cx0 = 110, cw = W - 220, cy0 = lerp(660, 840, fold), ch = lerp(560, 96, fold);
    const ca = ease.outCubic(prog(t, 0.15, 0.6));
    c.save(); c.globalAlpha *= ca;
    c.save(); c.shadowColor = 'rgba(146,199,32,0.22)'; c.shadowBlur = 60; c.fillStyle = 'rgba(255,255,255,0.035)'; c.beginPath(); c.roundRect(cx0, cy0, cw, ch, lerp(40, 24, fold)); c.fill(); c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.11)'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(cx0, cy0, cw, ch, lerp(40, 24, fold)); c.stroke();
    if (fold < 1) {
      c.save(); c.globalAlpha *= 1 - clamp(fold * 2.2);
      txt(c, T.month, W / 2, cy0 + 62, DF(700), AR ? 46 : 38, TXT2);
      const gx = cx0 + 40, gw = cw - 80, colW = gw / 7, gy = cy0 + 130, rowH = 76;
      for (let k = 0; k < 7; k++) { const col = AR ? 6 - k : k; txt(c, T.wd[k]!, gx + (col + 0.5) * colW, gy, DF(700), AR ? 28 : 24, TXT2); }
      const first = 2;                                          // 1 December 2026 is a Tuesday
      const sweep0 = endW.start - 0.1, sweep1 = endW.end + 0.25;
      for (let dd = 1; dd <= 31; dd++) {
        const slot = first + dd - 1, r = Math.floor(slot / 7), k = slot % 7, col = AR ? 6 - k : k;
        const x = gx + (col + 0.5) * colW, y = gy + 66 + r * rowH, cs = 58;
        const gone = dd < today, isToday = dd === today;
        const ka = ease.outCubic(prog(t, 0.35 + dd * 0.012, 0.6 + dd * 0.012));
        if (ka <= 0) continue;
        c.save(); c.globalAlpha *= ka;
        let fill = 'rgba(255,255,255,0.04)', ink = TXT, stroke = 'rgba(255,255,255,0.07)';
        if (gone) { const g = prog(t, 0.7 + dd * 0.08, 0.85 + dd * 0.08); fill = `rgba(146,199,32,${0.05 + 0.16 * g})`; ink = mixHex(TXT, '#B9CF83', g); }
        if (isToday) { const g = ease.outBack(prog(t, 1.25, 1.5)); fill = g > 0 ? LIME : fill; ink = g > 0 ? '#141414' : TXT; }
        if (!gone && !isToday) {                                // the days left light up, one after another, to the 31st
          const g = prog(t, lerp(sweep0, sweep1, (dd - today) / (31 - today)) - 0.05, lerp(sweep0, sweep1, (dd - today) / (31 - today)) + 0.15);
          stroke = mixHex('#2A2A28', LIME, g); if (g > 0 && g < 1) MOTION.fast = true;
        }
        c.fillStyle = fill; c.beginPath(); c.roundRect(x - cs / 2, y - cs / 2, cs, cs, 14); c.fill();
        c.strokeStyle = stroke; c.lineWidth = 2; c.stroke();
        txt(c, String(dd), x, y + 1, NUM(isToday ? 800 : 600), 26, ink, { dir: 'ltr' });
        c.restore();
        if (isToday) { const r2 = prog(t, 1.3, 1.85); if (r2 > 0 && r2 < 1) { c.save(); c.globalAlpha *= (1 - r2) * 0.9; c.strokeStyle = LIME; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 34 + 60 * ease.outCubic(r2), 0, Math.PI * 2); c.stroke(); c.restore(); MOTION.fast = true; } }
        if (dd === 31) { const r2 = prog(t, sweep1 - 0.05, sweep1 + 0.55); if (r2 > 0 && r2 < 1) { c.save(); c.globalAlpha *= (1 - r2) * 0.9; c.strokeStyle = LIME; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 34 + 60 * ease.outCubic(r2), 0, Math.PI * 2); c.stroke(); c.restore(); MOTION.fast = true; } }
      }
      c.restore();
    }
    // the year bar: twelve months, filled to the publish day
    if (fold > 0) {
      const fa = clamp(fold * 1.6 - 0.6), bx = cx0 + 14, bw = cw - 28, by = cy0 + 14, bh = ch - 28, seg = bw / 12;
      const fk = ease.outCubic(prog(t, l1.start - 0.05, l1.start + 0.9)), fillTo = (D.pct / 100) * fk;
      c.save(); c.globalAlpha *= fa;
      for (let m = 0; m < 12; m++) {
        const col = AR ? 11 - m : m, x = bx + col * seg, f = clamp(fillTo * 12 - m);
        c.fillStyle = 'rgba(255,255,255,0.05)'; c.beginPath(); c.roundRect(x + 4, by, seg - 8, bh, 10); c.fill();
        if (f > 0) { c.save(); c.shadowColor = 'rgba(146,199,32,0.6)'; c.shadowBlur = 20; c.fillStyle = LIME; const fw = (seg - 8) * f; c.beginPath(); c.roundRect(AR ? x + 4 + (seg - 8) - fw : x + 4, by, fw, bh, 10); c.fill(); c.restore(); }
        if (!AR) txt(c, ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][m]!, x + seg / 2, by - 30, 'Artegra-600', 20, TXT2, { dir: 'ltr' });
        else txt(c, String(m + 1), x + seg / 2, by - 30, NUM(600), 22, TXT2, { dir: 'ltr' });
      }
      if (fk > 0 && fk < 1) MOTION.fast = true;
      // the share of the year gone, and the days left
      const pv = (D.pct * fk).toFixed(1) + '%';
      txt(c, pv, W / 2, cy0 + ch + 130, 'Artegra-900', 120, LIME, { dir: 'ltr' });
      txt(c, T.gone, W / 2, cy0 + ch + 215, DF(700), AR ? 44 : 36, TXT2);
      chip(c, T.left(D.left), W / 2, cy0 + ch + 300, DF(700), AR ? 34 : 28, { stroke: 'rgba(146,199,32,0.7)', col: LIME, alpha: ease.outCubic(prog(t, l1.start + 0.5, l1.start + 0.9)) });
      c.restore();
    }
    c.restore();
    // the words: line 0 under the card, then line 1 in its place
    const sw = prog(t, l1.start - 0.35, l1.start - 0.05);
    if (sw < 1) words(c, l0, t, W / 2, 1420, { size: 66, alpha: 1 - sw, big: (w) => (is(w, K.end) ? 1.25 : 1), accent: (w) => (is(w, K.end) ? LIME : null) });
    words(c, l1, t, W / 2, 1560, { size: 70, wt: 800 });
    c.restore();
    return { glow: 0.9 * a0 * (1 - o), gc: [W / 2, 560] as [number, number] };
  }

  // ---------------------------------------------------------------- SH1 · alone it is a heavy block; with a plan it rolls
  /** The block's speed (px/s) at t: a push on each word of line 2, then faster and faster as it rounds (line 3). */
  speed(t: number) {
    const l2 = this.L[2]!, l3 = this.L[3]!;
    if (t < l3.start - 0.1) return l2.words.reduce((s, w) => s + 70 * Math.max(0, Math.sin(Math.PI * clamp((t - w.start) / 0.45))), 0) + 6;
    return lerp(40, 900, ease.inCubic(this.morph(t)));
  }
  /** How round (and how lime) the block is: steps on «خطّة», «مرشدة», «خطوة بخطوة», «أسهل». */
  morph(t: number) {
    const ev = [this.W(3, K.plan), this.W(3, K.mentor), this.W(3, K.step), this.W(3, K.easy)].map((w) => w.start);
    const lv = [0.34, 0.6, 0.82, 1.0];
    return ev.reduce((m, e, i) => m + (lv[i]! - (i ? lv[i - 1]! : 0)) * ease.inOutCubic(prog(t, e - 0.05, e + 0.55)), 0);
  }
  distAt(t: number) { const i = clamp((t - this.d0) / this.dStep, 0, this.dist.length - 1); const i0 = Math.floor(i); return lerp(this.dist[i0]!, this.dist[Math.min(i0 + 1, this.dist.length - 1)]!, i - i0); }
  sh1(c: CanvasRenderingContext2D, t: number, t0: number, t1: number) {
    const o = this.out(t, t1), l2 = this.L[2]!, l3 = this.L[3]!, m = this.morph(t), dd = this.distAt(t);
    const G = 1190, S = 250, R = lerp(16, S / 2, ease.inOutSine(m)), col = warm(m);
    const easyT = this.W(3, K.easy).start;
    const away = ease.inCubic(prog(t, easyT + 0.35, t1 + 0.1));            // after «أسهل» the ball rolls off on its own
    const bx = W / 2 + 90 + away * 760, by = G - S / 2;
    c.save(); c.globalAlpha = 1 - o;
    // the ground: a lit line and dashes that scroll by (the distance travelled)
    const gl = c.createLinearGradient(60, 0, W - 60, 0); gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(60, G, W - 120, 3);
    c.fillStyle = 'rgba(255,255,255,0.10)';
    for (let k = -2; k < 14; k++) { const x = ((k * 110 - (dd % 110)) + 1100) % 1320 - 110; c.fillRect(x, G + 26, 42, 3); }
    // the glow it casts on the ground
    const ug = c.createRadialGradient(bx, G + 4, 0, bx, G + 4, 260); ug.addColorStop(0, mixHexA(col, 0.38)); ug.addColorStop(1, mixHexA(col, 0));
    c.save(); c.translate(bx, G + 4); c.scale(1, 0.16); c.translate(-bx, -G - 4); c.fillStyle = ug; c.fillRect(bx - 300, G - 300, 600, 600); c.restore();
    // the block → ball: a push wobble while square, rolling once round
    const roll = m > 0.55 ? (dd - this.distAt(Math.max(t0, this.W(3, K.mentor).start))) / (S / 2) * clamp((m - 0.55) / 0.3) : 0;
    const wob = m < 0.4 ? l2.words.reduce((s, w) => s + 0.035 * Math.sin(Math.PI * clamp((t - w.start) / 0.45)), 0) * (1 - m / 0.4) : 0;
    c.save(); c.translate(bx, by); c.rotate(roll + wob);
    c.shadowColor = mixHexA(col, 0.65); c.shadowBlur = 50;
    const bg = c.createLinearGradient(-S / 2, -S / 2, S / 2, S / 2); bg.addColorStop(0, mixHex(col, '#FFFFFF', 0.25)); bg.addColorStop(1, mixHex(col, '#000000', 0.15));
    c.fillStyle = bg; c.beginPath(); c.roundRect(-S / 2, -S / 2, S, S, R); c.fill(); c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.beginPath(); c.ellipse(-S * 0.18, -S * 0.22, S * 0.16, S * 0.08, -0.6, 0, Math.PI * 2); c.fill();   // a sheen
    c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 16; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-S * 0.2, -S * 0.16); c.lineTo(0, S * 0.18); c.lineTo(S * 0.2, -S * 0.16); c.stroke();   // a V on its face: you see it roll
    c.restore();
    if (m > 0 && m < 1) MOTION.fast = true;
    // the figure: pushing hard (alone), jogging behind (with the plan), then a fist up as the ball rolls away
    const jog = clamp((m - 0.5) / 0.4), stopK = ease.outCubic(prog(t, easyT + 0.35, easyT + 0.9));
    const fx = W / 2 + 90 - S / 2 - lerp(150, 175, jog), hipY = G - 158;
    const ph = dd / 38;                                                       // legs follow the ground travelled
    const lean = lerp(lerp(0.95, 0.38, jog), 0.05, stopK);
    const shx = fx + Math.sin(lean) * 140, shy = hipY - Math.cos(lean) * 140;
    c.save(); c.strokeStyle = TXT; c.fillStyle = TXT; c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round';
    c.shadowColor = 'rgba(243,241,236,0.25)'; c.shadowBlur = 12;
    const stride = lerp(46, 70, jog) * (1 - stopK);
    const f1 = [fx - 70 + Math.sin(ph) * stride, G], f2 = [fx + 40 - Math.sin(ph) * stride, G];
    for (const f of [f1, f2]) {
      const lift = Math.max(0, Math.cos(ph + (f === f1 ? 0 : Math.PI))) * 18 * jog * (1 - stopK);
      const kn = ik(fx, hipY, f[0]!, f[1]! - lift, 84, 84, -1);
      c.beginPath(); c.moveTo(fx, hipY); c.lineTo(kn[0], kn[1]); c.lineTo(f[0]!, f[1]! - lift); c.stroke();
    }
    c.beginPath(); c.moveTo(fx, hipY); c.lineTo(shx, shy); c.stroke();                                  // the torso
    const hx = shx + Math.sin(lean) * 52, hy = shy - Math.cos(lean) * 52; c.beginPath(); c.arc(hx, hy, 27, 0, Math.PI * 2); c.fill();
    // arms: on the block's face while pushing; swinging when jogging; one fist up at the end
    const handT: [number, number] = [lerp(W / 2 + 90 - S / 2 + 2, shx + 60 + Math.sin(ph) * 30, jog), lerp(by + 10, shy + 70 - Math.cos(ph) * 20, jog)];
    const handB: [number, number] = [lerp(W / 2 + 90 - S / 2 + 2, shx - 40 - Math.sin(ph) * 30, jog), lerp(by + 60, shy + 80 + Math.cos(ph) * 20, jog)];
    const up: [number, number] = [shx + 30, shy - 120];
    const hA: [number, number] = [lerp(handT[0], up[0], stopK), lerp(handT[1], up[1], stopK)], hB: [number, number] = [lerp(handB[0], shx - 20, stopK), lerp(handB[1], shy + 110, stopK)];
    for (const [h, bend] of [[hA, 1], [hB, 1]] as [[number, number], number][]) { const el = ik(shx, shy, h[0], h[1], 70, 70, bend); c.beginPath(); c.moveTo(shx, shy); c.lineTo(el[0], el[1]); c.lineTo(h[0], h[1]); c.stroke(); }
    c.restore();
    MOTION.fast = true;
    // the words: line 2 then line 3, top
    const s3 = prog(t, l3.start - 0.3, l3.start - 0.05);
    if (s3 < 1) words(c, l2, t, W / 2, 470, { size: 70, alpha: 1 - s3, big: (w) => (is(w, K.heavy) ? 1.3 : 1), accent: (w) => (is(w, K.heavy) || is(w, K.alone) ? RED : null) });
    words(c, l3, t, W / 2, 470, { size: 62, accent: (w) => (is(w, K.plan) || is(w, K.easy) ? LIME : null), big: (w) => (is(w, K.easy) ? 1.3 : 1) });
    c.restore();
    return { glow: 0.35 * (1 - o) * (0.4 + m), gc: [bx, G - 120] as [number, number] };
  }

  // ---------------------------------------------------------------- SH2 · meet Aya
  sh2(c: CanvasRenderingContext2D, t: number, t0: number, t1: number) {
    const o = this.out(t, t1), l = this.L[4]!, aw = this.W(4, K.aya);
    const k = ease.outCubic(prog(t, t0, t0 + 0.6)), ring = ease.inOutCubic(prog(t, t0 + 0.1, aw.start + 0.4));
    const cx = W / 2, cy = 930, r = 300;
    c.save(); c.globalAlpha = 1 - o;
    c.save(); c.globalAlpha *= k; c.translate(cx, cy); const s = lerp(0.9, 1, k) * (1 + 0.015 * prog(t, t0, t1)); c.scale(s, s);
    c.save(); c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.clip(); const im = this.img.aya!; c.drawImage(im, -r, -r, 2 * r, 2 * r); c.restore();
    c.restore();
    if (ring > 0) {
      c.save(); c.strokeStyle = LIME; c.lineWidth = 9; c.lineCap = 'round'; c.shadowColor = 'rgba(146,199,32,0.8)'; c.shadowBlur = 30;
      c.beginPath(); c.arc(cx, cy, r + 22, -Math.PI / 2, -Math.PI / 2 + ring * Math.PI * 2); c.stroke(); c.restore();
      if (ring < 1) MOTION.fast = true;
    }
    if (k < 1) MOTION.fast = true;
    const nk = ease.outCubic(prog(t, aw.start - 0.05, aw.start + 0.35));
    txt(c, T.name, cx, 1340 + (1 - nk) * 20, DF(900), AR ? 120 : 104, TXT, { alpha: nk });
    txt(c, '@aya', cx, 1430, 'Artegra-600', 40, TXT2, { alpha: nk, dir: 'ltr' });
    words(c, l, t, W / 2, 420, { size: 64, accent: (w) => (is(w, K.aya) ? LIME : null) });
    c.restore();
    return { glow: 0.55 * k * (1 - o), gc: [cx, cy] as [number, number] };
  }

  // ---------------------------------------------------------------- SH3 · November: the month as her results card published it
  sh3(c: CanvasRenderingContext2D, t: number, t0: number, t1: number) {
    const o = this.out(t, t1), l = this.L[5]!, M = this.d.month;
    // the counter runs from «صافيَ» and lands as she says the number («ألفين وستّمئة»), so it holds (with the three numbers) before the cut
    const cs = this.W(5, K.net).start - 0.1, ce = this.W(5, K.num).start + 0.7, nov = this.W(5, K.nov).start;
    const ck = ease.inOutCubic(prog(t, cs, ce)), k = ease.outCubic(prog(t, t0, t0 + 0.5));
    c.save(); c.globalAlpha = 1 - o;
    txt(c, T.head, W / 2, 640, DF(700), AR ? 38 : 32, TXT2, { alpha: k, maxW: W - 160 });
    // the counter
    const v = Math.floor(M.net * ck);
    c.save(); c.globalAlpha *= k; c.font = font('Artegra-900', 210); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
    c.shadowColor = `rgba(146,199,32,${0.35 + 0.4 * pulse(t, ce, 0.5)})`; c.shadowBlur = 50; c.fillStyle = LIME; c.fillText('+' + fmt(v), W / 2, 815); c.restore();
    if (ck > 0 && ck < 1) MOTION.fast = true;
    txt(c, T.unit, W / 2, 940, DF(800), AR ? 56 : 46, TXT, { alpha: k });
    // net pips per day (the card's bars), drawn in left to right from «نوفمبر»
    const days = M.days, mx = Math.max(...days.map((x) => Math.abs(x[1]!))), X0 = 120, X1 = W - 120, Y0 = 1215, HH = 120, pitch = (X1 - X0) / days.length;
    const bk = prog(t, nov - 0.1, nov + 1.6);
    if (bk > 0) {
      c.save(); c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X0, Y0); c.lineTo(X1, Y0); c.stroke(); c.restore();
      days.forEach(([dday, pv], i) => {
        const g = ease.outCubic(clamp(bk * days.length * 1.15 - i)); if (g <= 0) return;
        const hgt = (Math.abs(pv!) / mx) * HH * g, x = X0 + (i + 0.5) * pitch, up = pv! >= 0;
        c.fillStyle = up ? UP : DN; c.beginPath(); c.roundRect(x - pitch * 0.32, up ? Y0 - hgt : Y0, pitch * 0.64, Math.max(2, hgt), 4); c.fill();
        txt(c, String(dday), x, Y0 + HH + 30, NUM(500), 22, TXT2, { dir: 'ltr', alpha: g * 0.8 });
      });
      txt(c, T.perDay, W / 2, Y0 - HH - 34, DF(600), AR ? 28 : 24, TXT2, { alpha: clamp(bk * 3) });
      if (bk < 1) MOTION.fast = true;
    }
    // the three numbers, once the counter lands
    const sk = ease.outCubic(prog(t, ce - 0.1, ce + 0.35));
    if (sk > 0) {
      c.save(); c.globalAlpha *= sk; c.translate(0, (1 - sk) * 16);
      const items: [string, string, string][] = [[T.sig(M.n), 'rgba(255,255,255,0.06)', TXT], [T.won(M.wins), 'rgba(16,185,129,0.16)', UP], [T.lost(M.losses), 'rgba(239,68,68,0.16)', DN]];
      const xs = AR ? [W / 2 + 300, W / 2, W / 2 - 300] : [W / 2 - 300, W / 2, W / 2 + 300];
      items.forEach(([s2, f2, col], i) => chip(c, s2, xs[i]!, 1460, DF(700), AR ? 36 : 30, { fill: f2, col }));
      c.restore();
    }
    txt(c, T.foot, W / 2, 1570, DF(500), AR ? 29 : 24, TXT2, { alpha: k * 0.8, maxW: W - 110 });
    words(c, l, t, W / 2, 410, { size: 56, maxW: W - 150, accent: (w) => (is(w, K.pips) || is(w, K.pass) ? LIME : null) });
    c.restore();
    return { glow: 0.5 * k * (1 - o), gc: [W / 2, 815] as [number, number] };
  }

  // ---------------------------------------------------------------- SH4 · five winning signals, one card each
  sh4(c: CanvasRenderingContext2D, t: number, t0: number, t1: number) {
    const o = this.out(t, t1), l = this.L[6]!, P = this.d.picks, n = P.length, dur = (t1 - t0) / n;
    const i = clamp(Math.floor((t - t0) / dur), 0, n - 1), u = t - (t0 + i * dur), p = P[i]!;
    c.save(); c.globalAlpha = 1 - o;
    const ki = ease.outCubic(prog(u, 0, 0.16));
    const rot = (h01(i * 3.1) - 0.5) * 0.04 * (1 - ki * 0.5), sc = lerp(0.94, 1, ki) + 0.012 * (u / dur);
    c.save(); c.translate(W / 2, 1010); c.rotate(rot); c.scale(sc, sc); c.translate(-W / 2, -1010);
    if (ki < 1) { c.filter = `blur(${(1 - ki) * 8}px)`; MOTION.fast = true; }
    const x0 = 70, x1 = W - 70, y0 = 560, y1 = 1460;
    c.save(); c.shadowColor = 'rgba(146,199,32,0.22)'; c.shadowBlur = 50; c.fillStyle = '#171716'; c.beginPath(); c.roundRect(x0, y0, x1 - x0, y1 - y0, 44); c.fill(); c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x0, y0, x1 - x0, y1 - y0, 44); c.stroke();
    c.filter = 'none';
    // header: the market, the side, VIP or public
    const xs = AR ? x1 - 60 : x0 + 60, xe = AR ? x0 + 60 : x1 - 60;
    txt(c, 'XAUUSD', xs, 650, 'Artegra-800', 52, TXT, { align: AR ? 'right' : 'left', dir: 'ltr' });
    txt(c, T.gold, xs, 712, DF(600), AR ? 32 : 28, TXT2, { align: AR ? 'right' : 'left' });
    const buy = p.side === 'BUY';
    c.save(); c.font = font(DF(800), AR ? 34 : 30); const sw = c.measureText(buy ? T.buy : T.sell).width + 56; c.restore();
    chip(c, buy ? T.buy : T.sell, AR ? xe + sw / 2 : xe - sw / 2, 650, DF(800), AR ? 34 : 30, { fill: buy ? 'rgba(16,185,129,0.18)' : 'rgba(239,68,68,0.18)', col: buy ? UP : DN });
    const tag = p.vip ? T.vip : T.pub;
    c.save(); c.font = font(DF(700), AR ? 26 : 24); const tw = c.measureText(tag).width + 48; c.restore();
    chip(c, tag, AR ? xe + tw / 2 : xe - tw / 2, 716, DF(700), AR ? 26 : 24, { stroke: p.vip ? 'rgba(146,199,32,0.75)' : 'rgba(255,255,255,0.25)', col: p.vip ? LIME : TXT2, h: 46 });
    // the result
    const rk = ease.outCubic(prog(u, 0.06, 0.34));
    c.save(); c.globalAlpha *= rk; c.font = font('Artegra-900', 150); c.textBaseline = 'middle'; c.direction = 'ltr';
    const num = '+' + p.pips.toFixed(1), nw = c.measureText(num).width; c.font = font(DF(800), AR ? 50 : 44); const uw = c.measureText(T.pipsW).width;
    const tot = nw + 24 + uw, nx = W / 2 - tot / 2;
    c.font = font('Artegra-900', 150); c.textAlign = 'left'; c.shadowColor = 'rgba(146,199,32,0.55)'; c.shadowBlur = 36; c.fillStyle = LIME;
    if (AR) { c.fillText(num, nx + uw + 24, 860); } else c.fillText(num, nx, 860);
    c.shadowBlur = 0; c.font = font(DF(800), AR ? 50 : 44); c.fillStyle = TXT; c.direction = AR ? 'rtl' : 'ltr'; c.textAlign = AR ? 'right' : 'left';
    c.fillText(T.pipsW, AR ? nx + uw : nx + nw + 24, 872); c.restore();
    txt(c, `${T.day(p.day)}  ·  ${T.hit}`, W / 2, 965, DF(600), AR ? 32 : 28, TXT2, { alpha: rk });
    // the candles (VEXODA's own, no price labels — the public card shows a VIP signal's result, not its levels)
    const Cn = p.c, N = Cn.length, lo = Math.min(...Cn.map((x) => x[2]!), p.entry, p.exit), hi = Math.max(...Cn.map((x) => x[1]!), p.entry, p.exit), pad = (hi - lo) * 0.1;
    const X0 = x0 + 60, X1 = x1 - 60, Y0 = 1050, Y1 = 1400, pitch = (X1 - X0) / N;
    const yOf = (v: number) => lerp(Y1, Y0, (v - (lo - pad)) / (hi - lo + 2 * pad)), xOf = (k: number) => X0 + (k + 0.5) * pitch;
    const shown = N * ease.outCubic(prog(u, 0.04, 0.3));
    // the trade's band (entry → exit) behind the candles
    const bk = ease.outCubic(prog(u, 0.28, 0.5));
    if (bk > 0) {
      const xa = xOf(p.ei), xb = lerp(xa, xOf(p.xi), bk), ya = yOf(p.entry), yb = yOf(p.exit);
      c.save(); c.fillStyle = 'rgba(146,199,32,0.13)'; c.fillRect(xa, Math.min(ya, yb), xb - xa, Math.abs(yb - ya));
      c.strokeStyle = 'rgba(243,241,236,0.55)'; c.setLineDash([10, 8]); c.lineWidth = 2.5; c.beginPath(); c.moveTo(xa, ya); c.lineTo(xb, ya); c.stroke();
      c.strokeStyle = 'rgba(146,199,32,0.9)'; c.beginPath(); c.moveTo(xa, yb); c.lineTo(xb, yb); c.stroke(); c.setLineDash([]); c.restore();
    }
    for (let k = 0; k < Math.min(N, Math.ceil(shown)); k++) {
      const [op, hh, ll, cl] = Cn[k]!, upc = cl! >= op!, x = xOf(k);
      c.save(); c.globalAlpha *= clamp(shown - k) * (k < p.ei || k > p.xi ? 0.45 : 1); c.strokeStyle = upc ? UP : DN; c.fillStyle = c.strokeStyle; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(x, yOf(hh!)); c.lineTo(x, yOf(ll!)); c.stroke();
      const a = yOf(Math.max(op!, cl!)), b = yOf(Math.min(op!, cl!)); c.beginPath(); c.roundRect(x - pitch * 0.32, a, pitch * 0.64, Math.max(2.5, b - a), 2); c.fill(); c.restore();
    }
    if (bk > 0) {
      const ya = yOf(p.entry), yb = yOf(p.exit), xa = xOf(p.ei), xb = xOf(p.xi), mk = ease.outBack(prog(u, 0.45, 0.6));
      c.save(); c.fillStyle = TXT; c.beginPath(); c.arc(xa, ya, 10, 0, Math.PI * 2); c.fill();
      c.globalAlpha *= clamp(mk); c.fillStyle = LIME; c.shadowColor = 'rgba(146,199,32,0.9)'; c.shadowBlur = 18; c.beginPath(); c.arc(xb, yb, 12 * Math.max(0.2, mk), 0, Math.PI * 2); c.fill(); c.restore();
      const below = (y: number, other: number) => (y > other ? 38 : -34);
      txt(c, T.entry, xa, ya + below(ya, yb), DF(700), AR ? 24 : 20, TXT2, { alpha: bk });
      txt(c, T.target, xb, yb + below(yb, ya), DF(800), AR ? 24 : 20, LIME, { alpha: clamp(mk) });
    }
    c.restore();
    // the counter
    txt(c, `${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`, W / 2, 1540, 'Artegra-600', 30, 'rgba(243,241,236,0.45)', { dir: 'ltr' });
    if (u < 0.6) MOTION.fast = true;
    words(c, l, t, W / 2, 400, { size: 64, accent: (w) => (is(w, AR ? 'الرابح' : 'winning') ? LIME : null) });
    c.restore();
    return { glow: 0.3 * (1 - o), gc: [W / 2, 860] as [number, number] };
  }

  // ---------------------------------------------------------------- SH5 · her private channel, free until December 31
  sh5(c: CanvasRenderingContext2D, t: number, t0: number, t1: number) {
    const o = this.out(t, t1), l = this.L[7]!, fw = this.W(7, K.free), dw = this.W(7, K.d31);
    const k = ease.outCubic(prog(t, t0, t0 + 0.5)), open = ease.outBack(prog(t, fw.start - 0.1, fw.start + 0.35));
    c.save(); c.globalAlpha = 1 - o;
    // the channel row: her photo, the channel's name, the lock
    const y = 700, x0 = 110, x1 = W - 110;
    c.save(); c.globalAlpha *= k; c.translate(0, (1 - k) * 24);
    c.save(); c.fillStyle = 'rgba(255,255,255,0.04)'; c.beginPath(); c.roundRect(x0, y - 110, x1 - x0, 220, 40); c.fill(); c.strokeStyle = mixHex('#2E2E2C', LIME, open); c.lineWidth = 3; c.stroke(); c.restore();
    const ax = AR ? x1 - 120 : x0 + 120, im = this.img.aya!;
    c.save(); c.beginPath(); c.arc(ax, y, 72, 0, Math.PI * 2); c.clip(); c.drawImage(im, ax - 72, y - 72, 144, 144); c.restore();
    const tx = AR ? ax - 110 : ax + 110;
    txt(c, 'Aya With Vexoda (VIP)', tx, y - 26, 'Artegra-700', 36, TXT, { align: AR ? 'right' : 'left', dir: 'ltr', maxW: x1 - x0 - 420 });
    txt(c, T.chan, tx, y + 34, DF(600), AR ? 32 : 28, TXT2, { align: AR ? 'right' : 'left' });
    // the padlock: red and shut → its shackle swings open and it turns lime
    const lx = AR ? x0 + 110 : x1 - 110, ly = y + 16, lc = mixHex(RED, LIME, clamp(open));
    c.save(); c.translate(lx, ly); c.strokeStyle = lc; c.fillStyle = lc; c.lineWidth = 12; c.lineCap = 'round';
    c.save(); c.translate(26, -30); c.rotate(-0.9 * clamp(open)); c.translate(-26, 30 - 20 * clamp(open));
    c.beginPath(); c.moveTo(-26, -30); c.lineTo(-26, -58); c.arc(0, -58, 26, Math.PI, 0); c.lineTo(26, -30); c.stroke(); c.restore();
    c.beginPath(); c.roundRect(-46, -34, 92, 76, 14); c.fill(); c.fillStyle = '#141414'; c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.fill(); c.fillRect(-4, 0, 8, 20);
    c.restore();
    c.restore();
    if (open > 0 && open < 1.05) MOTION.fast = true;
    // «مجّانًا», slammed in
    const sk = prog(t, fw.start - 0.05, fw.start + 0.3), se = ease.outBack(sk, 2.2);
    if (sk > 0) {
      const shake = pulse(t, fw.start + 0.25, 0.25) * 8 * Math.sin(t * 80);
      c.save(); c.globalAlpha *= clamp(sk * 2); c.translate(W / 2 + shake, 1010); c.scale(lerp(1.6, 1, se), lerp(1.6, 1, se));
      c.font = font(AR ? 'CairoV@1000' : 'Artegra-900', AR ? 190 : 170); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = AR ? 'rtl' : 'ltr';
      c.shadowColor = 'rgba(146,199,32,0.9)'; c.shadowBlur = 60; c.fillStyle = LIME; c.fillText(T.freeBig, 0, 0); c.restore();
      if (sk < 1) MOTION.fast = true;
    }
    // until December 31 (no «days left» here: the reel outlives the day it was made)
    const uk = ease.outCubic(prog(t, dw.start - 0.1, dw.start + 0.3));
    chip(c, T.until, W / 2, 1230, DF(800), AR ? 46 : 38, { stroke: 'rgba(146,199,32,0.85)', col: LIME, alpha: uk, padX: 44 });
    words(c, l, t, W / 2, 400, { size: 58, maxW: W - 150, accent: (w) => (is(w, K.free) ? LIME : null) });
    c.restore();
    return { glow: (0.25 + 0.6 * clamp(sk)) * (1 - o), gc: [W / 2, 1010] as [number, number] };
  }

  // ---------------------------------------------------------------- SH6 · how: the app → @aya → message her
  sh6(c: CanvasRenderingContext2D, t: number, t0: number, t1: number) {
    const o = this.out(t, t1), l = this.L[8]!;
    const ev = [this.W(8, K.msg).start - 0.1, this.W(8, K.app).start - 0.05, this.W(8, K.start).start - 0.1];
    c.save(); c.globalAlpha = 1 - o;
    const steps = [T.step1, T.step2, T.step3], ys = [760, 990, 1220];
    steps.forEach((s, i) => {
      const k = ease.outBack(prog(t, ev[i]!, ev[i]! + 0.4)); if (k <= 0) return;
      const lit = i === 2 ? LIME : TXT;
      c.save(); c.globalAlpha *= clamp(k * 1.4); c.translate(W / 2, ys[i]!); c.scale(lerp(0.85, 1, k), lerp(0.85, 1, k));
      c.fillStyle = i === 2 ? 'rgba(146,199,32,0.12)' : 'rgba(255,255,255,0.045)'; c.beginPath(); c.roundRect(-420, -80, 840, 160, 36); c.fill();
      c.strokeStyle = i === 2 ? 'rgba(146,199,32,0.85)' : 'rgba(255,255,255,0.12)'; c.lineWidth = 3; c.stroke();
      // the step number in a circle at the start side
      const nx = AR ? 330 : -330;
      c.fillStyle = i === 2 ? LIME : 'rgba(255,255,255,0.10)'; c.beginPath(); c.arc(nx, 0, 44, 0, Math.PI * 2); c.fill();
      txt(c, String(i + 1), nx, 2, 'Artegra-800', 40, i === 2 ? '#141414' : TXT, { dir: 'ltr' });
      txt(c, s, AR ? 250 : -250, 2, DF(800), AR ? 46 : 38, lit, { align: AR ? 'right' : 'left', maxW: 560 });
      c.restore();
      // a connector down to the next step
      if (i < 2) { const ck = prog(t, ev[i + 1]! - 0.1, ev[i + 1]! + 0.2); if (ck > 0) { c.save(); c.strokeStyle = 'rgba(146,199,32,0.6)'; c.lineWidth = 4; c.setLineDash([8, 10]); c.beginPath(); c.moveTo(W / 2, ys[i]! + 84); c.lineTo(W / 2, lerp(ys[i]! + 84, ys[i + 1]! - 84, ck)); c.stroke(); c.restore(); } }
      if (k < 1) MOTION.fast = true;
    });
    words(c, l, t, W / 2, 420, { size: 62, accent: (w) => (is(w, K.msg) ? LIME : null) });
    c.restore();
    return { glow: 0.3 * (1 - o), gc: [W / 2, 1220] as [number, number] };
  }

  // ---------------------------------------------------------------- END · the lockup
  end(c: CanvasRenderingContext2D, t: number, t0: number) {
    const vx = t0 + 0.1, k = prog(t, vx, vx + 0.9);
    const lw = 660, Lg = this.logo, lh = lw * (Lg.H / Lg.W);
    c.save(); c.translate(W / 2 - lw / 2, H / 2 - lh / 2 - 170 + (1 - ease.outCubic(prog(t, vx, vx + 0.5))) * 24);
    drawLockup(c, Lg, lw, { vk: [ease.outCubic(prog(t, vx, vx + 0.3)), ease.outCubic(prog(t, vx + 0.1, vx + 0.4))], lk: [0, 1, 2, 3, 4].map((i) => prog(t, vx + 0.15 + i * 0.06, vx + 0.45 + i * 0.06)), vCol: LIME, lCol: TXT });
    c.restore();
    const a1 = ease.outCubic(prog(t, vx + 0.45, vx + 0.75)), a2 = ease.outCubic(prog(t, vx + 0.65, vx + 0.95)), k2 = ease.outCubic(prog(t, vx + 0.9, vx + 1.2));
    txt(c, T.tag1, W / 2, H / 2 + 40 + (1 - a1) * 16, DF(800), AR ? 76 : 60, TXT, { alpha: a1 });
    txt(c, T.tag2, W / 2, H / 2 + 150 + (1 - a2) * 16, DF(900), AR ? 96 : 76, LIME, { alpha: a2 });
    txt(c, 'vexoda.com', W / 2, H / 2 + 265, 'Artegra-600', 36, TXT, { alpha: k2 * 0.85, dir: 'ltr' });
    txt(c, RISK, W / 2, H - 360, DF(500), AR ? 28 : 23, TXT, { alpha: k2 * 0.55, maxW: W - 140 });
    txt(c, PAST, W / 2, H - 312, DF(500), AR ? 28 : 23, TXT, { alpha: k2 * 0.55, maxW: W - 140 });
    if (k < 1 || k2 < 1) MOTION.fast = true;
  }

  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t; const U = this.ui; U.clear(); const c = U.ctx, C = this.C;
    const endAt = this.L[8]!.end + 0.3;
    const cuts = [C[2]!, C[4]!, C[5]!, C[6]!, C[7]!, C[8]!, endAt];
    let o: { glow?: number; gc?: [number, number] } = {};
    let dark = 0;
    if (t < cuts[0]!) o = this.sh0(c, t, cuts[0]!);
    else if (t < cuts[1]!) o = this.sh1(c, t, cuts[0]!, cuts[1]!);
    else if (t < cuts[2]!) o = this.sh2(c, t, cuts[1]!, cuts[2]!);
    else if (t < cuts[3]!) o = this.sh3(c, t, cuts[2]!, cuts[3]!);
    else if (t < cuts[4]!) o = this.sh4(c, t, cuts[3]!, cuts[4]!);
    else if (t < cuts[5]!) o = this.sh5(c, t, cuts[4]!, cuts[5]!);
    else if (t < cuts[6]!) o = this.sh6(c, t, cuts[5]!, cuts[6]!);
    else { this.end(c, t, cuts[6]!); o = { glow: 0.25 * ease.outCubic(prog(t, cuts[6]!, cuts[6]! + 1)), gc: [W / 2, H / 2 - 170] }; }
    if (t < cuts[6]!) this.brand(c, ease.outCubic(prog(t, 0.2, 0.7)));
    const bu = this.bg.u; bu.t!.value = t; bu.glow!.value = o.glow ?? 0; bu.gc!.value = o.gc ?? [W / 2, H / 2]; bu.dark!.value = dark;
    this.bg.render(renderer, out); comp.draw(renderer, U.upload(), out);
    const cut = cuts.reduce((m, s) => Math.max(m, pulse(t, s, 0.08)), 0);
    return { flat: 1, bloom: 0.16, halation: 0, ca: 0.06 + 0.5 * cut, grain: 0.02, vignette: 0.05, zoom: 1 + 0.012 * cut, zblur: 0.25 * cut, fade: 0 };
  }
}
/** A colour (hex or rgb()) at an alpha. */
function mixHexA(col: string, a: number) {
  const m = col.match(/\d+/g);
  if (col.startsWith('rgb') && m) return `rgba(${m[0]},${m[1]},${m[2]},${a})`;
  const p = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16));
  return `rgba(${p[0]},${p[1]},${p[2]},${a})`;
}
