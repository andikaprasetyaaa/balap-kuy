// Bagian dunia yang dipakai banyak arena: langit, gedung, papan neon, air, hujan, partikel suasana.
import { THREE, U, mat, FOG, NOISE, HEAD, SHADOW, PROBE } from '../gfx/common.js';
import { rng } from '../../../shared/mathx.js';

const c3 = (h) => new THREE.Color(h);

export function makeSky(th) {
  const s = th.sky;
  const m = mat({
    side: THREE.BackSide, depthWrite: false,
    defines: { ...(s.mt && { MT: 1 }) },
    uniforms: { mt: { value: new THREE.Vector4(...(s.mt || [0, 0, 0, 0])) }, mc: { value: c3(s.mtCol || '#000') }, zen: { value: c3(s.zen) }, mid: { value: c3(s.mid) }, hor: { value: c3(s.hor) }, cc: { value: c3(s.cloudCol) }, k: { value: new THREE.Vector4(s.cloud, s.stars, s.moon, s.sunDisc || 0) } },
    vs: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fs: /* glsl */`varying vec3 vD; uniform vec3 zen, mid, hor, cc, mc; uniform vec4 k, mt; ${FOG} ${NOISE}
      void main(){
        vec3 d = normalize(vD); float h = max(d.y, 0.0);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, h)); c = mix(c, zen, smoothstep(0.12, 0.75, h));
        float sd = max(dot(d, uSunDir), 0.0); c += uFogSun * (pow(sd, 7.0) * 0.55 + pow(sd, 48.0) * 0.6) * (k.w > 0.0 ? 1.0 : 0.35);
        // bintang
        if (k.y > 0.0) { vec2 u = d.xz / (d.y + 0.35) * 60.0; vec2 i = floor(u), f = fract(u) - 0.5; float r = h21(i); float st = step(0.965, r) * pow(smoothstep(0.13, 0.0, length(f - (h22(i) - 0.5) * 0.7)), 2.0); c += st * k.y * (0.7 + 0.3 * sin(uTime * (1.0 + r * 5.0) + r * 60.0)) * (0.4 + 40.0 * fract(r * 27.0) * (r - 0.965)) * smoothstep(0.05, 0.4, d.y) * vec3(0.8, 0.9, 1.1) * 1.2; }
        // bulan
        if (k.z > 0.0) { float m = dot(d, uSunDir); float disc = smoothstep(0.99945, 0.99955, m); float cr = 0.45 + 0.85 * smoothstep(0.3, 0.62, fbm(d.xy * 70.0 + 3.0)); c += (disc * cr * 1.35 + pow(max(m, 0.0), 500.0) * 0.32 + pow(max(m, 0.0), 40.0) * 0.05) * vec3(0.92, 0.95, 1.0) * k.z; }
        // matahari synthwave: cakram bergaris
        if (k.w > 0.0) {
          vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir)), u = cross(uSunDir, r); vec2 q = vec2(dot(d, r), dot(d, u)) / 0.115; float l = length(q);
          float disc = smoothstep(1.0, 0.985, l) * step(0.0, dot(d, uSunDir)); float y = q.y; float bars = y < 0.25 ? smoothstep(0.0, 0.06, abs(fract(y * 5.5) - 0.5) * 2.0 - (0.25 - y) * 0.52) : 1.0;
          vec3 sc = mix(vec3(1.0, 0.16, 0.42), vec3(1.0, 0.82, 0.32), smoothstep(-0.9, 0.7, y)); float full = step(0.9, k.w);
          c = mix(c, sc * 3.0, disc * mix(1.0, bars, full) * min(k.w * 1.4, 1.0)); c += sc * exp(-max(l - 1.0, 0.0) * 2.3) * 0.34 * k.w;
        }
        // awan
        if (k.x > 0.0 && d.y > -0.02) { vec2 u = d.xz / (d.y + 0.16) * 0.95; float n = fbm(u + uTime * 0.006) * 0.65 + fbm(u * 2.7 - uTime * 0.01) * 0.35; float a = smoothstep(0.44, 0.72, n) * k.x * smoothstep(0.0, 0.16, d.y); float lit = fbm(u + uSunDir.xz * 0.35 + uTime * 0.006); vec3 cl = cc * (0.65 + 0.9 * (1.0 - lit)) + uFogSun * pow(sd, 3.0) * 0.5; c = mix(c, cl, a * 0.8); }
        c = mix(c, fogColor(normalize(vec3(d.x, 0.0, d.z))), smoothstep(0.075, -0.03, d.y) * 0.92);
        #ifdef MT
          { float an = atan(d.x, d.z), el = d.y / length(d.xz); vec2 cr = vec2(sin(an), cos(an)); vec3 fc = fogColor(normalize(vec3(d.x, 0.0, d.z)));
            for (int i = 0; i < 3; i++) { float fi = float(i); float rg = fbm(cr * mt.y * (1.0 + fi * 0.7) + fi * 7.3) + 0.22 * fbm(cr * mt.y * 6.0 + fi * 3.0); float pk = exp(-pow((mod(an - mt.z - fi * 2.1 + 9.4248, 6.2832) - 3.1416) * 3.4, 2.0)) * mt.w; float hh = (rg * 0.9 - 0.18 + pk * (1.0 - fi * 0.25)) * mt.x * (1.15 - fi * 0.32); float m = smoothstep(hh + 0.002, hh - 0.002, el); vec3 col = mix(mix(fc, mc, 0.32 + fi * 0.22), fc, smoothstep(hh, -0.02, el) * 0.65); c = mix(c, col, m); } }
        #endif
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m);
  o.frustumCulled = false; o.renderOrder = -10;
  return o;
}

// ---------- gedung: satu InstancedMesh, jendela dan LED digambar di shader ----------
export function makeBuildings(list, th, q, shop) {
  const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
  const n = list.length, size = new Float32Array(n * 3), par = new Float32Array(n * 4), ca = new Float32Array(n * 3);
  const m = mat({
    uniforms: { uA: { value: c3(th.neonA) }, uB: { value: c3(th.neonB) }, tS: { value: shop }, uGlow: { value: c3(th.lamp.col).multiplyScalar(th.cityGlow ?? 0.55) }, uNeonK: { value: th.neonK ?? 1 } },
    defines: { ...(q.name === 'rendah' && { LOWQ: 1 }) },
    vs: `attribute vec3 aSize, aCol; attribute vec4 aPar; varying vec3 vP, vN, vL, vS, vC, vVL; varying vec4 vQ;
      void main(){ vec4 w = instanceMatrix * vec4(position, 1.0); vP = w.xyz; mat3 im = mat3(instanceMatrix); vec3 ax = normalize(im[0]), az = normalize(im[2]); vN = normalize(ax * normal.x + vec3(0,1,0) * normal.y + az * normal.z);
        vL = position * aSize; vS = aSize; vQ = aPar; vC = aCol; vec3 v = cameraPosition - w.xyz; vVL = vec3(dot(v, ax), v.y, dot(v, az)); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fs: `varying vec3 vP, vN, vL, vS, vC, vVL; varying vec4 vQ; uniform vec3 uA, uB, uGlow; uniform float uNeonK; uniform sampler2D tS; ${FOG} ${NOISE}
      vec3 tint(float h){ return h < 0.46 ? vec3(1.0, 0.72, 0.38) : h < 0.72 ? vec3(0.95, 0.93, 0.85) : h < 0.88 ? vec3(0.45, 0.78, 1.0) : mix(uA, uB, step(0.94, h)); }
      void main(){
        vec3 n = normalize(vN); vec3 base = vC; vec3 lit = ambient(n) * (0.7 + 0.3 * smoothstep(0.0, 30.0, vL.y)) + uSunCol * max(dot(n, uSunDir), 0.0); lit += uGlow * exp(-max(vL.y - 3.0, 0.0) * 0.085) * step(abs(n.y), 0.5); vec3 emi = vec3(0.0);
        float dist = length(cameraPosition - vP); float seed = vQ.x, style = vQ.y, litK = vQ.z, shop = vQ.w; vec3 col;
        if (abs(n.y) < 0.5) {
          bool sideX = abs(dot(vVL, vec3(1.0))) >= 0.0 && abs(abs(vL.x) - vS.x * 0.5) < abs(abs(vL.z) - vS.z * 0.5);
          float u = sideX ? vL.z : vL.x; float W = sideX ? vS.z : vS.x; float face = sideX ? 2.0 + sign(vL.x) : 6.0 + sign(vL.z); float y = vL.y;
          vec2 cs = style < 0.5 ? vec2(2.7, 3.3) : style < 1.5 ? vec2(1.5, 3.6) : style < 2.5 ? vec2(4.2, 3.4) : vec2(2.3, 3.5);
          vec2 uv = vec2(u + W * 0.5, y) / cs; vec2 id = floor(uv), f = fract(uv); vec2 fw = fwidth(uv);
          vec2 mg = style < 0.5 ? vec2(0.2, 0.26) : style < 1.5 ? vec2(0.07, 0.2) : style < 2.5 ? vec2(0.05, 0.36) : vec2(0.17, 0.2);
          float win = smoothstep(mg.x - fw.x, mg.x + fw.x, f.x) * smoothstep(1.0 - mg.x + fw.x, 1.0 - mg.x - fw.x, f.x) * smoothstep(mg.y - fw.y, mg.y + fw.y, f.y) * smoothstep(1.0 - mg.y * 0.5 + fw.y, 1.0 - mg.y * 0.5 - fw.y, f.y);
          float r = h21(id + seed * 91.0 + face * 13.0), r2 = h21(id * 1.7 + seed * 17.0 + face); float fl = h11(id.y + seed * 53.0);
          float on = step(1.0 - litK * (0.55 + 0.9 * fl), r); 
          vec3 wc = tint(fract(r2 * 7.7 + seed)) * (0.35 + 1.5 * r2 * r2);
          #ifndef LOWQ
            // ruangan semu di balik kaca
            if (dist < 120.0 && on > 0.5) { vec3 vd = normalize(vVL); vec2 dir = (sideX ? vd.z : vd.x) * vec2(1.0, 0.0) + vec2(0.0, vd.y); float dz = max(abs(sideX ? vd.x : vd.z), 0.15); vec2 p2 = (f - 0.5) * cs - dir / dz * 2.2; vec2 e = abs(p2) / (cs * 0.5); float wall = max(e.x, e.y); wc *= wall > 1.0 ? 0.45 + 0.35 * step(1.0, e.y) * step(0.0, -p2.y) : 0.75 + 0.6 * smoothstep(0.7, 0.0, abs(p2.y - 0.8)); }
          #endif
          float fade = smoothstep(0.9, 0.35, max(fw.x, fw.y)); vec2 uc = uv / vec2(3.0, 2.0); float fc = smoothstep(1.0, 0.4, max(fw.x / 3.0, fw.y / 2.0)); vec2 ucf = abs(fract(uc) - 0.5); float cr2 = h21(floor(uc) + seed * 57.0 + face); vec3 avg = tint(fract(cr2 * 5.3 + seed)) * litK * mix(0.10, step(0.60, cr2) * 0.55 * step(max(ucf.x, ucf.y), 0.4), fc);
          vec3 glass = vec3(0.012, 0.016, 0.028) + ambient(vec3(0,1,0)) * 0.14 * (0.5 + 0.5 * r);
          // kusen, tirai, dan garis lantai
          float mull = 1.0 - smoothstep(0.018 + fw.x, 0.03 + fw.x, abs(f.x - 0.5)) * smoothstep(0.018 + fw.y, 0.03 + fw.y, abs(f.y - 0.62)); if (style > 0.5 && style < 2.5) mull = 0.0;
          float cur = style < 0.5 || style > 2.5 ? smoothstep(0.02, -0.02, abs(f.x - 0.5) - (0.12 + 0.3 * r2)) : 1.0; wc *= mix(0.42 + 0.25 * sin(f.x * 70.0), 1.0, cur);
          win *= 1.0 - mull * 0.85; float slab = smoothstep(0.09, 0.05, f.y) + smoothstep(0.035, 0.0, abs(f.x)) * 0.4; base *= 1.0 + 0.35 * slab * fade; base *= 0.82 + 0.3 * vnoise(vec2(u * 1.3, y * 0.13) + seed * 40.0) - 0.22 * smoothstep(0.35, 0.0, f.y) * vnoise(vec2(u * 3.0, id.y)) * fade;
          base = mix(base, glass, win * fade); emi += mix(avg, wc * on * win, fade);
          // lis LED vertikal / horizontal
          float ex = min(u + W * 0.5, W * 0.5 - u); vec3 nc = fract(seed * 13.7) < 0.5 ? uA : uB; if (fract(seed * 5.1) < 0.3) nc = vec3(1.0, 0.75, 0.2);
          if (style > 1.5 && style < 2.5) emi += nc * smoothstep(0.34, 0.2, ex) * 1.5 * (0.7 + 0.3 * sin(y * 0.2 - uTime * 2.0 + seed * 40.0));
          if (style > 2.5) { float band = smoothstep(0.10, 0.05, abs(fract(y / (cs.y * 5.0)) - 0.5) * cs.y * 0.5); emi += nc * band * 1.6; }
          if (vS.y > 60.0) emi += nc * smoothstep(1.3, 0.7, vS.y - y) * 1.8;
          // lantai dasar toko
          if (shop > 0.5 && y < 4.4) { vec2 sv = vec2((u + W * 0.5) / 4.6, y / 4.4); vec2 sf = fract(sv); float sr = h21(vec2(floor(sv.x), seed * 31.0 + face)); vec2 q = (sf - vec2(0.05, 0.02)) / vec2(0.9, 0.72); if (sideX ? vL.x > 0.0 : vL.z < 0.0) q.x = 1.0 - q.x; vec2 qf = fwidth(sv) * 1.4;
            float dr = smoothstep(0.0, qf.x + 0.004, q.x) * smoothstep(1.0, 1.0 - qf.x - 0.004, q.x) * smoothstep(0.0, qf.y + 0.004, q.y) * smoothstep(1.0, 1.0 - qf.y - 0.004, q.y); float cell = floor(sr * 7.999); vec2 par = vec2((sideX ? normalize(vVL).z : normalize(vVL).x) * 0.05, 0.0);
            vec2 su = (vec2(mod(cell, 4.0), 1.0 - floor(cell / 4.0)) + clamp((cell < 5.5 ? (q - par - 0.5) * 0.94 + 0.5 : q), 0.012, 0.988)) / vec2(4.0, 2.0); vec4 st = texture2D(tS, su); base = mix(vC * 0.8 * (0.8 + 0.3 * step(0.06, abs(sf.y - 0.86))), st.rgb * 0.6, dr); emi = st.rgb * st.a * dr * 1.55; }
        } else { base *= 0.35; }
        base *= 0.75 + 0.4 * vnoise(vL.xz * 0.35 + vL.y * 0.21 + seed * 9.0);
        // pendaran jalan memantul ke bagian bawah gedung
        emi += mix(uA, uB, fract(seed * 3.3)) * vC * exp(-vL.y * 0.1) * 0.8 * uNeonK * step(abs(n.y), 0.5);
        col = base * lit + emi; gl_FragColor = vec4(applyFog(col, vP), 1.0); }`,
  });
  const im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D();
  list.forEach((b, i) => {
    o.position.set(b.x, b.y || 0, b.z); o.rotation.set(0, b.ry || 0, 0); o.scale.set(b.w, b.h, b.d); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    size.set([b.w, b.h, b.d], i * 3); par.set([b.seed, b.style, b.lit, b.shop ? 1 : 0], i * 4); const c = c3(b.col || '#20222c'); ca.set([c.r, c.g, c.b], i * 3);
  });
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3)); g.setAttribute('aPar', new THREE.InstancedBufferAttribute(par, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(ca, 3));
  im.frustumCulled = false;
  return im;
}

// ---------- papan neon ----------
export function makeSigns(list, atlas) {
  const g = new THREE.PlaneGeometry(1, 1), n = list.length, uv = new Float32Array(n * 4), pr = new Float32Array(n * 4);
  const m = mat({
    side: THREE.DoubleSide,
    uniforms: { t: { value: atlas.tex } },
    vs: 'attribute vec4 aUv, aPr; varying vec2 vU, vL; varying vec3 vP; varying vec4 vQ; void main(){ vL = uv; vU = aUv.xy + uv * aUv.zw; vQ = aPr; vec4 w = instanceMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fs: `uniform sampler2D t; varying vec2 vU, vL; varying vec3 vP; varying vec4 vQ; ${FOG} ${NOISE}
      void main(){ vec2 u = vU; if (!gl_FrontFacing && vQ.w < 0.5) u.x = vU.x + (1.0 - 2.0 * vL.x) * vQ.z;
        vec3 c = texture2D(t, u).rgb; float f = 1.0;
        if (vQ.y > 0.5 && vQ.y < 1.5) { float q = h11(floor(uTime * 14.0) + vQ.x * 77.0); f = step(0.16, q) * 0.85 + 0.15; if (fract(uTime * 0.13 + vQ.x) > 0.35) f = 1.0; }
        if (vQ.y > 1.5) { vec2 px = fract(vL * vec2(170.0, 64.0)); float grid = mix(0.55 + 0.45 * smoothstep(0.0, 0.3, px.x) * smoothstep(0.0, 0.3, px.y), 0.8, clamp(length(fwidth(vL * 170.0)), 0.0, 1.0)); f = grid * 0.62 * (0.9 + 0.1 * sin(vL.y * 40.0 - uTime * 6.0)); }
        gl_FragColor = vec4(applyFog(c * vQ.x * 0.0 + c * f * 2.6, vP), 1.0); }`,
  });
  const im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); o.rotation.order = 'YXZ';
  list.forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(s.rx || 0, s.ry, 0); o.scale.set(s.w, s.h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); uv.set(s.uv, i * 4); pr.set([s.seed ?? (i * 0.618) % 1, s.mode || 0, s.uv[2], s.flip ? 1 : 0], i * 4); });
  g.setAttribute('aUv', new THREE.InstancedBufferAttribute(uv, 4)); g.setAttribute('aPr', new THREE.InstancedBufferAttribute(pr, 4));
  im.frustumCulled = false;
  return im;
}

// ---------- kepala lampu jalan (bola cahaya + kerucut kabut) ----------
export function makeGlows(list, spr, sprites) {
  const g = new THREE.PlaneGeometry(1, 1), n = list.length, a = new Float32Array(n * 4), c = new Float32Array(n * 4);
  const m = mat({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: sprites } },
    vs: `attribute vec4 aA, aC; varying vec2 vU; varying vec3 vC; ${FOG} void main(){ vec3 w = aA.xyz; float bl = aC.w > 0.0 ? step(0.5, fract(uTime * 0.7 + aC.w)) : 1.0; vC = aC.rgb * bl * (1.0 - fogAmount(w)); vec4 v = viewMatrix * vec4(w, 1.0); v.xy += position.xy * aA.w; v.z += 0.6; vU = uv; gl_Position = projectionMatrix * v; }`,
    fs: `uniform sampler2D t; varying vec2 vU; varying vec3 vC; void main(){ vec2 u = (vec2(mod(float(CELL), 4.0), 3.0 - floor(float(CELL) / 4.0)) + clamp(vU, 0.02, 0.98)) / 4.0; float a = texture2D(t, u).a; gl_FragColor = vec4(vC * a, 0.0); }`,
    defines: { CELL: spr },
  });
  const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.attributes.position = g.attributes.position; ig.attributes.uv = g.attributes.uv; ig.instanceCount = n;
  list.forEach((s, i) => { const q = c3(s.c), k = s.k ?? 1; a.set([s.x, s.y, s.z, s.s], i * 4); c.set([q.r * k, q.g * k, q.b * k, s.blink || 0], i * 4); });
  ig.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); ig.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 4));
  const o = new THREE.Mesh(ig, m); o.frustumCulled = false; o.renderOrder = 5;
  return o;
}

// ---------- air laut / teluk ----------
export function makeWater(y, th, { deep = '#061020', shallow = '#0c2a3c', foam = 0, size = 3000 } = {}) {
  const g = new THREE.PlaneGeometry(size, size, 1, 1); g.rotateX(-Math.PI / 2);
  const m = mat({
    uniforms: { deep: { value: c3(deep) }, shal: { value: c3(shallow) }, foam: { value: foam } },
    vs: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fs: `varying vec3 vP; uniform vec3 deep, shal; uniform float foam; ${FOG} ${NOISE} ${PROBE}
      float wv(vec2 p){ return vnoise(p * 0.16 + uTime * 0.22) * 0.55 + vnoise(p * 0.43 - uTime * vec2(0.3, 0.21)) * 0.3 + vnoise(p * 1.3 + uTime * vec2(-0.5, 0.6)) * 0.15; }
      void main(){ vec3 V = cameraPosition - vP; float D = length(V); V /= D; float e = 0.35 + D * 0.004; float a = wv(vP.xz), b = wv(vP.xz + vec2(e, 0.0)), c = wv(vP.xz + vec2(0.0, e));
        float k = 0.55 / (1.0 + D * 0.0035); vec3 n = normalize(vec3((a - b) / e * k * 1.6, 1.0, (a - c) / e * k * 1.6)); vec3 R = reflect(-V, n); R.y = abs(R.y) + 0.02;
        float F = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0); vec3 col = mix(deep, shal, a) * (ambient(n) * 2.2 + uSunCol * 0.25); vec3 pr = vec3(0.0); pr += probe(normalize(R * vec3(1.0, 0.45, 1.0)), 1.6); pr += probe(normalize(R), 1.6); pr += probe(normalize(R * vec3(1.0, 1.9, 1.0) + vec3(0.0, 0.03, 0.0)), 1.6); pr += probe(normalize(R * vec3(1.0, 3.2, 1.0) + vec3(0.0, 0.08, 0.0)), 2.2); col += pr * 0.25 * (F * 0.95 + 0.08) * 1.5 + fogColor(R) * F * 0.2;
        vec3 H = normalize(V + uSunDir); float g = pow(max(dot(n, H), 0.0), 220.0) * 3.0 + pow(max(dot(n, H), 0.0), 34.0) * 0.32; col += uSunCol * g * 1.5;
        col += vec3(0.8, 0.75, 0.8) * foam * smoothstep(0.66, 0.78, a) * 0.35; gl_FragColor = vec4(applyFog(col, vP), 1.0); }`,
  });
  const o = new THREE.Mesh(g, m); o.position.y = y;
  return o;
}

// ---------- hujan & partikel suasana: dibungkus mengikuti kamera, sepenuhnya di GPU ----------
export function makeWeather(kind, count, th) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), r = rng(3), a = new Float32Array(count * 4);
  g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; g.instanceCount = count;
  for (let i = 0; i < count * 4; i++) a[i] = r();
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4));
  const K = { rain: 0, petal: 1, ash: 2, dust: 3, firefly: 4 }[kind];
  const m = mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: kind === 'petal' ? THREE.NormalBlending : THREE.AdditiveBlending, defines: { K },
    uniforms: { uVel: { value: new THREE.Vector3() }, uCol: { value: c3({ rain: '#9db4ff', petal: '#ffb3d9', ash: '#ff7a3a', dust: '#ffb27a', firefly: '#c8ff7a' }[kind]) } },
    vs: `attribute vec4 aR; uniform vec3 uVel; varying vec2 vU; varying float vA; uniform float uTime;
      void main(){ vU = uv; vec3 B = K == 0 ? vec3(46.0, 26.0, 46.0) : vec3(70.0, 24.0, 70.0); float t = uTime; vec3 p = aR.xyz * B; vec3 v;
        #if K == 0
          v = vec3(1.4, -30.0 - aR.w * 8.0, 0.6);
        #elif K == 1
          v = vec3(1.6 + sin(aR.w * 40.0) * 0.8, -0.9 - aR.w * 0.6, 0.8); p += vec3(sin(t * 1.3 + aR.w * 30.0), 0.0, cos(t * 1.1 + aR.w * 20.0)) * 0.9;
        #elif K == 2
          v = vec3(2.2, 0.7 + aR.w * 1.4, 1.2); p += vec3(sin(t * 2.0 + aR.w * 30.0), sin(t * 1.7 + aR.x * 20.0), cos(t * 1.6 + aR.w * 20.0)) * 0.6;
        #elif K == 3
          v = vec3(13.0, -0.4, 6.0) * (0.6 + aR.w * 0.7);
        #else
          v = vec3(0.3, 0.1, 0.2); p += vec3(sin(t * 0.7 + aR.w * 30.0), sin(t * 0.9 + aR.x * 20.0), cos(t * 0.6 + aR.w * 20.0)) * 1.8;
        #endif
        p += v * t; vec3 o = cameraPosition - B * 0.5; p = mod(p - o, B) + o; vec3 cp = p - cameraPosition; vA = smoothstep(0.5, 0.36, max(abs(cp.x) / B.x, abs(cp.z) / B.z));
        #if K == 0 || K == 3
          vec3 dir = normalize(v - uVel); float len = K == 0 ? 0.55 + length(uVel) * 0.022 : 0.5 + length(uVel) * 0.03; vec3 sd = normalize(cross(dir, normalize(cp))); float w = K == 0 ? 0.016 : 0.035; vec3 wp = p + dir * position.y * len + sd * position.x * w * (1.0 + length(cp) * 0.08);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); vA *= K == 0 ? 0.62 : 0.13;
        #else
          float s = K == 1 ? 0.11 : K == 2 ? 0.05 + 0.05 * aR.w : 0.10; vec4 q = viewMatrix * vec4(p, 1.0); float a = t * 3.0 + aR.w * 50.0; vec2 c = position.xy; if (K == 1) { c.x *= cos(a); c = mat2(cos(a * 0.4), -sin(a * 0.4), sin(a * 0.4), cos(a * 0.4)) * c; } q.xy += c * s; gl_Position = projectionMatrix * q; vA *= K == 4 ? pow(0.5 + 0.5 * sin(t * 2.0 + aR.w * 60.0), 3.0) : 0.9;
        #endif
      }`,
    fs: `varying vec2 vU; varying float vA; uniform vec3 uCol; void main(){ vec2 q = vU - 0.5; 
        #if K == 0 || K == 3
          float a = smoothstep(0.5, 0.0, abs(q.x)) * smoothstep(0.5, 0.2, abs(q.y)); gl_FragColor = vec4(uCol * a * vA, 0.0);
        #elif K == 1
          float a = smoothstep(0.5, 0.42, length(q * vec2(1.0, 1.6))); gl_FragColor = vec4(uCol * (0.65 + 0.35 * vU.y), a * vA);
        #else
          float a = smoothstep(0.5, 0.0, length(q)); gl_FragColor = vec4(uCol * a * a * vA * 3.0, 0.0);
        #endif
      }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8;
  o.userData.vel = m.uniforms.uVel.value;
  return o;
}

// ---------- mobil terbang: arus lampu di atas kota ----------
export function makeSkyTraffic(lanes, count) {
  const g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1.8, 0.7, 4.2); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.normal = b.attributes.normal; g.instanceCount = count;
  const A = new Float32Array(count * 4), B = new Float32Array(count * 4), r = rng(8);
  for (let i = 0; i < count; i++) { const l = lanes[i % lanes.length]; A.set([l.a[0], l.a[1] + (r() - 0.5) * 7, l.a[2], r()], i * 4); B.set([l.b[0], l.b[1], l.b[2], l.v * (0.85 + r() * 0.3)], i * 4); }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
  const m = mat({
    vs: `attribute vec4 aA, aB; varying vec3 vP, vN; varying float vF; uniform float uTime; void main(){ vec3 d = aB.xyz - aA.xyz; float L = length(d); vec3 f = d / L; float s = fract(aA.w + uTime * aB.w / L); vec3 o = vec3(aA.x, aA.y, aA.z) + vec3(d.x, aB.y - aA.y, d.z) * s; vec3 r = normalize(cross(vec3(0,1,0), f)); vec3 w = o + r * position.x + vec3(0,1,0) * position.y + f * position.z; vP = w; vN = normal; vF = position.z; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fs: `varying vec3 vP, vN; varying float vF; ${FOG} void main(){ vec3 c = vec3(0.03) + (vN.z > 0.5 ? vec3(1.0, 0.95, 0.8) * 5.0 : vN.z < -0.5 ? vec3(1.0, 0.08, 0.1) * 5.0 : vN.y < -0.5 ? vec3(0.1, 0.8, 1.0) * 0.7 : vec3(0.02)); gl_FragColor = vec4(applyFog(c, vP), 1.0); }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
// ---------- kepulan asap kawah / lidah api ----------
export function makePlume({ x, y, z, r, h, n, hot, cool, k = 1, speed = 0.05, drift = 0, add = false }) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), R = rng(9), a = new Float32Array(n * 4); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; g.instanceCount = n;
  const ord = [...Array(n).keys()]; ord.forEach((i) => a.set([i / n, R(), R(), R()], i * 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4));
  const m = mat({
    transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { o: { value: new THREE.Vector3(x, y, z) }, s: { value: new THREE.Vector4(r, h, speed, drift) }, a: { value: c3(hot) }, b: { value: c3(cool) }, uK: { value: k } },
    vs: 'attribute vec4 aR; uniform vec3 o; uniform vec4 s; uniform float uTime; varying vec2 vU; varying vec2 vA; varying vec3 vP; void main(){ float t = fract(aR.x + uTime * s.z); float e = pow(t, 0.8); vec3 c = o + vec3((aR.y - 0.5) * s.x * (1.0 + 2.6 * e) + s.w * t * t, e * s.y, (aR.z - 0.5) * s.x * (1.0 + 2.6 * e) + s.w * 0.4 * t * t); float z = s.x * (S0 + S1 * e); float r = aR.w * 6.28 + uTime * 0.12 * (aR.y - 0.5); vec2 q = mat2(cos(r), -sin(r), sin(r), cos(r)) * position.xy; vec4 v = viewMatrix * vec4(c, 1.0); v.xy += q * z; vU = uv; vA = vec2(t, aR.w); vP = c; gl_Position = projectionMatrix * v; }',
    defines: { S0: add ? '1.9' : '1.5', S1: add ? '-1.3' : '4.4', ...(add && { ADD: 1 }) },
    fs: `varying vec2 vU; varying vec2 vA; varying vec3 vP; uniform vec3 a, b; uniform float uK; ${FOG} ${NOISE} void main(){ vec2 q = vU - 0.5; float d = length(q) * 2.0; float n = fbm(q * 4.5 + vA.y * 30.0); float al = smoothstep(1.0, 0.25, d + (n - 0.5) * 0.9);
      #ifdef ADD
        al *= 1.0 - vA.x; gl_FragColor = vec4(mix(a, b, vA.x) * al * al * uK, 0.0);
      #else
        al *= smoothstep(0.0, 0.05, vA.x) * smoothstep(1.0, 0.45, vA.x) * 0.72; float sh = 0.55 + 0.7 * n + 0.35 * dot(normalize(vec3(q, 0.35)), normalize(vec3(uSunDir.x, uSunDir.y + 0.5, 0.4))); vec3 c = mix(a * 2.2, b * (ambient(vec3(0.0, 1.0, 0.0)) * 1.4 + uSunCol * 0.55), smoothstep(0.0, 0.16, vA.x)) * sh; gl_FragColor = vec4(applyFog(c, mix(cameraPosition, vP, 0.7)), al);
      #endif
    }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}
export { c3, HEAD, SHADOW, U };
