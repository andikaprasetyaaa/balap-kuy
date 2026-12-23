// Mesh jalan, pembatas, trotoar, dek jembatan, dan terowongan. Semua detail permukaannya dihitung di shader.
import { THREE, mat, FOG, LAMPS, PROBE, HEAD, SHADOW, NOISE } from '../gfx/common.js';
import { mod, clamp } from '../../../shared/mathx.js';

const PROFILES = { // [jarak ke luar dari dinding, tinggi]
  jersey: [[0, 0], [0.07, 0.22], [0.2, 0.42], [0.27, 1.02], [0.47, 1.02], [0.52, 0]],
  rel: [[0.12, 0.36], [0.02, 0.44], [0.12, 0.54], [0.12, 0.6], [0.02, 0.7], [0.12, 0.8], [0.2, 0.8], [0.2, 0.36]],
  batu: [[0, 0], [0.04, 0.85], [0.5, 0.95], [0.6, 0]],
  tanggul: [[0, 0], [0.5, 0.5], [1.3, 1.05], [2.6, 1.15], [4.2, 0]],
};

export function buildTrackMesh(T, th, q, tex) {
  const chunk = 48, group = new THREE.Group();
  const sh = T.shoulder;
  const pos = [], nor = [], tk = [], ex = [], idx = [];
  const material = trackMaterial(T, th, q, tex);
  const flush = () => {
    if (!idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(tk, 4)); g.setAttribute('aX', new THREE.Float32BufferAttribute(ex, 4));
    g.setIndex(idx.slice()); g.computeBoundingSphere();
    group.add(new THREE.Mesh(g, material));
    pos.length = nor.length = tk.length = ex.length = idx.length = 0;
  };
  // Menyapu satu profil penampang (lat, tinggi) di sepanjang sampel a..b.
  const sweep = (a, b, prof, kind, flip = false) => {
    const m = prof(a).length;
    for (let j = 0; j < m - 1; j++) {
      const o = pos.length / 3;
      for (let k = a; k <= b; k++) {
        const i = mod(k, T.n), P = prof(k), s = k * T.ds;
        const [l0, h0] = P[j], [l1, h1] = P[j + 1];
        let nl = -(h1 - h0), nh = l1 - l0; const L = Math.hypot(nl, nh) || 1; nl /= L; nh /= L;
        if (flip) { nl = -nl; nh = -nh; }
        for (const [l, h] of [P[j], P[j + 1]]) {
          pos.push(T.x[i] + T.rx[i] * l, T.y[i] + T.bank[i] * l + h, T.z[i] + T.rz[i] * l);
          const by = nh, bl = nl - (kind === 0 ? T.bank[i] : 0) * 0.98;
          const sl = kind === 0 ? -T.slope[i] : 0;
          const nx = T.rx[i] * bl + T.tx[i] * sl, nz = T.rz[i] * bl + T.tz[i] * sl, q2 = Math.hypot(nx, by, nz);
          nor.push(nx / q2, by / q2, nz / q2);
          tk.push(s, h, l, kind); ex.push(T.hd[i], T.k[i], T.hw[i], T.tunnel[i]);
        }
      }
      for (let k = 0; k < b - a; k++) { const v = o + k * 2; if (flip) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); else idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
    }
  };
  const bar = PROFILES[th.barrier], outer = bar[bar.length - 1][0];
  for (let a = 0; a < T.n; a += chunk) {
    const b = Math.min(a + chunk, T.n);
    const w = (k) => T.hw[mod(k, T.n)];
    // lat makin besar = kanan; urutan ini menghadap ke atas
    sweep(a, b, (k) => { const W = w(k) + sh + 0.05; return [-1, -0.6, -0.2, 0.2, 0.6, 1].map((f) => [W * f, 0]); }, 0);
    flush();
    sweep(a, b, (k) => bar.map(([o, h]) => [w(k) + sh + o, h]), 1);
    sweep(a, b, (k) => bar.map(([o, h]) => [-(w(k) + sh + o), h]).reverse(), 1);
    if (th.walk) {
      sweep(a, b, (k) => { const W = w(k) + sh + outer; return [[W, 0.12], [W + th.walk, 0.12], [W + th.walk, -0.6]]; }, 2);
      sweep(a, b, (k) => { const W = w(k) + sh + outer; return [[-W - th.walk, -0.6], [-W - th.walk, 0.12], [-W, 0.12]]; }, 2);
    }
    flush();
    // dek jembatan & terowongan mengikuti rentangnya
    for (const [key, fn] of [['bridge', deck], ['tunnel', tun]]) {
      let s0 = -1;
      for (let k = a; k <= b; k++) {
        const on = k < b && T[key][k];
        if (on && s0 < 0) s0 = k;
        if (!on && s0 >= 0) { fn(s0, k); s0 = -1; }
      }
    }
    flush();
  }
  function deck(a, b) {
    const e = (k) => T.hw[mod(k, T.n)] + sh + outer + (th.walk || 0) + 0.05;
    sweep(a, b, (k) => { const W = e(k); return [[W, -0.02], [W, -0.9], [W - 1.6, -1.5], [-W + 1.6, -1.5], [-W, -0.9], [-W, -0.02]]; }, 3);
  }
  function tun(a, b) {
    sweep(a, b, (k) => { const W = T.hw[mod(k, T.n)] + sh + outer * 0.5; const P = [[W, 0.1], [W, 4.6]]; for (let t = 1; t <= 5; t++) { const r = (t / 6) * Math.PI; P.push([Math.cos(r) * W, 4.6 + Math.sin(r) * 2.6]); } P.push([-W, 4.6], [-W, 0.1]); return P; }, 4);
  }
  group.userData.material = material;
  return group;
}

const VS = /* glsl */`
attribute vec4 aT, aX; varying vec3 vP, vN; varying vec4 vT, vX;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normal; vT = aT; vX = aX; gl_Position = projectionMatrix * viewMatrix * w; }`;

function trackMaterial(T, th, q, tex) {
  const c = (h) => new THREE.Color(h);
  const s = { jersey: 0, rel: 1, batu: 2, tanggul: 3 }[th.barrier];
  return mat({
    vs: VS,
    defines: { BAR: s, NHEAD: q.heads, ...(q.shadow && { USE_SHADOW: 1 }), ...(q.name === 'rendah' && { LOWQ: 1 }), LANES: (th.lanes || 4).toFixed(1), ROADTYPE: th.road || 0 },
    side: THREE.DoubleSide,
    uniforms: {
      tA: { value: tex.asph.map }, tN: { value: tex.asph.nrm }, tG: { value: tex.graf },
      uRoad: { value: c(th.roadCol || '#232329') }, uLine: { value: c(th.lineCol || '#e8e8e0') }, uNeonA: { value: c(th.neonA) }, uNeonB: { value: c(th.neonB) },
      uCurbA: { value: c(th.curbA || '#e01e37') }, uCurbB: { value: c(th.curbB || '#f0f0ee') }, uTun: { value: c(th.tunnel || '#ff9a3c').multiplyScalar(1.1) }, uGraf: { value: th.graf ?? 1 },
    },
    fs: /* glsl */`
    varying vec3 vP, vN; varying vec4 vT, vX;
    uniform sampler2D tA, tN, tG; uniform vec3 uRoad, uLine, uNeonA, uNeonB, uCurbA, uCurbB, uTun; uniform float uWet, uRain, uGraf;
    ${FOG} ${LAMPS} ${PROBE} ${HEAD} ${SHADOW} ${NOISE}
    float line(float x, float p, float w, float fw){ return 1.0 - smoothstep(w - fw * 0.5, w + fw, abs(x - p)); }
    float ripple(vec2 p, float t){ vec2 i = floor(p), f = fract(p) - 0.5; vec2 h = h22(i); float a = fract(t + h.x); vec2 o = (h - 0.5) * 0.4; float d = length(f - o); return sin((d - a * 0.45) * 60.0) * exp(-abs(d - a * 0.45) * 26.0) * (1.0 - a); }
    void main(){
      float s = vT.x, y = vT.y, lat = vT.z, kind = vT.w, hw = vX.z, tun = vX.w, cv = vX.y;
      vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (kind > 0.5 && dot(N, V) < 0.0) N = -N;
      float sh = sin(vX.x), ch = cos(vX.x); // depan=(sh,ch), kanan=(-ch,sh)
      #define TOT(v) vec3((v).x * sh + (v).z * ch, (v).y, -(v).x * ch + (v).z * sh)
      vec3 tp = vec3(s, y, lat); float sf = shadowAt(vP) * (1.0 - tun);
      vec3 col; float refl = 0.0;
      float dist = length(cameraPosition - vP);
      if (kind < 0.5) {
        vec4 a = texture2D(tA, vP.xz * 0.19), b = texture2D(tA, vP.xz * 0.037 + 0.31), g = texture2D(tA, vP.xz * 0.011);
        float al = abs(lat), fw = fwidth(lat) + 0.004, fs = fwidth(s) + 0.01;
        vec3 base = uRoad * (0.55 + 0.75 * a.r) * (0.72 + 0.5 * b.g);
        #if ROADTYPE == 1
          // pasir vulkanik dengan jejak ban
          float rut = 0.5 + 0.5 * sin(lat * 2.2 + sin(s * 0.03) * 2.0); base = uRoad * (0.6 + 0.6 * a.r + 0.35 * b.a) * (0.82 + 0.25 * rut * b.g);
        #else
          base *= 1.0 - 0.3 * a.b * (0.4 + b.g); base *= 0.9 + 0.2 * texture2D(tA, vP.xz * 0.93).r;
          float lane = hw * 2.0 / LANES; float track = abs(abs(fract((lat + hw) / lane) - 0.5) - 0.22); base *= 0.9 + 0.12 * smoothstep(0.0, 0.14, track);
        #endif
        // marka
        float wear = 0.55 + 0.6 * b.r * a.r + 0.25 * b.g; float mk = 0.0; vec3 mc = uLine;
        #if ROADTYPE == 0
          mk = line(al, hw - 0.42, 0.075, fw);
          float dash = smoothstep(0.0, fs / 11.0, fract(s / 11.0)) * (1.0 - smoothstep(0.42, 0.42 + fs / 11.0, fract(s / 11.0)));
          for (float k = 1.0; k < LANES; k += 1.0) { float p = -hw + lane * k; mk = max(mk, line(lat, p, 0.065, fw) * dash); }
        #elif ROADTYPE == 2
          mk = line(al, hw - 0.3, 0.06, fw); float dbl = line(al, 0.13, 0.05, fw); mk = max(mk, dbl); mc = mix(uLine, vec3(0.95, 0.62, 0.08), dbl);
        #endif
        base = mix(base, mc * 0.75, clamp(mk * wear, 0.0, 1.0));
        // kerb di tikungan
        #if ROADTYPE != 1
          float cb = smoothstep(0.009, 0.013, abs(cv)) * smoothstep(hw - 0.12 - fw, hw - 0.1, al);
          float cs = smoothstep(-0.02, 0.02, sin(s * 1.6)); base = mix(base, mix(uCurbA, uCurbB, cs) * 0.7, cb);
        #endif
        // garis start kotak-kotak + kotak grid
        float ds = min(s, uTrackLen - s);
        float ck = step(ds, 1.6) * step(al, hw); if (ck > 0.5) { float q = mod(floor((s < 100.0 ? s : s - uTrackLen) / 0.8 + 20.0) + floor(lat / 0.8 + 40.0), 2.0); base = mix(vec3(0.02), vec3(0.85), q); }
        float bk = uTrackLen - s; if (bk > 5.0 && bk < 72.0) { float gi = floor((bk - 6.6) / 6.2 + 0.0), gp = (bk - 6.6) - gi * 6.2; float gs = mod(gi, 2.0) < 0.5 ? -1.0 : 1.0; float gl = abs(lat - gs * hw * 0.36); if (gi >= 0.0 && gi < 10.0) { float bx = line(gl, 1.35, 0.06, fw) * step(gp, 3.4) + line(gp, 0.1, 0.07, fs) * step(gl, 1.38); base = mix(base, uLine * 0.8, clamp(bx, 0.0, 1.0) * 0.9); } }
        // basah & genangan
        float wet = uWet * (1.0 - tun * 0.7);
        float pud = smoothstep(0.50, 0.60, g.a * 0.62 + b.a * 0.45 + 0.05 * smoothstep(hw - 2.2, hw + 0.4, al)) * wet; float film = wet * (0.35 + 0.4 * b.g);
        base *= mix(1.0, 0.5, max(film, pud));
        vec2 nm = ((texture2D(tN, vP.xz * 0.93).xy - 0.5) * 0.34 * smoothstep(38.0, 5.0, dist) + (texture2D(tN, vP.xz * 0.19).xy - 0.5) * 0.13 * smoothstep(110.0, 20.0, dist)) * (1.0 - pud * 0.97);
        #ifndef LOWQ
          if (uRain > 0.0 && dist < 34.0 && tun < 0.5) { float rp = ripple(vP.xz * 1.9, uTime * 1.5) + ripple(vP.xz * 2.7 + 5.0, uTime * 1.9 + 0.4); nm += rp * uRain * 0.045 * (0.35 + pud) * smoothstep(34.0, 8.0, dist); }
        #endif
        vec3 n = normalize(N + vec3(nm.x, 0.0, nm.y));
        vec3 lit = ambient(n) * (1.0 - tun) + uSunCol * max(dot(n, uSunDir), 0.0) * sf + lampDiffuse(tp, TOT(n)) * (1.0 - tun) + headLight(vP, n);
        float ts = 0.75 + 0.25 * sin(s * 0.785); lit += uTun * tun * (0.55 + 0.35 * smoothstep(0.2, 1.0, al / hw)) * ts;
        // teduh di kaki pembatas
        lit *= 0.62 + 0.38 * smoothstep(hw + 1.1, hw - 0.7, al);
        col = base * lit;
        // pantulan
        float rough = mix(0.55, 0.06, pud); rough = mix(rough, 0.24, film * (1.0 - pud));
        vec3 R = reflect(-V, n); R.y = abs(R.y); float nv = max(dot(n, V), 0.0);
        float F = 0.035 + 0.965 * pow(1.0 - nv, 5.0); float gl = max(film * 0.75, pud) + 0.06;
        float lk = lampStreak(tp, TOT(R), rough);
        col += uLampCol * lk * (F * 5.0 + 0.10) * gl * (1.0 - tun);
        col += probe(R, 1.0 + rough * 6.0) * F * gl * 1.15 * (1.0 - tun * 0.6);
        // kilau matahari/bulan
        vec3 H = normalize(V + uSunDir); float sp = pow(max(dot(n, H), 0.0), mix(18.0, 420.0, max(pud, film * 0.5))); col += uSunCol * sp * sf * (0.12 + gl * 1.6);
        if (tun > 0.5) { float q = abs(abs(lat) - hw * 0.62); col += uTun * exp(-q * q * 0.6) * F * 3.2 * ts; }
        refl = clamp(gl * 1.15 - 0.07, 0.0, 1.0) * wet;
        #if ROADTYPE != 1
          col += mix(uNeonA, uNeonB, cs) * cb * 0.10;
        #endif
      } else if (kind < 1.5) {
        // pembatas
        vec4 a = texture2D(tA, vec2(s * 0.21, y * 0.6 + lat * 0.1)); float side = sign(lat); vec3 base, emi = vec3(0.0);
        float out1 = side * sign(cv) > 0.0 ? 1.0 : 0.0; float corner = smoothstep(0.0095, 0.0125, abs(cv)) * out1; // sisi luar tikungan
        #if BAR == 1
          base = vec3(0.36, 0.38, 0.40) * (0.6 + 0.5 * a.r); float rf = step(0.94, fract(s / 6.0)) * step(0.5, y) * step(y, 0.62); emi += mix(vec3(1.0, 0.25, 0.05), vec3(1.0), step(0.0, side)) * rf * (0.25 + 2.2 * headLight(vP, -V).r);
          base = mix(base, vec3(0.9, 0.75, 0.05) * step(0.5, fract(s * 0.4)) + 0.02, corner);
        #elif BAR == 2
          vec2 bq = vec2(s * 0.9 + mod(floor(y * 3.0), 2.0) * 0.5, y * 3.0); vec2 bf = fract(bq); float gr = smoothstep(0.0, 0.08, bf.x) * smoothstep(0.0, 0.12, bf.y); base = mix(vec3(0.10), vec3(0.34, 0.31, 0.28) * (0.6 + 0.7 * h21(floor(bq))), gr) * (0.7 + 0.5 * a.r); base = mix(base, vec3(0.08, 0.13, 0.05), smoothstep(0.55, 0.75, a.a) * 0.6);
        #elif BAR == 3
          base = uRoad * (0.55 + 0.6 * a.r + 0.3 * a.g);
        #else
          base = vec3(0.30, 0.31, 0.33) * (0.55 + 0.55 * a.r) * (0.75 + 0.4 * a.g); base *= 1.0 - 0.5 * smoothstep(0.03, 0.0, abs(fract(s / 4.0) - 0.5) * 4.0 - 0.0) ; base *= 0.6 + 0.4 * smoothstep(0.0, 0.5, y);
        #endif
        #if BAR == 0 || BAR == 2
          // grafiti: tiap petak 2,6 m ada kemungkinan coretan
          float cellL = 2.6; float ci = floor(s / cellL); float hh = h21(vec2(ci, side * 7.0 + 3.0));
          if (y > 0.05 && y < 1.02 && hh < 0.62 * uGraf && corner < 0.5) {
            float n = floor(h11(ci * 1.7 + side) * 12.0); vec2 gu = vec2(fract(s / cellL), clamp((y - 0.02) / 1.0, 0.0, 1.0)); if (side > 0.0) gu.x = 1.0 - gu.x;
            vec2 cu = vec2((mod(n, 4.0) + 0.02 + gu.x * 0.96) / 4.0, 1.0 - (floor(n / 4.0) + 0.98 - gu.y * 0.96) / 3.0);
            vec4 gt = textureGrad(tG, cu, vec2(dFdx(s) / cellL * 0.25, 0.0), vec2(0.0, dFdy(y) * 0.33) + vec2(dFdy(s) / cellL * 0.25, 0.0)); base = mix(base, gt.rgb, gt.a * 0.92); emi += gt.rgb * gt.a * 0.05;
          }
        #endif
        #if BAR != 3
          // panah tikungan menyala
          float dir = sign(cv) ; float ar = fract((s * -dir * side * side * 1.0) / 2.2 * -1.0 + abs(y - 0.55) * 0.75 * 1.0); float chev = smoothstep(0.02, 0.06, ar) * smoothstep(0.5, 0.46, ar);
          float face = smoothstep(0.18, 0.24, y) * smoothstep(0.98, 0.92, y); 
          base = mix(base, vec3(0.015), corner * face); emi += mix(uNeonB, vec3(1.0, 0.82, 0.1), 0.65) * chev * corner * face * 1.5;
        #endif
        #if BAR == 0
          float led = smoothstep(0.955, 0.975, y); float pulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(s * 0.22 - uTime * 7.0), 6.0); emi += mix(uNeonA, uNeonB, step(0.0, side)) * led * pulse * 1.9; base *= 1.0 - led;
        #endif
        vec3 lit = ambient(N) * (1.0 - tun * 0.9) + uSunCol * max(dot(N, uSunDir), 0.0) * sf + lampDiffuse(tp, TOT(N)) * (1.0 - tun) + headLight(vP, N) + uTun * tun * 0.55;
        col = base * lit + emi;
        #if BAR == 1
          vec3 R = reflect(-V, N); col += probe(R, 4.0) * 0.22 + uLampCol * lampStreak(tp, TOT(R), 0.5) * 0.25 * (1.0 - tun);
        #endif
      } else if (kind < 2.5) {
        vec4 a = texture2D(tA, vP.xz * 0.16), b = texture2D(tA, vP.xz * 0.03); vec2 tq = vec2(s, lat) * 1.4; vec2 tf = fract(tq); float gr = smoothstep(0.0, 0.05, tf.x) * smoothstep(0.0, 0.05, tf.y);
        vec3 base = vec3(0.16, 0.155, 0.16) * (0.55 + 0.6 * a.r) * (0.8 + 0.3 * h21(floor(tq))) * mix(0.55, 1.0, gr);
        float gu = smoothstep(0.35, 0.3, abs(abs(lat) - hw - 2.6)); base = mix(base, vec3(0.42, 0.32, 0.05), gu * 0.8); // ubin pemandu kuning
        float wet = uWet * (0.5 + 0.5 * smoothstep(0.45, 0.6, b.a)); base *= 1.0 - 0.45 * wet;
        vec3 lit = ambient(N) + uSunCol * max(dot(N, uSunDir), 0.0) * sf + lampDiffuse(tp, TOT(N)) + headLight(vP, N);
        vec3 R = reflect(-V, normalize(N + vec3(a.r - 0.5, 0.0, a.g - 0.5) * 0.06)); float F = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        col = base * lit + (probe(R, 3.0) + uLampCol * lampStreak(tp, TOT(R), 0.25) * 2.0) * F * wet; refl = wet * 0.55 * step(0.5, N.y);
      } else if (kind < 3.5) {
        vec4 a = texture2D(tA, vec2(s, y * 3.0 + lat) * 0.07); vec3 base = vec3(0.2, 0.2, 0.21) * (0.6 + 0.6 * a.g);
        float dn = step(N.y, -0.5); base *= 1.0 - dn * 0.45 * smoothstep(0.42, 0.36, abs(fract(s / 3.0) - 0.5)); base *= 1.0 - dn * 0.35 * smoothstep(0.46, 0.4, abs(fract(lat / 3.4) - 0.5));
        vec3 lit = ambient(N) * 1.6 + uSunCol * max(dot(N, uSunDir), 0.0) + uLampCol * dn * 0.22; col = base * lit; col += (lat > 0.0 ? uNeonA : uNeonB) * dn * smoothstep(0.16, 0.08, abs(abs(lat) - hw * 0.72)) * step(0.35, fract(s / 6.0)) * 1.6;
        float led = smoothstep(0.05, 0.03, abs(y + 0.45)) * step(0.4, abs(N.x) + abs(N.z)); col += uNeonA * led * (0.7 + 0.3 * sin(s * 0.1 + uTime * 2.0)) * 1.7;
      } else {
        // terowongan
        vec4 a = texture2D(tA, vec2(s * 0.08, y * 0.2)); vec2 tq = vec2(s * 0.8, y * 1.6); vec2 tf = fract(tq); float gr = smoothstep(0.0, 0.04, tf.x) * smoothstep(0.0, 0.06, tf.y);
        vec3 base = vec3(0.42, 0.40, 0.36) * (0.55 + 0.5 * a.g) * mix(0.7, 1.0, gr); base *= mix(0.35, 1.0, smoothstep(0.2, 1.8, y)); base = mix(base, vec3(0.05), smoothstep(4.7, 5.4, y));
        float strip = smoothstep(0.12, 0.07, abs(y - 4.35)) * step(0.16, fract(s / 6.0)); float arrow = smoothstep(0.03, 0.0, abs(y - 1.15)) ;
        float glowv = exp(-abs(y - 4.35) * 0.55) * 0.9 + 0.22; col = base * uTun * glowv * (0.8 + 0.2 * sin(s * 1.047)) + uTun * strip * 5.0 + uNeonA * arrow * (0.4 + 0.9 * pow(0.5 + 0.5 * sin(s * 0.18 - uTime * 9.0), 8.0));
        col += base * headLight(vP, N);
        vec3 tv = TOT(V); if (tv.y * (2.4 - y) - tv.z * lat < 0.0) col = vec3(0.16, 0.165, 0.18) * (0.6 + 0.6 * a.g) * (ambient(-N) * 1.4 + uSunCol * max(dot(-N, uSunDir), 0.0)); // dilihat dari luar
      }
      gl_FragColor = vec4(applyFog(col, vP), 1.0 - refl * (1.0 - fogAmount(vP)));
    }`,
  });
}
export { PROFILES, clamp };
