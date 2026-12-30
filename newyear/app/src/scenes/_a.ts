// A · beats 0–7: a spark draws a ring of fire in the dark; the ring is the 0 of 2026; the digits lock on the first kick;
// the camera dives through the 0 into hyperspace, and one star stays behind.
import * as THREE from 'three';
import { clearRT } from '../engine/gl';
import { clamp, ease, hash, keys, lerp, mulberry32, prog, smoothstep as ss, TAU } from '../engine/util';
import { F, font } from '../engine/type';
import { art, BEAT, Cam, D0, Glow, Ring, Sparks, Trail, Warp, type CamState, type Spark, type TexSource, type V3 } from './_kit';

export const C0 = { x: 238, y: 282 }, R0 = 194, DIGIT = 478;
/** A glyph as a mask, centred on its ink, `h` px tall. */
export function glyph(ch: string, h: number, fam = F.art(800), k = 1.6, sx = 1): TexSource {
  const c = document.createElement('canvas').getContext('2d')!; c.font = font(fam, 1000); c.direction = 'ltr';
  const m = c.measureText(ch), a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight, s = h / (a + d), pad = 10;
  return art((l + r) * s * sx + pad * 2, h + pad * 2, (q) => { q.font = font(fam, 1000 * s); q.direction = 'ltr'; q.fillStyle = '#fff'; q.translate(pad, 0); q.scale(sx, 1); q.fillText(ch, l * s, pad + a * s); }, k);
}
/** Share of the ring the spark has drawn (it keeps accelerating until it closes). */
const arc = (b: number) => 0.012 + 0.988 * Math.pow(clamp((b + 0.35) / 3.15), 1.75);
const CLOSED = 2.8;
const tilt = (b: number) => -1.12 * (1 - ease.inOutSine(clamp((b + 0.4) / 2.9)));
function onRing(a: number, b: number): V3 { const x = R0 * Math.sin(a * TAU), y = R0 * Math.cos(a * TAU), k = tilt(b); return [C0.x + x, C0.y + y * Math.cos(k), y * Math.sin(k)]; }

export class Intro {
  scene = new THREE.Scene(); cam = new Cam(); ring = new Ring(1.7); head = new Glow(); star = new Glow(); warp = new Warp();
  fly: Sparks; burst: Sparks; lock: Sparks; d: { t: Trail; x: number; y: number; at: number; turn: number }[] = [];
  private dist: number[] = [];
  constructor() {
    const r = mulberry32(11), L: Spark[] = [], N = 4200;
    const dir = (): V3 => { const z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z]; };
    for (let i = 0; i < N; i++) {
      const b = -0.75 + (CLOSED + 0.75) * (i / N), a = arc(b), p = onRing(a, b), q = onRing(a + 0.004, b), tx = q[0] - p[0], ty = q[1] - p[1], tz = q[2] - p[2], tl = Math.hypot(tx, ty, tz) || 1;
      const d = dir(), v = 60 + 430 * Math.pow(r(), 1.8), back = 150 + 380 * r() * clamp(b / 2.5), life = 0.12 + 0.62 * Math.pow(r(), 2.2), t0 = b * BEAT;
      const V: V3 = [d[0] * v - (tx / tl) * back, d[1] * v - (ty / tl) * back + 40, d[2] * v - (tz / tl) * back];
      L.push({ p, v: V, t0, life, size: 0.5 + 1.15 * r() * r(), drag: 3.2, g: 0.55, heat: 0.85 + 0.35 * r() });
      if (r() < 0.2 && life > 0.2) { // it splits at the end, like iron in a sparkler
        const k = 3.2, e = (1 - Math.exp(-k * life)) / k, g = 900 * 0.55, P: V3 = [p[0] + V[0] * e, p[1] + V[1] * e - (g * (life - e)) / k, p[2] + V[2] * e];
        for (let j = 0; j < 4; j++) { const e2 = dir(), s = 90 + 210 * r(); L.push({ p: P, v: [e2[0] * s, e2[1] * s, e2[2] * s], t0: t0 + life * 0.96, life: 0.09 + 0.15 * r(), size: 0.4, drag: 4, g: 0.4, heat: 1.1 }); }
      }
    }
    this.fly = new Sparks(L, { grav: 900, len: 0.022, tail: 0.95 });
    const M: Spark[] = [];
    for (let i = 0; i < 900; i++) { const a = r(), s = Math.sin(a * TAU), c = Math.cos(a * TAU), tg = 260 + 1150 * r() * r(), ra = -60 + 420 * r(); M.push({ p: [C0.x + R0 * s, C0.y + R0 * c, 0], v: [c * tg + s * ra, -s * tg + c * ra, (r() - 0.5) * 900], t0: CLOSED * BEAT + 0.05 * r(), life: 0.35 + 0.8 * r() * r(), size: 0.7 + 1.5 * r() * r(), drag: 2.6, g: 0.9, heat: 1 + 0.2 * r() }); }
    this.burst = new Sparks(M, { grav: 1000, len: 0.028, tail: 0.95 });
    const K: Spark[] = [];
    const place: [string, number, number, number, number][] = [['2', -C0.x, C0.y, 2.86, -3.7], ['2', -C0.x, -C0.y, 2.98, 3.4], ['6', C0.x, -C0.y, 3.1, -3.9]];
    for (const [ch, x, y, at, turn] of place) {
      const t = new Trail(glyph(ch, DIGIT, F.art(800), 1.6, 0.85)); this.d.push({ t, x, y, at, turn }); this.scene.add(t.mesh); t.mesh.renderOrder = 4;
      for (let i = 0; i < 90; i++) { const e = r() < 0.5 ? -1 : 1; K.push({ p: [x + e * 215 * Math.sqrt(r()), y - DIGIT / 2 + 8 * r(), 0], v: [e * (120 + 760 * r() * r()), 60 + 520 * r() * r(), (r() - 0.4) * 500], t0: 4 * BEAT, life: 0.25 + 0.6 * r() * r(), size: 0.8 + 1.4 * r() * r(), drag: 2.4, g: 1, heat: 1 }); }
    }
    this.lock = new Sparks(K, { grav: 1300, len: 0.03 });
    this.scene.add(this.warp.mesh, this.ring.mesh, this.fly.mesh, this.burst.mesh, this.lock.mesh, this.head.mesh, this.star.mesh);
    this.warp.mesh.renderOrder = 1; this.ring.mesh.renderOrder = 2; this.head.mesh.renderOrder = 6; this.star.mesh.renderOrder = 6; for (const s of [this.fly, this.burst, this.lock]) s.mesh.renderOrder = 5;
    let d = 0; for (let i = 0; i <= 1600; i++) { this.dist.push(d); d += (this.speed(4 + i / 400) * BEAT) / 400 / 9000; }
  }
  /** Warp speed in px per second. */
  private speed(b: number) { return keys(b, [[4.6, 900], [5.6, 5200, ease.inOutSine], [6.05, 23000, ease.inOutSine], [6.4, 23000], [7.05, 500, ease.outCubic]]); }
  private camera(b: number): CamState {
    const zoom = keys(b, [[-0.5, 5.4], [0, 5.2], [1.1, 3.1, ease.inOutSine], [CLOSED, 1.62, ease.inOutSine], [4.0, 0.985, ease.outQuint], [5.05, 1.05, ease.outSine]]);
    const fo = 1 - ss(0.5, 2.6, b), hp = onRing(arc(b - 0.1), b), m = prog(b, CLOSED, 4.0, ease.outQuint);
    let x = lerp(lerp(C0.x, hp[0], (0.62 + 0.3 * (1 - ss(0, 1.3, b))) * fo), 0, m), y = lerp(lerp(C0.y, hp[1], (0.62 + 0.3 * (1 - ss(0, 1.3, b))) * fo), 0, m), z = D0 / zoom, rz = lerp(0.34, 0, prog(b, 0, 4, ease.inOutSine));
    const u = clamp((b - 5.0) / 1.32), q = ease.inOutSine(clamp((b - 4.98) / 0.85)); x = lerp(x, C0.x, q); y = lerp(y, C0.y, q); z *= 1 - Math.pow(u, 3.1); rz -= 0.75 * Math.pow(u, 2.2);
    const k = Math.exp(-Math.max(b - 4, 0) * 5) * (b >= 4 ? 1 : 0); // the lock
    return { x: x + 10 * k * Math.sin(b * 41), y: y - 16 * k * Math.cos(b * 33), z: z * (1 - 0.03 * k), rz };
  }
  render(gl: THREE.WebGLRenderer, out: THREE.WebGLRenderTarget, b: number, t: number, dt: number) {
    const { cam } = this; cam.set((d) => this.camera(b + d / BEAT), dt); const cs = this.camera(b), a = arc(b), hp = onRing(Math.min(a, 1), b), near = cs.z > 60;
    const lit = Math.exp(-Math.max(b - CLOSED, 0) * 2.2) * (b >= CLOSED ? 1 : 0), hit = Math.exp(-Math.max(b - 4, 0) * 3) * (b >= 4 ? 1 : 0), z = prog(b, CLOSED, 3.9, ease.outCubic);
    this.ring.set(t, near ? { x: C0.x, y: C0.y, r: R0, rx: tilt(b), a1: a >= 1 ? 2 : a, band: lerp(0.075, 0.215, z), flame: lerp(0.34, 0.30, z) + 0.5 * lit, inner: lerp(0.10, 0.13, z), corona: 0.12 + 0.5 * lit + 0.25 * hit, gain: (1.0 + 0.5 * lit + 0.25 * hit) * ss(60, 300, cs.z), hot: lerp(1.12, 1.0, z), speed: 1.25 } : null);
    for (const s of [this.fly, this.burst, this.lock]) s.set(t, cam.v0, cam.v1, cam.focal);
    this.fly.mesh.visible = b < 4.4; this.burst.mesh.visible = b >= CLOSED && b < 5.6; this.lock.mesh.visible = b >= 4 && b < 6.2;
    const fl = 0.8 + 0.4 * hash(Math.floor(t * 50), 3), on = b < CLOSED + 0.25 ? 1 - ss(CLOSED, CLOSED + 0.25, b) : 0;
    this.head.set(hp[0], hp[1], 88 * fl, on > 0 ? [5.2 * on * fl, 3.0 * on * fl, 1.05 * on * fl] : null, { z: hp[2], k: 0.75, ray: 0.7 });
    const deep = 30 * ss(4.7, 5.5, b); // on the way in, the digits stretch back into the dark
    for (const g of this.d) {
      const end = 4.0, pose = (lag: number) => {
        const q = b - lag / BEAT; if (q < g.at) return null; const x = clamp((q - g.at) / (end - g.at)), e = 1 - Math.pow(1 - x, 3.6), s = lerp(0.10, 1, 1 - Math.pow(1 - x, 2.6)) * (1 + 0.05 * Math.sin(Math.PI * clamp(x * 1.0)) );
        const w = Math.sin(Math.PI * e) * 110; const dx = g.x - C0.x, dy = g.y - C0.y, l = Math.hypot(dx, dy);
        return { x: lerp(C0.x, g.x, e) - (dy / l) * w, y: lerp(C0.y, g.y, e) + (dx / l) * w, z: -(lag / 0.021) * deep, s, rz: g.turn * (1 - e) };
      };
      g.t.mesh.visible = b >= g.at && near; if (!g.t.mesh.visible) continue;
      g.t.set(pose, 0.021); const w = 0.5 + 0.8 * lit + 0.9 * hit; g.t.light(C0.x, C0.y, [0.9 * w, 0.22 * w, 0.012 * w], 430, 0.80 + 0.22 * hit);
    }
    const c = cam.px(C0.x, C0.y), open = near ? c[2] * R0 * 0.80 : 0, wg = ss(4.75, 5.5, b) * (1 - ss(6.75, 7.15, b));
    this.warp.mesh.visible = wg > 0; if (wg > 0) {
      const i = clamp((b - 4) * 400, 0, 1599), i0 = Math.floor(i), u = this.warp.u; u.uDist!.value = lerp(this.dist[i0]!, this.dist[i0 + 1]!, i - i0); u.uLz!.value = this.speed(b) * 0.05 + 8; u.uGain!.value = wg * 1.15; u.uMask!.value = near && open < 1500 ? open : 0; (u.uC!.value as THREE.Vector2).set(near ? c[0] : 0, near ? c[1] : 0); u.uRoll!.value = -cs.rz! * 0.6;
    }
    // the star that is left: it is the cursor of the next shot
    const sg = ss(6.15, 7.0, b); const sz = cs.z; // it sits on the optical axis, a fixed distance ahead of the lens
    this.star.set(cs.x, cs.y, lerp(120, 330, sg) , sg > 0 ? [3.6 * sg, 2.0 * sg, 0.72 * sg] : null, { z: sz - D0, k: 0.55, ray: 0.9 * sg }); this.star.mesh.rotation.z = cs.rz!;
    clearRT(gl, out, [0.0022, 0.0013, 0.0011]); gl.setRenderTarget(out); gl.render(this.scene, cam.cam);
  }
}

