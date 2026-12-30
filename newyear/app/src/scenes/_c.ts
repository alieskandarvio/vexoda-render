// C · beats 13–28.5: inside a cylinder of screens. The lens whips and stops dead on one wish after another (time, patience, passion, strength,
// a start), then tilts up the axis: rings of cards turning against each other round a ring of light — «everything» — and dives through it.
import * as THREE from 'three';
import { clearRT, FSPass, H, makeRT, W } from '../engine/gl';
import { clamp, ease, hash, keys, lerp, mulberry32, prog, smoothstep as ss } from '../engine/util';
import { font, measure } from '../engine/type';
import { Clip } from '../engine/footage';
import { art, BEAT, Cam, Glow, mat, Pic, Ring, Sparks, whip, FIRE, type CamState, type Spark } from './_kit';

const RAD = 6.4, COLS = 12, ROW = 4.42, LO = -1, HI = 8, CW = 3, CH = 4, DEG = Math.PI / 180;
export const LAND = [15, 17, 19, 21, 23];
const FOCUS = [{ c: 0, r: 0, k: 'watch' }, { c: 2, r: 0, k: 'glass' }, { c: 4, r: 1, k: 'fire' }, { c: 7, r: 1, k: 'lion' }, { c: 7, r: 3, k: 'horse' }] as const;
const KINDS = ['watch', 'glass', 'fire', 'lion', 'horse', 'bull', 'compass'] as const; type Kind = (typeof KINDS)[number];
const UPTO = 31; // from the lens to the ring of light, along the axis
const U = (v: any): THREE.IUniform => ({ value: v });
interface Slot { c: number; r: number; k: Kind; f: number; seed: number }

export class Wall {
  scene = new THREE.Scene(); over = new THREE.Scene(); cam = new Cam(62, W / H, H, 0.05, 300); flat = new Cam(); ring = new Ring(6.3, 3.0); glow = new Glow(); dust: Sparks; hits: Sparks;
  private slots: Slot[] = []; private groups: { mesh: THREE.InstancedMesh; a: THREE.InstancedBufferAttribute; list: Slot[] }[] = []; private halo: { mesh: THREE.InstancedMesh; a: THREE.InstancedBufferAttribute };
  private clips: Partial<Record<Kind, Clip>> = {}; private maps: Partial<Record<string, THREE.IUniform>> = {}; private fireRT = makeRT(840, 1120, { depthBuffer: false, pxScale: 1 }); private fire!: FSPass; private word!: Pic;
  private rt = makeRT(W, H); private blur: FSPass;
  constructor() {
    this.blur = new FSPass(/* glsl */ `uniform sampler2D src; uniform vec2 uV; uniform vec3 uM; uniform float uSoft;
      void main() { float k = 1.; if (uM.z > 0.) { float d = distance(FRAG_PX - vec2(${W / 2}., ${H / 2}.), uM.xy) - uM.z; k = 1. - smoothstep(-uSoft, uSoft, d); if (k <= 0.) discard; }
        vec3 c = vec3(0.); if (dot(uV, uV) < 1e-6) c = texture(src, vUv).rgb; else { float j = hash12(gl_FragCoord.xy) - .5; for (int i = 0; i < 14; i++) c += texture(src, clamp(vUv + uV * ((float(i) + .5 + j) / 14. - .5), .001, .999)).rgb; c /= 14.; } fragColor = vec4(c * k, k); }`,
      { src: U(this.rt.texture), uV: U(new THREE.Vector2()), uM: U(new THREE.Vector3()), uSoft: U(2) }, { blending: THREE.CustomBlending, transparent: true });
    const m = this.blur.mat; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    const r = mulberry32(21), at = new Map<string, Kind>(); for (const f of FOCUS) at.set(`${f.c},${f.r}`, f.k);
    for (let row = LO; row <= HI; row++) for (let c = 0; c < COLS; c++) {
      const fi = FOCUS.findIndex((f) => f.c === c && f.r === row); let k = at.get(`${c},${row}`);
      if (!k) { const bad = [[c - 1, row], [c + 1, row], [c, row - 1], [c, row + 1], [c - 1, row - 1], [c + 1, row - 1]].map(([x, y]) => at.get(`${(x! + COLS) % COLS},${y}`)); const ok = KINDS.filter((q) => !bad.includes(q)); k = (ok.length ? ok : KINDS)[Math.floor(r() * (ok.length || KINDS.length))]!; at.set(`${c},${row}`, k); }
      this.slots.push({ c, r: row, k, f: fi, seed: r() });
    }
    const D: Spark[] = []; for (let i = 0; i < 1500; i++) { const a = r() * Math.PI * 2, q = 1.4 + 4.6 * Math.sqrt(r()); D.push({ p: [q * Math.sin(a), LO * ROW + r() * 46, q * Math.cos(a)], v: [(r() - 0.5) * 0.5, 0.15 + 0.35 * r(), (r() - 0.5) * 0.5], t0: 4 - 3 * r(), life: 60, size: 0.0045 + 0.012 * Math.pow(r(), 3), drag: 0.02, g: 0, heat: 0.80 + 0.25 * r() }); }
    this.dust = new Sparks(D, { grav: 0, len: 0.004, tail: 0.3, gain: 0.9, twinkle: 0.35 });
    const Q: Spark[] = []; FOCUS.forEach((f, i) => { const th = f.c * 30 * DEG, pt = (x: number, y: number, z: number): [number, number, number] => [(RAD - z) * Math.sin(th) + x * Math.cos(th), f.r * ROW + y, -(RAD - z) * Math.cos(th) + x * Math.sin(th)];
      for (let j = 0; j < 240; j++) { const s = Math.floor(r() * 4), e = r() - 0.5, x = s < 2 ? (s ? 1 : -1) * CW / 2 : e * CW, y = s < 2 ? e * CH : (s === 2 ? 1 : -1) * CH / 2, p = pt(x, y, 0.06), v = 2 + 9 * r() * r(), o = pt(x * (1 + 0.5 * v * r()), y * (1 + 0.4 * v * r()), 0.06 + 2.2 * r()); const l = Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) || 1; Q.push({ p, v: [((o[0] - p[0]) / l) * v, ((o[1] - p[1]) / l) * v + 1.5, ((o[2] - p[2]) / l) * v], t0: LAND[i]! * BEAT, life: 0.25 + 0.6 * r() * r(), size: 0.006 + 0.012 * r() * r(), drag: 3, g: 1, heat: 1.05 }); } });
    this.hits = new Sparks(Q, { grav: 9, len: 0.026 });
    const hg = new THREE.PlaneGeometry(CW + 3, CH + 3), ha = new THREE.InstancedBufferAttribute(new Float32Array(5 * 4), 4); hg.setAttribute('iD', ha);
    this.halo = { a: ha, mesh: new THREE.InstancedMesh(hg, mat(`in vec4 iD; out vec2 vP; out vec4 vD; void main() { vP = position.xy; vD = iD; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
      `in vec2 vP; in vec4 vD; void main() { float d = sdBox(vP, vec2(${CW / 2}., ${CH / 2}.) - .2) - .2; float g = (exp(-max(d, 0.) * 4.2) * .13 + exp(-max(d, 0.) * 15.) * .42) * smoothstep(-.02, .02, d) * smoothstep(1.4, .5, d); fragColor = vec4(vec3(1., .25, .02) * g * vD.y * 1.5, 0.); }`.replace(/(\d)\.(\d*)\./g, '$1.$2'), {}, { add: true }), 5) }; this.halo.mesh.frustumCulled = false; this.halo.mesh.renderOrder = 3;
    this.scene.add(this.halo.mesh, this.ring.mesh, this.glow.mesh, this.dust.mesh, this.hits.mesh); this.ring.mesh.renderOrder = 4; this.glow.mesh.renderOrder = 4; this.dust.mesh.renderOrder = 5; this.hits.mesh.renderOrder = 5;
  }
  async init() {
    const load = async (u: string, srgb = true) => { const t = await new THREE.TextureLoader().loadAsync(u); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
    const have: Record<string, unknown> = await fetch('foot/manifest.json').then((q) => q.json()).catch(() => ({}));
    for (const k of KINDS) if (have[k]) this.clips[k] = await new Clip(k).init();
    const wt = await load('cards/shaghaf.png', false), wa = wt.image.width / wt.image.height; let wh = 1.42, ww = wh * wa; if (ww > 2.62) { wh *= 2.62 / ww; ww = 2.62; }
    this.fire = new FSPass(/* glsl */ `${FIRE} uniform sampler2D a, b, w; uniform float k, uOn; uniform vec4 uW;
      void main() { vec2 p = vUv; float pool = exp(-pow(length((p - vec2(.5, .52)) * vec2(1., 1.15)) / .50, 2.)); vec3 c = mix(vec3(.010, .0015, .010), vec3(.30, .022, .155), pool);
        c *= mix(1., .34, smoothstep(.150, .146, p.y)); vec2 q = vec2((p.x - .5) * .92 + .5, p.y * .92 + .16); float l = luma(mix(texture(a, q).rgb, texture(b, q).rgb, k));
        float m = smoothstep(.74, .30, p.y) * smoothstep(.0, .10, p.x) * smoothstep(1., .90, p.x) * smoothstep(.0, .07, p.y); l = pow(l, .85) * 1.22; vec3 f = fire(l) * m;
        c += f * .25; vec2 u = (p - uW.xy) / uW.zw + .5; float A = all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.))) ? texture(w, u).a : 0.; c = mix(c, vec3(.92, .815, .70), A);
        float o = smoothstep(.22, .62, l) * smoothstep(.66, .50, p.y) * m; c = c * (1. - o) + f * mix(.75, 1., o) * (1. - A * (1. - o)); fragColor = vec4(c, 1.); }`,
      { a: U(null), b: U(null), w: U(wt), k: U(0), uOn: U(1), uW: U(new THREE.Vector4(0.5, (1.13 + 2) / 4, ww / 3, wh / 4)) });
    const still: Record<string, THREE.Texture> = {}; for (const k of KINDS) if (k !== 'fire') still[k] = await load(`cards/${k}.jpg`); still.fire = this.fireRT.texture;
    const VS = `in vec4 iD; out vec2 vUv; out vec2 vP; out vec4 vD; void main() { vUv = uv; vP = position.xy; vD = iD; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`;
    const FS = /* glsl */ `uniform sampler2D map; in vec2 vUv; in vec2 vP; in vec4 vD;
      void main() { float d = sdBox(vP, vec2(1.5, 2.) - .2) - .2, a = aaFill(d); if (a < .02) discard; vec3 c = texture(map, vUv).rgb * vD.x; float w = max(fwidth(d), .012);
        float line = smoothstep(-.062 - w, -.062 + w * .2, d); c = mix(c, mix(vec3(.055, .045, .04) * (.4 + vD.x), vec3(3.2, 1.02, .10), clamp(vD.y, 0., 1.)) * (vD.y > 1. ? vD.y : 1.), line); fragColor = vec4(c * a, a); }`;
    const group = (list: Slot[], tex: THREE.IUniform) => { if (!list.length) return; const g = new THREE.PlaneGeometry(CW, CH), a = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); g.setAttribute('iD', a); const mesh = new THREE.InstancedMesh(g, mat(VS, FS, { map: tex }, { depth: true, write: true }), list.length); mesh.frustumCulled = false; mesh.renderOrder = 2; this.scene.add(mesh); this.groups.push({ mesh, a, list }); };
    for (const k of KINDS) { const foc = this.slots.filter((s) => s.k === k && s.f >= 0 && k !== 'fire' && this.clips[k]); group(this.slots.filter((s) => s.k === k && !foc.includes(s)), U(still[k])); if (foc.length) { this.maps[k] = U(still[k]); group(foc, this.maps[k]!); } }
    const T = 'كلَّ شيء.', fam = 'CairoV@1000', z = 108; this.word = new Pic(art(measure(T, fam, z) + 60, 330, (c) => { c.font = font(fam, z); c.direction = 'rtl'; c.textAlign = 'center'; c.fillStyle = '#FFF3E2'; c.fillText(T, (measure(T, fam, z) + 60) / 2, 205); }, 2)); this.over.add(this.word.mesh);
  }
  private seqT(i: number, b: number) { return clamp((b - (LAND[i]! - 0.45)) * BEAT, 0, 1.58); }
  async prepare(b0: number, b1: number) {
    if (b1 < 12.8 || b0 > 28.8) return; const jobs: Promise<void>[] = [];
    FOCUS.forEach((f, i) => { const c = this.clips[f.k]; if (!c) return; if (f.k === 'fire') jobs.push(c.need(this.fireT(b0), this.fireT(b1))); else if (b1 > LAND[i]! - 3 && b0 < LAND[i]! + 4) jobs.push(c.need(this.seqT(i, b0), this.seqT(i, b1))); }); await Promise.all(jobs);
  }
  private fireT(b: number) { return clamp((b - 12.8) * BEAT, 0, 7.5); }
  /** The wish the lens is on at beat b (with the whip's progress to it). */
  private view(b: number) {
    const Y = [-215, 0, 60, 120, 210, 210], R = [0, 0, 0, 1, 1, 3]; let yaw = Y[0]!, y = 0, hold = 99, fast = 0;
    for (let i = 0; i < 5; i++) {
      const L = LAND[i]!, du = i === 0 ? 2.15 : i === 4 ? 0.86 : 0.80, x = (b - (L - du)) / du; const p = i === 0 ? whip(x, 0.12, 1.3, 2.3) : whip(x, 0.46, 3.4, 4.4);
      const tau = b - L, os = tau > 0 ? Math.exp(-tau * 5.5) * Math.sin(tau * 9.5) : 0, dy = Y[i + 1]! - Y[i]!, dr = R[i + 1]! - R[i]!;
      yaw += dy * p + Math.sign(dy) * (1.5 * os + 0.8 * (1 - Math.exp(-Math.max(tau, 0) * 0.9)) * (1 - (i < 4 ? whip((b - (LAND[i + 1]! - 0.8)) / 0.8) : ss(24.3, 25.6, b)))); y += dr * p * ROW + Math.sign(dr) * 0.10 * os; if (tau >= 0) hold = tau; if (x > 0 && x < 1) fast = Math.max(fast, Math.sin(Math.PI * clamp(x)));
    }
    return { yaw, y, hold, fast };
  }
  camera(b: number): CamState {
    const v = this.view(b), tl = prog(b, 24.25, 26.05, ease.inOutCubic), dive = Math.pow(clamp((b - 27.35) / 1.12), 3.0) * (UPTO + 1.5);
    const push = (0.30 + 0.42 * clamp(v.hold / 2.2) + 0.30 * Math.exp(-Math.max(v.hold, 0) * 6)) * (1 - v.fast) * (1 - ss(24.2, 25.4, b)) * (b > 14.9 ? 1 : 0) - 0.5 * v.fast * (b > 15 ? 1 : 0), th = v.yaw * DEG;
    const rz = keys(b, [[25, 0], [27.3, 0.30, ease.inOutSine], [28.5, 1.55, ease.inQuad]]) + 0.035 * v.fast * (b > 15 ? 1 : 0);
    return { x: push * Math.sin(th), y: v.y + 0.2 * tl + dive, z: -push * Math.cos(th), rx: tl * 90 * DEG, ry: -th, rz, fov: 62 + 7 * v.fast * (b > 15 ? 1 : 0) + 16 * Math.pow(clamp((b - 27.5) / 0.95), 2) };
  }
  /** mask: a circle in px from the centre (x, y, r) that the picture is cut to; null = the whole frame. */
  render(gl: THREE.WebGLRenderer, out: THREE.WebGLRenderTarget, b: number, t: number, dt: number, mask: [number, number, number] | null) {
    const { cam } = this; cam.set((d) => this.camera(b + d / BEAT), dt); const v = this.view(b), th = v.yaw * DEG;
    const fc = this.clips.fire; if (fc) { const [a, n, k] = fc.frames(this.fireT(b), true), u = this.fire.u; u.a!.value = a; u.b!.value = n ?? a; u.k!.value = n ? k : 0; this.fire.render(gl, this.fireRT); }
    FOCUS.forEach((f, i) => { const c = this.clips[f.k], m = this.maps[f.k]; if (!c || !m || f.k === 'fire' || b < LAND[i]! - 2.9 || b > LAND[i]! + 3.9) return; const [a] = c.frames(this.seqT(i, b), false); if (a) m.value = a; });
    const M = new THREE.Matrix4(), E = new THREE.Euler(), q = new THREE.Quaternion(), P = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), row0 = 3, turn = b > 24.6 ? 20 * Math.pow(b - 24.6, 1.35) : 0;
    const place = (s: Slot) => {
      const up = s.r - row0, wave = up > 0 ? prog(b, 24.7 + up * 0.10, 25.7 + up * 0.12, (x) => ease.outBack(x, 1.2)) : 0, a = (s.c * 30 + (up > 0 ? (s.r % 2 ? 1 : -1) * turn : 0)) * DEG, fold = 0.80 * wave, rr = RAD - 0.9 * wave;
      P.set(rr * Math.sin(a), s.r * ROW, -rr * Math.cos(a)); E.set(fold, -a, 0, 'YXZ'); q.setFromEuler(E); M.compose(P, q, one);
      let dim = 0.17 + 0.05 * s.seed, gl2 = 0; if (s.f >= 0) { const tau = b - LAND[s.f]!, off = s.f < 4 ? ss(LAND[s.f + 1]! - 0.75, LAND[s.f + 1]! - 0.45, b) : ss(24.6, 25.4, b), on = ss(-0.10, 0.06, tau) * (1 - off); dim = lerp(dim, 1 + 0.55 * Math.exp(-Math.max(tau, 0) * 5), on); gl2 = on * (1 + 1.6 * Math.exp(-Math.max(tau, 0) * 4)); }
      if (up > 0) { const li = ss(24.9 + up * 0.10, 25.4 + up * 0.12, b), pul = 0.35 * Math.exp(-Math.pow((b - 25.2 - up * 0.13) / 0.16, 2)); dim = lerp(dim, 0.60 + 0.06 * up, li) + pul; gl2 = Math.max(gl2, 0.16 * li + 1.2 * pul); }
      if (b < 15) dim *= 1 + 1.7 * (1 - ss(14.2, 15, b)); return [dim, gl2] as const;
    };
    for (const g of this.groups) { g.list.forEach((s, i) => { const [d, w] = place(s); g.mesh.setMatrixAt(i, M); g.a.setXYZW(i, d, w, 0, 0); if (s.f >= 0) { this.halo.mesh.setMatrixAt(s.f, M); this.halo.a.setXYZW(s.f, d, w, 0, 0); } }); g.mesh.instanceMatrix.needsUpdate = true; g.a.needsUpdate = true; }
    this.halo.mesh.instanceMatrix.needsUpdate = true; this.halo.a.needsUpdate = true;
    const lit = ss(24.6, 26.2, b), top = v.y + UPTO; const beat = Math.exp(-(b % 1) * 4);
    this.ring.set(t, lit > 0 ? { x: 0, y: top, z: 0, r: 6.1, rx: Math.PI / 2, rz: 0, band: 0.055, flame: 0.32, inner: 0.10, corona: 0.4, gain: lit * (1.05 + 0.2 * beat), hot: 1.0, speed: 1.1 } : null);
    this.glow.set(0, top + 0.5, 22, lit > 0 ? [0.24 * lit, 0.055 * lit, 0.004 * lit] : null, { z: 0, k: 4 }); this.glow.mesh.rotation.x = Math.PI / 2;
    for (const s of [this.dust, this.hits]) s.set(t, cam.v0, cam.v1, cam.focal);
    clearRT(gl, this.rt, [0.0032, 0.0018, 0.0016]); gl.setRenderTarget(this.rt); gl.render(this.scene, cam.cam);
    // whip pans smear the whole picture along the move (the sub-frames do the rest)
    const far = 5.6, s = b < 25 ? cam.shift(far * Math.sin(th), v.y, -far * Math.cos(th)) : [0, 0], u = this.blur.u; (u.uV!.value as THREE.Vector2).set(s[0]! / W, s[1]! / H); (u.uM!.value as THREE.Vector3).set(...(mask ?? [0, 0, 0])); u.uSoft!.value = mask ? Math.max(1.5, mask[2] * 0.02) : 1; this.blur.render(gl, out);
    // the word sits inside the ring of light and leaves with it
    const wi = prog(b, 25.75, 26.25, ease.outQuint), dv = this.camera(b).y - v.y - 0.2, k = UPTO / Math.max(0.6, UPTO - dv);
    if (b > 25.75 && b < 28.6 && k < 14) { this.flat.set(() => ({ x: 0, y: 0, z: 2637.6 }), dt); this.word.set({ x: 0, y: 6 - 60 * (1 - wi), s: k * lerp(0.72, 1, wi), rz: 0 }, 1, [1 + 1.2 * (1 - wi), 1 + 0.2 * (1 - wi), 1 - 0.55 * (1 - wi)]); this.word.mesh.visible = wi > 0.02; const ac = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(out); gl.render(this.over, this.flat.cam); gl.autoClear = ac; }
  }
}
void hash;
