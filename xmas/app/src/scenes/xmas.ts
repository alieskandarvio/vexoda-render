// XMAS — «شموع الميلاد» (Ali 12-09: «ما بدي يبين AI… واقعية ودقة ولقطات 4K»). Real Pexels 4K footage only (hands, no faces),
// cut on the music's grid (Mixkit 1015 «A Christmas Hero», beat 0.492 s), and the one idea: a home candle IS a chart candle.
// The trial cut (beats 1→3):
//   b0–4    a red candle's flame on black (the match strikes)            «ليلةُ الميلاد…»
//   b4–12   hands: a gold bauble on the tree · a red bauble · tying a gift · lighting candles by the tree
//   b12–16  THE HERO (41159929): three red tapers; a burning taper lights the middle one; time-cut to all three lit «…تُضاءُ الشموع.»
//   b16     THE DROP: the frame freezes, the room falls to black, the three real candles (cut out of that very frame) melt into
//           the REAL BTCUSDT daily candles of 23 · 24 · 25 December 2025 (Binance, UTC) — their flames climb into the wicks
//   b19–24  the camera pulls back to the whole of December 2025; 25 December is marked.     «وفي السوق… للشمعةِ معنىً آخر.»
// The rest (Ali 12-09 «كمّل الباقي»):
//   b24–36  the camera dives into 25 December: its daily candle opens into its 24 REAL hourly candles (Binance, UTC),
//           drawn hour by hour inside the daily candle's own body; opened 87,669 · closed 87,225.
//                                                          «العالمُ يحتفل…» → «وبيتكوين لم يأخذ إجازة.»
//   b36–48  two hands hold a phone (Pexels 6278955, its white screen tracked to 0.1 px, track.py): on it the REAL app on
//           25 December — snow falling, Santa's sleigh crossing the Home screen (recorded frame by frame on a virtual clock)
//                                                          «وتطبيقُ فيكسودا…» → «بحُلّةِ الأعياد.»
//   b48–end the same red candle as the opening, out of the black; the music's last four bars.
//                                                          «ميلادٌ مجيد، وكلُّ عامٍ وأنتم بخير.» + the logo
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
const T4 = B(24), T5 = B(36), T6 = B(48); // 25 December hour by hour · the phone · the closing candle
const DF = (wt: number) => (AR ? `CairoV@${wt}` : `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`);
const NUM = (wt: number) => `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`;
const isNum = (w: string) => /\d/.test(w) && !/[؀-ۿ]/.test(w);

type Cap = { id: string; t0: number; t1: number; l1: string; l2: string; t2?: number };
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
  const runs = s.split(/(\d[\d,.:]*)/).filter((r) => r.length).map((r) => {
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
// 25 December alone: 24 hourly slots across the chart, 86,700 → 88,800 on y 1420 → 720
const DLO = 86700, DHI = 88800, YD_T = 720, YD_B = 1420, SLOT = (XR - XL) / 24;
const yD = (p: number) => YD_B - ((p - DLO) * (YD_B - YD_T)) / (DHI - DLO);
const uH = (h: number) => 24.5 + (h + 0.5) / 24;          // the hour's centre in day units

export default class Xmas extends Scene {
  ui = new Layer2D();
  glow = new Layer2D();
  fp = new FootPass();
  logo!: Logo;
  caps: Cap[] = [];
  days: Day[] = [];
  hours: Day[] = [];
  end = 30.3;
  cut: Cut[] = [];
  wax: ImageBitmap[] = [];
  flm: ImageBitmap[] = [];
  C: Record<string, Clip> = {};
  S: Record<string, Shot> = {};

  override async init() {
    this.logo = await loadLogo();
    const ev = await (await fetch('data/xmas.json')).json();
    this.caps = ev.caps; this.end = ev.duration;
    this.days = (await (await fetch('data/btc.json')).json()).candles;
    this.hours = (await (await fetch('data/btc-1h.json')).json()).candles;
    this.cut = await (await fetch('img/xmas/cut.json')).json();
    const bmp = async (u: string) => createImageBitmap(await (await fetch(u)).blob());
    for (let i = 0; i < 3; i++) { this.wax.push(await bmp(`img/xmas/wax${i}.png`)); this.flm.push(await bmp(`img/xmas/flame${i}.png`)); }
    // a render job extracts only the clips its time range uses (footage/fetch.py): load what is there
    for (const id of ['flame', 'orn', 'ball', 'gift', 'light', 'heroA', 'heroB', 'phone', 'appx', 'candle']) { try { this.C[id] = await getClip(id); } catch { /* not in this segment */ } }
    // shots: clip, film time of the source in-point, source in-point, speed
    const mk = (id: string, at: number, inPt: number) => { if (this.C[id]) this.S[id] = new Shot(this.C[id]!, at, inPt, 1); };
    mk('flame', 0, 4.2);
    mk('orn', B(4), 2.2);
    mk('ball', B(6), 2.0);
    mk('gift', B(8), 12.0);
    mk('light', B(10), 2.5);
    mk('heroA', B(12), 2.45);              // the burning taper comes in and touches the middle wick
    mk('heroB', B(14), 10.18 - 2 * P);     // all three lit; reaches src 10.18 (the cut-out frame) on the drop
    // the phone: its calm stretch (src 4.55 → 9.18, the hands hardly move) eased over the 12 beats
    if (this.C.phone) this.S.phone = new Shot(this.C.phone, T5, 4.55, (9.18 - 4.55) / (T6 - T5));
    mk('appx', T5, 1.0);                   // the app at 2.0 s after launch: the snow is falling, the sleigh comes in at 3.0
    mk('candle', T6, 14.2);                // the opening's candle, a steady stretch
  }

  /** The shots on screen in [a, b] (video time) and the source times they need. */
  windows(): [string, number, number][] {
    return [['flame', 0, B(4)], ['orn', B(4), B(6)], ['ball', B(6), B(8)], ['gift', B(8), B(10)], ['light', B(10), B(12)], ['heroA', B(12), B(14)], ['heroB', B(14), TD + 0.7],
      ['phone', T5, T6], ['appx', T5, T6], ['candle', T6, this.end]];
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

  /** December → 25 December alone (e 0 → 1): the day's slot widens to the whole chart, y to the day's range (exponential zoom). */
  dayCam(e: number) {
    const b0 = (XR - XL) / 30, b1 = XR - XL;
    const d0 = (Y1B - Y1T) / (PHI - PLO), d1 = (YD_B - YD_T) / (DHI - DLO);
    const b = b0 * Math.pow(b1 / b0, e), d = d0 * Math.pow(d1 / d0, e);
    const x25 = lerp(wx(25), (XL + XR) / 2, e), pm = 87700, ym = lerp(wy(pm), yD(pm), e);
    return { zx: b / b0, zy: d / d0, X: (u: number) => x25 + (u - 25) * b, Y: (p: number) => ym - (p - pm) * d };
  }

  /** A rounded pill with a lime edge and a label (digits in Artegra), centred on (x, y). */
  pill(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, a: number, edge = LIME) {
    if (a <= 0) return;
    const tw = mixed(c, s, -9999, -9999, size, 700, TXT, 0) + size * 1.3, h = size * 1.75;
    c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(10,10,10,0.92)'; c.strokeStyle = edge; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(x - tw / 2, y - h / 2, tw, h, h / 2); c.fill(); c.stroke(); c.restore();
    mixed(c, s, x, y, size, 700, TXT, a);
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
    } else if (t < T5) {
      // the hero, then frozen on the drop while the room falls to black
      const dim = lerp(0, -7, ease.outCubic(prog(t, TD, TD + 0.55)));
      if (dim > -6.9) this.shot(out, 'heroB', Math.min(t, TD), { s: this.heroS(t) }, dim < 0 ? { exposure: dim, sat: lerp(1, 0.7, prog(t, TD, TD + 0.5)) } : {});
    } else if (t < T6) {
      // the phone in two hands; its white screen replaced, through the tracked homography, by the real app on 25 December
      const ap = this.S.appx!, [tex] = ap.c.frames(ap.lt(t), false);
      this.fp.draw(renderer, out, this.S.phone!, t, {
        view: { s: lerp(1.04, 1.08, prog(t, T5, T6)), y: H / 2 + 26 },
        grade: { warm: 0.06, contrast: 1.04, exposure: -0.05 },
        screen: tex ? { tex, mode: 'white', gain: 1 } : undefined,
      });
      topScrim = 0.85; vig = 0.45;
      zoom = 1 + 0.03 * (1 - prog(t, T5, T5 + 0.5, ease.outCubic));
    } else {
      // the opening's candle again, out of the black
      const exp = lerp(-6, 0, ease.outCubic(prog(t, T6, T6 + 1.1)));
      this.shot(out, 'candle', t, { s: lerp(1.02, 1.08, prog(t, T6, this.end)), fy: 0.45, y: H * 0.47 }, { exposure: exp, warm: 0.1, contrast: 1.05 });
      topScrim = 0; vig = 0.5;
    }

    // ------------------------------------------------------------ the drop: real candles → real December candles
    if (t >= TD && t < T5) {
      const d = Math.pow(2, lerp(0, -7, ease.outCubic(prog(t, TD, TD + 0.55))));
      const ePull = ease.inOutCubic(prog(t, TD + 1.65, TD + 3.35));
      const eZ = ease.inOutCubic(prog(t, T4, T4 + 2 * P));          // beat 4: into 25 December
      const day4 = t >= T4;
      const cm = day4 ? this.dayCam(eZ) : this.cam(ePull);
      topScrim = 1 - prog(t, TD, TD + 0.5);
      zoom = 1 + 0.035 * Math.min(prog(t, TD, TD + 0.06), 1 - prog(t, TD + 0.06, TD + 0.7, ease.outCubic));
      const G = this.glow; G.clear('#000'); const g = G.ctx;
      let glowUsed = false;

      // grid + price axis (behind the candles)
      const gA = prog(t, TD + 0.95, TD + 1.6);
      if (gA > 0) {
        c.save();
        const pxPer = cm.Y(PLO) - cm.Y(PLO + 1);                   // px per dollar now
        for (let p = PLO; p <= PHI; p += 500) {
          const y = cm.Y(p);
          if (y < 560 || y > 1520) continue;
          const lvl = p % 1000 === 0 ? 1 : day4 ? smoothstep(70, 120, 500 * pxPer) : 0;   // the 500s come in as the camera dives
          const ea = lvl * gA * smoothstep(560, 640, y) * (1 - smoothstep(1440, 1520, y)) * (1 - (day4 ? eZ : 0) * smoothstep(1424, 1446, y));
          if (ea <= 0.002) continue;
          c.globalAlpha = 0.16 * ea; c.strokeStyle = TXT; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(56, y); c.lineTo(W - 136, y); c.stroke();
          c.globalAlpha = 0.62 * ea; c.fillStyle = TXT2; c.font = font(NUM(500), 25); c.textAlign = 'right'; c.textBaseline = 'middle'; c.direction = 'ltr';
          c.fillText(p.toLocaleString('en-US'), W - 22, y);
        }
        c.restore();
      }

      // the 28 other days (only once the camera starts to pull back)
      const aO = prog(ePull, 0.02, 0.45) * (1 - prog(eZ, 0, 0.45));
      const bw = BODY_W * cm.zx, ww = day4 ? lerp(2.4, 3, eZ) : Math.max(2.4, 2.4 * Math.sqrt(cm.zx));
      if (aO > 0) for (const [day, o, h, l, cl] of this.days) {
        if (day >= (day4 ? 25 : 23) && day <= 25) continue;
        const x = cm.X(day);
        if (x < -bw || x > W + bw) continue;
        this.candle(c, x, cm.Y(o), cm.Y(cl), cm.Y(h), cm.Y(l), bw, ww, cl >= o ? LIME : RED, aO);
      }

      // the three: morph from the cut-outs
      const waxA = prog(t, TD, TD + 0.08);
      if (!day4) this.cut.forEach((q, i) => {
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

      // ---- beat 4: 25 December's daily candle opens into its 24 real hours
      if (day4) {
        const [, o, h, l, cl] = this.days[24]!;
        const x = cm.X(25), up = cl >= o, col = up ? LIME : RED;
        const tH0 = T4 + 2 * P, dtH = (4 * P) / 24;                  // the hours land from b26 to b30, one every 0.082 s
        // the daily candle: its body widens over the whole day and stays behind as a ghost of itself
        const ghost = ease.inOutCubic(prog(t, T4 + 1.3 * P, tH0 + 0.6 * P));   // dim before the hours draw over it
        const bw25 = BODY_W * cm.zx * lerp(1, 1.85, eZ);
        const yo = cm.Y(o), yc = cm.Y(cl);
        c.save();
        c.globalAlpha = lerp(1, 0.13, ghost); c.fillStyle = col;
        c.fillRect(x - bw25 / 2, Math.min(yo, yc), bw25, Math.max(2, Math.abs(yc - yo)));
        c.globalAlpha = 0.45 * prog(eZ, 0.5, 1); c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([10, 9]);
        c.strokeRect(x - bw25 / 2, Math.min(yo, yc), bw25, Math.max(2, Math.abs(yc - yo)));
        c.setLineDash([]);
        c.globalAlpha = 1 - prog(t, tH0, tH0 + 2 * P); c.lineWidth = ww; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, cm.Y(h)); c.lineTo(x, Math.min(yo, yc)); c.moveTo(x, Math.max(yo, yc)); c.lineTo(x, cm.Y(l)); c.stroke();
        c.restore();
        // the open, as a dashed level with its label (left, under the line: the first hours rise above it)
        const eO = ease.outCubic(prog(t, tH0 - 0.1, tH0 + 0.35));
        if (eO > 0) {
          c.save(); c.globalAlpha = 0.55 * eO; c.strokeStyle = TXT2; c.lineWidth = 2; c.setLineDash([4, 8]);
          c.beginPath(); c.moveTo(XL, yo); c.lineTo(lerp(XL, XR, eO), yo); c.stroke(); c.restore();
          this.pill(c, AR ? `افتتح ${Math.round(o).toLocaleString('en-US')}` : `Open ${Math.round(o).toLocaleString('en-US')}`, XL + 138, yo + 92 + (1 - eO) * 14, 30, eO, TXT2);
        }
        // the hours, drawn one by one from the open
        let last = -1;
        for (const [hr, ho, hh, hl, hc] of this.hours) {
          const k = ease.outCubic(prog(t, tH0 + hr * dtH, tH0 + hr * dtH + 0.22));
          if (k <= 0) break;
          last = hr;
          const xh = cm.X(uH(hr)), yO = yD(ho), yC = lerp(yO, yD(hc), k);
          const top = Math.min(yO, yC), bot = Math.max(yO, yC);
          this.candle(c, xh, yO, yC, lerp(top, yD(hh), k), lerp(bot, yD(hl), k), 22, 3, hc >= ho ? LIME : RED, Math.min(1, k * 1.6));
        }
        // the hour now being drawn, riding above the chart
        const eN = prog(t, tH0 - 0.05, tH0 + 0.1) * (1 - prog(t, tH0 + 4 * P + 0.25, tH0 + 4 * P + 0.6));
        if (eN > 0 && last >= 0) {
          const xh = cm.X(uH(last));
          c.save(); c.globalAlpha = 0.5 * eN; c.strokeStyle = LIME; c.lineWidth = 2;
          c.beginPath(); c.moveTo(xh, YD_T - 6); c.lineTo(xh, YD_B); c.stroke(); c.restore();
          this.pill(c, `${String(last).padStart(2, '0')}:00`, clamp(xh, XL + 40, XR - 40), YD_T - 46, 26, eN);
        }
        // the close, when the last hour lands (right, under the line)
        const eC = ease.outCubic(prog(t, tH0 + 4 * P - 0.05, tH0 + 4 * P + 0.4));
        if (eC > 0) {
          c.save(); c.globalAlpha = 0.6 * eC; c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([4, 8]);
          c.beginPath(); c.moveTo(XR, yc); c.lineTo(lerp(XR, XL, eC), yc); c.stroke(); c.restore();
          this.pill(c, AR ? `أغلق ${Math.round(cl).toLocaleString('en-US')}` : `Close ${Math.round(cl).toLocaleString('en-US')}`, XR - 150, yc + 78 + (1 - eC) * 14, 30, eC, col);
        }
        // the hours under the chart
        const eX = prog(t, T4 + 1.5 * P, T4 + 2.5 * P);
        if (eX > 0) for (const hr of [0, 6, 12, 18, 24]) {
          const xx = hr === 24 ? XR : cm.X(24.5 + hr / 24);
          c.save(); c.globalAlpha = 0.7 * eX; c.font = font(NUM(500), 25); c.fillStyle = TXT2; c.textBaseline = 'middle'; c.direction = 'ltr';
          c.textAlign = hr === 0 ? 'left' : hr === 24 ? 'right' : 'center'; c.fillText(`${String(hr).padStart(2, '0')}:00`, xx, YD_B + 44); c.restore();
        }
      }

      // the axis words and the instrument, after the pull-back
      const eA = prog(ePull, 0.55, 1);
      if (eA > 0) {
        const eD = 1 - prog(eZ, 0, 0.3);
        mixed(c, AR ? '1 ديسمبر' : 'Dec 1', cm.X(1) + 22, cm.Y(PLO) + 58, 30, 600, TXT2, eA * eD);
        mixed(c, AR ? '31 ديسمبر' : 'Dec 31', cm.X(31) - 26, cm.Y(PLO) + 58, 30, 600, TXT2, eA * eD);
        c.save(); c.globalAlpha = eA * 0.9; c.font = font(NUM(700), 30); c.fillStyle = TXT; c.textBaseline = 'middle'; c.direction = 'ltr';
        c.textAlign = 'left'; c.fillText('BTC / USDT', 56, Y1T - 62);
        c.restore();
        const r1 = AR ? 'يومي · 2025' : 'Daily · 2025', r2 = AR ? 'ساعة بساعة · UTC' : 'Hourly · UTC', eR = prog(eZ, 0.4, 0.9);
        const w1 = mixed(c, r1, -9999, -9999, 28, 600, TXT2, 0), w2 = mixed(c, r2, -9999, -9999, 28, 600, TXT2, 0);
        mixed(c, r1, W - 56 - w1 / 2, Y1T - 62, 28, 600, TXT2, eA * 0.85 * (1 - eR));
        mixed(c, r2, W - 56 - w2 / 2, Y1T - 62, 28, 600, TXT2, eA * 0.85 * eR);
      }
      // 25 December, marked — then, in beat 4, the tag becomes the chart's date under the hours
      const eH = ease.outCubic(prog(t, TD + 3.2, TD + 3.65));
      if (eH > 0) {
        const [, , h, l] = this.days[24]!;
        const x = cm.X(25), yh = cm.Y(h), yl = cm.Y(l);
        const col = eH * (1 - prog(eZ, 0, 0.3));
        const r = 22, top = yh - 26, bot = yl + 26;
        const ty0 = top - 118 + (1 - eH) * 16;
        if (col > 0) {
          c.save(); c.globalAlpha = 0.16 * col; c.fillStyle = LIME;
          c.beginPath(); c.roundRect(x - r, top, 2 * r, bot - top, r); c.fill();
          c.globalAlpha = col; c.strokeStyle = LIME; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x - r, top, 2 * r, bot - top, r); c.stroke();
          c.beginPath(); c.moveTo(x, top); c.lineTo(x, ty0 + 34); c.stroke();
          c.restore();
        }
        const tw = mixed(c, AR ? '25 ديسمبر 2025' : '25 Dec 2025', -9999, -9999, 36, 700, TXT, 0) + 48;
        const k4 = day4 ? ease.inOutCubic(prog(t, T4, T4 + 2.2 * P)) : 0;
        const x0 = day4 ? clamp(wx(25), tw / 2 + 24, W - tw / 2 - 24) : clamp(x, tw / 2 + 24, W - tw / 2 - 24);
        const y0 = day4 ? wy(this.days[24]![2]) - 26 - 118 : ty0;
        this.pill(c, AR ? '25 ديسمبر 2025' : '25 Dec 2025', lerp(x0, W / 2, k4), lerp(y0, YD_B + 118, k4), 36, eH);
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
      const out1 = cp.id === 'c6' ? 1 : 1 - prog(t, cp.t1 - 0.14, cp.t1);
      const t2 = cp.t2 ?? cp.t0 + 0.22;
      if (!cp.l2) rise(c, cp.l1, W / 2, 400, t, cp.t0, { size: 86, wt: 800, col: TXT, alpha: out1, maxW: W - 140 });
      else if (cp.id === 'c6') {
        // the greeting: both lines large, over the black above the candle
        rise(c, cp.l1, W / 2, 330, t, cp.t0, { size: 104, wt: 800, col: TXT, alpha: out1, maxW: W - 140, step: 0.12 });
        rise(c, cp.l2, W / 2, 462, t, t2, { size: 74, wt: 700, col: LIME, alpha: out1, maxW: W - 120, step: 0.1 });
      } else {
        rise(c, cp.l1, W / 2, 352, t, cp.t0, { size: 66, wt: 700, col: TXT, alpha: out1, maxW: W - 160 });
        rise(c, cp.l2, W / 2, 452, t, t2, { size: 88, wt: 800, col: LIME, alpha: out1, maxW: W - 120 });
      }
    }
    const la = 0.75 * ease.outCubic(prog(t, 0.4, 1.0)) * (1 - prog(t, T6 - 0.25, T6 + 0.2));
    if (la > 0) { c.save(); c.translate(W / 2 - 120, 118); drawLockup(c, this.logo, 240, { alpha: la, vCol: LIME, lCol: TXT }); c.restore(); }
    // the closing lockup, under the candle
    const lb = ease.outCubic(prog(t, B(52), B(52) + 0.7));
    if (lb > 0) { const lw = 380; c.save(); c.translate(W / 2 - lw / 2, 1650 + (1 - lb) * 18); drawLockup(c, this.logo, lw, { alpha: lb, vCol: LIME, lCol: TXT }); c.restore(); }

    comp.draw(renderer, U.upload(), out);
    fade = prog(t, this.end - 0.7, this.end);
    return { flat: 0, bloom: 0.3, bloomThreshold: 0.85, halation: 0.1, ca: 0.2, grain: 0.035, vignette: vig, zoom, zblur: 0, flash: 0, fade };
  }
}
