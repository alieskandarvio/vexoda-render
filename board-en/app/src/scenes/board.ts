// «الرقعة» — THE BOARD (Ali 12-06): the knight against the die. A glossy black board in a dark studio; on every round the die is
// thrown (chance: a random face, a red flash, a stray mark), then the knight makes one L-move (the plan): the square it lands on
// lights lime and one of our own reels rises out of it as a glass card, playing (the lesson we already taught). Six moves; the
// camera cranes up and the knight's lime trail turns out to be the V of VEXODA, the die's marks are scattered noise and the die
// rolls off the edge. A beat of silence; the hit: the trail becomes the logo. «السوقُ ليس نردًا.»
// The knight's squares (file, rank): (0,7)→(1,5)→(2,3)→(3,1)→(4,3)→(5,5)→(6,7): every step a legal knight move, together a V.
//
// Timing: data/plan.json (analysis/plan.py: the voice lines on the music's beat grid) — every event below is read from it.
// Subtitles: data/lyrics.json (word timings of the voice).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { Layer2D, W, H, clearRT, makeRT } from '../engine/gl';
import { clamp, ease, lerp, prog, pulse } from '../engine/util';
import { font } from '../engine/type';
import { clip as getClip, type Clip } from '../engine/footage';
import { loadLogo, drawLockup, type Logo } from './_vx';

const TXT = '#F3F1EC', TXT2 = '#BDB9AF', LIME = '#92C720', RED = '#E2453C';
const LIME_L = new THREE.Color(0.287, 0.571, 0.0144);           // #92c720 in linear
const RED_L = new THREE.Color(0.78, 0.035, 0.05);
const SQ = 1;                                                      // one square = 1 world unit
const PATH: [number, number][] = [[0, 7], [1, 5], [2, 3], [3, 1], [4, 3], [5, 5], [6, 7]];  // seen from above (far ranks at the top) = a V
/** the die's squares: the hook, then one per round (never on the knight's path) — the payoff rolls it off the edge */
const DIE_SQ: [number, number][] = [[5, 2], [3, 5], [6, 1], [5, 3], [1, 2], [2, 5], [6, 4]];
const DIE_FACE = [3, 5, 2, 6, 1, 4, 6];                            // the face it shows each time (chance)
/** world centre of square (file, rank): files along x, ranks along -z (rank 0 nearest the camera) */
const sqPos = (f: number, r: number) => new THREE.Vector3((f - 3.5) * SQ, 0, (3.5 - r) * SQ);
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** the cards: our reels (footage/clips.json), in round order; light = a bright (paper) reel, shown a little darker */
const MEM: { id: string; light: boolean }[] = [
  { id: 'aiflow', light: false }, { id: 'hesit', light: true }, { id: 'ctx', light: false },
  { id: 'goldwhy', light: true }, { id: 'plan', light: true }, { id: 'acad', light: true },
];
const CH = 2.7, CW = CH * 9 / 16, CR = 0.09, CT = 0.035;
const DS = 0.6, DR = 0.085;                                         // die size, corner radius

interface Round { k: number; t0: number; die: [number, number]; jump: [number, number]; land: number; line: number; lineEnd: number; end: number }
interface Plan {
  D: number; drop: number; hook: { l0: number; l1: number }; rounds: Round[];
  payoff: { P: number; l8: number; l9: number; top: number; dieFall: [number, number]; silence: number; hit: number; l10: number; l11: number };
}

// ------------------------------------------------------------------ shaders
/** The board: two near-blacks, a hairline grid, lit squares (lime from within), red marks of the die, ripples, a lacquer sheen. */
const BOARD_V = /* glsl */ `
varying vec2 vUv; varying vec3 vWP;
void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const BOARD_F = /* glsl */ `
uniform float lit[64]; uniform float mark[64]; uniform vec3 lime, red, camPos; uniform float reflK, gridK, bk;
uniform vec4 ringA, ringB;   // x, z, radius, strength (lime: the knight lands · red: the die lands)
varying vec2 vUv; varying vec3 vWP;
void main() {
  vec2 g = vUv * 8.0; vec2 id = floor(g); vec2 f = fract(g);
  int k = int(id.y) * 8 + int(id.x);
  float chk = mod(id.x + id.y, 2.0);
  vec3 c = mix(vec3(0.0016), vec3(0.0046), chk);
  vec2 e = min(f, 1.0 - f); vec2 fw = fwidth(g);
  float line = 1.0 - smoothstep(0.0, 1.2 * max(fw.x, fw.y), min(e.x, e.y));
  c += vec3(0.010, 0.012, 0.009) * line * gridK;
  float L = lit[k];
  float rim = exp(-min(e.x, e.y) * 26.0);
  float fill = smoothstep(0.5, 0.0, max(abs(f.x - 0.5), abs(f.y - 0.5)) - 0.12);
  c += lime * L * (0.32 * fill + 2.2 * rim);
  float M = mark[k];
  float d = length(f - 0.5);
  c += red * M * (exp(-d * d * 30.0) * 0.9 + rim * 0.5);
  // ripples across the lacquer
  float ra = length(vWP.xz - ringA.xy); c += lime * ringA.w * exp(-pow((ra - ringA.z) * 9.0, 2.0)) * 1.4;
  float rb = length(vWP.xz - ringB.xy); c += red * ringB.w * exp(-pow((rb - ringB.z) * 9.0, 2.0)) * 1.1;
  vec3 V = normalize(camPos - vWP);
  float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
  c += vec3(0.006) * fr;
  gl_FragColor = vec4(c * bk, reflK);
}`;

/** The memory card: one of our reels on a glass slab; it rises out of the board (nothing below the top is drawn), and its mirror. */
const CARD_V = /* glsl */ `
varying vec3 vP; varying vec3 vN; varying vec3 vWN; varying vec3 vWP;
void main() { vP = position; vN = normal; vWN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const CARD_F = /* glsl */ `
uniform sampler2D map; uniform vec2 size; uniform float rad, gain, opacity, edge, mirror; uniform vec3 camPos, lime;
varying vec3 vP; varying vec3 vN; varying vec3 vWN; varying vec3 vWP;
float sdRR(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  if (mirror < 0.5 && vWP.y < 0.0) discard;
  if (mirror > 0.5 && vWP.y > 0.0) discard;
  vec3 V = normalize(camPos - vWP); vec3 N = normalize(vWN); float ndv = abs(dot(N, V));
  float d = sdRR(vP.xy, size * 0.5, rad) / size.y * 1000.0;
  vec3 c;
  if (vN.z > 0.5) {
    vec2 uv = vP.xy / size + 0.5;
    c = texture2D(map, uv).rgb * gain;
    float band = (vP.x * 0.55 + vP.y) / size.y;
    c += vec3(exp(-pow((fract(band * 0.5 + 0.2) - 0.5) * 7.0, 2.0)) * 0.05) * (0.4 + 0.6 * (1.0 - ndv));
    c += lime * edge * (exp(d / 1.6) * 2.4 + exp(d / 12.0) * 0.12);
  } else if (vN.z < -0.5) {
    c = vec3(0.008) + lime * edge * exp(d / 1.6) * 1.2;
  } else {
    c = vec3(0.10) * (0.25 + 0.75 * pow(1.0 - ndv, 1.5)) + lime * 0.06 * edge;
  }
  float o = opacity;
  if (mirror > 0.5) o *= exp(vWP.y * 1.5);
  gl_FragColor = vec4(c * o, o);
}`;

type Piece = { g: THREE.Group; mirror: THREE.Group; shadow: THREE.Mesh };
type Card = { g: THREE.Group; m: THREE.Group; mat: THREE.ShaderMaterial; mmat: THREE.ShaderMaterial; still: THREE.Texture };

/** the cover (render with QS=cover=1): the knight and the die face to face; numbers overridable as cv=a,b,… for framing */
const QP = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(); } })();
const COVER = QP.get('cover');
const CVD = [-1.15, 1.25, 0.95, 0.55, 0.25, 0.9, 7.6, -0.05, 0.62, 0.45, 24, 0.5, 0.7, 0.35];
const CV = (() => { const v = (QP.get('cv') || '').split(',').map(Number); return CVD.map((d, i) => (Number.isFinite(v[i]) && QP.get('cv') ? v[i]! : d)); })();
// CV: 0 knight yaw · 1-3 die centre x,y,z · 4-6 camera x,y,z · 7-9 look x,y,z · 10 fov · 11-13 die euler x,y,z

export default class Board extends Scene {
  ui = new Layer2D();
  ov = new Layer2D();
  logo!: Logo;
  vBox = { x0: 0, x1: 0, y0: 0, y1: 0 };
  rt3 = makeRT(W, H, { samples: 4 });
  s3 = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 400);
  plan!: Plan;
  boardMat!: THREE.ShaderMaterial;
  knight!: Piece;
  die!: Piece;
  lacq!: THREE.MeshPhysicalMaterial;
  rim!: THREE.DirectionalLight;
  key!: THREE.DirectionalLight;
  glow!: THREE.PointLight;
  cards: Card[] = [];
  C: Record<string, Clip> = {};
  mirrorMats: THREE.Material[] = [];
  trailMat!: THREE.ShaderMaterial;
  faceQ: THREE.Quaternion[] = [];

  override async init() {
    this.plan = await (await fetch('data/plan.json')).json() as Plan;
    this.logo = await loadLogo();
    { const vx = this.logo.vStrokes.flat(); this.vBox = { x0: Math.min(...vx.map((p) => p.x)), x1: Math.max(...vx.map((p) => p.x)), y0: Math.min(...vx.map((p) => p.y)), y1: Math.max(...vx.map((p) => p.y)) }; }
    for (const m of MEM) this.C[m.id] = await getClip(m.id);
    const { renderer } = this.ctx;

    // ---------------------------------------------------------------- the studio (environment for the lacquer reflections)
    const env = new THREE.Scene();
    env.background = new THREE.Color(0, 0, 0);
    const box = (w: number, h: number, col: THREE.Color, k: number, pos: [number, number, number], look: [number, number, number]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...pos); m.lookAt(...look); env.add(m);
    };
    box(14, 5, new THREE.Color(1, 1, 1), 2.6, [0, 12, 3], [0, 0, 0]);          // the overhead softbox
    box(1.1, 9, new THREE.Color(1, 1, 1), 3.2, [-9, 4, 2], [0, 1, 0]);         // a tall strip, left
    box(0.5, 9, LIME_L, 9.0, [8, 3, -6], [0, 1, 0]);                            // the lime strip, behind-right (the lime edge)
    box(0.35, 7, LIME_L, 6.0, [-6, 2, -9], [0, 1, 0]);                          // a second lime strip, behind-left
    box(6, 1.2, new THREE.Color(1, 1, 1), 0.6, [0, 1.2, 12], [0, 1, 0]);       // a low fill from the camera side
    const pm = new THREE.PMREMGenerator(renderer);
    const envTex = pm.fromScene(env, 0.02).texture; pm.dispose();

    this.s3.add(new THREE.AmbientLight(0xffffff, 0.02));
    this.key = new THREE.DirectionalLight(0xffffff, 1.6); this.key.position.set(-4, 9, 5); this.s3.add(this.key);
    this.rim = new THREE.DirectionalLight(new THREE.Color().copy(LIME_L).multiplyScalar(3.2), 2.2); this.rim.position.set(6, 3, -7); this.s3.add(this.rim);
    this.glow = new THREE.PointLight(0xffffff, 0, 4.5, 2); this.s3.add(this.glow);      // the rising card's light on the pieces

    // ---------------------------------------------------------------- the board
    this.boardMat = new THREE.ShaderMaterial({
      vertexShader: BOARD_V, fragmentShader: BOARD_F, transparent: true, depthWrite: true,
      uniforms: { lit: { value: new Array(64).fill(0) }, mark: { value: new Array(64).fill(0) }, lime: { value: LIME_L }, red: { value: RED_L },
        camPos: { value: new THREE.Vector3() }, reflK: { value: 0.8 }, gridK: { value: 1 }, bk: { value: 1 },
        ringA: { value: new THREE.Vector4(0, 0, 0, 0) }, ringB: { value: new THREE.Vector4(0, 0, 0, 0) } },
      extensions: { derivatives: true } as any,
    });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(8 * SQ, 8 * SQ), this.boardMat);
    top.rotation.x = -Math.PI / 2; top.renderOrder = 2; this.s3.add(top);
    const frameMat = new THREE.MeshPhysicalMaterial({ color: 0x030303, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06, envMap: envTex, envMapIntensity: 1.0 });
    {
      const o = 4.35 * SQ, i = 4.0 * SQ, rr = 0.08;
      const sh = new THREE.Shape();
      sh.moveTo(-o + rr, -o); sh.lineTo(o - rr, -o); sh.quadraticCurveTo(o, -o, o, -o + rr); sh.lineTo(o, o - rr); sh.quadraticCurveTo(o, o, o - rr, o);
      sh.lineTo(-o + rr, o); sh.quadraticCurveTo(-o, o, -o, o - rr); sh.lineTo(-o, -o + rr); sh.quadraticCurveTo(-o, -o, -o + rr, -o);
      const hole = new THREE.Path(); hole.moveTo(-i, -i); hole.lineTo(-i, i); hole.lineTo(i, i); hole.lineTo(i, -i); hole.lineTo(-i, -i); sh.holes.push(hole);
      const rg = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 8 });
      rg.rotateX(-Math.PI / 2); rg.translate(0, -0.325, 0);           // top face at −0.005 (+ the bevel)
      const fr = new THREE.Mesh(rg, frameMat); fr.renderOrder = 0; this.s3.add(fr);
    }
    const edgeLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-4.06, 4.06], [4.06, 4.06], [4.06, -4.06], [-4.06, -4.06]].map(([x, z]) => new THREE.Vector3(x!, 0.004, z!))),
      new THREE.LineBasicMaterial({ color: LIME_L.clone().multiplyScalar(1.6) }));
    this.s3.add(edgeLine);

    // ---------------------------------------------------------------- the knight (Poly Haven «Chess Set», CC0) in our lacquer
    const gl = await new GLTFLoader().loadAsync('models/chess/pieces_black.gltf');
    const src = gl.scene.getObjectByName('piece_knight_black_01') as THREE.Mesh;
    const nrm = (src.material as THREE.MeshStandardMaterial).normalMap;
    this.lacq = new THREE.MeshPhysicalMaterial({
      color: 0x040404, roughness: 0.26, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, normalMap: nrm, normalScale: new THREE.Vector2(0.7, 0.7),
      envMap: envTex, envMapIntensity: 1.25, sheen: 0, specularIntensity: 1,
    });
    const k = SQ / 0.058;                                          // the set's square is 58 mm
    const geo = (src.geometry as THREE.BufferGeometry).clone(); geo.scale(k, k, k);
    this.knight = this.piece(new THREE.Mesh(geo, this.lacq), 0.62);
    // ---------------------------------------------------------------- the die: a lacquered cube, ivory pips
    const dieG = new THREE.Group();
    const dieMat = new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, envMap: envTex, envMapIntensity: 1.2 });
    dieG.add(new THREE.Mesh(new RoundedBoxGeometry(DS, DS, DS, 6, DR), dieMat));
    const pipMat = new THREE.MeshPhysicalMaterial({ color: 0xe9e6de, emissive: 0x2a2926, roughness: 0.4, clearcoat: 0.5, envMap: envTex, envMapIntensity: 0.5, side: THREE.DoubleSide });
    const pipG = new THREE.CircleGeometry(0.056, 32);
    const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, number][] = [   // normal, u, v, count (opposite faces sum to 7)
      [V3(0, 1, 0), V3(1, 0, 0), V3(0, 0, 1), 1], [V3(0, -1, 0), V3(1, 0, 0), V3(0, 0, 1), 6],
      [V3(1, 0, 0), V3(0, 0, 1), V3(0, 1, 0), 2], [V3(-1, 0, 0), V3(0, 0, 1), V3(0, 1, 0), 5],
      [V3(0, 0, 1), V3(1, 0, 0), V3(0, 1, 0), 3], [V3(0, 0, -1), V3(1, 0, 0), V3(0, 1, 0), 4],
    ];
    const P: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
      5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
    for (const [n, u, v, cnt] of faces) {
      for (const [a, b] of P[cnt]!) {
        const p = new THREE.Mesh(pipG, pipMat);
        p.position.copy(n.clone().multiplyScalar(DS / 2 + 0.0015)).add(u.clone().multiplyScalar(a * 0.155)).add(v.clone().multiplyScalar(b * 0.155));
        p.lookAt(p.position.clone().add(n));
        dieG.add(p);
      }
      this.faceQ[cnt] = new THREE.Quaternion().setFromUnitVectors(n, V3(0, 1, 0));   // that face up
    }
    this.die = this.piece(dieG, 0.52);

    // ---------------------------------------------------------------- the knight's trail: a lime ribbon through the square centres
    {
      const pts = PATH.map(([pf, pr]) => sqPos(pf, pr));
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      const wdt = 0.075; let acc = 0;
      const total = pts.slice(1).reduce((a, p, i) => a + p.distanceTo(pts[i]!), 0);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
        const dir = b.clone().sub(a).normalize(); const nrm2 = new THREE.Vector3(-dir.z, 0, dir.x);
        if (i > 0) acc += pts[i]!.distanceTo(pts[i - 1]!);
        let m = nrm2.clone();
        if (i > 0 && i < pts.length - 1) {
          const d0 = pts[i]!.clone().sub(pts[i - 1]!).normalize(), d1 = pts[i + 1]!.clone().sub(pts[i]!).normalize();
          const n0 = new THREE.Vector3(-d0.z, 0, d0.x), n1 = new THREE.Vector3(-d1.z, 0, d1.x);
          m = n0.clone().add(n1).normalize(); m.multiplyScalar(1 / Math.max(0.3, m.dot(n0)));
        }
        for (const sd of [-1, 1]) { const q = pts[i]!.clone().addScaledVector(m, sd * wdt); pos.push(q.x, 0.012, q.z); uv.push(acc / total, (sd + 1) / 2); }
        if (i > 0) { const o = (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      }
      const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx);
      this.trailMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { lime: { value: LIME_L }, head: { value: 0 }, k: { value: 1 }, sweep: { value: -1 }, sk: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 lime; uniform float head, k, sweep, sk; varying vec2 vUv;
          void main(){ float x = abs(vUv.y - 0.5) * 2.0; float core = exp(-x*x*9.0);
            float on = smoothstep(head, head - 0.004, vUv.x);
            float tip = exp(-pow((vUv.x - head) * 60.0, 2.0)) * 2.5 * step(0.001, head) * step(head, 0.999);
            float sw = exp(-pow((vUv.x - sweep) * 14.0, 2.0)) * sk;
            gl_FragColor = vec4(lime * (core * (3.2 + sw * 6.0) + 0.25) * (on + tip) * k, 1.0); }` });
      const trail = new THREE.Mesh(tg, this.trailMat); trail.renderOrder = 4; this.s3.add(trail);
    }

    // ---------------------------------------------------------------- the memory cards (our reels) and their reflections
    const shp = new THREE.Shape(); const w2 = CW / 2, h2 = CH / 2, r = CR;
    shp.moveTo(-w2 + r, -h2); shp.lineTo(w2 - r, -h2); shp.quadraticCurveTo(w2, -h2, w2, -h2 + r); shp.lineTo(w2, h2 - r); shp.quadraticCurveTo(w2, h2, w2 - r, h2);
    shp.lineTo(-w2 + r, h2); shp.quadraticCurveTo(-w2, h2, -w2, h2 - r); shp.lineTo(-w2, -h2 + r); shp.quadraticCurveTo(-w2, -h2, -w2 + r, -h2);
    const cgeo = new THREE.ExtrudeGeometry(shp, { depth: CT, bevelEnabled: false, curveSegments: 12 }); cgeo.translate(0, 0, -CT / 2);
    for (const m of MEM) {
      const still = await new THREE.TextureLoader().loadAsync(`img/mem/${m.id}.jpg`); still.colorSpace = THREE.SRGBColorSpace; still.anisotropy = 8;
      const mk = (mirror: number) => new THREE.ShaderMaterial({ vertexShader: CARD_V, fragmentShader: CARD_F, transparent: true, premultipliedAlpha: true, depthWrite: mirror < 0.5,
        uniforms: { map: { value: still }, size: { value: new THREE.Vector2(CW, CH) }, rad: { value: CR }, gain: { value: m.light ? 0.74 : 1.0 }, opacity: { value: 1 }, edge: { value: 1 },
          mirror: { value: mirror }, camPos: { value: new THREE.Vector3() }, lime: { value: LIME_L } } });
      const mat = mk(0), mmat = mk(1);
      const g = new THREE.Group(); g.add(new THREE.Mesh(cgeo, mat)); g.visible = false; g.renderOrder = 5; this.s3.add(g);
      const mg = new THREE.Group(); mg.add(new THREE.Mesh(cgeo, mmat)); mg.visible = false; mg.renderOrder = 1; this.s3.add(mg);
      this.cards.push({ g, m: mg, mat, mmat, still });
    }
  }

  /** A piece with its reflection (a mirrored copy under the translucent board top, fading with depth) and a soft contact shadow. */
  piece(obj: THREE.Object3D, shadowR: number): Piece {
    const g = new THREE.Group(); g.add(obj); this.s3.add(g);
    const mobj = obj.clone(true);
    mobj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        const mm = (m.material as THREE.Material).clone() as THREE.MeshPhysicalMaterial;
        mm.onBeforeCompile = (s) => {
          s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWy;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvWy = (modelMatrix * vec4(transformed, 1.0)).y;');
          s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWy;')
            .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb *= exp(vWy * 1.9);');
        };
        mm.side = THREE.DoubleSide;
        m.material = mm; this.mirrorMats.push(mm);
      }
    });
    const mirror = new THREE.Group(); mirror.add(mobj); mirror.scale.y = -1; mirror.renderOrder = 1; this.s3.add(mirror);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const cx = cv.getContext('2d')!; const gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    const st = new THREE.CanvasTexture(cv);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(shadowR * 2, shadowR * 2), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 3; this.s3.add(shadow);
    return { g, mirror, shadow };
  }

  /** pos: the piece's origin (its base); q: its rotation. The mirror is the reflection through the board plane (y → −y). */
  place(p: Piece, pos: THREE.Vector3, q: THREE.Quaternion, vis = true) {
    p.g.visible = p.mirror.visible = p.shadow.visible = vis;
    p.g.position.copy(pos); p.g.quaternion.copy(q);
    p.mirror.position.set(pos.x, -pos.y, pos.z); p.mirror.quaternion.set(-q.x, q.y, -q.z, q.w);
    const onBoard = Math.abs(pos.x) < 4.3 && Math.abs(pos.z) < 4.3 && pos.y > -0.2;
    p.shadow.visible = vis && onBoard; p.mirror.visible = vis && onBoard;
    p.shadow.position.set(pos.x, 0.003, pos.z);
    const s = clamp(1 - Math.max(0, pos.y) * 0.5, 0.35, 1); p.shadow.scale.set(1 / s, 1 / s, 1); (p.shadow.material as THREE.MeshBasicMaterial).opacity = s;
  }

  // ================================================================== the choreography (all from plan.json)
  /** the die's throws: [t0, t1, from square or air point, to point, face, yaw, spin axis, turns, falls off the edge] */
  throws() {
    type Th = { t0: number; t1: number; a: THREE.Vector3; b: THREE.Vector3; face: number; yaw: number; axis: THREE.Vector3; turns: number; fall: boolean; mark: number; pre?: { t: number; p: THREE.Vector3; w: number } };
    const pl = this.plan, out: Th[] = [];
    const ly = this.ctx.lyrics, wN = ly.lines[0]!.words.at(-1)!;        // «النرد…»
    const s0 = sqPos(...DIE_SQ[0]!);
    out.push({ t0: wN.start - 0.42, t1: wN.start + 0.78, a: s0.clone().add(V3(0.45, 1.15, -0.25)), b: s0, face: DIE_FACE[0]!, yaw: 0.4, axis: V3(0.6, 0.2, -0.8).normalize(), turns: 2.2, fall: false, mark: 0,
      pre: { t: 0.1, p: s0.clone().add(V3(1.1, 1.5, -0.7)), w: 1.1 } });
    pl.rounds.forEach((r, k) => {
      const a = sqPos(...DIE_SQ[k]!), b = sqPos(...DIE_SQ[k + 1]!);
      const ax = V3(b.z - a.z, 0.15 * ((k % 2) * 2 - 1), -(b.x - a.x)).normalize();      // tumbles along its travel
      out.push({ t0: r.die[0], t1: r.die[1], a, b, face: DIE_FACE[k + 1]!, yaw: 0.25 + 0.4 * k, axis: ax, turns: 1.6 + 0.25 * (k % 3), fall: false, mark: k + 1 });
    });
    const a = sqPos(...DIE_SQ[6]!), [f0, f1] = pl.payoff.dieFall;
    out.push({ t0: f0, t1: f1, a, b: V3(4.75, 0, a.z + 0.3), face: 2, yaw: 0.6, axis: V3(0.1, 0.1, -1).normalize(), turns: 2.4, fall: true, mark: -1 });
    return out;
  }

  /** the die at t: position of its centre, rotation, visible; and the marks it has left (index → time it landed) */
  dieAt(t: number) {
    const T = this.throws();
    let th = T[0]!;
    for (const x of T) if (t >= x.t0) th = x;
    const qF = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), th.yaw).multiply(this.faceQ[th.face]!);
    const ext = (q: THREE.Quaternion) => { const m = new THREE.Matrix4().makeRotationFromQuaternion(q).elements; return (DS / 2 - DR) * (Math.abs(m[1]!) + Math.abs(m[5]!) + Math.abs(m[9]!)) + DR; };
    if (t < T[0]!.t0) {
      const pre = th.pre;
      if (!pre || t < pre.t) return { vis: false, pos: th.a.clone(), q: qF };
      // the slow-motion hang before the throw: the same spin, slowed right down (a speed ramp into the fall)
      const q = new THREE.Quaternion().setFromAxisAngle(th.axis, th.turns * Math.PI * 2 + pre.w * (th.t0 - t)).multiply(qF);
      const pos = pre.p.clone().lerp(th.a, (t - pre.t) / (th.t0 - pre.t));
      return { vis: true, pos: pos.setY(pos.y + ext(q)), q };
    }
    const u = clamp((t - th.t0) / (th.t1 - th.t0));
    let pos: THREE.Vector3, q: THREE.Quaternion;
    if (u >= 1 && !th.fall) { pos = th.b.clone(); q = qF; }
    else {
      const air = th.a.y > 0.01;
      const hu = th.fall ? Math.min(1, u / 0.55) : u;
      const hx = 1 - Math.pow(1 - hu, 2.2);
      pos = new THREE.Vector3(lerp(th.a.x, th.b.x, hx), 0, lerp(th.a.z, th.b.z, hx));
      // the bounces: a fall (from the hand) or a hop, then two shrinking bounces
      const seg = (x: number, a: number, b: number) => (x - a) / (b - a);
      let y = 0;
      if (hu < 0.42) { const v = seg(hu, 0, 0.42); y = air ? th.a.y * (1 - v * v) : 0.9 * 4 * v * (1 - v); }
      else if (hu < 0.72) { const v = seg(hu, 0.42, 0.72); y = 0.3 * 4 * v * (1 - v); }
      else if (hu < 0.88) { const v = seg(hu, 0.72, 0.88); y = 0.08 * 4 * v * (1 - v); }
      if (th.fall && u > 0.55) { const v = (u - 0.55) / 0.45; y = -7 * v * v; pos.x = th.b.x + (u - 0.55) * 2.2; }
      const spin = th.turns * Math.PI * 2 * Math.pow(1 - u, 2.2);
      q = new THREE.Quaternion().setFromAxisAngle(th.axis, spin).multiply(qF);
      // the lowest point of the (rounded) cube touches the board
      pos.y = y + ext(q) - DS / 2;
    }
    return { vis: pos.y > -4, pos: pos.setY(pos.y + DS / 2), q };
  }

  /** the knight at t: square index on PATH it stands on / is jumping from, and its pose */
  knightAt(t: number) {
    const R = this.plan.rounds;
    let i = 0, u = 0;
    for (const r of R) { if (t >= r.jump[1]) i = r.k + 1; else if (t >= r.jump[0]) { i = r.k; u = (t - r.jump[0]) / (r.jump[1] - r.jump[0]); } }
    const A = sqPos(...PATH[i]!), B = u > 0 ? sqPos(...PATH[i + 1]!) : A;
    const e = ease.inOutSine(u);
    const pos = A.clone().lerp(B, e); pos.y = 1.0 * 4 * u * (1 - u);
    const yaw = -0.55;                                                 // a knight does not turn: it keeps facing the far side
    const dir = B.clone().sub(A); const ax = dir.lengthSq() > 0 ? V3(dir.z, 0, -dir.x).normalize() : V3(1, 0, 0);
    const tilt = -0.32 * Math.sin(Math.PI * u) + (u > 0 ? 0.1 * Math.sin(Math.PI * Math.min(1, u * 4)) : 0);
    const q = new THREE.Quaternion().setFromAxisAngle(ax, tilt).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw));
    // the landing settles: a tiny rebound
    let land = -1; for (const r of R) if (t >= r.land) land = r.land;
    if (land > 0) pos.y += 0.035 * Math.max(0, Math.sin((t - land) * 22)) * Math.exp(-(t - land) * 9);
    return { pos, q, i, u };
  }

  /** the cover: a battle — the knight on its lit square, the die leaping at it out of its red marks; black all round (the title goes above) */
  coverShot(out: THREE.WebGLRenderTarget): PostOverrides {
    const { renderer, comp } = this.ctx;
    clearRT(renderer, out, [0, 0, 0], 1);
    const lit = this.boardMat.uniforms.lit!.value as number[], mark = this.boardMat.uniforms.mark!.value as number[];
    lit.fill(0); mark.fill(0);
    const idx = (f_: number, r_: number) => r_ * 8 + f_;
    const KS: [number, number] = [2, 3];
    this.place(this.knight, sqPos(...KS), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), CV[0]!));
    lit[idx(...KS)] = 1.25; lit[idx(0, 2)] = 0.35; lit[idx(1, 4)] = 0.25;
    const dp = V3(CV[1]!, CV[2]!, CV[3]!);
    const qd = new THREE.Quaternion().setFromEuler(new THREE.Euler(CV[11]!, CV[12]!, CV[13]!)).multiply(this.faceQ[5]!);
    this.place(this.die, dp, qd);
    for (const [mf, mr, v] of [[4, 3, 1.6], [5, 4, 1.1], [6, 2, 0.8], [5, 1, 0.6], [6, 5, 0.5], [4, 5, 0.45]] as const) mark[idx(mf, mr)] = v;
    this.trailMat.uniforms.head!.value = 0; this.trailMat.uniforms.sweep!.value = -1; this.trailMat.uniforms.sk!.value = 0;
    (this.boardMat.uniforms.ringA!.value as THREE.Vector4).set(0, 0, 0, 0);
    (this.boardMat.uniforms.ringB!.value as THREE.Vector4).set(dp.x, dp.z, 0.9, 0);
    for (const cd of this.cards) { cd.g.visible = cd.m.visible = false; }
    this.boardMat.uniforms.bk!.value = 0.85;
    this.key.intensity = 1.1; this.rim.intensity = 2.6; this.lacq.envMapIntensity = 1.25; this.trailMat.uniforms.k!.value = 1;
    this.glow.color.set(0xff3a2e); this.glow.intensity = 5.5; this.glow.distance = 4.5; this.glow.position.copy(dp).add(V3(0.75, 0.15, -0.55));
    const cam = this.cam;
    cam.position.set(CV[4]!, CV[5]!, CV[6]!); cam.lookAt(V3(CV[7]!, CV[8]!, CV[9]!)); cam.fov = CV[10]!;
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    (this.boardMat.uniforms.camPos!.value as THREE.Vector3).copy(cam.position);
    renderer.setRenderTarget(this.rt3); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
    renderer.render(this.s3, cam); renderer.setClearColor(0x000000, 1);
    comp.draw(renderer, this.rt3.texture, out);
    return { flat: 0, bloom: 0.4, bloomThreshold: 0.8, halation: 0.05, ca: 0.08, grain: 0, vignette: 0.5, zoom: 1, zblur: 0, flash: 0, fade: 0, invert: 0, punch: 0 };
  }

  /** the camera of a round (k) at local progress u, the hook and the payoff */
  shot(t: number): { pos: THREE.Vector3; look: THREE.Vector3; fov: number } {
    const pl = this.plan, R = pl.rounds, po = pl.payoff;
    const mix = (a: THREE.Vector3, b: THREE.Vector3, x: number) => a.clone().lerp(b, x);
    if (t < pl.hook.l1 - 0.12) {                          // H1: low on the die's square, a slow push
      const u = prog(t, 0, pl.hook.l1);
      const s = sqPos(...DIE_SQ[0]!);
      return { pos: mix(s.clone().add(V3(2.4, 0.6, 4.4)), s.clone().add(V3(2.0, 0.5, 3.7)), ease.inOutSine(u)), look: s.clone().add(V3(0.55, 0.8, -0.3)), fov: 30 };
    }
    if (t < pl.drop) {                                     // H2: the knight in the dark corner, revealed
      const u = prog(t, pl.hook.l1 - 0.12, pl.drop);
      const s = sqPos(...PATH[0]!);
      return { pos: mix(s.clone().add(V3(2.0, 0.85, 3.4)), s.clone().add(V3(1.55, 0.8, 2.6)), ease.inOutSine(u)), look: s.clone().add(V3(0.05, 0.62, 0)), fov: 30 };
    }
    for (const r of R) {
      if (t >= r.end && r.k < 5) continue;
      if (t >= po.P) break;
      const u = prog(t, r.t0, r.end), k = r.k;
      const rg = this.rig(k, u);
      if (k === 4) {                                       // round 5 («مهارة أم حظًّا؟»): first the die, close and low; then the knight
        const d = sqPos(...DIE_SQ[5]!), m = ease.inOutCubic(this.whip4(t));
        return { pos: mix(d.clone().add(V3(3.0, 0.62, 0.75)), rg.pos, m), look: mix(d.clone().add(V3(-0.3, 0.38, 0.6)), rg.look, m), fov: 30 };
      }
      return { pos: rg.pos, look: rg.look, fov: 30 };
    }
    // the payoff: a high three-quarter, then the crane to straight above (far ranks at the top: the V upright)
    // it never stops (Ali 12-06): the turn runs on to the hit (the V comes upright on it), and from the end of the line the
    // camera pushes into the V, gathering speed, until the hit
    const u = ease.inOutCubic(prog(t, po.P + 0.15, po.top + 0.2));
    const push = ease.inCubic(prog(t, po.top - 0.3, po.hit));
    const c = V3(-0.5, 0, lerp(-0.35, 1.1, u) - 0.5 * push);         // ends with the board high in the frame (the type goes below)
    const el = lerp(0.62, Math.PI / 2 - 0.0008, u), az = lerp(0.55, 0, ease.inOutSine(prog(t, po.P + 0.15, po.hit)));
    const rad = lerp(13.5, 30.5, u) - 5.5 * push;
    const pos = c.clone().add(V3(Math.sin(az) * Math.cos(el) * rad, Math.sin(el) * rad, Math.cos(az) * Math.cos(el) * rad));
    return { pos, look: c, fov: 30 };
  }

  /** round 5's whip from the die to the knight (0 → 1) */
  whip4(t: number) { const r = this.plan.rounds[4]!; return prog(t, r.land - 0.12, r.land + 0.3); }

  /** a round's camera: an orbit around the knight's landing square (azimuth from the front, elevation, distance), a slow push
   *  and drift; the view is shifted sideways (lat) so the knight sits on one side and its card on the other */
  rig(k: number, u: number) {
    const RIG = [
      { az: 0.5, el: 0.36, dist: 7.6, lat: 0.9, ly: 0.95, daz: -0.08 },     // 1 · from the front-right, high
      { az: -0.95, el: 0.2, dist: 6.8, lat: -0.9, ly: 0.95, daz: 0.07 },    // 2 · from the left side
      { az: 0.22, el: 0.16, dist: 7.0, lat: 0.9, ly: 1.05, daz: -0.06 },    // 3 · low, front
      { az: 0.9, el: 0.5, dist: 7.6, lat: -0.9, ly: 0.9, daz: -0.07 },      // 4 · high three-quarter
      { az: -0.3, el: 0.24, dist: 7.0, lat: 0.9, ly: 1.0, daz: 0.06 },      // 5 · after the die
      { az: -0.42, el: 0.11, dist: 7.0, lat: -0.62, ly: 0.95, daz: 0.05 },   // 6 · the hero: low
    ];
    const g = RIG[k]!, l = sqPos(...PATH[k + 1]!);
    const az = g.az + g.daz * ease.inOutSine(u), dist = g.dist * lerp(1, 0.9, ease.inOutSine(u));
    const c = l.clone().setY(g.ly);
    const pos = c.clone().add(V3(Math.sin(az) * Math.cos(g.el) * dist, Math.sin(g.el) * dist, Math.cos(az) * Math.cos(g.el) * dist));
    const right = V3(Math.cos(az), 0, -Math.sin(az)), fwd = V3(-Math.sin(az), 0, -Math.cos(az));
    return { pos, look: c.clone().addScaledVector(right, g.lat), right, fwd, lat: g.lat };
  }

  /** where round k's card stands: behind the knight, slid sideways until its centre sits at a set place in the frame, sized to
   *  ~47% of the frame height (its top kept clear of the frame edge) — solved once against the camera at mid-round */
  cardFit: ({ G: THREE.Vector3; sc: number; yaw: number } | null)[] = [];
  solveCard(k: number) {
    if (this.cardFit[k]) return this.cardFit[k]!;
    const r = this.plan.rounds[k]!, l = sqPos(...PATH[k + 1]!);
    const rg = this.rig(k, prog(lerp(r.land, r.end, 0.5), r.t0, r.end));
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 400); cam.position.copy(rg.pos); cam.lookAt(rg.look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const NX = rg.lat > 0 ? 0.4 : -0.4, BACK = 0.85;
    const ground = (sd: number) => { const G = l.clone().addScaledVector(rg.fwd, BACK).addScaledVector(rg.right, sd); G.x = clamp(G.x, -3.55, 3.55); G.z = clamp(G.z, -3.55, 3.55); return G; };
    const ndc = (G: THREE.Vector3, y: number) => G.clone().setY(y).project(cam);
    let sc = 0.9;
    const solveSd = () => {
      let a = 0, b = Math.sign(NX) * 1.5;
      let fa = ndc(ground(a), CH * sc / 2 + 0.12).x - NX, fb = ndc(ground(b), CH * sc / 2 + 0.12).x - NX;
      for (let i = 0; i < 12 && Math.abs(fb) > 1e-4 && Math.abs(fb - fa) > 1e-6; i++) { const c = b - fb * (b - a) / (fb - fa); a = b; fa = fb; b = clamp(c, -4, 4); fb = ndc(ground(b), CH * sc / 2 + 0.12).x - NX; }
      return b;
    };
    let sd = solveSd();
    for (let it = 0; it < 3; it++) {
      const G = ground(sd), bot = ndc(G, 0.12).y, top = ndc(G, CH * sc + 0.12).y;
      let want = sc * 0.94 / Math.max(1e-3, top - bot);
      const topW = ndc(G, CH * want + 0.12).y;
      if (topW > 0.7) want *= (0.7 - bot) / Math.max(1e-3, topW - bot);
      sc = clamp(want, 0.45, 1.25); sd = solveSd();
    }
    const G = ground(sd);
    const yaw = Math.atan2(rg.pos.x - G.x, rg.pos.z - G.z) - Math.sign(NX) * 0.1;
    return (this.cardFit[k] = { G, sc, yaw });
  }

  /** the card of round k at t: rises out of the board on the landing, sinks back as the next die is thrown */
  cardPose(k: number, t: number) {
    const r = this.plan.rounds[k]!;
    const { G, sc, yaw } = this.solveCard(k);
    const base = G.clone();
    const rise = ease.outBack(prog(t, r.land + 0.02, r.land + 0.6), 1.2);
    const sink = ease.inCubic(prog(t, r.end - 0.05, r.end + 0.42));
    const h = CH * sc;
    const y = lerp(-h / 2 - 0.05, h / 2 + 0.12, rise * (1 - sink));
    return { pos: base.setY(y), yaw, sc, vis: t > r.land && t < r.end + 0.45, lt: t - r.land, a: rise };
  }

  override async prepare(t0: number, t1: number) {
    const need: Promise<void>[] = [];
    this.plan.rounds.forEach((r, k) => {
      const a = r.land - 0.05, b = r.end + 0.5;
      if (t1 < a || t0 > b) return;
      const c = this.C[MEM[k]!.id]!;
      if ((c.info as any).stub) return;
      const s0 = c.info.t0 ?? 0;
      need.push(c.need(s0 + Math.max(0, Math.max(t0, a) - r.land), s0 + Math.max(0, Math.min(t1, b) - r.land)));
    });
    await Promise.all(need);
  }

  // ================================================================== render
  override render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    if (COVER) return this.coverShot(out);
    const { renderer, comp } = this.ctx;
    const t = f.t, pl = this.plan, po = pl.payoff, R = pl.rounds;
    const U = this.ui; U.clear(); const c = U.ctx;
    clearRT(renderer, out, [0.0015, 0.0015, 0.0016], 1);
    const lit = this.boardMat.uniforms.lit!.value as number[], mark = this.boardMat.uniforms.mark!.value as number[];
    lit.fill(0); mark.fill(0);
    const idx = (f_: number, r_: number) => r_ * 8 + f_;

    // ---- the knight, its squares and its trail
    const kn = this.knightAt(t);
    this.place(this.knight, kn.pos, kn.q);
    const lw = this.ctx.lyrics.lines[1]!.words.at(-1)!;               // «الحصان.»
    const reveal = prog(t, lw.start - 0.25, lw.start + 0.35, ease.outCubic);
    lit[idx(...PATH[0]!)] = t < pl.drop ? 1.1 * reveal + 0.5 * pulse(t, lw.start, 0.15) : 0.5;
    for (const r of R) {
      if (t < r.land) continue;
      const cur = kn.i === r.k + 1 && kn.u === 0;
      lit[idx(...PATH[r.k + 1]!)] = (cur ? 0.85 : 0.5) + 0.9 * pulse(t, r.land, 0.12);
    }
    let head = 0;
    for (const r of R) if (t >= r.jump[0]) head = (r.k + clamp((t - r.jump[0]) / (r.jump[1] - r.jump[0]))) / 6;
    this.trailMat.uniforms.head!.value = head;
    // the knight in the dark: its lime rim and the studio reflections come up on its word
    const lift = t < pl.drop ? reveal : 1;
    this.rim.intensity = 2.2 * (t < pl.drop ? 0.08 + 0.92 * reveal : 1);
    this.lacq.envMapIntensity = 1.25 * (t < pl.hook.l1 - 0.12 ? 1 : t < pl.drop ? 0.25 + 0.75 * lift : 1);
    // the landing ripple
    let rl = -1, rpos = V3(0, 0, 0);
    for (const r of R) if (t >= r.land) { rl = r.land; rpos = sqPos(...PATH[r.k + 1]!); }
    const ru = rl > 0 ? clamp((t - rl) / 0.8) : 1;
    (this.boardMat.uniforms.ringA!.value as THREE.Vector4).set(rpos.x, rpos.z, 0.25 + 2.6 * ease.outCubic(ru), ru < 1 ? Math.pow(1 - ru, 2) : 0);

    // ---- the die, its marks
    const dz = this.dieAt(t);
    this.place(this.die, dz.pos, dz.q, dz.vis);                       // (the die's origin is its centre)
    let rb = -1, bpos = V3(0, 0, 0);
    const TH = this.throws();
    for (const th of TH) {
      if (th.fall) continue;
      const tl = th.t0 + 0.72 * (th.t1 - th.t0);
      if (t < tl) continue;
      const [mf, mr] = DIE_SQ[th.mark]!;
      mark[idx(mf, mr)] = Math.max(mark[idx(mf, mr)]!, 0.38 + 1.3 * pulse(t, tl, 0.14));
      rb = tl; bpos = sqPos(mf, mr);
    }
    const rbu = rb > 0 ? clamp((t - rb) / 0.6) : 1;
    (this.boardMat.uniforms.ringB!.value as THREE.Vector4).set(bpos.x, bpos.z, 0.2 + 1.6 * ease.outCubic(rbu), rbu < 1 ? 0.8 * Math.pow(1 - rbu, 2) : 0);

    // ---- the cards
    for (const cd of this.cards) { cd.g.visible = cd.m.visible = false; }
    let glowK = 0, glowPos = V3(0, 0, 0);
    if (t < po.P) R.forEach((r, k) => {
      const cp = this.cardPose(k, t);
      if (!cp.vis) return;
      const cd = this.cards[k]!, cl = this.C[MEM[k]!.id]!;
      let tex: THREE.Texture | null = null;
      if (!(cl.info as any).stub) tex = cl.frames((cl.info.t0 ?? 0) + clamp(cp.lt, 0, cl.info.n / cl.info.fps - 0.03), false)[0];
      cd.mat.uniforms.map!.value = cd.mmat.uniforms.map!.value = tex ?? cd.still;
      cd.g.visible = cd.m.visible = true;
      cd.g.position.copy(cp.pos); cd.g.rotation.set(0, cp.yaw, 0); cd.g.scale.setScalar(cp.sc);
      cd.m.position.set(cp.pos.x, -cp.pos.y, cp.pos.z); cd.m.rotation.set(0, cp.yaw, 0); cd.m.scale.set(cp.sc, -cp.sc, cp.sc);
      const ek = 1 + 2.5 * pulse(t, r.land + 0.45, 0.2);
      cd.mat.uniforms.edge!.value = cd.mmat.uniforms.edge!.value = ek;
      glowK = Math.max(glowK, cp.a); glowPos = cp.pos.clone(); this.glow.color.set(MEM[k]!.light ? 0xfff3e2 : 0x9be02a);
    });
    // the payoff: all six rise once more on their squares (small), then sink as the camera reaches the top
    if (t >= po.P) R.forEach((r, k) => {
      const t0 = po.l8 - 0.05 + k * 0.09, t1 = po.l9 + 0.1 + k * 0.05;
      const a = ease.outBack(prog(t, t0, t0 + 0.55), 1.1) * (1 - ease.inCubic(prog(t, t1, t1 + 0.45)));
      if (a <= 0.001) return;
      const cd = this.cards[k]!, l = sqPos(...PATH[k + 1]!), sc = 0.42, h = CH * sc;
      cd.mat.uniforms.map!.value = cd.mmat.uniforms.map!.value = cd.still;
      cd.g.visible = cd.m.visible = true;
      const y = lerp(-h / 2 - 0.05, h / 2 + 0.06, a);
      cd.g.position.set(l.x, y, l.z - 0.05); cd.g.rotation.set(-0.35, 0.12 * (k - 2.5) * 0.3, 0); cd.g.scale.setScalar(sc);
      cd.m.position.set(l.x, -y, l.z - 0.05); cd.m.rotation.set(0.35, 0.12 * (k - 2.5) * 0.3, 0); cd.m.scale.set(sc, -sc, sc);
      cd.mat.uniforms.edge!.value = cd.mmat.uniforms.edge!.value = 1 + 1.5 * pulse(t, t0 + 0.35, 0.2);
    });
    this.glow.position.copy(glowPos).add(V3(0, 0.2, 0.4)); this.glow.intensity = 2.2 * glowK;

    // ---- the payoff's light: the V ignites on «واحدة», the rest goes dark in the silence
    const wOne = this.ctx.lyrics.lines[9]!.words.at(-1)!;
    const sw = prog(t, wOne.start - 0.15, wOne.start + 0.65, ease.inOutSine);
    this.trailMat.uniforms.sweep!.value = t >= po.P ? lerp(-0.1, 1.1, sw) : -1;
    this.trailMat.uniforms.sk!.value = t >= po.P && sw > 0 && sw < 1 ? 1 : 0;
    if (t >= po.P) for (let k = 0; k < 7; k++) lit[idx(...PATH[k]!)] = Math.max(lit[idx(...PATH[k]!)]!, 0.55 + 0.6 * pulse(t, wOne.start - 0.1 + k * 0.1, 0.2));
    const dim = ease.inOutSine(prog(t, po.top - 0.1, po.silence + 0.1));   // all but the V goes dark during the push
    this.boardMat.uniforms.bk!.value = 1 - 0.85 * dim;
    this.key.intensity = 1.6 * (1 - 0.9 * dim); this.rim.intensity *= 1 - 0.9 * dim;
    this.trailMat.uniforms.k!.value = 1 + 0.6 * dim;

    // ---- the camera
    const sh = this.shot(t), cam = this.cam;
    cam.position.copy(sh.pos); cam.lookAt(sh.look); cam.fov = sh.fov;
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    (this.boardMat.uniforms.camPos!.value as THREE.Vector3).copy(cam.position);
    for (const cd of this.cards) { (cd.mat.uniforms.camPos!.value as THREE.Vector3).copy(cam.position); (cd.mmat.uniforms.camPos!.value as THREE.Vector3).copy(cam.position); }

    // ---- the studio background, the 3D, then the type
    const bg = c.createRadialGradient(W * 0.5, H * 0.52, 0, W * 0.5, H * 0.52, H * 0.62);
    bg.addColorStop(0, `rgba(26,28,24,${1 - dim * 0.7})`); bg.addColorStop(1, 'rgba(3,3,3,1)');
    c.fillStyle = 'rgb(3,3,3)'; c.fillRect(0, 0, W, H); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    comp.draw(renderer, U.upload(), out);
    const show3 = 1 - ease.outCubic(prog(t, po.hit, po.hit + 0.22));
    if (show3 > 0.001) {
      renderer.setRenderTarget(this.rt3); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
      renderer.render(this.s3, cam); renderer.setClearColor(0x000000, 1);
      comp.draw(renderer, this.rt3.texture, out, { opacity: show3 });
    }
    const O = this.ov; O.clear();
    this.subtitles(O.ctx, t);
    if (t >= po.silence - 0.2) this.endCard(O.ctx, t, cam);
    comp.draw(renderer, O.upload(), out);

    // ---- post: a strobe of a few frames on the drop and the hit, nothing else
    // strobes, not washes: the flash is added in linear light, so its tail reads milky grey in sRGB ⇒ short half-lives
    let flash = 0.35 * pulse(t, pl.drop, 0.018) + 0.3 * pulse(t, po.hit, 0.013);
    for (const r of R) flash += 0.05 * pulse(t, r.land, 0.03);
    const zoom = 1 + 0.012 * R.reduce((a, r) => a + pulse(t, r.land, 0.12), 0) + 0.03 * pulse(t, po.hit, 0.18);
    const fade = 1 - ease.outCubic(prog(t, 0, 0.7));
    const zblur = 0.55 * Math.sin(Math.PI * this.whip4(t));
    const clean = 1 - prog(t, po.hit, po.hit + 0.3);                 // the end card: no bloom, halation or fringes on the logo and the type
    return { flat: 0, bloom: 0.35 * clean, bloomThreshold: 0.8, halation: 0.04 * clean, ca: 0.12 * clean, grain: 0.0, vignette: 0.35, zoom, zblur, flash, fade, invert: 0, punch: 0 };
  }

  // ================================================================== type
  /** the voice, word by word: Cairo, centred, the line's key word in lime (the plan) or red (chance) */
  subtitles(c: CanvasRenderingContext2D, t: number) {
    const ly = this.ctx.lyrics;
    const KEY: Record<number, [string, string][]> = {
      0: [['dice…', RED]], 1: [['knight.', LIME]], 2: [['guessing.', LIME]], 3: [['hesitation', LIME]], 4: [['context…', LIME]], 5: [['cause.', LIME]],
      6: [['luck?', RED]], 7: [['plan.', LIME]], 8: [], 9: [['one', LIME], ['plan.', LIME]],
    };
    // where a line too long for one row breaks (after this word: the take's own pause)
    const BRK: Record<number, string> = { 0: 'market,', 3: 'said:', 4: 'context…', 6: 'you:', 7: 'effort…' };   // used when both rows then fit
    for (let i = 0; i <= 9; i++) {
      const l = ly.lines[i]!; const next = ly.lines[i + 1];
      const outT = Math.min(l.end + 0.55, next ? next.start - 0.3 : 1e9);   // gone (0.22 s fade) before the next line's first word
      if (t < l.start - 0.1 || t > outT + 0.25) continue;
      const fo = 1 - prog(t, outT, outT + 0.22);
      const size = 44, y = 1488;
      c.save(); c.direction = 'ltr'; c.textBaseline = 'middle';
      const fnt = (_w: string) => font('Artegra-700', size);
      const sp = size * 0.28;
      const ws = l.words.map((w) => { c.font = fnt(w.w); return c.measureText(w.w).width; });
      const rowW = (a: number, b: number) => ws.slice(a, b).reduce((p, q) => p + q, 0) + sp * (b - a - 1);
      // one row ≤ 780 px (clear of the apps' side buttons); longer: two rows, broken after the word the voice pauses on
      let cut = ws.length;
      if (rowW(0, ws.length) > 780) {
        const k = l.words.findIndex((w) => w.w === BRK[i]);
        if (k >= 0 && rowW(0, k + 1) <= 780 && rowW(k + 1, ws.length) <= 780) cut = k + 1;
        else { let best = 1e9; for (let q = 1; q < ws.length; q++) { const m = Math.max(rowW(0, q), rowW(q, ws.length)); if (m < best) { best = m; cut = q; } } }
      }
      const rows: [number, number][] = cut < ws.length ? [[0, cut], [cut, ws.length]] : [[0, ws.length]];
      // a soft dark bed under each row (white words stay readable over a white card or a lit square)
      const bedA = ease.outCubic(prog(t, l.words[0]!.start - 0.1, l.words[0]!.start + 0.25)) * fo;
      if (bedA > 0.001) {
        c.save(); c.filter = 'blur(18px)'; c.fillStyle = `rgba(0,0,0,${0.66 * bedA})`; c.globalAlpha = 1;
        rows.forEach(([r0, r1], ri) => {
          const ry = rows.length === 1 ? y : y + (ri - 0.5) * size * 1.38, rw = rowW(r0, r1);
          c.beginPath(); c.roundRect(W / 2 - rw / 2 - 40, ry - size * 0.7, rw + 80, size * 1.4, size * 0.7); c.fill();
        });
        c.restore();
      }
      rows.forEach(([r0, r1], ri) => {
        const ry = rows.length === 1 ? y : y + (ri - 0.5) * size * 1.38;
        let x = W / 2 - rowW(r0, r1) / 2;
        for (let j = r0; j < r1; j++) {
          const w = l.words[j]!;
          const a = ease.outCubic(prog(t, w.start - 0.06, w.start + 0.16)) * fo;
          if (a > 0.001) {
            c.font = fnt(w.w); c.textAlign = 'left';
            const key = KEY[i]?.find(([k]) => k === w.w);
            c.globalAlpha = a;
            c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 22; c.shadowOffsetY = 2;
            c.fillStyle = key ? key[1] : TXT;
            c.fillText(w.w, x, ry + (1 - a) * 10);
          }
          x += ws[j]! + sp;
        }
      });
      c.restore();
    }
  }

  /** the silence: the V alone; the hit: the trail becomes the logo; «The market is not a dice roll.» · «Trade with a plan, with VEXODA.» · vexoda.com */
  endCard(c: CanvasRenderingContext2D, t: number, cam: THREE.PerspectiveCamera) {
    const po = this.plan.payoff, L = this.logo, vb = this.vBox, ly = this.ctx.lyrics;
    // where the trail's V is on screen (the camera is still above it by now)
    const pr = (p: THREE.Vector3) => { const v = p.clone().setY(0.012).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] as [number, number]; };
    const [, yTop] = pr(sqPos(...PATH[0]!)), [xB, yBot] = pr(sqPos(...PATH[3]!));
    const vh0 = yBot - yTop, s0 = vh0 / (vb.y1 - vb.y0);
    const vx0 = xB - ((vb.x0 + vb.x1) / 2) * s0, vy0 = yTop - vb.y0 * s0;
    // the lockup's final place
    const lw = 560, ls = lw / L.W, lh = L.H * ls, LY = 760;
    const slide = ease.inOutCubic(prog(t, po.hit + 0.12, po.hit + 0.72));
    const sc = lerp(s0, ls, slide);
    const ox = lerp(vx0, W / 2 - lw / 2, slide), oy = lerp(vy0, LY - lh / 2, slide);
    const fk = ease.outCubic(prog(t, po.hit, po.hit + 0.18));
    if (fk > 0) {
      c.save(); c.translate(ox, oy);
      // the brand lockup clean, as in the identity (a shadow here was cut by each letter's mask into green boxes)
      const lk = [0, 1, 2, 3, 4].map((i) => ease.outCubic(prog(t, po.hit + 0.55 + i * 0.06, po.hit + 1.0 + i * 0.06)));
      drawLockup(c, L, L.W * sc, { vk: [fk, fk], lk, vCol: LIME, lCol: TXT });
      c.restore();
    }
    // the closing line, then the brand line (the voice says both)
    const l10 = ly.lines[10]!, l11 = ly.lines[11]!;
    const h0 = Math.max(l10.start, po.hit + 0.5); const ha = ease.outCubic(prog(t, h0, h0 + 0.35));
    if (ha > 0) {
      c.save(); c.globalAlpha = ha; c.direction = 'ltr'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = font('Artegra-800', 76); c.fillStyle = TXT;
      c.fillText('The market is not', W / 2, 985 + (1 - ha) * 16);
      const txt = 'a ', red = 'dice roll.';
      const w1 = c.measureText(txt).width, w2 = c.measureText(red).width, x0 = W / 2 - (w1 + w2) / 2;
      c.textAlign = 'left'; c.fillText(txt, x0, 1075 + (1 - ha) * 16);
      c.fillStyle = RED; c.fillText(red, x0 + w1, 1075 + (1 - ha) * 16);
      c.restore();
    }
    const ta = ease.outCubic(prog(t, l11.start - 0.05, l11.start + 0.35));
    if (ta > 0) {
      c.save(); c.globalAlpha = ta; c.direction = 'ltr'; c.textBaseline = 'middle';
      const parts: [string, string, string][] = [['Trade with ', TXT2, font('Artegra-500', 44)], ['a plan', LIME, font('Artegra-700', 44)], [', with ', TXT2, font('Artegra-500', 44)], ['VEXODA.', TXT, font('Artegra-700', 44)]];
      const ws = parts.map(([s, , f]) => { c.font = f; return c.measureText(s).width; });
      let x = W / 2 - ws.reduce((a, b) => a + b, 0) / 2;
      parts.forEach(([s, col, f], i) => { c.font = f; c.fillStyle = col; c.textAlign = 'left'; c.fillText(s, x, 1180 + (1 - ta) * 12); x += ws[i]!; });
      c.restore();
      c.save(); c.globalAlpha = ease.outCubic(prog(t, l11.start + 0.5, l11.start + 1.0)); c.font = font('Artegra-400', 34); c.textAlign = 'center'; c.textBaseline = 'middle';
      (c as any).letterSpacing = '6px'; c.fillStyle = TXT2; c.fillText('vexoda.com', W / 2, 1276); c.restore();
      (c as any).letterSpacing = '0px';
    }
  }
}
