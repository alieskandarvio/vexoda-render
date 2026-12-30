// Building blocks of the New Year film. One ring of fire lives through the whole film; everything else is thrown off it:
// closed-form sparks (streaks with drag and gravity), a warp field, flat type with a trail of flame-coloured copies.
import * as THREE from 'three';
import { W, H, SCALE, SUB, Layer2D } from '../engine/gl';
import { GLSL_COMMON } from '../engine/glsl/common';
import { clamp, hexToLinear, mulberry32, TAU } from '../engine/util';

export const BEAT = 60 / 127.06;
export const FOV = 40;
/** Camera distance at which the plane z = 0 is 1:1 in logical px. */
export const D0 = H / 2 / Math.tan((FOV * Math.PI) / 360);
export type V3 = [number, number, number];
export const lin = (hex: string, k = 1): V3 => hexToLinear(hex).map((c) => c * k) as V3;
export const CREAM = '#FFF3E2';
/** The trail behind a moving glyph, from the front copy backwards. */
export const TRAIL = ['#FFF3E2', '#FFE596', '#FFC93A', '#FFA416', '#FF780C', '#EA480A', '#B4210B', '#6C0D0A'];

export const FIRE = /* glsl */ `
vec3 fire(float h) {
  vec3 c = mix(vec3(.14, .004, .0), vec3(.72, .040, .002), smoothstep(.02, .30, h));
  c = mix(c, vec3(1.45, .235, .008), smoothstep(.26, .58, h));
  c = mix(c, vec3(2.2, .82, .085), smoothstep(.56, .86, h));
  c = mix(c, vec3(3.3, 2.30, 1.05), smoothstep(.86, 1.16, h));
  return c * smoothstep(.0, .16, h);
}`;

export function mat(vs: string, fs: string, uniforms: Record<string, THREE.IUniform>, o: { add?: boolean; depth?: boolean; write?: boolean; both?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, vertexShader: `#define PI 3.14159265359\n#define TAU 6.28318530718\nfloat hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }\n${FIRE}\n${vs}`,
    fragmentShader: `precision highp int;\nout vec4 fragColor;\n${GLSL_COMMON}\n${FIRE}\n${fs}`,
    transparent: true, depthTest: !!o.depth, depthWrite: !!o.write, side: o.both === false ? THREE.FrontSide : THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: o.add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: o.add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
  });
}
const PLANE = new THREE.PlaneGeometry(2, 2);
const U = (v: any): THREE.IUniform => ({ value: v });

// ───────────────────────────────────────────────────────────── the ring
/** Everything is in ring radii. `a1` < 1: only the clockwise arc from the top up to a1 burns (the spark is drawing it). */
export interface RingState { x: number; y: number; z?: number; r: number; band?: number; flame?: number; inner?: number; gain?: number; a1?: number; moon?: number; corona?: number; hot?: number; rx?: number; ry?: number; rz?: number; speed?: number }
export class Ring {
  mesh: THREE.Mesh; u: Record<string, THREE.IUniform>;
  constructor(public seed = 1.7, private span = 3.2) {
    this.u = { uT: U(0), uBand: U(0.05), uFl: U(0.4), uIn: U(0.12), uGain: U(1), uA1: U(2), uMoon: U(0), uCor: U(0.2), uHot: U(1), uSeed: U(seed), uSpan: U(span) };
    this.mesh = new THREE.Mesh(PLANE, mat(/* glsl */ `
      uniform float uSpan; out vec2 vP;
      void main() { vP = position.xy * uSpan; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * uSpan, 0., 1.); }`, /* glsl */ `
      uniform float uT, uBand, uFl, uIn, uGain, uA1, uMoon, uCor, uHot, uSeed, uSpan; in vec2 vP;
      void main() {
        float r = length(vP), lim = smoothstep(uSpan, uSpan * .72, r);
        if (lim <= 0.) discard;
        vec2 dir = vP / max(r, 1e-4); float d = r - 1., s = uSeed;
        float moon = uMoon * smoothstep(1. - uBand * .6, 1. - uBand * .6 - .010, r);
        if (moon >= 1.) { fragColor = vec4(0., 0., 0., 1.); return; }
        float tn = fract(atan(vP.x, vP.y) / TAU), on = 1., young = 0.;
        float taper = 1.;
        if (uA1 < 1.) { // the arc is still being drawn: rounded ends, and the flames shrink towards them
          float e0 = tn, e1 = uA1 - tn, w = uBand / TAU; on = smoothstep(-.5 * w, w, min(e0, e1)); young = exp(-max(e1, 0.) * 7.);
          if (tn > uA1 + w) { on *= smoothstep(1. - w, 1., tn); e0 = 0.; } taper = smoothstep(0., .075, e0) * smoothstep(-.005, .05, e1); if (on <= 0.) discard; }
        // flames: polar noise dragged outwards, finer and faster with every octave
        float n1 = snoise(vec3(dir * 2.1 + s, d * 1.5 - uT * .8));
        float n2 = snoise(vec3(dir * 5.7 - s, d * 3.4 - uT * 1.7 + n1 * .7));
        float n3 = snoise(vec3(dir * 15. + s, d * 7.0 - uT * 2.9 + n2 * .6));
        float n4 = snoise(vec3(dir * 41. - s, d * 4.0 - uT * 2.0 + n3 * .3));
        float n = clamp(.5 + .5 * (n1 * .50 + n2 * .38 + n3 * .22), 0., 1.);
        float L = uFl * (.22 + 1.7 * n * n) * (1. + young * .5) * mix(.12, 1., taper);
        float o = max(d - uBand * .55, 0.) / max(L, 1e-3), i = max(-d - uBand * .55, 0.) / max(uIn * (.35 + 1.1 * n), 1e-3);
        float fo = exp(-o * 1.9) * (1. - .30 * min(o, 1.) * (1. - n3) - .16 * min(o * 1.5, 1.) * (1. - n4));
        float fi = exp(-i * 2.4);
        float h = d > 0. ? fo : fi;
        float q = abs(d) / max(uBand, 1e-3), body = exp(-pow(q, 2.4)), line = exp(-pow(q / .34, 2.));
        h = h * .60 + body * (.13 + .13 * n2 + .10 * n3) + line * (.17 + .06 * n1) + young * body * .42;
        vec3 c = fire(h * uHot);
        // long thin streamers of the corona
        float st = .5 + .5 * snoise(vec3(dir * 2.7, uT * .10 + s)), sf = .5 + .5 * snoise(vec3(dir * 9.5, uT * .16 - s)), sh = .5 + .5 * snoise(vec3(dir * 34., uT * .2));
        float co = d > 0. ? exp(-d * mix(4.6, 1.25, st * (.45 + .55 * sf))) * (.72 + .28 * sh) : exp(d * 16.);
        c += vec3(1., .235, .022) * co * uCor * taper;
        c *= on * uGain * lim;
        fragColor = vec4(c * (1. - moon), moon);
      }`, this.u));
    this.mesh.frustumCulled = false;
  }
  set(t: number, s: RingState | null) {
    this.mesh.visible = !!s; if (!s) return;
    const u = this.u; this.mesh.position.set(s.x, s.y, s.z ?? 0); this.mesh.scale.setScalar(s.r); this.mesh.rotation.set(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0);
    u.uT!.value = t * (s.speed ?? 1); u.uBand!.value = s.band ?? 0.05; u.uFl!.value = s.flame ?? 0.4; u.uIn!.value = s.inner ?? 0.12; u.uGain!.value = s.gain ?? 1;
    u.uA1!.value = s.a1 ?? 2; u.uMoon!.value = s.moon ?? 0; u.uCor!.value = s.corona ?? 0.2; u.uHot!.value = s.hot ?? 1;
  }
}

// ───────────────────────────────────────────────────────────── sparks
export interface Spark { p: V3; v: V3; t0: number; life: number; size: number; drag?: number; g?: number; heat?: number; col?: V3; lag?: number }
const SEG = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; })();
function instanced(attrs: Record<string, [Float32Array, number]>, n: number) {
  const g = new THREE.InstancedBufferGeometry(); g.index = SEG.index; g.setAttribute('position', SEG.getAttribute('position')); g.instanceCount = n;
  for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s));
  return g;
}
const STREAK_FRAG = /* glsl */ `
  in vec2 vQ; in vec3 vCol; in float vLen; uniform float uTail;
  void main() {
    float y = vQ.y, q = y < 0. ? y : (y > vLen ? y - vLen : 0.), d2 = vQ.x * vQ.x + q * q;
    float g = exp(-d2 * 1.5) + .10 * exp(-d2 * .35);
    float tail = vLen > .4 ? mix(1. - uTail, 1., pow(clamp(y / vLen, 0., 1.), 1.4)) : 1.;
    fragColor = vec4(vCol * g * tail, 0.);
  }`;
const PLACE = /* glsl */ `
  out vec2 vQ; out vec3 vCol; out float vLen;
  void hide() { gl_Position = vec4(3., 3., 3., 1.); vQ = vec2(9.); vCol = vec3(0.); vLen = 0.; }
  float streak(vec2 s0, vec2 s1, float wpx, vec2 res) { // s: px from the centre; returns the brightness left when the line is thinner than a pixel
    vec2 d = s1 - s0; float L = length(d); vec2 x = L > .01 ? d / L : vec2(1., 0.), y = vec2(-x.y, x.x);
    float w = max(wpx, .85), e = 2.6 * w; vec2 p = mix(s0 - x * e, s1 + x * e, position.y) + y * position.x * e;
    vQ = vec2(position.x * 2.6, (position.y * (L + 2. * e) - e) / w); vLen = L / w; gl_Position = vec4(p / (res * .5), 0., 1.); return min(wpx / w, 1.);
  }`;
export class Sparks {
  mesh: THREE.Mesh; u: Record<string, THREE.IUniform>;
  constructor(list: Spark[], o: { grav?: number; len?: number; gain?: number; tail?: number; twinkle?: number } = {}) {
    const n = list.length, P = new Float32Array(n * 3), V = new Float32Array(n * 3), T = new Float32Array(n * 4), K = new Float32Array(n * 4), C = new Float32Array(n * 3);
    list.forEach((s, i) => {
      P.set(s.p, i * 3); V.set(s.v, i * 3); T.set([s.t0, s.life, s.size, (i * 0.61803) % 1], i * 4); K.set([s.drag ?? 2.5, s.g ?? 1, s.lag ?? 0, s.heat ?? 1], i * 4); C.set(s.col ?? [-1, 0, 0], i * 3);
    });
    this.u = { uT: U(0), uLen: U(o.len ?? 0.03), uG: U(o.grav ?? 900), uF: U(D0), uGain: U(o.gain ?? 1), uTail: U(o.tail ?? 0.9), uTw: U(o.twinkle ?? 0.5), uRes: U(new THREE.Vector2(W, H)), uV0: U(new THREE.Matrix4()), uV1: U(new THREE.Matrix4()) };
    this.mesh = new THREE.Mesh(instanced({ aP: [P, 3], aV: [V, 3], aT: [T, 4], aK: [K, 4], aC: [C, 3] }, n), mat(/* glsl */ `
      in vec3 aP, aV, aC; in vec4 aT, aK; uniform float uT, uLen, uG, uF, uGain, uTw; uniform vec2 uRes; uniform mat4 uV0, uV1;
      ${PLACE}
      vec3 at(float a) { float k = aK.x, e = (1. - exp(-k * a)) / k; return aP + aV * e - vec3(0., uG * aK.y * (a - e) / k, 0.); }
      void main() {
        float a1 = uT - aK.z - aT.x, a0 = max(a1 - uLen, 0.);
        if (a1 <= 0. || a1 >= aT.y) { hide(); return; }
        vec4 c0 = uV0 * vec4(at(a0), 1.), c1 = uV1 * vec4(at(a1), 1.);
        if (c0.w < 8. || c1.w < 8.) { hide(); return; }
        float k = streak(c0.xy / c0.w * uRes * .5, c1.xy / c1.w * uRes * .5, aT.z * uF / c1.w, uRes);
        float u = a1 / aT.y, fl = 1. - uTw * hash12(vec2(aT.w * 971., floor(uT * 45.))), dim = exp(-aK.z * 9.);
        vec3 c = aC.x < 0. ? fire(aK.w * (1.25 - 1.05 * u)) * 1.6 : mix(aC, aC * vec3(1., .55, .30), u) * (1. - u * u) * 2.3 * (.22 + .78 * smoothstep(.03, .16, a1)) + vec3(1.5, 1.15, .75) * exp(-u * 11.) * .5;
        vCol = c * k * fl * dim * uGain * smoothstep(1., .8, u);
      }`, STREAK_FRAG, this.u, { add: true }));
    this.mesh.frustumCulled = false;
  }
  /** v0, v1: view-projection at the start and the end of this sub-frame (camera moves streak too). */
  set(t: number, v0: THREE.Matrix4, v1: THREE.Matrix4, focal: number, res?: [number, number]) {
    this.u.uT!.value = t; (this.u.uV0!.value as THREE.Matrix4).copy(v0); (this.u.uV1!.value as THREE.Matrix4).copy(v1); this.u.uF!.value = focal; if (res) (this.u.uRes!.value as THREE.Vector2).set(...res);
  }
}

// ───────────────────────────────────────────────────────────── warp
export class Warp {
  mesh: THREE.Mesh; u: Record<string, THREE.IUniform>;
  constructor(n = 1900, seed = 5) {
    const r = mulberry32(seed), A = new Float32Array(n * 4), S = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { A.set([r() * TAU, 60 + 2300 * Math.pow(r(), 0.62), r(), r()], i * 4); S.set([0.8 + 2.6 * Math.pow(r(), 3), r()], i * 2); }
    this.u = { uDist: U(0), uLz: U(200), uGain: U(1), uTail: U(0.96), uRes: U(new THREE.Vector2(W, H)), uC: U(new THREE.Vector2()), uMask: U(0), uRoll: U(0) };
    this.mesh = new THREE.Mesh(instanced({ aA: [A, 4], aS: [S, 2] }, n), mat(/* glsl */ `
      in vec4 aA; in vec2 aS; uniform float uDist, uLz, uGain, uRoll; uniform vec2 uRes, uC;
      ${PLACE}
      void main() {
        const float ZR = 9000.; float z = fract(aA.z - uDist) * ZR + 40., z1 = z + uLz; float an = aA.x + uRoll;
        vec2 dir = vec2(cos(an), sin(an)) * aA.y * ${D0.toFixed(1)};
        float k = streak(uC + dir / z1, uC + dir / z, aS.x * ${D0.toFixed(1)} / z * .55, uRes);
        float near = smoothstep(ZR, ZR * .45, z) * smoothstep(40., 260., z);
        vec3 c = aS.y < .5 ? vec3(1.9, 1.72, 1.5) : aS.y < .84 ? vec3(2.2, 1.02, .26) : vec3(2.0, .42, .05);
        vCol = c * k * near * uGain * (.35 + .65 * aA.w);
      }`, `uniform vec2 uC; uniform float uMask;\n${STREAK_FRAG.replace('void main() {', `void main() { if (uMask > 0. && distance(FRAG_PX - vec2(${W / 2}., ${H / 2}.), uC) > uMask) discard;`)}`, this.u, { add: true }));
    this.mesh.frustumCulled = false;
  }
}

// ───────────────────────────────────────────────────────────── flat type
export type TexSource = { texture: THREE.Texture; w: number; h: number };
/** A canvas drawing as a texture; `w`,`h` in px of the film. */
export function art(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, k = 2): TexSource {
  const l = new Layer2D(w, h, k * SCALE); l.clear(); draw(l.ctx); l.texture.generateMipmaps = true; l.texture.minFilter = THREE.LinearMipmapLinearFilter; l.texture.anisotropy = 4; l.upload();
  return { texture: l.texture, w, h };
}
const FLAT_VS = /* glsl */ `in vec4 iC; out vec2 vUv; out vec4 vC; out vec3 vW; void main() { vUv = uv; vC = iC; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export interface Pose { x: number; y: number; z?: number; s?: number; rz?: number; rx?: number; ry?: number; sy?: number }
/** A shape drawn as a stack of flat opaque copies: the front one on top, the older poses behind it in flame colours. */
export class Trail {
  mesh: THREE.InstancedMesh; private c: THREE.InstancedBufferAttribute; u: Record<string, THREE.IUniform>; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler();
  constructor(tex: TexSource, public n = TRAIL.length, public colors = TRAIL, public gain = 1.02) {
    const g = new THREE.PlaneGeometry(tex.w, tex.h); this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('iC', this.c);
    this.u = { map: U(tex.texture), uL: U(new THREE.Vector3(0, 0, 0)), uLc: U(new THREE.Vector4(0, 0, 0, 500)), uAmb: U(1) };
    this.mesh = new THREE.InstancedMesh(g, mat(FLAT_VS, /* glsl */ `
      uniform sampler2D map; uniform vec3 uL; uniform vec4 uLc; uniform float uAmb; in vec2 vUv; in vec4 vC; in vec3 vW;
      void main() { float a = texture(map, vUv).a; if (a < .004) discard; vec3 c = vC.rgb; float f = exp(-pow(distance(vW.xy, uL.xy) / uLc.w, 2.));
        c = c * mix(1., uAmb, vC.a) + uLc.rgb * f * vC.a; fragColor = vec4(c * a, a); }`, this.u), n);
    this.mesh.frustumCulled = false;
  }
  /** `pose(lag)`: where the glyph was `lag` seconds ago. `op` hides everything at 0. */
  set(pose: (lag: number) => Pose | null, lag = 0.026, front: V3 = lin(CREAM)) {
    const { n } = this;
    for (let i = 0; i < n; i++) {
      const k = n - 1 - i, p = pose(k * lag), s = p ? p.s ?? 1 : 0; // oldest first
      if (!p || s <= 0) this.m.makeScale(0, 0, 0);
      else { this.e.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0); this.q.setFromEuler(this.e); this.m.compose(new THREE.Vector3(p.x, p.y, (p.z ?? 0) - k * 0.01), this.q, new THREE.Vector3(s, s * (p.sy ?? 1), s)); }
      this.mesh.setMatrixAt(i, this.m); const c = k === 0 ? front : lin(this.colors[k % this.colors.length]!, this.gain); this.c.setXYZW(i, c[0], c[1], c[2], k === 0 ? 1 : 0);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.c.needsUpdate = true;
  }
  light(x: number, y: number, c: V3, r: number, amb = 1) { (this.u.uL!.value as THREE.Vector3).set(x, y, 0); (this.u.uLc!.value as THREE.Vector4).set(c[0], c[1], c[2], r); this.u.uAmb!.value = amb; }
}
/** A plain textured card (premultiplied), with a colour multiplier and opacity. */
export class Pic {
  mesh: THREE.Mesh; u: Record<string, THREE.IUniform>;
  constructor(public tex: TexSource, o: { add?: boolean; depth?: boolean } = {}) {
    this.u = { map: U(tex.texture), uC: U(new THREE.Vector4(1, 1, 1, 1)) };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(tex.w, tex.h), mat(`out vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      `uniform sampler2D map; uniform vec4 uC; in vec2 vUv; void main() { vec4 c = texture(map, vUv); if (c.a < .003) discard; fragColor = vec4(c.rgb * uC.rgb, 1.) * c.a * uC.a; }`, this.u, o));
    this.mesh.frustumCulled = false;
  }
  set(p: Pose | null, op = 1, c: V3 = [1, 1, 1]) { const m = this.mesh; m.visible = !!p && op > 0.002; if (!p) return; m.position.set(p.x, p.y, p.z ?? 0); m.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0); m.scale.set(p.s ?? 1, (p.s ?? 1) * (p.sy ?? 1), 1); (this.u.uC!.value as THREE.Vector4).set(c[0], c[1], c[2], op); }
}
/** A soft round light (additive): `r` = the radius at which it has faded; `pow` tightens the core. */
export class Glow {
  mesh: THREE.Mesh; u: Record<string, THREE.IUniform>;
  constructor() {
    this.u = { uC: U(new THREE.Vector3(1, 1, 1)), uK: U(1), uRay: U(0) };
    this.mesh = new THREE.Mesh(PLANE, mat(`out vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0., 1.); }`,
      `uniform vec3 uC; uniform float uK, uRay; in vec2 vP; void main() { float r = length(vP); if (r > 1.) discard; float e = smoothstep(1., .0, r); float g = e * e * (.10 / (.02 * uK + r * r * 6.) ) * .2 * uK; float ray = uRay * (exp(-abs(vP.y) * 260.) * exp(-abs(vP.x) * 5.) + .7 * exp(-abs(vP.x) * 300.) * exp(-abs(vP.y) * 9.)) * e; fragColor = vec4(uC * (g + ray), 0.); }`, this.u, { add: true }));
    this.mesh.frustumCulled = false;
  }
  set(x: number, y: number, r: number, c: V3 | null, o: { z?: number; k?: number; ray?: number } = {}) { this.mesh.visible = !!c; if (!c) return; this.mesh.position.set(x, y, o.z ?? 0); this.mesh.scale.setScalar(r); (this.u.uC!.value as THREE.Vector3).set(...c); this.u.uK!.value = o.k ?? 1; this.u.uRay!.value = o.ray ?? 0; }
}

// ───────────────────────────────────────────────────────────── cameras
export interface CamState { x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; fov?: number }
/** The px camera: z = D0 / zoom puts the plane z = 0 at that zoom. Keeps the matrices of the start and end of the sub-frame. */
export class Cam {
  cam: THREE.PerspectiveCamera; v0 = new THREE.Matrix4(); v1 = new THREE.Matrix4(); focal: number;
  constructor(public fov = FOV, private aspect = W / H, private hpx = H, near = 6, far = 60000) { this.cam = new THREE.PerspectiveCamera(fov, aspect, near, far); this.focal = hpx / 2 / Math.tan((fov * Math.PI) / 360); }
  private pose(s: CamState) { if (s.fov) { this.cam.fov = s.fov; this.cam.projectionMatrix.identity(); this.cam.updateProjectionMatrix(); this.focal = this.hpx / 2 / Math.tan((s.fov * Math.PI) / 360); } this.cam.position.set(s.x, s.y, s.z); this.cam.rotation.set(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0, 'YXZ'); this.cam.updateMatrixWorld(true); }
  set(at: (dt: number) => CamState, dt: number) {
    const c = this.cam; c.projectionMatrix.identity(); c.updateProjectionMatrix();
    this.pose(at(-dt / 2)); this.v0.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    this.pose(at(dt / 2)); this.v1.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    this.pose(at(0));
    if (SUB.on) { // a different sub-pixel offset in every sub-frame: edges come out smooth
      const k = SUB.k + 1; const h2 = (k & 1) / 2 + ((k >> 1) & 1) / 4 + ((k >> 2) & 1) / 8 + ((k >> 3) & 1) / 16, h3 = (k % 3) / 3 + (Math.floor(k / 3) % 3) / 9 + (Math.floor(k / 9) % 3) / 27;
      const e = c.projectionMatrix.elements; e[8]! += ((h2 - 0.5) * 2) / (this.hpx * this.aspect); e[9]! += ((h3 - 0.5) * 2) / this.hpx; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
  }
  /** How far a point moves on screen during this sub-frame, in px. */
  shift(x: number, y: number, z: number): [number, number] {
    const f = (m: THREE.Matrix4) => { const v = new THREE.Vector4(x, y, z, 1).applyMatrix4(m); return v.w > 0.01 ? [(v.x / v.w) * this.hpx * this.aspect * 0.5, (v.y / v.w) * this.hpx * 0.5] : null; };
    const a = f(this.v0), b = f(this.v1); return a && b ? [b[0]! - a[0]!, b[1]! - a[1]!] : [0, 0];
  }
  /** Where a point of the world lands, in px from the centre of the frame, and the scale there. */
  px(x: number, y: number, z = 0): [number, number, number] {
    const v = new THREE.Vector4(x, y, z, 1).applyMatrix4(this.cam.matrixWorldInverse).applyMatrix4(this.cam.projectionMatrix); const w = Math.max(v.w, 1e-3);
    return [(v.x / w) * this.hpx * this.aspect * 0.5, (v.y / w) * this.hpx * 0.5, this.focal / w];
  }
}
export const quintInOut = (x: number, k = 5) => { x = clamp(x); return x < 0.5 ? 0.5 * Math.pow(2 * x, k) : 1 - 0.5 * Math.pow(2 - 2 * x, k); };
/** A whip: late, violent start, and it stops dead. `s` = share of the move spent accelerating. */
export const whip = (x: number, s = 0.42, a = 3.2, z = 4.2) => { x = clamp(x); const v = a * (1 - s) + z * s, m = (z * s) / v; return x < s ? m * Math.pow(x / s, a) : 1 - (1 - m) * Math.pow((1 - x) / (1 - s), z); };
export const outBack = (x: number, k = 1.7) => { x = clamp(x) - 1; return 1 + x * x * ((k + 1) * x + k); };
