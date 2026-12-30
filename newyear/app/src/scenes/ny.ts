// «ماذا تريد من 2027؟» — the director: which shots are on, and how one becomes the next. Beats, not seconds: beat k is at k · 60/127.06 s;
// the music comes in on beat 4, its drop is beat 36 (17.0 s) = zero.
import type * as THREE from 'three';
import { Scene, type Frame, type PostOverrides } from '../engine/scene';
import { clamp, smoothstep as ss } from '../engine/util';
import { BEAT } from './_kit';
import { Intro } from './_a';
import { Ask } from './_b';
import { Wall } from './_c';
import { Eclipse, Phone } from './_d';
import { Finale } from './_f';

export default class NewYear extends Scene {
  private a!: Intro; private b!: Ask; private c!: Wall; private e!: Eclipse; private d!: Phone; private f!: Finale;
  override async init() {
    this.a = new Intro(); this.b = new Ask(); this.c = new Wall(); this.e = new Eclipse(); this.d = new Phone(this.e); this.f = new Finale();
    await Promise.all([this.c.init(), this.d.init(this.ctx.renderer), this.f.init()]);
  }
  override async prepare(t0: number, t1: number) { await this.c.prepare(t0 / BEAT, t1 / BEAT); }
  render(f: Frame, out: THREE.WebGLRenderTarget): PostOverrides {
    const gl = this.ctx.renderer, t = f.t, b = t / BEAT, dt = Math.min(f.dt || 1 / 120, 1 / 60);
    if (b < 7.02) this.a.render(gl, out, b, t, dt);
    else if (b < 14.05) { this.b.render(gl, out, b, t, dt); const d = this.b.doorPx(b); if (d[2] > 0) this.c.render(gl, out, b, t, dt, d); this.b.renderDoor(gl, out); }
    else if (b < 28.42) this.c.render(gl, out, b, t, dt, null);
    else if (b < 31.97) this.d.render(gl, out, b, t, dt);
    else if (b < 36) this.e.render(gl, out, 1080, 1920, b, t, dt);
    else this.f.render(gl, out, b, t, dt);
    const dive = Math.max(ss(5.6, 6.2, b) * (1 - ss(6.5, 7.0, b)), b < 28.42 ? ss(27.7, 28.4, b) : 0, ss(31.3, 31.9, b) * (1 - ss(31.95, 32.2, b)) * 0.7), flash = b >= 36 ? 1.0 * Math.exp(-(b - 36) * 26) : 0;
    return { exposure: 1, bloom: 0.42, bloomThreshold: 1.05, bloomKnee: 0.5, bloomRadius: 0.8, halation: 0, ca: 0.55 + 1.6 * dive, grain: 0.022, vignette: 0.3, punch: 0, zblur: 0.55 * dive, flash, fade: Math.max(1 - clamp((b + 0.02) / 0.05), ss(51.2, 51.95, b)) };
  }
}
