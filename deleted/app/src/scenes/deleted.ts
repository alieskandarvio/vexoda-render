// «المشاهد المحذوفة» — trial 1 (Ali 12-08: «بدي فيديو بطريقة جديدة… كأنو طالع من بريمير وأفتر إفكتس»; ideas 2 + 3 merged).
// A guru's reel (real Pexels footage: the selfie in a luxury car, a convertible at sunset, a yacht, a confetti party), cut on the
// beat of a cheap trap loop, with a social-reel interface of our own (generic icons, our own layout). On «تابِعْ توصياتي» the reel
// FREEZES (tape stop, glitch), its interface falls off the frame and bounces, the frame shrinks into the program monitor of an
// editing timeline: V1 = the reel (4 s), V2 «أنت» = a hidden track. A finger drags the playhead back: the reel plays backward,
// the playhead leaves the reel and runs into the hidden track's red clips; it snaps on the first, the track's eye turns on, and
// the monitor pushes in to the deleted scene: 03:12 at night, a man in bed lit by his phone — «أُغلقت جميع صفقاتك».
// Act 2 (Ali 12-08 «ممتاز اكمل»): the playhead rewinds through the same night — 01:04 no stop loss, 23:40 doubled down, 22:15
// the same reel on his phone (the cottonbro series: one actor, one bedroom). His finger taps «تابِعْ توصياتي»: freeze, «نفسُ
// الليلة… بقرارٍ مختلف.» Back in the editor the red clips are selected and deleted, lime clips drop in, play: the same hand at
// 22:15 sets stop loss + take profit in the real app (guide captures), fast-forward to 03:12 — asleep, the real take-profit
// notification (notification_event_config ORDER_TP). End card: «نحن لا نبيعك حلمًا… نعطيك خطّة.»
// Every number comes from data/plan.json (the sound mix reads the same file). All motion is a pure function of t.
import * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT } from '../engine/gl';
import { clip as getClip, Shot, FootPass, type View, type Grade, type Window, type Clip } from '../engine/footage';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog } from '../engine/util';
import { loadLogo, drawLockup, type Logo } from './_vx';

const TXT = '#F3F1EC', TXT2 = '#B9B6AE', LIME = '#92C720', RED = '#E5484D', RED2 = '#FF5A5F';
const AR_F = (wt: number) => `CairoV@${wt}`;
/** Mixed Arabic + Latin/digits in one run: Artegra for the Latin and the digits, Cairo for the Arabic (per-glyph fallback). */
const MIX_F = (size: number) => `400 ${size}px "Artegra-500", "CairoV"`;
const LANG = 'ar' as 'ar' | 'en';                         // «deleted-en» = this file with 'en' (tools/bundle.sh)
const EN = LANG === 'en';
/** The text face: Cairo for Arabic, Artegra for English (the brand's two). */
const TF = (wt: number) => (EN ? `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}` : `CairoV@${wt}`);
const DIR: CanvasDirection = EN ? 'ltr' : 'rtl';
/** Mirror an x across the frame (an English interface is the Arabic one flipped) and its text alignment. */
const MX = (x: number, w = W) => (EN ? w - x : x);
const AL = (a: CanvasTextAlign): CanvasTextAlign => (EN ? (a === 'right' ? 'left' : a === 'left' ? 'right' : a) : a);
/** Every on-screen string of the film that is not in plan.json. */
const TX = EN ? {
  reels: 'Reels', follow: 'Follow', bio: 'Guaranteed daily signals… link in bio', audio: 'Original audio',
  cap1: ['I', 'made', '$10,000', 'in', 'one', 'day'], cap1At: [0.06, 0.14, 0.24, 0.42, 0.52, 0.62], cap1Rows: [[0, 1, 2], [3, 4, 5]],
  cap2: ['Follow', 'my', 'signals'], cap2At: [0.04, 0.2, 0.34],
  project: 'Project: final_reel', you: 'You', reel: 'Reel', sound: 'Audio', deleted: 'DELETED', hidden: 'Track hidden',
  stick: 'Follow my signals', stickDone: 'Following', phoneTime: '10:15',
  mcT: 'Margin call', mcB: 'All your positions were closed. Balance: $0.00', mcAt: '3:12 AM',
  tpT: 'Take profit hit', tpB: ['Your buy XAUUSD trade (0.05 lots) on your live account', 'closed at take profit (4,167.80). Result: +54.15 USD.'], now: 'now',
  del: 'Delete', space: 'Space', end1: 'We don’t sell you a dream…', end2: 'We give you *a plan.*',
} : {
  reels: 'ريلز', follow: 'متابعة', bio: 'توصيات يومية مضمونة… الرابط في البايو', audio: 'الصوت الأصلي',
  cap1: ['ربحتُ', '10,000$', 'في', 'يومٍ', 'واحد'], cap1At: [0.06, 0.2, 0.42, 0.52, 0.62], cap1Rows: [[0, 1], [2, 3, 4]],
  cap2: ['تابِعْ', 'توصياتي'], cap2At: [0.04, 0.3],
  project: 'المشروع: الريل_النهائي', you: 'أنت', reel: 'الريل', sound: 'الصوت', deleted: 'محذوف', hidden: 'المسار مخفي',
  stick: 'تابِعْ توصياتي', stickDone: 'تمّت المتابعة', phoneTime: '22:15',
  mcT: 'تنبيه الهامش', mcB: 'أُغلقت جميع صفقاتك. الرصيد: 0.00$', mcAt: '03:12',
  tpT: 'تحقق جني الأرباح', tpB: [] as string[], now: 'الآن',
  del: 'حذف', space: 'مسافة', end1: 'نحن لا نبيعك حلمًا…', end2: 'نعطيك *خطّة.*',
};
const SCR_W = 1170, SCR_H = 2647;                           // the phone's screen canvas (the tracked quad's aspect ≈ 0.442)
const NUM_F = (wt: number) => `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`;
const h01 = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

type Seg = { clip: string; a: number; b: number; src: number };
type Del = { id: string; a: number; b: number; src: number; clock: string; label: string };
type Sc = { key: string; id: string; t0: number; t1: number; src: number; fx: number; fy: number; push: [number, number]; clock: string; part: string; label: string; line?: string; a: number; b: number; screen?: 'reel' | 'app'; good?: boolean };
type Act2 = {
  scenes: Sc[]; jumps: [number, number][]; ff: [number, number]; reel0: number; tapSrc: number; freezeSrc: number; freeze: number; glitch: [number, number];
  say: [number, string][]; edit: { in: [number, number]; marquee: [number, number]; del: number; drop: [number, number]; play: number; out: [number, number] };
  lime: [number, number, string][]; press: number; swap: number; notif: number; end: { t0: number; l1: number; l2: number; logo: number; url: number };
};
type Plan = {
  D: number; music: { beat: number }; reel: Seg[]; freeze: number; glitch: [number, number];
  fall: { t0: number; g: number; floor: number; e: number }; nle: [number, number]; press: number; scrub: [number, number];
  snap: number; eye: number; expand: [number, number]; deleted: Del[]; more: [number, number][]; notif: number; fade: [number, number];
  act2: Act2;
};
/** One footage draw: a clip at a source time, framed, graded, optionally windowed and with its phone screen filled. */
type Pic = { id: string; src: number; view: View; grade: Grade; win?: Window; screen?: 'reel' | 'app'; r?: number; opacity?: number };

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
  A!: Act2;
  logo!: Logo;
  imgs: Record<string, ImageBitmap> = {};
  // the phone's two screens: the guru's reel (bad) and the app (good), redrawn on the frames that show them
  scrReel = document.createElement('canvas');
  scrApp = document.createElement('canvas');
  texReel!: THREE.CanvasTexture;
  texApp!: THREE.CanvasTexture;

  override async init() {
    this.P = await (await fetch('data/plan.json')).json();
    this.A = this.P.act2;
    const en = (this.A as any).en;
    if (EN && en) {
      for (const sc of this.A.scenes) Object.assign(sc, en.scenes[sc.key] ?? {});
      this.A.say.forEach((x, i) => { x[1] = en.say[i]; });
      this.A.lime.forEach((x, i) => { x[2] = en.lime[i]; });
    }
    this.logo = await loadLogo();
    for (const n of ['edit', 'tp']) this.imgs[n] = await createImageBitmap(await (await fetch(`img/cap/${LANG}/${n}.jpg`)).blob());
    for (const cv of [this.scrReel, this.scrApp]) { cv.width = SCR_W; cv.height = SCR_H; }
    this.texReel = new THREE.CanvasTexture(this.scrReel); this.texReel.colorSpace = THREE.SRGBColorSpace;
    this.texApp = new THREE.CanvasTexture(this.scrApp); this.texApp.colorSpace = THREE.SRGBColorSpace;
    for (const id of ['selfie', 'conv', 'yacht', 'party', 'night', 's2', 's3', 's4', 'pov', 'sleep']) {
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
    const A = this.A;
    if (t < A.jumps[0]![0]) return d.a + (t - (P.eye + 0.12));
    return this.head2(t);
  }
  /** Act 2's playhead: each scene plays inside its clip; a jump/fast-forward glides between them; held through the edit. */
  head2(t: number): number {
    const A = this.A, S = A.scenes, E = A.edit;
    const at = (i: number, x: number): number => {
      const s = S[i]!;
      if (s.key === 's1') return this.P.deleted[0]!.a + (x - (this.P.eye + 0.12));
      if (s.key === 'bad') return S[3]!.a + 0.2 + (x - S[3]!.t0);
      if (s.key === 'good') return s.a + (x - E.play);
      return s.a + 0.2 + (x - s.t0);
    };
    for (let i = 0; i < A.jumps.length; i++) {
      const [ja, jb] = A.jumps[i]!;
      if (t < ja) return at(i, t);
      if (t < jb) return lerp(at(i, ja), at(i + 1, jb), ease.inOutCubic(prog(t, ja, jb)));
    }
    if (t < A.freeze) return at(t < S[4]!.t0 ? 3 : 4, t);
    if (t < E.play) return at(4, A.freeze);
    const [fa, fb] = A.ff;
    if (t < fa) return at(5, t);
    if (t < fb) return lerp(at(5, fa), at(6, fb), ease.inOutCubic(prog(t, fa, fb)));
    return at(6, t);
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
    const J0 = this.A.jumps[0]![0];
    const sample = (t: number) => {
      if (t < J0) { const m = this.monitor(t); if (m) add(m[0], m[1]); return; }
      for (const p of this.picsAt(t)) { add(p.id, p.src); if (p.screen === 'reel') { const [c, s] = this.reelSrc(Math.min(p.r ?? 0, this.P.freeze - 0.02)); add(c, s); } }
      for (const [id, s] of this.thumbs2(t)) add(id, s);
    };
    for (let t = t0; t <= t1 + 1e-6; t += 1 / 120) sample(t);
    sample(t1);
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
  gradeOf(id: string, good = false): Grade {
    if (id === 'night') return { exposure: -0.15, contrast: 1.12, sat: 0.92, warm: 0.05, lift: -0.01 };
    if (id === 's2') return { exposure: -0.06, contrast: 1.1, sat: 0.9, warm: 0.0, lift: -0.01 };
    if (id === 's3') return { exposure: -0.12, contrast: 1.1, sat: 0.86, warm: 0.03, lift: -0.01 };
    if (id === 's4') return { exposure: -0.1, contrast: 1.1, sat: 0.9, warm: 0.03, lift: -0.01 };
    if (id === 'pov') return good ? { exposure: 0.02, contrast: 1.05, sat: 0.95, warm: 0.0 } : { exposure: -0.06, contrast: 1.08, sat: 0.9, warm: 0.05 };
    if (id === 'sleep') return { exposure: -0.04, contrast: 1.04, sat: 0.8, warm: -0.1, lift: 0.0 };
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

  reelUI(c: CanvasRenderingContext2D, t: number, phone = false) {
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
      c.font = font(TF(800), 44); c.fillStyle = TXT; c.textAlign = AL('right'); c.textBaseline = 'middle'; c.direction = DIR;
      c.fillText(TX.reels, MX(W - 56) + jit(1), y);
      this.camIcon(c, MX(64) + jit(2), y, 1);
    });
    // the action column (left in an Arabic interface): heart + count, comment + count, send, more
    const likes = Math.round(1180 + 46 * Math.min(t, fr) * 9.5);
    const cols: [number, (y: number) => void, number][] = [
      [1120, (y) => { this.heart(c, MX(76) + jit(3), y, 1.05, t > 1.0); this.count(c, `${(likes / 1000).toFixed(1)}K`.replace('.0K', 'K'), MX(76) + jit(4), y + 62); }, 0.02],
      [1290, (y) => { this.bubble(c, MX(76) + jit(5), y, 1); this.count(c, '8,412', MX(76) + jit(6), y + 62); }, 0.06],
      [1450, (y) => { this.send(c, MX(76) + jit(7), y, 1); this.count(c, '2,960', MX(76) + jit(8), y + 62); }, 0.0],
      [1590, (y) => { this.dots(c, MX(76) + jit(9), y); }, 0.09],
    ];
    for (const [y0, fn, dl] of cols) this.el(c, t, 0, y0, dl, 90, fn);
    // the account row (right): avatar, handle, follow
    this.el(c, t, 0, 1660, 0.04, 70, (y) => {
      const ax = MX(W - 92) + jit(10), sg = EN ? -1 : 1;     // sg: the row runs toward the frame's middle
      c.save(); c.beginPath(); c.arc(ax, y, 34, 0, Math.PI * 2);
      const g = c.createLinearGradient(ax - 34, y - 34, ax + 34, y + 34); g.addColorStop(0, '#F5B041'); g.addColorStop(1, '#E0457B');
      c.strokeStyle = g; c.lineWidth = 5; c.stroke();
      c.beginPath(); c.arc(ax, y, 27, 0, Math.PI * 2); c.fillStyle = '#3A3530'; c.fill();
      c.beginPath(); c.arc(ax, y - 6, 10, 0, Math.PI * 2); c.fillStyle = '#C9B8A6'; c.fill();
      c.beginPath(); c.ellipse(ax, y + 18, 17, 11, 0, Math.PI, 0); c.fill(); c.restore();
      c.font = font(NUM_F(600), 30); c.fillStyle = TXT; c.textAlign = AL('right'); c.textBaseline = 'middle'; c.direction = 'ltr';
      c.fillText('quick.profit.vip', ax - sg * 54, y);
      const hw = c.measureText('quick.profit.vip').width;
      this.verified(c, ax - sg * (54 + hw + 22), y);
      const bx = ax - sg * (54 + hw + 70);
      c.font = font(TF(700), 28); c.direction = DIR; const fw = c.measureText(TX.follow).width + 36;
      c.strokeStyle = 'rgba(243,241,236,0.85)'; c.lineWidth = 2.5; this.rr(c, EN ? bx : bx - fw, y - 26, fw, 52, 12); c.stroke();
      c.fillStyle = TXT; c.textAlign = 'center'; c.fillText(TX.follow, bx - sg * fw / 2, y + 1);
    });
    this.el(c, t, 0, 1742, 0.07, 50, (y) => {
      c.font = font(TF(500), 30); c.fillStyle = TXT; c.textAlign = AL('right'); c.textBaseline = 'middle'; c.direction = DIR;
      c.fillText(TX.bio, MX(W - 56) + jit(11), y);
    });
    this.el(c, t, 0, 1808, 0.11, 40, (y) => {
      c.font = font(TF(500), 26); c.fillStyle = TXT2; c.textAlign = AL('right'); c.textBaseline = 'middle'; c.direction = DIR;
      c.fillText(TX.audio, MX(W - 96) + jit(12), y);
      this.note(c, MX(W - 70) + jit(12), y);
    });
    // the burned-in captions (the guru's hook): words pop on, white with a black outline
    const b = this.P.music.beat;
    if (t < P.reel[4]!.a) this.popCaption(c, t, TX.cap1, TX.cap1At, 860, 0.03, b, TX.cap1Rows);
    else if (!phone) this.popCaption(c, t, TX.cap2, TX.cap2At.map((x) => P.reel[4]!.a + x), 880, 0.0, b);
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
  popCaption(c: CanvasRenderingContext2D, t: number, words: string[], at: number[], y0: number, delay: number, _b: number, rows2?: number[][]) {
    const f = this.fall(t, y0, delay, 120);
    if (!f.on) return;
    const size = 78;
    const ws = words.map((w) => { const num = /\d/.test(w); c.font = font(num ? NUM_F(900) : TF(900), num && !EN ? size * 0.86 : size); return c.measureText(w).width; });
    const sp = size * 0.3, tot = ws.reduce((a, x) => a + x, 0) + sp * (ws.length - 1);
    // two rows when wider than the frame's safe width
    const rows: number[][] = tot > W - 200 && rows2 ? rows2 : [words.map((_, i) => i)];
    c.save();
    const px = W / 2; c.translate(px, y0); c.rotate(f.rot * 0.35); c.translate(-px, -y0);
    rows.forEach((row, ri) => {
      const rw = row.reduce((a, i) => a + ws[i]!, 0) + sp * (row.length - 1);
      let x = W / 2 + rw / 2;                               // right to left (English: mirrored below)
      const y = y0 + f.dy + (ri - (rows.length - 1) / 2) * size * 1.18;
      for (const i of row) {
        x -= ws[i]!;
        const k = prog(t, at[i]!, at[i]! + 0.12);
        if (k > 0) {
          const sc = 0.6 + 0.4 * ease.outBack(k, 2.6), w = words[i]!, num = /\d/.test(w);
          c.save(); c.translate(MX(x + ws[i]! / 2), y); c.scale(sc, sc);
          c.font = font(num ? NUM_F(900) : TF(900), num && !EN ? size * 0.86 : size); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = num ? 'ltr' : DIR;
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
  nleUnder(c: CanvasRenderingContext2D, t: number, k: number, slide: number, kp: number, ph: 1 | 2) {
    const P = this.P, E = this.A.edit, lime = ph === 2 && t >= E.drop[0];
    c.save(); c.translate(0, slide);
    c.globalAlpha = clamp(k * 1.6);
    // app chrome: the project bar and the monitor's bay
    c.fillStyle = '#0C0D0F'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#131417'; this.rr(c, 24, 70, W - 48, 1060, 18); c.fill();
    c.font = font(TF(600), 26); c.fillStyle = '#7D8088'; c.textAlign = AL('right'); c.textBaseline = 'middle'; c.direction = DIR;
    c.fillText(TX.project, MX(W - 52), 104);
    c.textAlign = AL('left'); c.direction = 'ltr'; c.font = font(NUM_F(500), 20); c.fillStyle = '#5E616A'; c.fillText('1080 × 1920  ·  30', MX(52), 104);
    c.restore();
    // the timeline panel slides up after the monitor has started to shrink
    if (kp <= 0) return;
    c.save(); c.translate(0, slide + (1 - kp) * 640); c.globalAlpha = clamp(kp * 1.4);
    c.fillStyle = '#131417'; this.rr(c, TL.x0, TL.y0, TL.x1 - TL.x0, TL.y1 - TL.y0, 18); c.fill();
    // ruler band
    c.fillStyle = '#18191D'; c.fillRect(TL.x0 + 8, RUL.y0, TL.x1 - TL.x0 - 16, RUL.y1 - RUL.y0);
    // track rows and headers
    const eyeOn = ph === 2 || t >= P.eye;
    const rows: [readonly [number, number], string, string, string][] = [
      [TRK.v2, 'V2', TX.you, lime ? '#161B12' : eyeOn ? '#1E1416' : '#16171A'],
      [TRK.v1, 'V1', TX.reel, '#1A1B1F'],
      [TRK.a1, 'A1', TX.sound, '#17191B'],
    ];
    for (const [[y0, y1], code, name, col] of rows) {
      c.fillStyle = col; c.fillRect(TX0 - 4, y0, TX1 - TX0 + 8, y1 - y0);
      c.fillStyle = '#1D1E23'; this.rr(c, TL.x0 + 12, y0, TX0 - TL.x0 - 24, y1 - y0, 8); c.fill();
      c.font = font(NUM_F(700), 22); c.fillStyle = '#8A8D96'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.direction = 'ltr';
      c.fillText(code, TL.x0 + 28, y0 + 26);
      c.font = font(TF(700), 28); c.fillStyle = code === 'V2' ? (lime ? LIME : eyeOn ? RED2 : '#9A9DA6') : '#C9CBD1'; c.textAlign = 'right'; c.direction = DIR;
      c.fillText(name, TX0 - 30, y0 + (y1 - y0) / 2 + 2);
      if (code === 'V2') this.eye(c, TL.x0 + 44, y1 - 30, eyeOn, ph === 2 ? prog(t, E.drop[0], E.drop[0] + 0.18) : prog(t, P.eye, P.eye + 0.18), lime);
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
  nleOver(c: CanvasRenderingContext2D, t: number, slide: number, kp: number, ph: 1 | 2) {
    const P = this.P;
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
      { const q = Math.abs(p), z = (n: number) => String(n).padStart(2, '0'), ga = c.globalAlpha, ke = clamp((x - TX0 - 30) / 30) * clamp((TX1 - x - 30) / 30);
        if (ke > 0) { c.globalAlpha = ga * ke; c.fillText(`${p < 0 ? '−' : ''}${z(Math.floor(q / 60))}:${z(Math.round(q) % 60)}`, x, RUL.y0 + 18); c.globalAlpha = ga; } }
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
    const h = this.head(t);
    if (ph === 2) this.v2Edit(c, t);
    // V2: the hidden track's red clips (dim until the eye turns on); the first one lights as the playhead runs into it
    const eyeOn = t >= P.eye;
    const reds: [number, number, string, boolean][] = [...P.deleted.map((d) => [d.a, d.b, d.clock, true] as [number, number, string, boolean]), ...P.more.map(([a, b]) => [a, b, '', false] as [number, number, string, boolean])];
    if (ph === 1) for (const [a, b, clock, first] of reds) {
      const x0 = this.tx(a, t), x1 = this.tx(b, t);
      if (x1 < TX0 - 10 || x0 > TX1 + 10) continue;
      const hot = first && h <= b && h >= a - 0.01 && t >= P.scrub[0];
      const al = eyeOn && first ? 1 : hot ? 0.85 : 0.42;
      c.save(); c.globalAlpha *= al;
      c.fillStyle = first && eyeOn ? 'rgba(229,72,77,0.22)' : 'rgba(229,72,77,0.16)'; this.rr(c, x0 + 1.5, TRK.v2[0] + 4, x1 - x0 - 3, TRK.v2[1] - TRK.v2[0] - 8, 6); c.fill();
      c.strokeStyle = RED; c.lineWidth = hot || (first && eyeOn) ? 3 : 2; c.stroke();
      c.font = font(TF(800), EN ? 19 : 24); c.fillStyle = RED2; c.textAlign = 'right'; c.textBaseline = 'top'; c.direction = DIR;
      if (x1 - x0 > 90) c.fillText(TX.deleted, x1 - 14, TRK.v2[0] + 14);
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
      if (ph === 1) this.finger(c, t, xh, dy);
    }
    if (ph === 2) this.finger2(c, t, dy);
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
  eye(c: CanvasRenderingContext2D, x: number, y: number, on: boolean, k: number, lime = false) {
    c.save(); c.translate(x, y); const s = 1 + 0.35 * Math.sin(Math.PI * k);
    const col = lime ? LIME : RED2;
    c.scale(s, s); c.strokeStyle = on ? col : '#6C6F78'; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(0, -13, 15, 0); c.quadraticCurveTo(0, 13, -15, 0); c.stroke();
    if (on) { c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.fillStyle = col; c.fill(); }
    else { c.beginPath(); c.moveTo(-14, 11); c.lineTo(14, -11); c.stroke(); }
    c.restore();
  }

  // ---------------------------------------------------------------- act 2: what is on screen
  /** Act 2 scene lookups. scenes: 0 s1 · 1 s2 · 2 s3 · 3 s4 · 4 bad (his phone) · 5 good (the same hand) · 6 sleep. */
  srcOf(s: Sc, t: number) { return s.src + (t - s.t0); }
  scPush(s: Sc, t: number) { return lerp(s.push[0], s.push[1], prog(t, s.t0, s.t1)); }
  nightPush(t: number) {
    const P = this.P;
    return 1.0 + 0.32 * ease.inOutCubic(prog(t, P.expand[0], P.expand[1] + 0.4)) + 0.05 * prog(t, P.expand[1], this.A.jumps[0]![0]);
  }
  /** The reel's own time on his phone at the phone clip's source time (the same reel as the opening). */
  reelR(src: number) { return this.A.reel0 + (src - this.A.scenes[4]!.src); }
  full(s: Sc, t: number, src: number): Pic {
    const push = s.key === 's1' ? this.nightPush(t) : this.scPush(s, t);
    return { id: s.id, src, view: { x: W / 2, y: H / 2, s: push, fx: s.fx, fy: s.fy }, grade: this.gradeOf(s.id, !!s.good), screen: s.screen, r: s.screen === 'reel' ? this.reelR(src) : undefined };
  }
  /** A rewind (between deleted scenes) or the fast-forward (22:15 → 03:12): u 0..1, the scenes it joins. */
  jumpU(t: number): { u: number; from: number; to: number; ff: boolean; w: [number, number] } | null {
    const A = this.A;
    for (let i = 0; i < A.jumps.length; i++) { const w = A.jumps[i]!; if (t >= w[0] && t < w[1]) return { u: (t - w[0]) / (w[1] - w[0]), from: i, to: i + 1, ff: false, w }; }
    const w = A.ff;
    if (t >= w[0] && t < w[1]) return { u: (t - w[0]) / (w[1] - w[0]), from: 5, to: 6, ff: true, w };
    return null;
  }
  /** Every footage draw of act 2 at film t (from the first rewind on). */
  picsAt(t: number): Pic[] {
    const A = this.A, E = A.edit, S = A.scenes;
    if (t >= A.end.t0) return [];
    // the editor's second visit: the monitor holds the frozen frame, then plays the new cut and pushes in
    if (t >= E.in[0] && t < E.out[1]) {
      const m = this.monRect2(t), good = t >= E.play, s = good ? S[5]! : S[4]!;
      const src = good ? this.srcOf(s, t) : A.freezeSrc;
      return [{ id: 'pov', src, view: { x: m.cx, y: m.cy, s: m.s * (good ? this.scPush(s, t) : s.push[1]), fx: 0.5, fy: 0.5 }, grade: this.gradeOf('pov', good),
        win: { x: m.x, y: m.y, w: m.w, h: m.h, r: m.s < 0.98 ? 14 : 0, feather: 1 }, screen: good ? 'app' : 'reel', r: good ? undefined : this.reelR(A.freezeSrc) }];
    }
    // the freeze on his tap (a stutter in the glitch, then the held frame)
    if (t >= A.freeze && t < E.in[0]) {
      let src = A.freezeSrc;
      if (t < A.glitch[1]) { const q = Math.floor((t - A.freeze) * 30); src = A.freezeSrc - 0.02 - (h01(q + 40) < 0.5 ? 0.07 : 0) - (q % 3 === 2 ? 0.13 : 0); }
      return [this.full(S[4]!, A.freeze, src)];
    }
    // a rewind: the scene runs backward, picking up speed; the earlier one lands running backward into place (fast-forward: mirrored)
    const j = this.jumpU(t);
    if (j) {
      const so = S[j.from]!, si = S[j.to]!;
      if (j.u < 0.5) { const v = Math.pow(j.u / 0.5, 2) * 1.5; return [this.full(so, t, this.srcOf(so, j.w[0]) + (j.ff ? v : -v))]; }
      const w = 1.2 * (1 - ease.outCubic((j.u - 0.5) / 0.5));
      return [this.full(si, si.t0, si.src + (j.ff ? -w : w))];
    }
    for (const s of S) if (s.key !== 's1' && t >= s.t0 && t < s.t1) return [this.full(s, t, this.srcOf(s, t))];
    return [];
  }

  // ---------------------------------------------------------------- the phone's screens
  /** The status bar: Arabic = mirrored (the time on the right ear, signal + battery on the left); English = the usual way round. */
  statusBar(c: CanvasRenderingContext2D, col: string) {
    c.save(); c.fillStyle = col; c.strokeStyle = col;
    c.font = font(NUM_F(600), 46); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
    c.fillText(TX.phoneTime, SCR_W * (EN ? 0.135 : 0.865), 66);
    const bx = SCR_W * (EN ? 0.8 : 0.13);
    c.lineWidth = 3; this.rr(c, bx, 50, 64, 32, 9); c.stroke(); c.fillRect(bx + 5, 55, 44, 22); c.fillRect(bx + 66, 60, 5, 12);
    for (let i = 0; i < 4; i++) c.fillRect(bx - 72 + i * 13, 80 - (i + 1) * 7, 9, (i + 1) * 7);
    c.restore();
  }
  /** His phone, the bad night: the guru's reel (the opening's footage + interface), the «تابِعْ توصياتي» sticker his finger taps. */
  drawReelScreen(r: number) {
    const c = this.scrReel.getContext('2d')!, P = this.P;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, SCR_W, SCR_H);
    const [id, src] = this.reelSrc(Math.min(r, P.freeze - 0.02));
    const tex = this.C[id]!.frames(src, false)[0], bmp = tex?.image as ImageBitmap | undefined;
    if (bmp) {
      const s = Math.max(SCR_W / bmp.width, SCR_H / bmp.height), dw = bmp.width * s, dh = bmp.height * s;
      c.save(); c.translate(0, SCR_H); c.scale(1, -1); c.drawImage(bmp, (SCR_W - dw) / 2, (SCR_H - dh) / 2, dw, dh); c.restore();   // the frames are stored flipped
    }
    // the reel's interface at the screen's width: the top group under the status bar, the bottom group on the bottom edge
    const s = SCR_W / W, cut = 1000, top = 110, bot = SCR_H - 40 - H * s;
    c.save(); c.beginPath(); c.rect(0, 0, SCR_W, top + cut * s); c.clip(); c.translate(0, top); c.scale(s, s); this.reelUI(c, r, true); c.restore();
    c.save(); c.beginPath(); c.rect(0, bot + cut * s, SCR_W, SCR_H); c.clip(); c.translate(0, bot); c.scale(s, s); this.reelUI(c, r, true); c.restore();
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, SCR_H - 34, SCR_W, 6);
    c.fillStyle = '#FFFFFF'; c.fillRect(SCR_W * (1 - (r / P.freeze) * 0.82), SCR_H - 34, SCR_W * (r / P.freeze) * 0.82, 6);
    this.statusBar(c, '#FFFFFF');
    this.sticker(c, r);
    this.texReel.needsUpdate = true;
  }
  /** The sticker sits where his fingertip lands in the footage (tracked: u 0.43, v 0.36 of the screen). */
  sticker(c: CanvasRenderingContext2D, r: number) {
    const A = this.A, r0 = this.P.reel[4]!.a + 0.03, rTap = this.reelR(A.tapSrc);
    const k = prog(r, r0, r0 + 0.24);
    if (k <= 0) return;
    const done = r >= rTap + 0.07;
    const sc = ease.outBack(k, 2.2) * (1 - 0.07 * Math.sin(Math.PI * prog(r, rTap, rTap + 0.14)));
    const x = 0.43 * SCR_W, y = 0.36 * SCR_H, w = 640, h = 128;
    // the tap's ripple
    const kr = prog(r, rTap, rTap + 0.45);
    if (kr > 0 && kr < 1) { c.save(); c.beginPath(); c.arc(x, y, 40 + 300 * ease.outCubic(kr), 0, Math.PI * 2); c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - kr)})`; c.lineWidth = 8; c.stroke(); c.restore(); }
    c.save(); c.translate(x, y); c.scale(sc, sc);
    c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 34; c.shadowOffsetY = 10;
    c.fillStyle = done ? '#ECECEC' : '#FFFFFF'; this.rr(c, -w / 2, -h / 2, w, h, 34); c.fill();
    c.shadowColor = 'transparent';
    const ix = EN ? -w / 2 + 70 : w / 2 - 70;
    if (done) { c.fillStyle = '#22B35E'; c.beginPath(); c.arc(ix, 0, 40, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 8; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); c.moveTo(ix - 16, 1); c.lineTo(ix - 4, 13); c.lineTo(ix + 17, -11); c.stroke(); }
    else {
      const g = c.createLinearGradient(ix - 40, -40, ix + 40, 40); g.addColorStop(0, '#F5B041'); g.addColorStop(1, '#E0457B');
      c.fillStyle = g; c.beginPath(); c.arc(ix, 0, 40, 0, Math.PI * 2); c.fill();
      // a bell
      c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(ix - 17, 12); c.quadraticCurveTo(ix - 14, 8, ix - 14, -2); c.quadraticCurveTo(ix - 14, -19, ix, -19); c.quadraticCurveTo(ix + 14, -19, ix + 14, -2); c.quadraticCurveTo(ix + 14, 8, ix + 17, 12); c.closePath(); c.fill();
      c.beginPath(); c.arc(ix, 17, 5, 0, Math.PI * 2); c.fill();
    }
    c.font = font(TF(800), EN ? 42 : 48); c.fillStyle = '#121212'; c.textAlign = AL('right'); c.textBaseline = 'middle'; c.direction = DIR;
    c.fillText(done ? TX.stickDone : TX.stick, ix + (EN ? 64 : -64), 3);
    c.restore();
  }
  /** The same hand, the new cut: the real app (guide captures): «تعديل الصفقة» with SL + TP → «حفظ التغييرات» → the chart with both lines. */
  drawAppScreen(t: number) {
    const c = this.scrApp.getContext('2d')!, A = this.A;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#0A0A0A'; c.fillRect(0, 0, SCR_W, SCR_H);
    const top = SCR_H - 2391, ks = prog(t, A.swap, A.swap + 0.14);
    if (ks < 1) c.drawImage(this.imgs['edit']!, 0, top, 1170, 2391);
    if (ks > 0) { c.globalAlpha = ks; c.drawImage(this.imgs['tp']!, 0, top, 1170, 2391); c.globalAlpha = 1; }
    const kp = prog(t, A.press - 0.04, A.press + 0.32);
    if (kp > 0 && kp < 1) {
      c.save(); c.globalAlpha = (1 - ks) * Math.sin(Math.PI * Math.min(1, kp * 1.6)) * 0.3; c.fillStyle = '#FFFFFF'; this.rr(c, 51, top + 1608, 1068, 150, 40); c.fill(); c.restore();
      c.save(); c.beginPath(); c.arc(585, top + 1682, 40 + 560 * ease.outCubic(kp), 0, Math.PI * 2); c.strokeStyle = `rgba(255,255,255,${0.5 * (1 - kp)})`; c.lineWidth = 7; c.stroke(); c.restore();
    }
    this.statusBar(c, '#FFFFFF');
    this.texApp.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the editor, second visit
  nle2(t: number) {
    const E = this.A.edit;
    const k = ease.inOutCubic(prog(t, E.in[0], E.in[1])) * (1 - prog(t, E.out[0], E.out[1]));
    const kp = ease.outCubic(prog(t, E.in[0] + 0.12, E.in[1]));
    const slide = ease.inOutQuart(prog(t, E.out[0], E.out[1])) * 820;
    return { k, kp, slide, dy: slide + (1 - kp) * 640 };
  }
  monRect2(t: number) {
    const E = this.A.edit;
    const k = ease.inOutCubic(prog(t, E.in[0], E.in[1])) * (1 - ease.inOutQuart(prog(t, E.out[0], E.out[1])));
    const s = lerp(1, MON.s, k), cx = lerp(W / 2, MON.cx, k), cy = lerp(H / 2, MON.cy, k);
    return { s, cx, cy, x: cx - (W / 2) * s, y: cy - (H / 2) * s, w: W * s, h: H * s, k };
  }
  limeDrop(i: number, t: number) { const E = this.A.edit, a = E.drop[0] + i * 0.08, k = prog(t, a, a + 0.32); return { k, dy: -(1 - ease.outBack(k, 2)) * 80 }; }
  /** V2's boxes with a picture in them on the second visit: the four red scenes (until the delete), then the lime ones. */
  v2Boxes(t: number): { a: number; b: number; id: string; src: number; lime: boolean; k: number; dy: number }[] {
    const A = this.A, E = A.edit, S = A.scenes;
    if (!(t >= E.in[0] && t < E.out[1])) return [];
    const out: { a: number; b: number; id: string; src: number; lime: boolean; k: number; dy: number }[] = [];
    const kd = prog(t, E.del, E.del + 0.14);
    if (kd < 1) for (const [s, src] of [[S[0]!, 2.4], [S[1]!, 3.6], [S[2]!, 2.2], [S[3]!, 3.0]] as [Sc, number][]) out.push({ a: s.a, b: s.b, id: s.id, src, lime: false, k: 1 - kd, dy: 0 });
    A.lime.forEach(([a, b], i) => { const d = this.limeDrop(i, t); if (d.k > 0) out.push({ a, b, id: i === 0 ? 'pov' : 'sleep', src: i === 0 ? 3.0 : i === 1 ? 37.6 : 39.6, lime: true, k: d.k, dy: d.dy }); });
    return out;
  }
  thumbs2(t: number): [string, number][] {
    const E = this.A.edit;
    if (!(t >= E.in[0] && t < E.out[1])) return [];
    return [...this.P.reel.map((s) => [s.clip, s.src + 0.1] as [string, number]), ...this.v2Boxes(t).map((b) => [b.id, b.src] as [string, number])];
  }
  /** The timeline's thumbnails (GL): V1 = the reel's cuts; V2 = the deleted scene (visit 1) or the red/lime boxes (visit 2). */
  thumbsGL(t: number, dy: number, kp: number, ph: 1 | 2) {
    const { renderer } = this.ctx, P = this.P, out = this.out!;
    for (const s of P.reel) {
      const x0 = this.tx(s.a, t), x1 = this.tx(s.b, t), cw = x1 - x0 - 6;
      const xa = Math.max(x0 + 3, TX0 - 4), xb = Math.min(x1 - 3, TX1 + 4);
      if (xb - xa < 3) continue;
      const th = TRK.v1[1] - TRK.v1[0] - 12, sc = th / H;
      this.fp.draw(renderer, out, this.S[s.clip]!, s.src + 0.1, { view: { x: x0 + 3 + cw / 2, y: TRK.v1[0] + 6 + th / 2 + dy, s: Math.max(sc, cw / W) * 1.02 }, grade: this.gradeOf(s.clip), win: { x: xa, y: TRK.v1[0] + 6 + dy, w: xb - xa, h: th, r: 5, feather: 1 }, opacity: clamp(kp * 1.4) });
    }
    const box = (id: string, src: number, a: number, b: number, op: number, yOff: number, good: boolean) => {
      const x0 = this.tx(a, t), x1 = this.tx(b, t), th = TRK.v2[1] - TRK.v2[0] - 12;
      const xa = Math.max(x0 + 3, TX0 - 4), xb = Math.min(x1 - 3, TX1 + 4);
      if (xb - xa <= 3) return;
      const info = this.C[id]!.info, sc0 = Math.max(th / H, (x1 - x0) / W);
      const cover = Math.max(W / info.w, H / info.h);
      void cover;
      let screen;
      if (id === 'pov' && good) { this.drawAppScreen(this.A.press - 0.5); screen = { tex: this.texApp, mode: 'white' as const, gain: 1.0 }; }
      this.fp.draw(renderer, out, this.S[id]!, src, { view: { x: (x0 + x1) / 2, y: TRK.v2[0] + 6 + th / 2 + dy + yOff, s: sc0 * 1.02 }, grade: this.gradeOf(id, good), win: { x: xa, y: TRK.v2[0] + 6 + dy + yOff, w: xb - xa, h: th, r: 5, feather: 1 }, opacity: op, screen });
    };
    if (ph === 1) {
      if (t >= P.eye) { const d = P.deleted[0]!; box(d.id, d.src + 0.5, d.a, d.b, 0.55 * prog(t, P.eye, P.eye + 0.15) * clamp(kp * 1.4), 0, false); }
      return;
    }
    for (const b of this.v2Boxes(t)) box(b.id, b.src, b.a, b.b, (b.lime ? 0.62 : 0.5) * clamp(b.k * 1.5) * clamp(kp * 1.4), b.dy, b.lime);
  }
  /** The selection rectangle the finger draws over the red clips (timeline px, before the panel's slide). */
  marquee(t: number) {
    const E = this.A.edit;
    if (t < E.marquee[0] - 0.15 || t >= E.del) return null;
    const k = ease.inOutCubic(prog(t, E.marquee[0], E.marquee[1]));
    const x0 = this.tx(-18.3, t), y0 = TRK.v2[0] - 8;
    return { x0, y0, x1: lerp(x0 + 4, this.tx(-1.1, t), k), y1: lerp(y0 + 4, TRK.v2[1] + 8, k), k };
  }
  /** V2 on the second visit: the red scenes (selected by the marquee, crumbling on the delete), then the lime clips dropping in. */
  v2Edit(c: CanvasRenderingContext2D, t: number) {
    const A = this.A, E = A.edit, S = A.scenes;
    const kd = prog(t, E.del, E.del + 0.42), mk = this.marquee(t);
    const y0 = TRK.v2[0] + 4, hh = TRK.v2[1] - TRK.v2[0] - 8;
    if (kd < 1) [S[0]!, S[1]!, S[2]!, S[3]!].forEach((s, i) => {
      const x0 = this.tx(s.a, t), x1 = this.tx(s.b, t);
      const sel = t >= E.del || (!!mk && mk.k > 0 && mk.x1 >= x0 + 18);
      if (kd <= 0) {
        c.fillStyle = sel ? 'rgba(229,72,77,0.3)' : 'rgba(229,72,77,0.22)'; this.rr(c, x0 + 1.5, y0, x1 - x0 - 3, hh, 6); c.fill();
        c.strokeStyle = sel ? '#FFFFFF' : RED; c.lineWidth = sel ? 3.5 : 3; c.stroke();
        c.font = font(TF(800), EN ? 19 : 24); c.fillStyle = RED2; c.textAlign = 'right'; c.textBaseline = 'top'; c.direction = DIR;
        if (x1 - x0 > 90) c.fillText(TX.deleted, x1 - 14, TRK.v2[0] + 14);
        c.font = font(NUM_F(700), 20); c.textAlign = 'left'; c.direction = 'ltr'; c.fillStyle = 'rgba(255,190,192,0.9)'; c.textBaseline = 'bottom';
        if (x1 - x0 > 90) c.fillText(s.clock, x0 + 12, TRK.v2[1] - 14);
      } else {
        const n = 6, sw = (x1 - x0 - 3) / n;
        for (let j = 0; j < n; j++) {
          const q = h01(i * 13 + j * 3.1), fall = 420 * kd * kd * (0.5 + q), rot = (q - 0.5) * 1.8 * kd, dx = (q - 0.5) * 70 * kd;
          c.save(); c.globalAlpha *= 1 - kd; c.translate(x0 + 1.5 + sw * (j + 0.5) + dx, y0 + hh / 2 + fall); c.rotate(rot);
          c.fillStyle = 'rgba(229,72,77,0.4)'; c.fillRect(-sw / 2 + 1, -hh / 2, sw - 2, hh); c.strokeStyle = RED2; c.lineWidth = 2; c.strokeRect(-sw / 2 + 1, -hh / 2, sw - 2, hh);
          c.restore();
        }
      }
    });
    if (mk && mk.k > 0) {
      c.save(); c.setLineDash([12, 8]); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2.5; c.fillStyle = 'rgba(255,255,255,0.07)';
      c.beginPath(); c.rect(mk.x0, mk.y0, mk.x1 - mk.x0, mk.y1 - mk.y0); c.fill(); c.stroke(); c.restore();
    }
    A.lime.forEach(([a, b, name], i) => {
      const d = this.limeDrop(i, t);
      if (d.k <= 0) return;
      const x0 = this.tx(a, t), x1 = this.tx(b, t);
      c.save(); c.globalAlpha *= clamp(d.k * 2); c.translate(0, d.dy);
      c.fillStyle = 'rgba(146,199,32,0.16)'; this.rr(c, x0 + 1.5, y0, x1 - x0 - 3, hh, 6); c.fill(); c.strokeStyle = LIME; c.lineWidth = 3; c.stroke();
      c.font = font(TF(800), EN ? 21 : 24); c.fillStyle = '#B5E04A'; c.textAlign = 'right'; c.textBaseline = 'top'; c.direction = DIR;
      c.fillText(name, x1 - 14, TRK.v2[0] + 14);
      c.restore();
    });
  }
  finger2(c: CanvasRenderingContext2D, t: number, dy: number) {
    const E = this.A.edit, mk = this.marquee(t);
    if (!mk) return;
    const kin = ease.outCubic(prog(t, E.marquee[0] - 0.15, E.marquee[0])), kout = prog(t, E.marquee[1] + 0.02, E.marquee[1] + 0.18);
    const press = prog(t, E.marquee[0], E.marquee[0] + 0.06) * (1 - kout);
    const x = mk.x1 + (1 - kin) * 60, y = mk.y1 + dy + (1 - kin) * 70;
    c.save(); c.globalAlpha = kin * (1 - kout);
    c.beginPath(); c.arc(x, y, 38 - press * 6, 0, Math.PI * 2); c.fillStyle = `rgba(255,255,255,${0.16 + press * 0.14})`; c.fill();
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke();
    c.restore();
  }
  /** A keyboard key pressed on screen (the editor's shortcuts): «حذف» then «مسافة» (play). */
  keycap(c: CanvasRenderingContext2D, t: number, t0: number, label: string, icon: 'del' | 'play') {
    const k = prog(t, t0 - 0.08, t0 + 0.08), ko = prog(t, t0 + 0.4, t0 + 0.6);
    if (k <= 0 || ko >= 1) return;
    const sc = ease.outBack(k, 2.5) * (1 - 0.08 * Math.sin(Math.PI * prog(t, t0, t0 + 0.12)));
    const down = Math.sin(Math.PI * prog(t, t0, t0 + 0.16)) * 5;
    c.save(); c.globalAlpha = 1 - ko; c.translate(W - 150, 1010); c.scale(sc, sc);
    c.font = font(TF(800), EN ? 28 : 32); c.direction = DIR;
    const w = c.measureText(label).width + 112, h = 86;
    c.fillStyle = '#1D1E22'; this.rr(c, -w / 2, -h / 2 + 7, w, h, 16); c.fill();
    c.fillStyle = '#34363C'; this.rr(c, -w / 2, -h / 2 + down, w, h, 16); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = TXT; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(label, w / 2 - 22, 3 + down);
    const ix = -w / 2 + 42, iy = down;
    if (icon === 'del') {
      c.strokeStyle = RED2; c.lineWidth = 3.5; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(ix - 20, iy); c.lineTo(ix - 8, iy - 14); c.lineTo(ix + 20, iy - 14); c.lineTo(ix + 20, iy + 14); c.lineTo(ix - 8, iy + 14); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(ix, iy - 6); c.lineTo(ix + 11, iy + 6); c.moveTo(ix + 11, iy - 6); c.lineTo(ix, iy + 6); c.stroke();
    } else { c.fillStyle = LIME; c.beginPath(); c.moveTo(ix - 11, iy - 15); c.lineTo(ix + 15, iy); c.lineTo(ix - 11, iy + 15); c.closePath(); c.fill(); }
    c.restore();
  }

  // ---------------------------------------------------------------- overlays
  /** A line with *accent* spans, its words rising in one by one from t0 in reading order, centred on x.
   *  «\n» breaks it into rows (stacked around y); a row wider than the safe width shrinks to fit. */
  line(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, t: number, t0: number, accent: string, alpha = 1, wt = 800) {
    if (alpha <= 0 || t < t0) return;
    const rowsTxt = text.split('\n');
    // words split on spaces; a word can hold accent and plain parts glued together («و*هدفَك.*»: و is plain, هدفك lime)
    let acc = false, wi = 0;
    const rows = rowsTxt.map((rt) => {
      const words: { w: string; acc: boolean }[][] = [];
      let glue = false;
      rt.split('*').forEach((p, i) => {
        if (i > 0) acc = !acc;
        p.split(' ').forEach((w, j) => {
          if (!w) { glue = false; return; }
          if (j === 0 && glue && words.length) words[words.length - 1]!.push({ w, acc }); else words.push([{ w, acc }]);
          glue = true;
        });
        if (p.endsWith(' ')) glue = false;
      });
      return words;
    });
    c.save(); c.direction = DIR; c.textAlign = EN ? 'left' : 'right'; c.textBaseline = 'middle';
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 22;
    const lh = size * 1.22;
    rows.forEach((words, ri) => {
      c.font = font(TF(wt), size);
      let sp = size * 0.27, ws = words.map((o) => o.reduce((a, s) => a + c.measureText(s.w).width, 0));
      let tot = ws.reduce((a, b) => a + b, 0) + sp * (words.length - 1), fs = size;
      if (tot > W - 120) { fs = size * (W - 120) / tot; c.font = font(TF(wt), fs); sp = fs * 0.27; ws = words.map((o) => o.reduce((a, s) => a + c.measureText(s.w).width, 0)); tot = ws.reduce((a, b) => a + b, 0) + sp * (words.length - 1); }
      const yr = y + (ri - (rows.length - 1) / 2) * lh;
      let xc = EN ? x - tot / 2 : x + tot / 2;          // the reading edge: left for English, right for Arabic
      words.forEach((o, i) => {
        const n = wi + i, k = ease.outCubic(prog(t, t0 + n * 0.07, t0 + n * 0.07 + 0.34));
        if (k > 0) {
          c.globalAlpha = alpha * k;
          let xs = xc;
          for (const s of o) { c.fillStyle = s.acc ? accent : TXT; c.fillText(s.w, xs, yr + (1 - k) * 20); xs += (EN ? 1 : -1) * c.measureText(s.w).width; }
        }
        xc += (EN ? 1 : -1) * (ws[i]! + sp);
      });
      wi += words.length;
    });
    c.restore();
  }
  pill(c: CanvasRenderingContext2D, label: string, y: number, good: boolean, a: number, dy = 0) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a; c.font = font(TF(800), EN ? 26 : 30); c.direction = DIR; if (EN) (c as any).letterSpacing = '3px';
    const lw = c.measureText(label).width + 46;
    c.fillStyle = good ? 'rgba(146,199,32,0.16)' : 'rgba(229,72,77,0.16)'; this.rr(c, W / 2 - lw / 2, y - 29 + dy, lw, 58, 29); c.fill();
    c.strokeStyle = good ? LIME : RED; c.lineWidth = 2; c.stroke();
    c.fillStyle = good ? '#B5E04A' : RED2; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, y + dy);
    c.restore();
  }
  /** The big clock and its day-part word; between scenes each changed digit rolls (down when rewinding, up going forward). */
  clock(c: CanvasRenderingContext2D, from: string, to: string, u: number, dir: number, pf: string, pt: string, a: number, yOff: number) {
    if (a <= 0) return;
    const y = 1560 + yOff;
    c.save(); c.globalAlpha *= a;
    c.font = font(NUM_F(800), 150); c.textBaseline = 'middle'; c.direction = 'ltr'; c.textAlign = 'center';
    // each column as wide as its own digit (a narrow «1» leaves no gap); a rolling column eases between its two digits' widths
    const dW = (ch: string) => c.measureText(ch).width + 10, colW = c.measureText(':').width + 6;
    const kc = [0, 1, 2, 3, 4].map((i) => ease.inOutCubic(prog(u, 0.12 + (4 - i) * 0.07, 0.5 + (4 - i) * 0.07)));
    const widths = [0, 1, 2, 3, 4].map((i) => (i === 2 ? colW : lerp(dW(from[i]!), dW(to[i]!), kc[i]!)));
    const tot = widths.reduce((p, q) => p + q, 0), x0 = W / 2 + (EN ? -60 : 70) - tot / 2;
    let x = x0;
    for (let i = 0; i < 5; i++) {
      const cw = widths[i]!, fc = from[i]!, tc = to[i]!, cx = x + cw / 2;
      c.fillStyle = TXT;
      if (fc === tc) c.fillText(fc, cx, y);
      else {
        const k = kc[i]!;
        const sh = 175 * k * dir;
        c.save(); c.beginPath(); c.rect(x - 30, y - 92, cw + 60, 184); c.clip();
        c.fillText(fc, cx, y + sh); c.fillText(tc, cx, y + sh - 175 * dir);
        c.restore();
      }
      x += cw;
    }
    c.font = font(TF(800), EN ? 58 : 64); c.direction = DIR; c.textAlign = AL('right'); c.fillStyle = TXT2;
    const kp = pf === pt ? 1 : prog(u, 0.35, 0.65), px = EN ? x0 + tot + 26 : x0 - 26;
    if (kp < 1) { c.save(); c.globalAlpha *= 1 - kp; c.fillText(pf, px, y + 8); c.restore(); }
    if (kp > 0) { c.save(); c.globalAlpha *= kp; c.fillText(pt, px, y + 8); c.restore(); }
    c.restore();
  }
  /** A notification banner: 'bad' = a generic broker app (the margin call), 'good' = VEXODA's real take-profit notification. */
  banner(c: CanvasRenderingContext2D, y: number, kind: 'bad' | 'good') {
    const bh = kind === 'good' ? 210 : EN ? 176 : 168;
    c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 40; c.shadowOffsetY = 12;
    c.fillStyle = 'rgba(32,32,36,0.93)'; this.rr(c, 48, y, W - 96, bh, 36); c.fill(); c.restore();
    c.save();
    const ix = EN ? 48 + 36 : W - 48 - 36 - 76, iy = y + 30, tx = EN ? ix + 76 + 24 : ix - 24;
    c.textBaseline = 'middle'; c.direction = DIR; c.textAlign = AL('right');
    if (kind === 'bad') {
      c.fillStyle = '#2C2D33'; this.rr(c, ix, iy, 76, 76, 18); c.fill();
      c.strokeStyle = RED2; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); c.moveTo(ix + 14, iy + 22); c.lineTo(ix + 34, iy + 38); c.lineTo(ix + 46, iy + 30); c.lineTo(ix + 62, iy + 56); c.stroke();
      c.font = font(TF(800), EN ? 30 : 34); c.fillStyle = TXT; c.fillText(TX.mcT, tx, y + 52);
      c.font = font(TF(500), EN ? 25 : 31); c.fillStyle = '#D6D3CC'; c.fillText(TX.mcB, tx, y + 112);
      c.direction = 'ltr'; c.textAlign = AL('left'); c.font = font(NUM_F(500), 22); c.fillStyle = '#8E8B85'; c.fillText(TX.mcAt, MX(84), y + 52);
    } else {
      // the app icon: ink square, the lime V of the lockup
      c.fillStyle = '#141414'; this.rr(c, ix, iy, 76, 76, 18); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.1)'; c.lineWidth = 1.5; c.stroke();
      const L = this.logo, vx = L.vStrokes.flat(), vb = { x0: Math.min(...vx.map((p) => p.x)), x1: Math.max(...vx.map((p) => p.x)), y0: Math.min(...vx.map((p) => p.y)), y1: Math.max(...vx.map((p) => p.y)) };
      const s = 40 / (vb.y1 - vb.y0);
      c.save(); c.translate(ix + 38 - ((vb.x0 + vb.x1) / 2) * s, iy + 38 - ((vb.y0 + vb.y1) / 2) * s); drawLockup(c, L, L.W * s, { vOnly: true, vCol: LIME }); c.restore();
      c.font = font(TF(800), EN ? 30 : 34); c.fillStyle = TXT; c.fillText(TX.tpT, tx, y + 50);
      const iso = (x: string) => `⁦${x}⁩`;
      c.font = EN ? font(NUM_F(500), 23) : MIX_F(29); c.fillStyle = '#D6D3CC';
      const tb = EN ? TX.tpB : [`أُغلقت صفقة شراء على ${iso('XAUUSD')} (${iso('0.05')} لوت)`, `عند جني الأرباح (${iso('4,167.80')}). النتيجة: ${iso('+54.15')} دولار`];
      c.fillText(tb[0]!, tx, y + 106); c.fillText(tb[1]!, tx, y + 152);
      c.direction = DIR; c.textAlign = AL('left'); c.font = font(TF(500), EN ? 22 : 24); c.fillStyle = '#8E8B85'; c.fillText(TX.now, MX(84), y + 50);
    }
    c.restore();
  }
  /** Tag, clock, line and the notifications, from deleted scene 1 to the end of the new cut. */
  ov(c: CanvasRenderingContext2D, t: number) {
    const P = this.P, A = this.A, S = A.scenes, E = A.edit;
    const s1in = P.expand[1] - 0.15;
    let vis = 1;
    if (t >= A.freeze + 0.3) vis = 1 - prog(t, A.freeze + 0.3, A.freeze + 0.5);
    if (t >= E.out[1] - 0.1) vis = prog(t, E.out[1] - 0.1, E.out[1] + 0.25) * (1 - prog(t, A.end.t0 - 0.45, A.end.t0 - 0.05));
    if (vis <= 0) return;
    const OV = [S[0]!, S[1]!, S[2]!, S[3]!, S[5]!, S[6]!];
    const TR: [number, number, number, number][] = [[A.jumps[0]![0], A.jumps[0]![1], 0, 1], [A.jumps[1]![0], A.jumps[1]![1], 1, 2], [A.jumps[2]![0], A.jumps[2]![1], 2, 3], [A.ff[0], A.ff[1], 4, 5]];
    const i = t < A.jumps[0]![0] ? 0 : t < A.jumps[1]![0] ? 1 : t < A.jumps[2]![0] ? 2 : t < E.in[0] ? 3 : t < A.ff[0] ? 4 : 5;
    let tr: [number, number, number, number] | null = null;
    for (const x of TR) if (t >= x[0] && t < x[1]) tr = x;
    const u = tr ? (t - tr[0]) / (tr[1] - tr[0]) : 0;
    const cur = tr ? OV[tr[2]]! : OV[i]!, nxt = tr ? OV[tr[3]]! : OV[i]!;
    const dir = tr && tr[3] === 5 ? -1 : 1;
    const kTag = i === 0 && !tr ? ease.outCubic(prog(t, s1in, s1in + 0.5)) : 1;
    const kClk = i === 0 && !tr ? ease.outCubic(prog(t, s1in + 0.15, s1in + 0.65)) : 1;
    c.save(); c.globalAlpha = vis;
    // shades
    let g = c.createLinearGradient(0, 0, 0, 440); g.addColorStop(0, `rgba(0,0,0,${0.55 * kTag})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 440);
    g = c.createLinearGradient(0, 1300, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${0.7 * kClk})`); c.fillStyle = g; c.fillRect(0, 1300, W, H - 1300);
    // the tag flips at the jump's middle
    if (!tr) this.pill(c, cur.label, 180, !!cur.good, kTag);
    else {
      const lk = prog(u, 0.36, 0.5), nk = ease.outCubic(prog(u, 0.5, 0.68));
      if (lk < 1) this.pill(c, cur.label, 180, !!cur.good, 1 - lk, -lk * 22 * dir);
      if (nk > 0) this.pill(c, nxt.label, 180, !!nxt.good, nk, (1 - nk) * 22 * dir);
    }
    this.clock(c, cur.clock, nxt.clock, u, dir, cur.part, nxt.part, kClk, (1 - kClk) * 30);
    // the scene's line (bad scenes in red, the new cut in lime); it leaves as the jump starts
    const lineOf = (k: number): [string | undefined, number, number, boolean] => {
      const s = OV[k]!;
      if (k === 3) return [s.line, S[3]!.t0 + 0.3, 290, false];
      if (k === 4) return [s.line, E.out[1] + 0.3, 290, true];
      if (k === 5) return [s.line, A.notif + 0.85, 1420, true];
      return [s.line, s.t0 + 0.3, 290, false];
    };
    const ry = (ln: string, ly: number) => ly + (ln.includes('\n') ? (ly < 600 ? 1 : -1) * 35 : 0);   // two rows grow away from the pill / the clock
    if (tr) { const [ln, l0, ly, gd] = lineOf(tr[2]); if (ln) this.line(c, ln, W / 2, ry(ln, ly), 58, t, l0, gd ? LIME : RED2, 1 - prog(u, 0, 0.25)); }
    else { const [ln, l0, ly, gd] = lineOf(i); if (ln) this.line(c, ln, W / 2, ry(ln, ly), 58, t, l0, gd ? LIME : RED2); }
    // deleted scene 1's margin call: down from the top, up and away on the first rewind
    if (t >= P.notif && t < A.jumps[0]![0] + 0.35) {
      const kn = prog(t, P.notif, P.notif + 0.42), ko = ease.inCubic(prog(t, A.jumps[0]![0], A.jumps[0]![0] + 0.3));
      this.banner(c, lerp(-180, 250, ease.outBack(kn, 1.4)) - ko * 520, 'bad');
    }
    if (t >= A.notif) this.banner(c, lerp(-220, 250, ease.outBack(prog(t, A.notif, A.notif + 0.45), 1.4)), 'good');
    c.restore();
  }
  /** The playhead strip under the clock while the film rewinds / fast-forwards. */
  hud(c: CanvasRenderingContext2D, t: number) {
    const A = this.A;
    let w: [number, number] | null = null, good = false;
    for (const j of A.jumps) if (t >= j[0] - 0.12 && t < j[1] + 0.2) w = j;
    if (t >= A.ff[0] - 0.12 && t < A.ff[1] + 0.2) { w = A.ff; good = true; }
    if (!w) return;
    const k = prog(t, w[0] - 0.12, w[0] + 0.04) * (1 - prog(t, w[1] + 0.02, w[1] + 0.2));
    const X0 = 110, X1 = W - 110, p0 = -19.5, p1 = 0.5, X = (p: number) => X0 + ((p - p0) / (p1 - p0)) * (X1 - X0), y0 = 1700;
    c.save(); c.globalAlpha = k;
    c.fillStyle = 'rgba(12,13,15,0.8)'; this.rr(c, X0 - 30, y0 - 40, X1 - X0 + 60, 124, 18); c.fill();
    for (let p = -19; p <= 0; p++) { c.fillStyle = 'rgba(200,203,210,0.35)'; c.fillRect(X(p) - 1, y0 - 26, 2, p % 5 === 0 ? 16 : 8); }
    const clips: [number, number][] = good ? A.lime.map(([a, b]) => [a, b] as [number, number]) : A.scenes.slice(0, 4).map((s) => [s.a, s.b] as [number, number]);
    for (const [a, b] of clips) {
      c.fillStyle = good ? 'rgba(146,199,32,0.22)' : 'rgba(229,72,77,0.2)'; this.rr(c, X(a) + 2, y0, X(b) - X(a) - 4, 46, 8); c.fill();
      c.strokeStyle = good ? LIME : RED; c.lineWidth = 2; c.stroke();
    }
    const xh = X(this.head(t));
    c.save(); c.shadowColor = 'rgba(146,199,32,0.7)'; c.shadowBlur = 12; c.strokeStyle = LIME; c.fillStyle = LIME; c.lineWidth = 3;
    c.beginPath(); c.moveTo(xh, y0 - 22); c.lineTo(xh, y0 + 62); c.stroke();
    c.beginPath(); c.moveTo(xh - 11, y0 - 36); c.lineTo(xh + 11, y0 - 36); c.lineTo(xh + 11, y0 - 22); c.lineTo(xh, y0 - 12); c.lineTo(xh - 11, y0 - 22); c.closePath(); c.fill();
    c.restore();
    // ◀◀ / ▶▶ and the speed
    const ax = W / 2, ay = y0 - 78, d = good ? 1 : -1;
    c.fillStyle = good ? LIME : RED2;
    for (const o of [-14, 14]) { c.beginPath(); c.moveTo(ax + o - 13 * d, ay - 14); c.lineTo(ax + o + 13 * d, ay); c.lineTo(ax + o - 13 * d, ay + 14); c.closePath(); c.fill(); }
    c.restore();
  }
  /** Tape noise over a rewind / fast-forward. */
  tape(c: CanvasRenderingContext2D, t: number, u: number) {
    const q = Math.floor(t * 30), a = Math.sin(Math.PI * u);
    for (let i = 0; i < 7; i++) {
      const y = h01(q * 7.1 + i * 3.3) * H, hh = 2 + h01(q + i * 1.7) * 12;
      c.fillStyle = `rgba(255,255,255,${(0.04 + 0.1 * h01(q * 1.3 + i)) * a})`; c.fillRect(0, y, W, hh);
    }
  }
  /** «نفسُ الليلة… بقرارٍ مختلف.» over the frozen tap. */
  say(c: CanvasRenderingContext2D, t: number) {
    const A = this.A, E = A.edit, ko = prog(t, E.in[0] - 0.2, E.in[0] + 0.1);
    if (ko >= 1) return;
    this.line(c, A.say[0]![1], W / 2, 890, 94, t, A.say[0]![0], LIME, 1 - ko, 900);
    this.line(c, A.say[1]![1], W / 2, 1020, 94, t, A.say[1]![0], LIME, 1 - ko, 900);
  }
  endCard(c: CanvasRenderingContext2D, t: number) {
    const e = this.A.end, L = this.logo;
    this.line(c, TX.end1, W / 2, 790, EN ? 56 : 66, t, e.l1, LIME, 1, 700);
    this.line(c, TX.end2, W / 2, 915, EN ? 92 : 110, t, e.l2, LIME, 1, 900);
    const lw = 470, s = lw / L.W, lh = L.H * s;
    const fk = ease.outCubic(prog(t, e.logo, e.logo + 0.22));
    if (fk > 0) {
      c.save(); c.translate(W / 2 - lw / 2, 1170 - lh / 2);
      const lk = [0, 1, 2, 3, 4].map((i) => ease.outCubic(prog(t, e.logo + 0.16 + i * 0.05, e.logo + 0.5 + i * 0.05)));
      drawLockup(c, L, lw, { vk: [fk, fk], lk, vCol: LIME, lCol: TXT }); c.restore();
    }
    const ku = ease.outCubic(prog(t, e.url, e.url + 0.35));
    if (ku > 0) {
      c.save(); c.globalAlpha = ku; c.font = font('Artegra-400', 34); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
      (c as any).letterSpacing = '6px'; c.fillStyle = TXT2; c.fillText('vexoda.com', W / 2, 1290); (c as any).letterSpacing = '0px'; c.restore();
    }
  }

  // ---------------------------------------------------------------- frame
  out: THREE.WebGLRenderTarget | null = null;
  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    this.out = out;
    return f.t < this.A.jumps[0]![0] ? this.renderA(f, out) : this.renderB(f, out);
  }
  /** Act 1 (trial 1): the reel, the freeze, the editor, the drag back, deleted scene 1. */
  renderA(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const P = this.P, t = f.t;
    clearRT(renderer, out, [0.0, 0.0, 0.0], 1);
    const B = this.bg; B.clear(); const cb = B.ctx;
    const U = this.ui; U.clear(); const c = U.ctx;
    const m = this.monRect(t);
    const nleK = ease.inOutCubic(prog(t, P.nle[0], P.nle[1]));
    const slide = ease.inOutQuart(prog(t, P.expand[0], P.expand[1])) * 820;     // the NLE leaves downward as the monitor pushes in
    const kp = ease.outCubic(prog(t, P.nle[0] + 0.12, P.nle[1]));
    const inNle = t >= P.nle[0] && t < P.expand[1];
    if (inNle) this.nleUnder(cb, t, nleK * (1 - prog(t, P.expand[0], P.expand[1])), slide, kp, 1);
    comp.draw(renderer, B.upload(), out);
    const mon = this.monitor(t);
    let glitch = 0, ca = 0.35, flash = 0;
    if (mon) {
      const [id, src] = mon;
      let push = 1;
      if (t < P.freeze) { let a = 0; for (const s of P.reel) if (t >= s.a) a = s.a; push = 1.06 - 0.06 * ease.outCubic(prog(t, a, a + 0.35)); }
      if (id === 'night') this.foot(out, id, src, m, this.gradeOf(id), { push: this.nightPush(t), fx: 0.47, fy: 0.6 });
      else this.foot(out, id, src, m, this.gradeOf(id), { push });
    }
    if (inNle && kp > 0) this.thumbsGL(t, slide + (1 - kp) * 640, kp, 1);
    if (t < P.nle[1] + 0.2) {
      c.save();
      c.beginPath(); c.rect(m.x, m.y, m.w, m.h); c.clip();
      c.translate(m.x, m.y); c.scale(m.s, m.s);
      this.reelUI(c, t);
      const pb = Math.min(t, P.freeze) / P.freeze;
      const kb = 1 - prog(t, P.nle[0] + 0.1, P.nle[0] + 0.45);
      if (kb > 0) { c.globalAlpha = kb; c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, H - 8, W, 5); c.fillStyle = '#FFFFFF'; c.fillRect(0, H - 8, W * pb * 0.82, 5); }
      c.restore();
    }
    if (inNle) {
      const kb = clamp(nleK * 1.5) * (1 - prog(t, P.expand[0], P.expand[0] + 0.2));
      if (kb > 0) {
        c.save(); c.globalAlpha = kb;
        c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2; this.rr(c, m.x - 1, m.y - 1, m.w + 2, m.h + 2, 15); c.stroke();
        const h = this.head(t);
        c.font = font(NUM_F(700), 40); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
        c.fillStyle = h < 0 ? RED2 : LIME; c.fillText(this.tc(h), W / 2, m.y + m.h + 2 + 44 - (1 - nleK) * 40);
        if (!mon && h < 0) {
          const kh = prog(h, -0.05, -0.6);
          c.globalAlpha = kb * kh;
          c.save(); c.translate(W / 2, m.cy - 30); c.scale(2.2, 2.2); this.eye(c, 0, 0, false, 0); c.restore();
          c.font = font(TF(700), EN ? 26 : 30); c.fillStyle = '#8D9098'; c.textAlign = 'center'; c.direction = DIR;
          c.fillText(TX.hidden, W / 2, m.cy + 30);
        }
        c.restore();
      }
      this.nleOver(c, t, slide, kp, 1);
    }
    if (t >= P.freeze && t < P.glitch[1]) {
      const q = Math.floor((t - P.freeze) * 30);
      glitch = 0.55 + 0.45 * h01(q * 1.7); ca = 2.5 + 4 * h01(q * 2.9);
      flash = 0.18 * (1 - prog(t, P.freeze, P.freeze + 0.06));
    }
    const d0 = P.deleted[0]!;
    if (t >= P.scrub[0] && t < P.snap) { const h = this.head(t); if (h < d0.b && h > d0.b - 0.6) ca = Math.max(ca, 1.6); }
    if (t >= P.expand[0]) this.ov(c, t);
    comp.draw(renderer, U.upload(), out);
    const zb = Math.sin(Math.PI * prog(t, P.expand[0], P.expand[1])) * 0.16;
    const night = t >= P.eye;
    return { flat: 0, bloom: night ? 0.22 : 0.12, bloomThreshold: 0.95, halation: night ? 0.1 : 0.04, ca, grain: night ? 0.05 : 0.035, vignette: night ? 0.42 : 0.22, zblur: zb, glitch, flash, fade: 0, punch: 0 };
  }
  /** Act 2: the rewinds, his phone, the freeze, the edit, the new cut, the end card. */
  renderB(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const P = this.P, A = this.A, E = A.edit, t = f.t;
    const end = t >= A.end.t0;
    clearRT(renderer, out, end ? [0.0035, 0.0036, 0.004] : [0, 0, 0], 1);
    const B = this.bg; B.clear(); const cb = B.ctx;
    const U = this.ui; U.clear(); const c = U.ctx;
    const ph2 = t >= E.in[0] && t < E.out[1], n = this.nle2(t);
    if (ph2) this.nleUnder(cb, t, n.k, n.slide, n.kp, 2);
    comp.draw(renderer, B.upload(), out);
    for (const p of this.picsAt(t)) {
      let screen;
      if (p.screen === 'reel') { this.drawReelScreen(p.r ?? 0); screen = { tex: this.texReel, mode: 'white' as const, gain: 1.0, sheen: 0.05 }; }
      else if (p.screen === 'app') { this.drawAppScreen(t); screen = { tex: this.texApp, mode: 'white' as const, gain: 1.0, sheen: 0.05 }; }
      this.fp.draw(renderer, out, this.S[p.id]!, p.src, { view: p.view, grade: p.grade, win: p.win, opacity: p.opacity, screen });
    }
    if (ph2 && n.kp > 0) this.thumbsGL(t, n.dy, n.kp, 2);
    if (ph2) {
      const m = this.monRect2(t), kb = clamp(n.k * 1.5) * (1 - prog(t, E.out[0], E.out[0] + 0.2));
      if (kb > 0) {
        c.save(); c.globalAlpha = kb;
        c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2; this.rr(c, m.x - 1, m.y - 1, m.w + 2, m.h + 2, 15); c.stroke();
        c.font = font(NUM_F(700), 40); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
        c.fillStyle = t >= E.drop[0] ? LIME : RED2; c.fillText(this.tc(this.head(t)), W / 2, m.y + m.h + 46 - (1 - n.k) * 40);
        c.restore();
      }
      this.nleOver(c, t, n.slide, n.kp, 2);
      this.keycap(c, t, E.del, TX.del, 'del');
      this.keycap(c, t, E.play, TX.space, 'play');
    }
    if (t >= A.freeze && t < E.in[1]) {
      const kd = prog(t, A.freeze + 0.32, A.freeze + 0.55) * (1 - prog(t, E.in[0], E.in[0] + 0.3));
      if (kd > 0) { c.fillStyle = `rgba(0,0,0,${0.66 * kd})`; c.fillRect(0, 0, W, H); }
      this.say(c, t);
    }
    const j = this.jumpU(t);
    if (j) this.tape(c, t, j.u);
    if (!end) { this.ov(c, t); this.hud(c, t); }
    const kf = prog(t, A.end.t0 - 0.45, A.end.t0);
    if (kf > 0 && !end) { c.fillStyle = `rgba(9,9,10,${kf})`; c.fillRect(0, 0, W, H); }
    if (end) this.endCard(c, t);
    comp.draw(renderer, U.upload(), out);
    let glitch = 0, ca = 0.35, flash = 0, zb = 0;
    if (j) {
      const s = Math.sin(Math.PI * j.u);
      glitch = j.ff ? 0.1 * s : (0.22 + 0.12 * h01(Math.floor(t * 30))) * s; ca = 1 + 4 * s;
      flash = 0.1 * Math.max(0, 1 - Math.abs(j.u - 0.5) / 0.08); zb = (j.ff ? 0.14 : 0.06) * s;
    }
    if (t >= A.glitch[0] && t < A.glitch[1]) {
      const q = Math.floor((t - A.glitch[0]) * 30);
      glitch = 0.55 + 0.45 * h01(q * 1.7 + 9); ca = 2.5 + 4 * h01(q * 2.9 + 3); flash = 0.18 * (1 - prog(t, A.glitch[0], A.glitch[0] + 0.06));
    }
    if (ph2) zb = Math.max(zb, Math.sin(Math.PI * prog(t, E.out[0], E.out[1])) * 0.16);
    const fade = prog(t, P.fade[0], P.fade[1]);
    if (end) return { flat: 0, bloom: 0, bloomThreshold: 0.95, halation: 0, ca: 0, grain: 0.025, vignette: 0.12, zblur: 0, glitch: 0, flash: 0, fade, punch: 0 };
    const good = t >= E.out[0];
    return { flat: 0, bloom: ph2 ? 0.12 : good ? 0.18 : 0.22, bloomThreshold: 0.95, halation: ph2 ? 0.04 : good ? 0.07 : 0.1, ca, grain: ph2 ? 0.035 : 0.05, vignette: ph2 ? 0.22 : good ? 0.34 : 0.42, zblur: zb, glitch, flash, fade, punch: 0 };
  }
}
