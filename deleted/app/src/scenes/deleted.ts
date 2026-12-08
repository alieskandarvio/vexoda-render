// «المشاهد المحذوفة» — trial 1 (Ali 12-08: «بدي فيديو بطريقة جديدة… كأنو طالع من بريمير وأفتر إفكتس»; ideas 2 + 3 merged).
// A guru's reel (real Pexels footage: the selfie in a luxury car, a convertible at sunset, a yacht, a confetti party), cut on the
// beat of a cheap trap loop, with a social-reel interface of our own (generic icons, our own layout). On «تابِعْ توصياتي» the reel
// FREEZES (tape stop, glitch), its interface falls off the frame and bounces, the frame shrinks into the program monitor of an
// editing timeline: V1 = the reel (4 s), V2 «أنت» = a hidden track. A finger drags the playhead back: the reel plays backward,
// the playhead leaves the reel and runs into the hidden track's red clips; it snaps on the first, the track's eye turns on, and
// the monitor pushes in to the deleted scene: 03:12 at night, a man in bed lit by his phone — «أُغلقت جميع صفقاتك».
// Every number comes from data/plan.json (the sound mix reads the same file). All motion is a pure function of t.
import * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT } from '../engine/gl';
import { clip as getClip, Shot, FootPass, type View, type Grade, type Window, type Clip } from '../engine/footage';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog } from '../engine/util';

const TXT = '#F3F1EC', TXT2 = '#B9B6AE', LIME = '#92C720', RED = '#E5484D', RED2 = '#FF5A5F';
const AR_F = (wt: number) => `CairoV@${wt}`;
const NUM_F = (wt: number) => `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`;
const h01 = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

type Seg = { clip: string; a: number; b: number; src: number };
type Del = { id: string; a: number; b: number; src: number; clock: string; label: string };
type Plan = {
  D: number; music: { beat: number }; reel: Seg[]; freeze: number; glitch: [number, number];
  fall: { t0: number; g: number; floor: number; e: number }; nle: [number, number]; press: number; scrub: [number, number];
  snap: number; eye: number; expand: [number, number]; deleted: Del[]; more: [number, number][]; notif: number; fade: [number, number];
};

// ---- layout (logical px, 1080 x 1920)
const MON = { s: 0.5, cx: 540, cy: 626 };                 // the program monitor: the reel frame at half size
const TL = { x0: 24, x1: 1056, y0: 1150, y1: 1840 };      // the timeline panel
const TX0 = 236, TX1 = 1032;                               // the tracks' time area
const RUL = { y0: 1170, y1: 1226 };
const TRK = { v2: [1248, 1372], v1: [1388, 1512], a1: [1528, 1610] } as const;

export default class Deleted extends Scene {
  bg = new Layer2D();
  ui = new Layer2D();
  fp = new FootPass();
  P!: Plan;
  C: Record<string, Clip> = {};
  S: Record<string, Shot> = {};
  wave: number[] = [];

  override async init() {
    this.P = await (await fetch('data/plan.json')).json();
    for (const id of ['selfie', 'conv', 'yacht', 'party', 'night']) {
      this.C[id] = await getClip(id);
      this.S[id] = new Shot(this.C[id]!, 0, 0, 1);              // lt(t) = t: every draw passes the source time itself
    }
    for (let i = 0; i < 400; i++) this.wave.push(0.25 + 0.75 * Math.pow(h01(i * 2.3), 1.6) * (0.55 + 0.45 * Math.abs(Math.sin(i * 0.37))));
  }

  // ---------------------------------------------------------------- time maps
  /** The playhead's project time at film time t (the reel's own clock until the freeze; dragged back; then playing on). */
  head(t: number) {
    const P = this.P, fr = P.freeze, d = P.deleted[0]!;
    if (t < fr) return t;
    if (t < P.scrub[0]) return fr;
    if (t < P.snap) {
      // a drag with a hand: the reel runs backward for half a second (picking up speed), then the finger flicks on through
      // the empty part and slows into the red clip
      const tm = P.scrub[0] + 0.56;
      if (t < tm) { const u = prog(t, P.scrub[0], tm); return fr * (1 - Math.pow(u, 1.7)); }
      return d.a * ease.outQuad(prog(t, tm, P.snap));
    }
    if (t < P.eye + 0.12) return d.a;
    return d.a + (t - (P.eye + 0.12));
  }
  /** The timeline view: left edge (project s) and span (s) at film t. */
  view(t: number): [number, number] {
    const P = this.P, k = ease.inOutCubic(prog(t, P.scrub[0] + 0.1, P.snap + 0.05));
    return [lerp(-0.3, -19.0, k), lerp(4.5, 24.3, k)];
  }
  /** Reel source (clip, source time) at reel time r (0..freeze). */
  reelSrc(r: number): [string, number] {
    const segs = this.P.reel;
    let s = segs[0]!;
    for (const x of segs) if (r >= x.a) s = x;
    return [s.clip, s.src + clamp(r, s.a, s.b - 0.001) - s.a];
  }
  /** What the monitor shows at film t: [clip, source time] or null (no picture: the playhead outside V1 with V2 hidden). */
  monitor(t: number): [string, number] | null {
    const P = this.P, fr = P.freeze, d = P.deleted[0]!;
    if (t < fr) return this.reelSrc(t);
    if (t < P.scrub[0]) {
      // the freeze: a two-frame stutter in the glitch, then the held frame
      if (t < P.glitch[1]) { const q = Math.floor((t - fr) * 30); return this.reelSrc(fr - 0.02 - (h01(q) < 0.5 ? 0.06 : 0) - (q % 3 === 2 ? 0.12 : 0)); }
      return this.reelSrc(fr - 0.02);
    }
    const h = this.head(t);
    if (h >= 0) return this.reelSrc(Math.min(h, fr - 0.02));
    if (t >= P.eye && h >= d.a && h <= d.b) return [d.id, d.src + (h - d.a)];
    return null;
  }

  override async prepare(t0: number, t1: number) {
    // every source time the film range touches (monitor + timeline thumbnails), per clip
    const rs: Record<string, [number, number]> = {};
    const add = (id: string, s: number) => { const r = rs[id]; if (!r) rs[id] = [s, s]; else { r[0] = Math.min(r[0], s); r[1] = Math.max(r[1], s); } };
    for (let t = t0; t <= t1 + 1e-6; t += 1 / 120) { const m = this.monitor(t); if (m) add(m[0], m[1]); }
    const m1 = this.monitor(t1); if (m1) add(m1[0], m1[1]);
    const thumbs = t1 >= this.P.nle[0] - 0.05 && t0 <= this.P.expand[1] + 0.05;
    const ranges: Record<string, [number, number][]> = {};
    for (const [id, r] of Object.entries(rs)) (ranges[id] ??= []).push(r);
    if (thumbs) {
      for (const s of this.P.reel) (ranges[s.clip] ??= []).push([s.src + 0.1, s.src + 0.1]);
      const d = this.P.deleted[0]!; (ranges[d.id] ??= []).push([d.src + 0.5, d.src + 0.5]);
    }
    await Promise.all(Object.entries(ranges).map(([id, r]) => this.C[id]!.needRanges(r)));
  }

  // ---------------------------------------------------------------- drawing helpers
  /** The monitor rect at film t (the reel frame mapped into the program monitor; full frame before the NLE and after the push-in). */
  monRect(t: number) {
    const P = this.P;
    const kin = ease.inOutCubic(prog(t, P.nle[0], P.nle[1]));
    const kout = ease.inOutQuart(prog(t, P.expand[0], P.expand[1]));
    const k = kin * (1 - kout);
    const s = lerp(1, MON.s, k), cx = lerp(W / 2, MON.cx, k), cy = lerp(H / 2, MON.cy, k);
    return { s, cx, cy, x: cx - (W / 2) * s, y: cy - (H / 2) * s, w: W * s, h: H * s, k };
  }
  foot(out: THREE.WebGLRenderTarget, id: string, src: number, m: { s: number; cx: number; cy: number; x: number; y: number; w: number; h: number }, grade: Grade, o: { push?: number; dx?: number; win?: Window; opacity?: number; fx?: number; fy?: number } = {}) {
    // a focus point (fx, fy) is placed at the same spot of the frame it holds at push 1, so a push-in closes on it
    const ps = o.push ?? 1, fx = o.fx ?? 0.5, fy = o.fy ?? 0.5;
    const view: View = { x: m.cx + (o.dx ?? 0) + (fx - 0.5) * m.w, y: m.cy + (fy - 0.5) * m.h, s: m.s * ps, fx, fy };
    this.fp.draw(this.ctx.renderer, out, this.S[id]!, src, { view, grade, win: o.win ?? { x: m.x, y: m.y, w: m.w, h: m.h, r: m.s < 0.98 ? 14 : 0, feather: 1 }, opacity: o.opacity });
  }
  gradeOf(id: string): Grade {
    if (id === 'night') return { exposure: -0.15, contrast: 1.12, sat: 0.92, warm: 0.05, lift: -0.01 };
    if (id === 'party') return { exposure: 0.1, contrast: 1.08, sat: 1.15, warm: 0.12 };
    return { exposure: 0.05, contrast: 1.07, sat: 1.18, warm: 0.08 };       // the guru's phone-video look: punchy
  }

  // ---------------------------------------------------------------- the reel interface (drawn in reel-frame coordinates)
  /** Fall offset of an interface element: dropped at fall.t0 + delay from y0 (reel px), bounces once on the floor, falls through. */
  fall(t: number, y0: number, delay: number, h: number): { dy: number; rot: number; on: boolean } {
    const F = this.P.fall, tau = t - (F.t0 + delay);
    if (tau <= 0) return { dy: 0, rot: 0, on: true };
    const dist = F.floor - (y0 + h / 2), g = F.g;
    const t1 = Math.sqrt((2 * Math.max(dist, 1)) / g), v1 = g * t1;
    let dy: number;
    if (tau < t1) dy = 0.5 * g * tau * tau;
    else {
      const u = tau - t1, v = F.e * v1;                     // the bounce
      const t2 = (2 * v) / g;
      dy = u < t2 ? dist - (v * u - 0.5 * g * u * u) : dist + 0.5 * g * Math.pow(u - t2, 2) + v * (u - t2);
    }
    const side = h01(y0 * 0.13 + delay * 7) - 0.5;
    return { dy, rot: side * 0.9 * Math.min(1, tau / 0.5), on: dy < 2200 };
  }

  reelUI(c: CanvasRenderingContext2D, t: number) {
    const P = this.P, fr = P.freeze;
    const gl = t >= fr && t < P.glitch[1] ? 1 : 0;
    const jit = (q: number) => (gl ? (h01(Math.floor(t * 30) * 3.7 + q) - 0.5) * 26 : 0);
    // top and bottom shade (a phone UI's legibility gradients)
    const shade = 1 - prog(t, P.fall.t0, P.fall.t0 + 0.4);
    if (shade > 0) {
      c.save(); c.globalAlpha = shade;
      let g = c.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 260);
      g = c.createLinearGradient(0, 1380, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = g; c.fillRect(0, 1380, W, H - 1380);
      c.restore();
    }
    // header: «ريلز» + camera (generic)
    this.el(c, t, 0, 92, 0.10, 60, (y) => {
      c.font = font(AR_F(800), 44); c.fillStyle = TXT; c.textAlign = 'right'; c.textBaseline = 'middle'; c.direction = 'rtl';
      c.fillText('ريلز', W - 56 + jit(1), y);
      this.camIcon(c, 64 + jit(2), y, 1);
    });
    // the action column (left in an Arabic interface): heart + count, comment + count, send, more
    const likes = Math.round(1180 + 46 * Math.min(t, fr) * 9.5);
    const cols: [number, (y: number) => void, number][] = [
      [1120, (y) => { this.heart(c, 76 + jit(3), y, 1.05, t > 1.0); this.count(c, `${(likes / 1000).toFixed(1)}K`.replace('.0K', 'K'), 76 + jit(4), y + 62); }, 0.02],
      [1290, (y) => { this.bubble(c, 76 + jit(5), y, 1); this.count(c, '8,412', 76 + jit(6), y + 62); }, 0.06],
      [1450, (y) => { this.send(c, 76 + jit(7), y, 1); this.count(c, '2,960', 76 + jit(8), y + 62); }, 0.0],
      [1590, (y) => { this.dots(c, 76 + jit(9), y); }, 0.09],
    ];
    for (const [y0, fn, dl] of cols) this.el(c, t, 0, y0, dl, 90, fn);
    // the account row (right): avatar, handle, follow
    this.el(c, t, 0, 1660, 0.04, 70, (y) => {
      const ax = W - 92 + jit(10);
      c.save(); c.beginPath(); c.arc(ax, y, 34, 0, Math.PI * 2);
      const g = c.createLinearGradient(ax - 34, y - 34, ax + 34, y + 34); g.addColorStop(0, '#F5B041'); g.addColorStop(1, '#E0457B');
      c.strokeStyle = g; c.lineWidth = 5; c.stroke();
      c.beginPath(); c.arc(ax, y, 27, 0, Math.PI * 2); c.fillStyle = '#3A3530'; c.fill();
      c.beginPath(); c.arc(ax, y - 6, 10, 0, Math.PI * 2); c.fillStyle = '#C9B8A6'; c.fill();
      c.beginPath(); c.ellipse(ax, y + 18, 17, 11, 0, Math.PI, 0); c.fill(); c.restore();
      c.font = font(NUM_F(600), 30); c.fillStyle = TXT; c.textAlign = 'right'; c.textBaseline = 'middle'; c.direction = 'ltr';
      c.fillText('quick.profit.vip', ax - 54, y);
      const hw = c.measureText('quick.profit.vip').width;
      this.verified(c, ax - 54 - hw - 22, y);
      const bx = ax - 54 - hw - 70;
      c.font = font(AR_F(700), 28); c.direction = 'rtl'; const fw = c.measureText('متابعة').width + 36;
      c.strokeStyle = 'rgba(243,241,236,0.85)'; c.lineWidth = 2.5; this.rr(c, bx - fw, y - 26, fw, 52, 12); c.stroke();
      c.fillStyle = TXT; c.textAlign = 'center'; c.fillText('متابعة', bx - fw / 2, y + 1);
    });
    this.el(c, t, 0, 1742, 0.07, 50, (y) => {
      c.font = font(AR_F(500), 30); c.fillStyle = TXT; c.textAlign = 'right'; c.textBaseline = 'middle'; c.direction = 'rtl';
      c.fillText('توصيات يومية مضمونة… الرابط في البايو', W - 56 + jit(11), y);
    });
    this.el(c, t, 0, 1808, 0.11, 40, (y) => {
      c.font = font(AR_F(500), 26); c.fillStyle = TXT2; c.textAlign = 'right'; c.textBaseline = 'middle'; c.direction = 'rtl';
      c.fillText('الصوت الأصلي', W - 96 + jit(12), y);
      this.note(c, W - 70 + jit(12), y);
    });
    // the burned-in captions (the guru's hook): words pop on, white with a black outline
    const cap1 = ['ربحتُ', '10,000$', 'في', 'يومٍ', 'واحد'], cap2 = ['تابِعْ', 'توصياتي'];
    const b = this.P.music.beat;
    if (t < P.reel[4]!.a) this.popCaption(c, t, cap1, [0.06, 0.2, 0.42, 0.52, 0.62], 860, 0.03, b);
    else this.popCaption(c, t, cap2, [P.reel[4]!.a + 0.04, P.reel[4]!.a + 0.3], 880, 0.0, b);
  }
  /** One interface element: draw(y) at its rest y, or falling from it after the freeze. */
  el(c: CanvasRenderingContext2D, t: number, _x: number, y0: number, delay: number, h: number, draw: (y: number) => void) {
    const f = this.fall(t, y0, delay, h);
    if (!f.on) return;
    c.save();
    if (f.dy !== 0 || f.rot !== 0) { const px = W / 2; c.translate(px, y0); c.rotate(f.rot * 0.25); c.translate(-px, -y0); }
    draw(y0 + f.dy);
    c.restore();
  }
  popCaption(c: CanvasRenderingContext2D, t: number, words: string[], at: number[], y0: number, delay: number, _b: number) {
    const f = this.fall(t, y0, delay, 120);
    if (!f.on) return;
    const size = 78;
    const ws = words.map((w) => { const num = /\d/.test(w); c.font = font(num ? NUM_F(900) : AR_F(900), num ? size * 0.86 : size); return c.measureText(w).width; });
    const sp = size * 0.3, tot = ws.reduce((a, x) => a + x, 0) + sp * (ws.length - 1);
    // two rows when wider than the frame's safe width
    const rows: number[][] = tot > W - 200 ? [[0, 1], [2, 3, 4].filter((i) => i < words.length)] : [words.map((_, i) => i)];
    c.save();
    const px = W / 2; c.translate(px, y0); c.rotate(f.rot * 0.35); c.translate(-px, -y0);
    rows.forEach((row, ri) => {
      const rw = row.reduce((a, i) => a + ws[i]!, 0) + sp * (row.length - 1);
      let x = W / 2 + rw / 2;                               // right to left
      const y = y0 + f.dy + (ri - (rows.length - 1) / 2) * size * 1.18;
      for (const i of row) {
        x -= ws[i]!;
        const k = prog(t, at[i]!, at[i]! + 0.12);
        if (k > 0) {
          const sc = 0.6 + 0.4 * ease.outBack(k, 2.6), w = words[i]!, num = /\d/.test(w);
          c.save(); c.translate(x + ws[i]! / 2, y); c.scale(sc, sc);
          c.font = font(num ? NUM_F(900) : AR_F(900), num ? size * 0.86 : size); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = num ? 'ltr' : 'rtl';
          c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = 'rgba(0,0,0,0.92)'; c.strokeText(w, 0, 4);
          c.fillStyle = num ? '#FFD84A' : '#FFFFFF'; c.fillText(w, 0, 4);
          c.restore();
        }
        x -= sp;
      }
    });
    c.restore();
  }
  count(c: CanvasRenderingContext2D, s: string, x: number, y: number) {
    c.font = font(NUM_F(600), 24); c.fillStyle = TXT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillText(s, x, y);
  }
  heart(c: CanvasRenderingContext2D, x: number, y: number, s: number, filled: boolean) {
    c.save(); c.translate(x, y); c.scale(s, s); c.beginPath();
    c.moveTo(0, 18); c.bezierCurveTo(-34, -6, -26, -34, 0, -20); c.bezierCurveTo(26, -34, 34, -6, 0, 18); c.closePath();
    if (filled) { c.fillStyle = '#FF3B5C'; c.fill(); } else { c.strokeStyle = TXT; c.lineWidth = 4; c.stroke(); }
    c.restore();
  }
  bubble(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
    c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.arc(0, -2, 24, Math.PI * 0.75, Math.PI * 0.6 + Math.PI * 2);
    c.lineTo(-24, 24); c.closePath(); c.strokeStyle = TXT; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); c.restore();
  }
  send(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
    c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(-24, -20); c.lineTo(26, -22); c.lineTo(2, 24); c.lineTo(-4, 0); c.closePath();
    c.moveTo(-4, 0); c.lineTo(26, -22); c.strokeStyle = TXT; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); c.restore();
  }
  dots(c: CanvasRenderingContext2D, x: number, y: number) { c.fillStyle = TXT; for (const d of [-14, 0, 14]) { c.beginPath(); c.arc(x + d, y, 4.5, 0, Math.PI * 2); c.fill(); } }
  camIcon(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
    c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = TXT; c.lineWidth = 4; this.rr(c, -24, -17, 48, 36, 9); c.stroke();
    c.beginPath(); c.arc(0, 1, 9, 0, Math.PI * 2); c.stroke(); c.restore();
  }
  verified(c: CanvasRenderingContext2D, x: number, y: number) {
    c.save(); c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 11 : 13.5; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#3897F0'; c.fill();
    c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x - 1, y + 4); c.lineTo(x + 6, y - 4); c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.stroke(); c.restore();
  }
  note(c: CanvasRenderingContext2D, x: number, y: number) {
    c.save(); c.fillStyle = TXT2; c.strokeStyle = TXT2; c.lineWidth = 3;
    c.beginPath(); c.ellipse(x - 6, y + 9, 6, 4.5, -0.4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x, y - 12); c.lineTo(x + 10, y - 8); c.stroke(); c.restore();
  }
  rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // ---------------------------------------------------------------- the editing timeline
  tx(p: number, t: number) { const [L, Z] = this.view(t); return TX0 + ((p - L) / Z) * (TX1 - TX0); }
  tc(p: number) {
    const neg = p < 0, a = Math.abs(p), fr = Math.floor((a % 1) * 30), s = Math.floor(a) % 60, m = Math.floor(a / 60) % 60, h = Math.floor(a / 3600);
    const z = (n: number) => String(n).padStart(2, '0');
    return `${neg ? '-' : ''}${z(h)}:${z(m)}:${z(s)}:${z(fr)}`;
  }

  /** Panels, track rows, ruler (under the footage). k = how far the timeline has come in. */
  nleUnder(c: CanvasRenderingContext2D, t: number, k: number, slide: number) {
    const P = this.P;
    c.save(); c.translate(0, slide);
    c.globalAlpha = clamp(k * 1.6);
    // app chrome: the project bar and the monitor's bay
    c.fillStyle = '#0C0D0F'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#131417'; this.rr(c, 24, 70, W - 48, 1060, 18); c.fill();
    c.font = font(AR_F(600), 26); c.fillStyle = '#7D8088'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.direction = 'rtl';
    c.fillText('المشروع: الريل_النهائي', W - 52, 104);
    c.textAlign = 'left'; c.direction = 'ltr'; c.font = font(NUM_F(500), 20); c.fillStyle = '#5E616A'; c.fillText('1080 × 1920  ·  30', 52, 104);
    c.restore();
    // the timeline panel slides up after the monitor has started to shrink
    const kp = ease.outCubic(prog(t, P.nle[0] + 0.12, P.nle[1]));
    if (kp <= 0) return;
    c.save(); c.translate(0, slide + (1 - kp) * 640); c.globalAlpha = clamp(kp * 1.4);
    c.fillStyle = '#131417'; this.rr(c, TL.x0, TL.y0, TL.x1 - TL.x0, TL.y1 - TL.y0, 18); c.fill();
    // ruler band
    c.fillStyle = '#18191D'; c.fillRect(TL.x0 + 8, RUL.y0, TL.x1 - TL.x0 - 16, RUL.y1 - RUL.y0);
    // track rows and headers
    const eyeOn = t >= P.eye;
    const rows: [readonly [number, number], string, string, string][] = [
      [TRK.v2, 'V2', 'أنت', eyeOn ? '#1E1416' : '#16171A'],
      [TRK.v1, 'V1', 'الريل', '#1A1B1F'],
      [TRK.a1, 'A1', 'الصوت', '#17191B'],
    ];
    for (const [[y0, y1], code, name, col] of rows) {
      c.fillStyle = col; c.fillRect(TX0 - 4, y0, TX1 - TX0 + 8, y1 - y0);
      c.fillStyle = '#1D1E23'; this.rr(c, TL.x0 + 12, y0, TX0 - TL.x0 - 24, y1 - y0, 8); c.fill();
      c.font = font(NUM_F(700), 22); c.fillStyle = '#8A8D96'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.direction = 'ltr';
      c.fillText(code, TL.x0 + 28, y0 + 26);
      c.font = font(AR_F(700), 28); c.fillStyle = code === 'V2' ? (eyeOn ? RED2 : '#9A9DA6') : '#C9CBD1'; c.textAlign = 'right'; c.direction = 'rtl';
      c.fillText(name, TX0 - 30, y0 + (y1 - y0) / 2 + 2);
      if (code === 'V2') this.eye(c, TL.x0 + 44, y1 - 30, eyeOn, prog(t, P.eye, P.eye + 0.18));
    }
    // V2 while hidden: hatched
    if (!eyeOn) {
      c.save(); c.beginPath(); c.rect(TX0 - 4, TRK.v2[0], TX1 - TX0 + 8, TRK.v2[1] - TRK.v2[0]); c.clip();
      c.strokeStyle = 'rgba(255,255,255,0.035)'; c.lineWidth = 10;
      for (let x = TX0 - 200; x < TX1 + 200; x += 28) { c.beginPath(); c.moveTo(x, TRK.v2[1]); c.lineTo(x + 124, TRK.v2[0]); c.stroke(); }
      c.restore();
    }
    c.restore();
  }

  /** Clips, waveform, labels, ruler ticks, playhead (over the thumbnails). */
  nleOver(c: CanvasRenderingContext2D, t: number, slide: number) {
    const P = this.P, kp = ease.outCubic(prog(t, P.nle[0] + 0.12, P.nle[1]));
    if (kp <= 0) return;
    const dy = slide + (1 - kp) * 640;
    c.save(); c.translate(0, dy); c.globalAlpha = clamp(kp * 1.4);
    c.beginPath(); c.rect(TX0 - 4, RUL.y0, TX1 - TX0 + 8, TRK.a1[1] - RUL.y0 + 4); c.clip();
    const [L, Z] = this.view(t);
    // ruler ticks: a step that keeps ~6 labels in view
    const steps = [1, 2, 5, 10, 15, 30, 60];
    const step = steps.find((s) => Z / s <= 7) ?? 60;
    c.font = font(NUM_F(500), 19); c.textBaseline = 'middle'; c.direction = 'ltr';
    for (let p = Math.floor(L / step) * step; p <= L + Z + step; p += step) {
      const x = this.tx(p, t);
      c.strokeStyle = 'rgba(200,203,210,0.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, RUL.y1 - 16); c.lineTo(x, RUL.y1); c.stroke();
      for (let q = 1; q < 5; q++) { const xq = this.tx(p + (step * q) / 5, t); c.strokeStyle = 'rgba(200,203,210,0.18)'; c.beginPath(); c.moveTo(xq, RUL.y1 - 7); c.lineTo(xq, RUL.y1); c.stroke(); }
      c.fillStyle = p < 0 ? 'rgba(255,120,124,0.85)' : 'rgba(200,203,210,0.75)'; c.textAlign = 'center';
      { const q = Math.abs(p), z = (n: number) => String(n).padStart(2, '0'); c.fillText(`${p < 0 ? '−' : ''}${z(Math.floor(q / 60))}:${z(Math.round(q) % 60)}`, x, RUL.y0 + 18); }
    }
    // V1: the reel's clips (outlines + a top label strip; their thumbnails are drawn in the footage pass)
    for (const s of P.reel) {
      const x0 = this.tx(s.a, t), x1 = this.tx(s.b, t);
      c.strokeStyle = 'rgba(146,199,32,0.9)'; c.lineWidth = 2; this.rr(c, x0 + 1.5, TRK.v1[0] + 4, x1 - x0 - 3, TRK.v1[1] - TRK.v1[0] - 8, 6); c.stroke();
    }
    // A1: the music's waveform under the reel, silence after the freeze
    const ya = (TRK.a1[0] + TRK.a1[1]) / 2;
    const xa0 = this.tx(0, t), xa1 = this.tx(P.freeze, t);
    c.fillStyle = 'rgba(146,199,32,0.18)'; this.rr(c, xa0 + 1, TRK.a1[0] + 4, xa1 - xa0 - 2, TRK.a1[1] - TRK.a1[0] - 8, 6); c.fill();
    c.fillStyle = 'rgba(146,199,32,0.85)';
    const n = Math.max(8, Math.floor((xa1 - xa0) / 5));
    for (let i = 0; i < n; i++) { const x = lerp(xa0 + 4, xa1 - 4, i / (n - 1)), a = this.wave[i % this.wave.length]! * 28; c.fillRect(x - 1.2, ya - a, 2.4, a * 2); }
    // V2: the hidden track's red clips (dim until the eye turns on); the first one lights as the playhead runs into it
    const eyeOn = t >= P.eye, h = this.head(t);
    const reds: [number, number, string, boolean][] = [...P.deleted.map((d) => [d.a, d.b, d.clock, true] as [number, number, string, boolean]), ...P.more.map(([a, b]) => [a, b, '', false] as [number, number, string, boolean])];
    for (const [a, b, clock, first] of reds) {
      const x0 = this.tx(a, t), x1 = this.tx(b, t);
      if (x1 < TX0 - 10 || x0 > TX1 + 10) continue;
      const hot = first && h <= b && h >= a - 0.01 && t >= P.scrub[0];
      const al = eyeOn && first ? 1 : hot ? 0.85 : 0.42;
      c.save(); c.globalAlpha *= al;
      c.fillStyle = first && eyeOn ? 'rgba(229,72,77,0.22)' : 'rgba(229,72,77,0.16)'; this.rr(c, x0 + 1.5, TRK.v2[0] + 4, x1 - x0 - 3, TRK.v2[1] - TRK.v2[0] - 8, 6); c.fill();
      c.strokeStyle = RED; c.lineWidth = hot || (first && eyeOn) ? 3 : 2; c.stroke();
      c.font = font(AR_F(800), 24); c.fillStyle = RED2; c.textAlign = 'right'; c.textBaseline = 'top'; c.direction = 'rtl';
      if (x1 - x0 > 90) c.fillText('محذوف', x1 - 14, TRK.v2[0] + 14);
      if (clock && x1 - x0 > 90) { c.font = font(NUM_F(700), 20); c.textAlign = 'left'; c.direction = 'ltr'; c.fillStyle = 'rgba(255,190,192,0.9)'; c.textBaseline = 'bottom'; c.fillText(clock, x0 + 12, TRK.v2[1] - 14); }
      c.restore();
    }
    c.restore();
    // the playhead (lime): head on the ruler, line through the tracks
    const xh = this.tx(h, t);
    if (xh > TX0 - 30 && xh < TX1 + 30) {
      c.save(); c.translate(0, dy); c.globalAlpha = clamp(kp * 1.4);
      c.shadowColor = 'rgba(146,199,32,0.7)'; c.shadowBlur = 14;
      c.strokeStyle = LIME; c.lineWidth = 3; c.beginPath(); c.moveTo(xh, RUL.y0 + 30); c.lineTo(xh, TRK.a1[1] + 6); c.stroke();
      c.fillStyle = LIME; c.beginPath(); c.moveTo(xh - 14, RUL.y0 + 4); c.lineTo(xh + 14, RUL.y0 + 4); c.lineTo(xh + 14, RUL.y0 + 24); c.lineTo(xh, RUL.y0 + 38); c.lineTo(xh - 14, RUL.y0 + 24); c.closePath(); c.fill();
      c.restore();
      this.finger(c, t, xh, dy);
    }
  }
  /** The touch: lands on the playhead's head, presses, drags it, lifts after the snap. */
  finger(c: CanvasRenderingContext2D, t: number, xh: number, dy: number) {
    const P = this.P, a = P.press - 0.18, z = P.snap + 0.22;
    if (t < a || t > z + 0.25) return;
    const kin = ease.outCubic(prog(t, a, P.press)), kout = prog(t, z, z + 0.25);
    const press = prog(t, P.press, P.press + 0.08) * (1 - prog(t, P.snap + 0.05, P.snap + 0.15));
    const x = xh + (1 - kin) * 70, y = RUL.y0 + 21 + dy + (1 - kin) * 90 - kout * 30;
    c.save(); c.globalAlpha = kin * (1 - kout);
    c.beginPath(); c.arc(x, y, 38 - press * 6, 0, Math.PI * 2); c.fillStyle = `rgba(255,255,255,${0.16 + press * 0.14})`; c.fill();
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke();
    for (const [t0, x0] of [[P.press, this.tx(P.freeze, P.press)], [P.snap, this.tx(P.deleted[0]!.a, P.snap)]] as [number, number][]) {
      const k = prog(t, t0, t0 + 0.4);
      if (k > 0 && k < 1) { c.beginPath(); c.arc(x0, RUL.y0 + 21 + dy, 38 + k * 46, 0, Math.PI * 2); c.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; c.lineWidth = 2.5; c.stroke(); }
    }
    c.restore();
  }
  eye(c: CanvasRenderingContext2D, x: number, y: number, on: boolean, k: number) {
    c.save(); c.translate(x, y); const s = 1 + 0.35 * Math.sin(Math.PI * k);
    c.scale(s, s); c.strokeStyle = on ? RED2 : '#6C6F78'; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(0, -13, 15, 0); c.quadraticCurveTo(0, 13, -15, 0); c.stroke();
    if (on) { c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.fillStyle = RED2; c.fill(); }
    else { c.beginPath(); c.moveTo(-14, 11); c.lineTo(14, -11); c.stroke(); }
    c.restore();
  }

  // ---------------------------------------------------------------- the deleted scene's overlays
  deletedOverlay(c: CanvasRenderingContext2D, t: number) {
    const P = this.P, d = P.deleted[0]!, t0 = P.expand[1] - 0.15;
    const k = ease.outCubic(prog(t, t0, t0 + 0.5));
    if (k <= 0) return;
    // top: the chapter tag
    c.save(); c.globalAlpha = k;
    const g = c.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 420);
    c.font = font(AR_F(800), 30); c.direction = 'rtl'; const lw = c.measureText(d.label).width + 46;
    c.fillStyle = 'rgba(229,72,77,0.16)'; this.rr(c, W / 2 - lw / 2, 150, lw, 58, 29); c.fill(); c.strokeStyle = RED; c.lineWidth = 2; c.stroke();
    c.fillStyle = RED2; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.label, W / 2, 180);
    c.restore();
    // lower third: the clock, big
    const k2 = ease.outCubic(prog(t, t0 + 0.15, t0 + 0.65));
    if (k2 > 0) {
      c.save(); c.globalAlpha = k2;
      const g2 = c.createLinearGradient(0, 1300, 0, H); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,0.7)'); c.fillStyle = g2; c.fillRect(0, 1300, W, H - 1300);
      c.font = font(NUM_F(800), 150); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillStyle = TXT;
      const cw = c.measureText(d.clock).width;
      c.fillText(d.clock, W / 2 + 70, 1560 + (1 - k2) * 30);
      c.font = font(AR_F(800), 64); c.direction = 'rtl'; c.textAlign = 'right'; c.fillStyle = TXT2;
      c.fillText('فجرًا', W / 2 + 70 - cw / 2 - 26, 1568 + (1 - k2) * 30);
      c.restore();
    }
    // the notification banner (a generic broker app): slides down from the top
    const kn = prog(t, P.notif, P.notif + 0.42);
    if (kn > 0) {
      const e = ease.outBack(kn, 1.4), y = lerp(-180, 250, e);
      c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 40; c.shadowOffsetY = 12;
      c.fillStyle = 'rgba(32,32,36,0.92)'; this.rr(c, 48, y, W - 96, 168, 36); c.fill(); c.restore();
      c.save();
      // app icon (generic): a dark square with a red falling line
      const ix = W - 48 - 36 - 76, iy = y + 30;
      c.fillStyle = '#2C2D33'; this.rr(c, ix, iy, 76, 76, 18); c.fill();
      c.strokeStyle = RED2; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); c.moveTo(ix + 14, iy + 22); c.lineTo(ix + 34, iy + 38); c.lineTo(ix + 46, iy + 30); c.lineTo(ix + 62, iy + 56); c.stroke();
      c.textBaseline = 'middle'; c.direction = 'rtl'; c.textAlign = 'right';
      c.font = font(AR_F(800), 34); c.fillStyle = TXT; c.fillText('تنبيه الهامش', ix - 24, y + 52);
      c.font = font(AR_F(500), 31); c.fillStyle = '#D6D3CC'; c.fillText('أُغلقت جميع صفقاتك. الرصيد: 0.00$', ix - 24, y + 112);
      c.direction = 'ltr'; c.textAlign = 'left'; c.font = font(NUM_F(500), 22); c.fillStyle = '#8E8B85'; c.fillText('03:12', 84, y + 52);
      c.restore();
    }
  }

  // ---------------------------------------------------------------- frame
  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const P = this.P, t = f.t;
    clearRT(renderer, out, [0.0, 0.0, 0.0], 1);
    const B = this.bg; B.clear(); const cb = B.ctx;
    const U = this.ui; U.clear(); const c = U.ctx;
    const m = this.monRect(t);
    const nleK = ease.inOutCubic(prog(t, P.nle[0], P.nle[1]));
    const slide = ease.inOutQuart(prog(t, P.expand[0], P.expand[1])) * 820;     // the NLE leaves downward as the monitor pushes in
    const inNle = t >= P.nle[0] && t < P.expand[1];
    // ---- under: the editor's panels
    if (inNle) this.nleUnder(cb, t, nleK * (1 - prog(t, P.expand[0], P.expand[1])), slide);
    comp.draw(renderer, B.upload(), out);
    // ---- the monitor
    const mon = this.monitor(t);
    let glitch = 0, ca = 0.35, flash = 0;
    if (mon) {
      const [id, src] = mon;
      // a small push on every reel cut (the cheap edit), none once frozen
      let push = 1;
      if (t < P.freeze) { let a = 0; for (const s of P.reel) if (t >= s.a) a = s.a; push = 1.06 - 0.06 * ease.outCubic(prog(t, a, a + 0.35)); }
      if (id === 'night') {
        // the man in bed is small in the wide shot: the push-in closes on him (a slow creep after)
        push = 1.0 + 0.32 * ease.inOutCubic(prog(t, P.expand[0], P.expand[1] + 0.4)) + 0.05 * prog(t, P.expand[1], P.D);
        this.foot(out, id, src, m, this.gradeOf(id), { push, fx: 0.47, fy: 0.6 });
      } else this.foot(out, id, src, m, this.gradeOf(id), { push });
    }
    // the V1 thumbnails + the V2 frame when the eye is on
    if (inNle) {
      const kp = ease.outCubic(prog(t, P.nle[0] + 0.12, P.nle[1]));
      const dy = slide + (1 - kp) * 640;
      if (kp > 0) {
        for (const s of P.reel) {
          const x0 = this.tx(s.a, t), x1 = this.tx(s.b, t), cw = x1 - x0 - 6;
          const xa = Math.max(x0 + 3, TX0 - 4), xb = Math.min(x1 - 3, TX1 + 4);
          if (xb - xa < 3) continue;
          const th = TRK.v1[1] - TRK.v1[0] - 12, sc = th / H;
          this.fp.draw(renderer, out, this.S[s.clip]!, s.src + 0.1, { view: { x: x0 + 3 + cw / 2, y: TRK.v1[0] + 6 + th / 2 + dy, s: Math.max(sc, cw / W) * 1.02 }, grade: this.gradeOf(s.clip), win: { x: xa, y: TRK.v1[0] + 6 + dy, w: xb - xa, h: th, r: 5, feather: 1 }, opacity: clamp(kp * 1.4) });
        }
        if (t >= P.eye) {
          const d = P.deleted[0]!, x0 = this.tx(d.a, t), x1 = this.tx(d.b, t), th = TRK.v2[1] - TRK.v2[0] - 12;
          const xa = Math.max(x0 + 3, TX0 - 4), xb = Math.min(x1 - 3, TX1 + 4);
          if (xb - xa > 3) this.fp.draw(renderer, out, this.S[d.id]!, d.src + 0.5, { view: { x: (x0 + x1) / 2, y: TRK.v2[0] + 6 + th / 2 + dy, s: Math.max(th / H, (x1 - x0) / W) * 1.02 }, grade: this.gradeOf(d.id), win: { x: xa, y: TRK.v2[0] + 6 + dy, w: xb - xa, h: th, r: 5, feather: 1 }, opacity: 0.55 * prog(t, P.eye, P.eye + 0.15) });
        }
      }
    }
    // ---- over: the reel's interface (inside the monitor), the editor's clips/playhead, the overlays
    if (t < P.nle[1] + 0.2) {
      c.save();
      c.beginPath(); c.rect(m.x, m.y, m.w, m.h); c.clip();
      c.translate(m.x, m.y); c.scale(m.s, m.s);
      this.reelUI(c, t);
      // the reel's progress bar (stays after the fall; it becomes the editor's ruler)
      const pb = Math.min(t, P.freeze) / P.freeze;
      const kb = 1 - prog(t, P.nle[0] + 0.1, P.nle[0] + 0.45);
      if (kb > 0) { c.globalAlpha = kb; c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, H - 8, W, 5); c.fillStyle = '#FFFFFF'; c.fillRect(0, H - 8, W * pb * 0.82, 5); }
      c.restore();
    }
    if (inNle) {
      // the monitor's frame + its timecode
      const kb = clamp(nleK * 1.5) * (1 - prog(t, P.expand[0], P.expand[0] + 0.2));
      if (kb > 0) {
        c.save(); c.globalAlpha = kb;
        c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2; this.rr(c, m.x - 1, m.y - 1, m.w + 2, m.h + 2, 15); c.stroke();
        const h = this.head(t);
        c.font = font(NUM_F(700), 40); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
        c.fillStyle = h < 0 ? RED2 : LIME; c.fillText(this.tc(h), W / 2, m.y + m.h + 2 + 0.0 + 44 - (1 - nleK) * 40);
        // the monitor goes black once the playhead has left the reel: the picture is on the hidden track
        if (!mon && h < 0) {
          const kh = prog(h, -0.05, -0.6);
          c.globalAlpha = kb * kh;
          c.save(); c.translate(W / 2, m.cy - 30); c.scale(2.2, 2.2); this.eye(c, 0, 0, false, 0); c.restore();
          c.font = font(AR_F(700), 30); c.fillStyle = '#8D9098'; c.textAlign = 'center'; c.direction = 'rtl';
          c.fillText('المسار مخفي', W / 2, m.cy + 30);
        }
        c.restore();
      }
      this.nleOver(c, t, slide);
    }
    // the freeze: glitch bursts on the picture + a white tick
    if (t >= P.freeze && t < P.glitch[1]) {
      const q = Math.floor((t - P.freeze) * 30);
      glitch = 0.55 + 0.45 * h01(q * 1.7); ca = 2.5 + 4 * h01(q * 2.9);
      flash = 0.18 * (1 - prog(t, P.freeze, P.freeze + 0.06));
    }
    // a red flicker as the playhead runs into the hidden clip, and a lime one on the eye
    const d0 = P.deleted[0]!;
    if (t >= P.scrub[0] && t < P.snap) { const h = this.head(t); if (h < d0.b && h > d0.b - 0.6) ca = Math.max(ca, 1.6); }
    if (t >= P.expand[0]) this.deletedOverlay(c, t);
    comp.draw(renderer, U.upload(), out);
    // the push-in itself: a short zoom blur
    const zb = Math.sin(Math.PI * prog(t, P.expand[0], P.expand[1])) * 0.16;
    const fade = prog(t, P.fade[0], P.fade[1]);
    const night = t >= P.eye;
    return { flat: 0, bloom: night ? 0.22 : 0.12, bloomThreshold: 0.95, halation: night ? 0.1 : 0.04, ca, grain: night ? 0.05 : 0.035, vignette: night ? 0.42 : 0.22, zblur: zb, glitch, flash, fade, punch: 0 };
  }
}
