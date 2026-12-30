// B · beats 7–14.2: the star is a text cursor. A question is typed (right to left, letters joining as they come), the camera backs away
// from the cursor, a lit frame runs round the box, a burning ring climbs behind it; the waveform turns into a button, and the button into a door.
import * as THREE from 'three';
import { clearRT, Layer2D, SCALE } from '../engine/gl';
import { clamp, ease, hash, keys, lerp, mulberry32, prog, smoothstep as ss } from '../engine/util';
import { F, font, measure } from '../engine/type';
import { art, BEAT, Cam, CREAM, D0, Glow, lin, mat, Pic, Ring, Sparks, type CamState, type Spark } from './_kit';

const BW = 940, BH = 340, RAD = 70, XR = 392, TY = 62, IY = -88; // the box; right edge of the text, its baseline height, the icons' row
const S = 'ماذا تريد من ', N27 = '2027', Q = '؟', AR = 'CairoV@850', LA = F.art(700);
const T0 = 7.5, T1 = 11.05; // typing
export const BTN = { x: -392, y: IY, s: 46 };
const U = (v: any): THREE.IUniform => ({ value: v });

export class Ask {
  scene = new THREE.Scene(); over = new THREE.Scene(); cam = new Cam(); ring = new Ring(4.4); door = new Ring(9.1); glow = new Glow(); tip = new Glow(); bg = new Glow();
  private ty = new Layer2D(BW, 230, 3 * SCALE); private typed: Pic; private ui: Pic; private box: Record<string, THREE.IUniform>; private btn: Record<string, THREE.IUniform>; private btnMesh: THREE.Mesh; private bars: THREE.Mesh[] = []; private cursor: THREE.Mesh; private embers: Sparks; private pop: Sparks;
  private size = 100; private w: number[] = []; private wd: number[] = []; private wq = 0; private times: number[] = []; private last = '';
  constructor() {
    const fit = (k: number) => measure(S, AR, k) + measure(N27, LA, k * 0.86) + measure(Q, AR, k) + 8; this.size = Math.min(118, (100 * 2 * XR) / fit(100));
    for (let i = 0; i <= S.length; i++) this.w.push(measure(S.slice(0, i), AR, this.size)); for (let i = 0; i <= 4; i++) this.wd.push(measure(N27.slice(0, i), LA, this.size * 0.86)); this.wq = measure(Q, AR, this.size);
    const n = S.length + 5; for (let i = 0; i < n; i++) this.times.push(T0 + ((T1 - T0) * (i + 0.35 * (hash(i, 4) - 0.5))) / (n - 1));
    const solid = (w: number, h: number, c: [number, number, number]) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(`out vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `uniform vec4 uC; uniform vec2 uH; in vec2 vP; void main() { float r = min(uH.x, uH.y), d = sdBox(vP, uH - r) - r, a = aaFill(d) * uC.a; if (a <= 0.) discard; fragColor = vec4(uC.rgb * a, a); }`, { uC: U(new THREE.Vector4(...c, 1)), uH: U(new THREE.Vector2(w / 2 - 2, h / 2 - 2)) }));
    // the box: near-black glass, a hairline edge, and light running round it (two runners)
    this.box = { uD: U(0), uRun: U(0), uIn: U(1), uAmb: U(0) };
    const bx = new THREE.Mesh(new THREE.PlaneGeometry(BW + 400, BH + 400), mat(`out vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, /* glsl */ `
      uniform float uD, uRun, uIn, uAmb; in vec2 vP;
      // distance along the edge, 0..1, clockwise from the middle of the right side
      float along(vec2 p) { vec2 b = vec2(${BW / 2}., ${BH / 2}.); float per = 4. * (b.x + b.y); vec2 q = clamp(p, -b, b); vec2 k = b - abs(q);
        if (k.x < k.y) return p.x > 0. ? fract((-q.y + per) / per) : (b.y + 2. * b.x + (q.y + b.y)) / per; return p.y < 0. ? (b.y + (b.x - q.x)) / per : (3. * b.y + 2. * b.x + (q.x + b.x)) / per; }
      float runner(float s, float h, float len) { float d = fract(h - s); return exp(-d / len) * smoothstep(.0, .012, d) + exp(-(1. - d) / .009); }
      void main() {
        float d = sdBox(vP, vec2(${BW / 2}., ${BH / 2}.) - ${RAD}.) - ${RAD}.; float a = aaFill(d) * uIn; float s = along(vP);
        float drawn = smoothstep(uD, uD - .02, abs(fract(s + .5) - .5) * 2.);
        vec3 body = mix(vec3(.0052, .0042, .0050), vec3(.017, .0125, .013), smoothstep(-${BH / 2}., ${BH / 2}., vP.y)) + vec3(.030, .008, .001) * uAmb * smoothstep(-90., 0., d) * smoothstep(-40., ${BH / 2}., vP.y);
        float run = max(runner(s, uRun, .10), runner(s, uRun + .5, .10)), w = fwidth(d);
        float hair = exp(-pow((d + 2.4) / max(1.5, w), 2.)); vec3 c = body * a; vec3 e = vec3(.10, .085, .08) + vec3(2.6, .80, .10) * run * 2.1 + vec3(1.1, .28, .02) * uAmb * smoothstep(-20., ${BH / 2}., vP.y);
        c += e * hair * drawn * uIn; c += vec3(1., .26, .02) * run * drawn * (d > 0. ? exp(-d * .055) * .34 : exp(d * .05) * .16) * uIn;
        fragColor = vec4(c, a); }`, this.box));
    this.ui = new Pic(art(BW, BH, (c) => {
      c.translate(BW / 2, BH / 2); c.strokeStyle = 'rgba(255,243,226,.86)'; c.fillStyle = 'rgba(255,243,226,.92)'; c.lineCap = 'round'; const y = -IY;
      c.lineWidth = 5; c.beginPath(); c.moveTo(XR - 18 - 17, y); c.lineTo(XR - 18 + 17, y); c.moveTo(XR - 18, y - 17); c.lineTo(XR - 18, y + 17); c.stroke(); // +
      const L = 'أمنية جديدة'; c.font = font('CairoV@700', 34); const w = measure(L, 'CairoV@700', 34) + 92; c.lineWidth = 2.2; c.strokeStyle = 'rgba(255,243,226,.30)'; c.beginPath(); c.roundRect(XR - 74 - w, y - 32, w, 64, 32); c.stroke();
      c.direction = 'rtl'; c.textAlign = 'right'; c.fillText(L, XR - 74 - 62, y + 12); c.save(); c.translate(XR - 74 - 34, y); c.fillStyle = '#FFB13A'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 5 : 15; c.lineTo(r * Math.sin(a), -r * Math.cos(a)); } c.fill(); c.restore();
    }, 3));
    this.typed = new Pic({ texture: this.ty.texture, w: BW, h: 230 }); this.ty.texture.generateMipmaps = false;
    this.cursor = solid(13, 108, [2.6, 1.15, 0.22]);
    this.btn = { uR: U(0.6), uS: U(BTN.s), uA: U(0), uHot: U(0), uArrow: U(0) };
    this.btnMesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), mat(`out vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, /* glsl */ `
      uniform float uR, uS, uA, uHot, uArrow; in vec2 vP;
      void main() { float r = uS * uR, d = sdBox(vP, vec2(uS - r)) - r, a = aaFill(d) * uA; vec2 p = vP / max(uS, 1.) * 46.;
        float ar = min(sdSegment(p, vec2(0., -19.), vec2(0., 19.)), min(sdSegment(p, vec2(0., 20.), vec2(-16., 4.)), sdSegment(p, vec2(0., 20.), vec2(16., 4.)))) - 3.6;
        vec3 c = mix(vec3(1.15, .22, .012), vec3(2.4, 1.0, .16), uHot * smoothstep(uS, 0., length(vP))) * mix(1.12, .82, smoothstep(uS, -uS, vP.y)); c = mix(c, vec3(1.3, 1.15, .98), aaFill(ar) * uArrow);
        float gl = d > 0. ? exp(-d * .045) * (.16 + 1.3 * uHot) : 0.; fragColor = vec4(c * a + vec3(1., .26, .02) * gl * uA, a); }`, this.btn));
    for (let i = 0; i < 5; i++) this.bars.push(solid(9, 60, [1.0, 0.9, 0.77]));
    const r = mulberry32(3), E: Spark[] = [], P: Spark[] = [];
    for (let i = 0; i < 900; i++) { const a = r() * Math.PI * 2, t0 = (8.6 + 4.6 * r()) * BEAT, yy = lerp(-1500, 40, prog(t0 / BEAT, 8.6, 11.6, ease.outCubic)); E.push({ p: [530 * Math.sin(a), yy + 530 * Math.cos(a), -700 - 150 * r()], v: [(r() - 0.5) * 340 + 260 * Math.sin(a), 160 + 420 * r(), (r() - 0.4) * 500], t0, life: 0.7 + 1.5 * r(), size: 1.0 + 1.9 * r() * r(), drag: 1.1, g: -0.12, heat: 0.95 }); }
    this.embers = new Sparks(E, { grav: 900, len: 0.03, tail: 0.8, twinkle: 0.7 });
    for (let i = 0; i < 260; i++) { const a = r() * Math.PI * 2, v = 120 + 620 * r() * r(); P.push({ p: [BTN.x + 40 * Math.sin(a), BTN.y + 40 * Math.cos(a), 2], v: [v * Math.sin(a), v * Math.cos(a) + 60, 300 * r()], t0: (12.5 + 0.5 * r() * r()) * BEAT, life: 0.25 + 0.5 * r(), size: 0.35 + 0.6 * r() * r(), drag: 3, g: 0.6, heat: 1.05 }); }
    this.pop = new Sparks(P, { grav: 900, len: 0.024 });
    this.scene.add(this.ring.mesh, this.embers.mesh, bx, this.ui.mesh, this.typed.mesh, this.glow.mesh, this.cursor, this.btnMesh, ...this.bars, this.pop.mesh, this.tip.mesh); this.over.add(this.door.mesh);
    let o = 1; for (const m of [this.ring.mesh, this.embers.mesh, bx, this.ui.mesh, this.typed.mesh, this.glow.mesh, this.cursor, this.btnMesh, ...this.bars, this.pop.mesh, this.tip.mesh]) m.renderOrder = o++;
  }
  private count(b: number) { let n = 0; while (n < this.times.length && this.times[n]! <= b) n++; return n; }
  /** x of the cursor after n characters. */
  private at(n: number) { const a = Math.min(n, S.length), d = clamp(n - S.length, 0, 4), q = n > S.length + 4 ? this.wq + 6 : 0; return XR - this.w[a]! - this.wd[d]! - (d ? 6 : 0) - q - 16; }
  private cx(b: number) { const n = this.count(b); if (n === 0) return this.at(0); const x = clamp((b - this.times[n - 1]!) / 0.13); return lerp(this.at(n - 1), this.at(n), ease.outCubic(x)); }
  camera(b: number): CamState {
    const zoom = keys(b, [[7, 2.9], [7.5, 2.75, ease.outSine], [10.9, 1.035, ease.inOutSine], [12.45, 1.10, ease.inOutSine], [12.55, 1.09], [13.95, 5.2, ease.inQuad]]);
    let lag = 0; for (let i = 0; i < 6; i++) lag += this.cx(b - i * 0.09) / 6; // the lens follows the cursor softly
    const f = 1 - ss(8.4, 10.8, b), p = prog(b, 12.35, 13.35, ease.inOutCubic); let tx = lerp(0, lag, f), ty = lerp(-8, TY + 34, f), tz = 0; tx = lerp(tx, BTN.x, p); ty = lerp(ty, BTN.y, p);
    const ry = keys(b, [[7, 0.0], [8.6, -0.30, ease.inOutSine], [11.2, 0.16, ease.inOutSine], [12.4, 0.07, ease.inOutSine], [13.3, 0, ease.inOutSine]]), rx = keys(b, [[7, 0], [8.8, 0.13, ease.inOutSine], [11.4, -0.05, ease.inOutSine], [13.2, 0, ease.inOutSine]]), rz = keys(b, [[7, 0], [8.8, 0.045, ease.inOutSine], [11.4, 0, ease.inOutSine]]);
    const d = D0 / zoom, k = b >= 12.5 ? Math.exp(-(b - 12.5) * 7) : 0;
    return { x: tx + d * Math.sin(ry) * Math.cos(rx), y: ty - d * Math.sin(rx) - 9 * k, z: tz + d * Math.cos(ry) * Math.cos(rx), rx, ry, rz };
  }
  private drawText(b: number) {
    const n = this.count(b), l = this.ty, c = l.ctx, z = this.size, key = n < this.times.length || b < T1 + 0.8 ? '' : 'done'; if (key && key === this.last) return; this.last = key;
    l.clear(); c.setTransform(1, 0, 0, 1, BW / 2, 140); c.direction = 'rtl'; c.textAlign = 'right'; c.textBaseline = 'alphabetic';
    const cream = (x: number) => { const a = lin('#FFB02E'), k = lin(CREAM), f = (i: number) => { const v = lerp(a[i]!, k[i]!, x); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }; return `rgb(${f(0)},${f(1)},${f(2)})`; };
    const na = Math.min(n, S.length), s = S.slice(0, na); c.font = font(AR, z);
    for (let i = 0; i < na; i++) { // every letter keeps its own strip of the word, so the word can be shaped whole and still arrive letter by letter
      if (S[i] === ' ') continue; const age = (b - this.times[i]!) / 0.62, x = clamp(age), e = ease.outCubic(x); if (x <= 0) continue;
      const x1 = XR - this.w[i]! + (i === 0 || S[i - 1] === ' ' ? 14 : 0), x0 = XR - this.w[i + 1]! - (i === na - 1 || S[i + 1] === ' ' ? 14 : 0);
      c.save(); c.beginPath(); c.rect(x0, -z * 1.4, x1 - x0 + 0.6, z * 2.2); c.clip(); c.translate(0, (1 - e) * 26); c.globalAlpha = clamp(x * 3.2); c.fillStyle = cream(ss(0.35, 1, x)); if (e < 0.96) c.filter = `blur(${((1 - e) * 7).toFixed(2)}px)`; c.fillText(s, XR, 0); c.restore();
    }
    const nd = clamp(n - S.length, 0, 4); if (nd > 0) {
      const tn = this.times[S.length + nd - 1]!, k = ease.outCubic(clamp((b - tn) / 0.13)), wNow = lerp(this.wd[nd - 1]!, this.wd[nd]!, k), left = XR - this.w[S.length]! - 6 - wNow; c.direction = 'ltr'; c.textAlign = 'left'; c.font = font(LA, z * 0.86);
      for (let i = 0; i < nd; i++) { const x = clamp((b - this.times[S.length + i]!) / 0.62), e = ease.outCubic(x); c.save(); c.translate(left + this.wd[i]!, (1 - e) * 26 - z * 0.02); c.globalAlpha = clamp(x * 3.2); c.fillStyle = cream(ss(0.35, 1, x)); if (e < 0.96) c.filter = `blur(${((1 - e) * 7).toFixed(2)}px)`; c.fillText(N27[i]!, 0, 0); c.restore(); }
    }
    if (n > S.length + 4) { const x = clamp((b - this.times[S.length + 4]!) / 0.62), e = ease.outCubic(x); c.save(); c.direction = 'rtl'; c.textAlign = 'right'; c.font = font(AR, z); c.translate(XR - this.w[S.length]! - this.wd[4]! - 12, (1 - e) * 26); c.globalAlpha = clamp(x * 3.2); c.fillStyle = cream(ss(0.35, 1, x)); c.fillText(Q, 0, 0); c.restore(); }
    l.upload();
  }
  /** The door, in px from the centre of the frame: [x, y, radius]; radius 0 = shut. */
  doorPx(b: number): [number, number, number] { const r = this.doorR(b); if (r <= 0) return [0, 0, 0]; const p = this.cam.px(BTN.x, BTN.y, 0); return [p[0], p[1], r * p[2]]; }
  private doorR(b: number) { const x = clamp((b - 12.95) / 1.1); return x <= 0 ? 0 : BTN.s * 0.86 + 300 * Math.pow(x, 2.3); }
  render(gl: THREE.WebGLRenderer, out: THREE.WebGLRenderTarget, b: number, t: number, dt: number) {
    const { cam } = this; cam.set((d) => this.camera(b + d / BEAT), dt); this.drawText(b);
    const n = this.count(b), x = this.cx(b), typing = b > T0 && b < T1 + 0.3, born = prog(b, 7.0, 7.42, ease.outQuint), blink = typing || b < T0 ? 1 : (b * 1.1) % 1 < 0.55 ? 1 : 0, gone = 1 - ss(11.9, 12.05, b);
    this.cursor.position.set(x, TY + 34, 1); this.cursor.scale.set(lerp(0.9, 1, born), Math.max(0.10, born), 1); this.cursor.visible = blink * gone > 0.5;
    const tick = n > 0 && n <= this.times.length ? Math.exp(-(b - this.times[n - 1]!) * 9) : 0, near = 1 - ss(8.2, 10.4, b);
    this.tip.set(x, TY + 34, 330 / 2.9 * (1 + 0.6 * tick) * lerp(1, 1.6, 1 - near), this.cursor.visible ? [3.6 * (0.35 + 0.65 * (1 - born) + 0.35 * tick), 1.7 * (0.35 + 0.65 * (1 - born) + 0.35 * tick), 0.42 * (0.35 + 0.65 * (1 - born) + 0.3 * tick)] : null, { z: 2, k: 0.55, ray: 0.9 * (1 - born) });
    this.typed.set({ x: 0, y: TY + 25, z: 0.5 }); this.ui.set({ x: 0, y: 0, z: 0.4 }, ss(9.4, 10.4, b));
    this.box.uD!.value = prog(b, 7.75, 10.1, ease.inOutSine) * 1.06; this.box.uRun!.value = (b - 7.4) * 0.30; this.box.uIn!.value = ss(7.6, 8.6, b); this.box.uAmb!.value = ss(9.8, 11.8, b);
    const rise = prog(b, 8.6, 11.5, ease.outCubic), beat = Math.exp(-((b % 1) + 0) * 4) * (b > 10 ? 1 : 0);
    this.ring.set(t, b > 8.6 && b < 14 ? { x: 0, y: lerp(-1700, 34, rise), z: -760, r: 556, band: 0.058, flame: 0.30, inner: 0.10, corona: 0.30, gain: 0.95 + 0.2 * beat, hot: 0.98, speed: 0.9 } : null);
    for (const s of [this.embers, this.pop]) s.set(t, cam.v0, cam.v1, cam.focal); this.embers.mesh.visible = b > 8.6; this.pop.mesh.visible = b > 12.5;
    // waveform → square → button → a hole into the next shot
    const w = ss(9.6, 10.4, b), col = prog(b, 11.55, 11.95, ease.inOutCubic), grow = prog(b, 11.82, 12.25, ease.outBack), press = b > 12.38 ? Math.exp(-Math.pow((b - 12.5) / 0.085, 2)) : 0, hot = ss(12.5, 13.0, b);
    this.bars.forEach((m, i) => { const h = 0.30 + 0.62 * Math.abs(Math.sin(b * 5.1 + i * 1.7)) * (0.5 + 0.5 * hash(i, Math.floor(b * 4))); m.visible = w > 0.01 && col < 0.97; m.position.set(BTN.x + (i - 2) * 17 * (1 - col), BTN.y, 0.6); m.scale.set(w, Math.max(0.16, h * (1 - col) + 0.16 * col), 1); });
    this.btn.uS!.value = Math.max(0.01, BTN.s * lerp(0.2, 1, grow) * (1 - 0.15 * press)); this.btn.uR!.value = lerp(0.62, 1, prog(b, 12.55, 13.0, ease.inOutSine)); this.btn.uA!.value = b > 11.82 && b < 13.6 ? 1 : 0; this.btn.uHot!.value = hot; this.btn.uArrow!.value = prog(b, 12.05, 12.3) * (1 - ss(12.72, 12.95, b)); this.btnMesh.position.set(BTN.x, BTN.y, 0.7);
    this.glow.set(BTN.x, BTN.y, 300, hot > 0 ? [2.2 * hot, 0.62 * hot, 0.05 * hot] : null, { z: 3, k: 1.4 });
    const r = this.doorR(b); this.door.set(t, r > 0 ? { x: BTN.x, y: BTN.y, z: 4, r, band: lerp(0.09, 0.045, ss(13, 13.8, b)), flame: 0.36, inner: 0.16, corona: 0.5, gain: 1.15, hot: 1.05, speed: 1.6 } : null);
    clearRT(gl, out, [0.0022, 0.0013, 0.0011]); gl.setRenderTarget(out); gl.render(this.scene, cam.cam);
  }
  renderDoor(gl: THREE.WebGLRenderer, out: THREE.WebGLRenderTarget) { if (!this.door.mesh.visible) return; const a = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(out); gl.render(this.over, this.cam.cam); gl.autoClear = a; }
}

