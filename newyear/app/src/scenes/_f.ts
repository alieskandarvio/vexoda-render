// F · beats 36–52: zero. The eclipse is the 0 of 2027: the lens flies back from it, the other digits spin out of it, the 7 slams in from the
// front; fireworks in the colours of the wishes. The greeting. Then the ring lets everything go, grows into a horizon, and the logo stands over it.
import * as THREE from 'three';
import { clearRT } from '../engine/gl';
import { clamp, ease, hash, keys, lerp, mulberry32, prog, smoothstep as ss } from '../engine/util';
import { F, font, measure } from '../engine/type';
import { C0, DIGIT, glyph, R0 } from './_a';
import { DISC, logoTex, ZERO } from './_d';
import { art, BEAT, Cam, D0, Glow, lin, Pic, Ring, Sparks, Trail, type CamState, type Spark, type V3 } from './_kit';

interface Shell { b: number; x: number; y: number; z: number; c: V3; n: number; v: number; life: number; g: number; s: number; c2?: V3 }
const GOLD = lin('#FFB52E', 1.5), RED = lin('#FF2B2B', 1.6), GREEN = lin('#1FE08C', 1.25), BLUE = lin('#3C82FF', 1.7), PINK = lin('#FF3E9A', 1.5), AMBER = lin('#FF7A14', 1.5);
export const SHELLS: Shell[] = [
  { b: 38, x: -300, y: 700, z: -700, c: GOLD, n: 340, v: 2000, life: 1.45, g: 0.34, s: 2.4, c2: AMBER },
  { b: 38.98, x: 440, y: 860, z: -900, c: RED, n: 300, v: 1800, life: 1.25, g: 0.34, s: 2.2 },
  { b: 40, x: 20, y: 900, z: -900, c: GREEN, n: 340, v: 2050, life: 1.4, g: 0.32, s: 2.3, c2: GOLD },
  { b: 39.5, x: 540, y: -960, z: -1000, c: AMBER, n: 210, v: 1300, life: 0.8, g: 0.34, s: 2.0 },
  { b: 41, x: -440, y: 820, z: -800, c: BLUE, n: 320, v: 1850, life: 1.3, g: 0.34, s: 2.3 },
  { b: 42, x: 30, y: 860, z: -700, c: GOLD, n: 640, v: 2350, life: 2.3, g: 0.5, s: 2.3, c2: GOLD },
  { b: 43, x: 500, y: 940, z: -900, c: PINK, n: 300, v: 1800, life: 1.25, g: 0.34, s: 2.2, c2: GOLD },
  { b: 44, x: -420, y: 800, z: -900, c: AMBER, n: 320, v: 1850, life: 1.35, g: 0.34, s: 2.3 },
  { b: 47, x: -330, y: 1330, z: -2400, c: GOLD, n: 240, v: 1150, life: 1.5, g: 0.34, s: 2.6 },
  { b: 48.5, x: 430, y: 1400, z: -2600, c: RED, n: 230, v: 1180, life: 1.4, g: 0.34, s: 2.6, c2: GOLD },
  { b: 50, x: -120, y: 1440, z: -2600, c: GOLD, n: 270, v: 1300, life: 1.6, g: 0.4, s: 2.6 },
];
export class Finale {
  scene = new THREE.Scene(); cam = new Cam(); ring = new Ring(2.9, 3.6); sky: Sparks; rockets: Sparks; slam: Sparks; blast: Sparks; embers: Sparks; flash = new Glow(); dawn = new Glow(); bead = new Glow(); d: { t: Trail; x: number; y: number; at: number; end: number; kind: number }[] = []; greet!: Pic; logo!: Pic; private gz = 134;
  constructor() {
    const r = mulberry32(99), L: Spark[] = [], K: Spark[] = [], M: Spark[] = [], B: Spark[] = [], E: Spark[] = []; const dir = (): V3 => { const z = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z]; };
    for (const s of SHELLS) {
      for (let i = 0; i < s.n; i++) { const d = dir(), v = s.v * (i % 5 === 0 ? 0.45 + 0.35 * r() : 0.90 + 0.14 * r()), life = s.life * (0.72 + 0.4 * r()), c = s.c2 && i % 5 === 0 ? s.c2 : s.c; for (let j = 0; j < 6; j++) L.push({ p: [s.x, s.y, s.z], v: [d[0] * v, d[1] * v + 120, d[2] * v], t0: s.b * BEAT, life: life + j * 0.034, size: s.s * (1 - 0.10 * j), drag: 2.35, g: s.g, col: c, lag: j * 0.034 }); }
      const y0 = s.y - 1500; if (s.b < 46) for (let i = 0; i < 220; i++) { const u = i / 220, e = 1 - Math.pow(1 - u, 1.7); K.push({ p: [s.x + 26 * Math.sin(u * 9), lerp(y0, s.y, e), s.z], v: [(r() - 0.5) * 90, -60 - 160 * r(), (r() - 0.5) * 90], t0: (s.b - 0.95 + 0.95 * u) * BEAT, life: 0.10 + 0.34 * r() * r(), size: 1.0 + 1.6 * r() * r(), drag: 2, g: 0.6, heat: 1.0 }); }
    }
    this.sky = new Sparks(L, { grav: 900, len: 0.036, tail: 0.35, twinkle: 0.35, gain: 0.95 }); this.rockets = new Sparks(K, { grav: 900, len: 0.024 });
    for (let i = 0; i < 1300; i++) { const a = r() * Math.PI * 2, v = 250 + 2600 * r() * r(); B.push({ p: [C0.x + R0 * Math.sin(a), C0.y + R0 * Math.cos(a), 0], v: [v * Math.sin(a), v * Math.cos(a), (r() - 0.35) * 1700], t0: ZERO * BEAT + 0.02 * r(), life: 0.4 + 1.3 * r() * r(), size: 0.9 + 2.0 * r() * r(), drag: 2.1, g: 0.55, heat: 1.1 }); }
    this.blast = new Sparks(B, { grav: 900, len: 0.032 });
    const place: [string, number, number, number, number, number][] = [['2', -C0.x, C0.y, 36.12, 37.0, -3.7], ['2', -C0.x, -C0.y, 36.24, 37.12, 3.4], ['7', C0.x, -C0.y, 37.30, 38.0, 0]];
    for (const [c, x, y, at, end, kind] of place) { this.d.push({ t: new Trail(glyph(c, DIGIT, F.art(800), 1.6, 0.85)), x, y, at, end, kind }); const n = c === '7' ? 420 : 70; for (let i = 0; i < n; i++) { const e = r() < 0.5 ? -1 : 1, pw = c === '7' ? 1.7 : 0.8; M.push({ p: [x + e * 215 * Math.sqrt(r()), y - DIGIT / 2 + (c === '7' ? DIGIT * r() * r() : 8), 0], v: [e * (120 + 900 * r() * r()) * pw, (40 + 620 * r() * r()) * pw, (r() - 0.35) * 900], t0: end * BEAT, life: 0.3 + 0.8 * r() * r(), size: 0.8 + 1.7 * r() * r(), drag: 2.4, g: 1, heat: 1.05 }); } }
    this.slam = new Sparks(M, { grav: 1300, len: 0.03 });
    for (let i = 0; i < 1100; i++) { const x = (r() - 0.5) * 1500; E.push({ p: [x, -230 - (x * x) / 5200 - 60 * r(), -300 * r()], v: [(r() - 0.5) * 120, 90 + 330 * r(), 120 * r()], t0: (45.6 + 6.6 * r()) * BEAT, life: 0.8 + 1.9 * r(), size: 0.8 + 1.7 * r() * r(), drag: 0.8, g: -0.05, heat: 0.95 }); }
    this.embers = new Sparks(E, { grav: 900, len: 0.03, twinkle: 0.7 });
  }
  async init() {
    const T = 'كل عام وأنتم بخير', fam = 'CairoV@1000'; this.gz = (118 * 930) / measure(T, fam, 118); const w = measure(T, fam, this.gz) + 60; this.greet = new Pic(art(w, this.gz * 2.1, (c) => { c.font = font(fam, this.gz); c.direction = 'rtl'; c.textAlign = 'center'; c.fillStyle = '#FFF6EA'; c.fillText(T, w / 2, this.gz * 1.28); }, 1.6)); this.logo = new Pic(await logoTex(790, '#ffffff', 2));
    let o = 1; for (const m of [this.rockets.mesh, this.sky.mesh, this.dawn.mesh, this.ring.mesh, this.blast.mesh, ...this.d.map((q) => q.t.mesh), this.slam.mesh, this.embers.mesh, this.bead.mesh, this.greet.mesh, this.logo.mesh, this.flash.mesh]) { m.renderOrder = o++; this.scene.add(m); }
  }
  camera(b: number): CamState {
    const m = prog(b, 36.05, 37.35, ease.outQuint), z0 = DISC / R0 * 1.18; let zoom = b < 37.35 ? Math.exp(lerp(Math.log(z0), Math.log(0.985), m)) : keys(b, [[37.35, 0.985], [41.7, 1.03, ease.outSine], [42.7, 0.90, ease.inOutCubic], [45, 0.92], [46.5, 1.0, ease.inOutCubic]]);
    let x = lerp(C0.x, 0, m), y = lerp(C0.y, 0, m) + keys(b, [[41.55, 0], [42.55, -168, ease.inOutCubic], [45, -168], [46.5, 0, ease.inOutCubic]]), rz = keys(b, [[36, 0.10], [37.35, 0, ease.outCubic], [41, -0.012]]); const k = b >= 38 ? Math.exp(-(b - 38) * 4.2) : 0, k0 = b >= 36 ? Math.exp(-(b - 36) * 3) : 0, k2 = b >= 42 ? Math.exp(-(b - 42) * 4.5) : 0;
    x += 17 * k * Math.sin((b - 38) * 37) + 15 * k0 * Math.sin(b * 43); y += -30 * k * Math.cos((b - 38) * 29) + 13 * k0 * Math.cos(b * 39) - 10 * k2 * Math.cos((b - 42) * 31); // while 2027 stands, the lens swings round it: the digits show their depth
    const ry = keys(b, [[38.0, 0], [39.5, -0.27, ease.inOutSine], [43.3, 0.27, ease.inOutSine], [44.95, 0, ease.inOutSine]]), rx = keys(b, [[38.0, 0], [40.4, 0.09, ease.inOutSine], [43.4, -0.07, ease.inOutSine], [44.95, 0, ease.inOutSine]]), D = (D0 / zoom) * (1 - 0.05 * k);
    return { x: x + D * Math.sin(ry) * Math.cos(rx), y: y - D * Math.sin(rx), z: D * Math.cos(ry) * Math.cos(rx), rx, ry, rz };
  }
  render(gl: THREE.WebGLRenderer, out: THREE.WebGLRenderTarget, b: number, t: number, dt: number) {
    const { cam } = this; cam.set((d) => this.camera(b + d / BEAT), dt); const boom = Math.exp(-(b - 36) * 1.9), slam = b >= 38 ? Math.exp(-(b - 38) * 3) : 0, open = prog(b, 36.0, 36.9, ease.outCubic);
    const go = prog(b, 45.0, 46.55, ease.inOutQuart), R = Math.exp(lerp(Math.log(R0), Math.log(2500), go)), top = lerp(C0.y + R0, -236, ease.inOutCubic(clamp((b - 45) / 1.5)));
    const sun = ss(46.4, 52, b), px = R0 / R; this.ring.set(t, { x: lerp(C0.x, 0, prog(b, 45, 46.4, ease.inOutCubic)), y: go > 0 ? top - R : C0.y, r: R, band: lerp(lerp(0.03, 0.215, open), 0.0042, go), flame: lerp(0.30 + 0.75 * boom, 0.040, go), inner: lerp(0.13, 0.004, go), corona: lerp(0.18 + 1.0 * boom + 0.3 * slam, 0.014 + 0.02 * sun, go), gain: lerp(1.0 + 0.7 * boom + 0.2 * slam, 1.0, go), hot: 1.02, moon: go > 0.02 ? ss(0.02, 0.4, go) : 0, speed: lerp(1.2, 0.45, go) }); void px;
    for (const s of [this.sky, this.rockets, this.blast, this.slam, this.embers]) s.set(t, cam.v0, cam.v1, cam.focal); this.blast.mesh.visible = b < 40; this.slam.mesh.visible = b < 41; this.embers.mesh.visible = b > 45.5; this.sky.mesh.visible = b >= 38;
    let li: V3 = [0, 0, 0], lx = 0, ly = 0; for (const s of SHELLS) if (b >= s.b) { const e = Math.exp(-(b - s.b) * 2.4); if (e > 0.04) { li = [li[0] + s.c[0] * e, li[1] + s.c[1] * e, li[2] + s.c[2] * e]; lx = s.x; ly = s.y; } }
    const deep = 25 * ss(38.0, 38.9, b) * (1 - ss(44.3, 44.95, b));
    for (const g of this.d) {
      const leave = 44.85 + (g.kind === 0 ? 0 : g.kind < 0 ? 0.10 : 0.2), pose = (lag: number) => { const q = b - lag / BEAT; if (q < g.at) return null; const y = clamp((q - leave) / 0.85), k = ease.inCubic(y); const x = clamp((q - g.at) / (g.end - g.at)); let P: { x: number; y: number; z?: number; s: number; rz: number };
        if (g.kind === 0) { const e = Math.pow(x, 2.0); P = { x: lerp(g.x + 260, g.x, e), y: lerp(g.y - 420, g.y, e), z: lerp(1650, 0, e), s: 1 + 0.10 * (q > g.end ? Math.exp(-(q - g.end) * 6) : 0), rz: 2.5 * (1 - e) }; }
        else { const e = 1 - Math.pow(1 - x, 3.6), dx = g.x - C0.x, dy = g.y - C0.y, l = Math.hypot(dx, dy) || 1, w = Math.sin(Math.PI * e) * 110; P = { x: lerp(C0.x, g.x, e) - (dy / l) * w, y: lerp(C0.y, g.y, e) + (dx / l) * w, s: lerp(0.1, 1, 1 - Math.pow(1 - x, 2.6)), rz: g.kind * (1 - e) }; }
        if (k > 0) { P = { x: lerp(P.x, C0.x, k), y: lerp(P.y, C0.y, k), s: P.s * (1 - 0.98 * k), rz: P.rz + 3.4 * k }; if (y >= 1) return null; } if (deep > 0) P.z = (P.z ?? 0) - (lag / 0.021) * deep; return P; };
      g.t.mesh.visible = b >= g.at && b < leave + 0.95 + 0.4; if (!g.t.mesh.visible) continue; g.t.set(pose, 0.021);
      const f = 0.5 + 0.35 * slam; g.t.light(li[0] + li[1] + li[2] > 0.25 ? lx * 0.8 : C0.x, li[0] + li[1] + li[2] > 0.25 ? ly * 0.8 : C0.y, [0.5 * f + li[0] * 0.30, 0.13 * f + li[1] * 0.30, 0.01 + li[2] * 0.30], 620, 0.90 + 0.10 * slam);
    }
    // the greeting: rises with the big shell, drops away as the digits are drawn into the ring, and comes back out of the horizon under the logo
    const gi = prog(b, 41.92, 42.5, ease.outQuint), gx = prog(b, 44.72, 45.30, ease.inCubic), g2 = prog(b, 46.66, 47.25, ease.outQuint);
    if (b < 46) this.greet.set(b > 41.9 && gx < 1 ? { x: 0, y: lerp(-1010, -752, gi) - 420 * gx, s: 1 } : null, 1, [1 + 1.1 * (1 - gi), 1 + 0.1 * (1 - gi), 1 - 0.7 * (1 - gi)]);
    else this.greet.set(b > 46.66 ? { x: 0, y: lerp(-70, 18, g2), s: lerp(0.62, 0.70, g2) } : null, clamp((b - 46.66) / 0.16), [1 + 0.9 * (1 - g2), 1, 1 - 0.6 * (1 - g2)]);
    const up = ss(45.75, 46.22, b), dk = Math.exp(-Math.max(b - 46.22, 0) * 2.1), dw = up * (0.22 + 0.78 * dk), dr = up * Math.exp(-Math.max(b - 46.22, 0) * 3.2);
    this.dawn.set(0, top - 2, 1300, dw > 0.004 ? [10 * dw, 3.7 * dw, 0.95 * dw] : null, { z: -2, k: 0.9, ray: 0 }); this.bead.set(0, top - 1, 560, dw > 0.004 ? [8 * dw, 4.4 * dw, 1.9 * dw] : null, { z: 12, k: 0.35, ray: 1.5 * dr });
    const lo = prog(b, 46.25, 46.9, ease.outQuint); this.logo.set(b > 46.25 ? { x: 0, y: lerp(60, 214, lo), s: lerp(0.84, 1, lo) } : null, clamp((b - 46.25) / 0.16), [1.0 + 0.9 * (1 - lo), 1.0, 1.0 - 0.6 * (1 - lo)]);
    const fl = Math.exp(-(b - 36) * 8.5), fw = Math.exp(-(b - 36) * 14); this.flash.set(C0.x, C0.y, 2400, fl > 0.008 ? [20 * fl, 5.2 * fl + 12 * fw, 0.35 * fl + 11 * fw] : null, { z: 30, k: lerp(0.8, 6, fw), ray: 0.8 });
    clearRT(gl, out, [0.0022, 0.0013, 0.0011]); gl.setRenderTarget(out); gl.render(this.scene, cam.cam);
  }
}
void hash;
