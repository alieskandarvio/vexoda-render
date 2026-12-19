// «AE Music» promo reel (12-19): one song, every platform. The brief: a promo that explains the app, in the app's own style
// and logo, with professional motion. The app's own look (mobile/src/theme.ts v11): #131313, bold colour blocks (lime / coral / sun /
// lav / sky), Mona Sans Condensed titles, Geist Mono labels; Arabic in Noto Kufi ExtraBold (titles) and IBM Plex Sans Arabic (text),
// the faces the app ships. The cuts are the app's own lime morph (a pressed button grows into the next screen) and the real logo
// (vector, public/img/ae/logo.svg) assembles the way the app's splash does. A fake artist (Nova Rhea), fake song, fake numbers.
//
//   L0 «أغنيتك جاهزة؟»          the logo assembles, climbs to the top; a waveform breathes with the voice; the question lands
//   L1 «ارفعها مرة واحدة…»       the New release screen: the waveform folds into the song file, the cover drops in, checks,
//                                «متابعة» is pressed → the lime morph floods the screen
//   L2 «لتصل إلى كل المنصات.»    on lime: a split-flap board of the app's eight main stores flips, row by row, to «منشور»
//   (L3–L7 once the trial is approved)
// Every frame is a pure function of t; every event is keyed to the words of the voiceover (data/lyrics.json).
import * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT } from '../engine/gl';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog, TAU, hash, noise1 } from '../engine/util';
import type { Line } from '../engine/lyrics';

const LANG = 'ar' as 'ar' | 'en';
/** The first cut (hook → upload → the stores): fades out where line 3 would begin. */
const TRIAL = true;
const AR = LANG === 'ar';

// ---------------------------------------------------------------- the app's tokens
const C = {
  bg: '#131313', card: '#202020', raised: '#2A2A2A', raised2: '#353535', line: '#2A2A2A',
  ink: '#F1F0EA', white: '#F5F5F0', muted: '#BEBEB7', faint: '#8A8A84', dim: '#5F5F59',
  lime: '#A8F08E', limeInk: '#0F1F0B', limeMid: '#2E4A25', coral: '#F39C84', coralInk: '#2C1009',
  sun: '#F3CD6B', sunInk: '#2B1F05', lav: '#B9A9F7', lavInk: '#18112F', sky: '#A6CEF5', skyInk: '#0B1C2C',
  brand: '#00ED00',
};
const snap = (v: number, list: number[]) => list.reduce((b, x) => (Math.abs(x - v) < Math.abs(b - v) ? x : b), list[0]!);
/** Big titles: Kufi ExtraBold in Arabic, Mona Sans Condensed Bold in English (the app's `display`). */
const DISP = AR ? 'KufiAr-800' : 'AEMonaCond-700';
/** Text: IBM Plex Sans Arabic / Mona Sans. */
const TX = (wt = 500) => (AR ? `PlexAr-${snap(wt, [400, 500, 600, 700])}` : `AEMona-${snap(wt, [400, 500, 600, 700])}`);
/** Latin names inside any layout (platforms, the song). */
const LAT = (wt = 600) => `AEMona-${snap(wt, [400, 500, 600, 700])}`;
const COND = 'AEMonaCond-700';
const MONO = (wt = 500) => `AEMono-${snap(wt, [400, 500, 600])}`;
/** Small labels: Geist Mono in English; the app sets them in Plex Medium in Arabic. */
const LBL = (wt = 500) => (AR ? `PlexAr-${snap(wt, [400, 500, 600, 700])}` : MONO(wt));
const T = (ar: string, en: string) => (AR ? ar : en);

const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgba = (h: string, a: number) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
/** a → b by k, as #RRGGBB (so mixes can be mixed again). */
const mixHex = (a: string, b: string, k: number) => {
  const A = rgb(a), B = rgb(b), h = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${h(lerp(A[0], B[0], k))}${h(lerp(A[1], B[1], k))}${h(lerp(A[2], B[2], k))}`;
};
/** The app's screen-change curve (morph.tsx: Easing.bezier(0.65, 0, 0.25, 1)). */
function bez(x1: number, y1: number, x2: number, y2: number) {
  const bx = (u: number) => 3 * x1 * u * (1 - u) ** 2 + 3 * x2 * u * u * (1 - u) + u ** 3;
  const by = (u: number) => 3 * y1 * u * (1 - u) ** 2 + 3 * y2 * u * u * (1 - u) + u ** 3;
  return (x: number) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (bx(m) < x) lo = m; else hi = m; }
    return by((lo + hi) / 2);
  };
}
const MORPH = bez(0.65, 0, 0.25, 1);
const SNAP = bez(0.2, 0.9, 0.25, 1);          // quick out, soft landing (UI elements)

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2)));
}
type TxtO = { align?: CanvasTextAlign; alpha?: number; base?: CanvasTextBaseline; dir?: 'rtl' | 'ltr'; track?: number };
function txt(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, fam: string, col: string, o: TxtO = {}) {
  if ((o.alpha ?? 1) <= 0) return;
  c.save();
  c.globalAlpha *= o.alpha ?? 1;
  c.font = font(fam, size); c.fillStyle = col;
  c.textAlign = o.align ?? 'center'; c.textBaseline = o.base ?? 'middle';
  c.direction = o.dir ?? (/[؀-ۿ]/.test(s) ? 'rtl' : 'ltr');
  if (o.track) c.letterSpacing = `${o.track}px`;
  c.fillText(s, x, y);
  c.restore();
}
function tw(c: CanvasRenderingContext2D, s: string, size: number, fam: string, track = 0) {
  c.save(); c.font = font(fam, size); c.direction = /[؀-ۿ]/.test(s) ? 'rtl' : 'ltr'; if (track) c.letterSpacing = `${track}px`;
  const w = c.measureText(s).width; c.restore(); return w;
}

// ---------------------------------------------------------------- kinetic words (the voiceover's line, word by word)
type Kin = { size: number; fam?: string; col?: string; lead?: number; dur?: number; rise?: number; alpha?: number; hot?: number[]; hotBg?: string; hotInk?: string; gap?: number };
/**
 * One line of the voiceover set as a centred title: each word rises in on its own spoken time (a little early), in reading order.
 * `hot`: indices of words set on a colour block that wipes in from the reading start.
 */
function kinetic(c: CanvasRenderingContext2D, L: Line, t: number, cx: number, cy: number, o: Kin) {
  const fam = o.fam ?? DISP, size = o.size, gap = o.gap ?? size * 0.26;
  const ws = L.words.map((w) => w.w.replace(/[.،,]$/, ''));
  const wd = ws.map((s) => tw(c, s, size, fam));
  const padX = size * 0.2;
  const tot = wd.reduce((a, b) => a + b, 0) + gap * (ws.length - 1) + (o.hot ?? []).length * padX * 2;
  let x = AR ? cx + tot / 2 : cx - tot / 2;
  ws.forEach((s, i) => {
    const hot = (o.hot ?? []).includes(i);
    const full = wd[i]! + (hot ? padX * 2 : 0);
    const left = AR ? x - full : x;
    const t0 = L.words[i]!.start - (o.lead ?? 0.08);
    const k = prog(t, t0, t0 + (o.dur ?? 0.34));
    if (k > 0) {
      const e = SNAP(k);
      c.save();
      c.globalAlpha *= (o.alpha ?? 1) * clamp(k * 2.2);
      const yy = cy + (1 - e) * (o.rise ?? size * 0.32);
      if (hot) {
        // the block wipes in from the reading start, then the word lands on it
        const kb = SNAP(prog(t, t0 - 0.04, t0 + 0.26));
        const bw = full * kb, bh = size * 1.18;
        const bx = AR ? left + full - bw : left;
        c.fillStyle = o.hotBg ?? C.lime; rr(c, bx, yy - bh / 2 - size * 0.02, bw, bh, size * 0.22); c.fill();
        txt(c, s, left + full / 2, yy, size, fam, o.hotInk ?? C.limeInk, { alpha: clamp((kb - 0.35) / 0.4) });
      } else {
        txt(c, s, left + full / 2, yy, size, fam, o.col ?? C.ink);
      }
      c.restore();
    }
    x = AR ? x - full - gap : x + full + gap;
  });
}

// ---------------------------------------------------------------- the logo (vector, eight pieces)
type Piece = { p: Path2D; x0: number; y0: number; x1: number; y1: number; cx: number; cy: number; col: string };
type Logo = { pieces: Piece[]; x0: number; y0: number; x1: number; y1: number };
async function loadAELogo(): Promise<Logo> {
  const svg = await (await fetch('img/ae/logo.svg')).text();
  const groups = [...svg.matchAll(/<g[^>]*fill="(#[0-9A-Fa-f]{6})"[^>]*>([\s\S]*?)<\/g>/g)];
  const ns = 'http://www.w3.org/2000/svg';
  const host = document.createElementNS(ns, 'svg'); host.setAttribute('style', 'position:absolute;left:-99999px'); document.body.appendChild(host);
  const pieces: Piece[] = [];
  for (const g of groups) {
    const col = g[1]!.toUpperCase() === '#FFFFFF' ? C.white : C.brand;
    for (const m of g[2]!.matchAll(/ d="([^"]+)"/g)) {
      const d = m[1]!.replace(/\s+/g, ' ');
      const p = new Path2D(); p.addPath(new Path2D(d), new DOMMatrix([0.1, 0, 0, -0.1, 0, 2560]));
      const el = document.createElementNS(ns, 'path'); el.setAttribute('d', d); host.appendChild(el);
      const bb = el.getBBox();
      // the group's transform: X = 0.1 x, Y = 2560 − 0.1 y
      const x0 = bb.x * 0.1, x1 = (bb.x + bb.width) * 0.1, y0 = 2560 - (bb.y + bb.height) * 0.1, y1 = 2560 - bb.y * 0.1;
      pieces.push({ p, x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, col });
    }
  }
  host.remove();
  return { pieces, x0: Math.min(...pieces.map((q) => q.x0)), y0: Math.min(...pieces.map((q) => q.y0)), x1: Math.max(...pieces.map((q) => q.x1)), y1: Math.max(...pieces.map((q) => q.y1)) };
}
type PieceT = { dx: number; dy: number; rot: number; s: number; a: number; ox?: number; oy?: number };
/**
 * The logo centred on (x, y) at width w. `k(i)` gives each piece its own transform (logo units, about the piece's centre or
 * its own origin ox/oy). Pieces: 0 «a», 1 «e», 2 the e's tail, 3–7 M U S I C.
 */
function drawLogo(c: CanvasRenderingContext2D, L: Logo, x: number, y: number, w: number, k: (i: number) => PieceT, alpha = 1) {
  const s = w / (L.x1 - L.x0);
  c.save(); c.translate(x, y); c.scale(s, s); c.translate(-(L.x0 + L.x1) / 2, -(L.y0 + L.y1) / 2);
  L.pieces.forEach((pc, i) => {
    const q = k(i);
    if (q.a * alpha <= 0.001 || q.s <= 0.001) return;
    const ox = q.ox ?? pc.cx, oy = q.oy ?? pc.cy;
    c.save();
    c.globalAlpha *= q.a * alpha;
    c.translate(ox + q.dx, oy + q.dy); c.rotate(q.rot); c.scale(q.s, q.s); c.translate(-ox, -oy);
    c.fillStyle = pc.col; c.fill(pc.p);
    c.restore();
  });
  c.restore();
}
/** The splash: the pieces fly in and lock (t from the start of the assembly). */
function splash(L: Logo, t: number) {
  return (i: number): PieceT => {
    const pc = L.pieces[i]!;
    if (i === 0) { const e = ease.outExpo(prog(t, 0.0, 0.5)); return { dx: (1 - e) * -760, dy: (1 - e) * 120, rot: (1 - e) * -0.55, s: lerp(0.7, 1, e), a: clamp(t / 0.12) }; }
    if (i === 1) { const e = ease.outExpo(prog(t, 0.08, 0.56)); return { dx: (1 - e) * 820, dy: (1 - e) * -420, rot: (1 - e) * 0.6, s: lerp(0.6, 1, e), a: clamp((t - 0.08) / 0.12) }; }
    if (i === 2) {
      // the tail grows out of the joint under the e (its top-left corner)
      const e = ease.outBack(prog(t, 0.36, 0.72), 1.4);
      return { dx: 0, dy: 0, rot: (1 - e) * -0.9, s: Math.max(0, e), a: clamp((t - 0.36) / 0.08), ox: pc.x0 + 40, oy: pc.y0 + 30 };
    }
    // M U S I C pop in one by one
    const t0 = 0.42 + (i - 3) * 0.055, e = ease.outBack(prog(t, t0, t0 + 0.3), 2.2);
    return { dx: 0, dy: (1 - prog(t, t0, t0 + 0.3, ease.outCubic)) * 90, rot: 0, s: Math.max(0, lerp(0.3, 1, e)), a: clamp((t - t0) / 0.1) };
  };
}

// ---------------------------------------------------------------- the song (fake): cover art, names
const SONG = { title: 'Midnight Run', artist: 'Nova Rhea', file: 'midnight-run.wav' };
function makeCover(n = 1200): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#160E2B'; c.fillRect(0, 0, n, n);
  const blob = (x: number, y: number, r: number, col: string, a: number) => {
    const g = c.createRadialGradient(x * n, y * n, 0, x * n, y * n, r * n); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(0, 0, n, n);
  };
  blob(0.22, 0.28, 0.75, '#6A3FD6', 0.95); blob(0.85, 0.78, 0.7, '#E2569E', 0.85); blob(0.8, 0.12, 0.55, '#33C2AE', 0.75);
  blob(0.18, 0.95, 0.5, '#A8F08E', 0.45); blob(0.55, 0.55, 0.35, '#F3CD6B', 0.18);
  // the studio-light streaks of the app's art
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = `rgba(255,255,255,${0.55 - i * 0.14})`; c.lineWidth = n * (0.006 - i * 0.0012);
    c.beginPath(); c.moveTo(-0.1 * n, (0.42 + i * 0.07) * n); c.bezierCurveTo(0.35 * n, (0.3 + i * 0.05) * n, 0.65 * n, (0.36 + i * 0.06) * n, 1.1 * n, (0.2 + i * 0.08) * n); c.stroke();
  }
  c.globalCompositeOperation = 'source-over';
  // fine grain
  const id = c.getImageData(0, 0, n, n); const d = id.data;
  for (let i = 0; i < d.length; i += 4) { const g = (hash(i, 7) - 0.5) * 14; d[i]! += g; d[i + 1]! += g; d[i + 2]! += g; }
  c.putImageData(id, 0, 0);
  return cv;
}
function cover(c: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, s: number, r: number, rot = 0, alpha = 1) {
  if (alpha <= 0) return;
  c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(rot);
  rr(c, -s / 2, -s / 2, s, s, r); c.clip(); c.drawImage(img, -s / 2, -s / 2, s, s);
  c.restore();
}

// ---------------------------------------------------------------- small icons (stroke, after the app's lucide set)
function iconWave(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.save(); c.strokeStyle = col; c.lineWidth = s * 0.09; c.lineCap = 'round';
  const hs = [0.25, 0.55, 0.85, 0.45, 0.7, 0.3];
  hs.forEach((h, i) => { const xx = x + (i - 2.5) * s * 0.17; c.beginPath(); c.moveTo(xx, y - (h * s) / 2); c.lineTo(xx, y + (h * s) / 2); c.stroke(); });
  c.restore();
}
function iconImage(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.save(); c.strokeStyle = col; c.lineWidth = s * 0.08; c.lineJoin = 'round'; c.lineCap = 'round';
  rr(c, x - s / 2, y - s / 2, s, s, s * 0.18); c.stroke();
  c.beginPath(); c.arc(x - s * 0.17, y - s * 0.15, s * 0.09, 0, TAU); c.stroke();
  c.beginPath(); c.moveTo(x - s / 2 + s * 0.04, y + s * 0.3); c.lineTo(x - s * 0.08, y - s * 0.02); c.lineTo(x + s * 0.12, y + s * 0.16); c.lineTo(x + s * 0.24, y + s * 0.06); c.lineTo(x + s / 2 - s * 0.04, y + s * 0.3); c.stroke();
  c.restore();
}
function iconCheck(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, k = 1) {
  if (k <= 0) return;
  c.save(); c.strokeStyle = col; c.lineWidth = s * 0.14; c.lineCap = 'round'; c.lineJoin = 'round';
  const p = [[x - s * 0.32, y + s * 0.02], [x - s * 0.08, y + s * 0.26], [x + s * 0.34, y - s * 0.24]];
  const l1 = Math.hypot(p[1]![0] - p[0]![0], p[1]![1] - p[0]![1]), l2 = Math.hypot(p[2]![0] - p[1]![0], p[2]![1] - p[1]![1]);
  const d = k * (l1 + l2);
  c.beginPath(); c.moveTo(p[0]![0], p[0]![1]);
  if (d <= l1) c.lineTo(lerp(p[0]![0], p[1]![0], d / l1), lerp(p[0]![1], p[1]![1], d / l1));
  else { c.lineTo(p[1]![0], p[1]![1]); c.lineTo(lerp(p[1]![0], p[2]![0], (d - l1) / l2), lerp(p[1]![1], p[2]![1], (d - l1) / l2)); }
  c.stroke(); c.restore();
}
function iconX(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.save(); c.strokeStyle = col; c.lineWidth = s * 0.12; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - s / 2, y - s / 2); c.lineTo(x + s / 2, y + s / 2); c.moveTo(x + s / 2, y - s / 2); c.lineTo(x - s / 2, y + s / 2); c.stroke(); c.restore();
}
function chevron(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, dir: 1 | -1) {
  c.save(); c.strokeStyle = col; c.lineWidth = s * 0.16; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x - (dir * s) / 4, y - s / 2); c.lineTo(x + (dir * s) / 4, y); c.lineTo(x - (dir * s) / 4, y + s / 2); c.stroke(); c.restore();
}

// ---------------------------------------------------------------- the stores (the app's MAIN_STORES, api/src/lib/platforms.ts)
const STORES = ['SPOTIFY', 'APPLE MUSIC', 'ANGHAMI', 'YOUTUBE MUSIC', 'AMAZON MUSIC', 'DEEZER', 'TIDAL', 'BOOMPLAY'];
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export default class AE extends Scene {
  ui = new Layer2D();
  logo!: Logo;
  art!: HTMLCanvasElement;
  env: number[] = [];
  L: Line[] = [];

  override async init() {
    this.logo = await loadAELogo();
    this.art = makeCover();
    this.env = (await (await fetch('data/vo-env.json')).json()).env;
    this.L = this.ctx.lyrics.lines;
  }
  /** Start (or end) of word wi of line li. */
  w(li: number, wi: number) { return this.L[li]!.words[wi]!.start; }
  we(li: number, wi = -1) { const ws = this.L[li]!.words; return ws[wi < 0 ? ws.length + wi : wi]!.end; }
  voice(t: number) { const i = t * 100, a = Math.floor(i); return lerp(this.env[a] ?? 0, this.env[a + 1] ?? 0, i - a); }

  // the key times of the trial, all from the voice
  get T0() { return this.w(0, 0); }                       // «أغنيتك»
  get TUP() { return this.w(1, 0) - 0.55; }               // the upload screen comes in
  /** The music's drop (the kick comes in): the first downbeat after «واحدة…»; the lime has the screen right on it. */
  get DROP() { const e = this.we(1) + 0.3; return this.ctx.audio.downbeats.find((d) => d >= e) ?? e + 0.3; }
  get PRESS() { return this.DROP - 0.28; }                // «متابعة» pressed
  get FILL() { return this.PRESS + 0.44; }                // the morph is done
  /** The trial (12-19): ends on the downbeat before the next line, with a short fade. */
  get END() { return this.L[3] ? this.L[3].start : 1e9; }

  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t, U = this.ui; U.clear(C.bg); const c = U.ctx;
    clearRT(renderer, out, [0, 0, 0], 1);

    // a slow camera push through each screen (the morph shares the upload screen's camera: it grows out of its button)
    const cam = (k: number, cy = H * 0.45) => { c.translate(W / 2, cy); c.scale(k, k); c.translate(-W / 2, -cy); };
    c.save(); cam(1 + 0.022 * ease.inOutSine(prog(t, 0, this.FILL)));
    if (t < this.FILL + 0.05) { this.hook(c, t); this.upload(c, t); }
    this.morph(c, t);
    c.restore();
    if (t >= this.PRESS + 0.2) { c.save(); cam(1 + 0.028 * ease.outSine(prog(t, this.FILL, this.FILL + 4.5)), H * 0.4); this.stores(c, t); c.restore(); }

    comp.draw(renderer, U.upload(), out);
    return { bloom: 0, vignette: 0.18, grain: 0.014, ca: 0, fade: TRIAL ? prog(t, this.END - 0.05, this.END + 0.3) : 0 };
  }

  // ============================================================ L0: the logo, the waveform, «أغنيتك جاهزة؟»
  hook(c: CanvasRenderingContext2D, t: number) {
    const T0 = this.T0, TUP = this.TUP;
    // the logo: splash at the centre, then up to the top as the question comes
    const up = MORPH(prog(t, T0 - 0.3, T0 + 0.28));
    const gone = SNAP(prog(t, TUP - 0.05, TUP + 0.35));
    if (gone < 1) {
      const lw = lerp(660, 250, up), ly = lerp(880, 330, up) - gone * 160;
      const thump = 1 + 0.035 * Math.exp(-Math.max(0, t - 0.58) * 9) * (t > 0.58 ? 1 : 0);
      drawLogo(c, this.logo, W / 2, ly, lw * thump, splash(this.logo, t - 0.06), 1 - gone);
    }
    // the waveform breathes with the voice; it later folds into the song file
    const wIn = SNAP(prog(t, T0 - 0.3, T0 + 0.25));
    const fold = MORPH(prog(t, TUP - 0.1, TUP + 0.38));
    if (wIn > 0 && fold < 1) {
      const n = 41, span = 860 * lerp(1, 0.2, fold), cx = W / 2, cy = lerp(905, 760, fold);
      c.save(); c.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1) - 0.5, d = Math.abs(u);
        const shape = 0.25 + 0.75 * Math.pow(Math.cos(d * Math.PI * 0.95), 1.6);
        const v = this.voice(t - d * 0.18);
        const idle = 0.16 + 0.1 * (0.5 + 0.5 * noise1(t * 2.3 + i * 0.7, 3));
        const h = (idle + 0.95 * v * (0.6 + 0.4 * noise1(t * 6 + i * 1.3, 5))) * 300 * shape * wIn * (1 - fold * 0.7);
        const x = cx + u * span;
        c.strokeStyle = d < 0.16 ? C.lime : mixHex(C.lime, C.dim, clamp((d - 0.16) / 0.3));
        c.lineWidth = lerp(11, 7, fold);
        c.globalAlpha = wIn * (1 - fold);
        c.beginPath(); c.moveTo(x, cy - h / 2); c.lineTo(x, cy + h / 2); c.stroke();
      }
      c.restore();
    }
    // the question: «أغنيتك» then «جاهزة؟» on a lime block
    const qOut = SNAP(prog(t, TUP - 0.15, TUP + 0.25));
    if (qOut < 1) {
      c.save(); c.globalAlpha = 1 - qOut; c.translate(0, -qOut * 140);
      kinetic(c, this.L[0]!, t, W / 2, 1200, { size: 118, hot: [1], lead: 0.1 });
      c.restore();
    }
  }

  // ============================================================ L1: the New release screen → «متابعة»
  upload(c: CanvasRenderingContext2D, t: number) {
    const TUP = this.TUP, w1 = this.w(1, 0), w2 = this.w(1, 1), w3 = this.w(1, 2), PRESS = this.PRESS;
    if (t < TUP - 0.05) return;
    const S = (d: number) => SNAP(prog(t, TUP + d, TUP + d + 0.5));         // staggered entrances
    const X0 = 80, X1 = W - 80, CW = X1 - X0;
    const startX = AR ? X1 : X0, dirS = AR ? -1 : 1;                          // the reading start, and the way along a row

    // the caption: the voice's line, set above the screen
    kinetic(c, this.L[1]!, t, W / 2, 300, { size: 84, lead: 0.12 });

    // the header: ✕ and «إصدار جديد»
    {
      const e = S(0.0), y = 455 + (1 - e) * 40;
      c.save(); c.globalAlpha = e;
      const bx = startX + dirS * 34;
      c.fillStyle = C.card; c.beginPath(); c.arc(bx, y, 34, 0, TAU); c.fill(); iconX(c, bx, y, 22, C.ink);
      txt(c, T('إصدار جديد', 'NEW RELEASE'), startX + dirS * 96, y + (AR ? 4 : 2), AR ? 58 : 76, DISP, C.ink, { align: AR ? 'right' : 'left' });
      c.restore();
    }
    // the four steps: the first is lit; at «واحدة» the rest fill one by one
    {
      const e = S(0.06), y = 545 + (1 - e) * 40, gap = 12, sw = (CW - gap * 3) / 4;
      const names = AR ? ['الملفات', 'التفاصيل', 'الإصدار', 'الإرسال'] : ['FILES', 'DETAILS', 'RELEASE', 'SUBMIT'];
      c.save(); c.globalAlpha = e;
      for (let i = 0; i < 4; i++) {
        const x = AR ? X1 - (i + 1) * sw - i * gap : X0 + i * (sw + gap);
        const k = i === 0 ? 1 : SNAP(prog(t, w3 + (i - 1) * 0.13, w3 + (i - 1) * 0.13 + 0.22));
        c.fillStyle = C.raised; rr(c, x, y, sw, 8, 4); c.fill();
        c.fillStyle = C.lime; rr(c, AR ? x + sw * (1 - k) : x, y, sw * k, 8, 4); c.fill();
        txt(c, names[i]!, AR ? x + sw : x, y + 40, AR ? 25 : 21, LBL(500), k > 0.5 ? C.ink : C.faint, { align: AR ? 'right' : 'left', track: AR ? 0 : 2.5 });
      }
      c.restore();
    }
    // the two cards
    const card = (i: number, y0: number) => {
      const e = S(0.12 + i * 0.07), y = y0 + (1 - e) * 70;
      const done = i === 0 ? prog(t, w1 + 0.32, w1 + 0.5) : prog(t, w2 + 0.3, w2 + 0.48);
      const land = i === 0 ? SNAP(prog(t, w1 - 0.05, w1 + 0.32)) : SNAP(prog(t, w2 - 0.12, w2 + 0.3));
      c.save(); c.globalAlpha = e;
      c.fillStyle = C.card; rr(c, X0, y, CW, 300, 36); c.fill();
      // the dashed drop zone → a solid lime edge once the file is in
      c.save();
      c.strokeStyle = mixHex(C.dim, C.lime, done); c.lineWidth = lerp(2, 3, done);
      c.setLineDash(done > 0.5 ? [] : [12, 10]); c.lineDashOffset = -t * 30;
      rr(c, X0 + 22, y + 22, CW - 44, 256, 24); c.stroke();
      c.restore();
      const cy = y + 150;
      if (land < 0.98) {
        // empty: icon, title, hint
        c.save(); c.globalAlpha *= 1 - land;
        c.fillStyle = C.raised; c.beginPath(); c.arc(W / 2, cy - 52, 40, 0, TAU); c.fill();
        if (i === 0) iconWave(c, W / 2, cy - 52, 34, C.ink); else iconImage(c, W / 2, cy - 52, 32, C.ink);
        txt(c, i === 0 ? T('ارفع الأغنية', 'Upload the song') : T('أضف الغلاف', 'Add the cover'), W / 2, cy + 22, 40, TX(600), C.ink);
        txt(c, i === 0 ? T('WAV أو FLAC، النسخة النهائية', 'WAV or FLAC, the final master') : T('مربّع، 3000 × 3000 على الأقل', 'Square, at least 3000 × 3000'), W / 2, cy + 74, 29, TX(400), C.faint);
        c.restore();
      }
      if (land > 0) {
        // filled: a row — the thing (file chip / cover), its name, «فُحص» with a check
        const k = land;
        c.save(); c.globalAlpha *= k;
        const ix = startX + dirS * 130, nameX = startX + dirS * 236;
        if (i === 0) {
          c.fillStyle = C.lime; rr(c, ix - 78, cy - 58, 156, 116, 28); c.fill();
          iconWave(c, ix, cy, 58, C.limeInk);
          txt(c, SONG.file, nameX, cy - 26, 40, MONO(500), C.ink, { align: AR ? 'right' : 'left', dir: 'ltr' });
          txt(c, T('24-bit · 3:12', '24-bit · 3:12'), nameX, cy + 26, 28, MONO(400), C.faint, { align: AR ? 'right' : 'left', dir: 'ltr' });
          // the upload bar under the row
          const pb = prog(t, w1 + 0.05, w2 + 0.05, ease.inOutCubic);
          c.fillStyle = C.raised; rr(c, X0 + 60, y + 246, CW - 120, 8, 4); c.fill();
          c.fillStyle = C.lime; rr(c, AR ? X1 - 60 - (CW - 120) * pb : X0 + 60, y + 246, (CW - 120) * pb, 8, 4); c.fill();
        } else {
          txt(c, 'cover.jpg', nameX, cy - 26, 40, MONO(500), C.ink, { align: AR ? 'right' : 'left', dir: 'ltr' });
          txt(c, '3000 × 3000', nameX, cy + 26, 28, MONO(400), C.faint, { align: AR ? 'right' : 'left', dir: 'ltr' });
        }
        // «فُحص ✓» at the far end
        const ck = prog(t, (i === 0 ? w2 : w3) - 0.05, (i === 0 ? w2 : w3) + 0.3);
        const ex = AR ? X0 + 80 : X1 - 80;
        c.fillStyle = rgba(C.lime, 0.14 * ck); c.beginPath(); c.arc(ex, cy, 38, 0, TAU); c.fill();
        iconCheck(c, ex, cy, 40, C.lime, SNAP(ck));
        txt(c, T('فُحص', 'Checked'), ex + (AR ? 1 : -1) * 64, cy + 2, 28, LBL(500), C.lime, { align: AR ? 'left' : 'right', alpha: ck });
        c.restore();
      }
      c.restore();
      return { y, cy };
    };
    const c1 = card(0, 640), c2 = card(1, 980);

    // the song file flies from the waveform into card 1 (the waveform folds into it: hook())
    {
      const k = MORPH(prog(t, TUP + 0.18, w1 + 0.32));
      if (k > 0 && k < 1) {
        const ix = startX + dirS * 130;
        const x = lerp(W / 2, ix, k), y = lerp(760, c1.cy, k) - Math.sin(k * Math.PI) * 120;
        const s = lerp(1.25, 1, k);
        c.save(); c.translate(x, y); c.scale(s, s); c.rotate(Math.sin(k * Math.PI) * 0.08 * dirS);
        c.fillStyle = C.lime; rr(c, -78, -58, 156, 116, 28); c.fill(); iconWave(c, 0, 0, 58, C.limeInk);
        c.restore();
      }
    }
    // the cover drops in from above, settles with a little turn, then shrinks into card 2's row
    {
      const k = prog(t, w2 - 0.42, w2 + 0.3);
      if (k > 0) {
        const ix = startX + dirS * 130;
        const e = MORPH(k);
        const x = lerp(W / 2 + dirS * -180, ix, e), y = lerp(-260, c2.cy, e);
        const s = lerp(380, 116, e), rot = (1 - e) * -0.22 * dirS;
        cover(c, this.art, x, y, s, lerp(44, 26, e), rot);
      }
    }
    // «متابعة» — pressed after «واحدة»; the morph grows out of it (morph())
    {
      const e = S(0.3), y = 1400 + (1 - e) * 80;
      const ready = prog(t, w3 + 0.35, w3 + 0.5);
      const press = 1 - 0.045 * Math.sin(Math.PI * prog(t, PRESS - 0.1, PRESS + 0.1));
      c.save(); c.globalAlpha = e * (t < PRESS + 0.06 ? 1 : 0);
      c.translate(W / 2, y + 55); c.scale(press, press); c.translate(-W / 2, -(y + 55));
      c.fillStyle = mixHex(C.raised2, C.white, ready); rr(c, X0, y, CW, 110, 55); c.fill();
      txt(c, T('متابعة', 'Continue'), W / 2 + (AR ? 14 : -14), y + 57, 40, TX(600), mixHex(C.faint, C.bg, ready));
      chevron(c, W / 2 + (AR ? -76 : 92), y + 55, 22, mixHex(C.faint, C.bg, ready), AR ? -1 : 1);
      c.restore();
    }
  }

  // ============================================================ the app's lime morph (morph.tsx), out of «متابعة»
  morph(c: CanvasRenderingContext2D, t: number) {
    const P = this.PRESS + 0.06;
    if (t < P) return;
    const k = MORPH(prog(t, P, P + 0.38));
    // the button's rect → a rect past the screen's corners
    const bx = 80, by = 1400, bw = W - 160, bh = 110;
    const x = lerp(bx, -260, k), y = lerp(by, -320, k), w = lerp(bw, W + 520, k), h = lerp(bh, H + 640, k);
    c.save();
    c.fillStyle = mixHex(C.white, C.lime, clamp(k / 0.45));
    rr(c, x, y, w, h, lerp(55, 0, k)); c.fill();
    c.restore();
  }

  // ============================================================ L2: on lime, the split-flap board of the stores
  stores(c: CanvasRenderingContext2D, t: number) {
    const F0 = this.DROP + 0.03, w0 = this.w(2, 0);   // the board comes in on the drop
    if (t < F0 - 0.02) return;
    c.fillStyle = C.lime; c.fillRect(0, 0, W, H);
    const X0 = 80, X1 = W - 80, CW = X1 - X0;
    const startX = AR ? X1 : X0, dirS = AR ? -1 : 1;

    // the caption
    kinetic(c, this.L[2]!, t, W / 2, 300, { size: 80, col: C.limeInk, lead: 0.12 });

    // the song: cover + title, the thing that is going out
    {
      const e = SNAP(prog(t, F0 - 0.05, F0 + 0.4)), y = 452 + (1 - e) * 50;
      c.save(); c.globalAlpha = e;
      cover(c, this.art, startX + dirS * 50, y, 100, 22);
      txt(c, SONG.title, startX + dirS * 122, y - 16, 50, COND, C.limeInk, { align: AR ? 'right' : 'left', dir: 'ltr' });
      txt(c, `${SONG.artist} · Single`, startX + dirS * 122, y + 30, 25, MONO(500), rgba(C.limeInk, 0.62), { align: AR ? 'right' : 'left', dir: 'ltr', track: 1 });
      // «على المتاجر» counter at the far end
      const live = STORES.filter((_, r) => t > this.liveAt(r, w0)).length;
      txt(c, T(`${live}/${STORES.length} منشور`, `${live}/${STORES.length} LIVE`), AR ? X0 : X1, y, 26, LBL(600), C.limeInk, { align: AR ? 'left' : 'right', dir: AR ? 'rtl' : 'ltr', alpha: prog(t, w0 - 0.2, w0) });
      c.restore();
    }
    // the board
    const RH = 92, RG = 13, Y0 = 548, TWD = 46, THT = 64, TG = 5;
    STORES.forEach((name, r) => {
      const y = Y0 + r * (RH + RG);
      const e = SNAP(prog(t, F0 + 0.02 + r * 0.035, F0 + 0.4 + r * 0.035));
      if (e <= 0) return;
      c.save(); c.globalAlpha = e; c.translate(0, (1 - e) * 30);
      const fl = t > this.liveAt(r, w0) ? Math.exp(-(t - this.liveAt(r, w0)) * 5) : 0;   // the row lights up as it goes live
      c.fillStyle = rgba(C.limeInk, 0.08 + 0.1 * fl); rr(c, X0, y, CW, RH, 24); c.fill();
      // the tiles: the name, in reading-start alignment (the Latin name itself reads left → right)
      const chars = Array.from(name);
      const nameW = chars.length * TWD + (chars.length - 1) * TG;
      const nx0 = AR ? X1 - 24 - nameW : X0 + 24;
      const t0 = w0 - 0.1 + r * 0.1;
      chars.forEach((ch, j) => {
        const x = nx0 + j * (TWD + TG), ty = y + (RH - THT) / 2;
        const tj = t0 + 0.22 + j * 0.032;
        if (ch === ' ') return;
        c.fillStyle = C.limeInk; rr(c, x, ty, TWD, THT, 9); c.fill();
        let shown = '', flap = 0;
        if (t >= t0 && t < tj) { const step = Math.floor(t * 26); shown = GLYPHS[Math.floor(hash(r * 31 + j, step, 11) * GLYPHS.length)]!; flap = (t * 26) % 1; }
        else if (t >= tj) { shown = ch; flap = clamp((t - tj) / 0.07); flap = flap < 1 ? flap : 1; }
        if (shown) {
          // the top half folds down on each change: squash the glyph a little while it flaps
          const sq = t >= tj ? lerp(0.4, 1, ease.outCubic(flap)) : lerp(0.55, 1, ease.outCubic(flap));
          c.save(); c.translate(x + TWD / 2, ty + THT / 2); c.scale(1, sq);
          txt(c, shown, 0, 2, 40, MONO(600), t >= tj ? C.lime : rgba(C.lime, 0.55));
          c.restore();
        }
        c.fillStyle = rgba(C.lime, 0.1); c.fillRect(x, ty + THT / 2 - 1, TWD, 2);   // the split
      });
      // the status at the far end: «…» → «منشور ●»
      const la = this.liveAt(r, w0), lk = SNAP(prog(t, la - 0.05, la + 0.25));
      const px = AR ? X0 + 24 : X1 - 24, pw = AR ? 178 : 150, ph = 56, pyc = y + RH / 2;
      const pL = AR ? px : px - pw;
      c.fillStyle = mixHex(mixHex(C.lime, C.limeInk, 0.1), C.limeInk, lk); rr(c, pL, pyc - ph / 2, pw, ph, ph / 2); c.fill();
      if (lk < 0.5) {
        for (let d = 0; d < 3; d++) { const a = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 9 - d * 0.9)); c.fillStyle = rgba(C.limeInk, a * (1 - lk * 2)); c.beginPath(); c.arc(pL + pw / 2 + (d - 1) * 18, pyc, 5, 0, TAU); c.fill(); }
      } else {
        const a = (lk - 0.5) * 2;
        const dotX = AR ? pL + pw - 30 : pL + 26;
        c.fillStyle = rgba(C.lime, a); c.beginPath(); c.arc(dotX, pyc, 8 * (1 + 0.6 * Math.exp(-(t - la) * 6) * (t > la ? 1 : 0)), 0, TAU); c.fill();
        txt(c, T('منشور', 'LIVE'), AR ? pL + pw / 2 - 12 : pL + pw / 2 + 12, pyc + (AR ? 3 : 1), AR ? 28 : 24, AR ? TX(600) : MONO(600), C.lime, { alpha: a, track: AR ? 0 : 2 });
      }
      c.restore();
    });
  }
  /** When store row r turns live: right after its name has settled. */
  liveAt(r: number, w0: number) { return w0 - 0.1 + r * 0.1 + 0.22 + Array.from(STORES[r]!).length * 0.032 + 0.08; }
}
