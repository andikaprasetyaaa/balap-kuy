// Uniform dan potongan GLSL yang dipakai bersama semua material, supaya pencahayaan seluruh dunia konsisten.
import * as THREE from '../../vendor/three.js';

const v = (value) => ({ value });
const black = new THREE.CubeTexture();
export const U = {
  uTime: v(0),
  uFogCol: v(new THREE.Color(0x0a0c18)), uFogSun: v(new THREE.Color(0x0a0c18)), uFogDen: v(0.004), uFogH: v(0.01), uFogY: v(0),
  uSunDir: v(new THREE.Vector3(0.3, 0.6, 0.2).normalize()), uSunCol: v(new THREE.Color(0x223355)),
  uAmbUp: v(new THREE.Color(0x202840)), uAmbDn: v(new THREE.Color(0x0a0a10)),
  uLampCol: v(new THREE.Color(0xffc890)), uLampInt: v(1), uLampStep: v(32), uLampLat: v(8), uLampH: v(8),
  uWet: v(0), uRain: v(0),
  uProbeA: v(black), uProbeB: v(black), uProbeMix: v(0), uProbeInt: v(1),
  uShadowMap: v(null), uShadowMat: v(new THREE.Matrix4()), uShadowOn: v(0),
  uHeadP: v([0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 0))), uHeadD: v([0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 1))),
  uTrackLen: v(1000),
};

// Kabut dengan ketinggian + pendaran ke arah matahari/kota.
export const FOG = /* glsl */`
uniform vec3 uFogCol, uFogSun, uSunDir, uSunCol, uAmbUp, uAmbDn;
uniform float uFogDen, uFogH, uFogY, uTime;
vec3 fogColor(vec3 d){ float s = pow(max(dot(d, uSunDir), 0.0), 5.0); return mix(uFogCol, uFogSun, s); }
float fogAmount(vec3 wp){
  vec3 d = wp - cameraPosition; float L = length(d);
  float dy = d.y * uFogH;
  float k = abs(dy) > 1e-3 ? (1.0 - exp(-dy)) / dy : 1.0;
  float a = uFogDen * L * exp(-max(cameraPosition.y - uFogY, 0.0) * uFogH) * k;
  return 1.0 - exp(-clamp(a, 0.0, 30.0));
}
vec3 applyFog(vec3 c, vec3 wp){ return mix(c, fogColor(normalize(wp - cameraPosition)), fogAmount(wp)); }
vec3 ambient(vec3 n){ return mix(uAmbDn, uAmbUp, n.y * 0.5 + 0.5); }
`;

// Lampu jalan dihitung analitik di koordinat lintasan (s = maju, y = tinggi, l = lateral). Lampu berselang-seling kiri-kanan.
export const LAMPS = /* glsl */`
uniform vec3 uLampCol; uniform float uLampInt, uLampStep, uLampLat, uLampH, uTrackLen;
vec3 lampDiffuse(vec3 p, vec3 n){
  float id = floor(p.x / uLampStep); vec3 acc = vec3(0.0);
  for (float k = -1.0; k <= 1.0; k += 1.0) {
    float i = id + k; float side = mod(i, 2.0) < 0.5 ? 1.0 : -1.0;
    vec3 d = vec3((i + 0.5) * uLampStep, uLampH, side * uLampLat) - p;
    float r2 = dot(d, d); vec3 l = d * inversesqrt(r2);
    float cone = smoothstep(0.12, 0.72, l.y);
    acc += max(dot(n, l), 0.0) * cone / (r2 + 6.0);
  }
  return uLampCol * uLampInt * acc * 60.0;
}
// Pantulan memanjang dari lampu pada permukaan mengilap. r = arah pantul di koordinat lintasan.
float lampStreak(vec3 p, vec3 r, float rough){
  if (r.y < 0.015) return 0.0;
  float t = (uLampH - p.y) / r.y; if (t < 0.0) return 0.0;
  vec3 h = p + r * t; float id = floor(h.x / uLampStep); float acc = 0.0;
  float w = 0.35 + rough * t * 1.1;
  for (float k = -1.0; k <= 1.0; k += 1.0) {
    float i = id + k; float side = mod(i, 2.0) < 0.5 ? 1.0 : -1.0;
    vec2 d = vec2(h.x - (i + 0.5) * uLampStep, h.z - side * uLampLat);
    acc += exp(-(d.x * d.x * 0.35 + d.y * d.y) / (w * w));
  }
  return acc * uLampInt / (1.0 + w * w * 0.35) * smoothstep(260.0, 60.0, t);
}
`;

export const PROBE = /* glsl */`
uniform samplerCube uProbeA, uProbeB; uniform float uProbeMix, uProbeInt;
vec3 probe(vec3 r, float lod){ return mix(textureLod(uProbeA, r, lod).rgb, textureLod(uProbeB, r, lod).rgb, uProbeMix) * uProbeInt; }
`;

export const HEAD = /* glsl */`
#ifndef NHEAD
#define NHEAD 1
#endif
uniform vec4 uHeadP[4]; uniform vec3 uHeadD[4];
vec3 headLight(vec3 wp, vec3 n){
  float acc = 0.0;
  for (int i = 0; i < NHEAD; i++) {
    vec3 L = wp - uHeadP[i].xyz; vec3 f = uHeadD[i]; float a = dot(L, f);
    if (a < 0.3 || uHeadP[i].w <= 0.0) continue;
    vec3 sd = normalize(vec3(-f.z, 0.0, f.x)); float x = dot(L, sd); float y = L.y - f.y * a;
    float w = 0.75 + a * 0.17; float q = abs(abs(x) - 0.55 - a * 0.035) / w;
    float lobe = exp(-q * q * 2.6) * smoothstep(0.6, 5.0, a) * exp(-max(y, 0.0) * max(y, 0.0) * 1.6 / (1.0 + a * 0.05));
    float nl = 0.35 + 0.65 * max(dot(n, -normalize(L)), 0.0);
    acc += uHeadP[i].w * lobe * nl * 9.0 / (6.0 + a * 0.5 + a * a * 0.007);
  }
  return vec3(1.0, 0.95, 0.86) * acc;
}
`;

export const SHADOW = /* glsl */`
#ifdef USE_SHADOW
uniform highp sampler2DShadow uShadowMap; uniform mat4 uShadowMat; uniform float uShadowOn;
float shadowAt(vec3 wp){
  if (uShadowOn < 0.5) return 1.0;
  vec4 q = uShadowMat * vec4(wp, 1.0); vec3 c = q.xyz * 0.5 + 0.5;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float e = 1.0 / 2048.0, s = 0.0; c.z -= 0.0012;
  s += texture(uShadowMap, c + vec3(-e, -e, 0.0) * 0.8); s += texture(uShadowMap, c + vec3(e, -e, 0.0) * 0.8);
  s += texture(uShadowMap, c + vec3(-e, e, 0.0) * 0.8); s += texture(uShadowMap, c + vec3(e, e, 0.0) * 0.8);
  vec2 b = smoothstep(vec2(0.5), vec2(0.42), abs(c.xy - 0.5));
  return mix(1.0, s * 0.25, b.x * b.y);
}
#else
float shadowAt(vec3 wp){ return 1.0; }
#endif
`;

export const NOISE = /* glsl */`
float h11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.3; a *= 0.5; } return s; }
`;

// Membuat ShaderMaterial yang uniform bersamanya ditautkan (bukan disalin).
export function mat({ vs, fs, uniforms = {}, ...rest }) {
  for (const k in rest) if (rest[k] === undefined) delete rest[k];
  if (rest.blending === THREE.AdditiveBlending) rest.premultipliedAlpha ??= true; // warna ditambahkan apa adanya, alfa (reflektivitas) tidak berubah
  const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, ...rest });
  m.uniforms = uniforms;
  const src = vs + fs;
  for (const k in U) if (new RegExp('\\b' + k + '\\b').test(src) && !(k in m.uniforms)) m.uniforms[k] = U[k];
  return m;
}
export const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
export { THREE };
