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
//   6.96–8.6 the camera settles; the music's silence.
// THE REST (Ali 12-23 «تمام خلصو») — the arm's stress is the REAL 3D Builds stress test of boom1 (artifact «الرافعة», tests
// lift-retracted / lift-half / lift-full: the same 10 t load, S690 steel with a weld allowance → safety factor 2.12 / 0.752 / 0.459,
// i.e. a utilisation u = 0.47 / 1.33 / 2.18; the peak sits at the doubler's tip under the boom, ~6.2 m from the foot pin).
//   8.3–8.75 the labels go; 8.975 HIT: the stress map sweeps up the arm (blue), «الرافعة 1:10», the stress gauge.
//   10.629 HIT: the sections slide out (each +4 m) → «1:50», yellow. 12.075 HIT: +4 m more → «1:200», red; the camera pulls back.
//   14.292 HIT: the load jolts (the 0.5 % move) — «حركةُ نصفٍ بالمئة ضدّك… × 200 = الحسابُ كلُّه.»; 15.9–17.3 the arm trembles.
//   17.299 THE DROP: boom1 cracks at the peak (sparks, shards); slow motion: the arm folds, the load lands (~19.5) —
//            «الرافعة تضاعف القوّة… في الاتجاهين.»
//   19.9–20.9 REWIND: the whole film runs back (it is a function of time) to 1:10, blue.
//   21.601 HIT: the stop clicks onto the gauge — «وقفُ الخسارة…»; the arm extends again; 23.947 HIT: the stress reaches the stop →
//            the safety valve: the load is lowered to the ground on a lime line, the stress falls — «صمّامُ الأمان.»
//   26.942 HIT: the stop becomes the real app's SL line (a capture of the VEXODA app, opened from that line) — «ابنِ صفقتك لتتحمّل.»
//   29.287 HIT: the lockup; 29.636 the risk line. Fade.
// Every frame is a pure function of t (the rewind included).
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
import { loadLogo, drawLockup, type Logo } from './_vx';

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
type Plan = { lang: string; duration: number; hits: number[]; T: { C: number; R0: number; R1: number; HB: number[]; D: number };
  caps: { id: string; t0: number; t1: number; l1: string; l2: string; t2: number }[]; labels: Record<string, string> };
type Heat = Record<'uHeat' | 'uU' | 'uSweep' | 'uL' | 'uSp' | 'uCrack', { value: number }> & Record<'uFoot' | 'uAx' | 'uCutP' | 'uCutN', { value: THREE.Vector3 }>;
/** the state of the story at film time t (the rewind maps t back onto the story time v) */
type St = { v: number; rew: number; D: boolean; e: number; lower: number; phi: number; u: number; heat: number; sweep: number; droop: number; trem: number; jolt: number };
type Part = { name: Name; g: THREE.Group; place: THREE.Matrix4; solid: THREE.Mesh; xray: THREE.Mesh; lines: LineSegments2 };

const LUFF = (12 * Math.PI) / 180, CL = Math.cos(LUFF), SL = Math.sin(LUFF);
const AXIS = new THREE.Vector3(CL, 0, SL);                        // the arm's axis (CAD world)
const NF = (wt: number) => `Artegra-${Math.round(clamp(wt, 300, 900) / 100) * 100}`;   // numbers: Artegra in both editions
/** the real stress test: utilisation (peak stress / allowable) at each reach e (mm per section) */
const UE: [number, number][] = [[0, 1 / 2.12], [4000, 1 / 0.752], [8000, 1 / 0.459]];
const uOf = (e: number) => { const [a, b] = e < 4000 ? [UE[0]!, UE[1]!] : [UE[1]!, UE[2]!]; return lerp(a[1], b[1], (e - a[0]) / (b[0] - a[0])); };
const U_SL = 0.9, E_SL = (U_SL - UE[0]![1]) / (UE[1]![1] - UE[0]![1]) * 4000;  // the stop: where the stress reaches 0.9
const VB = 9.4;                                                      // the rewind lands here (1:10, the stress map on)
const XC = 6194;                                                     // the crack: the test's peak, boom1's own x (mm)
const CUTN = new THREE.Vector3(Math.cos(0.26), 0, Math.sin(0.26));  // the crack's plane, a little oblique (boom1's axes)
const HINGE = new THREE.Vector3(XC + 500 * Math.tan(0.26), 0, -500); // the arm folds about the bottom of the crack
const CARGO_Z0 = 1448.87;                                            // the load's underside above the floor (mm) when seated
const LOWER = CARGO_Z0 + 3 * E_SL * SL - 6;                          // the valve lowers the load to the floor
const AR_CAP = { ar: { sy0: 140, sy1: 1960, sl: [841, 1605] }, en: { sy0: 140, sy1: 1960, sl: [841, 1565] } };  // c-sl-a.jpg: crop, the SL tag
/** the stress colours (sRGB) — blue → cyan → yellow → orange → red */
const HSTOP: [number, [number, number, number]][] = [[0.3, [46, 107, 255]], [0.7, [34, 193, 242]], [1.1, [255, 210, 63]], [1.6, [255, 138, 31]], [2.1, [255, 46, 46]]];
const heatRGB = (u: number): [number, number, number] => {
  if (u <= HSTOP[0]![0]) return HSTOP[0]![1];
  for (let i = 1; i < HSTOP.length; i++) {
    const [ua, ca] = HSTOP[i - 1]!, [ub, cb] = HSTOP[i]!;
    if (u <= ub) { const k = (u - ua) / (ub - ua); return [lerp(ca[0], cb[0], k), lerp(ca[1], cb[1], k), lerp(ca[2], cb[2], k)]; }
  }
  return HSTOP[HSTOP.length - 1]![1];
};
const css = (c: [number, number, number], a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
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

/** the stress map (the arm's parts): the colour of u·f(s) along the arm, f = the bending moment's shape; banded like a solver's plot */
const HEAT_PARS = /* glsl */ `
uniform float uHeat, uU, uSweep, uL, uSp, uCrack;
uniform vec3 uFoot, uAx, uCutP, uCutN;
vec3 heatCol(float u) {
  vec3 c0 = vec3(0.0273, 0.147, 1.0), c1 = vec3(0.016, 0.533, 0.888), c2 = vec3(1.0, 0.644, 0.05), c3 = vec3(1.0, 0.254, 0.0137), c4 = vec3(1.0, 0.0273, 0.0273);
  if (u < 0.3) return c0;
  if (u < 0.7) return mix(c0, c1, (u - 0.3) / 0.4);
  if (u < 1.1) return mix(c1, c2, (u - 0.7) / 0.4);
  if (u < 1.6) return mix(c2, c3, (u - 1.1) / 0.5);
  if (u < 2.1) return mix(c3, c4, (u - 1.6) / 0.5);
  return c4;
}`;
const HEAT_MAIN = /* glsl */ `
{
  float s_ = dot(vWP - uFoot, uAx);
  float f_ = s_ < uSp ? mix(0.4, 1.0, clamp(s_ / uSp, 0.0, 1.0)) : pow(clamp((uL - s_) / max(uL - uSp, 0.1), 0.0, 1.0), 0.8);
  float uu = uU * f_;
  uu = mix(uu, floor(uu * 10.0 + 0.5) / 10.0, 0.55);
  float m_ = uHeat * (1.0 - smoothstep(uSweep - 1.2, uSweep, s_));
  vec3 hc = heatCol(uu);
  gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - 0.3 * m_) + hc * m_ * 0.42 + hc * uHeat * 1.6 * exp(-abs(s_ - uSweep) * 3.0) * step(uSweep, uL);
  float dc = abs(dot(vWP - uCutP, uCutN));
  gl_FragColor.rgb += vec3(1.0, 0.42, 0.16) * uCrack * exp(-dc * 9.0) * 2.5;
}`;
const SPARK_V = /* glsl */ `
attribute float a; attribute float h; varying float vA; varying float vH;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = a; vH = h; gl_PointSize = (5.0 + 9.0 * h) * ${SCALE.toFixed(3)} * 70.0 / max(-mv.z, 1.0); gl_Position = projectionMatrix * mv; }`;
const SPARK_F = /* glsl */ `
varying float vA; varying float vH;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vA <= 0.0) discard;
  vec3 c = mix(vec3(1.0, 0.18, 0.04), vec3(1.0, 0.85, 0.55), vH) * 3.0; gl_FragColor = vec4(c * vA * (1.0 - d * d), 0.0); }`;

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
  logo!: Logo;
  cap!: HTMLImageElement;
  S!: St;
  UIN = this.heatU();                                                // boom1 up to the crack
  UOUT = this.heatU();                                               // boom1 past the crack, the sections, the head
  cutIn = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
  cutOut = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
  b1o!: { g: THREE.Group; solid: THREE.Mesh; lines: LineSegments2 };
  sparks!: THREE.Points;
  shards!: THREE.InstancedMesh;
  rope!: THREE.Mesh;
  partLM = {} as Record<Name, LineMaterial>;
  tImp = 19.53;                                                      // story time the falling load lands (found in init)
  cargoFree = 0;

  override async init() {
    this.plan = await (await fetch('data/lever-plan.json')).json() as Plan;
    this.logo = await loadLogo();
    this.cap = new Image(); this.cap.src = `img/cap/${this.plan.lang === 'en' ? 'en' : 'ar'}/c-sl-a.jpg`; await this.cap.decode();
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
      uniforms: { r: { value: 0 }, k: { value: 1 }, col: { value: BONE_L.clone() }, lime: { value: LIME_L.clone() }, uImp: { value: new THREE.Vector2(30, 0) }, uImpR: { value: 0 }, uImpK: { value: 0 } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float r, k, uImpR, uImpK; uniform vec2 uImp; uniform vec3 col, lime; varying vec3 vW;
        float grid(vec2 p, float s){ vec2 g = abs(fract(p / s - 0.5) - 0.5) / fwidth(p / s); return 1.0 - min(min(g.x, g.y), 1.0); }
        void main(){
          vec2 p = vW.xz - vec2(6.0, 0.0); float d = length(p);
          float m = grid(vW.xz, 1.0) * 0.35 + grid(vW.xz, 5.0) * 0.75;
          float fade = smoothstep(r, r - 6.0, d) * exp(-d * 0.045);
          float ring = exp(-pow((d - r) * 1.4, 2.0)) * step(0.01, r) * smoothstep(60.0, 20.0, r);
          vec3 c = col * m * 0.05 * fade + lime * ring * 0.12 * (0.3 + m);
          float di = length(vW.xz - uImp);
          c += col * exp(-pow((di - uImpR) * 1.6, 2.0)) * uImpK * (0.12 + 0.5 * m) * smoothstep(0.0, 1.5, uImpR);
          gl_FragColor = vec4(c * k, 0.0);
        }`,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), this.gridMat);
    floor.rotation.x = -Math.PI / 2; floor.renderOrder = -1; this.s3.add(floor);

    // ---------------------------------------------------------------- the crane: CAD mm, Z up → three m, Y up
    this.root.rotation.x = -Math.PI / 2; this.root.scale.setScalar(0.001);
    this.s3.add(this.root);
    const black = (planes: THREE.Plane[] = [this.clipSolid], heat?: Heat) => {
      const m = new THREE.MeshPhysicalMaterial({ color: 0x0a0b0c, metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07, envMap: envTex, envMapIntensity: 1.0,
        clippingPlanes: planes, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      this.scanGlow(m, heat); this.solidMats.push(m); return m;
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
      this.partLM[n] = lm;
    }

    // ---------------------------------------------------------------- the stress map on the arm; boom1 in two (the crack)
    const heatIn = black([this.clipSolid, this.cutIn], this.UIN);
    const heatOut1 = black([this.clipSolid, this.cutOut], this.UOUT);
    const heatOut = black([this.clipSolid], this.UOUT);
    this.parts.boom1.solid.material = heatIn;
    for (const n of ['boom2', 'boom3', 'boom4', 'head'] as Name[]) this.parts[n].solid.material = heatOut;
    this.partLM.boom1.clippingPlanes = [this.cutIn];
    {
      const g = new THREE.Group(); g.matrixAutoUpdate = false; g.visible = false; this.root.add(g);
      const solid = new THREE.Mesh(this.parts.boom1.solid.geometry, heatOut1); g.add(solid);
      const lm = this.lineMat(lres); lm.clippingPlanes = [this.cutOut];
      const lines = new LineSegments2(this.parts.boom1.lines.geometry, lm); lines.renderOrder = 3; lines.frustumCulled = false; g.add(lines);
      this.b1o = { g, solid, lines };
    }
    // ---- the crack's sparks (additive points) and shards (black steel), CAD mm under the root
    const NS = 150;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
    sg.setAttribute('a', new THREE.BufferAttribute(new Float32Array(NS), 1));
    sg.setAttribute('h', new THREE.BufferAttribute(new Float32Array(NS).map((_, i) => hash(i, 3.1)), 1));
    this.sparks = new THREE.Points(sg, new THREE.ShaderMaterial({ vertexShader: SPARK_V, fragmentShader: SPARK_F, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.sparks.frustumCulled = false; this.sparks.visible = false; this.sparks.renderOrder = 4; this.root.add(this.sparks);
    this.shards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, 28);
    this.shards.frustumCulled = false; this.shards.visible = false; this.root.add(this.shards);
    // ---- the safety line the valve lowers the load on
    const rg = new THREE.CylinderGeometry(70, 70, 1, 12); rg.rotateX(Math.PI / 2);
    this.rope = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: LIME_L.clone().multiplyScalar(3.2) }));
    this.rope.matrixAutoUpdate = false; this.rope.visible = false; this.root.add(this.rope);
    // ---- when does the falling load land? (the same pure pose, searched once)
    const T = this.plan.T;
    for (let v = T.C; v < T.R0; v += 1 / 600) { this.pose(v); if (this.cargoFree < -CARGO_Z0 + 4) { this.tImp = v; break; } }
  }

  heatU(): Heat {
    return { uHeat: { value: 0 }, uU: { value: 0 }, uSweep: { value: -10 }, uL: { value: 14 }, uSp: { value: XC / 1000 }, uCrack: { value: 0 },
      uFoot: { value: new THREE.Vector3() }, uAx: { value: new THREE.Vector3(1, 0, 0) }, uCutP: { value: new THREE.Vector3(1e4, 0, 0) }, uCutN: { value: new THREE.Vector3(1, 0, 0) } };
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
  scanGlow(m: THREE.MeshPhysicalMaterial, heat?: Heat) {
    m.customProgramCacheKey = () => (heat ? 'scan+heat' : 'scan');
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uScanY = this.scanU;
      sh.uniforms.uLime = { value: LIME_L.clone() };
      if (heat) Object.assign(sh.uniforms, heat);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uScanY; uniform vec3 uLime; varying vec3 vWP;' + (heat ? HEAT_PARS : ''))
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb += uLime * 5.0 * exp(-abs(vWP.y - uScanY) * 26.0);' + (heat ? HEAT_MAIN : ''));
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
  swing(v: number) {
    const T2 = this.plan.hits[2]!;
    return v > T2 ? 0.035 * Math.exp(-(v - T2) * 1.1) * Math.sin((v - T2) * 2.6) : 0;
  }

  /** the arm's fold after the crack (rad, tip down), story time */
  phiOf(v: number) {
    const C = this.plan.T.C;
    if (v <= C) return 0;
    const end = C + 2.25;
    let p = 0.022 * ease.outCubic(prog(v, C, C + 0.08)) + 0.1873 * ease.inQuad(prog(v, C + 0.08, end));
    if (v > end) p += 0.006 * Math.exp(-(v - end) * 6) * Math.sin((v - end) * 20);     // it rests on the landed load
    return p;
  }

  /** the story at film time t (pure): before the rewind v = t; the rewind runs v back to VB; after it, the second take (D) */
  st(t: number): St {
    const H_ = this.plan.hits, T = this.plan.T;
    if (t >= T.R1) {
      const HB = T.HB;
      const e = E_SL * ease.inSine(prog(t, HB[0]! + 0.15, HB[1]!)) + (t > HB[1]! ? -30 * Math.exp(-(t - HB[1]!) * 10) * Math.sin((t - HB[1]!) * 40) : 0);
      const kl = ease.inOutCubic(prog(t, HB[1]! + 0.2, HB[1]! + 1.7));
      return { v: VB, rew: 0, D: true, e, lower: LOWER * kl, phi: 0, u: lerp(uOf(Math.max(0, e)), 0.15, kl), heat: 1, sweep: 1e3, droop: 0.0012 * (1 - kl) * (e / E_SL), trem: 0, jolt: 0 };
    }
    let v = t, rew = 0;
    if (t > T.R0) { rew = prog(t, T.R0, T.R1); v = lerp(T.R0, VB, ease.inOutCubic(rew)); }
    const give = (h: number) => (v > h ? -60 * Math.exp(-(v - h) * 9) * Math.sin((v - h) * 34) : 0);
    const e = 4000 * ease.inCubic(prog(v, 9.85, H_[5]!)) + 4000 * ease.inCubic(prog(v, 11.3, H_[6]!)) + give(H_[5]!) + give(H_[6]!);
    const H7 = H_[7]!;
    const jolt = v > H7 ? Math.exp(-(v - H7) * 3.0) * Math.sin((v - H7) * 18) : 0;
    const droop = 0.0035 * ease.inOutSine(prog(v, 11.3, 12.6)) + 0.0015 * ease.outCubic(prog(v, H7, H7 + 0.4)) + 0.001 * prog(v, 15.9, T.C);
    const trem = v < T.C ? 0.0016 * Math.pow(prog(v, 15.9, T.C), 2) * Math.sin(v * 71) : 0;
    const u = uOf(Math.max(0, e)) + 0.12 * ease.outCubic(prog(v, H7, H7 + 0.35)) + 0.06 * prog(v, 15.9, T.C);
    const heat = ease.inOutSine(prog(v, H_[4]!, H_[4]! + 0.25)) * (1 - ease.inOutSine(prog(v, T.C + 0.25, T.C + 1.4)));
    const sweep = lerp(-1, 18, ease.inOutSine(prog(v, H_[4]!, H_[4]! + 0.75)));
    return { v, rew, D: false, e, lower: 0, phi: this.phiOf(v), u, heat, sweep, droop, trem, jolt };
  }

  /** the gauge's reading: the stress; at the crack it pegs, then the broken arm carries nothing */
  gaugeU(S: St) {
    const C = this.plan.T.C;
    if (S.D || S.v <= C) return S.u;
    return S.v < C + 0.12 ? 2.3 : 2.3 * (1 - ease.outCubic(prog(S.v, C + 0.12, C + 0.7)));
  }

  pose(t: number) {
    const S = this.st(t); this.S = S;
    const { off } = this.layout(S.v);
    off.boom2.addScaledVector(AXIS, S.e); off.boom3.addScaledVector(AXIS, 2 * S.e);
    for (const n of ['boom4', 'head', 'hook', 'cargo'] as Name[]) off[n].addScaledVector(AXIS, 3 * S.e);
    const P = this.parts;
    const T_ = (v: THREE.Vector3) => new THREE.Matrix4().makeTranslation(v.x, v.y, v.z);
    const about = (pt: THREE.Vector3, ang: number) => T_(pt).multiply(new THREE.Matrix4().makeRotationY(ang)).multiply(T_(pt.clone().negate()));
    const F = new THREE.Vector3().setFromMatrixPosition(P.boom1.place).add(off.boom1);            // the foot pin
    const Afoot = about(F, S.droop + S.trem + 0.0025 * S.jolt);
    const Mb1 = Afoot.clone().multiply(T_(off.boom1)).multiply(P.boom1.place);
    const Abrk = about(HINGE.clone().applyMatrix4(Mb1), S.phi);
    const Aout = Abrk.clone().multiply(Afoot);
    for (const n of NAMES) {
      const p = P[n];
      if (n === 'boom1') { p.g.matrix.copy(Mb1); continue; }
      if (n === 'hook' || n === 'cargo') continue;
      const m = T_(off[n]).multiply(p.place);
      if (n === 'boom2' || n === 'boom3' || n === 'boom4' || n === 'head') m.premultiply(Aout);
      p.g.matrix.copy(m);
    }
    this.b1o.g.matrix.copy(Abrk.clone().multiply(Mb1));
    this.b1o.g.visible = S.phi > 0;
    // the hook rides the arm's tip, hanging straight; the load hangs from it until it lands (or is lowered)
    const h0 = new THREE.Vector3().setFromMatrixPosition(P.hook.place).add(off.hook);
    const d = h0.clone().applyMatrix4(Aout).sub(h0);
    const th = this.swing(S.v);
    const top = h0.clone().add(d);
    const sw = T_(top).multiply(new THREE.Matrix4().makeRotationY(th)).multiply(T_(top.clone().negate()));
    P.hook.g.matrix.copy(T_(d).multiply(T_(off.hook)).multiply(P.hook.place)).premultiply(sw);
    const co = off.cargo.clone().add(d);
    this.cargoFree = co.z - S.lower;
    co.z = Math.max(this.cargoFree, -CARGO_Z0 + 4);
    P.cargo.g.matrix.copy(T_(co).multiply(P.cargo.place)).premultiply(sw);
    // the safety line: from the hook's eye down to the lowered load
    this.rope.visible = S.lower > 2;
    if (this.rope.visible) {
      const eye = new THREE.Vector3().setFromMatrixPosition(P.cargo.place).add(off.cargo).add(d);
      this.rope.matrix.compose(eye.clone().add(new THREE.Vector3(0, 0, -S.lower / 2)), new THREE.Quaternion(), new THREE.Vector3(1, 1, S.lower));
    }
    this.root.updateMatrixWorld(true);
  }

  // ================================================================== the camera
  shot(t: number) {
    // three m: x along the arm, y up, z = −CAD y. [azimuth, distance, look x, look y, camera y, lateral shift]
    const S = this.S, T = this.plan.T, H_ = this.plan.hits, HB = T.HB;
    const A0 = [-1.0, 74, 6.6, 9.6, 7.0, -0.4], A1 = [-0.85, 60, 6.2, 6.4, 4.2, -1.0];          // the blueprint → the assembled crane
    const B = [-1.1, 80, 12, 6, 6, 0], B2 = [-1.1, 77, 11.6, 6.2, 6.0, 0], B3 = [-1.1, 86, 14, 5.4, 5.6, 0];  // the full reach (fits 1:200), a slow push
    const CC = [-1.0, 75, 8, 6, 10, 0], CC2 = [-0.97, 72, 8.4, 6.1, 9.6, 0];                      // the second take (the stop)
    const mix = (P: number[], Q: number[], k: number) => P.map((x, i) => lerp(x, Q[i]!, k));
    const path = (v: number) => {
      let q = mix(A0, A1, ease.inOutCubic(prog(v, 2.4, 7.3)));
      q = mix(q, B, ease.inOutCubic(prog(v, 8.8, 12.4)));
      q = mix(q, B2, ease.inOutSine(prog(v, 12.4, T.C)));
      return mix(q, B3, ease.inOutSine(prog(v, T.C + 0.1, T.C + 2.4)));               // the fall: back off, follow the load down
    };
    const v6 = S.D ? mix(CC, CC2, ease.inOutSine(prog(t, T.R1, HB[2]!))) : S.rew > 0 ? mix(path(S.v), CC, ease.inOutCubic(S.rew)) : path(S.v);
    const dr = S.D ? t : S.v;
    const a = v6[0]! + 0.05 * Math.sin(dr * 0.35), r = v6[1]!;                     // a slow drift
    const look = new THREE.Vector3(v6[2]!, v6[3]!, 0);
    const pos = new THREE.Vector3(look.x + Math.sin(a) * r, v6[4]!, Math.cos(a) * r);
    const right = look.clone().sub(pos).normalize().cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(v6[5]!);
    pos.add(right); look.add(right);
    let fov = 30;
    if (CAMQ.length >= 7 && CAMQ.every(Number.isFinite)) { pos.set(CAMQ[0]!, CAMQ[1]!, CAMQ[2]!); look.set(CAMQ[3]!, CAMQ[4]!, CAMQ[5]!); fov = CAMQ[6]!; }
    // the locks, the crack and the landing shake the camera
    const sk = S.rew > 0 ? 0.3 : 1;
    const shake = (tt: number, h: number, k: number, dmp: number) => {
      if (tt <= h) return;
      const e = Math.exp(-(tt - h) * dmp) * k * sk; pos.y += Math.sin((tt - h) * 61) * e; pos.x += Math.sin((tt - h) * 47 + 1) * e * 0.6;
    };
    if (!S.D) {
      for (const [h, k, dmp] of [[H_[1]!, 0.05, 7], [H_[2]!, 0.08, 7], [H_[5]!, 0.05, 7], [H_[6]!, 0.07, 7], [T.C, 0.35, 3.0], [this.tImp, 0.16, 5]] as [number, number, number][]) shake(S.v, h, k, dmp);
      const tr = S.v < T.C ? 0.03 * Math.pow(prog(S.v, 15.9, T.C), 2) : 0;
      pos.y += Math.sin(S.v * 83) * tr; pos.x += Math.sin(S.v * 67 + 2) * tr * 0.7;
    } else { shake(t, HB[0]!, 0.04, 7); shake(t, HB[1]!, 0.06, 7); }
    return { pos, look, fov };
  }

  // ================================================================== render
  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    const t = f.t, H_ = this.plan.hits, T = this.plan.T, HB = T.HB;
    clearRT(renderer, out, [0.0015, 0.0015, 0.0016], 1);
    this.pose(t);
    const S = this.S;

    // ---- the blueprint draw, the scan, the lime edges
    const draw = 1.12 * ease.inOutSine(prog(t, 0.15, 3.05)) - 0.06;
    const scanY = lerp(-0.6, 19.5, ease.inOutSine(prog(t, 2.7, 3.85)));       // m (three y)
    this.scanU.value = scanY;
    this.clipSolid.constant = scanY; this.clipXray.constant = -scanY;
    const solidK = prog(t, 2.7, 3.9);
    const lime = ease.inOutSine(prog(t, 3.0, 4.3));
    const lin = (c: [number, number, number]) => new THREE.Color(...c.map((x) => Math.pow(x / 255, 2.2)) as [number, number, number]);
    const heatL = lin(heatRGB(S.u));
    for (const m of this.lineMats) {
      m.uniforms.uDraw!.value = draw;
      (m.uniforms.uBase!.value as THREE.Color).copy(BONE_L).multiplyScalar(0.42 * (1 - lime)).add(LIME_L.clone().multiplyScalar(0.55 * lime));
      m.uniforms.uK!.value = 1 + 0.5 * pulse(t, H_[1]!, 0.25) + 0.8 * pulse(t, H_[2]!, 0.3);
    }
    for (const m of [this.partLM.boom1, this.partLM.boom2, this.partLM.boom3, this.partLM.boom4, this.partLM.head, this.b1o.lines.material as LineMaterial])
      (m.uniforms.uBase!.value as THREE.Color).lerp(heatL.clone().multiplyScalar(0.9), 0.8 * S.heat);
    for (const n of NAMES) {                                           // the x-ray rim follows the draw, part by part
      const [o0, o1] = DRAW[n];
      ((this.parts[n].xray.material as THREE.ShaderMaterial).uniforms.k!).value = 0.16 * ease.inOutSine(clamp((draw - o0) / (o1 - o0), 0, 1)) * (1 - 0.5 * solidK);
    }
    this.gridMat.uniforms.r!.value = lerp(0, 70, ease.outCubic(prog(t, 0.05, 2.2)));

    // ---- the stress map, the crack
    const crack = S.v > T.C && !S.D ? Math.exp(-(S.v - T.C) * 1.1) : 0;
    const Mi = this.parts.boom1.g.matrixWorld, Mo = this.b1o.g.matrixWorld;
    const setHeat = (U: Heat, M: THREE.Matrix4) => {
      U.uFoot.value.set(0, 0, 0).applyMatrix4(M); U.uAx.value.set(1, 0, 0).transformDirection(M);
      U.uHeat.value = S.heat; U.uU.value = S.u; U.uSweep.value = S.sweep; U.uL.value = (14300 + 3 * Math.max(0, S.e)) / 1000; U.uCrack.value = crack;
      U.uCutP.value.set(XC, 0, 0).applyMatrix4(M); U.uCutN.value.copy(CUTN).transformDirection(M);
    };
    setHeat(this.UIN, Mi); setHeat(this.UOUT, Mo);
    if (S.phi > 0) {
      this.cutIn.setFromNormalAndCoplanarPoint(this.UIN.uCutN.value.clone().negate(), this.UIN.uCutP.value);
      this.cutOut.setFromNormalAndCoplanarPoint(this.UOUT.uCutN.value, this.UOUT.uCutP.value);
    } else this.cutIn.set(new THREE.Vector3(0, 1, 0), 1e6);
    this.debris(S);
    const cw = new THREE.Vector3().setFromMatrixPosition(this.parts.cargo.g.matrixWorld);
    const ki = !S.D && S.v > this.tImp ? 1 - prog(S.v, this.tImp, this.tImp + 1.6) : 0;
    (this.gridMat.uniforms.uImp!.value as THREE.Vector2).set(cw.x, cw.z);
    this.gridMat.uniforms.uImpR!.value = lerp(1.2, 16, ease.outCubic(prog(S.v, this.tImp, this.tImp + 1.6)));
    this.gridMat.uniforms.uImpK!.value = ki;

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
    const k3 = 1 - ease.inOutSine(prog(t, HB[2]! - 0.45, HB[2]! - 0.05));   // the crane is gone before the app opens
    if (k3 > 0) {
      renderer.setRenderTarget(this.rt3); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
      renderer.render(this.s3, cam); renderer.setClearColor(0x000000, 1);
      comp.draw(renderer, this.rt3.texture, out, { premult: false, opacity: k3 });
    }

    const O = this.ov; O.clear();
    this.captions(O.ctx, t);
    this.labels(O.ctx, t);
    this.levNum(O.ctx, t, S);
    this.gauge(O.ctx, t, S);
    this.card(O.ctx, t, S);
    this.endCard(O.ctx, t);
    comp.draw(renderer, O.upload(), out);

    const D = this.plan.duration;
    const bell = S.rew > 0 ? Math.sin(Math.PI * S.rew) : 0;
    const pv = (h: number, w: number) => (S.D ? 0 : pulse(S.v, h, w));
    const zoom = 1 + 0.008 * pv(H_[1]!, 0.15) + 0.014 * pv(H_[2]!, 0.18) + 0.008 * pv(H_[5]!, 0.15) + 0.01 * pv(H_[6]!, 0.15) + 0.03 * pv(T.C, 0.25)
      + 0.012 * pv(this.tImp, 0.2) + 0.03 * bell + 0.008 * pulse(t, HB[0]!, 0.15) + 0.012 * pulse(t, HB[1]!, 0.18) + 0.01 * pulse(t, HB[2]!, 0.18) + 0.012 * pulse(t, HB[3]!, 0.2);
    const fade = Math.max(1 - ease.outCubic(prog(t, 0, 0.5)), ease.inCubic(prog(t, D - 0.45, D)));
    return { flat: 0, bloom: 0.5, bloomThreshold: 0.7, bloomRadius: 0.75, halation: 0.03, ca: 0.15 + 1.1 * bell + 0.5 * pv(T.C, 0.4), grain: 0.012 + 0.025 * bell,
      vignette: 0.4 + 0.15 * bell, zoom, flash: 0, fade, punch: 0 };
  }

  /** the crack's sparks and shards: thrown from the crack's rim at T.C, in slowed time (pure: story time) */
  debris(S: St) {
    const C = this.plan.T.C;
    const on = !S.D && S.v > C;
    this.sparks.visible = this.shards.visible = on;
    if (!on) return;
    const tau = (S.v - C) * 0.45, G = 9810;
    const Mb = this.parts.boom1.g.matrix;                                         // CAD world (the stub stays)
    const nW = CUTN.clone().transformDirection(Mb), up = new THREE.Vector3(0, 0, 1);
    const rim = (i: number, sd: number) => {
      const side = Math.floor(hash(i, sd) * 4), q = hash(i, sd + 1) * 2 - 1;
      const y = side < 2 ? q * 410 : side === 2 ? -410 : 410, z = side === 0 ? 500 : side === 1 ? -500 : q * 500;
      const p = new THREE.Vector3(XC - z * Math.tan(0.26), y, z).applyMatrix4(Mb);
      const out = new THREE.Vector3(0, y, z).normalize().transformDirection(Mb);
      return { p, out };
    };
    const g = this.sparks.geometry, P = g.getAttribute('position') as THREE.BufferAttribute, A = g.getAttribute('a') as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      const { p, out } = rim(i, 11);
      const dir = out.clone().multiplyScalar(0.9).addScaledVector(nW, (hash(i, 14) - 0.35) * 1.4).addScaledVector(up, 0.5 + hash(i, 15) * 0.8)
        .add(new THREE.Vector3(hash(i, 16) - 0.5, hash(i, 17) - 0.5, hash(i, 18) - 0.5).multiplyScalar(0.8)).normalize();
      const sp = 2500 + 6000 * hash(i, 19), ti = tau - 0.18 * hash(i, 20), L = 0.35 + 0.85 * hash(i, 21);
      const x = p.addScaledVector(dir, sp * Math.max(0, ti)); x.z -= 0.5 * G * Math.max(0, ti) ** 2;
      P.setXYZ(i, x.x, x.y, Math.max(8, x.z));
      A.setX(i, ti > 0 && ti < L ? Math.pow(1 - ti / L, 1.3) : 0);
    }
    P.needsUpdate = true; A.needsUpdate = true;
    const o = new THREE.Object3D();
    for (let i = 0; i < this.shards.count; i++) {
      const { p, out } = rim(i, 31);
      const dir = out.clone().addScaledVector(nW, (hash(i, 34) - 0.4) * 1.2).addScaledVector(up, 0.3 + hash(i, 35) * 0.9).normalize();
      const sp = 1200 + 3200 * hash(i, 36), sz = new THREE.Vector3(40 + 120 * hash(i, 37), 20 + 50 * hash(i, 38), 30 + 90 * hash(i, 39));
      const vz = dir.z * sp, z0 = p.z - sz.y;                                   // lands when z = half its size
      const tl = (vz + Math.sqrt(vz * vz + 2 * G * Math.max(1, z0))) / G;
      const ti = Math.min(Math.max(0, tau - 0.05 * hash(i, 40)), tl);
      o.position.copy(p).addScaledVector(dir, sp * ti); o.position.z -= 0.5 * G * ti * ti; o.position.z = Math.max(sz.y / 2, o.position.z);
      o.rotation.set(hash(i, 41) * 9 + ti * (4 + 8 * hash(i, 42)), hash(i, 43) * 9 + ti * 6 * hash(i, 44), ti * 5 * hash(i, 45));
      o.scale.copy(sz); o.updateMatrix(); this.shards.setMatrixAt(i, o.matrix);
    }
    this.shards.instanceMatrix.needsUpdate = true;
  }

  // ================================================================== type
  /** a line whose words rise in one by one (blur → sharp) */
  rise(c: CanvasRenderingContext2D, s: string, cx: number, cy: number, t: number, t0: number, size: number, wt: number, col: string, alpha = 1) {
    const ws = s.split(' ');
    const fnt = (w: string) => (/^[\d.,:%]+$/.test(w) ? font(NF(wt), Math.round(size * 0.9)) : font(DF(wt), size));
    c.save(); c.direction = AR ? 'rtl' : 'ltr'; c.textBaseline = 'middle'; c.textAlign = 'left';
    const measure = () => ws.map((w) => { c.font = fnt(w); return c.measureText(w).width; });
    let wd = measure(), sp = size * 0.28;
    let tot = wd.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
    if (tot > 960) { size = Math.floor((size * 960) / tot); wd = measure(); sp = size * 0.28; tot = wd.reduce((a, b) => a + b, 0) + sp * (ws.length - 1); }
    let x = AR ? cx + tot / 2 : cx - tot / 2;
    ws.forEach((w, i) => {
      if (AR) x -= wd[i]!;
      const k = prog(t, t0 + i * 0.08, t0 + i * 0.08 + 0.45);
      if (k > 0) {
        const e = ease.outCubic(k);
        c.save(); c.globalAlpha = e * alpha;
        if (k < 1) c.filter = `blur(${(1 - e) * 10}px)`;
        c.fillStyle = col; c.font = fnt(w); c.fillText(w, x, cy + (1 - e) * 24);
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
    const kOut = 1 - ease.inOutSine(prog(t, 8.3, 8.75));
    if (kOut <= 0) return;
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
      c.fillStyle = LIME; c.globalAlpha = kLine * kOut;
      c.beginPath(); c.arc(A.x, A.y, 7, 0, Math.PI * 2); c.fill();
      c.strokeStyle = LIME; c.lineWidth = 2; c.globalAlpha = kLine * kOut * (0.6 * (1 - prog(t, t0, t0 + 0.8)));
      c.beginPath(); c.arc(A.x, A.y, 7 + 30 * ease.outCubic(prog(t, t0, t0 + 0.8)), 0, Math.PI * 2); c.stroke();
      // the leader: from the dot to the pill
      c.globalAlpha = 0.9 * kOut; c.strokeStyle = 'rgba(146,199,32,0.85)'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(lerp(A.x, ex, kLine), lerp(A.y, ey, kLine)); c.stroke();
      if (kPill > 0) {
        c.font = font(DF(720), 50); c.direction = AR ? 'rtl' : 'ltr';
        const tw = c.measureText(txt).width, ph = 92, pw = tw + 84;
        const px = ex - pw / 2, py = ey - ph / 2 + (dy > 0 ? ph / 2 : -ph / 2);
        c.globalAlpha = kPill * kOut;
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

  /** «الرافعة 1:10 / 1:50 / 1:200» at the top, coloured by the stress (story time: it runs back with the rewind) */
  levNum(c: CanvasRenderingContext2D, t: number, S: St) {
    const H_ = this.plan.hits, T = this.plan.T, v = S.v;
    let k = ease.outCubic(prog(v, H_[4]!, H_[4]! + 0.35)) * (1 - ease.inCubic(prog(v, H_[7]! - 0.45, H_[7]! - 0.12)));
    if (S.D) k *= 1 - prog(t, T.R1 + 0.15, T.R1 + 0.45);
    if (v > T.C) k *= 1 - prog(v, T.C, T.C + 0.2);
    if (k <= 0) return;
    const L = v < H_[5]! ? 10 : v < H_[6]! ? 50 : 200;
    const h0 = v < H_[5]! ? H_[4]! : v < H_[6]! ? H_[5]! : H_[6]!;
    const kk = ease.outCubic(prog(v, h0, h0 + 0.3));
    c.save(); c.globalAlpha = k;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = AR ? 'rtl' : 'ltr';
    c.font = font(DF(700), 46); c.fillStyle = TXT2; c.fillText(this.plan.labels.lev!, W / 2, 236);
    c.direction = 'ltr'; c.font = font(NF(800), 150);
    c.globalAlpha = k * kk; if (kk < 1) c.filter = `blur(${(1 - kk) * 10}px)`;
    c.fillStyle = css(heatRGB(S.u)); c.fillText(`1:${L}`, W / 2, 352 + (1 - kk) * 26);
    c.restore();
  }

  /** the stress gauge (the real test's utilisation, %), and in the second take the stop on it */
  gauge(c: CanvasRenderingContext2D, t: number, S: St) {
    const H_ = this.plan.hits, T = this.plan.T, HB = T.HB, Lb = this.plan.labels;
    const k = S.D ? 1 - ease.inOutSine(prog(t, HB[2]! - 0.45, HB[2]! - 0.05)) : ease.outCubic(prog(S.v, H_[4]!, H_[4]! + 0.45));
    if (k <= 0) return;
    const x0 = 150, x1 = 930, y = 1490, L = x1 - x0, UM = 2.3;
    const gu = this.gaugeU(S), col = heatRGB(gu);
    const X = (u: number) => (AR ? x1 - L * clamp(u / UM, 0, 1) : x0 + L * clamp(u / UM, 0, 1));
    c.save(); c.globalAlpha = k;
    c.fillStyle = '#161816'; c.beginPath(); c.roundRect(x0, y - 11, L, 22, 11); c.fill();
    c.fillStyle = '#2C302C';
    for (const u of [0.5, 1, 1.5, 2]) c.fillRect(X(u) - 1, y - 11, 2, 22);
    const xf = X(gu), xe = AR ? x1 : x0, fw = Math.max(22, Math.abs(xe - xf));
    c.save(); c.shadowColor = css(col, 0.8); c.shadowBlur = 22; c.fillStyle = css(col);
    c.beginPath(); c.roundRect(AR ? x1 - fw : x0, y - 11, fw, 22, 11); c.fill(); c.restore();
    c.textBaseline = 'middle'; c.direction = AR ? 'rtl' : 'ltr';
    c.font = font(DF(700), 44); c.fillStyle = TXT2; c.textAlign = AR ? 'right' : 'left'; c.fillText(Lb.gauge!, AR ? x1 : x0, y - 58);
    c.direction = 'ltr'; c.font = font(NF(700), 44); c.fillStyle = css(col); c.textAlign = AR ? 'left' : 'right';
    c.fillText(`${Math.round(gu * 100)}%`, AR ? x0 : x1, y - 58);
    if (S.D) {
      const kd = ease.outBack(prog(t, HB[0]! - 0.22, HB[0]!)), xs = X(U_SL);
      if (kd > 0) {
        const dy = (1 - kd) * -90;
        c.globalAlpha = k * clamp(prog(t, HB[0]! - 0.22, HB[0]! - 0.1));
        c.strokeStyle = LIME; c.lineWidth = 5; c.setLineDash([10, 7]);
        c.beginPath(); c.moveTo(xs, y - 34 + dy); c.lineTo(xs, y + 34 + dy); c.stroke(); c.setLineDash([]);
        const kp = ease.outCubic(prog(t, HB[0]!, HB[0]! + 0.35));
        if (kp > 0) {
          c.font = font(DF(720), 44); c.direction = AR ? 'rtl' : 'ltr';
          const tw = c.measureText(Lb.sl!).width, pw = tw + 64, ph = 76, px = clamp(xs - pw / 2, 40, W - 40 - pw), py = y + 44;
          c.globalAlpha = k * kp;
          c.fillStyle = '#0D0E0D'; c.beginPath(); c.roundRect(px, py, pw, ph, ph / 2); c.fill();
          c.strokeStyle = 'rgba(146,199,32,0.8)'; c.lineWidth = 2; c.stroke();
          c.fillStyle = TXT; c.textAlign = 'center'; c.fillText(Lb.sl!, px + pw / 2, py + ph / 2 + 3);
        }
        if (t > HB[1]!) {                                                 // the valve fires
          const kr = prog(t, HB[1]!, HB[1]! + 0.7);
          c.globalAlpha = k * (1 - kr); c.strokeStyle = LIME; c.lineWidth = 3;
          c.beginPath(); c.arc(xs, y, 16 + 70 * ease.outCubic(kr), 0, Math.PI * 2); c.stroke();
        }
      }
    }
    c.restore();
  }

  /** the stop becomes the app's SL line: a real capture of the VEXODA app opens from that line */
  card(c: CanvasRenderingContext2D, t: number, S: St) {
    const HB = this.plan.T.HB;
    if (!S.D) return;
    const k = ease.outCubic(prog(t, HB[2]! + 0.1, HB[2]! + 0.6)), ko = ease.inOutCubic(prog(t, HB[3]! - 0.32, HB[3]!));
    const kl = ease.outCubic(prog(t, HB[2]! - 0.05, HB[2]! + 0.25));
    if (kl <= 0 || ko >= 1) return;
    const cfg = this.plan.lang === 'en' ? AR_CAP.en : AR_CAP.ar;
    const cw = 640, sc = cw / 1170, ch = (cfg.sy1 - cfg.sy0) * sc, x0 = (W - cw) / 2, y0 = 488;
    const yl = y0 + (cfg.sl[1]! - cfg.sy0) * sc, xl = x0 + cfg.sl[0]! * sc;
    const open = k * (1 - ko);
    c.save();
    // the line it opens from
    const la = kl * (1 - open) * (1 - ko);
    if (la > 0.01) {
      const lw = (cw + 80) * kl;
      c.globalAlpha = la; c.strokeStyle = LIME; c.lineWidth = 5; c.setLineDash([18, 12]);
      c.beginPath(); c.moveTo(W / 2 - lw / 2, yl); c.lineTo(W / 2 + lw / 2, yl); c.stroke(); c.setLineDash([]);
    }
    const top = lerp(yl, y0, open), bot = lerp(yl, y0 + ch, open);
    if (bot - top > 2) {
      c.globalAlpha = 1;
      c.save(); c.beginPath(); c.roundRect(x0, top, cw, bot - top, 36); c.clip();
      c.fillStyle = '#000'; c.fillRect(x0, top, cw, bot - top);
      c.drawImage(this.cap, 0, cfg.sy0, 1170, cfg.sy1 - cfg.sy0, x0, y0, cw, ch);
      c.restore();
      c.strokeStyle = 'rgba(146,199,32,0.85)'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x0, top, cw, bot - top, 36); c.stroke();
    }
    // the SL tag rings, twice
    const tw = 422 * sc + 26, th = 82 * sc + 22;
    for (const t0 of [HB[2]! + 0.6, HB[2]! + 1.35]) {
      const kr = prog(t, t0, t0 + 0.75);
      if (kr <= 0 || kr >= 1) continue;
      const g = 1 + 0.35 * ease.outCubic(kr);
      c.globalAlpha = (1 - kr) * (1 - ko); c.strokeStyle = LIME; c.lineWidth = 4;
      c.beginPath(); c.roundRect(xl - (tw * g) / 2, yl - (th * g) / 2, tw * g, th * g, (th * g) / 2); c.stroke();
    }
    const ks = prog(t, HB[2]! + 0.6, HB[2]! + 0.9) * (1 - ko);
    if (ks > 0) { c.globalAlpha = ks; c.strokeStyle = LIME; c.lineWidth = 4; c.beginPath(); c.roundRect(xl - tw / 2, yl - th / 2, tw, th, th / 2); c.stroke(); }
    c.restore();
  }

  /** the lockup and the risk line */
  endCard(c: CanvasRenderingContext2D, t: number) {
    const HB = this.plan.T.HB, Lb = this.plan.labels;
    const k = ease.outCubic(prog(t, HB[3]!, HB[3]! + 0.6));
    if (k <= 0) return;
    const w = 600, sc = lerp(0.92, 1, k);
    c.save(); c.translate(W / 2, 900); c.scale(sc, sc); c.translate(-w / 2, (-w * this.logo.H) / this.logo.W / 2);
    if (k < 1) c.filter = `blur(${(1 - k) * 12}px)`;
    drawLockup(c, this.logo, w, { alpha: k, vCol: LIME, lCol: TXT }); c.restore();
    this.rise(c, Lb.risk!, W / 2, 1196, t, HB[4]!, 30, 500, TXT2);
  }
}
