// AE Music release reel (12-21, from the label's old «OUT NOW!» posts, Ali's idea): the song's own cover, blurred,
// fills the frame; a glass player in the middle holds the sharp cover, the title and the artist, sound bars that move
// with the song, the song's real position and the player's buttons; «OUT NOW» lands on the song's first hit; the
// logo sits small in the top-left corner, clear of Instagram's and TikTok's buttons. 1080x1920, 15 s, one plate.
//
// A pure function of time. The song's details come from public/reel/meta.json (in the encrypted bundle, so a song that
// is not out yet never sits in the public repo), the bars from data/bars.json (analysis/prep_reel.py).
import type * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT } from '../engine/gl';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog } from '../engine/util';

// the artist app's tokens (AE Music green is the lime; the logo's own green only in the logo)
const C = { ink: '#0B0B0B', white: '#F5F5F0', muted: '#BEBEB7', lime: '#A8F08E', limeInk: '#0F1F0B', brand: '#00ED00' };

type Meta = { title: string; artist: string; songStart: number; songLength: number; hit: number };
type Bars = { fps: number; n: number; frames: number[][] };

const isAr = (s: string) => /[؀-ۿ]/.test(s);
// 12-21 A name in both scripts (e.g. «Almas الماس», typed in one field) reads the way the stores and the app show it:
// the line runs the way its first letter reads, and each word keeps its own face (English letters in Mona, Arabic in
// Kufi / Plex). Names in one script draw exactly as before.
const dirOf = (s: string): CanvasDirection => (/^[^\p{L}]*\p{Script=Arabic}/u.test(s) ? 'rtl' : 'ltr');
const mixed = (s: string) => isAr(s) && /\p{Script=Latin}/u.test(s);
/** One face, or 'A|B': B fills in the letters A has no glyph for (Mona has no Arabic, so Arabic comes from B). */
const fontOf = (fam: string, size: number) => (fam.includes('|') ? `${size}px ${fam.split('|').map((f) => `"${f}"`).join(', ')}` : font(fam, size));
const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------- layout (logical px)
const CARD = { x: 150, y: 418, w: 780, h: 1077, r: 44 };
const COVER = { s: 620, x: (W - 620) / 2, y: CARD.y + 55 };
const Y = {
  out: 322,                          // «OUT NOW»
  title: COVER.y + COVER.s + 66,
  artist: COVER.y + COVER.s + 118,
  bars: COVER.y + COVER.s + 178,
  line: COVER.y + COVER.s + 238,
  times: COVER.y + COVER.s + 268,
  keys: COVER.y + COVER.s + 330,
};
const LOGO = { cx: 72 + 80, cy: 206, w: 160 };

// ---------------------------------------------------------------- drawing helpers
function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2)));
}
function txt(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, fam: string, col: string,
  o: { align?: CanvasTextAlign; alpha?: number; track?: number } = {}) {
  if ((o.alpha ?? 1) <= 0) return;
  c.save();
  c.globalAlpha *= o.alpha ?? 1;
  c.font = fontOf(fam, size); c.fillStyle = col;
  c.textAlign = o.align ?? 'center'; c.textBaseline = 'middle';
  c.direction = dirOf(s);
  if (o.track) c.letterSpacing = `${o.track}px`;
  c.fillText(s, x, y);
  c.restore();
}
function tw(c: CanvasRenderingContext2D, s: string, size: number, fam: string, track = 0) {
  c.save(); c.font = fontOf(fam, size); c.direction = dirOf(s); if (track) c.letterSpacing = `${track}px`;
  const w = c.measureText(s).width; c.restore(); return w;
}
/** The largest size (down to `min`) at which `s` fits in `maxW`. */
function fit(c: CanvasRenderingContext2D, s: string, size: number, fam: string, maxW: number, min = 28) {
  while (size > min && tw(c, s, size, fam) > maxW) size -= 2;
  return size;
}

// ---------------------------------------------------------------- the logo (vector, from public/img/ae/logo.svg)
type Logo = { pieces: { p: Path2D; col: string }[]; x0: number; y0: number; x1: number; y1: number };
async function loadLogo(): Promise<Logo> {
  const svg = await (await fetch('img/ae/logo.svg')).text();
  const groups = [...svg.matchAll(/<g[^>]*fill="(#[0-9A-Fa-f]{6})"[^>]*>([\s\S]*?)<\/g>/g)];
  const ns = 'http://www.w3.org/2000/svg';
  const host = document.createElementNS(ns, 'svg'); host.setAttribute('style', 'position:absolute;left:-99999px'); document.body.appendChild(host);
  const pieces: Logo['pieces'] = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const g of groups) {
    const col = g[1]!.toUpperCase() === '#FFFFFF' ? C.white : C.brand;
    for (const m of g[2]!.matchAll(/ d="([^"]+)"/g)) {
      const d = m[1]!.replace(/\s+/g, ' ');
      // the group's transform: X = 0.1 x, Y = 2560 − 0.1 y
      const p = new Path2D(); p.addPath(new Path2D(d), new DOMMatrix([0.1, 0, 0, -0.1, 0, 2560]));
      const el = document.createElementNS(ns, 'path'); el.setAttribute('d', d); host.appendChild(el);
      const bb = el.getBBox();
      x0 = Math.min(x0, bb.x * 0.1); x1 = Math.max(x1, (bb.x + bb.width) * 0.1);
      y0 = Math.min(y0, 2560 - (bb.y + bb.height) * 0.1); y1 = Math.max(y1, 2560 - bb.y * 0.1);
      pieces.push({ p, col });
    }
  }
  host.remove();
  return { pieces, x0, y0, x1, y1 };
}
function drawLogo(c: CanvasRenderingContext2D, L: Logo, cx: number, cy: number, w: number, alpha = 1) {
  if (alpha <= 0.001) return;
  const s = w / (L.x1 - L.x0);
  c.save(); c.globalAlpha *= alpha;
  c.translate(cx, cy); c.scale(s, s); c.translate(-(L.x0 + L.x1) / 2, -(L.y0 + L.y1) / 2);
  for (const pc of L.pieces) { c.fillStyle = pc.col; c.fill(pc.p); }
  c.restore();
}

// ---------------------------------------------------------------- the cover, blurred once (a blur per frame is too slow)
function blurred(img: CanvasImageSource & { width: number; height: number }, w: number, h: number, blurPx: number, extra: string) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
  c.filter = `blur(${blurPx}px) ${extra}`;
  const bleed = blurPx * 3; // drawn past the edges so the blur has no dark rim
  const s = Math.max((w + 2 * bleed) / img.width, (h + 2 * bleed) / img.height);
  c.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
  return cv;
}

export default class Reel extends Scene {
  ui = new Layer2D();
  meta!: Meta;
  bars!: Bars;
  logo!: Logo;
  cover!: ImageBitmap;
  bg!: HTMLCanvasElement;
  glass!: HTMLCanvasElement;

  override async init() {
    const [meta, bars, logo] = await Promise.all([
      fetch('reel/meta.json').then((r) => r.json() as Promise<Meta>),
      fetch('data/bars.json').then((r) => r.json() as Promise<Bars>),
      loadLogo(),
    ]);
    this.meta = meta; this.bars = bars; this.logo = logo;
    const img = new Image(); img.src = 'reel/cover.jpg'; await img.decode();
    // the sharp cover at 2x its size on screen, resampled once with the browser's best filter
    this.cover = await createImageBitmap(img, { resizeWidth: COVER.s * 2, resizeHeight: COVER.s * 2, resizeQuality: 'high' });
    // the cover's own colours, kept quiet: no orange haze behind the glass
    this.bg = blurred(img, 540, 960, 30, 'saturate(0.9) brightness(0.8)');
    this.glass = blurred(img, 540, 960, 44, 'saturate(0.8) brightness(1.05)');
  }

  /** The bars at time t (0..1 each), between the analysed frames. */
  barsAt(t: number) {
    const B = this.bars, i = clamp(t * B.fps, 0, B.frames.length - 1), a = Math.floor(i), b = Math.min(a + 1, B.frames.length - 1), k = i - a;
    return B.frames[a]!.map((v, j) => lerp(v, B.frames[b]![j]!, k));
  }

  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t, M = this.meta, HIT = M.hit, END = this.ctx.audio.duration;
    const U = this.ui; U.clear(C.ink); const c = U.ctx;
    clearRT(renderer, out, [0, 0, 0], 1);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';

    // ---- the background: the cover, blurred, pushing in slowly and drifting a little
    const z = lerp(1.06, 1.16, ease.inOutSine(clamp(t / END)));
    const dx = Math.sin(t * 0.21) * 14, dy = Math.cos(t * 0.17) * 10;
    const bgT = () => { c.translate(W / 2 + dx, H / 2 + dy); c.scale(z, z); c.translate(-W / 2, -H / 2); };
    const bgIn = ease.outCubic(prog(t, 0, 0.7));
    c.save(); c.globalAlpha = bgIn; bgT(); c.drawImage(this.bg, 0, 0, W, H); c.restore();
    // darker at the top and the bottom, where the words and the apps' buttons sit
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(0.28, 'rgba(0,0,0,0.12)');
    g.addColorStop(0.72, 'rgba(0,0,0,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0.62)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // the song's first hit lifts the light once
    const flash = t >= HIT ? 0.1 * Math.exp(-(t - HIT) / 0.28) : 0;
    if (flash > 0.002) { c.save(); c.globalAlpha = flash; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.restore(); }

    // ---- the glass player
    const ce = ease.outCubic(prog(t, 0.12, 0.95));
    const cs = lerp(0.965, 1, ce), cy0 = (1 - ce) * 70, cA = ce;
    const ccx = CARD.x + CARD.w / 2, ccy = CARD.y + CARD.h / 2;
    const k = { x: ccx + (CARD.x - ccx) * cs, y: ccy + (CARD.y - ccy) * cs + cy0, w: CARD.w * cs, h: CARD.h * cs, r: CARD.r * cs };
    if (cA > 0.002) {
      c.save(); c.globalAlpha = cA;
      // its shadow
      c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 80; c.shadowOffsetY = 30;
      rr(c, k.x, k.y, k.w, k.h, k.r); c.fillStyle = 'rgba(0,0,0,0.4)'; c.fill(); c.restore();
      // the frosted glass: the same background, blurred more and lighter, seen through the card
      c.save(); rr(c, k.x, k.y, k.w, k.h, k.r); c.clip();
      c.save(); bgT(); c.drawImage(this.glass, 0, 0, W, H); c.restore();
      c.fillStyle = 'rgba(16,16,16,0.42)'; c.fillRect(k.x, k.y, k.w, k.h);   // smoked glass, not coloured
      const hl = c.createLinearGradient(0, k.y, 0, k.y + k.h * 0.35);
      hl.addColorStop(0, 'rgba(255,255,255,0.08)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hl; c.fillRect(k.x, k.y, k.w, k.h);
      c.restore();
      rr(c, k.x + 1, k.y + 1, k.w - 2, k.h - 2, k.r); c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 2; c.stroke();

      // what the player holds moves with the card
      c.translate(ccx, ccy + cy0); c.scale(cs, cs); c.translate(-ccx, -ccy);
      this.player(c, t);
      c.restore();
    }

    // ---- «OUT NOW» lands on the hit
    const oe = ease.outExpo(prog(t, HIT - 0.04, HIT + 0.5)), oa = clamp((t - (HIT - 0.04)) / 0.12);
    if (oa > 0) {
      const fam = 'AEMonaCond-700', size = 128, track = 3;
      const w1 = tw(c, 'OUT ', size, fam, track), w2 = tw(c, 'NOW', size, fam, track);
      const x = W / 2 - (w1 + w2) / 2;
      c.save(); c.translate(W / 2, Y.out); const s = lerp(1.16, 1, oe); c.scale(s, s); c.translate(-W / 2, -Y.out);
      txt(c, 'OUT ', x, Y.out, size, fam, C.white, { align: 'left', alpha: oa, track });
      txt(c, 'NOW', x + w1, Y.out, size, fam, C.lime, { align: 'left', alpha: oa, track });
      c.restore();
    }

    // ---- the logo, small, top-left
    drawLogo(c, this.logo, LOGO.cx, LOGO.cy, LOGO.w, ease.outCubic(prog(t, 0.25, 0.85)));

    comp.draw(renderer, U.upload(), out);
    return { bloom: 0, halation: 0, ca: 0, grain: 0.012, vignette: 0.2, fade: prog(t, END - 0.5, END - 0.03) };
  }

  /** The player: cover, title, artist, bars, position, buttons (drawn in the card's own space). */
  player(c: CanvasRenderingContext2D, t: number) {
    const M = this.meta;
    // the cover
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 40; c.shadowOffsetY = 16;
    rr(c, COVER.x, COVER.y, COVER.s, COVER.s, 26); c.fillStyle = '#000'; c.fill(); c.restore();
    c.save(); rr(c, COVER.x, COVER.y, COVER.s, COVER.s, 26); c.clip();
    c.drawImage(this.cover, COVER.x, COVER.y, COVER.s, COVER.s); c.restore();
    rr(c, COVER.x + 0.5, COVER.y + 0.5, COVER.s - 1, COVER.s - 1, 26); c.strokeStyle = 'rgba(255,255,255,0.10)'; c.lineWidth = 1; c.stroke();

    // the title and the artist, as the artist wrote them (a name in both scripts: see dirOf / mixed above)
    const tf = mixed(M.title) ? 'AEMona-700|KufiAr-800' : isAr(M.title) ? 'KufiAr-800' : 'AEMona-700';
    txt(c, M.title, W / 2, Y.title, fit(c, M.title, dirOf(M.title) === 'rtl' ? 54 : 58, tf, COVER.s), tf, C.white);
    const af = mixed(M.artist) ? 'AEMona-500|PlexAr-500' : isAr(M.artist) ? 'PlexAr-500' : 'AEMona-500';
    txt(c, M.artist, W / 2, Y.artist, fit(c, M.artist, 32, af, COVER.s, 22), af, C.muted);

    // the sound bars, moving with the song: mirrored, the bass in the middle, a little taller there
    const half = this.barsAt(t), v = [...half.slice().reverse(), ...half], n = v.length;
    const bw = 9, gap = 9, x0 = W / 2 - (n * (bw + gap) - gap) / 2;
    c.fillStyle = C.lime;
    for (let i = 0; i < n; i++) {
      const hump = 0.5 + 0.5 * Math.sin((Math.PI * (i + 0.5)) / n);
      const h = 6 + v[i]! * 60 * hump;
      rr(c, x0 + i * (bw + gap), Y.bars - h / 2, bw, h, bw / 2); c.fill();
    }

    // where the song is (its real position, so the line moves and the clock counts)
    const now = M.songStart + t, p = clamp(now / M.songLength);
    const lx = COVER.x, lw = COVER.s;
    rr(c, lx, Y.line - 3, lw, 6, 3); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fill();
    rr(c, lx, Y.line - 3, lw * p, 6, 3); c.fillStyle = C.lime; c.fill();
    c.save(); c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 8;
    c.beginPath(); c.arc(lx + lw * p, Y.line, 10, 0, Math.PI * 2); c.fillStyle = C.white; c.fill(); c.restore();
    txt(c, mmss(now), lx, Y.times, 22, 'AEMono-500', 'rgba(242,242,242,0.7)', { align: 'left' });
    txt(c, `-${mmss(M.songLength - now)}`, lx + lw, Y.times, 22, 'AEMono-500', 'rgba(242,242,242,0.7)', { align: 'right' });

    // the buttons: back, pause (it is playing), next
    const cy = Y.keys;
    c.beginPath(); c.arc(W / 2, cy, 46, 0, Math.PI * 2); c.fillStyle = C.lime; c.fill();
    c.fillStyle = C.limeInk; rr(c, W / 2 - 16, cy - 18, 11, 36, 4); c.fill(); rr(c, W / 2 + 5, cy - 18, 11, 36, 4); c.fill();
    const skip = (x: number, dir: 1 | -1) => {
      c.save(); c.translate(x, cy); c.scale(dir, 1); c.fillStyle = 'rgba(245,245,240,0.92)';
      for (const ox of [-14, 6]) { c.beginPath(); c.moveTo(ox - 10, -15); c.lineTo(ox + 12, 0); c.lineTo(ox - 10, 15); c.closePath(); c.fill(); }
      rr(c, 18, -15, 5, 30, 2); c.fill();
      c.restore();
    };
    skip(W / 2 - 150, -1);
    skip(W / 2 + 150, 1);
  }
}
