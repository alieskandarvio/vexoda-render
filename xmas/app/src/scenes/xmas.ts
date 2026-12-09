// XMAS — «شموع الميلاد» (Ali 12-09: «ما بدي يبين AI… واقعية ودقة ولقطات 4K»). Real Pexels 4K footage only (hands, no faces),
// cut on the music's grid (Mixkit 1015 «A Christmas Hero», beat 0.492 s), and the one idea: a home candle IS a chart candle.
// The trial cut (beats 1→3):
//   b0–4    a red candle's flame on black (the match strikes)            «ليلةُ الميلاد…»
//   b4–12   hands: a gold bauble on the tree · a red bauble · tying a gift · lighting candles by the tree
//   b12–16  THE HERO (41159929): three red tapers; a burning taper lights the middle one; time-cut to all three lit «…تُضاءُ الشموع.»
//   b16     THE DROP: the frame freezes, the room falls to black, the three real candles (cut out of that very frame) melt into
//           the REAL BTCUSDT daily candles of 23 · 24 · 25 December 2025 (Binance, UTC) — their flames climb into the wicks
//   b19–24  the camera pulls back to the whole of December 2025; 25 December is marked.     «وفي السوق… للشمعةِ معنىً آخر.»
// Time runs left → right in every language. All motion is a pure function of t.
import * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT } from '../engine/gl';
import { clip as getClip, Shot, FootPass, type View, type Grade, type Clip } from '../engine/footage';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog, smoothstep, MOTION } from '../engine/util';
import { loadLogo, drawLockup, type Logo } from './_vx';

const LANG = 'ar' as 'ar' | 'en';
const AR = LANG === 'ar';
const TXT = '#F3F1EC', TXT2 = '#C9C4B8', LIME = '#92C720', RED = '#E5484D';
const P = 0.492;
const B = (k: number) => k * P;
const TD = B(16);                       // the drop
const D_END = B(24);
const DF = (wt: number) => (AR ? `CairoV@${wt}` : `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`);
const NUM = (wt: number) => `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`;
const isNum = (w: string) => /\d/.test(w) && !/[؀-ۿ]/.test(w);

type Cap = { id: string; t0: number; t1: number; l1: string; l2: string };
type Cut = { i: number; wax: [number, number, number, number]; cupTop: number; top: number; bot: number; edgeL: [number, number]; edgeR: [number, number]; flame: [number, number, number, number]; flameC: [number, number]; flameTop: number };
type Day = [number, number, number, number, number];   // day, open, high, low, close

/** A caption line whose words rise in one by one from t0 (blur → sharp). */
function rise(c: CanvasRenderingContext2D, s: string, cx: number, cy: number, t: number, t0: number, o: { size: number; wt: number; col: string; step?: number; alpha?: number; maxW?: number }) {
  const ws = s.split(' ');
  let size = o.size;
  const sp = () => size * 0.28;
  const meas = () => ws.map((w) => { c.font = font(isNum(w) ? NUM(o.wt) : DF(o.wt), size); c.direction = AR ? 'rtl' : 'ltr'; return c.measureText(w).width; });
  let wd = meas();
  while (o.maxW && wd.reduce((a, b) => a + b, 0) + sp() * (ws.length - 1) > o.maxW && size > 24) { size -= 2; wd = meas(); }
  const tot = wd.reduce((a, b) => a + b, 0) + sp() * (ws.length - 1);
  let x = AR ? cx + tot / 2 : cx - tot / 2;
  ws.forEach((w, i) => {
    if (AR) x -= wd[i]!;
    const k = prog(t, t0 + i * (o.step ?? 0.08), t0 + i * (o.step ?? 0.08) + 0.36);
    if (k > 0) {
      const e = ease.outCubic(k);
      c.save(); c.globalAlpha *= e * (o.alpha ?? 1);
      c.font = font(isNum(w) ? NUM(o.wt) : DF(o.wt), size); c.direction = AR ? 'rtl' : 'ltr';
      c.textAlign = 'left'; c.textBaseline = 'middle';
      if (k < 1) { c.filter = `blur(${(1 - e) * 9}px)`; MOTION.fast = true; }
      c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 26;
      c.fillStyle = o.col; c.fillText(w, x, cy + (1 - e) * 18);
      c.restore();
    }
    if (!AR) x += wd[i]! + sp(); else x -= sp();
  });
}
/** Digits in Artegra, words in the caption face, centred on cx (reading order). */
function mixed(c: CanvasRenderingContext2D, s: string, cx: number, cy: number, size: number, wt: number, col: string, alpha = 1) {
  const runs = s.split(/(\d[\d,.]*)/).filter((r) => r.length).map((r) => {
    const num = /^\d/.test(r), fam = num ? NUM(wt) : DF(wt), sz = num ? size * 0.9 : size;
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
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: [number, number, number], b: [number, number, number], k: number) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i]!, k))).join(',')})`;
const WAX: [number, number, number] = [238, 22, 20];

// ---------------------------------------------------------------- the chart: December 2025 in "world" px (the pulled-back layout)
const XL = 96, XR = 952, Y1T = 650, Y1B = 1390, PLO = 83000, PHI = 95000;
const wx = (day: number) => XL + ((day - 1) * (XR - XL)) / 30;
const wy = (p: number) => Y1B - ((p - PLO) / (PHI - PLO)) * (Y1B - Y1T);
const BODY_W = 15;
// the close-up the three candles first become: days 23 · 24 · 25 at x 280 · 450 · 620, 86,420 → y 1500, 0.3175 px per dollar
const CL_X = 450, CL_DX = 170, CL_K = 0.3175, CL_P0 = 86420, CL_Y0 = 1500, FP = 87700;
const ZX0 = CL_DX / ((XR - XL) / 30), ZY0 = CL_K / ((Y1B - Y1T) / (PHI - PLO));
const C0: [number, number] = [CL_X, CL_Y0 - (FP - CL_P0) * CL_K];

export default class Xmas extends Scene {
  ui = new Layer2D();
  glow = new Layer2D();
  fp = new FootPass();
  logo!: Logo;
  caps: Cap[] = [];
  days: Day[] = [];
  cut: Cut[] = [];
  wax: ImageBitmap[] = [];
  flm: ImageBitmap[] = [];
  C: Record<string, Clip> = {};
  S: Record<string, Shot> = {};

  override async init() {
    this.logo = await loadLogo();
    this.caps = (await (await fetch('data/xmas.json')).json()).caps;
    this.days = (await (await fetch('data/btc.json')).json()).candles;
    this.cut = await (await fetch('img/xmas/cut.json')).json();
    const bmp = async (u: string) => createImageBitmap(await (await fetch(u)).blob());
    for (let i = 0; i < 3; i++) { this.wax.push(await bmp(`img/xmas/wax${i}.png`)); this.flm.push(await bmp(`img/xmas/flame${i}.png`)); }
    // a render job extracts only the clips its time range uses (footage/fetch.py): load what is there
    for (const id of ['flame', 'orn', 'ball', 'gift', 'light', 'heroA', 'heroB']) { try { this.C[id] = await getClip(id); } catch { /* not in this segment */ } }
    // shots: clip, film time of the source in-point, source in-point, speed
    const mk = (id: string, at: number, inPt: number) => { if (this.C[id]) this.S[id] = new Shot(this.C[id]!, at, inPt, 1); };
    mk('flame', 0, 4.2);
    mk('orn', B(4), 2.2);
    mk('ball', B(6), 2.0);
    mk('gift', B(8), 12.0);
    mk('light', B(10), 2.5);
    mk('heroA', B(12), 2.45);              // the burning taper comes in and touches the middle wick
    mk('heroB', B(14), 10.18 - 2 * P);     // all three lit; reaches src 10.18 (the cut-out frame) on the drop
  }

  /** The shots on screen in [a, b] (video time) and the source times they need. */
  windows(): [string, number, number][] {
    return [['flame', 0, B(4)], ['orn', B(4), B(6)], ['ball', B(6), B(8)], ['gift', B(8), B(10)], ['light', B(10), B(12)], ['heroA', B(12), B(14)], ['heroB', B(14), TD + 0.7]];
  }
  override async prepare(t0: number, t1: number) {
    const need: Promise<void>[] = [];
    for (const [k, a, z] of this.windows()) {
      if (z < t0 - 0.05 || a > t1 + 0.05) continue;
      const s = this.S[k];
      if (!s) throw new Error(`clip ${k} needed at ${t0.toFixed(3)}–${t1.toFixed(3)} but not extracted`);
      need.push(k === 'heroB' ? s.need(clamp(t0, a, TD), clamp(t1, a, TD)) : s.need(clamp(t0, a, z), clamp(t1, a, z)));
    }
    await Promise.all(need);
  }

  shot(out: THREE.WebGLRenderTarget, id: string, t: number, view: View, grade: Grade = {}) {
    this.fp.draw(this.ctx.renderer, out, this.S[id]!, t, { view, grade });
  }

  /** The hero framing: a slow push from b12 to the drop, then held. */
  heroS(t: number) { return lerp(1.0, 1.03, prog(t, B(12), TD)); }

  /** Close-up → December: the camera over the world layout (non-uniform zoom, exponential), e 0 → 1. */
  cam(e: number) {
    const zx = Math.pow(ZX0, 1 - e), zy = Math.pow(ZY0, 1 - e);
    const F: [number, number] = [wx(24), wy(FP)];
    const cx = lerp(C0[0], F[0], e), cy = lerp(C0[1], F[1], e);
    return { zx, zy, X: (day: number) => cx + (wx(day) - F[0]) * zx, Y: (p: number) => cy + (wy(p) - F[1]) * zy };
  }

  /** One chart candle (screen px). */
  candle(c: CanvasRenderingContext2D, x: number, yo: number, yc: number, yh: number, yl: number, bw: number, ww: number, col: string, a = 1, glow = 0) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a; c.fillStyle = col; c.strokeStyle = col;
    if (glow > 0) { c.shadowColor = col; c.shadowBlur = glow; }
    const top = Math.min(yo, yc), bot = Math.max(yo, yc), h = Math.max(2, bot - top);
    c.lineWidth = ww; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, yh); c.lineTo(x, top); c.moveTo(x, top + h); c.lineTo(x, yl); c.stroke();
    c.fillRect(x - bw / 2, top, bw, h);
    c.restore();
  }

  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t, U = this.ui; U.clear(); const c = U.ctx;
    clearRT(renderer, out, [0.004, 0.004, 0.0035], 1);
    let zoom = 1, fade = 0, vig = 0.35, topScrim = 1;
    const k = 0.5 * this.heroS(TD);                                   // source px → screen px of the frozen hero frame
    const SX = (x: number) => W / 2 + (x - 1080) * k, SY = (y: number) => H / 2 + (y - 1920) * k;

    // ------------------------------------------------------------ footage
    if (t < B(4)) {
      const exp = lerp(-7, 0, ease.outCubic(prog(t, 0.1, 0.8)));
      this.shot(out, 'flame', t, { s: lerp(1.18, 1.3, prog(t, 0, B(4))), fy: 0.47 }, { exposure: exp, warm: 0.1, contrast: 1.05 });
    } else if (t < B(6)) {
      this.shot(out, 'orn', t, { s: lerp(1.1, 1.02, prog(t, B(4), B(6))), fy: 0.45 }, { warm: 0.12, contrast: 1.06, exposure: -0.12 });
    } else if (t < B(8)) {
      this.shot(out, 'ball', t, { s: lerp(1.0, 1.07, prog(t, B(6), B(8))), fy: 0.52 }, { exposure: -0.55, warm: 0.35, contrast: 1.12, sat: 1.05 });
      vig = 0.6;
    } else if (t < B(10)) {
      this.shot(out, 'gift', t, { s: lerp(1.12, 1.03, prog(t, B(8), B(10))), fy: 0.5 }, { warm: 0.15, contrast: 1.06, exposure: -0.1 });
    } else if (t < B(12)) {
      this.shot(out, 'light', t, { s: lerp(1.0, 1.06, prog(t, B(10), B(12))), fx: 0.55, fy: 0.45 }, { warm: 0.18, contrast: 1.06, exposure: -0.15 });
    } else if (t < B(14)) {
      this.shot(out, 'heroA', t, { s: this.heroS(t) });
    } else {
      // the hero, then frozen on the drop while the room falls to black
      const dim = lerp(0, -7, ease.outCubic(prog(t, TD, TD + 0.55)));
      if (dim > -6.9) this.shot(out, 'heroB', Math.min(t, TD), { s: this.heroS(t) }, dim < 0 ? { exposure: dim, sat: lerp(1, 0.7, prog(t, TD, TD + 0.5)) } : {});
    }

    // ------------------------------------------------------------ the drop: real candles → real December candles
    if (t >= TD) {
      const d = Math.pow(2, lerp(0, -7, ease.outCubic(prog(t, TD, TD + 0.55))));
      const ePull = ease.inOutCubic(prog(t, TD + 1.65, TD + 3.35));
      const cm = this.cam(ePull);
      topScrim = 1 - prog(t, TD, TD + 0.5);
      zoom = 1 + 0.035 * Math.min(prog(t, TD, TD + 0.06), 1 - prog(t, TD + 0.06, TD + 0.7, ease.outCubic));
      const G = this.glow; G.clear('#000'); const g = G.ctx;
      let glowUsed = false;

      // grid + price axis (behind the candles)
      const gA = prog(t, TD + 0.95, TD + 1.6);
      if (gA > 0) {
        c.save();
        for (let p = PLO; p <= PHI; p += 1000) {
          const y = cm.Y(p);
          if (y < 560 || y > 1520) continue;
          const ea = gA * smoothstep(560, 640, y) * (1 - smoothstep(1440, 1520, y));
          c.globalAlpha = 0.16 * ea; c.strokeStyle = TXT; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(56, y); c.lineTo(W - 118, y); c.stroke();
          c.globalAlpha = 0.62 * ea; c.fillStyle = TXT2; c.font = font(NUM(500), 25); c.textAlign = 'right'; c.textBaseline = 'middle'; c.direction = 'ltr';
          c.fillText(p.toLocaleString('en-US'), W - 22, y);
        }
        c.restore();
      }

      // the 28 other days (only once the camera starts to pull back)
      const aO = prog(ePull, 0.02, 0.45);
      const bw = BODY_W * cm.zx, ww = Math.max(2.4, 2.4 * Math.sqrt(cm.zx));
      if (aO > 0) for (const [day, o, h, l, cl] of this.days) {
        if (day >= 23 && day <= 25) continue;
        const x = cm.X(day);
        if (x < -bw || x > W + bw) continue;
        this.candle(c, x, cm.Y(o), cm.Y(cl), cm.Y(h), cm.Y(l), bw, ww, cl >= o ? LIME : RED, aO);
      }

      // the three: morph from the cut-outs
      const waxA = prog(t, TD, TD + 0.08);
      this.cut.forEach((q, i) => {
        const [day, o, h, l, cl] = this.days[22 + i]!;
        const up = cl >= o, col = hex(up ? LIME : RED);
        const em = ease.inOutCubic(prog(t, TD + 0.25 + i * 0.1, TD + 1.05 + i * 0.1));
        const eW = ease.inOutCubic(prog(t, TD + 0.75 + i * 0.1, TD + 1.45 + i * 0.1));
        const x1 = cm.X(day), yTop = cm.Y(Math.max(o, cl)), yBot = cm.Y(Math.min(o, cl));
        // the real candle on screen
        const topC = (q.edgeL[0] * q.cupTop + q.edgeL[1] + q.edgeR[0] * q.cupTop + q.edgeR[1]) / 2;
        const midY = (q.cupTop + q.bot) / 2, realW = (q.edgeR[0] - q.edgeL[0]) * midY + q.edgeR[1] - q.edgeL[1];
        const rx = SX(topC), rTop = SY(q.cupTop), rBot = SY(q.bot);
        // the morphing box: anchor (topC, cupTop) of the source goes to (ax, ay); source px scale (kx, ky)
        const ax = lerp(rx, x1, em), ay = lerp(rTop, yTop, em);
        const kx = lerp(k, bw / realW, em), ky = lerp(k, (yBot - yTop) / (q.bot - q.cupTop), em);
        const boxTop = ay, boxBot = lerp(rBot, yBot, em), boxW = realW * kx;
        // 1) the photographed wax, squashing, fading out under 2) a flat body in the chart colour
        const imgA = waxA * (1 - smoothstep(0.45, 0.85, em));
        if (imgA > 0) {
          c.save(); c.globalAlpha = imgA;
          // squash into the body and stand the (slightly leaning) taper upright as it goes
          const lean = (q.edgeL[0] + q.edgeR[0]) / 2;
          c.translate(ax, ay); c.scale(kx, ky); c.transform(1, 0, -lean * em, 1, 0, 0); c.translate(-topC, -q.cupTop);
          c.drawImage(this.wax[i]!, q.wax[0], q.wax[1], q.wax[2], q.wax[3]);
          c.restore();
        }
        const flatA = smoothstep(0.25, 0.7, em);
        if (flatA > 0) {
          const colNow = mix(WAX, col, smoothstep(0.5, 1, em));
          c.save(); c.globalAlpha = flatA; c.fillStyle = colNow; c.shadowColor = colNow; c.shadowBlur = 22 * flatA;
          c.fillRect(ax - boxW / 2, boxTop, boxW, Math.max(2, boxBot - boxTop)); c.restore();
        }
        // 3) the wicks grow to the day's real high and low; the flame rides the upper wick up and goes out
        const yH = cm.Y(h), yL = cm.Y(l);
        const tipY = lerp(boxTop, yH, eW);
        if (eW > 0) {
          c.save(); c.strokeStyle = mix(WAX, col, smoothstep(0.5, 1, em)); c.lineWidth = ww; c.lineCap = 'round';
          c.beginPath(); c.moveTo(ax, boxTop); c.lineTo(ax, tipY); c.moveTo(ax, boxBot); c.lineTo(ax, lerp(boxBot, yL, eW)); c.stroke(); c.restore();
        }
        const fA = (1 - d) * (1 - ease.inCubic(eW));
        if (fA > 0.002) {
          const fs = k * lerp(1, 0.3, eW);
          g.save(); g.globalAlpha = fA; g.globalCompositeOperation = 'lighter';
          // the flame where it really burns (its own x, not the taper's axis), drifting onto the wick as the body forms
          const fx = ax + (SX(q.flameC[0]) - rx) * (1 - em);
          g.translate(fx, em > 0 ? tipY : rTop); g.scale(fs, fs); g.translate(-q.flameC[0], -q.cupTop);
          g.drawImage(this.flm[i]!, q.flame[0], q.flame[1], q.flame[2], q.flame[3]);
          g.restore(); glowUsed = true;
        }
        // once settled: a plain chart candle (identical geometry) — the pull-back moves it with the others
        if (em >= 1 && eW >= 1) this.candle(c, x1, cm.Y(o), cm.Y(cl), yH, yL, bw, ww, up ? LIME : RED, 1);
      });

      // the axis words and the instrument, after the pull-back
      const eA = prog(ePull, 0.55, 1);
      if (eA > 0) {
        mixed(c, AR ? '1 ديسمبر' : 'Dec 1', cm.X(1) + 22, cm.Y(PLO) + 58, 30, 600, TXT2, eA);
        mixed(c, AR ? '31 ديسمبر' : 'Dec 31', cm.X(31) - 26, cm.Y(PLO) + 58, 30, 600, TXT2, eA);
        c.save(); c.globalAlpha = eA * 0.9; c.font = font(NUM(700), 30); c.fillStyle = TXT; c.textBaseline = 'middle'; c.direction = 'ltr';
        c.textAlign = 'left'; c.fillText('BTC / USDT', 56, Y1T - 62);
        c.restore();
        mixed(c, AR ? 'يومي · 2025' : 'Daily · 2025', W - 150, Y1T - 62, 28, 600, TXT2, eA * 0.85);
      }
      // 25 December, marked
      const eH = ease.outCubic(prog(t, TD + 3.2, TD + 3.65));
      if (eH > 0) {
        const [, o, h, l] = this.days[24]!;
        const x = cm.X(25), yh = cm.Y(h), yl = cm.Y(l);
        c.save(); c.globalAlpha = 0.16 * eH; c.fillStyle = LIME;
        const r = 22, top = yh - 26, bot = yl + 26;
        c.beginPath(); c.roundRect(x - r, top, 2 * r, bot - top, r); c.fill();
        c.globalAlpha = eH; c.strokeStyle = LIME; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x - r, top, 2 * r, bot - top, r); c.stroke();
        // the tag
        const ty = top - 118 + (1 - eH) * 16;
        c.beginPath(); c.moveTo(x, top); c.lineTo(x, ty + 34); c.stroke();
        c.restore();
        c.save(); c.globalAlpha = eH;
        const tw = mixed(c, AR ? '25 ديسمبر 2025' : '25 Dec 2025', -9999, -9999, 36, 700, TXT, 0) + 48;
        const tx = clamp(x, tw / 2 + 24, W - tw / 2 - 24);
        c.fillStyle = 'rgba(10,10,10,0.92)'; c.strokeStyle = LIME; c.lineWidth = 2.5;
        c.beginPath(); c.roundRect(tx - tw / 2, ty - 32, tw, 64, 32); c.fill(); c.stroke();
        c.restore();
        mixed(c, AR ? '25 ديسمبر 2025' : '25 Dec 2025', tx, ty, 36, 700, TXT, eH);
        void o;
      }
      if (glowUsed) comp.draw(renderer, G.upload(), out, { mode: 'add' });
      if (t < TD + 1.6) MOTION.fast = true;
    }

    // ------------------------------------------------------------ captions (top), brand
    if (topScrim > 0) {
      const gr = c.createLinearGradient(0, 0, 0, 680); gr.addColorStop(0, `rgba(0,0,0,${0.62 * topScrim})`); gr.addColorStop(0.55, `rgba(0,0,0,${0.36 * topScrim})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.save(); c.globalCompositeOperation = 'destination-over'; c.fillStyle = gr; c.fillRect(0, 0, W, 680); c.restore();
    }
    for (const cp of this.caps) {
      if (t < cp.t0 || t > cp.t1 + 0.01) continue;
      const out1 = cp.id === 'c3' ? 1 : 1 - prog(t, cp.t1 - 0.14, cp.t1);
      if (!cp.l2) rise(c, cp.l1, W / 2, 400, t, cp.t0, { size: 86, wt: 800, col: TXT, alpha: out1, maxW: W - 140 });
      else {
        rise(c, cp.l1, W / 2, 352, t, cp.t0, { size: 66, wt: 700, col: TXT, alpha: out1, maxW: W - 160 });
        rise(c, cp.l2, W / 2, 452, t, cp.t0 + 0.22, { size: 88, wt: 800, col: LIME, alpha: out1, maxW: W - 120 });
      }
    }
    const la = 0.75 * ease.outCubic(prog(t, 0.4, 1.0));
    if (la > 0) { c.save(); c.translate(W / 2 - 120, 118); drawLockup(c, this.logo, 240, { alpha: la, vCol: LIME, lCol: TXT }); c.restore(); }

    comp.draw(renderer, U.upload(), out);
    fade = prog(t, D_END - 0.5, D_END);
    return { flat: 0, bloom: 0.3, bloomThreshold: 0.85, halation: 0.1, ca: 0.2, grain: 0.035, vignette: vig, zoom, zblur: 0, flash: 0, fade };
  }
}
