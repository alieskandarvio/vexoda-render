// EVO — «من المقايضة… إلى شاشتك» (Ali 12-05, after an Instagram «evolution» reel: ~30 match-cut shots on the beat, a circle
// that stays a circle while it becomes something else, zooms through a pupil, flash frames, two hands touching). For VEXODA: how
// trading began and where it got to, told with REAL material only — museum objects and paintings (public domain / CC0: the Met,
// BnF, Rijksmuseum, Smithsonian, Library of Congress …) and Pexels 4K footage — cut on the music's grid (Mixkit 543, 128 BPM).
// No voiceover: every era says its year, its name and one line (Fusha), and a time ruler runs under them.
//   e0   0–4   grain poured through hands (slow motion) — «قبلَ أن يوجدَ المال…»
//   e0b  4–8   the frame splits: grain above, sheep below, the exchange arrows between them — «كانت المقايضة.»
//   e1   8–12  match cut into the barley sign of a Uruk tablet (the Met, c. 3100–2900 BC), pulling out to the whole tablet
//   e2  12–15  a Lydian electrum coin (BnF) turns in out of the dark
//   e2b 15–18  it turns edge-on and comes back as the Umayyad gold dinar (697), which flips to its reverse and flies at the lens
//   e3  18–22  the Catalan Atlas caravan (1375) slides past, then real camels on the dunes
//   e4  22–25  the money changers (16th c.): push in on the coins and the ledger
//   e5  25–29  the VOC fleet returns (Vroom 1599) · the Amsterdam exchange (Berckheyde) · the 1606 VOC share, its ink appearing
//   e6  29–32  the Dojima rice exchange (woodblock) · a stream of rice on black
//   e6b 32–36  THE DROP: the grains fly into a candlestick chart — «ومن اليابان… وُلدت الشموع»
//   e7…       (next pass) the ticker, the floor, 1971, the internet, today (the eye → the app), Adam's hand → the touch, the logo
// Beat k = k · 0.4688 s (film). All motion is a pure function of t.
import * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT } from '../engine/gl';
import { clip as getClip, Shot, FootPass, type View, type Grade, type Window, type Clip } from '../engine/footage';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog, pulse, MOTION } from '../engine/util';
import { loadLogo, drawLockup, type Logo } from './_vx';

const LANG = 'ar' as 'ar' | 'en';
const AR = LANG === 'ar';
const TXT = '#F3F1EC', TXT2 = '#C9C4B8', LIME = '#92C720', RED = '#E5484D', INK = '#0B0B0A';
const P = 0.4688;
const B = (k: number) => k * P;
/** The first trial cut ends here (beat 37, after the candles form): a fade to black. 0 = the full film. */
const TRIAL_END = B(37);
const DF = (wt: number) => (AR ? `CairoV@${wt}` : `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`);
const NUM = (wt: number) => `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`;
const h01 = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

type Era = { id: string; b0: number; b1: number; t0: number; t1: number; year: string; title: string; sub: string };

/** Draw a string whose digit runs use Artegra and whose other runs use the caption face, in reading order, centred on cx. */
function mixed(c: CanvasRenderingContext2D, s: string, cx: number, cy: number, size: number, wt: number, col: string, alpha = 1, numK = 0.9) {
  const runs = s.split(/(\d[\d,.]*)/).filter((r) => r.length).map((r) => {
    const num = /^\d/.test(r), fam = num ? NUM(wt) : DF(wt), sz = num ? size * numK : size;
    c.font = font(fam, sz); c.direction = num || !AR ? 'ltr' : 'rtl';
    return { r, fam, sz, num, w: c.measureText(r).width };
  });
  const tot = runs.reduce((a, x) => a + x.w, 0);
  c.save(); c.globalAlpha *= alpha; c.fillStyle = col; c.textBaseline = 'middle'; c.textAlign = 'left';
  let x = AR ? cx + tot / 2 : cx - tot / 2;
  for (const it of runs) {
    if (AR) x -= it.w;
    c.font = font(it.fam, it.sz); c.direction = it.num || !AR ? 'ltr' : 'rtl';
    c.fillText(it.r, x, cy + (it.num ? size * 0.02 : 0));
    if (!AR) x += it.w;
  }
  c.restore();
  return tot;
}
/** A caption line whose words rise in one by one from t0 (blur → sharp). */
function rise(c: CanvasRenderingContext2D, s: string, cx: number, cy: number, t: number, t0: number, o: { size: number; wt: number; col: string; step?: number; alpha?: number; maxW?: number }) {
  const ws = s.split(' ');
  let size = o.size;
  const sp = () => size * 0.28;
  const meas = () => ws.map((w) => { c.font = font(/\d/.test(w) && !/[؀-ۿ]/.test(w) ? NUM(o.wt) : DF(o.wt), size); c.direction = AR ? 'rtl' : 'ltr'; return c.measureText(w).width; });
  let wd = meas();
  while (o.maxW && wd.reduce((a, b) => a + b, 0) + sp() * (ws.length - 1) > o.maxW && size > 24) { size -= 2; wd = meas(); }
  const tot = wd.reduce((a, b) => a + b, 0) + sp() * (ws.length - 1);
  let x = AR ? cx + tot / 2 : cx - tot / 2;
  ws.forEach((w, i) => {
    if (AR) x -= wd[i]!;
    const k = prog(t, t0 + i * (o.step ?? 0.06), t0 + i * (o.step ?? 0.06) + 0.32);
    if (k > 0) {
      const e = ease.outCubic(k);
      c.save(); c.globalAlpha *= e * (o.alpha ?? 1);
      c.font = font(/\d/.test(w) && !/[؀-ۿ]/.test(w) ? NUM(o.wt) : DF(o.wt), size); c.direction = AR ? 'rtl' : 'ltr';
      c.textAlign = 'left'; c.textBaseline = 'middle';
      if (k < 1) { c.filter = `blur(${(1 - e) * 9}px)`; MOTION.fast = true; }
      c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 24;
      c.fillStyle = o.col; c.fillText(w, x, cy + (1 - e) * 18);
      c.restore();
    }
    if (!AR) x += wd[i]! + sp(); else x -= sp();
  });
}

// candlestick data for the drop (a modest uptrend with pullbacks): [open, high, low, close] in chart units 0..1
const CX0 = 140, CX1 = W - 140;
const yOf = (u: number) => lerp(1120, 380, (u - 0.24) / 0.56);
const CANDLES: [number, number, number, number][] = [
  [0.30, 0.36, 0.26, 0.34], [0.34, 0.40, 0.31, 0.38], [0.38, 0.39, 0.30, 0.32], [0.32, 0.44, 0.31, 0.43], [0.43, 0.50, 0.41, 0.48],
  [0.48, 0.49, 0.40, 0.42], [0.42, 0.53, 0.41, 0.52], [0.52, 0.60, 0.50, 0.58], [0.58, 0.59, 0.51, 0.54], [0.54, 0.66, 0.53, 0.64],
  [0.64, 0.72, 0.62, 0.70], [0.70, 0.78, 0.66, 0.76],
];

export default class Evo extends Scene {
  ui = new Layer2D();
  fp = new FootPass();
  logo!: Logo;
  eras: Era[] = [];
  C: Record<string, Clip> = {};
  S: Record<string, Shot> = {};
  grains: { cx: number; cy: number; slot: [number, number]; col: string; d: number; sx: number; sy: number }[] = [];

  override async init() {
    this.logo = await loadLogo();
    const d = await (await fetch('data/evo.json')).json();
    this.eras = d.eras;
    const ids = ['grain', 'sheep', 'tablet', 'lydian', 'dinar0', 'dinar1', 'catalan', 'camel', 'changers', 'vroom', 'beurs', 'voc_share', 'dojima', 'rice'];
    for (const id of ids) this.C[id] = await getClip(id);
    // shots: clip, film time of source in-point, source in-point, speed
    const E = (id: string) => this.eras.find((e) => e.id === id)!;
    this.S.grain = new Shot(this.C.grain!, 0, 0.35, 0.55);
    this.S.sheep = new Shot(this.C.sheep!, E('e0b').t0, 0.6, 0.8);
    this.S.camel = new Shot(this.C.camel!, B(20), 0.8, 0.85);
    this.S.rice = new Shot(this.C.rice!, B(30.5), 4.6, 0.75);
    for (const id of ['tablet', 'lydian', 'dinar0', 'dinar1', 'catalan', 'changers', 'vroom', 'beurs', 'voc_share', 'dojima']) this.S[id] = new Shot(this.C[id]!, 0, 0, 0);
    // the drop: grains from the rice stream to the candle bodies (seeded, so every frame agrees)
    const n = CANDLES.length, step = (CX1 - CX0) / (n - 1);
    CANDLES.forEach(([o, , , cl], j) => {
      const x = CX0 + j * step, top = yOf(Math.max(o, cl)), bot = yOf(Math.min(o, cl));   // time runs left → right in every language
      const rows = Math.max(2, Math.round((bot - top) / 10)), up = cl >= o;
      for (let r = 0; r < rows; r++) for (let q = 0; q < 4; q++) {
        const i = this.grains.length;
        this.grains.push({ cx: x, cy: 0, slot: [x - 17 + q * 11.3 + (r % 2) * 2, top + 5 + r * ((bot - top - 10) / Math.max(1, rows - 1))], col: up ? LIME : RED,
          d: h01(i * 3.1) * 0.55 + (j / n) * 0.35, sx: W / 2 + (h01(i * 7.7) - 0.5) * 70, sy: 120 + h01(i * 1.3) * 760 });
      }
    });
  }

  override async prepare(t0: number, t1: number) {
    const need: Promise<void>[] = [];
    for (const k of ['grain', 'sheep', 'camel', 'rice']) {
      const s = this.S[k]!; need.push(s.need(t0, t1));
    }
    for (const k of ['tablet', 'lydian', 'dinar0', 'dinar1', 'catalan', 'changers', 'vroom', 'beurs', 'voc_share', 'dojima']) need.push(this.S[k]!.need(0, 0));
    await Promise.all(need);
  }

  era(t: number) { let e = this.eras[0]!; for (const x of this.eras) if (t >= x.t0) e = x; return e; }

  /** One footage/still draw. */
  shot(out: THREE.WebGLRenderTarget, id: string, t: number, view: View, grade: Grade = {}, o: { win?: Window; opacity?: number; matte?: 'fg' | null } = {}) {
    this.fp.draw(this.ctx.renderer, out, this.S[id]!, t, { view, grade, win: o.win, opacity: o.opacity, matte: o.matte });
  }

  /** A coin turning about its vertical axis: ang 0 = facing the lens. The rim is a stack of darker copies. */
  coin(out: THREE.WebGLRenderTarget, id: string, t: number, cx: number, cy: number, size: number, ang: number, o: { exp?: number; warm?: number; opacity?: number } = {}) {
    const info = this.C[id]!.info, cover = Math.max(W / info.w, H / info.h);
    const s = size / (info.w * cover), cs = Math.cos(ang), side = Math.sign(Math.sin(ang)) || 1;
    const rim = 7, th = Math.abs(Math.sin(ang)) * size * 0.045;
    for (let i = rim; i >= 1; i--) {
      const dx = side * th * (i / rim);
      this.shot(out, id, t, { x: cx - dx, y: cy, s, sx: Math.max(0.02, Math.abs(cs)), free: true }, { exposure: -1.6 + (o.exp ?? 0), contrast: 0.8, warm: 0.35, sat: 0.9 }, { matte: 'fg', opacity: o.opacity });
    }
    const spec = Math.pow(Math.max(0, cs), 6) * 0.25;
    this.shot(out, id, t, { x: cx, y: cy, s, sx: Math.max(0.02, Math.abs(cs)), free: true }, { exposure: (o.exp ?? 0) - (1 - Math.abs(cs)) * 0.9 + spec, contrast: 1.12, warm: o.warm ?? 0.1, sat: 1.05 }, { matte: 'fg', opacity: o.opacity });
  }

  /** The caption block for an era: year (lime), title, sub — and the time ruler under it. */
  caption(c: CanvasRenderingContext2D, e: Era, t: number) {
    const a = prog(t, e.t0, e.t0 + 0.25), out = 1 - prog(t, e.t1 - 0.12, e.t1);
    if (a <= 0 || out <= 0) return;
    const al = ease.outCubic(a) * out;
    if (e.year) {
      const k = ease.outCubic(prog(t, e.t0, e.t0 + 0.3));
      c.save(); c.globalAlpha *= al; c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 30;
      mixed(c, e.year, W / 2, 1190 + (1 - k) * 22, 104, 900, LIME, 1, 0.92);
      c.restore();
    }
    const ty = e.year ? 1312 : 1270;
    rise(c, e.title, W / 2, ty, t, e.t0 + (e.year ? 0.08 : 0.02), { size: e.year ? 78 : 86, wt: 800, col: TXT, alpha: out, maxW: W - 150 });
    if (e.sub) rise(c, e.sub, W / 2, ty + 92, t, e.t0 + 0.2, { size: 46, wt: 600, col: TXT2, step: 0.035, alpha: out, maxW: W - 150 });
  }

  /** The time ruler: one dot per dated era; the playhead travels from the first to the last (right → left in Arabic). */
  ruler(c: CanvasRenderingContext2D, t: number) {
    const dated = this.eras.filter((e) => e.year && e.id !== 'e11');
    if (!dated.length) return;
    const x0 = 140, x1 = W - 140, y = 1530, n = dated.length;
    const X = (i: number) => (AR ? lerp(x1, x0, i / (n - 1)) : lerp(x0, x1, i / (n - 1)));
    const show = prog(t, dated[0]!.t0 - 0.1, dated[0]!.t0 + 0.4) * (1 - prog(t, B(59), B(60)));
    if (show <= 0) return;
    // playhead: between dot i at its era's start and dot i+1 at the next one's
    let ph = 0;
    for (let i = 0; i < n; i++) if (t >= dated[i]!.t0) ph = i + (i + 1 < n ? ease.inOutCubic(prog(t, dated[i + 1]!.t0 - 0.22, dated[i + 1]!.t0)) : 0);
    ph = Math.min(ph, n - 1);
    c.save(); c.globalAlpha *= show;
    c.strokeStyle = 'rgba(243,241,236,0.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
    const px = AR ? lerp(x1, x0, ph / (n - 1)) : lerp(x0, x1, ph / (n - 1));
    c.strokeStyle = LIME; c.lineWidth = 3; c.beginPath(); c.moveTo(AR ? x1 : x0, y); c.lineTo(px, y); c.stroke();
    for (let i = 0; i < n; i++) {
      const on = i <= ph + 1e-3; c.beginPath(); c.arc(X(i), y, on ? 5 : 4, 0, Math.PI * 2); c.fillStyle = on ? LIME : 'rgba(243,241,236,0.45)'; c.fill();
    }
    c.beginPath(); c.arc(px, y, 11, 0, Math.PI * 2); c.fillStyle = LIME; c.shadowColor = LIME; c.shadowBlur = 22; c.fill();
    c.restore();
  }

  /** The bottom scrim under the captions (the footage stays full-bleed above). */
  scrim(c: CanvasRenderingContext2D, k = 1) {
    const g = c.createLinearGradient(0, 960, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, `rgba(0,0,0,${0.5 * k})`); g.addColorStop(1, `rgba(0,0,0,${0.82 * k})`);
    c.fillStyle = g; c.fillRect(0, 960, W, H - 960);
  }

  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t, U = this.ui; U.clear(); const c = U.ctx;
    clearRT(renderer, out, [0.004, 0.004, 0.0035], 1);
    const e = this.era(t);
    let flash = 0, zoom = 1, zblur = 0, grain = 0.03, vig = 0.35, fade = 0, scrimK = 1;
    const cut = (k: number, a = 0.07) => pulse(t, B(k), a);

    // ------------------------------------------------------------ e0 · e0b  barter
    if (t < B(8)) {
      const k = prog(t, B(4) - 0.05, B(4) + 0.45, ease.inOutCubic);          // the split opening
      const gv: View = { s: lerp(1.16, 1.06, prog(t, 0, B(8))), fy: 0.52, y: lerp(H / 2, H * 0.27, k) };
      const half = 954;
      this.shot(out, 'grain', t, gv, { warm: 0.28, contrast: 1.08, exposure: -0.05, sat: 0.95 }, k > 0 ? { win: { x: 0, y: 0, w: W, h: lerp(H, half, k), r: 0, feather: 1 } } : {});
      if (k > 0) {
        this.shot(out, 'sheep', t, { s: lerp(1.25, 1.12, prog(t, B(4), B(8))), fy: 0.55, y: lerp(H * 1.25, H * 0.75, k) }, { warm: 0.22, contrast: 1.06, sat: 0.92, exposure: -0.1 },
          { win: { x: 0, y: lerp(H, half + 12, k), w: W, h: H - half - 12, r: 0, feather: 1 } });
        // the exchange: two arrows chasing round a lime ring on the seam
        const a = ease.outBack(prog(t, B(4) + 0.25, B(4) + 0.7)), rot = ease.inOutCubic(prog(t, B(5), B(7))) * Math.PI;
        if (a > 0) {
          const cx = W / 2, cy = half + 6, R = 64 * a;
          c.save(); c.translate(cx, cy); c.fillStyle = INK; c.beginPath(); c.arc(0, 0, R + 14, 0, Math.PI * 2); c.fill();
          c.strokeStyle = LIME; c.lineWidth = 7; c.lineCap = 'round'; c.rotate(rot);
          for (const s of [0, Math.PI]) {
            c.beginPath(); c.arc(0, 0, R * 0.62, s + 0.35, s + Math.PI - 0.35); c.stroke();
            const ax = Math.cos(s + Math.PI - 0.35) * R * 0.62, ay = Math.sin(s + Math.PI - 0.35) * R * 0.62, dir = s + Math.PI - 0.35 + Math.PI / 2;
            c.beginPath(); c.moveTo(ax + Math.cos(dir - 2.5) * 22, ay + Math.sin(dir - 2.5) * 22); c.lineTo(ax, ay); c.lineTo(ax + Math.cos(dir + 2.5) * 22, ay + Math.sin(dir + 2.5) * 22); c.stroke();
          }
          c.restore();
        }
      }
      fade = 1 - ease.outCubic(prog(t, 0, 0.7));
      // the opening line sits in the middle of the grain, the barter line under the seam
      if (t < B(4)) { this.scrimMid(c, 1 - prog(t, B(4) - 0.2, B(4))); }
      zblur = 0.35 * cut(4, 0.08);
    }
    // ------------------------------------------------------------ e1  the tablet (a match cut into its barley sign)
    else if (t < B(12)) {
      const k = ease.outCubic(prog(t, B(8), B(10.2)));
      const s = lerp(4.2, 0.66, k), fx = lerp(0.355, 0.5, k), fy = lerp(0.2, 0.5, k);
      this.shot(out, 'tablet', t, { s: s * lerp(1, 0.9, k), fx, fy, y: lerp(H / 2, 640, k), free: true, rot: lerp(-0.05, 0, k) }, { warm: 0.2, contrast: 1.12, exposure: 0.05, lift: -0.02 },
        { win: { x: lerp(0, 110, k), y: lerp(0, 190, k), w: lerp(W, W - 220, k), h: lerp(H, 900, k), r: lerp(0, 18, k), feather: lerp(1, 80, k) } });
      flash = 0.5 * cut(8, 0.06); zblur = 0.5 * cut(8, 0.1);
    }
    // ------------------------------------------------------------ e2 · e2b  the first coin → the dinar
    else if (t < B(18)) {
      // a warm pool of light behind the coin
      const glow = c.createRadialGradient(W / 2, 760, 0, W / 2, 760, 620);
      glow.addColorStop(0, 'rgba(120,92,40,0.42)'); glow.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = glow; c.fillRect(0, 0, W, H);
      const cy = 760, size = 800;
      if (t < B(15)) {
        const k = prog(t, B(12), B(13.2), ease.outCubic);
        const ang = lerp(-Math.PI / 2 + 0.02, 0, k) + Math.sin(t * 1.7) * 0.08 * k;
        this.coin(out, 'lydian', t, W / 2, cy + (1 - k) * 60, size * lerp(1.25, 1, k), ang, { exp: 0.05 });
        if (t > B(14.5)) { const kk = prog(t, B(14.5), B(15), ease.inCubic); this.coin(out, 'lydian', t, W / 2, cy, size, kk * Math.PI / 2); }
      } else {
        // dinar: comes back from edge-on, flips to its reverse at beat 16.5, then flies at the lens
        const k1 = prog(t, B(15), B(15.6), ease.outCubic), k2 = prog(t, B(16.3), B(16.9), ease.inOutCubic), k3 = prog(t, B(17.2), B(18), ease.inCubic);
        const ang = k2 < 0.5 ? lerp(Math.PI / 2 - 0.02, 0, k1) + k2 * Math.PI : (k2 - 1) * Math.PI;
        const id = k2 < 0.5 ? 'dinar0' : 'dinar1';
        this.coin(out, id, t, W / 2, cy + k3 * 180, size * (1 + k3 * k3 * 5.5), ang, { exp: 0.1, warm: 0.15 });
        flash = 0.12 * cut(15, 0.06);
        zblur = 0.6 * k3;
      }
      flash = Math.max(flash, 0.4 * cut(12, 0.06));
    }
    // ------------------------------------------------------------ e3  the Silk Road: the Catalan Atlas caravan → camels
    else if (t < B(22)) {
      const x = ease.inOutCubic(prog(t, B(19.6), B(20.4)));                 // the dissolve
      if (x < 1) {
        const k = prog(t, B(18), B(20.4));
        this.shot(out, 'catalan', t, { s: 1.55 * (1 + 0.5 * x * x), fx: lerp(0.62, 0.36, ease.inOutSine(k)), fy: 0.31 }, { warm: 0.12, contrast: 1.06, exposure: -0.05, sat: 1.05 }, { opacity: 1 });
        flash = 0.55 * cut(18, 0.05);
      }
      if (x > 0) this.shot(out, 'camel', t, { s: lerp(1.18, 1.04, ease.outCubic(prog(t, B(19.6), B(22)))), fy: 0.58 }, { warm: 0.12 + 0.2 * (1 - x), contrast: 1.08, sat: lerp(0.4, 1.0, x) }, { opacity: x });
    }
    // ------------------------------------------------------------ e4  the money changers
    else if (t < B(25)) {
      const k = prog(t, B(22), B(25), ease.outSine), wo = ease.inCubic(prog(t, B(25) - 0.13, B(25)));
      // the whip: a hard seam travels across; each picture is clipped to its side of it (the paintings are wider than the frame)
      const b = wo * W;
      this.shot(out, 'changers', t, { s: lerp(1.0, 1.32, k), fx: 0.5, fy: lerp(0.5, 0.7, k), x: W / 2 + (AR ? 1 : -1) * b }, { warm: 0.08, contrast: 1.08, exposure: 0.05 },
        wo > 0 ? { win: { x: AR ? b : 0, y: 0, w: W - b, h: H, r: 0, feather: 1 } } : {});
      if (wo > 0) this.shot(out, 'vroom', t, { s: 1.1, fx: 0.3, fy: 0.5, x: W / 2 + (AR ? -1 : 1) * (W - b) }, { contrast: 1.05, exposure: 0.05 },
        { win: { x: AR ? 0 : W - b, y: 0, w: b, h: H, r: 0, feather: 1 } });
      zblur = 0.35 * cut(22, 0.08) + 0.5 * wo;
    }
    // ------------------------------------------------------------ e5  Amsterdam: the fleet · the exchange · the first share
    else if (t < B(29)) {
      if (t < B(26)) {
        const k = prog(t, B(25), B(26)), wi = 1 - ease.outCubic(prog(t, B(25), B(25) + 0.16));
        this.shot(out, 'vroom', t, { s: 1.1, fx: lerp(0.3, 0.42, k), fy: 0.5 }, { contrast: 1.05, exposure: 0.05 });
        zblur = 0.5 * wi;
      } else if (t < B(27.5)) {
        const k = prog(t, B(26), B(27.5), ease.outSine);
        this.shot(out, 'beurs', t, { s: lerp(1.04, 1.16, k), fx: 0.5, fy: lerp(0.55, 0.5, k) }, { contrast: 1.06, exposure: 0.08, warm: 0.05 });
        zblur = 0.3 * cut(26, 0.07);
      } else {
        const k = prog(t, B(27.5), B(29));
        const reveal = ease.inOutSine(prog(t, B(27.5), B(29) - 0.05));
        this.shot(out, 'voc_share', t, { s: lerp(0.86, 0.92, k), fy: 0.3, y: 640, free: true }, { warm: 0.1, contrast: 1.12, exposure: 0.0 },
          { win: { x: 70, y: 150, w: W - 140, h: 330 + reveal * 640, r: 6, feather: 60 } });
        zblur = 0.3 * cut(27.5, 0.07);
      }
    }
    // ------------------------------------------------------------ e6  Osaka: the Dojima rice exchange → the rice
    else if (t < B(32)) {
      if (t < B(30.5)) {
        const k = prog(t, B(29), B(30.5));
        this.shot(out, 'dojima', t, { s: 0.46, fx: lerp(0.6, 0.48, k), fy: 0.5, y: 760, free: true }, { contrast: 1.05, exposure: 0.05 },
          { win: { x: 0, y: 760 - 380, w: W, h: 760, r: 0, feather: 40 } });
        flash = 0.45 * cut(29, 0.05);
      } else {
        this.shot(out, 'rice', t, { s: 1.12, fy: 0.42 }, { contrast: 1.12, exposure: 0.05, sat: 0.8 });
        zblur = 0.3 * cut(30.5, 0.08);
      }
    }
    // ------------------------------------------------------------ e6b  THE DROP: grains → candles
    else if (t < B(36)) {
      const fadeRice = 1 - prog(t, B(32) - 0.05, B(32) + 0.35);
      if (fadeRice > 0) this.shot(out, 'rice', t, { s: 1.12, fy: 0.42 }, { contrast: 1.12, exposure: 0.05, sat: 0.8 }, { opacity: fadeRice });
      this.candles(c, t);
      if (t < B(32) + 0.05) { c.fillStyle = LIME; c.globalAlpha = 0.85; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      flash = 0.6 * pulse(t, B(32) + 0.05, 0.1); zoom = 1 + 0.03 * pulse(t, B(32), 0.25);
    } else {
      // (next pass) the later eras
      this.candles(c, t, 1);
    }

    // warm light leaks on the archive's cuts (painted light, additive, ~0.4 s)
    for (const k of [8, 12, 15, 18, 22, 25, 26, 27.5, 29]) {
      const a = pulse(t, B(k), 0.16);
      if (a > 0.02) this.leak(c, a, k);
    }
    if (scrimK > 0) this.scrim(c, scrimK);
    // captions
    if (e.id === 'e0') this.capCenter(c, e, t);
    else this.caption(c, e, t);
    this.ruler(c, t);
    // the brand, small, top centre
    c.save(); c.translate(W / 2 - 120, 118); drawLockup(c, this.logo, 240, { alpha: 0.75 * ease.outCubic(prog(t, 0.4, 1.0)), vCol: LIME, lCol: TXT }); c.restore();

    comp.draw(renderer, U.upload(), out);
    const archival = t < B(32) ? 1 : 0.4;
    if (TRIAL_END > 0) fade = Math.max(fade, prog(t, TRIAL_END - 0.45, TRIAL_END));
    return { flat: 0, bloom: 0.28, bloomThreshold: 0.9, halation: 0.12 * archival, ca: 0.25 + 1.2 * zblur, grain: grain * (0.6 + 0.6 * archival), vignette: vig, zoom, zblur, flash, fade };
  }

  /** A warm light leak from one edge (seeded per cut). */
  leak(c: CanvasRenderingContext2D, a: number, seed: number) {
    const side = h01(seed * 3.3) > 0.5, y = 300 + h01(seed * 9.1) * 1200, x = side ? -120 : W + 120;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [r, col] of [[900, 'rgba(255,140,40,'], [520, 'rgba(255,214,140,']] as [number, string][]) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col + (0.55 * a).toFixed(3) + ')'); g.addColorStop(1, col + '0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    c.restore();
  }

  /** The opening line, centred on the grain (no year yet). */
  capCenter(c: CanvasRenderingContext2D, e: Era, t: number) {
    const out = 1 - prog(t, e.t1 - 0.12, e.t1);
    rise(c, e.title, W / 2, 1290, t, 0.45, { size: 92, wt: 800, col: TXT, step: 0.12, alpha: out, maxW: W - 140 });
  }
  scrimMid(c: CanvasRenderingContext2D, k: number) {
    const g = c.createLinearGradient(0, 1050, 0, 1550); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, `rgba(0,0,0,${0.42 * k})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 1050, W, 500);
  }

  /** Rice grains flying out of the stream into candle bodies; wicks and a soft glow once they are built. */
  candles(c: CanvasRenderingContext2D, t: number, hold = 0) {
    const t0 = B(31.6), land = B(32);
    const n = CANDLES.length, step = (CX1 - CX0) / (n - 1), y0 = yOf(0.24), y1 = yOf(0.8);
    // faint grid
    const g = prog(t, land, land + 0.6);
    c.save(); c.globalAlpha = 0.18 * g; c.strokeStyle = TXT; c.lineWidth = 1;
    for (let i = 0; i <= 5; i++) { const y = lerp(y0 + 30, y1 - 30, i / 5); c.beginPath(); c.moveTo(90, y); c.lineTo(W - 90, y); c.stroke(); }
    c.restore();
    // wicks (drawn as each candle completes)
    CANDLES.forEach(([o, hi, lo, cl], j) => {
      const x = CX0 + j * step, k = prog(t, land + 0.05 + j * 0.05, land + 0.3 + j * 0.05) + hold;
      if (k <= 0) return;
      c.save(); c.strokeStyle = cl >= o ? LIME : RED; c.lineWidth = 4; c.globalAlpha = clamp(k);
      const mid = yOf((o + cl) / 2), hy = yOf(hi), ly = yOf(lo), e = ease.outCubic(clamp(k));
      c.beginPath(); c.moveTo(x, lerp(mid, hy, e)); c.lineTo(x, lerp(mid, ly, e)); c.stroke(); c.restore();
    });
    // grains
    for (const gr of this.grains) {
      const a = t0 + gr.d * 0.55, b = land + gr.d * 0.5;
      const k = hold ? 1 : prog(t, a, b);
      if (t < a - 0.6 && !hold) continue;
      const e = ease.inOutCubic(k);
      const fall = hold ? 0 : clamp((t - (a - 0.6)) / 0.6);
      const sx = gr.sx, sy = gr.sy + (1 - k) * fall * 120;
      const x = lerp(sx, gr.slot[0], e), y = lerp(sy, gr.slot[1], e) - Math.sin(e * Math.PI) * 140;
      const col = k >= 1 ? gr.col : k > 0.6 ? gr.col : '#EDE9DF';
      c.save(); c.translate(x, y); c.rotate((1 - e) * (h01(gr.sx) * 6) + (k >= 1 ? Math.PI / 2 : 0.4));
      c.fillStyle = col; c.globalAlpha = k > 0 || hold ? 1 : clamp(fall);
      if (k >= 1) { c.shadowColor = gr.col; c.shadowBlur = 10; }
      c.beginPath(); c.ellipse(0, 0, 8.5, 4.0, 0, 0, Math.PI * 2); c.fill(); c.restore();
    }
    if (!hold && t < B(32.6)) MOTION.fast = true;
  }
}
