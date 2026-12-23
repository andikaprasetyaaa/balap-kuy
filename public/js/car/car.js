// Model mobil siap pakai: bodi bercat, roda, pelat nomor, bayangan, dan neon kolong.
import { THREE, U, mat, FOG, LAMPS, PROBE, HEAD, SHADOW, NOISE } from '../gfx/common.js';
import { buildBody } from './shape.js';
import { Paint } from './paint.js';
import { SPECS } from './specs.js';
import { wheelGeometry, wheelMaterial } from './wheels.js';
import { liveryTex, canvas } from '../gfx/textures.js';
import { LIVERIES, CARS } from '../../../shared/cars.js';
import { damp, clamp } from '../../../shared/mathx.js';

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

export const carGeometry = (id, q) => memo(`g${id}${q}`, () => { const S = SPECS[id], { P, out } = buildBody(S, q); if (q >= 1) S.ext(out, P); const g = out.geometry(); g.userData.P = P; const pp = (out.pipes || []).filter((e) => e[1] < 0.6 && e[2] < -1).flatMap(([x, y, z, m]) => (m ? [[x, y, z], [-x, y, z]] : [[x, y, z]])); g.userData.pipes = pp.length ? pp : [[S.W / 3600, 0.29, (S.fo + S.wb / 2 - S.L) / 1000], [-S.W / 3600, 0.29, (S.fo + S.wb / 2 - S.L) / 1000]]; return g; });
export const carTextures = (id, A, aniso) => memo(`t${id}${A}`, () => { const p = new Paint(A), S = SPECS[id]; S.paint(p, S); p.view('s'); for (const z of [S.fo, S.fo + S.wb]) p.ring(z, S.r + 6, S.r + (S.gap ?? 42) + 8, S.r + (S.gap ?? 42) + 8, 14, 'dk'); return p.textures(aniso); });
const wheelGeo = (id, low) => memo(`w${id}${low}`, () => wheelGeometry(SPECS[id], { r35: '#e0701c', gt3rs: '#e8c81a', svj: '#e8c81a', charger: '#5a5f67', ae86: '#7a7f87', ek9: '#c8141c' }[id] || '#c8141c', low));

export function plateTex(text) {
  const [c, g] = canvas(256, 80); g.fillStyle = '#f1f2ee'; g.fillRect(0, 0, 256, 80); g.strokeStyle = '#141518'; g.lineWidth = 5; g.strokeRect(5, 5, 246, 70); g.fillStyle = '#141518'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 44px Barlow'; const m = Math.min(1, 226 / g.measureText(text).width); g.save(); g.translate(128, 34); g.scale(m, 1); g.fillText(text, 0, 0); g.restore(); g.font = '700 15px Barlow'; g.fillText('12 · 99', 128, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function paintMaterial(heads = 1, shadow = 0) {
  return mat({
    defines: { NHEAD: heads, ...(shadow && { USE_SHADOW: 1 }) }, side: THREE.DoubleSide,
    uniforms: { tM: { value: null }, tD: { value: null }, tL: { value: liveryTex() }, uP: { value: new THREE.Color() }, uP2: { value: new THREE.Color() }, uP3: { value: new THREE.Color() }, uLi: { value: 0 }, uDim: { value: new THREE.Vector4(4.5, 1.3, 1.8, 0) }, uTk: { value: new THREE.Vector4() }, uBr: { value: 0 }, uHl: { value: 1 }, uNeon: { value: new THREE.Color(0) }, uGh: { value: 0 }, uFl: { value: new THREE.Color(0) } },
    vs: 'varying vec3 vP, vN, vL, vM; varying vec2 vU; void main(){ vL = position; vM = normal; vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fs: /* glsl */`varying vec3 vP, vN, vL, vM; varying vec2 vU; uniform sampler2D tM, tD, tL; uniform vec3 uP, uP2, uP3, uNeon, uFl; uniform vec4 uDim, uTk; uniform float uLi, uBr, uHl, uGh, uRain; ${FOG} ${LAMPS} ${PROBE} ${HEAD} ${SHADOW} ${NOISE}
      void main(){
        if (uGh > 0.0 && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00583)))) < uGh) discard;
        vec4 m = texture2D(tM, vU); vec3 d = texture2D(tD, vU).rgb; float pa = 1.0 - m.a;
        vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (!gl_FrontFacing) N = -N; float dist = length(cameraPosition - vP);
        vec3 c = uP; vec3 an = abs(normalize(vM));
        if (uLi > 0.5) { // stiker
          vec2 q; float cell = uLi; bool sd = an.x > 0.62; float u = vL.z / uDim.x + 0.5; if (sd) { bool txt = cell < 2.5; q = vec2(vL.x > 0.0 && txt ? 1.0 - u : u, clamp((vL.y - 0.16) / 1.0, 0.0, 1.0)); } else q = vec2(u, clamp(vL.x / uDim.z + 0.5, 0.0, 1.0));
          q = clamp(q, 0.004, 0.996); vec3 l = texture2D(tL, (vec2(mod(cell, 4.0), 1.0 - floor(cell / 4.0)) + q) / vec2(4.0, 2.0)).rgb; c = mix(c, uP2, l.r); c = mix(c, uP3, l.g); }
        float gl = mix(d.b, 0.9, pa); vec3 base = c * pa + m.rgb;
        if (uRain > 0.0 && dist < 16.0) { vec2 r = (abs(N.y) > 0.5 ? vL.xz : vec2(vL.z, vL.y)) * 46.0; vec2 i = floor(r), f = fract(r) - 0.5; vec2 h = h22(i); float dr = smoothstep(0.32, 0.05, length(f - (h - 0.5) * 0.5)) * step(0.55, h.x); N = normalize(N + vec3(f.x, 0.0, f.y) * dr * 0.5 * smoothstep(16.0, 5.0, dist)); }
        float sh = sin(uTk.w), ch = cos(uTk.w); vec3 tp = vec3(uTk.x + (vP.x - uDim.w) * 0.0, vP.y - uTk.y, uTk.z);
        #define TOT(v) vec3((v).x * sh + (v).z * ch, (v).y, -(v).x * ch + (v).z * sh)
        vec3 R = reflect(-V, N); float nv = clamp(dot(N, V), 0.0, 1.0), sf = shadowAt(vP); float ao = mix(0.42, 1.0, smoothstep(0.12, 0.75, vL.y + 0.35 * max(N.y, 0.0)));
        vec3 l = ambient(N) * ao + uSunCol * max(dot(N, uSunDir), 0.0) * sf + lampDiffuse(tp, TOT(N)) + headLight(vP, N) * 0.8;
        float lum = dot(base, vec3(0.3, 0.6, 0.1)); float metal = (1.0 - pa) * smoothstep(0.93, 0.965, gl) * smoothstep(0.12, 0.3, lum);
        vec3 col = base * l * mix(1.0, 0.25, metal) * mix(1.0, 0.72, pa);
        // cat metalik: pantulan lembut diwarnai warna cat + serpihan
        float fk = 0.0; if (dist < 5.0) { vec3 fp = floor(vL * 700.0); fk = step(0.9, h21(fp.xy + fp.z * 7.1)) * smoothstep(5.0, 1.6, dist) * pow(nv, 3.0) * (1.0 - 0.75 * dot(uP, vec3(0.3, 0.6, 0.1))); }
        col += pa * base * probe(R, 5.0) * 1.15 * ao + pa * base * fk * l * 1.6;
        float F = 0.045 + 0.955 * pow(1.0 - nv, 5.0); float lod = mix(6.0, 0.4, gl); vec3 env = probe(R, lod) * smoothstep(-0.55, 0.12, R.y + 0.18);
        col += env * mix(vec3(F * gl * (1.0 + 0.6 * pa)), base * (0.75 + 0.6 * F), metal) * mix(1.0, ao, 0.6);
        float lk = lampStreak(tp, TOT(R), mix(0.5, 0.05, gl)); col += uLampCol * lk * gl * (0.35 + F * 3.0) * 2.2;
        vec3 H = normalize(V + uSunDir); col += uSunCol * pow(max(dot(N, H), 0.0), mix(24.0, 520.0, gl)) * gl * 2.2 * sf;
        // neon kolong merambat di sisi bawah bodi
        col += uNeon * (0.06 + base * 1.2) * smoothstep(0.62, 0.08, vL.y) * (0.65 - 0.6 * N.y);
        col += vec3(1.0, 0.95, 0.88) * d.r * uHl * 7.0 + vec3(1.0, 0.035, 0.045) * d.g * (0.9 + uBr * 6.5);
        col += uFl * (0.25 + pow(1.0 - nv, 2.0) * 2.0); if (uGh > 0.0) col += vec3(0.1, 0.9, 0.85) * pow(1.0 - nv, 2.0) * 1.5;
        gl_FragColor = vec4(applyFog(col, vP), 1.0); }`,
  });
}

let shMat, beamMat;
function undersideMaterial() { // bayangan kontak + kolam cahaya neon
  return mat({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    uniforms: { uB: { value: new THREE.Vector2(0.9, 2.25) }, uNeon: { value: new THREE.Color(0) }, uK: { value: 1 } },
    vs: 'varying vec2 vQ; varying vec3 vP; void main(){ vQ = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fs: `varying vec2 vQ; varying vec3 vP; uniform vec2 uB; uniform vec3 uNeon; uniform float uK; ${FOG} void main(){ vec2 q = abs(vQ) - uB + 0.35; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.35; float a = smoothstep(0.42, -0.45, d) * 0.88 * uK; float n = exp(-max(d + 0.12, 0.0) * 1.9) * smoothstep(-0.75, -0.02, d); vec3 c = uNeon * (n * 0.85 + 0.22 * smoothstep(1.2, -0.6, d)) * uK; float f = 1.0 - fogAmount(vP); gl_FragColor = vec4(c * f, a * f); }`,
  });
}

export class CarModel {
  // o: {car, color, neon, livery, plate}; q: {size: atlas, lod: 0.5|1|2, heads, shadow}
  constructor(o, { size = 1024, lod = 1, heads = 1, shadow = 0, aniso = 4, low = false } = {}) {
    this.opt = { size, lod, aniso }; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.S = SPECS[o.car]; const S = this.S; this.id = o.car;
    this.pm = paintMaterial(heads, shadow); this.mesh = new THREE.Mesh(carGeometry(o.car, lod), this.pm); this.mesh.layers.enable(1); this.body.add(this.mesh);
    const [a, b] = carTextures(o.car, size, aniso); this.pm.uniforms.tM.value = a; this.pm.uniforms.tD.value = b; this.pm.uniforms.uDim.value.set(S.L / 1000, S.H / 1000, S.W / 1000, 0);
    this.wm = wheelMaterial(); this.wheels = new THREE.Mesh(wheelGeo(o.car, low), this.wm); this.root.add(this.wheels);
    this.P = this.mesh.geometry.userData.P; const zf = S.wb / 2000, wx = (z) => (this.P.sideX(z, S.r) - S.tw / 2 - 14) / 1000; this.wx = [wx(S.fo), wx(S.fo + S.wb)]; this.zf = zf; this.r = S.r / 1000;
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(S.W / 1000 + 3.4, S.L / 1000 + 3.4).rotateX(-Math.PI / 2), undersideMaterial()); this.under.material.uniforms.uB.value.set(S.W / 2000 - 0.06, S.L / 2000 - 0.1); this.under.position.set(0, 0.03, (S.fo + S.wb / 2 - S.L / 2) / 1000); this.under.renderOrder = 1; this.root.add(this.under);
    this.plates = []; this.spinF = this.spinR = 0; this.steer = 0; this.roll = 0; this.pitch = 0; this.heave = 0; this.body.position.y = -0.026; this.hot = 0; this.brake = 0; this.style(o);
  }
  style({ color, neon, livery, plate }) {
    const u = this.pm.uniforms, S = this.S; u.uP.value.set(color || '#888'); const L = { h: 0, s: 0, l: 0 }; u.uP.value.getHSL(L); const dark = L.l < 0.16;
    u.uP2.value.set(livery === 'api' ? '#ff5a0c' : livery === 'batik' ? '#7a4316' : livery === 'sirkuit' ? '#19f0d0' : livery === 'macan' ? '#0b0b0d' : dark ? '#e9ecef' : '#0d0d10'); u.uP3.value.set(livery === 'api' ? '#ffd400' : livery === 'batik' ? '#f0c878' : livery === 'macan' ? '#0b0b0d' : livery === 'sirkuit' ? '#ff2e7e' : livery === 'pilox' ? '#ffd400' : '#ff2e7e');
    u.uLi.value = Math.max(0, LIVERIES.findIndex((l) => l.id === livery)); this.neon = neon ? new THREE.Color(neon) : new THREE.Color(0); u.uNeon.value.copy(this.neon).multiplyScalar(0.4); this.under.material.uniforms.uNeon.value.copy(this.neon).multiplyScalar(0.6);
    if (plate !== undefined && plate !== this.plateText) {
      this.plateText = plate; for (const p of this.plates) { p.removeFromParent(); p.material.map?.dispose?.(); p.material.dispose(); } this.plates = []; const t = plateTex(plate); this.pt?.dispose(); this.pt = t;
      const m = mat({ uniforms: { t: { value: t } }, vs: 'varying vec2 vU; varying vec3 vP, vN; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }', fs: `varying vec2 vU; varying vec3 vP, vN; uniform sampler2D t; ${FOG} ${HEAD} void main(){ vec3 n = normalize(vN); vec3 c = texture2D(t, vU).rgb * (ambient(n) * 1.3 + uSunCol * max(dot(n, uSunDir), 0.0) + 0.10 + headLight(vP, n)); gl_FragColor = vec4(applyFog(c, vP), 1.0); }` });
      const mk = (y, front) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.135), m), P = this.P, sk = P.skirt, i = front ? 0 : P.rim.length - 1, v = (P.rim[i][1] - y) / (P.rim[i][1] - P.sill(P.rim[i][2])), p = sk(i, clamp(v, 0, 1)); o.position.set(0, y / 1000, (P.zmid - p[2]) / 1000 + (front ? 0.014 : -0.014)); if (!front) o.rotation.y = Math.PI; this.body.add(o); this.plates.push(o); };
      mk({ r34: 200, supra: 230, rx7: 210, ae86: 430, ek9: 420, evo9: 200, m3csl: 500, gt3rs: 480, svj: 250, gt500: 270, charger: 390, r35: 250 }[this.id] ?? 250, true); mk({ r34: 560, supra: 690, rx7: 540, ae86: 714, ek9: 762, evo9: 860, m3csl: 830, gt3rs: 500, svj: 440, gt500: 640, charger: 410, r35: 670 }[this.id] ?? 560, false);
    }
  }
  // s: {vf, steer, aLat, aLong, brake, braking, nitro}, tk: {s, y, lat, hd}
  update(dt, s = {}, tk) {
    const v = s.vf ?? 0, lim = 38 * Math.max(dt, 0.008) * 60 * 0.05 / this.r; this.spinF += clamp((v / this.r) * dt, -lim, lim); this.spinR += clamp(((v + (s.slip || 0)) / this.r) * dt, -lim * 1.1, lim * 1.1);
    this.steer = damp(this.steer, (s.steer || 0) * 0.5, 14, dt); this.roll = damp(this.roll, clamp((s.aLat || 0) * -0.0042, -0.07, 0.07), 7, dt); this.pitch = damp(this.pitch, clamp((s.aLong || 0) * -0.0021, -0.035, 0.035), 7, dt); this.heave = damp(this.heave, s.heave || 0, 10, dt); this.brake = damp(this.brake, s.brake ? 1 : 0, 18, dt); this.hot = damp(this.hot, s.brake && v > 12 ? 1 : 0, s.brake ? 1.3 : 0.5, dt);
    this.body.rotation.set(this.pitch, 0, this.roll); this.body.position.y = this.heave - 0.026; const w = this.wm.uniforms, rl = this.roll * 0.5; w.uSp.value.set(this.spinF, this.spinR, this.steer, 0); for (let i = 0; i < 4; i++) { const f = i < 2 ? 0 : 1, sd = i % 2 ? -1 : 1; w.uWh.value[i].set(sd * this.wx[f], this.r, (f ? -1 : 1) * this.zf); }
    w.uHot.value = this.hot * this.hot; const u = this.pm.uniforms; u.uBr.value = this.brake; if (tk) { u.uTk.value.set(tk.s, tk.y, tk.lat, tk.hd); w.uTk.value.copy(u.uTk.value); } return rl;
  }
  ghost(k) { this.pm.uniforms.uGh.value = k; this.wm.uniforms.uGh.value = k; this.under.material.uniforms.uK.value = 1 - k; }
  // Titik lampu di koordinat dunia (untuk kilau lensa).
  lamps(kind, out = []) { const S = this.S, P = this.P; if (!this.lp) { this.lp = {}; for (const k of ['head', 'tail']) this.lp[k] = S.lights[k].flatMap(([x, y]) => { const n = P.rim.length; let best = null; for (let i = 0; i < n; i++) { const fr = i < n / 2; if (fr !== (k === 'head')) continue; const v = clamp((P.rim[i][1] - y) / (P.rim[i][1] - P.sill(P.rim[i][2]) || 1), 0, 1), p = P.skirt(i, v), e = Math.abs(p[0] - x) + Math.abs(p[1] - y); if (!best || e < best.e) best = { e, p }; } const z = (P.zmid - best.p[2]) / 1000 + (k === 'head' ? 0.05 : -0.05); return [new THREE.Vector3(x / 1000, y / 1000, z), new THREE.Vector3(-x / 1000, y / 1000, z)]; }); } for (const p of this.lp[kind]) out.push(p.clone().applyMatrix4(this.body.matrixWorld)); return out; }
  dispose() { this.pm.dispose(); this.wm.dispose(); this.under.material.dispose(); this.under.geometry.dispose(); for (const p of this.plates) { p.geometry.dispose(); p.material.dispose(); } this.pt?.dispose(); this.root.removeFromParent(); }
}
export { SPECS, CARS, U, shMat, beamMat };
