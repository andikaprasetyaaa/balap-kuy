// Dunia satu arena: merakit semua bagian, memperbarui animasi, dan membersihkannya lagi.
import { THREE, U } from '../gfx/common.js';
import { propMaterial, Geo } from '../gfx/geo.js';
import { buildTrackMesh, PROFILES } from './trackmesh.js';
import { THEMES } from './themes.js';
import { Place } from './place.js';
import { makeBuildings, makeGlows, makeSigns, makeSky, makeWeather } from './parts.js';
import { asphaltTex, graffitiTex, shopTex, signAtlas, spriteTex, SPR } from '../gfx/textures.js';
import { rng, lerp, mod } from '../../../shared/mathx.js';
import { getTrack } from '../../../shared/room.js';
import { BUILD } from './arenas.js';

export class World {
  constructor(pipe, id) {
    this.pipe = pipe; this.id = id; this.T = getTrack(id); this.th = THEMES[id]; this.q = pipe.q;
    this.scene = new THREE.Scene(); this.anim = []; this.root = new THREE.Group(); this.scene.add(this.root);
    this.r = rng(1000 + id.length * 77 + id.charCodeAt(1));
    this.geo = new Geo(); this.buildings = []; this.signs = []; this.glows = [];
  }

  applyTheme() {
    const t = this.th, T = this.T, C = (u, h, k = 1) => U[u].value.set(h).multiplyScalar(k);
    C('uFogCol', t.fog.col); C('uFogSun', t.fog.sun); U.uFogDen.value = t.fog.den; U.uFogH.value = t.fog.h; U.uFogY.value = 0;
    U.uSunDir.value.set(...t.sun.dir).normalize(); C('uSunCol', t.sun.col, t.sunK || 1); C('uAmbUp', t.amb.up); C('uAmbDn', t.amb.dn);
    let hw = 0; for (let i = 0; i < T.n; i++) hw += T.hw[i] / T.n;
    this.lampLat = hw + T.shoulder + t.lamp.out - (t.lamp.arm ?? 1.9);
    const n = Math.max(2, Math.round(T.len / t.lamp.step / 2) * 2); this.lampN = n; this.lampStep = T.len / n;
    C('uLampCol', t.lamp.col); U.uLampInt.value = t.lamp.int; U.uLampStep.value = this.lampStep; U.uLampLat.value = this.lampLat; U.uLampH.value = t.lamp.h;
    U.uWet.value = t.wet; U.uRain.value = t.rain; U.uTrackLen.value = T.len; U.uProbeInt.value = t.probeK;
    this.pipe.fx.expo = t.expo; this.pipe.shadowOn = !!t.sunK;
  }

  async build(step = () => {}) {
    const { T, th, q, scene, root } = this;
    this.applyTheme();
    this.tex = { asph: asphaltTex(q.name === 'rendah' ? 256 : 512, Math.min(q.aniso, this.pipe.maxAniso)), graf: graffitiTex(q.dens > 0.6).tex };
    this.atlas = signAtlas(q.dens > 0.6);
    this.place = new Place(T);
    this.sky = makeSky(th); scene.add(this.sky);
    await step(0.1);
    root.add(buildTrackMesh(T, th, q, this.tex));
    await step(0.3);
    this.lampsAndGantry();
    BUILD[this.id](this);
    await step(0.55);
    this.flushGeo();
    if (this.buildings.length) root.add(makeBuildings(this.buildings, th, q, shopTex()));
    if (this.signs.length) root.add(makeSigns(this.signs, this.atlas));
    if (this.glows.length) root.add(makeGlows(this.glows, SPR.glow, spriteTex()));
    if (th.weather) { this.weather = makeWeather(th.weather[0], Math.round(th.weather[1] * q.part), th); scene.add(this.weather); }
    await step(0.7);
    // Potret lingkungan di beberapa titik lintasan untuk pantulan.
    const n = q.probes, pts = []; for (let k = 0; k < n; k++) { const i = Math.floor((k / n) * T.n); pts.push({ x: T.x[i], y: T.y[i], z: T.z[i] }); }
    if (this.weather) this.weather.visible = false;
    this.probes = this.pipe.probes(scene, pts);
    if (this.weather) this.weather.visible = true;
    this.updateProbe(0);
    await step(1);
    return this;
  }

  flushGeo(opt) {
    if (this.geo.count) { const m = new THREE.Mesh(this.geo.build(), propMaterial({ shadow: !!this.q.shadow, ...opt })); if (opt?.cast) m.layers.enable(1); this.root.add(m); this.geo = new Geo(); return m; }
  }

  updateProbe(s) {
    const n = this.probes.length, f = mod(s / this.T.len, 1) * n, a = Math.floor(f) % n;
    U.uProbeA.value = this.probes[a].texture; U.uProbeB.value = this.probes[(a + 1) % n].texture; U.uProbeMix.value = f - Math.floor(f);
  }

  lampsAndGantry() {
    const { T, th, geo: g } = this, L = th.lamp;
    this.lampPos = [];
    for (let k = 0; k < this.lampN; k++) {
      const s = (k + 0.5) * this.lampStep, i = Math.floor(s / T.ds) % T.n, sd = k % 2 ? -1 : 1;
      if (T.tunnel[i]) continue;
      const base = sd * (T.hw[i] + T.shoulder + L.out + 0.25), head = sd * this.lampLat, bx = T.x[i] + T.rx[i] * base, bz = T.z[i] + T.rz[i] * base, y = T.y[i] + T.bank[i] * base;
      const hx = T.x[i] + T.rx[i] * head, hz = T.z[i] + T.rz[i] * head, hy = T.y[i] + L.h;
      this.lampPos.push({ x: hx, y: hy, z: hz, bx, bz, by: y, i, sd });
      g.setTrack(null).at(0, 0, 0);
      g.bar([bx, y - 0.4, bz], [bx, hy - 0.5, bz], 0.09, '#3a3d46', 0, 6); g.bar([bx, hy - 0.5, bz], [hx, hy + 0.12, hz], 0.06, '#3a3d46', 0, 5);
      g.at(hx, hy + 0.02, hz, T.hd[i]).box(0.34, 0.1, 0.95, '#23252c').box(0.26, 0.03, 0.8, L.col, 7, -0.03);
      this.glows.push({ x: hx, y: hy - 0.1, z: hz, s: 3.6, c: L.col, k: 0.85 * L.int });
    }
    // Gerbang start
    const i = 0, W = T.hw[0] + T.shoulder + 0.9, y = T.y[0], H = 7.4;
    g.setTrack(T, 0);
    for (const sd of [-1, 1]) {
      const x = T.x[i] + T.rx[i] * sd * W, z = T.z[i] + T.rz[i] * sd * W;
      for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) g.at(x + a, y, z + b).box(0.12, H, 0.12, '#30333d');
      for (let k = 0; k < 7; k++) g.at(x, y + k * 1.05, z, T.hd[i]).box(0.9, 0.07, 0.9, '#262932').box(0.94, 0.05, 0.94, k % 2 ? th.neonA : th.neonB, 1.6, 0.4);
    }
    g.at(T.x[i], y + H, T.z[i], T.hd[i]).box(W * 2 + 1.2, 0.2, 1.1, '#23262f').box(W * 2 + 1.2, 0.2, 1.1, '#23262f', 0, 2.0).box(W * 2 + 1.3, 0.07, 1.16, th.neonA, 2.4, 2.24).box(W * 2 + 1.3, 0.07, 1.16, th.neonB, 2.4, -0.1);
    g.box(W * 2 + 0.4, 1.8, 0.5, '#0a0b10', 0, 0.2);
    const ry = T.hd[i] + Math.PI, sx = Math.sin(ry), sz = Math.cos(ry);
    this.signs.push({ x: T.x[i] + sx * 0.6, y: y + H + 1.1, z: T.z[i] + sz * 0.6, ry, w: 6.4, h: 1.74, uv: this.atlas.L[0], mode: 2 });
    for (const q of [-1, 1]) this.signs.push({ x: T.x[i] + sx * 0.6 + T.rx[i] * q * 5.6, y: y + H + 1.1, z: T.z[i] + sz * 0.6 + T.rz[i] * q * 5.6, ry, w: 4.6, h: 1.74, uv: this.atlas.L[q > 0 ? 6 : 1], mode: 2 });
    this.signs.push({ x: T.x[i] - sx * 0.6, y: y + H + 1.1, z: T.z[i] - sz * 0.6, ry: T.hd[i], w: 6.4, h: 1.74, uv: this.atlas.L[2], mode: 2 });
  }

  // Papan yang menghadap jalan di sampel i, sisi sd, sejauh off dari tepi.
  roadSign(i, sd, off, y, w, h, uv, opt = {}) {
    const T = this.T; i = mod(i, T.n);
    const lat = sd * (T.hw[i] + T.shoulder + off), nx = -sd * T.rx[i], nz = -sd * T.rz[i];
    const turn = opt.turn ?? 0; // memutar sedikit ke arah datangnya mobil
    const ry = Math.atan2(nx - T.tx[i] * turn, nz - T.tz[i] * turn);
    this.signs.push({ x: T.x[i] + T.rx[i] * lat, z: T.z[i] + T.rz[i] * lat, y: (opt.abs ? 0 : T.y[i]) + y, ry, w, h, uv, mode: opt.mode, flip: opt.flip });
  }

  update(dt, cam, car) {
    for (const f of this.anim) f(dt, U.uTime.value, cam, car);
    if (car) { this.updateProbe(car.s); if (this.weather) this.weather.userData.vel.set(car.vx, 0, car.vz); }
  }

  dispose() {
    const seen = new Set();
    this.scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); m.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    for (const p of this.probes || []) p.dispose();
    this.probes = null;
  }
}
export { lerp, PROFILES };
