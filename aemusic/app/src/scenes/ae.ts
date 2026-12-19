// «AE Music» promo reel (12-19): one song, every platform. The brief: a promo that explains the app, in the app's own style
// and logo, with professional motion. The app's own look (mobile/src/theme.ts v11): #131313, bold colour blocks (lime / coral / sun /
// lav / sky), Mona Sans Condensed titles, Geist Mono labels; Arabic in Noto Kufi ExtraBold (titles) and IBM Plex Sans Arabic (text),
// the faces the app ships. The cuts are the app's own lime morph (a pressed button grows into the next screen) and the real logo
// (vector, public/img/ae/logo.svg) assembles the way the app's splash does. A fake artist (Nova Rhea), fake song, fake numbers.
//
//   L0 «أغنيتك جاهزة؟»          the logo assembles, climbs to the top; a waveform breathes with the voice; the question lands
//   L1 «ارفعها مرة واحدة…»       the New release screen: the waveform folds into the song file, the cover drops in, checks,
//                                «متابعة» is pressed → the lime morph floods the screen
//   L2 «لتصل إلى كل المنصات.»    on lime: a split-flap board of the app's eight main stores flips, row by row, to «منشور»;
//                                «الإحصائيات» is pressed → a dark morph
//   L3 «أرقامك من كل منصة… في شاشة واحدة.»   the Stats screen: streams count up on the lime block, the bars grow, «كل المنصات»
//                                draws its donut; on «شاشة واحدة» it all draws back into one framed screen; the coral morph
//                                grows out of «كل الفيديوهات والمطالبات»
//   L4 «تعرف من يستخدمها على يوتيوب… وتحمي حقك.»   on coral: a grid of videos is scanned, three light up with the song;
//                                one comes forward, «مطالبة» is pressed, the stamp lands
//   L5 «أرباحك من كل بلد… تسحبها من التطبيق.»   a sun sheet comes up: the balance gathers from every country, «سحب» →
//                                «قُبل السحب»
//   L6 «رابط واحد لكل أغنية… واحتفال بكل إنجاز.»   pushed in on lav: the song's smart link page, its address typed and
//                                copied; on the second drop the cover flies forward into the achievement card (100K → #1)
//   L7 «من أغنيتك… إلى العالم.»   the cover alone, rings go out to the world; the logo assembles again; aemusi.cc
// Every frame is a pure function of t; every event is keyed to the words of the voiceover (data/lyrics.json).
import * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT } from '../engine/gl';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog, TAU, hash, noise1 } from '../engine/util';
import type { Line } from '../engine/lyrics';

const LANG = 'ar' as 'ar' | 'en';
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
type Kin = { size: number; fam?: string; col?: string; lead?: number; dur?: number; rise?: number; alpha?: number; hot?: number[]; hotBg?: string; hotInk?: string; gap?: number; maxW?: number };
/**
 * One line of the voiceover set as a centred title: each word rises in on its own spoken time (a little early), in reading order.
 * `hot`: indices of words set on a colour block that wipes in from the reading start.
 */
function kinetic(c: CanvasRenderingContext2D, L: Line, t: number, cx: number, cy: number, o: Kin, from = 0, to = L.words.length) {
  const fam = o.fam ?? DISP;
  const idx = L.words.map((_, i) => i).slice(from, to);
  const ws = idx.map((i) => L.words[i]!.w.replace(/[.،,]$/, ''));
  const hots = idx.filter((i) => (o.hot ?? []).includes(i)).length;
  const fit = (sz: number) => {
    const wd = ws.map((s) => tw(c, s, sz, fam)), g = o.gap ?? sz * 0.26;
    return { wd, g, tot: wd.reduce((a, b) => a + b, 0) + g * (ws.length - 1) + hots * sz * 0.4 };
  };
  let size = o.size, m = fit(size);
  if (m.tot > (o.maxW ?? 940)) { size *= (o.maxW ?? 940) / m.tot; m = fit(size); }
  const { wd, g: gap, tot } = m, padX = size * 0.2;
  let x = AR ? cx + tot / 2 : cx - tot / 2;
  ws.forEach((s, n) => {
    const i = idx[n]!;
    const hot = (o.hot ?? []).includes(i);
    const full = wd[n]! + (hot ? padX * 2 : 0);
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

/** A press: the element dips 4.5 % and comes back, centred on `at`. */
const pressK = (t: number, at: number) => 1 - 0.045 * Math.sin(Math.PI * prog(t, at - 0.1, at + 0.1));
type BtnO = { alpha?: number; press?: number; icon?: 'chev' | 'play' | 'none'; font?: string; size?: number; line?: string };
/** The app's pill button: the label, then an icon toward the reading end. */
function button(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string, bg: string, fg: string, o: BtnO = {}) {
  const a = o.alpha ?? 1;
  if (a <= 0) return;
  const p = o.press ?? 1, size = o.size ?? 38, fam = o.font ?? TX(600), icon = o.icon ?? 'chev';
  c.save(); c.globalAlpha *= a;
  c.translate(x + w / 2, y + h / 2); c.scale(p, p); c.translate(-(x + w / 2), -(y + h / 2));
  c.fillStyle = bg; rr(c, x, y, w, h, h / 2); c.fill();
  if (o.line) { c.strokeStyle = o.line; c.lineWidth = 3; rr(c, x + 1.5, y + 1.5, w - 3, h - 3, h / 2); c.stroke(); }
  const lw = tw(c, label, size, fam), iw = icon === 'none' ? 0 : size * 0.7 + 16, tot = lw + iw, cx = x + w / 2;
  const lx = AR ? cx + tot / 2 - lw / 2 : cx - tot / 2 + lw / 2, ix = AR ? cx - tot / 2 + size * 0.3 : cx + tot / 2 - size * 0.3;
  txt(c, label, lx, y + h / 2 + (AR ? 3 : 1), size, fam, fg);
  if (icon === 'chev') chevron(c, ix, y + h / 2, size * 0.55, fg, AR ? -1 : 1);
  if (icon === 'play') {
    const s = size * 0.42, d = AR ? -1 : 1;
    c.fillStyle = fg; c.beginPath(); c.moveTo(ix - d * s * 0.5, y + h / 2 - s * 0.6); c.lineTo(ix + d * s * 0.6, y + h / 2); c.lineTo(ix - d * s * 0.5, y + h / 2 + s * 0.6); c.closePath(); c.fill();
  }
  c.restore();
}
/** The app's morph (ui/morph.tsx): a rect grows from an element to past the screen's corners, colour a → b. */
function growRect(c: CanvasRenderingContext2D, t: number, P: number, r: { x: number; y: number; w: number; h: number; rad: number }, a: string, b: string, dur = 0.38) {
  if (t < P) return;
  const k = MORPH(prog(t, P, P + dur));
  const x = lerp(r.x, -260, k), y = lerp(r.y, -320, k), w = lerp(r.w, W + 520, k), h = lerp(r.h, H + 640, k);
  c.save(); c.fillStyle = mixHex(a, b, clamp(k / 0.45)); rr(c, x, y, w, h, lerp(r.rad, 0, k)); c.fill(); c.restore();
}
/** The app's sparkle (four points). */
function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.save(); c.fillStyle = col; c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, r = i % 2 ? s * 0.22 : s / 2; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  c.closePath(); c.fill(); c.restore();
}
/** A burst of confetti in the app's colours from (x, y), `tau` seconds after it went off. */
function confetti(c: CanvasRenderingContext2D, x: number, y: number, tau: number, n: number, seed: number, scale = 1) {
  if (tau < 0 || tau > 1.9) return;
  const cols = [C.lime, C.coral, C.sun, C.lav, C.sky, C.white];
  const A = c.globalAlpha;
  c.save();
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (hash(i, seed, 1) - 0.5) * 2.9, v = (700 + 1100 * hash(i, seed, 2)) * scale;
    const px = x + Math.cos(a) * v * tau * (1 - 0.18 * tau), py = y + Math.sin(a) * v * tau + 0.5 * 2100 * tau * tau;
    const al = 1 - clamp((tau - 1.1) / 0.7);
    if (al <= 0) continue;
    const sz = 10 + 14 * hash(i, seed, 3), rot = (hash(i, seed, 4) - 0.5) * 14 * tau;
    c.globalAlpha = A * al; c.fillStyle = cols[i % cols.length]!;
    c.save(); c.translate(px, py); c.rotate(rot);
    if (i % 3 === 0) { c.beginPath(); c.arc(0, 0, sz * 0.45, 0, TAU); c.fill(); } else { c.fillRect(-sz / 2, -sz * 0.22, sz, sz * 0.44); }
    c.restore();
  }
  c.restore();
}
/** A fake video frame for the YouTube grid (no real channel or video). */
function thumb(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, i: number, r = 18) {
  const hues = [['#3A2E5C', '#E2569E'], ['#16314A', '#33C2AE'], ['#4A3A12', '#F3CD6B'], ['#2E4A25', '#A8F08E'], ['#4A1F2A', '#F39C84'], ['#1F3A3A', '#A6CEF5'], ['#3A1F45', '#B9A9F7'], ['#202020', '#F5F5F0'], ['#40301A', '#F39C84']][i % 9]!;
  const A = c.globalAlpha;
  c.save(); rr(c, x, y, w, h, r); c.clip();
  const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, hues[0]!); g.addColorStop(1, mixHex(hues[0]!, hues[1]!, 0.55));
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.globalAlpha = A * 0.5; c.fillStyle = hues[1]!; c.beginPath(); c.arc(x + w * (0.25 + 0.5 * hash(i, 3)), y + h * (0.35 + 0.3 * hash(i, 4)), h * (0.22 + 0.2 * hash(i, 5)), 0, TAU); c.fill();
  c.globalAlpha = A * 0.35; c.fillStyle = '#000000'; c.fillRect(x, y + h * (0.62 + 0.1 * hash(i, 6)), w, h);
  c.restore();
  // play mark
  c.save(); c.globalAlpha *= 0.9; c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(x + w / 2, y + h / 2, h * 0.17, 0, TAU); c.fill();
  const s = h * 0.09; c.fillStyle = C.white; c.beginPath(); c.moveTo(x + w / 2 - s * 0.7, y + h / 2 - s); c.lineTo(x + w / 2 + s, y + h / 2); c.lineTo(x + w / 2 - s * 0.7, y + h / 2 + s); c.closePath(); c.fill();
  c.restore();
}

/** The app's tab-bar icons (stroke). */
function tabIcon(c: CanvasRenderingContext2D, kind: string, x: number, y: number, s: number, col: string) {
  c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = s * 0.09; c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath();
  if (kind === 'home') {
    c.moveTo(x - s * 0.42, y - s * 0.02); c.lineTo(x, y - s * 0.42); c.lineTo(x + s * 0.42, y - s * 0.02);
    c.moveTo(x - s * 0.3, y - s * 0.12); c.lineTo(x - s * 0.3, y + s * 0.4); c.lineTo(x + s * 0.3, y + s * 0.4); c.lineTo(x + s * 0.3, y - s * 0.12); c.stroke();
  } else if (kind === 'stats') {
    [0.45, 0.8, 0.6].forEach((h, i) => { const xx = x + (i - 1) * s * 0.32; c.moveTo(xx, y + s * 0.4); c.lineTo(xx, y + s * 0.4 - h * s); });
    c.stroke();
  } else if (kind === 'music') {
    c.arc(x - s * 0.14, y + s * 0.26, s * 0.14, 0, TAU); c.moveTo(x, y + s * 0.26); c.lineTo(x, y - s * 0.4); c.lineTo(x + s * 0.3, y - s * 0.28); c.stroke();
  } else if (kind === 'wallet') {
    rr(c, x - s * 0.42, y - s * 0.3, s * 0.84, s * 0.62, s * 0.12); c.stroke();
    c.beginPath(); c.arc(x + s * 0.2, y + s * 0.02, s * 0.06, 0, TAU); c.fill();
  } else {
    c.arc(x, y - s * 0.16, s * 0.18, 0, TAU); c.moveTo(x + s * 0.36, y + s * 0.42); c.arc(x, y + s * 0.42, s * 0.36, 0, Math.PI, true); c.stroke();
  }
  c.restore();
}
/** A small up-triangle (the app's ▲ for a rise). */
function triUp(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.save(); c.fillStyle = col; c.beginPath(); c.moveTo(x, y - s * 0.5); c.lineTo(x + s * 0.55, y + s * 0.4); c.lineTo(x - s * 0.55, y + s * 0.4); c.closePath(); c.fill(); c.restore();
}
/** A padlock (the address bar). */
function lock(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = s * 0.12; c.lineCap = 'round';
  rr(c, x - s * 0.36, y - s * 0.05, s * 0.72, s * 0.55, s * 0.1); c.fill();
  c.beginPath(); c.arc(x, y - s * 0.08, s * 0.22, Math.PI, 0); c.stroke();
  c.restore();
}
const fmt = (v: number, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
/** A left-to-right piece (an amount, a name) kept whole inside Arabic text. */
const ltr = (s: string) => (AR ? `\u2066${s}\u2069` : s);

// ---------------------------------------------------------------- the stores (the app's MAIN_STORES, api/src/lib/platforms.ts)
const STORES = ['SPOTIFY', 'APPLE MUSIC', 'ANGHAMI', 'YOUTUBE MUSIC', 'AMAZON MUSIC', 'DEEZER', 'TIDAL', 'BOOMPLAY'];
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export default class AE extends Scene {
  ui = new Layer2D();
  logo!: Logo;
  art!: HTMLCanvasElement;
  artBlur!: HTMLCanvasElement;
  env: number[] = [];
  L: Line[] = [];

  override async init() {
    this.logo = await loadAELogo();
    this.art = makeCover();
    // the achievement card's background: the cover, blurred once here (a blur filter per frame is too slow)
    this.artBlur = document.createElement('canvas'); this.artBlur.width = this.artBlur.height = 360;
    { const b = this.artBlur.getContext('2d')!; b.filter = 'blur(26px)'; b.drawImage(this.art, -60, -60, 480, 480); }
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
  // the screens after the drop: each one starts on its line (each line starts on a downbeat)
  get T3() { return this.L[3]!.start; }
  get T4() { return this.L[4]!.start; }
  get T5() { return this.L[5]!.start; }
  get T6() { return this.L[6]!.start; }
  get T7() { return this.L[7]!.start; }
  /** The second, fuller drop: the first downbeat after «أغنية…» — the achievement lands on it. */
  get TACH() { const e = this.we(6, 3); return this.ctx.audio.downbeats.find((d) => d >= e) ?? e + 0.2; }
  /** The logo: the first downbeat after the last word. */
  get TLOGO() { const e = this.we(7) - 0.05; return this.ctx.audio.downbeats.find((d) => d >= e) ?? e + 0.1; }
  get TEND() { return this.ctx.audio.duration; }

  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t, U = this.ui; U.clear(C.bg); const c = U.ctx;
    clearRT(renderer, out, [0, 0, 0], 1);

    // a slow camera push through each screen (a morph shares its screen's camera: it grows out of a button there)
    const cam = (k: number, cy = H * 0.45) => { c.translate(W / 2, cy); c.scale(k, k); c.translate(-W / 2, -cy); };
    const { T3, T4, T5, T6, T7, TACH } = this;
    if (t < this.FILL + 0.05) {
      c.save(); cam(1 + 0.022 * ease.inOutSine(prog(t, 0, this.FILL)));
      this.hook(c, t); this.upload(c, t); this.morph(c, t);
      c.restore();
    }
    if (t >= this.PRESS + 0.2 && t < T3 + 0.12) { c.save(); cam(1 + 0.028 * ease.outSine(prog(t, this.FILL, T3)), H * 0.4); this.stores(c, t); c.restore(); }
    if (t >= T3 - 0.03 && t < T4 + 0.12) { c.save(); cam(1 + 0.02 * ease.outSine(prog(t, T3, T4))); this.stats(c, t); c.restore(); }
    if (t >= T4 - 0.03 && t < T5 + 0.05) { c.save(); cam(1 + 0.02 * ease.outSine(prog(t, T4, T5))); this.ytube(c, t); c.restore(); }
    if (t >= T5 - 0.45 && t < T6 + 0.2) this.wallet(c, t);
    if (t >= T6 - 0.32 && t < TACH + 0.05) this.link(c, t);
    if (t >= TACH - 0.42 && t < T7 + 0.25) this.ach(c, t);
    if (t >= T7 - 0.12) this.outro(c, t);

    comp.draw(renderer, U.upload(), out);
    return { bloom: 0, vignette: 0.18, grain: 0.014, ca: 0, fade: prog(t, this.TEND - 0.45, this.TEND - 0.05) };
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
    growRect(c, t, this.PRESS + 0.06, { x: 80, y: 1400, w: W - 160, h: 110, rad: 55 }, C.white, C.lime);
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
    // «الإحصائيات» — pressed; the dark Stats screen grows out of it
    const P3 = this.T3 - 0.36, BY = 1440, la = this.liveAt(7, w0);
    const be = SNAP(prog(t, la + 0.55, la + 1.05));
    if (be > 0 && t < P3 + 0.08) button(c, X0, BY + (1 - be) * 60, CW, 110, T('الإحصائيات', 'Stats'), '#141414', C.lime, { alpha: be, press: pressK(t, P3) });
    growRect(c, t, P3 + 0.06, { x: X0, y: BY, w: CW, h: 110, rad: 55 }, '#141414', C.bg);
  }
  /** When store row r turns live: right after its name has settled. */
  liveAt(r: number, w0: number) { return w0 - 0.1 + r * 0.1 + 0.22 + Array.from(STORES[r]!).length * 0.032 + 0.08; }

  /** A short pulse on every beat after the drop (0..1), for things that breathe with the music. */
  kick(t: number) {
    let b = -1;
    for (const x of this.ctx.audio.beats) { if (x > t) break; if (x >= this.DROP - 0.01) b = x; }
    return b < 0 ? 0 : Math.exp(-(t - b) * 9);
  }

  // ============================================================ L3: the Stats screen, pulled back into one phone screen
  /** The phone on the canvas: k = the pull-back (0 full screen → 1 a phone), on «في شاشة واحدة». */
  statsGeo(t: number) {
    const k = MORPH(prog(t, this.w(3, 4) - 0.1, this.w(3, 5) + 0.6));
    const s = lerp(1, 0.5, k), top = lerp(400, 600, k);
    return { k, s, top, ox: W / 2 - 540 * s };
  }
  stats(c: CanvasRenderingContext2D, t: number) {
    const T3 = this.T3, w1 = this.w(3, 1), w3 = this.w(3, 3), P4 = this.T4 - 0.36;
    const { k, s, top, ox } = this.statsGeo(t);
    const PW = 1080, PH = 2240, RAD = 120;
    c.fillStyle = mixHex(C.bg, '#090909', k); c.fillRect(0, 0, W, H);
    // the caption: «أرقامك من كل منصة…» / «في شاشة واحدة.»
    kinetic(c, this.L[3]!, t, W / 2, 250, { size: 84, lead: 0.1 }, 0, 4);
    kinetic(c, this.L[3]!, t, W / 2, 360, { size: 84, lead: 0.1, hot: [6] }, 4, 7);

    // ---- the phone (its own space: 1080 × 2240; at k = 0 it is the screen itself, under the caption)
    const X0 = 80, X1 = 1000, CW = 920, startX = AR ? X1 : X0, dirS = AR ? -1 : 1;
    const al: CanvasTextAlign = AR ? 'right' : 'left', alEnd: CanvasTextAlign = AR ? 'left' : 'right';
    const BY = 1700, BH = 110;
    c.save();
    c.translate(ox, top); c.scale(s, s);
    rr(c, 0, 0, PW, PH, RAD * k); c.clip();
    c.fillStyle = C.bg; c.fillRect(0, 0, PW, PH);
    // status bar + the island, once it is a phone
    if (k > 0.01) {
      c.save(); c.globalAlpha = k;
      txt(c, '9:41', AR ? X1 - 10 : X0 + 10, 60, 36, LAT(600), C.ink, { align: al, dir: 'ltr' });
      c.fillStyle = '#000000'; rr(c, PW / 2 - 110, 24, 220, 66, 33); c.fill();
      const bx = AR ? X0 : X1 - 60;
      c.strokeStyle = C.ink; c.lineWidth = 3; rr(c, bx, 47, 56, 26, 8); c.stroke();
      c.fillStyle = C.ink; rr(c, bx + 5, 52, 40, 16, 4); c.fill();
      c.restore();
    }
    // the header: «الإحصائيات», the artist at the far end
    {
      const e = SNAP(prog(t, T3 - 0.05, T3 + 0.4)), y = 165 + (1 - e) * 30;
      c.save(); c.globalAlpha = e;
      txt(c, T('الإحصائيات', 'STATS'), startX, y + (AR ? 4 : 2), AR ? 60 : 78, DISP, C.ink, { align: al });
      const ax = AR ? X0 + 34 : X1 - 34;
      cover(c, this.art, ax, y, 68, 34);
      txt(c, SONG.artist, ax - dirS * 54, y + 2, 30, LAT(600), C.muted, { align: alEnd, dir: 'ltr' });
      c.restore();
    }
    // the lime block: streams · 30 days — the number counts up, the bars grow
    {
      const e = SNAP(prog(t, T3, T3 + 0.5)), y = 250 + (1 - e) * 90, h = 500;
      c.save(); c.globalAlpha = e;
      c.fillStyle = C.lime; rr(c, X0, y, CW, h, 44); c.fill();
      txt(c, T('الاستماع · آخر 30 يومًا', 'STREAMS · LAST 30 DAYS'), startX + dirS * 44, y + 66, AR ? 30 : 24, LBL(500), rgba(C.limeInk, 0.72), { align: al, track: AR ? 0 : 2 });
      const chip = SNAP(prog(t, w3 - 0.1, w3 + 0.2));
      if (chip > 0) {
        const cw = 150, cx0 = AR ? X0 + 40 : X1 - 40 - cw;
        c.save(); c.globalAlpha *= chip; c.fillStyle = C.limeInk; rr(c, cx0, y + 40, cw, 52, 26); c.fill();
        triUp(c, cx0 + 38, y + 66, 18, C.lime);
        txt(c, '18%', cx0 + 92, y + 67, 27, MONO(600), C.lime, { dir: 'ltr' });
        c.restore();
      }
      const land = w3 + 0.55, cnt = ease.outCubic(prog(t, T3 + 0.1, land));
      const v = 1284560 * cnt + (t > land ? Math.floor((t - land) * 23) : 0);   // then it keeps ticking: live
      txt(c, fmt(Math.round(v)), startX + dirS * 40, y + 175, 150, COND, C.limeInk, { align: al, dir: 'ltr' });
      const n = 30, gap = 8, bw = (CW - 80 - (n - 1) * gap) / n, base = y + h - 46, maxH = 190;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const hv = (0.26 + 0.74 * Math.pow(u, 1.3)) * (0.76 + 0.24 * hash(i, 41)) * (i === n - 1 ? 1.08 : 1);
        const g = SNAP(prog(t, w1 - 0.12 + i * 0.02, w1 + 0.24 + i * 0.02));
        if (g <= 0) continue;
        const x = AR ? X1 - 40 - (i + 1) * bw - i * gap : X0 + 40 + i * (bw + gap);
        const bh = Math.max(6, Math.min(1, hv) * maxH * g);
        c.fillStyle = i === n - 1 ? C.limeInk : rgba(C.limeInk, 0.5 + 0.32 * u);
        rr(c, x, base - bh, bw, bh, Math.min(8, bw / 2)); c.fill();
      }
      c.restore();
    }
    // «كل المنصات»: the donut and its legend
    {
      const e = SNAP(prog(t, w3 - 0.3, w3 + 0.2)), y = 790 + (1 - e) * 90, h = 430;
      c.save(); c.globalAlpha = e;
      c.fillStyle = C.card; rr(c, X0, y, CW, h, 44); c.fill();
      txt(c, T('كل المنصات', 'Every platform'), startX + dirS * 44, y + 68, 40, TX(600), C.ink, { align: al });
      const PL: [string, number, string][] = [['Spotify', 41, C.lime], ['Apple Music', 22, C.lav], ['YouTube', 17, C.coral], ['Anghami', 11, C.sky], [T('أخرى', 'Other'), 9, C.sun]];
      const dcx = AR ? X0 + 215 : X1 - 215, dcy = y + 240, R = 136, th = 44;
      const sweep = ease.outCubic(prog(t, w3, w3 + 0.75)) * TAU;
      c.lineWidth = th; c.lineCap = 'butt';
      c.strokeStyle = C.raised; c.beginPath(); c.arc(dcx, dcy, R, 0, TAU); c.stroke();
      let a0 = 0;
      for (const [, p, col] of PL) {
        const span = (p / 100) * TAU, seg = Math.min(span - 0.04, sweep - a0);
        if (seg > 0) { c.strokeStyle = col; c.beginPath(); c.arc(dcx, dcy, R, a0 - Math.PI / 2, a0 - Math.PI / 2 + seg); c.stroke(); }
        a0 += span;
      }
      txt(c, '1.28M', dcx, dcy + 4, 58, COND, C.ink, { dir: 'ltr', alpha: prog(t, w3 + 0.3, w3 + 0.6) });
      PL.forEach(([name, p, col], i) => {
        const r = SNAP(prog(t, w3 + 0.05 + i * 0.08, w3 + 0.42 + i * 0.08)), ry = y + 145 + i * 58;
        if (r <= 0) return;
        c.save(); c.globalAlpha *= r; c.translate(-dirS * (1 - r) * 30, 0);
        const lx = startX + dirS * 44;
        c.fillStyle = col; c.beginPath(); c.arc(lx + dirS * 11, ry, 11, 0, TAU); c.fill();
        txt(c, name, lx + dirS * 38, ry + 2, 32, /[؀-ۿ]/.test(name) ? TX(500) : LAT(500), C.ink, { align: al });
        txt(c, `${p}%`, lx + dirS * 400, ry + 2, 30, MONO(500), C.muted, { align: alEnd, dir: 'ltr' });
        c.restore();
      });
      c.restore();
    }
    // the videos that use the songs, and «كل الفيديوهات والمطالبات»
    {
      const e = SNAP(prog(t, w3 + 0.2, w3 + 0.65)), y = 1275 + (1 - e) * 80;
      c.save(); c.globalAlpha = e;
      txt(c, T('فيديوهات تستخدم أغانيك', 'Videos using your songs'), startX, y, 40, TX(600), C.ink, { align: al });
      const vw = 293, vh = 330, vg = (CW - vw * 3) / 2, vy = y + 48;
      const bgs = [C.limeMid, '#3A2E5C', '#16314A'], names = ['Night drive', 'Gym mix', 'Dance trend'], views = ['312K', '96K', '1.2M'];
      for (let i = 0; i < 3; i++) {
        const x = AR ? X1 - (i + 1) * vw - i * vg : X0 + i * (vw + vg);
        c.fillStyle = bgs[i]!; rr(c, x, vy, vw, vh, 40); c.fill();
        thumb(c, x + 14, vy + 14, vw - 28, 188, i + 3, 28);
        txt(c, names[i]!, x + (AR ? vw - 24 : 24), vy + 246, 32, LAT(600), C.ink, { align: al, dir: 'ltr' });
        txt(c, views[i]!, x + (AR ? vw - 24 : 24), vy + 290, 26, MONO(500), C.muted, { align: al, dir: 'ltr' });
      }
      c.restore();
      const be = SNAP(prog(t, w3 + 0.35, w3 + 0.8)), hot = SNAP(prog(t, P4 - 0.5, P4 - 0.18));
      if (t < P4 + 0.08) button(c, X0, BY + (1 - be) * 60, CW, BH, T('كل الفيديوهات والمطالبات', 'All videos and claims'), mixHex(C.raised2, C.coral, hot), mixHex(C.ink, C.coralInk, hot), { alpha: be, press: pressK(t, P4) });
    }
    // the tab bar (off the screen until the pull-back)
    {
      const ty = PH - 150;
      c.fillStyle = '#171717'; c.fillRect(0, ty, PW, 150); c.fillStyle = C.line; c.fillRect(0, ty, PW, 2);
      ['home', 'stats', 'music', 'wallet', 'me'].forEach((ic, i) => {
        const x = AR ? PW - (i + 0.5) * (PW / 5) : (i + 0.5) * (PW / 5), y = ty + 62;
        if (ic === 'stats') { c.fillStyle = rgba(C.lime, 0.16); rr(c, x - 64, y - 34, 128, 68, 34); c.fill(); }
        tabIcon(c, ic, x, y, 44, ic === 'stats' ? C.lime : C.faint);
      });
      c.fillStyle = C.ink; rr(c, PW / 2 - 130, PH - 26, 260, 10, 5); c.fill();
    }
    c.restore();
    // the phone's frame
    if (k > 0.01) {
      const x = ox, y = top, w = PW * s, h = PH * s, r = RAD * k * s, b = 13 * s;
      c.save(); c.globalAlpha = k;
      c.strokeStyle = '#000000'; c.lineWidth = b * 2; rr(c, x - b, y - b, w + 2 * b, h + 2 * b, r + b); c.stroke();
      c.strokeStyle = '#3C3C3A'; c.lineWidth = 3; rr(c, x - 2 * b, y - 2 * b, w + 4 * b, h + 4 * b, r + 2 * b); c.stroke();
      c.restore();
    }
    // the coral morph out of «كل الفيديوهات والمطالبات»
    growRect(c, t, P4 + 0.06, { x: ox + X0 * s, y: top + BY * s, w: CW * s, h: BH * s, rad: 55 * s }, C.coral, C.coral);
  }

  // ============================================================ L4: on coral, the videos that use the song → «مطالبة»
  ytube(c: CanvasRenderingContext2D, t: number) {
    const T4 = this.T4, w2 = this.w(4, 2), w4 = this.w(4, 4), w5 = this.w(4, 5), w6 = this.w(4, 6);
    const L = this.L[4]!;
    const X0 = 80, X1 = W - 80, CW = X1 - X0, startX = AR ? X1 : X0;
    const al: CanvasTextAlign = AR ? 'right' : 'left';
    // the stamp shakes the screen a little
    const sh = t > w6 ? Math.exp(-(t - w6) * 13) * 9 : 0;
    c.save(); c.translate(Math.sin(t * 97) * sh, Math.cos(t * 83) * sh);
    c.fillStyle = C.coral; c.fillRect(-20, -20, W + 40, H + 40);
    // the caption: «تعرف من يستخدمها / على يوتيوب…», then it lifts away for «وتحمي حقك.»
    const swap = SNAP(prog(t, w5 - 0.32, w5 + 0.02));
    if (swap < 1) {
      c.save(); c.globalAlpha = 1 - swap; c.translate(0, -swap * 90);
      kinetic(c, L, t, W / 2, 250, { size: 84, col: C.coralInk, lead: 0.1 }, 0, 3);
      kinetic(c, L, t, W / 2, 360, { size: 84, col: C.coralInk, lead: 0.1 }, 3, 5);
      c.restore();
    }
    kinetic(c, L, t, W / 2, 305, { size: 104, col: C.coralInk, lead: 0.1, hot: [6], hotBg: C.coralInk, hotInk: C.coral }, 5, 7);

    const cols = 3, rows = 4, gg = 20, gw = (CW - 2 * gg) / cols, gh = Math.round((gw * 9) / 16), gy0 = 530;
    const MATCH = [1, 6, 10], FOCUS = 6;
    const gyEnd = gy0 + rows * (gh + gg);
    const scanA = w2 - 0.06, scanB = w4 + 0.16, sk = prog(t, scanA, scanB);
    const scanY = lerp(gy0 - 30, gyEnd + 10, ease.inOutSine(sk));
    const focus = MORPH(prog(t, w5 - 0.3, w5 + 0.18));
    // the header
    {
      const e = SNAP(prog(t, T4 - 0.02, T4 + 0.4));
      txt(c, T('فيديوهات على YouTube تستخدم أغانيك', 'Videos on YouTube using your songs'), startX, 468 + (1 - e) * 30, 34, TX(600), C.coralInk, { align: al, alpha: e * (1 - focus) });
    }
    const cell = (i: number) => {
      const r = Math.floor(i / cols), col = i % cols;
      return { x: AR ? X1 - (col + 1) * gw - col * gg : X0 + col * (gw + gg), y: gy0 + r * (gh + gg) };
    };
    for (let i = 0; i < cols * rows; i++) {
      if (i === FOCUS && focus > 0) continue;     // it is the card now
      const { x, y } = cell(i);
      const e = SNAP(prog(t, T4 + 0.02 + i * 0.03, T4 + 0.4 + i * 0.03));
      if (e <= 0) continue;
      const cy = y + gh / 2, d = clamp((scanY - cy) / 80), isM = MATCH.includes(i);
      c.save();
      c.globalAlpha = e * (1 - focus * 0.8);
      const sc = lerp(0.86, 1, e) * (isM ? 1 + 0.05 * Math.sin(Math.PI * clamp(d * 1.6)) : 1);
      c.translate(x + gw / 2, cy); c.scale(sc, sc); c.translate(-(x + gw / 2), -cy);
      thumb(c, x, y, gw, gh, i, 20);
      if (!isM && d > 0) { c.fillStyle = rgba(C.coral, 0.6 * d); rr(c, x - 1, y - 1, gw + 2, gh + 2, 20); c.fill(); }
      if (isM && d > 0) {
        const p = SNAP(d);
        c.globalAlpha *= p;
        c.strokeStyle = C.coralInk; c.lineWidth = 7; rr(c, x - 3.5, y - 3.5, gw + 7, gh + 7, 23); c.stroke();
        const chw = 198, chh = 44, chx = x + (AR ? gw - 12 - chw : 12), chy = y + 12;
        c.fillStyle = C.coralInk; rr(c, chx, chy, chw, chh, 22); c.fill();
        iconWave(c, chx + (AR ? chw - 26 : 26), chy + chh / 2, 22, C.coral);
        txt(c, SONG.title, chx + (AR ? chw - 46 : 46), chy + chh / 2 + 1, 21, LAT(600), C.coral, { align: al, dir: 'ltr' });
      }
      c.restore();
    }
    // the scan line
    if (sk > 0 && sk < 1) {
      c.save();
      const g = c.createLinearGradient(0, scanY - 80, 0, scanY);
      g.addColorStop(0, rgba(C.coralInk, 0)); g.addColorStop(1, rgba(C.coralInk, 0.2));
      c.fillStyle = g; c.fillRect(X0 - 24, scanY - 80, CW + 48, 80);
      c.fillStyle = C.coralInk; rr(c, X0 - 24, scanY - 3, CW + 48, 6, 3); c.fill();
      c.restore();
    }
    // the count, once the scan is through
    {
      const e = SNAP(prog(t, w4 - 0.05, w4 + 0.3)) * (1 - focus);
      if (e > 0) {
        const s = T('استخدامات الأغاني · 3', 'Song uses · 3'), pw = tw(c, s, 32, TX(600)) + 64, ph = 70, py = gyEnd + 34;
        c.save(); c.globalAlpha = e; c.translate(0, (1 - e) * 30);
        c.fillStyle = C.coralInk; rr(c, W / 2 - pw / 2, py, pw, ph, ph / 2); c.fill();
        txt(c, s, W / 2, py + ph / 2 + (AR ? 3 : 1), 32, TX(600), C.coral);
        c.restore();
      }
    }
    // the matched video comes forward as the app's video card: «مطالبة» → the stamp
    if (focus > 0) {
      const f0 = cell(FOCUS), cardY = 520, cardH = 930;
      const cx = lerp(f0.x, X0, focus), cyy = lerp(f0.y, cardY, focus), cw = lerp(gw, CW, focus), ch = lerp(gh, cardH, focus);
      c.save();
      c.fillStyle = C.bg; rr(c, cx, cyy, cw, ch, lerp(20, 48, focus)); c.fill();
      const pad = 40 * focus, tw_ = cw - pad * 2, th_ = Math.min(ch - pad * 2, (tw_ * 9) / 16);
      thumb(c, cx + pad, cyy + pad, tw_, th_, FOCUS, lerp(20, 30, focus));
      const a = clamp((focus - 0.55) / 0.45);
      if (a > 0) {
        c.globalAlpha = a;
        const lx = AR ? X1 - 40 : X0 + 40, ty = cardY + 40 + 472;
        txt(c, 'Night drive edit', lx, ty + 58, 44, LAT(600), C.ink, { align: al, dir: 'ltr' });
        txt(c, '@latenight.clips · 312K', lx, ty + 112, 28, MONO(500), C.faint, { align: al, dir: 'ltr' });
        iconWave(c, lx - (AR ? 18 : -18), ty + 172, 30, C.lime);
        txt(c, T('يستخدم «Midnight Run»', 'Uses “Midnight Run”'), lx - (AR ? 50 : -50), ty + 174, 32, TX(500), C.lime, { align: al });
        // the actions: «مطالبة» · «حذف» · «اتركه»
        const PC = w5 + 0.28, by = ty + 240, bh = 100;
        const off = 1 - SNAP(prog(t, w6 + 0.1, w6 + 0.4));
        if (off > 0) {
          const bws = [340, 240, 240], labels = [T('مطالبة', 'Claim'), T('حذف', 'Take down'), T('اتركه', 'Leave it')];
          let bx = AR ? X1 - 40 : X0 + 40;
          bws.forEach((bw, i) => {
            const x = AR ? bx - bw : bx;
            button(c, x, by, bw, bh, labels[i]!, i === 0 ? C.coral : C.raised2, i === 0 ? C.coralInk : C.ink, { icon: 'none', size: 34, press: i === 0 ? pressK(t, PC) : 1, alpha: off });
            bx += (AR ? -1 : 1) * (bw + 10);
          });
        }
        txt(c, T('يتولّى AE Music الأمر من هنا.', 'AE Music takes it from here.'), W / 2, by + bh / 2, 32, TX(500), C.muted, { alpha: SNAP(prog(t, w6 + 0.3, w6 + 0.6)) });
      }
      c.restore();
      // the stamp lands on «حقك»
      const sp = prog(t, w6 - 0.06, w6 + 0.16);
      if (sp > 0) {
        const e = ease.outBack(sp, 2.2), sc = lerp(2.3, 1, e), sx = W / 2, sy = cardY + 40 + 236;
        const s = T('أُرسلت المطالبة', 'CLAIM SENT'), fz = AR ? 60 : 70;
        const sw = tw(c, s, fz, DISP) + 150, shh = 128;
        c.save(); c.globalAlpha = clamp(sp * 5); c.translate(sx, sy); c.rotate(-0.12); c.scale(sc, sc);
        c.fillStyle = rgba(C.bg, 0.88); rr(c, -sw / 2, -shh / 2, sw, shh, 30); c.fill();
        c.strokeStyle = C.lime; c.lineWidth = 7; rr(c, -sw / 2 + 10, -shh / 2 + 10, sw - 20, shh - 20, 22); c.stroke();
        iconCheck(c, AR ? -sw / 2 + 62 : sw / 2 - 62, 0, 46, C.lime);
        txt(c, s, AR ? 26 : -26, AR ? 6 : 3, fz, DISP, C.lime);
        c.restore();
      }
    }
    c.restore();
  }

  // ============================================================ L5: a sun sheet: the balance gathers from every country → «سحب»
  /** The push from the wallet to the smart link (0 → 1). */
  push(t: number) { return MORPH(prog(t, this.T6 - 0.32, this.T6 + 0.02)); }
  wallet(c: CanvasRenderingContext2D, t: number) {
    const T5 = this.T5, w1 = this.w(5, 1), w4 = this.w(5, 4);
    const L = this.L[5]!;
    const up = MORPH(prog(t, T5 - 0.45, T5)), pk = this.push(t);
    const X0 = 80, X1 = W - 80, CW = X1 - X0, startX = AR ? X1 : X0, dirS = AR ? -1 : 1;
    const al: CanvasTextAlign = AR ? 'right' : 'left', alEnd: CanvasTextAlign = AR ? 'left' : 'right';
    c.save();
    c.translate((AR ? 1 : -1) * W * 0.3 * pk, (1 - up) * (H + 80));
    c.fillStyle = C.sun; rr(c, 0, 0, W, H + 200, lerp(64, 0, up)); c.fill();
    // the grab handle of the sheet, while it comes up
    c.fillStyle = rgba(C.sunInk, 0.3 * (1 - up)); rr(c, W / 2 - 60, 22, 120, 10, 5); c.fill();
    kinetic(c, L, t, W / 2, 250, { size: 84, col: C.sunInk, lead: 0.1 }, 0, 4);
    kinetic(c, L, t, W / 2, 360, { size: 84, col: C.sunInk, lead: 0.1, hot: [6], hotBg: C.sunInk, hotInk: C.sun }, 4, 7);

    const CO = AR
      ? [['الإمارات', 1640.2], ['السعودية', 1210.8], ['مصر', 702.4], ['المغرب', 498.6], ['العراق', 431.9], ['ألمانيا', 328.5]] as const
      : [['UAE', 1640.2], ['Saudi Arabia', 1210.8], ['Egypt', 702.4], ['Morocco', 498.6], ['Iraq', 431.9], ['Germany', 328.5]] as const;
    const TOTAL = 4812.4, RY0 = 900, RH = 80;
    const enter = (i: number) => w1 - 0.1 + i * 0.12, arrive = (i: number) => enter(i) + 0.5;
    const PW_ = w4 + 0.26;                                      // «سحب» pressed
    // the balance
    const back = ease.inOutCubic(prog(t, PW_ + 0.05, PW_ + 0.55));
    let bal = 0;
    CO.forEach(([, v], i) => { bal += v * SNAP(prog(t, arrive(i) - 0.04, arrive(i) + 0.22)); });
    bal *= 1 - back;
    {
      const e = SNAP(prog(t, T5 - 0.2, T5 + 0.3)), y = 455 + (1 - e) * 40;
      const bump = CO.reduce((m, _, i) => Math.max(m, t > arrive(i) ? Math.exp(-(t - arrive(i)) * 14) : 0), 0);
      c.save(); c.globalAlpha = e;
      c.fillStyle = C.bg; rr(c, X0, y, CW, 300, 44); c.fill();
      txt(c, T('رصيدك', 'YOUR BALANCE'), startX + dirS * 44, y + 66, AR ? 32 : 24, LBL(500), C.faint, { align: al, track: AR ? 0 : 2 });
      txt(c, T('المحفظة', 'WALLET'), AR ? X0 + 44 : X1 - 44, y + 66, AR ? 28 : 22, LBL(500), C.dim, { align: alEnd, track: AR ? 0 : 2 });
      c.save(); const bx = startX + dirS * 40, byy = y + 190; c.translate(bx, byy); c.scale(1 + 0.035 * bump, 1 + 0.035 * bump); c.translate(-bx, -byy);
      txt(c, `$${fmt(bal, 2)}`, bx, byy, 140, COND, C.sun, { align: al, dir: 'ltr' });
      c.restore();
      c.restore();
    }
    // «حسب البلد»: each country's row comes in, its amount flies up into the balance
    txt(c, T('حسب البلد', 'By country'), startX, RY0 - 62, 38, TX(600), C.sunInk, { align: al, alpha: SNAP(prog(t, enter(0) - 0.2, enter(0) + 0.2)) });
    CO.forEach(([name, v], i) => {
      const e = SNAP(prog(t, enter(i), enter(i) + 0.4)), y = RY0 + i * RH;
      if (e <= 0) return;
      c.save(); c.globalAlpha = e; c.translate(-dirS * (1 - e) * 40, 0);
      txt(c, name, startX, y + 4, 34, TX(600), C.sunInk, { align: al });
      const bx0 = AR ? X1 - 250 : X0 + 250, bl = 440, fill = (v / CO[0]![1]) * SNAP(prog(t, enter(i) + 0.08, enter(i) + 0.5));
      c.fillStyle = rgba(C.sunInk, 0.12); rr(c, AR ? bx0 - bl : bx0, y - 9, bl, 18, 9); c.fill();
      c.fillStyle = C.sunInk; rr(c, AR ? bx0 - bl * fill : bx0, y - 9, bl * fill, 18, 9); c.fill();
      txt(c, `$${fmt(v, 2)}`, AR ? X0 : X1, y + 2, 30, MONO(600), C.sunInk, { align: alEnd, dir: 'ltr' });
      c.restore();
      // the chip that flies up
      const fk = prog(t, enter(i) + 0.12, arrive(i));
      if (fk > 0 && fk < 1) {
        const m = MORPH(fk), fx = lerp(AR ? X0 + 90 : X1 - 90, AR ? X1 - 230 : X0 + 230, m), fy = lerp(y, 650, m) - Math.sin(m * Math.PI) * 70;
        const s = `+$${fmt(Math.round(v))}`, pw = tw(c, s, 26, MONO(600)) + 34, sc = lerp(1, 0.35, clamp((fk - 0.6) / 0.4));
        c.save(); c.globalAlpha = clamp(fk * 6) * clamp((1 - fk) / 0.35);
        c.translate(fx, fy); c.scale(sc, sc); c.translate(-fx, -fy);
        c.fillStyle = C.sunInk; rr(c, fx - pw / 2, fy - 24, pw, 48, 24); c.fill();
        txt(c, s, fx, fy + 1, 26, MONO(600), C.sun, { dir: 'ltr' });
        c.restore();
      }
    });
    // «سحب $4,812.40» → it turns into the status: «… في الطريق إليك.»
    {
      const e = SNAP(prog(t, w4 - 0.3, w4 + 0.1)), y = 1430 + (1 - e) * 60, bh = 110;
      const done = MORPH(prog(t, PW_ + 0.08, PW_ + 0.4));
      if (e > 0) {
        const bw = lerp(CW, CW, done), bx = X0;
        c.save(); c.globalAlpha = e;
        const p = pressK(t, PW_);
        c.translate(W / 2, y + bh / 2); c.scale(p, p); c.translate(-W / 2, -(y + bh / 2));
        c.fillStyle = mixHex(C.sunInk, C.bg, done); rr(c, bx, y, bw, bh, bh / 2); c.fill();
        txt(c, T(`سحب ${ltr(`$${fmt(TOTAL, 2)}`)}`, `Withdraw $${fmt(TOTAL, 2)}`), W / 2, y + bh / 2 + (AR ? 3 : 1), 40, TX(600), C.sun, { alpha: 1 - clamp(done * 2) });
        if (done > 0.4) {
          const a = clamp((done - 0.4) / 0.4);
          const s = T(`${ltr(`$${fmt(TOTAL, 2)}`)} في الطريق إليك.`, `$${fmt(TOTAL, 2)} is on its way to you.`);
          const sw = tw(c, s, 36, TX(600)), tot = sw + 64;
          iconCheck(c, AR ? W / 2 + tot / 2 - 20 : W / 2 - tot / 2 + 20, y + bh / 2, 34, C.lime, SNAP(a));
          txt(c, s, W / 2 + (AR ? -32 : 32), y + bh / 2 + (AR ? 3 : 1), 36, TX(600), C.ink, { alpha: a });
        }
        c.restore();
      }
    }
    if (pk > 0) { c.fillStyle = `rgba(0,0,0,${0.4 * pk})`; c.fillRect(-W, -200, 3 * W, H + 600); }
    c.restore();
  }

  // ============================================================ L6 (the breakdown): pushed in on lav, the song's smart link
  link(c: CanvasRenderingContext2D, t: number) {
    const w0 = this.w(6, 0), w1 = this.w(6, 1), w2 = this.w(6, 2), w3 = this.w(6, 3);
    const L = this.L[6]!, pk = this.push(t);
    const X0 = 80, X1 = W - 80, CW = X1 - X0, startX = AR ? X1 : X0, dirS = AR ? -1 : 1;
    const al: CanvasTextAlign = AR ? 'right' : 'left';
    c.save();
    c.translate((AR ? -1 : 1) * W * (1 - pk), 0);
    if (pk < 1) {
      const ex = AR ? W : 0, d = AR ? 1 : -1;
      const g = c.createLinearGradient(ex, 0, ex + d * 80, 0); g.addColorStop(0, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(Math.min(ex, ex + d * 80), 0, 80, H);
    }
    c.fillStyle = C.lav; c.fillRect(0, 0, W, H);
    kinetic(c, L, t, W / 2, 250, { size: 84, col: C.lavInk, lead: 0.1 }, 0, 4);
    // the address: typed, then copied
    {
      const url = 'aemusi.cc/midnight-run', y = 375, h = 84;
      const n = Math.floor(url.length * prog(t, w0 + 0.04, w1 + 0.24));
      const cp = SNAP(prog(t, w3 - 0.04, w3 + 0.16)), pop = 1 + 0.05 * Math.sin(Math.PI * prog(t, w3 - 0.04, w3 + 0.2));
      c.save(); c.translate(W / 2, y + h / 2); c.scale(pop, pop); c.translate(-W / 2, -(y + h / 2));
      c.fillStyle = mixHex(mixHex(C.lav, C.lavInk, 0.12), C.lavInk, cp); rr(c, X0, y, CW, h, h / 2); c.fill();
      const ink = mixHex(C.lavInk, C.lav, cp);
      lock(c, X0 + 48, y + h / 2, 30, ink);
      const shown = url.slice(0, n), uw = tw(c, url, 36, MONO(500)), ux = W / 2 - uw / 2 + 10;
      txt(c, shown, ux, y + h / 2 + 1, 36, MONO(500), ink, { align: 'left', dir: 'ltr' });
      if (cp < 0.5 && (t * 2.6) % 1 < 0.6 && t > w0 - 0.1) { const cx = ux + tw(c, shown, 36, MONO(500)) + 4; c.fillStyle = C.lavInk; c.fillRect(cx, y + 22, 4, h - 44); }
      if (cp > 0) iconCheck(c, X1 - 50, y + h / 2, 34, C.lav, cp);
      c.restore();
      const tk = SNAP(prog(t, w3, w3 + 0.25)) * (1 - SNAP(prog(t, this.TACH - 0.5, this.TACH - 0.3)));
      if (tk > 0) txt(c, T('نُسخ الرابط', 'Link copied'), W / 2, y + h + 44, 30, TX(600), C.lavInk, { alpha: tk });
    }
    // the page: the cover, the song, a button for every store
    {
      c.save();
      if (t < this.TACH - 0.42) cover(c, this.art, W / 2, 718, 360, 36);
      txt(c, SONG.title, W / 2, 945, 78, COND, C.lavInk, { dir: 'ltr' });
      txt(c, SONG.artist, W / 2, 1002, 34, LAT(500), rgba(C.lavInk, 0.68), { dir: 'ltr' });
      c.restore();
      ['Spotify', 'Apple Music', 'Anghami', 'YouTube Music', 'Deezer'].forEach((name, i) => {
        const r = SNAP(prog(t, w2 - 0.12 + i * 0.09, w2 + 0.3 + i * 0.09)), y = 1062 + i * 100;
        if (r <= 0) return;
        c.save(); c.globalAlpha = r; c.translate(0, (1 - r) * 40);
        c.fillStyle = 'rgba(255,255,255,0.4)'; rr(c, X0, y, CW, 86, 43); c.fill();
        txt(c, name, startX + dirS * 40, y + 44, 34, LAT(600), C.lavInk, { align: al, dir: 'ltr' });
        const bw = 150, bx = AR ? X0 + 14 : X1 - 14 - bw;
        c.fillStyle = C.lavInk; rr(c, bx, y + 13, bw, 60, 30); c.fill();
        txt(c, T('استمع', 'Listen'), bx + bw / 2, y + 45, 28, TX(600), C.lav);
        c.restore();
      });
    }
    c.restore();
  }

  // ============================================================ L6 (the second drop): the achievement card
  ach(c: CanvasRenderingContext2D, t: number) {
    const TACH = this.TACH, A0 = TACH - 0.42, T7 = this.T7;
    const FL = this.ctx.audio.downbeats.find((d) => d >= this.we(6) - 0.05) ?? TACH + 1.9;   // the second achievement
    const L = this.L[6]!;
    const fly = MORPH(prog(t, A0, TACH));
    const CX = 540, CY0 = 718, S0 = 360, CY1 = 790, S1 = 560;
    // the card's background grows out of the cover: the cover, blurred and dimmed
    {
      const gx = lerp(CX - S0 / 2, -260, fly), gy = lerp(CY0 - S0 / 2, -320, fly), gw = lerp(S0, W + 520, fly), gh = lerp(S0, H + 640, fly);
      c.save(); rr(c, gx, gy, gw, gh, lerp(36, 0, fly)); c.clip();
      const bs = Math.max(gw, gh) * 1.1;
      c.drawImage(this.artBlur, gx + gw / 2 - bs / 2, gy + gh / 2 - bs / 2, bs, bs);
      c.fillStyle = 'rgba(8,8,8,0.55)'; c.fillRect(gx, gy, gw, gh);
      c.globalAlpha = fly;
      const gt = c.createLinearGradient(0, 0, 0, H * 0.32); gt.addColorStop(0, 'rgba(8,8,8,0.4)'); gt.addColorStop(1, 'rgba(8,8,8,0)');
      c.fillStyle = gt; c.fillRect(0, 0, W, H * 0.32);
      const gb = c.createLinearGradient(0, H * 0.55, 0, H); gb.addColorStop(0, 'rgba(8,8,8,0)'); gb.addColorStop(1, 'rgba(8,8,8,0.5)');
      c.fillStyle = gb; c.fillRect(0, H * 0.55, W, H * 0.45);
      c.restore();
    }
    // the cover lands on the drop
    if (t < T7 - 0.12) {
      const pop = t > TACH ? 1 + 0.06 * Math.exp(-(t - TACH) * 7) : 1;
      const s = lerp(S0, S1, fly) * pop * (1 + 0.012 * this.kick(t));
      cover(c, this.art, CX, lerp(CY0, CY1, fly), s, lerp(36, 40, fly));
    }
    confetti(c, CX, CY1, t - TACH, 90, 3);
    confetti(c, CX, 1250, t - FL, 70, 9, 0.85);
    // the caption «واحتفال بكل إنجاز.»; it all lifts away before the outro's line
    const out = SNAP(prog(t, T7 - 0.5, T7 - 0.16));
    if (out >= 1) return;
    c.save(); c.globalAlpha = 1 - out; c.translate(0, -out * 70);
    kinetic(c, L, t, W / 2, 250, { size: 92, col: C.white, lead: 0.1, hot: [6] }, 4, 7);
    c.restore();
    const e = SNAP(prog(t, TACH - 0.08, TACH + 0.3)) * (1 - out);
    if (e <= 0) return;
    const flip = SNAP(prog(t, FL - 0.06, FL + 0.22));
    // the kind: «✦ إنجاز» → «✦ قائمة»
    {
      const word = flip < 0.5 ? T('إنجاز', 'MILESTONE') : T('قائمة', 'CHART');
      const fz = AR ? 30 : 24, pw = tw(c, word, fz, LBL(600), AR ? 0 : 3) + 96, ph = 58, y = 420;
      c.save(); c.globalAlpha = e; c.translate(0, (1 - e) * -30);
      c.fillStyle = 'rgba(255,255,255,0.12)'; rr(c, W / 2 - pw / 2, y - ph / 2, pw, ph, ph / 2); c.fill();
      sparkle(c, AR ? W / 2 + pw / 2 - 34 : W / 2 - pw / 2 + 34, y, 26, C.lime);
      txt(c, word, W / 2 + (AR ? -14 : 14), y + (AR ? 3 : 1), fz, LBL(600), C.white, { track: AR ? 0 : 3 });
      c.restore();
    }
    // the big number, the line, the song — then they flip to the chart
    const big = (s: string, line: string, k: number, dir: number) => {
      if (k <= 0) return;
      c.save(); c.globalAlpha = k; c.translate(0, dir * (1 - k) * 70);
      const pk = t > TACH ? 1 + 0.25 * Math.exp(-(t - TACH) * 9) * (s === '100K' ? 1 : 0) : 1;
      c.save(); c.translate(W / 2, 1210); c.scale(pk, pk); txt(c, s, 0, 0, 230, COND, C.white, { dir: 'ltr' }); c.restore();
      txt(c, line, W / 2, 1360, 40, TX(600), 'rgba(255,255,255,0.9)');
      c.restore();
    };
    big('100K', T('تشغيل على Spotify', 'plays on Spotify'), e * (1 - flip), -1);
    big('#1', T('Apple Music · أشهر الأغاني · الإمارات', 'Apple Music · Top songs · UAE'), flip * (1 - out), 1);
    txt(c, `${SONG.title} · ${SONG.artist}`, W / 2, 1428, 32, LAT(500), 'rgba(255,255,255,0.6)', { dir: 'ltr', alpha: e });
  }

  // ============================================================ L7: from the song to the world; the logo; aemusi.cc
  outro(c: CanvasRenderingContext2D, t: number) {
    const T7 = this.T7, w2 = this.w(7, 2), TL = this.TLOGO;
    const L = this.L[7]!;
    const ob = prog(t, T7 - 0.12, T7 + 0.2);
    c.save(); c.globalAlpha = ob; c.fillStyle = C.bg; c.fillRect(0, 0, W, H); c.restore();
    const CY = 900;
    // the caption «من أغنيتك… إلى العالم.» (it lifts away for the logo)
    const cOut = SNAP(prog(t, TL - 0.32, TL + 0.08));
    if (cOut < 1) {
      c.save(); c.globalAlpha = 1 - cOut; c.translate(0, -cOut * 80);
      kinetic(c, L, t, W / 2, 330, { size: 100, lead: 0.1, hot: [3] });
      c.restore();
    }
    // rings go out to the world from «إلى»
    for (let i = 0; i < 6; i++) {
      const t0 = w2 - 0.06 + i * 0.17, k = prog(t, t0, t0 + 1.5);
      if (k <= 0 || k >= 1) continue;
      const R = lerp(210, 1150, ease.outCubic(k)), a = (1 - k);
      c.save();
      c.strokeStyle = rgba(C.lime, 0.5 * a); c.lineWidth = lerp(6, 2, k); c.beginPath(); c.arc(W / 2, CY, R, 0, TAU); c.stroke();
      const cols = [C.lime, C.coral, C.sun, C.lav, C.sky];
      for (let j = 0; j < 8; j++) {
        const ang = hash(i, j, 3) * TAU + k * 0.4;
        c.fillStyle = rgba(cols[(i + j) % 5]!, a); c.beginPath(); c.arc(W / 2 + Math.cos(ang) * R, CY + Math.sin(ang) * R, lerp(10, 5, k), 0, TAU); c.fill();
      }
      c.restore();
    }
    // the cover: from the card to the middle; it spins away as the logo assembles in its place
    const SP = TL - 0.3;                                          // the splash: its big pieces land on the downbeat
    const mv = MORPH(prog(t, T7 + 0.1, T7 + 0.75)), gone = MORPH(prog(t, w2, w2 + 0.42));
    const cs = lerp(560, 400, mv) * (1 - gone) * (1 + 0.04 * this.kick(t));
    if (cs > 2) cover(c, this.art, W / 2, lerp(790, CY, mv), cs, cs * 0.075, gone * 0.9);
    if (t >= SP) {
      // a thump when the pieces lock, and a small one on each downbeat after
      const db = this.ctx.audio.downbeats.filter((d) => d > TL + 1 && d <= t).pop();
      const lt = t - SP, thump = 1 + (lt > 0.3 ? 0.035 * Math.exp(-(lt - 0.3) * 9) : 0) + (db ? 0.018 * Math.exp(-(t - db) * 8) : 0);
      drawLogo(c, this.logo, W / 2, CY, 620 * thump, splash(this.logo, lt));
      const e1 = SNAP(prog(t, TL + 0.7, TL + 1.2));
      txt(c, T('أغنية واحدة. كل المنصات.', 'One song. Every platform.'), W / 2, 1190 + (1 - e1) * 30, AR ? 54 : 64, AR ? TX(600) : COND, C.ink, { alpha: e1 });
      const e2 = SNAP(prog(t, TL + 1.0, TL + 1.5));
      if (e2 > 0) {
        const pw = 420, ph = 96;
        c.save(); c.globalAlpha = e2; c.translate(0, (1 - e2) * 30);
        c.fillStyle = C.lime; rr(c, W / 2 - pw / 2, 1290, pw, ph, ph / 2); c.fill();
        txt(c, 'aemusi.cc', W / 2, 1290 + ph / 2 + 1, 50, MONO(600), C.limeInk, { dir: 'ltr' });
        c.restore();
      }
    }
  }
}
