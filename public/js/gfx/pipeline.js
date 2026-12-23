// Pipeline render: scene HDR -> pantulan layar (SSR) -> bloom -> penggabungan akhir.
import { THREE, U } from './common.js';

export const PRESETS = {
  rendah: { label: 'Rendah', dpr: 1, minScale: 0.6, msaa: 0, bloom: 4, ssr: 0, shadow: 0, blur: 4, heads: 1, dens: 0.45, part: 0.45, sub: 1, probe: 48, probes: 4, aniso: 2, far: 900 },
  sedang: { label: 'Sedang', dpr: 1.35, minScale: 0.65, msaa: 2, bloom: 5, ssr: 0, shadow: 1024, blur: 6, heads: 1, dens: 0.7, part: 0.7, sub: 1, probe: 64, probes: 6, aniso: 4, far: 1200 },
  tinggi: { label: 'Tinggi', dpr: 1.5, minScale: 0.7, msaa: 4, bloom: 6, ssr: 16, shadow: 2048, blur: 8, heads: 2, dens: 1, part: 1, sub: 2, probe: 128, probes: 8, aniso: 8, far: 1600 },
  ultra: { label: 'Ultra', dpr: 2, minScale: 0.75, msaa: 4, bloom: 6, ssr: 28, shadow: 2048, blur: 10, heads: 4, dens: 1.25, part: 1.2, sub: 2, probe: 256, probes: 10, aniso: 16, far: 2000 },
};

const FSV = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Pipeline {
  constructor(canvas, preset) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true }));
    r.autoClear = false;
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; // konversi sRGB dilakukan sendiri di tahap akhir
    r.info.autoReset = false;
    this.gl = r.getContext();
    this.half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
    this.maxAniso = r.capabilities.getMaxAnisotropy();
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.tri = new THREE.Mesh(g);
    this.tri.frustumCulled = false;
    this.fsScene.add(this.tri);
    this.scale = 1;
    this.fx = { speed: 0, glitch: 0, flash: 0, fade: 0, chroma: 0, tint: new THREE.Vector3(1, 1, 1), sat: 1.06, expo: 1, vig: 1 };
    this.tenang();
    this.setPreset(preset);
  }

  setPreset(name) {
    this.name = name;
    this.q = { ...PRESETS[name], name };
    if (!this.half) { this.q.ssr = 0; this.q.msaa = 0; }
    this.scale = 1;
    this.buildMaterials();
    this.resize(true);
    this.setupShadow();
  }

  buildMaterials() {
    const q = this.q, fs = (fragmentShader, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.mDown = fs(`varying vec2 vUv; uniform sampler2D t; uniform sampler2D tR; uniform vec2 px; uniform float first, useR;
      vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; if (first > 0.5) { if (useR > 0.5) c += texture2D(tR, vUv + o * px).rgb; c = min(c, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.75, 1.7, l) / (1.0 + l * 0.06); } return c; }
      void main(){
        vec3 a = s(vec2(-1,-1)) + s(vec2(1,-1)) + s(vec2(-1,1)) + s(vec2(1,1));
        vec3 b = s(vec2(-2,-2)) + s(vec2(2,-2)) + s(vec2(-2,2)) + s(vec2(2,2));
        vec3 c = s(vec2(0,-2)) + s(vec2(0,2)) + s(vec2(-2,0)) + s(vec2(2,0));
        gl_FragColor = vec4(a * 0.125 + b * 0.03125 + c * 0.0625 + s(vec2(0)) * 0.125, 1.0); }`,
      { t: { value: null }, tR: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 }, useR: { value: 0 } });
    this.mUp = fs(`varying vec2 vUv; uniform sampler2D t, tB; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0;
        c += (texture2D(t, vUv + vec2(px.x,0)).rgb + texture2D(t, vUv - vec2(px.x,0)).rgb + texture2D(t, vUv + vec2(0,px.y)).rgb + texture2D(t, vUv - vec2(0,px.y)).rgb) * 2.0;
        c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x,-px.y)).rgb + texture2D(t, vUv + vec2(-px.x,px.y)).rgb;
        gl_FragColor = vec4(texture2D(tB, vUv).rgb + c / 16.0 * k, 1.0); }`,
      { t: { value: null }, tB: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    if (q.ssr) {
      this.mSSR = fs(`varying vec2 vUv; uniform sampler2D tC; uniform highp sampler2D tD; uniform mat4 P, iP, V; uniform float time;
        vec3 vp(vec2 uv, float d){ vec4 q = iP * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
        float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main(){
          vec4 c = texture2D(tC, vUv); float refl = clamp(1.0 - c.a, 0.0, 1.0);
          if (refl < 0.012) { gl_FragColor = vec4(0.0); return; }
          float d = texture2D(tD, vUv).r; vec3 p = vp(vUv, d);
          vec3 N = normalize(cross(dFdx(p), dFdy(p)));
          vec3 up = (V * vec4(0.0, 1.0, 0.0, 0.0)).xyz; if (dot(N, up) < 0.0) N = -N; N = normalize(mix(up, N, step(0.7, dot(N, up))));
          float j = hash(gl_FragCoord.xy + mod(time * 61.0, 64.0));
          vec2 wob = (vec2(j, hash(gl_FragCoord.yx + 17.0)) - 0.5) * vec2(0.012, 0.06) * (1.25 - refl);
          N = normalize(N + vec3(wob.x, 0.0, wob.y));
          vec3 v = normalize(p), r = reflect(v, N); if (r.z > 0.4) { gl_FragColor = vec4(0.0); return; }
          float t = 0.12 + j * 0.25, st = 0.32; vec3 hit = vec3(-1.0); float prev = 0.0;
          for (int i = 0; i < SSR_STEPS; i++) {
            vec3 q = p + r * t; vec4 s = P * vec4(q, 1.0); vec2 uv = s.xy / s.w * 0.5 + 0.5;
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
            float z = vp(uv, texture2D(tD, uv).r).z; float diff = z - q.z;
            if (diff > 0.0 && diff < st * 1.8 + 0.25) {
              float a = prev, b = t;
              for (int k = 0; k < 4; k++) { float m = (a + b) * 0.5; vec3 qm = p + r * m; vec4 sm = P * vec4(qm, 1.0); vec2 um = sm.xy / sm.w * 0.5 + 0.5; if (vp(um, texture2D(tD, um).r).z > qm.z) { b = m; uv = um; } else a = m; }
              hit = vec3(uv, t); break;
            }
            prev = t; t += st; st *= SSR_GROW;
          }
          if (hit.z < 0.0) { gl_FragColor = vec4(0.0); return; }
          vec2 e = smoothstep(vec2(0.0), vec2(0.1), hit.xy) * smoothstep(vec2(1.0), vec2(0.88), hit.xy);
          float fr = 0.10 + 0.90 * pow(1.0 - max(dot(-v, N), 0.0), 4.0);
          vec3 col = min(texture2D(tC, hit.xy).rgb, vec3(9.0));
          gl_FragColor = vec4(col * refl * fr * e.x * e.y, 1.0); }`,
      { tC: { value: null }, tD: { value: null }, P: { value: null }, iP: { value: null }, V: { value: null }, time: U.uTime },
      { SSR_STEPS: q.ssr, SSR_GROW: q.ssr > 20 ? '1.17' : '1.32' });
      this.mSBlur = fs(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
        void main(){ vec3 c = vec3(0.0); float w = 0.0;
          for (int i = -4; i <= 4; i++) { float f = float(i); float k = exp(-f * f * 0.12); c += texture2D(t, vUv + vec2(px.x * f * 0.7, px.y * f * 2.1)).rgb * k; w += k; }
          gl_FragColor = vec4(c / w, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    }
    this.mFinal = fs(`varying vec2 vUv; uniform sampler2D tC, tB, tR; uniform float time, speed, glitch, flash, fade, chroma, sat, expo, vig, aspect, useR, bloomK; uniform vec3 tint; uniform vec2 focus;
      float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      vec3 samp(vec2 uv){ vec3 c = texture2D(tC, uv).rgb; if (useR > 0.5) c += texture2D(tR, uv).rgb; return c; }
      vec3 aces(vec3 x){ // pendekatan ACES (Stephen Hill)
        const mat3 A = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
        const mat3 B = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
        x = A * x; x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081); return clamp(B * x, 0.0, 1.0); }
      void main(){
        vec2 uv = vUv;
        if (glitch > 0.001) {
          float ln = floor(uv.y * 34.0); float n = fract(sin(ln * 91.7 + floor(time * 18.0) * 7.3) * 43758.5);
          uv.x += (n - 0.5) * 0.09 * glitch * step(0.72, n); uv.y += sin(time * 60.0) * 0.002 * glitch;
        }
        vec2 d = uv - focus; float r = length(d * vec2(aspect, 1.0));
        float amt = speed * smoothstep(0.16, 0.95, r);
        vec3 c = vec3(0.0); float j = h(gl_FragCoord.xy);
        if (amt > 0.002) {
          for (int i = 0; i < BLUR_N; i++) { float f = (float(i) + j) / float(BLUR_N); c += samp(uv - d * f * amt * 0.16); }
          c /= float(BLUR_N);
        } else c = samp(uv);
        float ca = (chroma + glitch * 1.4 + amt * 0.35) * 0.006;
        if (ca > 0.0004) { c.r = mix(c.r, samp(uv - d * ca * (1.0 + r)).r, 0.85); c.b = mix(c.b, samp(uv + d * ca * (1.0 + r)).b, 0.85); }
        c += texture2D(tB, uv).rgb * bloomK;
        c *= tint * expo; c += flash;
        c *= 1.0 - vig * 0.42 * smoothstep(0.35, 1.25, r);
        c = aces(c * 1.12); c = mix(c, sqrt(c), LIFT);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, sat), 0.0);
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        if (glitch > 0.001) c += (fract(uv.y * 170.0 + time * 9.0) > 0.5 ? 0.05 : -0.02) * glitch;
        c += (j - 0.5) * (0.016 + 0.008 * (1.0 - l));
        gl_FragColor = vec4(c * (1.0 - fade), 1.0); }`,
    {
      tC: { value: null }, tB: { value: null }, tR: { value: null }, time: U.uTime, speed: { value: 0 }, glitch: { value: 0 }, flash: { value: 0 }, fade: { value: 0 }, chroma: { value: 0 },
      sat: { value: 1 }, expo: { value: 1 }, vig: { value: 1 }, aspect: { value: 1 }, useR: { value: 0 }, bloomK: { value: 0.1 }, tint: { value: new THREE.Vector3(1, 1, 1) }, focus: { value: new THREE.Vector2(0.5, 0.45) },
    }, { BLUR_N: q.blur, LIFT: '0.10' });
  }

  rt(w, h, opt = {}) {
    return new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: this.half ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...opt });
  }

  resize(force) {
    const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr) * this.scale;
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
    if (!force && W === this.W && H === this.H) return;
    this.W = W; this.H = H; this.aspect = w / h;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(W, H, false);
    for (const t of this.targets || []) t.dispose();
    this.depthTex?.dispose();
    this.depthTex = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.main = this.rt(W, H, { depthBuffer: true, samples: this.q.msaa, depthTexture: this.depthTex });
    this.mips = [];
    let bw = W >> 1, bh = H >> 1;
    for (let i = 0; i < this.q.bloom && bw > 4 && bh > 4; i++) { this.mips.push([this.rt(bw, bh), this.rt(bw, bh)]); bw >>= 1; bh >>= 1; }
    this.targets = [this.main, ...this.mips.flat()];
    if (this.q.ssr) { this.ssrA = this.rt(W >> 1, H >> 1); this.ssrB = this.rt(W >> 1, H >> 1); this.targets.push(this.ssrA, this.ssrB); }
  }

  pass(m, target) {
    this.tri.material = m;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.fsScene, this.fsCam);
  }

  setupShadow() {
    this.shadowRT?.dispose(); this.shadowRT = null; U.uShadowOn.value = 0; U.uShadowMap.value = null;
    if (!this.q.shadow) return;
    const n = this.q.shadow, d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
    d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.shadowRT = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.shadowCam = new THREE.OrthographicCamera(-46, 46, 46, -46, 1, 260);
    this.shadowCam.layers.set(1);
    this.shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    this.renderer.setRenderTarget(this.shadowRT); this.renderer.clear(true, true, false); this.renderer.setRenderTarget(null); // supaya teksturnya sudah siap walau bayangan dimatikan
    U.uShadowMap.value = d;
  }

  // Bayangan hanya untuk objek di layer 1 (mobil, pohon, tiang), mengikuti titik fokus.
  shadow(scene, focus) {
    if (!this.shadowRT || !this.shadowOn) { U.uShadowOn.value = 0; return; }
    const c = this.shadowCam, s = U.uSunDir.value, k = 92 / this.q.shadow;
    const f = new THREE.Vector3(Math.round(focus.x / k / 8) * k * 8, Math.round(focus.y), Math.round(focus.z / k / 8) * k * 8);
    c.position.copy(f).addScaledVector(s, 130); c.up.set(0, 1, 0); c.lookAt(f); c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    U.uShadowMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const r = this.renderer, bg = scene.background;
    scene.background = null; scene.overrideMaterial = this.shadowMat;
    r.setRenderTarget(this.shadowRT); r.clear(true, true, false); r.render(scene, c);
    scene.overrideMaterial = null; scene.background = bg;
    U.uShadowOn.value = 1;
  }

  render(scene, cam, focus) {
    const r = this.renderer, fx = this.fx;
    r.info.reset();
    if (focus) this.shadow(scene, focus); else U.uShadowOn.value = 0;
    if (Math.abs(cam.aspect - this.aspect) > 1e-4) { cam.aspect = this.aspect; cam.updateProjectionMatrix(); }
    r.setRenderTarget(this.main); r.setClearColor(0x000000, 1); r.clear(true, true, false);
    r.render(scene, cam);
    this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
    const useR = this.q.ssr && (U.uWet.value > 0.02 || this.forceSSR) ? 1 : 0;
    if (useR) {
      const u = this.mSSR.uniforms;
      u.tC.value = this.main.texture; u.tD.value = this.depthTex; u.P.value = cam.projectionMatrix; u.iP.value = cam.projectionMatrixInverse; u.V.value = cam.matrixWorldInverse;
      this.pass(this.mSSR, this.ssrA);
      this.mSBlur.uniforms.t.value = this.ssrA.texture; this.mSBlur.uniforms.px.value.set(1 / this.ssrA.width, 1 / this.ssrA.height);
      this.pass(this.mSBlur, this.ssrB);
    }
    const D = this.mDown.uniforms, Up = this.mUp.uniforms, m = this.mips;
    for (let i = 0; i < m.length; i++) {
      const src = i ? m[i - 1][0] : this.main;
      D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; D.useR.value = i ? 0 : useR; D.tR.value = useR ? this.ssrB.texture : null;
      this.pass(this.mDown, m[i][0]);
    }
    for (let i = m.length - 2; i >= 0; i--) {
      const lo = i === m.length - 2 ? m[i + 1][0] : m[i + 1][1];
      Up.t.value = lo.texture; Up.tB.value = m[i][0].texture; Up.px.value.set(1 / lo.width, 1 / lo.height); Up.k.value = 0.92;
      this.pass(this.mUp, m[i][1]);
    }
    const F = this.mFinal.uniforms;
    F.tC.value = this.main.texture; F.tB.value = m[0][1].texture; F.tR.value = useR ? this.ssrB.texture : null; F.useR.value = useR;
    F.aspect.value = this.aspect; F.bloomK.value = (fx.bloom ?? 1) * 0.34 / Math.sqrt(m.length / 5);
    for (const k of ['speed', 'glitch', 'flash', 'fade', 'chroma', 'sat', 'expo', 'vig']) F[k].value = fx[k];
    F.tint.value.copy(fx.tint); if (fx.focus) F.focus.value.copy(fx.focus);
    this.pass(this.mFinal, null);
  }

  // Menyesuaikan resolusi otomatis supaya frame rate stabil di perangkat apa pun.
  adapt(dtMs) {
    this.ft += (Math.min(dtMs, 50) - this.ft) * 0.05; this.cool -= dtMs; this.naik -= dtMs; if (this.cool > 0 || this.fixed) return;
    if (this.ft > 21 && this.scale > this.q.minScale) { // berat: turunkan resolusi, dan kalau ini akibat coba-coba naik, tunggu lebih lama sebelum mencoba lagi
      if (this.coba) this.jeda = Math.min(120000, this.jeda * 2.5); this.coba = false; this.scale = Math.max(this.q.minScale, this.scale - 0.1); this.cool = 1600; this.naik = this.jeda; this.resize();
    } else if (this.scale < 1 && (this.ft < 15 || (this.ft < 17.8 && this.naik <= 0))) { this.coba = true; this.scale = Math.min(1, this.scale + 0.05); this.cool = 2500; this.naik = this.jeda; this.resize(); } // layar 60 Hz selalu terbaca 16,7 ms, jadi satu-satunya cara tahu sisa tenaga adalah mencoba
  }
  // Setelah memuat, hitungan frame yang tersendat tidak boleh menurunkan resolusi.
  tenang() { this.ft = 16.6; this.cool = 2500; this.naik = 3000; this.jeda = 5000; this.coba = false; }

  // Memotret lingkungan di beberapa titik lintasan untuk pantulan di mobil dan aspal basah.
  probes(scene, points) {
    const r = this.renderer, n = this.q.probe, out = [];
    const far = this.q.far;
    U.uProbeInt.value = 0;
    for (const p of points) {
      const rt = new THREE.WebGLCubeRenderTarget(n, { type: this.half ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      const cam = new THREE.CubeCamera(0.5, far, rt);
      cam.position.set(p.x, p.y + 2.2, p.z);
      cam.updateMatrixWorld();
      r.autoClear = true; cam.update(r, scene); r.autoClear = false;
      out.push(rt);
    }
    U.uProbeInt.value = 1;
    return out;
  }
}
