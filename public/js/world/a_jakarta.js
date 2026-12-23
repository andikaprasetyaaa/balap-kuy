// Neo Jakarta: jalan protokol yang basah, ruko berpapan neon, kabel semrawut, menara, dan monumen berlampu.
import { THREE, U, mat, FOG, NOISE } from '../gfx/common.js';
import { makeSkyTraffic, c3 } from './parts.js';
import { canvas } from '../gfx/textures.js';
import { mod } from '../../../shared/mathx.js';

const TONE = ['#5d5f70', '#4c5262', '#6b6472', '#46505f', '#75645e', '#566a74', '#7a7468'];
const AWN = [['#e8413c', '#f2ede0'], ['#2b6cc4', '#f2ede0'], ['#f4b41a', '#3a2a1a'], ['#2f9e5a', '#f2ede0'], ['#d94f9a', '#2a1a2a'], ['#f07a28', '#2a2a30']];

export function jakarta(w) {
  const { T, th, geo: g, r, place, q, atlas } = w;
  groundPlane(w, -0.35, '#4a4b55');

  // Ruko di pinggir jalan dengan papan neon.
  const step = 1;
  for (const sd of [-1, 1]) for (let i = 0; i < T.n;) {
    const W = r.range(11, 19), D = r.range(9, 14), n = Math.ceil(W / T.ds);
    const c = mod(i + (n >> 1), T.n);
    if (T.bridge[c] && T.y[c] > 2.5) { i += n; continue; }
    const off = th.walk + 0.6 + D / 2, p = place.side(c, sd * (T.hw[c] + T.shoulder + off));
    if (place.rect(p.x, p.z, D, W, p.hd, 0.6, th.walk + 0.2)) {
      const h = r.range(8, 17), seed = r();
      w.buildings.push({ x: p.x, z: p.z, w: D, d: W - 0.6, h, ry: p.hd, seed, style: r.chance(0.6) ? 0 : 3, lit: 0.5, shop: 1, col: r.pick(TONE) });
      const f = th.walk + 0.3, uv = atlas.H[r.int(0, atlas.jpStart - 1)], sw = Math.min(W - 2, r.range(6.5, 9.5));
      w.roadSign(c, sd, f, 5.3 + r() * 0.5, sw, sw * 0.375, uv, { mode: r.chance(0.16) ? 1 : 0 });
      if (r.chance(0.55)) { const vh = r.range(5, 8), j = c + (n >> 1) - 1, s2 = place.side(j, sd * (T.hw[mod(j, T.n)] + T.shoulder + th.walk - 0.7)); w.signs.push({ x: s2.x, z: s2.z, y: 5.4 + vh / 2, ry: s2.hd + Math.PI, w: vh * 0.267, h: vh, uv: r.pick(atlas.V), mode: r.chance(0.12) ? 1 : 0 }); }
      if (r.chance(0.4) && h > 11) w.roadSign(c, sd, f - 0.1, h - 2.4, sw * 0.8, sw * 0.3, atlas.H[r.int(0, atlas.jpStart - 1)]);
      rooftop(w, p, D, W, h); awning(w, c, sd, W);
    }
    i += n * step + r.int(0, 2);
  }
  // Landmark di ujung dua lintasan lurus; koridor pandangnya dibebaskan dari menara.
  gunungan(w, -4, 0, 470, 88); place.rect(0, 392, 46, 130, 0, 0, -99); monas(w, -430, 44); place.rect(-335, 56, 150, 44, 0, 0, -99);
  // Menara di belakang ruko.
  const rows = [[24, 26, 50, 130], [58, 34, 70, 190], [105, 44, 80, 230]];
  rows.forEach(([off, sz, h0, h1], ri) => {
    if (q.dens < 0.6 && ri === 2) return;
    for (const sd of [-1, 1]) for (let i = r.int(0, 10); i < T.n; i += Math.round((sz + r.range(4, 22)) / T.ds)) {
      const a = r.range(sz * 0.6, sz), b = r.range(sz * 0.6, sz), p = place.side(i, sd * (T.hw[i] + T.shoulder + off + a / 2 + r() * 10));
      if (!place.rect(p.x, p.z, a, b, p.hd, 3, 14)) continue;
      const h = r.range(h0, h1) * (0.7 + 0.6 * r()), st = r.int(0, 3), col = r.pick(TONE), seed = r();
      w.buildings.push({ x: p.x, z: p.z, w: a, d: b, h, ry: p.hd, seed, style: st, lit: r.range(0.22, 0.5), col });
      if (h > 90 && r.chance(0.6)) { w.buildings.push({ x: p.x, z: p.z, y: h, w: a * 0.6, d: b * 0.6, h: h * 0.22, ry: p.hd, seed: r(), style: st, lit: 0.35, col }); g.setTrack(null).at(p.x, h * 1.22, p.z).cyl(0.35, 0.08, 22, 5, '#333740'); w.glows.push({ x: p.x, y: h * 1.22 + 22, z: p.z, s: 9, c: '#ff2020', k: 1.6, blink: 0.1 + r() }); }
      if (ri < 2 && r.chance(0.42)) { // layar LED raksasa di dinding menara menghadap jalan
        const lw = b * 0.82, y = r.range(18, Math.min(h - 8, 62)), nx = -sd * T.rx[i], nz = -sd * T.rz[i];
        w.signs.push({ x: p.x + nx * (a / 2 + 0.35), z: p.z + nz * (a / 2 + 0.35), y, ry: Math.atan2(nx, nz), w: lw, h: lw * 0.375, uv: r.pick(atlas.L), mode: 2 });
      } else if (ri === 0 && r.chance(0.5)) { const vh = r.range(14, 26), nx = -sd * T.rx[i], nz = -sd * T.rz[i]; w.signs.push({ x: p.x + nx * (a / 2 + 1.6) - T.tx[i] * b * 0.46, z: p.z + nz * (a / 2 + 1.6) - T.tz[i] * b * 0.46, y: 14 + vh / 2, ry: p.hd + Math.PI, w: vh * 0.267, h: vh, uv: r.pick(atlas.V) }); }
    }
  });
  pillars(w, 26);
  cables(w);
  for (const f of [0.045, 0.2, 0.83]) footbridge(w, T.at(f));
  if (q.dens > 0.5) w.root.add(makeSkyTraffic([
    { a: [-700, 74, 180], b: [700, 82, 220], v: 38 }, { a: [700, 92, 212], b: [-700, 84, 170], v: 44 },
    { a: [60, 66, -800], b: [90, 74, 800], v: 40 }, { a: [84, 86, 800], b: [48, 80, -800], v: 46 }, { a: [-600, 110, -420], b: [650, 118, -120], v: 52 },
  ], Math.round(150 * q.dens)));
}

// Tenda toko bergaris di atas etalase.
function awning(w, i, sd, W) {
  const { T, geo: g, th, r } = w, [a, b] = r.pick(AWN), n = Math.round(W / 1.15), lat = sd * (T.hw[i] + T.shoulder + th.walk + 0.6), x = T.x[i] + T.rx[i] * lat, z = T.z[i] + T.rz[i] * lat, y = T.y[i] - 0.05;
  g.setTrack(T, i).at(x, y, z, Math.atan2(-sd * T.rx[i], -sd * T.rz[i])); const d = r.range(1.3, 1.9), y0 = 4.35, y1 = 3.55, w0 = (W - 1.4) / n;
  for (let k = 0; k < n; k++) { const l = -(W - 1.4) / 2 + k * w0, c = k % 2 ? a : b; g.quad([l, y1, d], [l + w0, y1, d], [l + w0, y0, 0], [l, y0, 0], c, 0.05); g.quad([l, y1 - 0.28, d], [l + w0, y1 - 0.28, d], [l + w0, y1, d], [l, y1, d], c, 0.08); g.quad([l + w0, y1 - 0.02, d], [l, y1 - 0.02, d], [l, y0 - 0.02, 0], [l + w0, y0 - 0.02, 0], c, 0.22); }
}

export function rooftop(w, p, D, W, h) {
  const { geo: g, r } = w; g.setTrack(null);
  const c = Math.cos(p.hd), s = Math.sin(p.hd), at = (lx, lz) => [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
  for (let k = 0; k < 3; k++) {
    const [x, z] = at((r() - 0.5) * D * 0.7, (r() - 0.5) * W * 0.7), t = r();
    if (t < 0.4) { g.at(x, h, z, p.hd); g.box(1.5, 1, 1.2, '#4a4d55'); g.box(1.52, 0.1, 1.22, '#1b1c20', 0, 0.45); }
    else if (t < 0.7) { g.at(x, h, z); g.cyl(0.9, 0.9, 1.9, 10, '#d9731a').cyl(0.95, 0.1, 0.4, 10, '#b35c12', 0, 1.9); for (const a of [-0.6, 0.6]) g.box(0.12, 0.01, 0.12, '#222', 0, 0); } // toren air oranye
    else { g.at(x, h, z).bar([0, 0, 0], [0, 4.5, 0], 0.04, '#555'); for (let j = 0; j < 4; j++) g.bar([-0.7 + j * 0.05, 3 + j * 0.4, 0], [0.7 - j * 0.05, 3 + j * 0.4, 0], 0.025, '#666'); }
  }
}

// Kolong & tiang jalan layang.
export function pillars(w, gap, ground = -0.35, minH = 3.2) {
  const { T, geo: g, place, th } = w;
  for (let i = 0; i < T.n; i += Math.round(gap / T.ds)) {
    if (!T.bridge[i] || T.y[i] - ground < minH) continue;
    // jangan menaruh tiang di tengah jalan yang lewat di bawahnya
    let ok = true;
    for (let j = 0; j < T.n && ok; j += 2) { const d = Math.abs(j - i); if (Math.min(d, T.n - d) > 30 && T.y[i] - T.y[j] > 4 && Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j]) < T.hw[j] + 5) ok = false; }
    if (!ok) continue;
    const y = T.y[i] - 1.5, h = y - ground;
    g.setTrack(null).at(T.x[i], ground, T.z[i], T.hd[i]).box(2.4, h - 1.2, 2, '#4b4b52').box(2.5, 0.12, 2.1, th.neonA, 1.8, Math.min(3, h * 0.5)).box(T.hw[i] * 1.5, 1.2, 2.2, '#45454c', 0, h - 1.2);
  }
}

export function cables(w) {
  const { lampPos: L, geo: g, r, T } = w; g.setTrack(null).at(0, 0, 0);
  for (const sd of [-1, 1]) {
    const P = L.filter((p) => p.sd === sd);
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length]; if (Math.hypot(a.bx - b.bx, a.bz - b.bz) > w.lampStep * 2.6 || Math.abs(a.y - b.y) > 4) continue;
      for (let j = 0; j < 4; j++) g.cable([a.bx, a.y - 0.9 - j * 0.32, a.bz], [b.bx, b.y - 0.9 - j * 0.32, b.bz], 0.7 + r() * 1.1, 0.022, '#050507', 0, 7);
      if (r.chance(0.35)) g.at(a.bx, a.y - 2.6, a.bz).box(0.5, 0.7, 0.4, '#3c4048').at(0, 0, 0);
    }
  }
  // kabel menyeberang jalan
  for (let k = 0; k < L.length - 1; k += 3) { const a = L[k], b = L[k + 1]; if (T.bridge[a.i] || Math.abs(a.y - b.y) > 3) continue; for (let j = 0; j < 3; j++) g.cable([a.bx, a.y - 0.6 - j * 0.3, a.bz], [b.bx, b.y - 0.6 - j * 0.25, b.bz], 0.9 + r(), 0.02, '#050507', 0, 8); }
}

export function footbridge(w, i) {
  const { T, geo: g, th, atlas, r } = w, W = T.hw[i] + T.shoulder + 3.2, y = T.y[i] + 6.7, ry = T.hd[i];
  g.setTrack(T, i).at(T.x[i], y, T.z[i], ry).box(W * 2, 0.35, 3, '#3b3d45').box(W * 2, 0.08, 3.08, th.neonB, 2.4, -0.08);
  for (const z of [-1.5, 1.5]) { g.at(T.x[i], y, T.z[i], ry).push().local(0, 0.35, z); for (let k = -10; k <= 10; k++) g.push().local((k / 10) * W, 0, 0).box(0.06, 1.1, 0.06, '#666a74').pop(); g.box(W * 2, 0.07, 0.07, '#8a8e98', 0, 1.1).box(W * 2, 0.05, 0.05, '#666a74', 0, 0.55).pop(); }
  for (let k = -3; k <= 3; k++) g.at(T.x[i], y, T.z[i], ry).push().local((k / 3) * W * 0.96, 0.35, 0).box(0.1, 2.5, 2.8, '#2c2e36', 0, 0, 'tb').pop();
  g.at(T.x[i], y + 2.85, T.z[i], ry).box(W * 2, 0.1, 3.4, '#31343d');
  for (const sd of [-1, 1]) g.at(T.x[i], T.y[i] - 0.4, T.z[i], ry).push().local(sd * (W - 0.8), 0, 0).box(0.7, 7.1, 1.2, '#494b54').pop();
  const n = Math.PI, s = Math.sin(ry + n), c = Math.cos(ry + n);
  w.signs.push({ x: T.x[i] + s * 1.75, y: y + 1.35, z: T.z[i] + c * 1.75, ry: ry + n, w: 7.4, h: 2.4, uv: r.pick(atlas.L), mode: 2 });
}

// Monumen obelisk berpuncak api emas, dengan garis LED.
function monas(w, x, z) {
  const { geo: g, th } = w; g.setTrack(null);
  g.at(x, -0.3, z, Math.PI / 4).lathe([[34, 0], [34, 1.4], [30, 1.4], [30, 2.4], [0, 2.4]], 4, '#5b5a62', 0, true);
  g.lathe([[7, 2.4], [6, 9], [21, 15], [22, 17.5], [6, 17.6]], 4, '#8b8a92', 0, true);
  g.lathe([[4.6, 17], [2.0, 106], [6.4, 109], [6.6, 111], [2.4, 111.2]], 4, '#a5a4ac', 0, true);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; g.bar([Math.sin(a) * 4.7, 17, Math.cos(a) * 4.7], [Math.sin(a) * 2.1, 106, Math.cos(a) * 2.1], 0.22, k % 2 ? th.neonA : th.neonB, 3.2, 4); }
  g.lathe([[22.2, 16.6], [22.2, 17.3]], 4, '#ffd36b', 2.6, true);
  g.at(x, 111, z).lathe([[2.2, 0], [4.4, 2.6], [3.6, 6], [2.3, 9], [1.5, 11.5], [0.4, 15], [0, 15.4]], 12, '#ffb52e', 2.8);
  w.glows.push({ x, y: 118, z, s: 58, c: '#ffa02a', k: 0.55 });
  w.place.circle(x, z, 36, 0);
}

// Hologram gunungan wayang raksasa yang melayang di atas kota.
let gun;
export function gununganTex() {
  if (gun) return gun;
  const [c, g] = canvas(512, 768); g.lineCap = g.lineJoin = 'round';
  const out = (k) => { g.beginPath(); g.moveTo(256, 20); g.bezierCurveTo(300, 150, 470 * k + 256 * (1 - k), 300, 440 * k + 256 * (1 - k), 500); g.bezierCurveTo(420 * k + 256 * (1 - k), 600, 400 * k + 256 * (1 - k), 640, 392 * k + 256 * (1 - k), 742); g.lineTo(120 * k + 256 * (1 - k), 742); g.bezierCurveTo(112 * k + 256 * (1 - k), 640, 92 * k + 256 * (1 - k), 600, 72 * k + 256 * (1 - k), 500); g.bezierCurveTo(42 * k + 256 * (1 - k), 300, 212, 150, 256, 20); g.closePath(); };
  g.fillStyle = 'rgba(80,80,120,.22)'; out(1); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 9; out(1); g.stroke(); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.8)'; g.save(); g.translate(256, 420); g.scale(0.88, 0.9); g.translate(-256, -420); out(1); g.stroke(); g.restore();
  g.lineWidth = 9; g.beginPath(); g.moveTo(256, 120); g.lineTo(256, 560); g.stroke();
  for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const y = 200 + k * 45, l = 26 + k * 17; g.lineWidth = 6; g.beginPath(); g.moveTo(256, y + 30); g.bezierCurveTo(256 + s * l * 0.6, y + 22, 256 + s * l, y + 6, 256 + s * l, y - 14); g.bezierCurveTo(256 + s * l, y - 34, 256 + s * (l - 24), y - 30, 256 + s * (l - 20), y - 14); g.stroke(); g.beginPath(); g.arc(256 + s * (l + 10), y + 10, 5, 0, 7); g.fillStyle = '#fff'; g.fill(); }
  g.lineWidth = 6; g.strokeRect(196, 610, 120, 132); g.beginPath(); g.moveTo(180, 612); g.lineTo(256, 566); g.lineTo(332, 612); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(256, 610); g.lineTo(256, 742); g.stroke();
  for (const s of [-1, 1]) { g.lineWidth = 7; g.beginPath(); g.moveTo(256 + s * 80, 740); g.bezierCurveTo(256 + s * 150, 720, 256 + s * 80, 660, 256 + s * 130, 630); g.bezierCurveTo(256 + s * 150, 612, 256 + s * 120, 596, 256 + s * 104, 616); g.stroke(); }
  gun = new THREE.CanvasTexture(c); gun.colorSpace = THREE.NoColorSpace; return gun;
}
export function gunungan(w, x, y, z, s = 62, ca, cb) {
  const { th } = w, m = mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: gununganTex() }, a: { value: c3(ca || th.neonA) }, b: { value: c3(cb || th.neonB) } },
    vs: 'varying vec2 vU; varying vec3 vP; uniform float uTime; void main(){ vU = uv; float a = uTime * 0.25; vec3 p = position; p.xz = vec2(p.x * cos(a), p.x * sin(a)); vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fs: `uniform sampler2D t; uniform vec3 a, b; varying vec2 vU; varying vec3 vP; ${FOG} ${NOISE} void main(){ float gl = step(0.985, h11(floor(uTime * 9.0))) * 0.03; vec2 u = vU; u.x += gl * (h11(floor(u.y * 30.0) + floor(uTime * 20.0)) - 0.5); vec4 q = texture2D(t, u); float sc = 0.62 + 0.38 * sin(vU.y * 260.0 - uTime * 7.0); float sw = 0.75 + 0.6 * smoothstep(0.08, 0.0, abs(fract(vU.y - uTime * 0.12) - 0.5)); vec3 c = mix(a, b, vU.y + 0.25 * sin(uTime + vU.x * 4.0)) * q.r * q.a * sc * sw * 1.5; gl_FragColor = vec4(c * (1.0 - fogAmount(vP) * 0.7), 0.0); }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 1.5, 1, 1), m); o.position.set(x, y + s * 0.6, z); o.renderOrder = 4; w.root.add(o);
  w.geo.setTrack(null).at(x, -0.3, z).cyl(9, 7, 6, 12, '#24262f').cyl(7.4, 7.4, 0.5, 24, ca || th.neonA, 3, 6);
  w.place.circle(x, z, 10, 0);
}

export function groundPlane(w, y, col = '#1b1c22', size = 2600) {
  const m = mat({
    uniforms: { t: { value: w.tex.asph.map }, c: { value: c3(col) } },
    vs: 'varying vec3 vP; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); vP = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fs: `varying vec3 vP; uniform sampler2D t; uniform vec3 c; uniform float uWet; ${FOG} void main(){ vec4 a = texture2D(t, vP.xz * 0.05), b = texture2D(t, vP.xz * 0.011); vec3 k = c * (0.5 + 0.7 * a.r) * (0.6 + 0.7 * b.g); vec2 g = abs(fract(vP.xz * 0.25) - 0.5); k *= 0.8 + 0.2 * step(0.02, min(g.x, g.y)); vec3 l = ambient(vec3(0,1,0)) + uSunCol * max(uSunDir.y, 0.0); gl_FragColor = vec4(applyFog(k * l * 1.2, vP), 1.0 - 0.3 * uWet * b.a); }`,
  });
  const p = new THREE.PlaneGeometry(size, size); p.rotateX(-Math.PI / 2);
  const o = new THREE.Mesh(p, m); o.position.set(0, y, 0); w.root.add(o); return o;
}
export { U };
