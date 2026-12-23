// «الرافعة» — LEVERAGE (Ali 12-23: a new idea that uses the 3D Builds model). In Arabic the word for financial leverage and
// for a crane is the same: الرافعة. A real telescopic pedestal crane, designed in 3D Builds (artifact «الرافعة», 11 bodies,
// exported part by part to public/stl/, placed by public/stl/place.json = the assembly's joints), is drawn as a blueprint,
// assembled, then (later in the film) its arm is extended 1:10 → 1:50 → 1:200 under the same load until it snaps.
//
// THE TRIAL (0–8.6 s) — no voice: the music (Mixkit 270, its low hits = the events) and the sound design.
//   0–3.0    on black a faint grid; the crane's edges are drawn as a blueprint, part after part (base → arm → load), in an
//            exploded layout (each part floating above its seat, the arm's sections pulled out of each other); an x-ray
//            rim shows the round surfaces. «الرافعة…» on the first hit (1.30), «أقوى أداةٍ في التداول.» after it.
//   2.75–3.8 a scan plane rises: below it the parts turn solid (glossy black, the lime edges stay), a lime line at the cut.
//   3.97     HIT: pedestal + turret drop onto the base and lock — «رأس المال» (the base).
//   4.6–6.2  the arm's sections slide into each other; 4.9–5.55 the load rises onto the hook — «حجم الصفقة».
//   6.635    HIT: the arm drops onto the turret and locks; the hook and the load swing — «الرافعة» (the arm).
//   6.96–8.6 the camera settles; the music's silence; fade.
// Every frame is a pure function of t.
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, SCALE, clearRT, makeRT } from '../engine/gl';
import { font } from '../engine/type';
import { clamp, ease, lerp, prog, pulse, hash } from '../engine/util';

const LANG = 'ar' as 'ar' | 'en';
const AR = LANG === 'ar';
const TXT = '#F3F1EC', TXT2 = '#BDB9AF', LIME = '#92C720';
const LIME_L = new THREE.Color(0.287, 0.571, 0.0144);            // #92c720 in linear
const BONE_L = new THREE.Color(0.83, 0.8, 0.74);
const DF = (wt: number) => (AR ? `CairoV@${wt}` : `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`);
const QP = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(); } })();
/** camera override for framing: cam=px,py,pz,lx,ly,lz,fov (three units = m, y up) */
const CAMQ = (QP.get('cam') || '').split(',').map(Number);

const NAMES = ['base', 'pedestal', 'turret', 'cylinder', 'boom1', 'boom2', 'boom3', 'boom4', 'head', 'hook', 'cargo'] as const;
type Name = typeof NAMES[number];
type Place = { o: number[]; X: number[]; Y: number[]; Z: number[] };
type Plan = { duration: number; hits: number[]; caps: { id: string; t0: number; t1: number; l1: string; l2: string; t2: number }[]; labels: Record<string, string> };
type Part = { name: Name; g: THREE.Group; place: THREE.Matrix4; solid: THREE.Mesh; xray: THREE.Mesh; lines: LineSegments2 };

const LUFF = (12 * Math.PI) / 180, CL = Math.cos(LUFF), SL = Math.sin(LUFF);
const AXIS = new THREE.Vector3(CL, 0, SL);                        // the arm's axis (CAD world)
/** the blueprint draws each part in its own window of the global draw 0..1; key: along the arm or up (CAD z) */
const DRAW: Record<Name, [number, number, 'x' | 'z']> = {
  base: [0.0, 0.22, 'z'], pedestal: [0.1, 0.36, 'z'], turret: [0.24, 0.52, 'z'], cylinder: [0.36, 0.58, 'x'],
  boom1: [0.42, 0.78, 'x'], boom2: [0.48, 0.8, 'x'], boom3: [0.52, 0.83, 'x'], boom4: [0.56, 0.86, 'x'],
  head: [0.74, 0.9, 'x'], hook: [0.8, 0.95, 'z'], cargo: [0.86, 1.0, 'z'],
};

// ------------------------------------------------------------------ shaders
/** the x-ray rim of the blueprint (round surfaces have no edges): additive, only above the scan plane */
const XRAY_V = /* glsl */ `
#include <common>
#include <clipping_planes_pars_vertex>
varying vec3 vN; varying vec3 vV;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}`;
const XRAY_F = /* glsl */ `
#include <common>
#include <clipping_planes_pars_fragment>
uniform vec3 col; uniform float k;
varying vec3 vN; varying vec3 vV;
void main() {
  #include <clipping_planes_fragment>
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 4.0);
  gl_FragColor = vec4(col * f * k, 0.0);
}`;

export default class Lever extends Scene {
  ui = new Layer2D();
  ov = new Layer2D();
  rt3 = makeRT(W, H, { samples: 4 });
  s3 = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(36, W / H, 0.5, 900);
  plan!: Plan;
  root = new THREE.Group();
  parts = {} as Record<Name, Part>;
  lineMats: LineMaterial[] = [];
  solidMats: THREE.Material[] = [];
  scanU = { value: -10 };
  gridMat!: THREE.ShaderMaterial;
  clipSolid = new THREE.Plane(new THREE.Vector3(0, -1, 0), -10);
  clipXray = new THREE.Plane(new THREE.Vector3(0, 1, 0), 10);

  override async init() {
    this.plan = await (await fetch('data/lever-plan.json')).json() as Plan;
    const place = await (await fetch('stl/place.json')).json() as Record<Name, Place>;
    const { renderer } = this.ctx;
    renderer.localClippingEnabled = true;

    // ---------------------------------------------------------------- the studio (reflections in the black lacquer)
    const env = new THREE.Scene();
    env.background = new THREE.Color(0, 0, 0);
    const box = (w: number, h: number, col: THREE.Color, k: number, pos: [number, number, number], look: [number, number, number]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...pos); m.lookAt(...look); env.add(m);
    };
    box(14, 5, new THREE.Color(1, 1, 1), 2.4, [0, 12, 3], [0, 0, 0]);          // the overhead softbox
    box(1.1, 9, new THREE.Color(1, 1, 1), 3.0, [-9, 4, 6], [0, 1, 0]);         // a tall strip, left-front
    box(0.5, 9, LIME_L, 3.5, [9, 3, -6], [0, 1, 0]);                            // the lime strip, behind-right (the lime edge)
    box(0.35, 7, LIME_L, 2.5, [-7, 2, -9], [0, 1, 0]);                          // a second lime strip, behind-left
    box(6, 1.2, new THREE.Color(1, 1, 1), 0.5, [0, 1.2, 12], [0, 1, 0]);       // a low fill from the camera side
    const pm = new THREE.PMREMGenerator(renderer);
    const envTex = pm.fromScene(env, 0.02).texture; pm.dispose();
    this.s3.add(new THREE.AmbientLight(0xffffff, 0.03));
    const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(-12, 22, 18); this.s3.add(key);
    const rim = new THREE.DirectionalLight(new THREE.Color().copy(LIME_L).multiplyScalar(2.0), 0.7); rim.position.set(22, 1.5, -20); this.s3.add(rim);

    // ---------------------------------------------------------------- the floor: a hairline grid that draws itself out from the crane
    this.gridMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { r: { value: 0 }, k: { value: 1 }, col: { value: BONE_L.clone() }, lime: { value: LIME_L.clone() } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float r, k; uniform vec3 col, lime; varying vec3 vW;
        float grid(vec2 p, float s){ vec2 g = abs(fract(p / s - 0.5) - 0.5) / fwidth(p / s); return 1.0 - min(min(g.x, g.y), 1.0); }
        void main(){
          vec2 p = vW.xz - vec2(6.0, 0.0); float d = length(p);
          float m = grid(vW.xz, 1.0) * 0.35 + grid(vW.xz, 5.0) * 0.75;
          float fade = smoothstep(r, r - 6.0, d) * exp(-d * 0.045);
          float ring = exp(-pow((d - r) * 1.4, 2.0)) * step(0.01, r) * smoothstep(60.0, 20.0, r);
          vec3 c = col * m * 0.05 * fade + lime * ring * 0.12 * (0.3 + m);
          gl_FragColor = vec4(c * k, 0.0);
        }`,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), this.gridMat);
    floor.rotation.x = -Math.PI / 2; floor.renderOrder = -1; this.s3.add(floor);

    // ---------------------------------------------------------------- the crane: CAD mm, Z up → three m, Y up
    this.root.rotation.x = -Math.PI / 2; this.root.scale.setScalar(0.001);
    this.s3.add(this.root);
    const black = () => {
      const m = new THREE.MeshPhysicalMaterial({ color: 0x0a0b0c, metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07, envMap: envTex, envMapIntensity: 1.0,
        clippingPlanes: [this.clipSolid], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      this.scanGlow(m); this.solidMats.push(m); return m;
    };
    const concrete = new THREE.MeshPhysicalMaterial({ color: 0x1c1d1e, metalness: 0, roughness: 0.82, envMap: envTex, envMapIntensity: 0.6,
      clippingPlanes: [this.clipSolid], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    this.scanGlow(concrete); this.solidMats.push(concrete);
    const steel = black();
    const xrayMat = () => new THREE.ShaderMaterial({
      vertexShader: XRAY_V, fragmentShader: XRAY_F, clipping: true, clippingPlanes: [this.clipXray],
      uniforms: { col: { value: BONE_L.clone() }, k: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.FrontSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const loader = new STLLoader();
    const lres = new THREE.Vector2(this.rt3.width, this.rt3.height);
    for (const n of NAMES) {
      const raw = loader.parse(await (await fetch(`stl/${n}.stl`)).arrayBuffer());
      const P = place[n];
      const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(...P.X), new THREE.Vector3(...P.Y), new THREE.Vector3(...P.Z)).setPosition(new THREE.Vector3(...P.o));
      const g = new THREE.Group(); g.matrixAutoUpdate = false; this.root.add(g);
      const solidGeo = toCreasedNormals(raw, (32 * Math.PI) / 180);
      const solid = new THREE.Mesh(solidGeo, n === 'base' ? concrete : steel); g.add(solid);
      const xray = new THREE.Mesh(solidGeo, xrayMat()); xray.renderOrder = 2; g.add(xray);
      // ---- the edges, cut into short pieces, each with its place in the draw
      const eg = new THREE.EdgesGeometry(raw, 24).getAttribute('position') as THREE.BufferAttribute;
      const pos: number[] = [], ord: number[] = [];
      const [o0, o1, keyAx] = DRAW[n];
      raw.computeBoundingBox(); const bb = raw.boundingBox!;
      const lo = keyAx === 'x' ? bb.min.x : bb.min.z, hi = keyAx === 'x' ? bb.max.x : bb.max.z;
      const a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
      for (let i = 0; i < eg.count; i += 2) {
        a.fromBufferAttribute(eg, i); b.fromBufferAttribute(eg, i + 1);
        const L = a.distanceTo(b), m = Math.max(1, Math.ceil(L / 220));
        for (let j = 0; j < m; j++) {
          p.lerpVectors(a, b, j / m); q.lerpVectors(a, b, (j + 1) / m);
          pos.push(p.x, p.y, p.z, q.x, q.y, q.z);
          const mid = keyAx === 'x' ? (p.x + q.x) / 2 : (p.z + q.z) / 2;
          const kk = clamp((mid - lo) / Math.max(1, hi - lo), 0, 1);
          ord.push(o0 + (o1 - o0) * clamp(kk * 0.94 + 0.06 * hash(i * 0.37 + j, o0 * 91), 0, 1));
        }
      }
      const lg = new LineSegmentsGeometry(); lg.setPositions(pos);
      lg.setAttribute('ord', new THREE.InstancedBufferAttribute(new Float32Array(ord), 1));
      const lm = this.lineMat(lres);
      const lines = new LineSegments2(lg, lm); lines.renderOrder = 3; lines.frustumCulled = false; g.add(lines);
      this.parts[n] = { name: n, g, place: M, solid, xray, lines };
    }
  }

  /** a LineMaterial whose pieces appear as the draw passes their `ord`, the newest ones lit lime */
  lineMat(res: THREE.Vector2) {
    const m = new LineMaterial({ color: 0xffffff, linewidth: 1.8 * SCALE, transparent: true, depthWrite: false, worldUnits: false });
    m.resolution.copy(res);
    m.uniforms.uDraw = { value: 0 };
    m.uniforms.uBase = { value: BONE_L.clone().multiplyScalar(0.5) };
    m.uniforms.uHead = { value: LIME_L.clone().multiplyScalar(5) };
    m.uniforms.uK = { value: 1 };
    m.vertexShader = m.vertexShader.replace('void main() {', 'attribute float ord;\nvarying float vOrd;\nvoid main() {\n\tvOrd = ord;');
    m.fragmentShader = m.fragmentShader
      .replace('void main() {', 'uniform float uDraw; uniform vec3 uBase; uniform vec3 uHead; uniform float uK; varying float vOrd;\nvoid main() {')
      .replace('gl_FragColor = vec4( diffuseColor.rgb, alpha );',
        'if (vOrd > uDraw) discard;\n\t\t\tfloat hd = exp(-(uDraw - vOrd) * 55.0);\n\t\t\tgl_FragColor = vec4((uBase + uHead * hd) * uK, alpha);');
    this.lineMats.push(m);
    return m;
  }

  /** a lime line at the scan plane's cut (the part below it is solid) */
  scanGlow(m: THREE.MeshPhysicalMaterial) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uScanY = this.scanU;
      sh.uniforms.uLime = { value: LIME_L.clone() };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uScanY; uniform vec3 uLime; varying vec3 vWP;')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb += uLime * 5.0 * exp(-abs(vWP.y - uScanY) * 26.0);');
    };
  }

  // ================================================================== the assembly
  /** where each part is at t (CAD mm, world): its seat + the exploded offset still left */
  layout(t: number) {
    const H_ = this.plan.hits;
    const T1 = H_[1]!, T2 = H_[2]!;
    const land = (a: number, b: number) => 1 - ease.inCubic(prog(t, a, b));                  // 1 = exploded, 0 = seated (lands ON b)
    const ep = land(T1 - 0.62, T1);
    const es = 1 - ease.inOutCubic(prog(t, 4.55, 6.2));
    const ec = 1 - ease.outCubic(prog(t, 4.9, 5.55));
    const ea = land(T2 - 0.78, T2);
    // the lock: a few mm of give, then rest
    const give = (h: number) => (t > h ? -38 * Math.exp(-(t - h) * 9) * Math.sin((t - h) * 34) : 0);
    const off: Record<Name, THREE.Vector3> = {} as any;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    off.base = V();
    off.pedestal = V(0, 0, 1800 * ep + give(T1) * 0.6);
    off.turret = V(0, 0, 3800 * ep + give(T1));
    off.cylinder = off.turret.clone();
    const arm = V(0, 0, 3800 * ep + 2600 * ea + give(T2));
    off.boom1 = arm.clone();
    off.boom2 = arm.clone().addScaledVector(AXIS, 900 * es);
    off.boom3 = arm.clone().addScaledVector(AXIS, 1800 * es);
    off.boom4 = arm.clone().addScaledVector(AXIS, 2700 * es);
    off.head = off.boom4.clone();
    off.hook = off.boom4.clone();
    off.cargo = off.boom4.clone().add(V(0, 0, -1700 * ec));
    return { off, ep, es, ec, ea };
  }

  /** the hook and the load swing a little after the arm lands (about the hook's top) */
  swing(t: number) {
    const T2 = this.plan.hits[2]!;
    return t > T2 ? 0.035 * Math.exp(-(t - T2) * 1.1) * Math.sin((t - T2) * 2.6) : 0;
  }

  pose(t: number) {
    const { off } = this.layout(t);
    const th = this.swing(t);
    const top = new THREE.Vector3(...[0, 0, 0]).applyMatrix4(this.parts.hook.place).add(off.hook);
    const sw = new THREE.Matrix4().makeTranslation(top.x, top.y, top.z).multiply(new THREE.Matrix4().makeRotationY(th)).multiply(new THREE.Matrix4().makeTranslation(-top.x, -top.y, -top.z));
    for (const n of NAMES) {
      const p = this.parts[n];
      const m = new THREE.Matrix4().makeTranslation(off[n].x, off[n].y, off[n].z).multiply(p.place);
      if (n === 'hook' || n === 'cargo') m.premultiply(sw);
      p.g.matrix.copy(m);
    }
    this.root.updateMatrixWorld(true);
  }

  // ================================================================== the camera
  shot(t: number) {
    // three m: x along the arm, y up, z = −CAD y. From the exploded blueprint (wide, high) to the assembled crane (closer,
    // lower, more from the side): [azimuth, distance, look x, look y, camera y, lateral shift]
    const A0 = [-1.0, 74, 6.6, 9.6, 7.0, -0.4], A1 = [-0.85, 60, 6.2, 6.4, 4.2, -1.0];
    const k = ease.inOutCubic(prog(t, 2.4, 7.3)), v = A0.map((x, i) => lerp(x, A1[i]!, k));
    const a = v[0]! + 0.05 * Math.sin(t * 0.35), r = v[1]!;                    // a slow drift
    const look = new THREE.Vector3(v[2]!, v[3]!, 0);
    const pos = new THREE.Vector3(look.x + Math.sin(a) * r, v[4]!, Math.cos(a) * r);
    const right = look.clone().sub(pos).normalize().cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(v[5]!);
    pos.add(right); look.add(right);
    let fov = 30;
    if (CAMQ.length >= 7 && CAMQ.every(Number.isFinite)) { pos.set(CAMQ[0]!, CAMQ[1]!, CAMQ[2]!); look.set(CAMQ[3]!, CAMQ[4]!, CAMQ[5]!); fov = CAMQ[6]!; }
    // the locks shake the camera a few cm
    const H_ = this.plan.hits;
    for (const [h, k] of [[H_[1]!, 0.05], [H_[2]!, 0.08]] as [number, number][]) {
      if (t > h) { const e = Math.exp(-(t - h) * 7) * k; pos.y += Math.sin((t - h) * 61) * e; pos.x += Math.sin((t - h) * 47 + 1) * e * 0.6; }
    }
    return { pos, look, fov };
  }

  // ================================================================== render
  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t, H_ = this.plan.hits;
    clearRT(renderer, out, [0.0015, 0.0015, 0.0016], 1);
    this.pose(t);

    // ---- the blueprint draw, the scan, the lime edges
    const draw = 1.12 * ease.inOutSine(prog(t, 0.15, 3.05)) - 0.06;
    const scanY = lerp(-0.6, 19.5, ease.inOutSine(prog(t, 2.7, 3.85)));       // m (three y)
    this.scanU.value = scanY;
    this.clipSolid.constant = scanY; this.clipXray.constant = -scanY;
    const solidK = prog(t, 2.7, 3.9);
    const lime = ease.inOutSine(prog(t, 3.0, 4.3));
    for (const m of this.lineMats) {
      m.uniforms.uDraw!.value = draw;
      (m.uniforms.uBase!.value as THREE.Color).copy(BONE_L).multiplyScalar(0.42 * (1 - lime)).add(LIME_L.clone().multiplyScalar(0.55 * lime));
      m.uniforms.uK!.value = 1 + 0.5 * pulse(t, H_[1]!, 0.25) + 0.8 * pulse(t, H_[2]!, 0.3);
    }
    for (const n of NAMES) {                                           // the x-ray rim follows the draw, part by part
      const [o0, o1] = DRAW[n];
      ((this.parts[n].xray.material as THREE.ShaderMaterial).uniforms.k!).value = 0.16 * ease.inOutSine(clamp((draw - o0) / (o1 - o0), 0, 1)) * (1 - 0.5 * solidK);
    }
    this.gridMat.uniforms.r!.value = lerp(0, 70, ease.outCubic(prog(t, 0.05, 2.2)));

    // ---- the camera
    const sh = this.shot(t), cam = this.cam;
    cam.position.copy(sh.pos); cam.lookAt(sh.look); cam.fov = sh.fov;
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();

    // ---- background, the 3D, the type
    const U = this.ui; U.clear(); const c = U.ctx;
    const bg = c.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, H * 0.7);
    bg.addColorStop(0, 'rgba(20,21,19,1)'); bg.addColorStop(1, 'rgba(3,3,3,1)');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    comp.draw(renderer, U.upload(), out);
    renderer.setRenderTarget(this.rt3); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
    renderer.render(this.s3, cam); renderer.setClearColor(0x000000, 1);
    comp.draw(renderer, this.rt3.texture, out, { premult: false });

    const O = this.ov; O.clear();
    this.captions(O.ctx, t);
    this.labels(O.ctx, t);
    comp.draw(renderer, O.upload(), out);

    const D = this.plan.duration;
    const flash = 0.16 * pulse(t, H_[1]!, 0.02) + 0.22 * pulse(t, H_[2]!, 0.022);
    const zoom = 1 + 0.008 * pulse(t, H_[1]!, 0.15) + 0.014 * pulse(t, H_[2]!, 0.18);
    const fade = Math.max(1 - ease.outCubic(prog(t, 0, 0.5)), ease.inCubic(prog(t, D - 0.45, D)));
    return { flat: 0, bloom: 0.5, bloomThreshold: 0.7, bloomRadius: 0.75, halation: 0.03, ca: 0.15, grain: 0.012, vignette: 0.4, zoom, flash, fade, punch: 0 };
  }

  // ================================================================== type
  /** a line whose words rise in one by one (blur → sharp) */
  rise(c: CanvasRenderingContext2D, s: string, cx: number, cy: number, t: number, t0: number, size: number, wt: number, col: string, alpha = 1) {
    const ws = s.split(' ');
    c.save(); c.direction = AR ? 'rtl' : 'ltr'; c.textBaseline = 'middle'; c.textAlign = 'left';
    c.font = font(DF(wt), size);
    const wd = ws.map((w) => c.measureText(w).width), sp = size * 0.28;
    const tot = wd.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
    let x = AR ? cx + tot / 2 : cx - tot / 2;
    ws.forEach((w, i) => {
      if (AR) x -= wd[i]!;
      const k = prog(t, t0 + i * 0.08, t0 + i * 0.08 + 0.45);
      if (k > 0) {
        const e = ease.outCubic(k);
        c.save(); c.globalAlpha = e * alpha;
        if (k < 1) c.filter = `blur(${(1 - e) * 10}px)`;
        c.fillStyle = col; c.fillText(w, x, cy + (1 - e) * 24);
        c.restore();
      }
      if (!AR) x += wd[i]! + sp; else x -= sp;
    });
    c.restore();
  }

  captions(c: CanvasRenderingContext2D, t: number) {
    for (const cp of this.plan.caps) {
      if (t < cp.t0 - 0.05 || t > cp.t1 + 0.4) continue;
      const fo = 1 - ease.inCubic(prog(t, cp.t1, cp.t1 + 0.35));
      c.save(); c.globalAlpha = fo;
      if (fo < 1) c.filter = `blur(${(1 - fo) * 8}px)`;
      this.rise(c, cp.l1, W / 2, 300, t, cp.t0, 104, 820, TXT);
      if (cp.l2) this.rise(c, cp.l2, W / 2, 420, t, cp.t2, 60, 600, TXT2);
      c.restore();
    }
  }

  /** CAD point on a part (its own axes, mm) → screen px */
  screen(n: Name, p: [number, number, number]) {
    const v = new THREE.Vector3(...p).applyMatrix4(this.parts[n].g.matrixWorld).project(this.cam);
    return { x: (v.x * 0.5 + 0.5) * W, y: (0.5 - v.y * 0.5) * H };
  }

  labels(c: CanvasRenderingContext2D, t: number) {
    const H_ = this.plan.hits, L = this.plan.labels;
    // [label, part, anchor (part's axes, mm), pill offset from the anchor (px), t0]
    const ROWS: [string, Name, [number, number, number], [number, number], number][] = [
      [L.base!, 'base', [-1700, -2600, 700], [-150, 250], H_[1]! + 0.06],
      [L.cargo!, 'cargo', [0, -900, -1500 - 650], [60, 230], 5.3],
      [L.arm!, 'arm' as Name, [6800, -445, 260], [-40, -300], H_[2]! + 0.06],
    ];
    for (const [txt, n0, an, [dx, dy], t0] of ROWS) {
      if (t < t0) continue;
      const n = (n0 === ('arm' as Name) ? 'boom1' : n0) as Name;
      const A = this.screen(n, an);
      const kLine = ease.outCubic(prog(t, t0, t0 + 0.32));
      const kPill = ease.outCubic(prog(t, t0 + 0.18, t0 + 0.6));
      c.font = font(DF(720), 50);
      const pw0 = c.measureText(txt).width + 84;
      const ex = clamp(A.x + dx, pw0 / 2 + 56, W - pw0 / 2 - 56), ey = A.y + dy;
      c.save();
      // the dot on the part
      c.fillStyle = LIME; c.globalAlpha = kLine;
      c.beginPath(); c.arc(A.x, A.y, 7, 0, Math.PI * 2); c.fill();
      c.strokeStyle = LIME; c.lineWidth = 2; c.globalAlpha = kLine * (0.6 * (1 - prog(t, t0, t0 + 0.8)));
      c.beginPath(); c.arc(A.x, A.y, 7 + 30 * ease.outCubic(prog(t, t0, t0 + 0.8)), 0, Math.PI * 2); c.stroke();
      // the leader: from the dot to the pill
      c.globalAlpha = 0.9; c.strokeStyle = 'rgba(146,199,32,0.85)'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(lerp(A.x, ex, kLine), lerp(A.y, ey, kLine)); c.stroke();
      if (kPill > 0) {
        c.font = font(DF(720), 50); c.direction = AR ? 'rtl' : 'ltr';
        const tw = c.measureText(txt).width, ph = 92, pw = tw + 84;
        const px = ex - pw / 2, py = ey - ph / 2 + (dy > 0 ? ph / 2 : -ph / 2);
        c.globalAlpha = kPill;
        c.translate(ex, py + ph / 2); c.scale(lerp(0.9, 1, kPill), lerp(0.9, 1, kPill)); c.translate(-ex, -(py + ph / 2));
        c.fillStyle = '#0D0E0D'; c.beginPath(); c.roundRect(px, py, pw, ph, ph / 2); c.fill();
        c.strokeStyle = 'rgba(146,199,32,0.7)'; c.lineWidth = 2; c.stroke();
        if (kPill < 1) c.filter = `blur(${(1 - kPill) * 6}px)`;
        c.fillStyle = TXT; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(txt, ex, py + ph / 2 + 3);
      }
      c.restore();
    }
  }
}
