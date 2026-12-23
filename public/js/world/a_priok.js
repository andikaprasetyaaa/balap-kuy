// Dermaga Priok: labirin peti kemas, derek raksasa, kapal kargo, tangki, dan suar api kilang.
import { THREE, mat, FOG, NOISE, HEAD, LAMPS } from '../gfx/common.js';
import { makeWater, makePlume, c3 } from './parts.js';
import { slab } from './a_wangan.js';
import { canvas } from '../gfx/textures.js';
import { cables } from './a_jakarta.js';

const BOX = ['#b8452e', '#2f6ea8', '#d79a24', '#3b8a5a', '#8a8f98', '#7a3b8a', '#c9c4b8', '#1f4a5c', '#d1622a', '#a02a3a'];

export function priok(w) {
  const { T, th, geo: g, r, q, place, atlas } = w;
  slab(w, -78, 900, -720, 720, -0.35, '#5a544c'); w.root.add(makeWater(-5, th, { deep: '#080d12', shallow: '#1c2428' }));
  const list = [], gap = q.dens > 0.8 ? 1 : 0.72;
  // blok peti kemas berjajar mengikuti sumbu z
  for (let x = -46; x < 640; x += 11.5) for (let z = -430; z < 430; z += 15.5) {
    const e = place.edge(x, z, 70); if (e > 95 && r.chance(0.5)) continue; if (r() > gap || r.chance(0.12)) continue;
    if (!place.rect(x, z, 8.2, 12.6, 0, 1.2, 3.2)) continue; const hi = e < 14 ? r.int(1, 3) : r.int(1, 5);
    for (let k = 0; k < 3; k++) { const n = Math.max(1, hi - r.int(0, 2)); for (let j = 0; j < n; j++) list.push({ x: x + (k - 1) * 2.62 + (r() - 0.5) * 0.12, y: -0.3 + j * 2.6, z: z + (r() - 0.5) * 0.5, c: r.pick(BOX), s: r() }); }
  }
  w.root.add(containers(w, list));
  for (const z of [-210, -60, 95, 250]) crane(w, -58, z, r.chance(0.5) ? '#d8452a' : '#2f7ab8'); ship(w, -122, -30);
  for (const [x, z] of [[560, -190], [600, -130], [565, -75], [610, -15]]) { if (!place.circle(x, z, 22, 2)) continue; g.setTrack(null).at(x, -0.3, z).cyl(20, 20, 17, 28, '#b9bcc2').lathe([[20, 17], [12, 20], [0, 21]], 28, '#a4a7ae').lathe([[20.1, 13], [20.1, 13.5]], 28, th.neonB, 1.8); w.signs.push({ x: x - 20.4, y: 9, z, ry: -Math.PI / 2, w: 12, h: 4.5, uv: r.pick(atlas.L), mode: 2 }); }
  flare(w, 545, 80, 58); flare(w, 610, 210, 74); flare(w, 240, -372, 50);
  for (const [x, z, a, b] of [[-32, 330, 26, 70], [150, 345, 60, 34], [380, 330, 70, 40], [150, -360, 80, 34], [330, -370, 60, 40]]) if (place.rect(x, z, a, b, 0, 2, 3)) { g.setTrack(null).at(x, -0.35, z).box(a, 11, b, '#6a6e78', 0, 0, 'd').box(a + 0.6, 0.4, b + 0.6, '#3c3f48', 0, 11).box(a + 0.2, 0.22, b + 0.2, th.neonA, 1.8, 9.6); const n = Math.floor(a / 12); for (let k = 0; k < n; k++) w.signs.push({ x: x - a / 2 + (k + 0.5) * (a / n), y: 6.4, z: z - Math.sign(z) * (b / 2 + 0.2), ry: z > 0 ? Math.PI : 0, w: 7, h: 2.6, uv: r.pick(atlas.H.slice(0, 20)) }); }
  // tiang sorot tinggi
  for (const f of [0.06, 0.2, 0.33, 0.47, 0.6, 0.74, 0.88]) { const i = T.at(f), p = place.side(i, (r.chance(0.5) ? 1 : -1) * (T.hw[i] + T.shoulder + 9)); if (!place.circle(p.x, p.z, 1.4, 2)) continue; g.setTrack(null).at(p.x, -0.35, p.z, p.hd).box(0.9, 30, 0.9, '#7a7d86').box(7, 1.6, 0.5, '#4a4d55', 0, 29); for (let k = 0; k < 6; k++) g.push().local(-2.8 + k * 1.12, 29.2, 0).box(0.8, 1, 0.8, '#ffe2b8', 6).pop(); w.glows.push({ x: p.x, y: 29.8, z: p.z, s: 40, c: '#ffb060', k: 0.55 }); }
  // rel, forklift, drum, kerucut lampu
  for (let i = 6; i < T.n; i += 17) for (const sd of [-1, 1]) { const p = place.side(i, sd * (T.hw[i] + T.shoulder + 1.9)); if (!place.rect(p.x, p.z, 1.6, 1.6, 0, 0, 0.6)) continue; const k = r(); g.setTrack(T, i).at(p.x, -0.35, p.z, r() * 6); if (k < 0.35) for (let j = 0; j < 3; j++) g.push().local(j * 0.62 - 0.6, 0, (j % 2) * 0.4).cyl(0.3, 0.3, 0.9, 10, r.pick(['#c23a2a', '#2f6ea8', '#d79a24'])).lathe([[0.3, 0.9], [0, 0.9]], 10, '#22242a').pop(); else if (k < 0.6) { g.box(0.4, 0.9, 0.4, '#ff6a1f', 0.25).box(0.42, 0.16, 0.42, '#fff', 0.5, 0.5); } else if (k < 0.8) g.box(1.3, 0.16, 1.1, '#8a6a42').box(1.2, 0.8, 1, '#a88454', 0, 0.16); }
  for (let i = 20; i < T.n; i += 74) w.roadSign(i, r.chance(0.5) ? 1 : -1, 1.2, 4.6, 6.4, 2.4, r.pick([...atlas.L, ...atlas.H.slice(0, 12)]), { mode: 2, turn: 0.5 });
  cables(w);
}

let ctex;
function contTex() { // logo perusahaan fiktif
  if (ctex) return ctex; const [c, g] = canvas(1024, 512), L = ['LIAR LINE', 'NEPTUN', 'KOPI CARGO', 'GARIS ASPAL', 'SAMUDRA', 'BENGKEL EXP', 'TELOLET', 'NYAI LOGISTIK']; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#fff'; g.textAlign = 'center';
  L.forEach((t, i) => { g.save(); g.translate((i % 2) * 512 + 256, (i >> 1) * 128 + 64); g.font = i % 3 ? '700 74px Barlow' : '66px Bungee'; const m = Math.min(1, 460 / g.measureText(t).width); g.scale(m, m); g.fillText(t, 0, 26); g.restore(); }); ctex = new THREE.CanvasTexture(c); ctex.anisotropy = 4; ctex.colorSpace = THREE.NoColorSpace; return ctex;
}
export function containers(w, list) {
  const g = new THREE.BoxGeometry(2.44, 2.59, 12.19); g.translate(0, 1.295, 0); const n = list.length, C = new Float32Array(n * 4);
  const m = mat({ uniforms: { t: { value: contTex() }, uGlow: { value: c3(w.th.lamp.col).multiplyScalar(0.85) } }, defines: { NHEAD: w.q.heads },
    vs: 'attribute vec4 aC; varying vec3 vP, vN, vL; varying vec4 vC; void main(){ vec4 q = instanceMatrix * vec4(position, 1.0); vP = q.xyz; vN = normalize(mat3(instanceMatrix) * normal); vL = position; vC = aC; gl_Position = projectionMatrix * viewMatrix * q; }',
    fs: `varying vec3 vP, vN, vL; varying vec4 vC; uniform sampler2D t; uniform vec3 uGlow; ${FOG} ${NOISE} ${HEAD} void main(){ vec3 n = normalize(vN); float dist = length(cameraPosition - vP); vec3 b = vC.rgb; float side = step(0.5, abs(n.x)); float ends = step(0.5, abs(n.z)); float u = side > 0.5 ? vL.z : vL.x; float fade = 1.0 - smoothstep(26.0, 80.0, dist);
      float cr = sin(u * 21.0); float ed = smoothstep(0.1, 0.13, vL.y) * smoothstep(0.1, 0.13, 2.59 - vL.y); if (side > 0.5) { ed *= smoothstep(0.12, 0.16, 6.095 - abs(vL.z)); n = normalize(n + vec3(0.0, 0.0, clamp(cr * 1.6, -0.7, 0.7)) * fade * ed); } b *= 1.0 - 0.28 * (1.0 - ed); if (side > 0.5) { float k = floor(vC.a * 8.0); vec2 q = vec2(n.x > 0.0 ? -vL.z : vL.z, vL.y - 0.65) / vec2(8.4, 1.5); q.x += 0.5; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) b = mix(b, vec3(0.75), texture2D(t, vec2((q.x + mod(k, 2.0)) * 0.5, 1.0 - (floor(k / 2.0) + 1.0 - q.y) / 4.0)).r * 0.85); }
      if (ends > 0.5) { float dr = smoothstep(0.02, 0.0, abs(vL.x)) + smoothstep(0.02, 0.0, abs(abs(vL.x) - 0.5)) * 0.8; b *= 1.0 - 0.45 * dr; }
      float rust = smoothstep(0.62, 0.78, vnoise(vec2(u * 0.7, vL.y * 1.6) + vC.a * 90.0)); b = mix(b, vec3(0.16, 0.065, 0.03), rust * 0.65); b *= 0.75 + 0.4 * vnoise(vec2(u * 2.0, vL.y * 0.4) + vC.a * 30.0);
      vec3 l = ambient(n) * 1.3 + uSunCol * max(dot(n, uSunDir), 0.0) + headLight(vP, n) + uGlow * (0.5 + 0.5 * n.y + 0.35 * abs(n.x)) * exp(-abs(vP.y - 5.0) * 0.06); gl_FragColor = vec4(applyFog(b * l, vP), 1.0); }` });
  const im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(), k = new THREE.Color(); list.forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.rotation.y = b.ry || 0; o.updateMatrix(); im.setMatrixAt(i, o.matrix); k.set(b.c); C.set([k.r, k.g, k.b, b.s], i * 4); }); g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4)); im.computeBoundingSphere(); return im;
}

function crane(w, x, z, col) {
  const { geo: g, th, place } = w; place.rect(x, z, 34, 26, 0, 0, -99); g.setTrack(null).at(x, -0.35, z);
  for (const sx of [-13, 11]) for (const sz of [-9, 9]) { g.push().local(sx, 0, sz).box(1.5, 38, 1.5, col).box(1.56, 0.3, 1.56, th.neonA, 2, 6).pop(); } for (const sz of [-9, 9]) { g.push().local(-1, 0, sz).box(25, 1.5, 1.3, col, 0, 12).box(25, 1.6, 1.4, col, 0, 36.5).pop(); g.bar([-13, 13, sz], [11, 36, sz], 0.4, col, 0, 4); }
  for (const sx of [-13, 11]) g.push().local(sx, 0, 0).box(1.3, 1.3, 18, col, 0, 36.6).box(1.3, 1.3, 18, col, 0, 20).pop();
  for (const sz of [-3, 3]) { g.push().local(-26, 0, sz).box(98, 2, 1, col, 0, 38).box(98.1, 0.16, 1.06, th.neonB, 1.6, 38.9).pop(); g.bar([-6, 60, sz * 0.4], [-70, 40, sz], 0.18, '#c8ccd4', 0, 4); g.bar([-6, 60, sz * 0.4], [22, 40, sz], 0.18, '#c8ccd4', 0, 4); g.bar([-13, 38, sz * 3], [-6, 60, sz * 0.4], 0.5, col, 0, 4); g.bar([3, 38, sz * 3], [-6, 60, sz * 0.4], 0.5, col, 0, 4); }
  g.push().local(-44, 0, 0).box(5, 2.6, 6, '#d8dce4', 0.1, 34.6).box(3, 1, 3.4, '#bfe8ff', 2.2, 33.4).pop(); g.push().local(6, 0, 0).box(9, 5, 7, '#8a8f98', 0, 40.2).pop(); for (const s of [-1, 1]) g.bar([-44, 34, s * 2], [-44, 17, s * 5], 0.06, '#222', 0, 3); g.push().local(-44, 0, 0).box(2.6, 2.6, 12.2, '#d79a24', 0, 14.4).pop();
  for (let k = 0; k < 6; k++) w.glows.push({ x: x + 20 - k * 17, y: 37, z, s: 6, c: '#ffd9a0', k: 0.8 }); w.glows.push({ x: x - 6, y: 60.5, z, s: 11, c: '#ff2020', k: 1.5, blink: 0.1 + (z & 7) / 9 });
}
function ship(w, x, z) {
  const { geo: g, r, th, atlas } = w; g.setTrack(null).at(x, -7, z); const L = 250, B = 30; const hull = [[-B / 2, -L / 2], [B / 2, -L / 2], [B / 2, L / 2 - 34], [0, L / 2 + 14], [-B / 2, L / 2 - 34]];
  for (let k = 0; k < 5; k++) { const a = hull[k], b = hull[(k + 1) % 5]; g.quad([b[0] * 0.9, 0, b[1]], [a[0] * 0.9, 0, a[1]], [a[0], 15, a[1]], [b[0], 15, b[1]], '#7a2418'); g.quad([b[0], 15, b[1]], [a[0], 15, a[1]], [a[0], 17, a[1]], [b[0], 17, b[1]], '#c8ccd4', 0.05); g.quad([b[0], 12.4, b[1]], [a[0], 12.4, a[1]], [a[0], 12.8, a[1]], [b[0], 12.8, b[1]], th.neonA, 1.6); }
  g.push().local(0, 15, -12).box(B - 0.4, 0.4, L - 60, '#4a3a34').pop(); g.push().local(0, 15, -L / 2 + 20).box(26, 26, 15, '#dfe3ea', 0.03).box(30, 3, 9, '#cfd5de', 0.03, 24).box(26.2, 1.2, 15.2, '#ffe6b8', 1.8, 20).box(26.2, 0.8, 15.2, '#ffe6b8', 1.4, 14).box(5, 9, 5, '#c23a2a', 0, 27).pop();
  const list = []; for (let i = 0; i < 12; i++) for (let k = 0; k < 10; k++) { const n = r.int(2, 5); for (let j = 0; j < n; j++) list.push({ x: x - 12 + k * 2.65, y: 8.4 + j * 2.6, z: z - L / 2 + 38 + i * 12.8, c: r.pick(BOX), s: r() }); } w.root.add(containers(w, list));
  w.signs.push({ x: x + B / 2 + 0.3, y: 1.4, z: z + 20, ry: Math.PI / 2, w: 34, h: 9, uv: atlas.L[7], mode: 2 });
}
function flare(w, x, z, h) {
  if (!w.place.circle(x, z, 6, 1)) return; const { geo: g } = w; g.setTrack(null).at(x, -0.3, z).cyl(1.4, 0.8, h, 10, '#8a8d95'); for (let k = 0; k < 6; k++) g.lathe([[1.9, h * (k + 1) / 7], [1.9, h * (k + 1) / 7 + 0.3]], 10, k % 2 ? '#ff3a1a' : '#ffffff', 0.9); for (const a of [0, 2.1, 4.2]) g.bar([Math.sin(a) * h * 0.22, 0, Math.cos(a) * h * 0.22], [0, h * 0.8, 0], 0.09, '#8a8d95', 0, 3);
  w.root.add(makePlume({ x, y: h, z, r: 1.6, h: 17, n: 16, hot: '#ff7a1a', cool: '#ff2a0a', k: 5, speed: 0.75, add: true })); w.glows.push({ x, y: h + 6, z, s: 46, c: '#ff8a30', k: 0.55 });
}
