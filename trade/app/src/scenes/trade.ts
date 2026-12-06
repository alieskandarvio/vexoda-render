// TRADE — «تداول.» (Ali 12-06, after a reference reel: a keyboard seen from above, the keys vanish, a word types itself, an X-ray
// flash of an eye, the eye behind the glass, then the creator with white panels orbiting him in 3D, a dim frame and the logo that
// fills with colour after a silence and a hit). For VEXODA, with real 4K Pexels footage and the real app's own screens on the cards:
//   0     – B4     hands typing on a laptop, top-down (Pexels 7744210), night grade, a whip in
//   B4    – B5     the hands vanish behind a light sweep (locked camera: the clean plate of the same shot)
//   B5    – B8     the keys lift off the deck in 3D, row by row, and fly past the lens (their tops are the plate's own pixels)
//   B7.6  – B9     the empty deck becomes one black glass slab with a lime underglow
//   B9    – B12    «تـــداول» types itself on it, key by key; a lime full stop lands on B11.5
//   B12   – B13    we dive into the full stop
//   B13   – B16    a negative (X-ray) flash, then a real eye opens (Pexels 32107165); we push into the pupil
//   B16   – B32    THE DROP: the trader (Pexels 4034063); seven real app screens burst out of his laptop and orbit him in 3D,
//                  behind him (person matte) and in front, lighting his face and the wall; the ring tilts on B24, the cards flip on B28
//   B32   – B33.5  the break: the ring spins up and tightens
//   B33.5 – B34    silence: everything stops and dims; the V appears, white
//   B34   – end    the hit: the V fills lime, slides over, VEXODA rises, vexoda.com
// Beat k = k · 0.63163 s (Mixkit 318 «Thunder», 95 BPM; analysis/bed.py). Every motion is a pure function of t.
import * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT, makeRT } from '../engine/gl';
import { clip as getClip, Shot, FootPass, type View, type Grade, type Clip } from '../engine/footage';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog, pulse, MOTION } from '../engine/util';
import { loadLogo, drawLockup, type Logo } from './_vx';

const LANG = 'ar' as 'ar' | 'en';
const AR = LANG === 'ar';
const TXT = '#F3F1EC', TXT2 = '#BDB9AF', LIME = '#92C720';
const P = 0.63163;
const B = (k: number) => k * P;
const D_END = 25.6;
const h01 = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

// ---- grades
const G_KB: Grade = { exposure: -1.7, contrast: 1.2, sat: 0.45, warm: -0.3, lift: -0.018, inkShadows: 0.8, gamma: 0.95 };
const G_EYE: Grade = { exposure: -0.75, contrast: 1.22, sat: 0.62, warm: -0.12, lift: -0.01, inkShadows: 0.6 };
const G_HERO_FG: Grade = { exposure: -0.3, contrast: 1.12, sat: 0.82, warm: -0.18, inkShadows: 0.55 };
const G_HERO_BG: Grade = { exposure: -1.55, contrast: 1.08, sat: 0.55, warm: -0.3, inkShadows: 0.85 };

// ---- the keyboard (source px of the 2160 × 4096 plate)
const KB_C: [number, number] = [0.7664, 0.4941];                 // the keyboard's centre (normalised source)
const SLAB = { x0: 1276, y0: 1046, x1: 2036, y1: 2998, r: 26 };   // the deck the keys sit in (incl. the Touch Bar)
// the eye: the pupil drifts with the head (measured on the frames), source seconds → normalised position
const PUPIL: [number, number, number][] = [[4.2, 0.565, 0.40], [4.9, 0.583, 0.391], [5.4, 0.523, 0.406], [5.7, 0.458, 0.414], [5.8, 0.455, 0.42], [5.933, 0.471, 0.42], [6.067, 0.472, 0.413], [6.2, 0.476, 0.408]];

// ---- the cards
const CARD_IDS = [0, 1, 2, 3, 5, 6, 7];                       // chart · futures · markets · performance · wallet · news · P&L
const CARD_H = 600, CARD_W = Math.round(CARD_H * 1170 / 2391), CARD_R = 30, CARD_T = 9;
const FOV = 38, DCAM = (H / 2) / Math.tan((FOV / 2) * Math.PI / 180);

const KEY_V = /* glsl */ `
varying vec2 vUv; varying vec3 vN;
void main() { vUv = uv; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** The key caps: the plate's own pixels on top (graded exactly like the footage pass), dark plastic on the sides. */
const KEY_F = /* glsl */ `
uniform sampler2D map; uniform float uExp, uCon, uSat, uWarm, uTint, uLift, uGam, uInkSh, lit, opacity;
varying vec2 vUv; varying vec3 vN;
vec3 toS(vec3 x) { return pow(max(x, 0.0), vec3(1.0 / 2.2)); }
vec3 toL(vec3 x) { return pow(max(x, 0.0), vec3(2.2)); }
void main() {
  vec3 c;
  if (vN.z > 0.5) c = texture2D(map, vUv).rgb; else c = vec3(0.006, 0.006, 0.007) + vec3(0.03) * max(vN.y, 0.0);
  vec3 g = toS(c * exp2(uExp));
  g = (g - 0.5) * uCon + 0.5;
  float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
  g = mix(vec3(l), g, uSat);
  g += vec3(uWarm * 0.06, uTint * -0.04, -uWarm * 0.06);
  g = pow(max(g, 0.0), vec3(1.0 / uGam));
  g = g + uLift * (1.0 - g);
  float sh = 1.0 - smoothstep(0.0, 0.45, l);
  g = mix(g, g * vec3(0.92, 0.97, 0.93), uInkSh * sh);
  c = toL(clamp(g, 0.0, 4.0)) * lit;
  gl_FragColor = vec4(c * opacity, opacity);
}`;

const CARD_V = /* glsl */ `
varying vec3 vP; varying vec3 vN; varying vec3 vWN; varying vec3 vWP;
void main() {
  vP = position; vN = normal;
  vWN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
/** A phone-sized glass slab: the app's screen (emissive) with a lime hairline and a glass sheen; a dark back; a metal rim. */
const CARD_F = /* glsl */ `
uniform sampler2D map; uniform vec2 size; uniform float rad, gain, dim, opacity, sheen, edge, back;
uniform vec3 camPos;
varying vec3 vP; varying vec3 vN; varying vec3 vWN; varying vec3 vWP;
float sdRR(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  vec3 V = normalize(camPos - vWP);
  vec3 N = normalize(vWN);
  float ndv = abs(dot(N, V));
  float d = sdRR(vP.xy, size * 0.5, rad);                 // <= 0 inside the outline
  vec3 lime = vec3(0.287, 0.571, 0.0144);
  vec3 c;
  if (vN.z > 0.5) {
    vec2 uv = vP.xy / size + 0.5;
    c = texture2D(map, uv).rgb * gain;
    // the glass: a soft diagonal sheen that slides as the card turns, and a fresnel lift at grazing angles
    float band = (vP.x * 0.55 + vP.y) / size.y + sheen;
    float sh = exp(-pow((fract(band) - 0.5) * 7.0, 2.0)) * 0.16;
    c += vec3(sh) * (0.4 + 0.6 * (1.0 - ndv));
    c += vec3(0.05) * pow(1.0 - ndv, 3.0);
    // the hairline: lime, bright enough to bloom
    c += lime * edge * (exp(d / 2.2) * 2.0 + exp(d / 14.0) * 0.1);
  } else if (vN.z < -0.5) {
    vec2 q = vP.xy / size;
    c = vec3(0.010, 0.011, 0.010) + vec3(0.03) * (0.5 - q.y) * 0.4;
    c += lime * back * (exp(d / 2.0) * 1.0 + exp(d / 20.0) * 0.04);
    c += vec3(0.025) * pow(1.0 - ndv, 3.0);
  } else {
    c = vec3(0.12, 0.125, 0.12) * (0.25 + 0.75 * pow(1.0 - ndv, 1.5)) + lime * 0.05 * edge;
  }
  c *= dim;
  gl_FragColor = vec4(c * opacity, opacity);
}`;

type Key = { sx: number; sy: number; sw: number; sh: number; col: number; v: number; d: number; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; r: [number, number, number] };
type Card = { g: THREE.Group; mat: THREE.ShaderMaterial; i: number };

export default class Trade extends Scene {
  ui = new Layer2D();
  fp = new FootPass();
  logo!: Logo;
  C: Record<string, Clip> = {};
  S: Record<string, Shot> = {};
  // 3D
  rt3 = makeRT(W, H, { samples: 4 });
  rtF = makeRT(W, H, { samples: 4 });
  s3 = new THREE.Scene();
  cam3 = new THREE.PerspectiveCamera(FOV, W / H, 10, 20000);
  keys: Key[] = [];
  cards: Card[] = [];
  vBox = { x0: 0, x1: 0, y0: 0, y1: 0 };

  override async init() {
    this.logo = await loadLogo();
    for (const id of ['kb', 'kbplate', 'eye', 'hero']) this.C[id] = await getClip(id);
    this.S.kb = new Shot(this.C.kb!, 0, 5.6, 1);
    this.S.plate = new Shot(this.C.kbplate!, 0, 0.3, 0);
    this.S.eye = new Shot(this.C.eye!, B(13), 4.2, 1);
    this.S.hero = new Shot(this.C.hero!, B(16), 3.0, 0.95);
    this.cam3.position.set(0, 0, DCAM); this.cam3.lookAt(0, 0, 0); this.cam3.updateProjectionMatrix();
    // V bounds (lockup units)
    const vx = this.logo.vStrokes.flat();
    this.vBox = { x0: Math.min(...vx.map((p) => p.x)), x1: Math.max(...vx.map((p) => p.x)), y0: Math.min(...vx.map((p) => p.y)), y1: Math.max(...vx.map((p) => p.y)) };

    // ---------------------------------------------------------------- the keys
    const kd = await (await fetch('data/keys.json')).json() as { crop: [number, number, number, number]; keys: [number, number, number, number][] };
    const [X0, Y0, X1, Y1] = kd.crop;
    const ktex = await new THREE.TextureLoader().loadAsync('img/keys.jpg');
    ktex.colorSpace = THREE.SRGBColorSpace; ktex.generateMipmaps = false; ktex.minFilter = THREE.LinearFilter;
    const cols = [1288, 1418, 1548, 1678, 1808, 1940];
    kd.keys.forEach(([x0, y0, x1, y1], i) => {
      const g = new THREE.BoxGeometry(1, 1, 1);
      // the +z face (index 4 in BoxGeometry's order px, nx, py, ny, pz, nz) shows the plate's pixels of this key
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      const u0 = (x0 - X0) / (X1 - X0), u1 = (x1 - X0) / (X1 - X0), v0 = 1 - (y1 - Y0) / (Y1 - Y0), v1 = 1 - (y0 - Y0) / (Y1 - Y0);
      for (let k = 16; k < 20; k++) uv.setXY(k, lerp(u0, u1, uv.getX(k)), lerp(v0, v1, uv.getY(k)));
      uv.needsUpdate = true;
      const mat = new THREE.ShaderMaterial({
        vertexShader: KEY_V, fragmentShader: KEY_F, transparent: true, premultipliedAlpha: true,
        uniforms: { map: { value: ktex }, uExp: { value: G_KB.exposure }, uCon: { value: G_KB.contrast }, uSat: { value: G_KB.sat }, uWarm: { value: G_KB.warm },
          uTint: { value: 0 }, uLift: { value: G_KB.lift }, uGam: { value: G_KB.gamma }, uInkSh: { value: G_KB.inkShadows }, lit: { value: 1 }, opacity: { value: 1 } },
      });
      const mesh = new THREE.Mesh(g, mat); mesh.visible = false; this.s3.add(mesh);
      let col = 0, best = 1e9;
      cols.forEach((cx, j) => { if (Math.abs(cx - x0) < best) { best = Math.abs(cx - x0); col = j; } });
      const v = ((y0 + y1) / 2 - 1061) / (2987 - 1061);
      // row by row, from the space bar's row to the function row, each row top → bottom, a breath of randomness
      const d = col * 0.19 + v * 0.34 + h01(i * 3.7) * 0.05;
      this.keys.push({ sx: (x0 + x1) / 2, sy: (y0 + y1) / 2, sw: x1 - x0, sh: y1 - y0, col, v, d, mesh, mat, r: [h01(i * 1.3) - 0.5, h01(i * 2.9) - 0.5, h01(i * 5.1) - 0.5] });
    });

    // ---------------------------------------------------------------- the cards
    const shape = new THREE.Shape();
    const w2 = CARD_W / 2, h2 = CARD_H / 2, r = CARD_R;
    shape.moveTo(-w2 + r, -h2); shape.lineTo(w2 - r, -h2); shape.quadraticCurveTo(w2, -h2, w2, -h2 + r);
    shape.lineTo(w2, h2 - r); shape.quadraticCurveTo(w2, h2, w2 - r, h2); shape.lineTo(-w2 + r, h2);
    shape.quadraticCurveTo(-w2, h2, -w2, h2 - r); shape.lineTo(-w2, -h2 + r); shape.quadraticCurveTo(-w2, -h2, -w2 + r, -h2);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: CARD_T, bevelEnabled: false, curveSegments: 10 });
    geo.translate(0, 0, -CARD_T / 2);
    for (const [i, id] of CARD_IDS.entries()) {
      const tex = await new THREE.TextureLoader().loadAsync(`img/cards/${LANG}/${String(id).padStart(2, '0')}.jpg`);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const mat = new THREE.ShaderMaterial({
        vertexShader: CARD_V, fragmentShader: CARD_F, transparent: true, premultipliedAlpha: true,
        uniforms: { map: { value: tex }, size: { value: new THREE.Vector2(CARD_W, CARD_H) }, rad: { value: CARD_R }, gain: { value: 1.1 }, dim: { value: 1 },
          opacity: { value: 1 }, sheen: { value: 0 }, edge: { value: 1 }, back: { value: 1 }, camPos: { value: this.cam3.position.clone() } },
      });
      const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat)); g.visible = false; this.s3.add(g);
      this.cards.push({ g, mat, i });
    }
  }

  override async prepare(t0: number, t1: number) {
    const need: Promise<void>[] = [];
    if (t0 < B(13) + 0.05) need.push(this.S.plate!.need(0, 0));   // the clean plate: keyboard section only (other render ranges have no plate frames)
    if (t0 < 3.8) need.push(this.S.kb!.need(t0, Math.min(t1, 3.6)));
    if (t1 > B(13) - 0.1 && t0 < B(16) + 0.1) need.push(this.S.eye!.need(Math.max(t0, B(13)), Math.min(t1, B(16))));
    if (t1 > B(16) - 0.1) need.push(this.C.hero!.need(this.heroLt(Math.max(t0, B(16))), this.heroLt(t1)));
    await Promise.all(need);
  }

  heroLt(t: number) { return this.S.hero!.lt(Math.min(Math.max(t, B(16)), B(33.5))); }

  // ================================================================== the keyboard: the view over the plate
  kbView(t: number): View {
    const s = t < B(4) ? lerp(1.0, 1.22, ease.inOutSine(prog(t, 0, B(4))))
      : t < B(9) ? lerp(1.22, 2.18, ease.inOutCubic(prog(t, B(4), B(9))))
      : lerp(2.18, 2.32, prog(t, B(9), B(12)));
    const fx = Math.min(KB_C[0], 1 - 1 / (2 * s) - 1e-4);
    const fy = clamp(KB_C[1], 0.46875 / s, 1 - 0.46875 / s);
    // the whip in: the frame drops in from above
    const wk = ease.outCubic(prog(t, 0, 0.42));
    if (wk < 1) MOTION.fast = true;
    return { s, fx, fy, y: H / 2 - (1 - wk) * 1500 };
  }
  /** frame px of a source point (px of the 2160 × 4096 plate) under view v */
  kbMap(v: View): (sx: number, sy: number) => [number, number] {
    const sw = 2160, sh = 4096, cover = Math.max(W / sw, H / sh), s = cover * (v.s ?? 1);
    return (sx, sy) => [(v.x ?? W / 2) + (sx - (v.fx ?? 0.5) * sw) * s, (v.y ?? H / 2) + (sy - (v.fy ?? 0.5) * sh) * s];
  }

  /** Start of key k's flight (s). */
  keyT0(k: Key) { return B(5) + k.d * 1.3; }

  /** The typed word: the strings as they appear, and when. */
  typing(): [string, number][] {
    return AR
      ? [['ت', B(9)], ['تـ', B(9.25)], ['تـــ', B(9.5)], ['تـــد', B(10)], ['تـــدا', B(10.25)], ['تـــداو', B(10.75)], ['تـــداول', B(11)]]
      : [['T', B(9)], ['TR', B(9.5)], ['TRA', B(10)], ['TRAD', B(10.5)], ['TRADE', B(11)]];
  }

  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t, U = this.ui; U.clear(); const c = U.ctx;
    clearRT(renderer, out, [0.002, 0.002, 0.002], 1);
    let flash = 0, zoom = 1, zblur = 0, zc: [number, number] = [0.5, 0.5], invert = 0, fade = 0, vig = 0.42, bloom = 0.3, bth = 0.95, ca = 0.25, grain = 0.03;
    for (const m of this.keys) m.mesh.visible = false;
    for (const cd of this.cards) cd.g.visible = false;
    let draw3 = false;

    // ============================================================ 0 – B13: the keyboard
    if (t < B(13)) {
      let v = this.kbView(t);
      // the dive into the full stop (B12 → B13): scale everything about the dot
      const dot = this.dotPos(t, v);
      const dk = ease.inCubic(prog(t, B(12), B(13)));
      if (dk > 0) {
        const mp0 = this.kbMap(v); const [dx, dy] = mp0(dot.sx, dot.sy);
        v = { s: (v.s ?? 1) * (1 + 7 * dk), fx: dot.sx / 2160, fy: dot.sy / 4096, x: dx, y: dy };
        MOTION.fast = true;
        zblur = 0.85 * dk; zc = [dx / W, 1 - dy / H];
      }
      const mp = this.kbMap(v);
      const scl = (v.s ?? 1) * 0.5;                                        // frame px per source px
      // the clean plate, and the typing hands over it until the sweep passes
      const deckDim = ease.inOutCubic(prog(t, B(7.4), B(9)));                   // the room goes dark around the slab
      const gk: Grade = { ...G_KB, exposure: (G_KB.exposure ?? 0) - 2.2 * deckDim };
      this.fp.draw(renderer, out, this.S.plate!, t, { view: v, grade: gk });
      const sw = prog(t, B(4) - 0.06, B(4) + 0.5, ease.inOutSine);           // the light sweep, left → right
      const sx = lerp(-260, W + 260, sw);
      if (t < B(4) + 0.55) {
        this.fp.draw(renderer, out, this.S.kb!, Math.min(t, 3.55), { view: v, grade: G_KB, win: sw > 0 ? { x: sx, y: -400, w: W * 3, h: H + 800, r: 0, feather: 150 } : undefined });
      }
      // a pool of light on the keyboard: the room around it falls away (a desk lamp at night)
      {
        const [qx, qy] = mp(1657, 2023);
        const g = c.createRadialGradient(qx, qy, 380, qx, qy, 1300);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.78)');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
      }
      if (sw > 0 && sw < 1) {
        MOTION.fast = true;
        const g = c.createLinearGradient(sx - 240, 0, sx + 60, 0);
        g.addColorStop(0, 'rgba(146,199,32,0)'); g.addColorStop(0.7, 'rgba(190,230,120,0.22)'); g.addColorStop(0.93, 'rgba(255,255,245,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(sx - 240, 0, 300, H); c.restore();
      }
      // holes where the keys were, then the glass slab
      const slabK = ease.inOutCubic(prog(t, B(7.6), B(8.8)));
      if (t > B(5) - 0.05) {
        c.save();
        for (const k of this.keys) {
          const u = (t - this.keyT0(k)) / 0.62;
          if (u <= 0) continue;
          const [x, y] = mp(k.sx, k.sy), w = k.sw * scl, h = k.sh * scl;
          c.globalAlpha = clamp(u / 0.12) * (1 - slabK);
          c.fillStyle = '#010101'; c.beginPath(); c.roundRect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2, 5 * scl); c.fill();
          // light from under the deck, revealed where the cap was
          const rg = c.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * 0.62);
          rg.addColorStop(0, 'rgba(146,199,32,0.42)'); rg.addColorStop(0.6, 'rgba(146,199,32,0.12)'); rg.addColorStop(1, 'rgba(146,199,32,0)');
          c.fillStyle = rg; c.fill();
          // the shadow the cap leaves while it is still close
          const sh = clamp(1 - u * 3);
          if (sh > 0) { c.globalAlpha = sh * 0.45; c.fillStyle = '#000'; c.filter = `blur(${6 * scl}px)`; c.fillRect(x - w / 2, y - h / 2, w, h); c.filter = 'none'; }
        }
        c.restore();
      }
      if (slabK > 0) this.slab(c, mp, scl, slabK, t);
      // the word
      if (t > B(9) - 0.02) this.word(c, mp, scl, t, dot);
      // the 3D keys
      if (t > B(5) - 0.05 && t < B(9)) {
        this.cam3.position.set(0, 0, DCAM); this.cam3.lookAt(0, 0, 0);
        for (const k of this.keys) {
          const u = (t - this.keyT0(k)) / 0.62;
          if (u <= 0 || u >= 1) continue;
          draw3 = true; MOTION.fast = true;
          const [x, y] = mp(k.sx, k.sy);
          const z = 26 * ease.outCubic(clamp(u / 0.22)) + 1950 * ease.inCubic(u);
          const spread = 1 + 0.35 * ease.inQuad(u);
          const m = k.mesh; m.visible = true;
          m.position.set((x - W / 2) * spread, (H / 2 - y) * spread, z);
          m.scale.set(k.sw * scl, k.sh * scl, 16 * scl);
          m.rotation.set(k.r[0] * 2.4 * ease.inQuad(u), k.r[1] * 2.4 * ease.inQuad(u), k.r[2] * 1.4 * ease.inQuad(u));
          k.mat.uniforms.lit!.value = 1 + 0.6 * ease.outCubic(clamp(u / 0.3));
          k.mat.uniforms.opacity!.value = 1 - smooth(0.78, 1, u);
        }
      }
      if (draw3) {
        renderer.setRenderTarget(this.rt3); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
        renderer.render(this.s3, this.cam3); renderer.setClearColor(0x000000, 1);
      }
      vig = 0.6; bloom = 0.32; bth = 0.9;
    }

    // ============================================================ B13 – B16: the eye
    else if (t < B(16)) {
      const lt = this.S.eye!.lt(t);
      const [px, py] = this.pupil(lt);
      const push = ease.inExpo(prog(t, B(15.25), B(16)));
      const s = lerp(1.18, 1.42, ease.inOutSine(prog(t, B(13), B(15.25)))) * (1 + 13 * push);
      const fx = clamp(px, 0.5 / s, 1 - 0.5 / s), fy = clamp(py, 0.5 / s, 1 - 0.5 / s);
      const xray = t < B(13) + 0.085;
      const v: View = { s, fx, fy };
      this.fp.draw(renderer, out, this.S.eye!, t, { view: v, grade: xray ? { exposure: 0.25, contrast: 1.5, sat: 0.25, warm: 0.5 } : G_EYE });
      if (xray) { invert = 1; flash = 0.15; }
      else flash = 0.5 * pulse(t, B(13) + 0.085, 0.045);
      // a lime catch-light in the iris, soft (no hard edge to drift), brightening into the push
      const mp = (sx: number, sy: number): [number, number] => [W / 2 + (sx - fx) * 2160 * 0.5 * s, H / 2 + (sy - fy) * 3840 * 0.5 * s];
      const [qx, qy] = mp(px, py);
      const gl = (0.05 + 0.3 * push) * prog(t, B(13.4), B(14.2));
      if (gl > 0) {
        const R = 70 * s;
        const g = c.createRadialGradient(qx, qy, 0, qx, qy, R);
        g.addColorStop(0, `rgba(146,199,32,${gl})`); g.addColorStop(0.45, `rgba(146,199,32,${gl * 0.35})`); g.addColorStop(1, 'rgba(146,199,32,0)');
        c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(qx - R, qy - R, 2 * R, 2 * R); c.restore();
      }
      if (push > 0.01) { MOTION.fast = true; zblur = 0.9 * push; zc = [qx / W, 1 - qy / H]; }
      vig = 0.55; bloom = 0.3;
    }

    // ============================================================ B16 – end: the trader and the cards
    else {
      const hold = t >= B(33.5);
      const dimK = t < B(33.5) ? 1 : lerp(1, 0.17, ease.outCubic(prog(t, B(33.5), B(33.5) + 0.14)));
      const sIn = ease.outCubic(prog(t, B(16), B(16) + 0.75));
      const s = lerp(1.4, 1.045, sIn) + 0.07 * ease.inOutSine(prog(t, B(16) + 0.75, B(33.5)));
      if (sIn < 1) MOTION.fast = true;
      const v: View = { s, fx: 0.5 + 0.02 * prog(t, B(16), B(33.5)), fy: 0.46 };
      const ht = Math.min(t, B(33.5));
      const hasMatte = !!this.C.hero!.info.alpha;
      const gFG: Grade = { ...G_HERO_FG, exposure: (G_HERO_FG.exposure ?? 0) + Math.log2(dimK) };
      const gBG: Grade = { ...G_HERO_BG, exposure: (G_HERO_BG.exposure ?? 0) + Math.log2(dimK) };
      // the cards: where they are this frame
      const cs = this.cardState(t);
      // background, the cards behind him, him, the cards in front
      if (hasMatte) this.fp.draw(renderer, out, this.S.hero!, ht, { view: v, grade: gBG, matte: 'bg' });
      else this.fp.draw(renderer, out, this.S.hero!, ht, { view: v, grade: gFG });
      // the wall lights up behind the cards that pass behind him
      if (hasMatte) for (const k of cs) if (k.z < -40 && k.vis > 0.05) {
        const a = clamp((-k.z) / 400) * 0.55 * k.vis * dimK;
        this.fp.draw(renderer, out, this.S.hero!, ht, { view: v, grade: { ...gBG, exposure: (gBG.exposure ?? 0) + 1.3 }, matte: 'bg', opacity: a, win: { x: k.x - 330, y: k.y - 420, w: 660, h: 840, r: 330, feather: 300 } });
      }
      this.cards3(cs, -1, t);
      comp.draw(renderer, this.rt3.texture, out);
      if (hasMatte) {
        this.fp.draw(renderer, out, this.S.hero!, ht, { view: v, grade: gFG, matte: 'fg' });
        // the screens light his face and shirt (the nearest card in front)
        const fr = cs.filter((k) => k.z > 0 && k.vis > 0.05).sort((a, b) => b.z - a.z)[0];
        if (fr) {
          const a = clamp(fr.z / 380) * 0.5 * fr.vis * dimK;
          this.fp.draw(renderer, out, this.S.hero!, ht, { view: v, grade: { ...gFG, exposure: (gFG.exposure ?? 0) + 1.1, warm: -0.35, tint: 0.15 }, matte: 'fg', opacity: a, win: { x: fr.x - 380, y: fr.y - 460, w: 760, h: 920, r: 380, feather: 340 } });
        }
      }
      this.cards3(cs, 1, t);
      comp.draw(renderer, this.rt3.texture, out);
      flash = 0.45 * pulse(t, B(16), 0.03);   // the drop: a crisp strobe like the reference's (0.6/0.05 s left 0.4 s of grey over the card burst)
      zblur = 0.6 * (1 - sIn);
      bloom = 0.42; bth = 0.82; vig = 0.4; ca = 0.3;
      if (hold) this.endCard(c, t);
      zoom = 1 + 0.03 * pulse(t, B(34), 0.18);
      flash = Math.max(flash, 0.25 * pulse(t, B(34), 0.025));   // a punch of a few frames on the hit (0.5/0.1 s washed the logo reveal grey for half a second)
      fade = prog(t, D_END - 0.85, D_END);
    }

    comp.draw(renderer, U.upload(), out);
    if (draw3) comp.draw(renderer, this.rt3.texture, out);
    return { flat: 0, bloom, bloomThreshold: bth, halation: 0.05, ca, grain, vignette: vig, zoom, zblur, zc, flash, fade, invert, punch: 0 };
  }

  // ---------------------------------------------------------------- the slab and the word
  slab(c: CanvasRenderingContext2D, mp: (x: number, y: number) => [number, number], scl: number, k: number, t: number) {
    const [x0, y0] = mp(SLAB.x0, SLAB.y0), [x1, y1] = mp(SLAB.x1, SLAB.y1);
    c.save();
    // underglow (lime light spilling out from under the glass onto the aluminium)
    c.globalAlpha = k * 0.55;
    c.shadowColor = 'rgba(146,199,32,0.9)'; c.shadowBlur = 70 * scl;
    c.fillStyle = '#050505'; c.beginPath(); c.roundRect(x0, y0, x1 - x0, y1 - y0, SLAB.r * scl); c.fill();
    c.shadowBlur = 0; c.globalAlpha = k;
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#0b0c0b'); g.addColorStop(0.5, '#040404'); g.addColorStop(1, '#070807');
    c.fillStyle = g; c.beginPath(); c.roundRect(x0, y0, x1 - x0, y1 - y0, SLAB.r * scl); c.fill();
    // a glass reflection sliding across once
    const sk = prog(t, B(8.2), B(10.2), ease.inOutSine);
    if (sk > 0 && sk < 1) {
      c.save(); c.clip();
      const yy = lerp(y0 - 600, y1 + 600, sk);
      const rg = c.createLinearGradient(x0, yy - 260, x1, yy + 260);
      rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.07)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.restore();
    }
    // the hairline
    c.strokeStyle = `rgba(146,199,32,${0.55 * k})`; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect(x0 + 0.75, y0 + 0.75, x1 - x0 - 1.5, y1 - y0 - 1.5, SLAB.r * scl); c.stroke();
    c.restore();
  }

  /** The text layout of the full word on the slab (source px), and the dot (the full stop) position. */
  dotPos(_t: number, _v: View) {
    const size = 124, cx = (SLAB.x0 + SLAB.x1) / 2, cy = (SLAB.y0 + SLAB.y1) / 2;
    const full = this.typing().at(-1)![0];
    const c = this.ui.ctx;
    c.save(); c.font = font(AR ? 'CairoV@380' : 'Artegra-300', size); c.direction = AR ? 'rtl' : 'ltr';
    (c as any).letterSpacing = AR ? '0px' : `${size * 0.42}px`;
    const w = c.measureText(full).width; c.restore();
    (this.ui.ctx as any).letterSpacing = '0px';
    const gap = size * 0.16, r = size * 0.085;
    // the word is centred with its full stop; AR reads right → left, so the stop sits at the left end
    const tot = w + gap + 2 * r;
    const right = cx + tot / 2, left = cx - tot / 2;
    return AR ? { size, w, right, left: right - w, sx: left + r, sy: cy + size * 0.2, cy, r }
      : { size, w, right: left + w, left, sx: right - r, sy: cy + size * 0.27, cy, r };
  }

  word(c: CanvasRenderingContext2D, mp: (x: number, y: number) => [number, number], scl: number, t: number, d: ReturnType<Trade['dotPos']>) {
    const steps = this.typing();
    let cur = '', tk = -1;
    for (const [s, at] of steps) if (t >= at) { cur = s; tk = at; }
    const size = d.size * scl;
    c.save();
    c.font = font(AR ? 'CairoV@380' : 'Artegra-300', size); c.direction = AR ? 'rtl' : 'ltr'; c.textBaseline = 'middle';
    (c as any).letterSpacing = AR ? '0px' : `${size * 0.42}px`;
    const [ax, ay] = mp(AR ? d.right : d.left, d.cy);
    const last = steps.at(-1)![1];
    let curEdge = ax;
    if (cur) {
      const w = c.measureText(cur).width;
      c.textAlign = AR ? 'right' : 'left';
      c.shadowColor = 'rgba(220,240,200,0.55)'; c.shadowBlur = 18 * scl;
      // the newest key lands: a quick brighten
      const kk = pulse(t, tk, 0.06);
      c.fillStyle = TXT; c.globalAlpha = 0.92 + 0.08 * kk;
      c.fillText(cur, ax, ay);
      curEdge = AR ? ax - w : ax + w - (AR ? 0 : size * 0.42);
    }
    c.restore();
    (c as any).letterSpacing = '0px';
    // the cursor: lime, after the last letter; blinks once the word is done, gone when the stop lands
    const stop = B(11.5);
    const blink = t < last + 0.05 ? 1 : (Math.floor((t - last) / (P / 2)) % 2 === 0 ? 1 : 0);
    if (t < stop && t >= B(9) - 0.02 && blink) {
      const cx = curEdge + (AR ? -1 : 1) * size * 0.12;
      c.fillStyle = LIME; c.fillRect(cx - 2.2 * scl, ay - size * 0.42, 4.4 * scl, size * 0.84);
    }
    // the full stop
    if (t >= stop) {
      const k = ease.outBack(prog(t, stop, stop + 0.2));
      const [dx, dy] = mp(d.sx, d.sy);
      const grow = Math.exp(Math.log(3200 / (d.r * scl)) * ease.inCubic(prog(t, B(12), B(13))));
      const r = d.r * scl * k * grow;
      c.save(); c.shadowColor = 'rgba(146,199,32,0.9)'; c.shadowBlur = 26 * scl;
      c.fillStyle = LIME; c.beginPath(); c.arc(dx, dy, Math.max(0, r), 0, Math.PI * 2); c.fill(); c.restore();
    }
  }

  pupil(lt: number): [number, number] {
    const K = PUPIL;
    if (lt <= K[0]![0]) return [K[0]![1], K[0]![2]];
    for (let i = 0; i < K.length - 1; i++) {
      const a = K[i]!, b = K[i + 1]!;
      if (lt <= b[0]) { const u = ease.inOutSine((lt - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; }
    }
    const z = K.at(-1)!; return [z[1], z[2]];
  }

  // ---------------------------------------------------------------- the ring of cards
  /** Ring phase (radians): steady, then spinning up through the break, frozen in the silence. */
  phase(t: number) {
    const w0 = (Math.PI * 2) / 7.2, tt = Math.min(t, B(33.5));
    const base = w0 * (tt - B(16));
    const D = B(33.5) - B(32), u = clamp((tt - B(32)) / D);
    return base + w0 * 5 * (D / 3) * u * u * u;
  }
  cardState(t: number) {
    const N = this.cards.length;
    const tt = Math.min(t, B(33.5));
    const ph = this.phase(t);
    const brk = ease.inCubic(prog(tt, B(32), B(33.5)));
    const tilt = lerp(0.2, 0.03, ease.inOutCubic(prog(tt, B(23.6), B(24.6))));
    const roll = lerp(0.1, -0.07, ease.inOutCubic(prog(tt, B(23.6), B(24.6))));
    const R = lerp(470, 660, brk) + 40 * ease.inOutSine(prog(tt, B(27.5), B(28.5))) * (1 - prog(tt, B(30), B(31.5)));
    // orbit centre: on his chest, a little left of his head (frame px → world)
    const ocx = 620 - W / 2, ocy = H / 2 - (905 - 60 * brk);
    const lap = new THREE.Vector3(-W / 2 + 230, H / 2 - 1080, 90);           // his laptop's screen (the cards come out of it)
    const out: { i: number; x: number; y: number; z: number; vis: number; pos: THREE.Vector3; rot: THREE.Euler; sc: number; th: number }[] = [];
    const qT = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, roll));
    for (let i = 0; i < N; i++) {
      const th = ph + (i * Math.PI * 2) / N + 0.35;
      const local = new THREE.Vector3(Math.sin(th) * R, 0, Math.cos(th) * R).applyQuaternion(qT);
      const pos = local.add(new THREE.Vector3(ocx, ocy, 0));
      // facing: outward from the ring, eased toward the lens so the screens read
      const yaw = 0.95 * Math.sin(th);
      // the flip on B28 (each card turns once about its own axis, staggered)
      const fl = ease.inOutCubic(prog(tt, B(28) + i * 0.05, B(28) + i * 0.05 + 0.55)) * Math.PI * 2;
      let rot = new THREE.Euler(tilt * 0.6, yaw + fl, roll * 0.8);
      // the burst out of the laptop (B16 → ~B17.4)
      const e = ease.outCubic(prog(t, B(16) + 0.02 + i * 0.06, B(16) + 0.8 + i * 0.06));
      let sc = 1;
      if (e < 1) {
        MOTION.fast = true;
        pos.lerpVectors(lap, pos, e);
        sc = lerp(0.08, 1, ease.outCubic(e));
        rot = new THREE.Euler(lerp(0, rot.x, e), lerp(Math.PI * 0.5, rot.y, e) - (1 - e) * 2.2, lerp(0.4, rot.z, e));
      }
      const vis = prog(t, B(16) + i * 0.06, B(16) + i * 0.06 + 0.12);
      // frame px of the centre (for the light spill)
      const pz = pos.z, k = DCAM / (DCAM - pz);
      out.push({ i, x: W / 2 + pos.x * k, y: H / 2 - pos.y * k, z: pz, vis, pos, rot, sc, th });
    }
    if (t < B(33.5) - 0.02) MOTION.fast = true;
    return out;
  }
  /** Render the cards on one side of him (side -1: behind, +1: in front) into rt3. */
  cards3(cs: ReturnType<Trade['cardState']>, side: number, t: number) {
    const { renderer } = this.ctx;
    const dimK = t < B(33.5) ? 1 : lerp(1, 0.1, ease.outCubic(prog(t, B(33.5), B(33.5) + 0.14)));
    const beat = t < B(32) ? 0.08 * Math.pow(1 - ((((t - B(16)) / P) % 1) + 1) % 1, 3) : 0;
    this.cam3.position.set(0, 0, DCAM); this.cam3.lookAt(0, 0, 0);
    for (const k of cs) {
      const cd = this.cards[k.i]!;
      const on = side < 0 ? k.z < 0 : k.z >= 0;
      cd.g.visible = on && k.vis > 0;
      if (!cd.g.visible) continue;
      cd.g.position.copy(k.pos); cd.g.rotation.copy(k.rot); cd.g.scale.setScalar(k.sc);
      const u = cd.mat.uniforms;
      const depth = clamp((k.z + 470) / 940);
      u.dim!.value = lerp(0.42, 1.0, depth) * dimK;
      u.gain!.value = 1.12 * (1 + beat);
      u.opacity!.value = k.vis;
      u.sheen!.value = k.th * 0.16;
      (u.camPos!.value as THREE.Vector3).copy(this.cam3.position);
    }
    renderer.setRenderTarget(this.rt3); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
    renderer.render(this.s3, this.cam3); renderer.setClearColor(0x000000, 1);
    for (const cd of this.cards) cd.g.visible = false;
  }

  // ---------------------------------------------------------------- the end card
  endCard(c: CanvasRenderingContext2D, t: number) {
    const L = this.logo, vb = this.vBox;
    const vw = 230, s = vw / (vb.x1 - vb.x0), vh = (vb.y1 - vb.y0) * s;
    // the lockup's final place (centred) and the V alone (centred) during the silence
    const lw = 640, ls = lw / L.W, lh = L.H * ls;
    const slide = ease.inOutCubic(prog(t, B(35), B(35) + 0.55));
    const vx0 = W / 2 - vw / 2 - vb.x0 * s, vy0 = 900 - vh / 2 - vb.y0 * s;            // V-only placement (lockup origin)
    const lx0 = W / 2 - lw / 2, ly0 = 900 - lh / 2;                                       // full lockup placement
    const sc = lerp(s, ls, slide), ox = lerp(vx0, lx0, slide), oy = lerp(vy0, ly0, slide);
    const a = prog(t, B(33.5) + 0.04, B(33.5) + 0.16);
    c.save(); c.translate(ox, oy); c.scale(sc, sc);
    // the white V (an outline in the silence)
    c.globalAlpha = a * (1 - ease.outCubic(prog(t, B(34), B(34) + 0.32))); c.strokeStyle = TXT; c.lineWidth = 2.4 / sc; c.stroke(L.v);
    c.restore();
    // the hit: lime fills the V bottom → top, then the letters rise
    const fk = ease.outCubic(prog(t, B(34), B(34) + 0.32));
    if (fk > 0) {
      c.save(); c.translate(ox, oy);
      const wpx = L.W * sc;
      c.shadowColor = 'rgba(146,199,32,0.55)'; c.shadowBlur = 40 * fk;
      const lk = [0, 1, 2, 3, 4].map((i) => ease.outCubic(prog(t, B(35) + 0.25 + i * 0.06, B(35) + 0.7 + i * 0.06)));
      drawLockup(c, L, wpx, { vk: [fk, fk], lk, vCol: LIME, lCol: TXT });
      c.restore();
    }
    // vexoda.com
    const ua = ease.outCubic(prog(t, B(36.2), B(36.2) + 0.5));
    if (ua > 0) {
      c.save(); c.globalAlpha = ua; c.font = font('Artegra-400', 36); c.textAlign = 'center'; c.textBaseline = 'middle';
      (c as any).letterSpacing = '6px'; c.fillStyle = TXT2; c.fillText('vexoda.com', W / 2, 900 + lh / 2 + 92 + (1 - ua) * 14); c.restore();
      (c as any).letterSpacing = '0px';
    }
  }
}
