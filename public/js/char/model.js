// Memuat model karakter hasil tools/karakter dan bahan realistisnya (kulit, kain, logam, pancaran) dengan bayangan sendiri.
import { THREE, mat, FOG, PROBE } from '../gfx/common.js';

const cache = new Map(); // id → {p, n, d}
const base = new URL('../../models/', import.meta.url);
const get = async (f, as) => { const r = await fetch(new URL(f, base)); if (!r.ok) throw new Error(`Model ${f}: ${r.status}`); return r[as](); };
// Gambar didekode di luar utas utama bila bisa; perangkat ringan memakai ukuran separuh.
async function picture(f, size) {
  const b = await get(f, 'blob'); const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  if (self.createImageBitmap) for (const x of size ? [{ ...o, resizeWidth: size, resizeHeight: size, resizeQuality: 'high' }] : [o, undefined]) try { return await createImageBitmap(b, x); } catch { /* pilihan tidak didukung */ }
  const im = new Image(), u = URL.createObjectURL(b); im.src = u; await im.decode(); URL.revokeObjectURL(u); if (!size) return im; const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, size, size); return c;
}
function parse(buf) {
  const hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); let o = 4 + hl; const take = (C, n) => { const a = new C(buf, o, n); o += Math.ceil(a.byteLength / 4) * 4; return a; };
  const P = new THREE.InterleavedBuffer(take(Uint16Array, H.nv * 4), 4), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.InterleavedBufferAttribute(P, 3, 0, true)); g.setAttribute('aF', new THREE.InterleavedBufferAttribute(P, 1, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(take(Uint16Array, H.nv * 2), 2, true)); g.setAttribute('aI', new THREE.BufferAttribute(take(Uint8Array, H.nv * 4), 4)); g.setAttribute('aW', new THREE.BufferAttribute(take(Uint8Array, H.nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(take(H.big ? Uint32Array : Uint16Array, H.ni), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3); return { H, g };
}
const tex = (im, srgb, aniso) => { const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t; };
export function useModel(id, { small = false, aniso = 4 } = {}) {
  let c = cache.get(id); if (!c) { c = { n: 0, d: null }; c.p = Promise.all([get(id + '.bin', 'arrayBuffer'), picture(id + '-a.webp', small && 1024), picture(id + '-n.jpg', small && 1024), picture(id + '-m.webp', small && 1024)]).then(([b, a, n, m]) => (c.d = { ...parse(b), tA: tex(a, true, aniso), tN: tex(n, false, aniso), tM: tex(m, false, aniso) })); c.p.catch(() => cache.delete(id)); cache.set(id, c); } c.n++; c.at = performance.now(); return c;
}
export function freeModel(id) { const c = cache.get(id); if (!c) return; c.n--; const idle = [...cache].filter(([, q]) => q.n <= 0 && q.d).sort((a, b) => a[1].at - b[1].at); while (idle.length > 2) { const [k, q] = idle.shift(); q.d.g.dispose(); for (const t of [q.d.tA, q.d.tN, q.d.tM]) { t.image?.close?.(); t.dispose(); } cache.delete(k); } }

const SKIN = /* glsl */`
uniform mat4 uB[NB]; uniform vec3 uLo, uSz; attribute vec4 aI, aW; attribute float aF;
mat4 skin(){ return uB[int(aI.x)] * aW.x + uB[int(aI.y)] * aW.y + uB[int(aI.z)] * aW.z + uB[int(aI.w)] * aW.w; }`;
export function charMaterial(d, B) {
  const v3 = (a) => ({ value: new THREE.Vector3(...a) }), L = new THREE.Vector3(...d.H.lo), S = new THREE.Vector3(...d.H.hi).sub(L), n = d.H.tulang.length, C = (h, k) => ({ value: new THREE.Color(h).multiplyScalar(k) });
  const uni = { uB: { value: B }, uLo: { value: L }, uSz: { value: S } };
  const m = mat({ defines: { NB: n }, uniforms: { ...uni, tA: { value: d.tA }, tN: { value: d.tN }, tM: { value: d.tM }, uKey: v3([0.42, 0.72, 0.62]), uKeyC: C('#ffe9d2', 4.6), uFill: v3([-0.75, 0.25, 0.6]), uFillC: C('#9fb0ff', 0.95), uRaD: v3([0.86, 0.3, -0.62]), uRbD: v3([-0.86, 0.34, -0.62]), uRa: C('#ff2e7e', 2.3), uRb: C('#19f0d0', 1.9), uRim: { value: 1 }, uSM: { value: null }, uSMat: { value: new THREE.Matrix4() }, uSOn: { value: 0 }, uGlow: { value: 1 }, uAmb: { value: 1 } },
    vs: `${SKIN} varying vec3 vP, vS; varying vec2 vU; varying mat3 vR; varying float vF; uniform mat4 uSMat; void main(){ mat4 k = modelMatrix * skin(); vec4 w = k * vec4(uLo + position * uSz, 1.0); vP = w.xyz; vU = uv; vF = aF; vR = mat3(k); vS = (uSMat * w).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fs: `varying vec3 vP, vS; varying vec2 vU; varying mat3 vR; varying float vF; uniform sampler2D tA, tN, tM; uniform highp sampler2DShadow uSM; uniform float uSOn, uRim, uGlow, uAmb; uniform vec3 uKey, uKeyC, uFill, uFillC, uRaD, uRbD, uRa, uRb; ${FOG} ${PROBE}
    vec3 N, V, F0, al, dif, spe; float nv, a2, vk, skn, clo;
    void lit(vec3 L, vec3 C, float sh){ vec3 H = normalize(V + L); float nl = dot(N, L), n1 = max(nl, 0.0), nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0); vec3 w = vec3(0.34, 0.13, 0.08) * skn + 0.10 * clo; dif += C * max((nl + w) / ((1.0 + w) * (1.0 + w)), 0.0) * mix(vec3(sh), vec3(mix(sh, sqrt(sh), 0.55), sh, sh), skn); float q = nh * nh * (a2 - 1.0) + 1.0; vec3 F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0); spe += C * F * (a2 / (3.1416 * q * q)) * n1 * sh * 0.25 / ((n1 * (1.0 - vk) + vk) * (nv * (1.0 - vk) + vk)); }
    float shadow(){ if (uSOn < 0.5) return 1.0; vec3 c = vS * 0.5 + 0.5; c.z -= 0.004; float s = 0.0, e = 1.0 / 1024.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture(uSM, c + vec3(float(i), float(j), 0.0) * e * 1.3); return s / 9.0; }
    void main(){ vec4 A = texture2D(tA, vU); vec3 M = texture2D(tM, vU).rgb; N = normalize(vR * (texture2D(tN, vU).xyz * 2.0 - 1.0039)); V = normalize(cameraPosition - vP); nv = max(dot(N, V), 0.04); al = A.rgb; float b = M.b * 255.0, me = b < 122.0 ? smoothstep(6.0, 108.0, b) : 0.0, em = smoothstep(134.0, 250.0, b); skn = smoothstep(0.86, 0.98, vF); clo = smoothstep(0.2, 0.32, vF) * smoothstep(0.5, 0.4, vF); float ro = clamp(M.g, 0.05, 1.0), ao = M.r; vec3 dx = dFdx(N), dy = dFdy(N); ro = sqrt(sqrt(clamp(ro * ro * ro * ro + min(0.35 * (dot(dx, dx) + dot(dy, dy)), 0.18), 0.0, 1.0))); a2 = ro * ro * ro * ro; vk = ro * ro * 0.5; F0 = mix(vec3(0.04), al, me); dif = spe = vec3(0.0); float sh = shadow();
      lit(normalize(uKey), uKeyC, sh); lit(normalize(uFill), uFillC, 1.0); lit(normalize(uRaD), uRa * uRim, ao); lit(normalize(uRbD), uRb * uRim, ao);
      vec3 am = ambient(N) * uAmb, D = al * (1.0 - me); vec3 ab = vec3(ao) + D * (1.0 - ao) * ao * 0.8; vec3 c = D * (dif * 0.318 * (0.45 + 0.55 * ao) + am * ab); vec3 R = reflect(-V, N); float so = clamp(pow(nv + ao, exp2(-16.0 * ro - 1.0)) - 1.0 + ao, 0.0, 1.0); vec3 Fr = F0 + (max(vec3(1.0 - ro), F0) - F0) * pow(1.0 - nv, 5.0); float ld = 7.4 * ro / (ro + 0.34) + skn * 0.9 + clo * 0.6; c += spe * (1.0 - 0.25 * skn) + (probe(R, ld) * mix(1.15, 0.85, skn) + am * 0.18 * me) * Fr * so * mix(1.0, 0.55 + 0.45 * sh, 0.6); c += D * clo * pow(1.0 - nv, 3.0) * 0.5 * (am + uKeyC * 0.06) * ao; c += al * em * 5.0 * uGlow; gl_FragColor = vec4(applyFog(c, vP), 1.0); }` });
  const dep = new THREE.ShaderMaterial({ defines: { NB: n }, uniforms: uni, side: THREE.BackSide, vertexShader: `${SKIN} void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * skin() * vec4(uLo + position * uSz, 1.0); }`, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' }); return [m, dep];
}

// Peta bayangan kecil khusus satu karakter, dirender dari arah lampu utama.
export class CharShadow {
  constructor(n = 1024) { const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.cam = new THREE.OrthographicCamera(-1.35, 1.35, 1.35, -1.35, 0.1, 8); this.scene = new THREE.Scene(); }
  render(r, ch) { const m = ch.mesh, c = this.cam, p = m.getWorldPosition(new THREE.Vector3()), k = ch.root.scale.y; p.y += 1.02 * k; const D = ch.mat.uniforms.uKey.value.clone().normalize(); c.position.copy(p).addScaledVector(D, 4); c.lookAt(p); c.updateMatrixWorld(); const home = m.parent; this.scene.matrixAutoUpdate = false; this.scene.matrix.copy(home.matrixWorld); this.scene.matrixWorld.copy(home.matrixWorld); this.scene.matrixWorldAutoUpdate = false; m.material = ch.dep; this.scene.add(m); const t = r.getRenderTarget(); r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(this.scene, c); r.setRenderTarget(t); m.material = ch.mat; home.add(m); const u = ch.mat.uniforms; u.uSMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); u.uSM.value = this.rt.depthTexture; u.uSOn.value = 1; }
  dispose() { this.rt.depthTexture.dispose(); this.rt.dispose(); }
}
export { THREE };
