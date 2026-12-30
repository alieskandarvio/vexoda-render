// D · beats 28.4–36: a phone tumbles in from far away and lands («in your hands»); an eclipse is on its screen, and the count is on: 3. The lens
// falls into the screen, the eclipse fills the frame: 2, 1 — and the corona dies down to a hairline with one bead of light.
import * as THREE from 'three';
import { clearRT, H, makeRT, W } from '../engine/gl';
import { clamp, ease, keys, lerp, mulberry32, prog, smoothstep as ss } from '../engine/util';
import { F, font, measure } from '../engine/type';
import { glyph } from './_a';
import { art, BEAT, Cam, D0, Glow, lin, mat, Pic, Ring, Sparks, Trail, Warp, whip, type CamState, type Spark } from './_kit';

export const COUNT = [30, 32, 34], ZERO = 36, DISC = 330;
const U = (v: any): THREE.IUniform => ({ value: v });

/** The eclipse with the number in it, for any frame shape (the phone's screen, then the whole picture). */
export class Eclipse {
  scene = new THREE.Scene(); ring = new Ring(2.9, 4.2); shock: Ring[] = [new Ring(5, 1.5), new Ring(6, 1.5), new Ring(7, 1.5)]; bead = new Glow(); burst: Sparks; stars: Sparks; num: Trail[]; ticks: Pic; cams = new Map<string, Cam>();
  constructor() {
    const r = mulberry32(71), L: Spark[] = [], S: Spark[] = [];
    COUNT.forEach((k, j) => { for (let i = 0; i < 420; i++) { const a = r() * Math.PI * 2, v = 150 + 1500 * r() * r(), tw = (r() - 0.5) * 500; L.push({ p: [DISC * 1.02 * Math.sin(a), DISC * 1.02 * Math.cos(a), 0], v: [v * Math.sin(a) + tw * Math.cos(a), v * Math.cos(a) - tw * Math.sin(a), (r() - 0.4) * 900], t0: k * BEAT, life: 0.3 + 0.75 * r() * r(), size: 0.8 + 1.7 * r() * r(), drag: 2.4, g: j === 2 ? 0.2 : 0.5, heat: 1.05 }); } });
    this.burst = new Sparks(L, { grav: 900, len: 0.028 });
    for (let i = 0; i < 500; i++) S.push({ p: [(r() - 0.5) * 3600, (r() - 0.5) * 5200, -1500 - 1200 * r()], v: [0, 0, 60 + 90 * r()], t0: 0, life: 60, size: 0.7 + 1.8 * Math.pow(r(), 4), drag: 0.01, g: 0, heat: 0.95 + 0.3 * r() });
    this.stars = new Sparks(S, { grav: 0, len: 0.001, gain: 0.55, twinkle: 0.4 });
    this.num = ['3', '2', '1'].map((c) => new Trail(glyph(c, 330, F.art(800), 1.6, 0.92)));
    this.ticks = new Pic(art(1060, 1060, (c) => { c.translate(530, 530); for (let i = 0; i < 120; i++) { c.save(); c.rotate((i * Math.PI) / 60); const big = i % 10 === 0; c.fillStyle = big ? '#FFC46B' : 'rgba(255,170,80,.62)'; c.fillRect(-1.6, -522, big ? 4 : 2.4, big ? 34 : 17); c.restore(); } }, 1.5));
    let o = 1; for (const m of [this.stars.mesh, this.ticks.mesh, ...this.shock.map((s) => s.mesh), this.ring.mesh, this.burst.mesh, ...this.num.map((n) => n.mesh), this.bead.mesh]) { m.renderOrder = o++; this.scene.add(m); }
  }
  render(gl: THREE.WebGLRenderer, out: THREE.WebGLRenderTarget, w: number, h: number, b: number, t: number, dt: number, on = 1) {
    const key = `${w}x${h}`; let cam = this.cams.get(key); if (!cam) { const fov = (Math.atan((h / 2) / D0) * 360) / Math.PI; cam = new Cam(fov, w / h, h); this.cams.set(key, cam); }
    const at = (x: number): CamState => { let sx = 0, sy = 0, z = keys(x, [[29.5, 0.98], [32, 1.0], [34, 1.03, ease.inOutSine], [35.9, 1.20, ease.inQuad]]); for (const k of COUNT) if (x >= k) { const e = Math.exp(-(x - k) * 6); sx += 9 * e * Math.sin((x - k) * 40); sy += 12 * e * Math.cos((x - k) * 34); z += 0.05 * e; } const q = ss(34.6, 36, x); sx += 7 * q * Math.sin(x * 61); sy += 7 * q * Math.sin(x * 53 + 1); return { x: sx, y: sy, z: D0 / z, rz: 0.02 * Math.sin(x * 0.7) }; };
    cam.set((d) => at(b + d / BEAT), dt);
    let hit = 0; for (const k of COUNT) if (b >= k) hit = Math.max(hit, Math.exp(-(b - k) * 2.6)); const die = prog(b, 34.35, 35.75, ease.inOutSine), bd = ss(35.0, 36.0, b);
    this.ring.set(t, { x: 0, y: 0, r: DISC, band: lerp(0.026, 0.010, die), flame: lerp(0.17 + 0.20 * hit, 0.035, die), inner: 0.012, corona: on * lerp(0.62 + 0.95 * hit, 0.05, die), gain: on * lerp(1.0 + 0.45 * hit, 0.42, die), hot: 1.06, moon: 1, speed: 0.75 });
    this.shock.forEach((s, j) => { const u = (b - COUNT[j]!) / 1.25; s.set(t, u > 0 && u < 1 ? { x: 0, y: 0, z: -2, r: DISC + 1050 * ease.outCubic(u), band: 0.010 + 0.012 * (1 - u), flame: 0.05, inner: 0.035, corona: 0, gain: 0.85 * Math.pow(1 - u, 1.8), hot: 0.9 } : null); });
    this.burst.set(t, cam.v0, cam.v1, cam.focal, [w, h]); this.stars.set(t, cam.v0, cam.v1, cam.focal, [w, h]);
    const snap = COUNT.reduce((a, k) => a + ease.outQuint(clamp((b - k + 0.05) / 0.7)), 0) * 0.52 + (b - 30) * 0.03; this.ticks.set({ x: 0, y: 0, z: -1, rz: -snap, s: lerp(0.9, 1, ss(29.6, 30.2, b)) }, on * ss(29.6, 30.1, b) * (1 - ss(34.4, 35.4, b)), [1, 0.86, 0.7]);
    this.num.forEach((n, j) => { const k = COUNT[j]!, end = j < 2 ? COUNT[j + 1]! - 0.52 : 99, dir = j % 2 ? 1 : -1; n.mesh.visible = b > k - 0.62 && b < end + 0.5; if (!n.mesh.visible) return;
      n.set((lag) => { const q = b - lag / BEAT; if (q < k - 0.6) return null; const x = clamp((q - k + 0.6) / 0.6), e = 1 - Math.pow(1 - x, 3.2), y = clamp((q - end) / 0.42), g = ease.inCubic(y); const s = lerp(0.04, 1, e) * (1 - g) * (1 + 0.07 * (q >= k ? Math.exp(-(q - k) * 6) : 0)); return s > 0.01 ? { x: 0, y: 0, s, rz: dir * (3.5 * (1 - e) - 3.0 * g) } : null; }, 0.020); n.light(0, -260, [0.55 + hit * 0.6, 0.13 + hit * 0.14, 0.01], 240, 0.80 + 0.25 * hit); });
    const an = 0.72; this.bead.set(DISC * Math.sin(an), DISC * Math.cos(an), lerp(60, 620, bd), bd > 0 ? [lerp(1, 7, bd * bd), lerp(0.7, 5.2, bd * bd), lerp(0.3, 3.2, bd * bd)] : null, { z: 3, k: 0.5, ray: 1.2 * bd });
    clearRT(gl, out, [0.0020, 0.0011, 0.0010]); gl.setRenderTarget(out); gl.render(this.scene, cam.cam);
  }
}

const PW = 452, PH = 952, SW = 428, SH = 928, PT = 46, PR = 78, PY = -96;
function rr(w: number, h: number, r: number) { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false); return s; }
export async function logoTex(w: number, color = '#ffffff', k = 2) {
  const svg = (await (await fetch('brand/vexoda-lockup.svg')).text()).replace(/var\(--vx-green, #92c720\)|currentColor/g, color).replace('<svg ', '<svg width="5125" height="1006" '); const im = new Image(); im.src = `data:image/svg+xml;base64,${btoa(svg)}`; await im.decode(); const h = (w * 1006) / 5125; return art(w + 8, h + 8, (c) => c.drawImage(im, 4, 4, w, h), k);
}
export async function markTex(w: number, color = '#ffffff', k = 2) {
  const svg = (await (await fetch('brand/vexoda-lockup.svg')).text()).replace(/var\(--vx-green, #92c720\)/g, color).replace(/currentColor/g, 'transparent').replace(/viewBox="[^"]*"/, 'viewBox="0 0 1180 1006" width="1180" height="1006"'); const im = new Image(); im.src = `data:image/svg+xml;base64,${btoa(svg)}`; await im.decode(); const h = (w * 1006) / 1180; return art(w + 8, h + 8, (c) => c.drawImage(im, 4, 4, w, h), k);
}

export class Phone {
  scene = new THREE.Scene(); fx = new THREE.Scene(); back = new THREE.Scene(); cam = new Cam(); body = new THREE.Group(); private screen = makeRT(1080, 2340, { depthBuffer: false, pxScale: 1 }); private word: Trail; private sparks: Sparks; private warp = new Warp(700, 9); private flash = new Glow(); private rim = new Glow(); private su: Record<string, THREE.IUniform>;
  constructor(public ecl: Eclipse) {
    const T = 'بين يديك.', fam = 'CairoV@1000', z = 172, w = measure(T, fam, z) + 60; this.word = new Trail(art(w, 340, (c) => { c.font = font(fam, z); c.direction = 'rtl'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(T, w / 2, 200); }, 1.6), 7);
    this.su = { map: U(this.screen.texture), uOn: U(0) };
    const r = mulberry32(8), L: Spark[] = []; for (let i = 0; i < 420; i++) { const s = r() < 0.5 ? -1 : 1, side = r() < 0.7; const p: [number, number, number] = side ? [s * PW / 2, PY + (r() - 0.5) * PH, 0] : [(r() - 0.5) * PW, PY + s * PH / 2, 0], v = 100 + 900 * r() * r(); L.push({ p: [p[0] * (0.75 + 0.3 * r()), PY + (p[1] - PY) * (0.8 + 0.25 * r()), p[2]], v: [(side ? s * v : (r() - 0.5) * v), (side ? (r() - 0.3) * v : s * v) + 90, (r() - 0.4) * 700], t0: (29.46 + 0.16 * r()) * BEAT, life: 0.3 + 0.7 * r() * r(), size: 0.7 + 1.5 * r() * r(), drag: 2.6, g: 0.9, heat: 1.05 }); } this.sparks = new Sparks(L, { grav: 1000, len: 0.026 });
    this.fx.add(this.sparks.mesh, this.word.mesh, this.flash.mesh); this.back.add(this.warp.mesh, this.rim.mesh); this.word.mesh.renderOrder = 3; this.flash.mesh.renderOrder = 5;
  }
  async init(gl: THREE.WebGLRenderer) {
    // a dark studio with long softboxes: the reflections that run over the metal as it turns
    const env = new THREE.Scene(); env.background = new THREE.Color(0.012, 0.009, 0.008); const box = (c: [number, number, number], w: number, h: number, p: [number, number, number]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m); };
    box([9, 7.6, 6.2], 3, 9, [-7, 3, 4]); box([9.5, 3.1, 0.48], 1.6, 10, [7.5, 0, 1.5]); box([5, 4.4, 3.8], 9, 1.6, [0, 8, 1]); box([10, 2.4, 0.2], 9, 1.4, [0, -7, -4]); box([2.2, 2.4, 3.0], 2, 8, [-3, 0, -8]); box([7, 5.6, 4.2], 1.0, 7, [3.2, 2, 8]);
    const pm = new THREE.PMREMGenerator(gl), tex = pm.fromScene(env, 0.02).texture; this.scene.environment = tex;
    const metal = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.95, 0.60, 0.26), metalness: 1, roughness: 0.2, envMapIntensity: 1.25 }), glass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.006, 0.005, 0.005), metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.9 }), matte = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.150, 0.118, 0.094), metalness: 0.9, roughness: 0.40, clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 1.1 });
    const bev = 9, ext = new THREE.ExtrudeGeometry(rr(PW - bev * 2, PH - bev * 2, PR - bev), { depth: PT - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 6, curveSegments: 24 }); ext.translate(0, 0, -(PT - bev * 2) / 2);
    const add = (m: THREE.Object3D, p: [number, number, number], ry = 0) => { m.position.set(...p); m.rotation.y = ry; this.body.add(m); return m; };
    add(new THREE.Mesh(ext, metal), [0, 0, 0]); add(new THREE.Mesh(new THREE.ShapeGeometry(rr(PW - 9, PH - 9, PR - 5), 24), glass), [0, 0, PT / 2 + 0.6]); add(new THREE.Mesh(new THREE.ShapeGeometry(rr(PW - 12, PH - 12, PR - 6), 24), matte), [0, 0, -PT / 2 - 0.6], Math.PI);
    const sg = new THREE.ShapeGeometry(rr(SW, SH, PR - 13), 24), uv = sg.getAttribute('uv') as THREE.BufferAttribute, ps = sg.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / SW + 0.5, ps.getY(i) / SH + 0.5);
    const sm = mat(`out vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `uniform sampler2D map; uniform float uOn; in vec2 vUv; void main() { vec3 c = texture(map, vUv).rgb; vec2 p = (vUv - .5) * vec2(${SW}., ${SH}.); float isl = sdBox(p - vec2(0., ${SH / 2 - 34}.), vec2(48., 14.) - 14.) - 14.; c *= smoothstep(-.6, .6, isl); fragColor = vec4(c * uOn, uOn); }`, this.su, { depth: true }); const scr = add(new THREE.Mesh(sg, sm), [0, 0, PT / 2 + 1.4]); scr.renderOrder = 4;
    const lm = await markTex(150), lp = new Pic(lm, { depth: true }); (lp.mesh.material as THREE.ShaderMaterial).side = THREE.FrontSide; lp.u.uC!.value = new THREE.Vector4(1.5, 1.25, 0.95, 1); add(lp.mesh, [0, -20, -PT / 2 - 1.6], Math.PI); lp.mesh.renderOrder = 4;
    const bumpS = new THREE.ExtrudeGeometry(rr(176, 176, 46), { depth: 8, bevelEnabled: true, bevelThickness: 3, bevelSize: 3, bevelSegments: 3, curveSegments: 16 }); add(new THREE.Mesh(bumpS, matte), [116, 356, -PT / 2 - 0.6], Math.PI); // the camera island, seen from behind
    for (const [x, y] of [[76, 396], [156, 396], [76, 316]] as const) { const ringG = new THREE.CylinderGeometry(33, 33, 10, 40); ringG.rotateX(Math.PI / 2); add(new THREE.Mesh(ringG, metal), [x, y, -PT / 2 - 14]); const lens = new THREE.CylinderGeometry(26, 26, 4, 40); lens.rotateX(Math.PI / 2); add(new THREE.Mesh(lens, glass), [x, y, -PT / 2 - 20]); }
    this.scene.add(this.body); const k = new THREE.DirectionalLight(new THREE.Color(1, 0.78, 0.52), 1.3); k.position.set(-600, 900, 1200); this.scene.add(k); const k2 = new THREE.DirectionalLight(new THREE.Color(1, 0.36, 0.06), 2.6); k2.position.set(900, -200, -300); this.scene.add(k2);
  }
  camera(b: number): CamState {
    const x = clamp((b - 30.95) / 1.0), e = ease.inOutCubic(x), zEnd = (D0 * SW) / W + PT / 2 + 1.4, k = b >= 29.5 ? Math.exp(-(b - 29.5) * 6) : 0, k3 = b >= 30 ? Math.exp(-(b - 30) * 6) : 0;
    return { x: 0, y: lerp(0, PY, prog(b, 30.85, 31.6, ease.inOutCubic)) - 14 * k * Math.cos((b - 29.5) * 30), z: Math.exp(lerp(Math.log(D0 / keys(b, [[28.4, 1.0], [30.9, 1.045, ease.outSine]])), Math.log(zEnd), e)) * (1 - 0.018 * k3), rz: 0 };
  }
  render(gl: THREE.WebGLRenderer, out: THREE.WebGLRenderTarget, b: number, t: number, dt: number) {
    const { cam, body } = this; cam.set((d) => this.camera(b + d / BEAT), dt);
    const on = ss(28.7, 29.0, b); if (on > 0) this.ecl.render(gl, this.screen, 1080, 2340, b, t, dt, lerp(0.45, 1, ss(29.3, 30, b)));
    this.su.uOn!.value = on; const dive = prog(b, 30.85, 31.7, ease.inOutCubic), set = b >= 29.5 ? Math.exp(-(b - 29.5) * 3.4) * Math.sin((b - 29.5) * 9) : 0;
    // it comes out of the light back first (the mark catches the softboxes), turns round and stops dead on 29.5
    const k3 = (p: [number, number][], e2 = ease.inOutSine) => keys(b, [p[0]!, [p[1]![0], p[1]![1], ease.outQuart], [p[2]![0], p[2]![1], e2], [p[3]![0], p[3]![1], (u: number) => ease.outBack(u, 0.9)]]);
    body.position.set(k3([[28.38, 620], [28.66, 90], [29.02, -50], [29.5, 0]]), PY + k3([[28.38, 900], [28.66, 120], [29.02, 30], [29.5, 0]]), k3([[28.38, -16000], [28.66, -1500], [29.02, -330], [29.5, 0]], (u) => u));
    const idle = keys(b, [[29.5, -0.40], [30.9, 0.16, ease.inOutSine], [31.7, 0, ease.inOutSine]]), PI = Math.PI;
    const ry = b < 29.5 ? k3([[28.38, -PI - 2.6], [28.66, -PI - 0.50], [29.02, -PI + 0.42], [29.5, -0.40]]) : idle;
    body.rotation.set(k3([[28.38, -3.4], [28.66, -0.42], [29.02, 0.30], [29.5, 0.06]]) * (1 - dive) + 0.05 * set, ry + 0.10 * set, k3([[28.38, 2.4], [28.66, 0.62], [29.02, 0.30], [29.5, -0.035]]) * (1 - dive) + 0.03 * set, 'XYZ');
    this.sparks.set(t, cam.v0, cam.v1, cam.focal); this.sparks.mesh.visible = b > 29.5 && b < 32;
    const wu = this.warp.u, wg = 1 - ss(28.9, 29.7, b); this.warp.mesh.visible = wg > 0; wu.uDist!.value = 0.9 * (1 - Math.exp(-(b - 28.4) * 1.7)); wu.uLz!.value = 900 * Math.exp(-(b - 28.4) * 2.6) + 6; wu.uGain!.value = wg;
    const fl = Math.exp(-Math.max(b - 28.40, 0) * 17); this.flash.set(0, 0, 2300, fl > 0.004 ? [13 * fl, 4.4 * fl, 0.7 * fl] : null, { z: 200, k: lerp(0.8, 7, Math.exp(-Math.max(b - 28.40, 0) * 40)) }); this.rim.set(0, PY, 1150, [0.50 * ss(28.8, 29.8, b), 0.115 * ss(28.8, 29.8, b), 0.007], { z: -500, k: 3.2 });
    this.word.mesh.visible = b > 29.55 && b < 31.9; if (this.word.mesh.visible) this.word.set((lag) => { const u = b - lag / BEAT; if (u < 29.55) return null; const e = 1 - Math.pow(1 - clamp((u - 29.55) / 0.62), 3.4); return { x: 0, y: lerp(330, 612, e), z: lerp(-500, 0, e), s: lerp(0.55, 1, e), rx: 1.25 * (1 - e) }; }, 0.024);
    clearRT(gl, out, [0.0022, 0.0013, 0.0011]); const ac = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(out); gl.render(this.back, cam.cam); gl.clearDepth(); gl.render(this.scene, cam.cam); gl.render(this.fx, cam.cam); gl.autoClear = ac;
  }
}
void lin; void whip; void H;
