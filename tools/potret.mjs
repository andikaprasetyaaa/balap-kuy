// Memotret karakter 3D (mesin gim sungguhan) menjadi gambar menu: node tools/potret.mjs [id ...] -> public/img/kru-<id>.webp
// Hanya untuk pengembang: perlu Google Chrome dan `npm install` di tools/karakter. Gimnya sendiri tidak memerlukan ini.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { start, stop } from '../server.js';
import { CREW } from '../shared/crew.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(DIR, '..', 'public', 'img');
const { chromium } = createRequire(process.env.PLAYWRIGHT_DARI || path.join(DIR, 'karakter', 'package.json'))('playwright-core');
// Pusat bingkai (y), setengah tinggi bingkai, putaran badan, geser x.
const BINGKAI = { raka: [1.60, 0.27, 0.30], volt: [1.555, 0.265, 0.34], beton: [1.76, 0.37, 0.28], bayu: [1.70, 0.36, 0.2], oli: [1.535, 0.265, 0.34], nyai: [1.69, 0.305, 0.30], telolet: [1.94, 0.45, 0.24], dewi: [1.535, 0.245, 0.30], kaleng: [1.63, 0.36, 0.22], mbah: [1.455, 0.255, 0.16] };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : CREW.map((c) => c.id), SZ = +(process.env.UKURAN || 384);
const port = await start(0), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 640 } }); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`http://localhost:${port}/manifest.webmanifest`);
const out = await p.evaluate(async ([ids, B, SZ]) => {
  document.body.innerHTML = '<canvas id=c></canvas>'; const { Pipeline } = await import('/js/gfx/pipeline.js'), T = await import('/js/gfx/textures.js'); await T.loadFonts(); const { THREE, U, mat } = await import('/js/gfx/common.js'), { Garage } = await import('/js/ui/garage.js'), { Char } = await import('/js/char/crew3d.js'), { CREWMATE } = await import('/shared/crew.js'); const pipe = new Pipeline(document.getElementById('c'), 'ultra'), G = new Garage(pipe); G.build(); G.enter();
  const r = pipe.renderer, N = SZ * 2, rt = new THREE.WebGLRenderTarget(N, N, { samples: 4, type: THREE.HalfFloatType }), S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(17, 1, 0.1, 20), hasil = {};
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), mat({ depthWrite: false, uniforms: { c: { value: new THREE.Color() } }, vs: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy / 1.5, 0.999, 1.0); }', fs: 'varying vec2 v; uniform vec3 c; void main(){ vec2 q = v * 24.0; float d = length(fract(vec2(q.x - q.y, q.x + q.y) * 0.5) - 0.5); float dots = smoothstep(0.02, -0.02, d - mix(0.05, 0.46, clamp(1.15 - v.y * 1.25, 0.0, 1.0))); gl_FragColor = vec4(mix(c * 0.72, c * 0.14, dots), 1.0); }' })); bg.frustumCulled = false; bg.renderOrder = -1; S.add(bg);
  // cahaya berpendar: sari bagian terang ke gambar kecil, haluskan, lalu tambahkan; terakhir nada warna ACES dan perkecil 2x supaya tepinya halus
  const V = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', K = N / 8, kecil = new THREE.WebGLRenderTarget(K, K, { type: THREE.HalfFloatType }), rt2 = new THREE.WebGLRenderTarget(N, N, { type: THREE.UnsignedByteType }), buf = new Uint8Array(N * N * 4), layar = (fs, u) => { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: u, vertexShader: V, fragmentShader: fs })); m.frustumCulled = false; s.add(m); return s; };
  const sari = layar(`varying vec2 v; uniform sampler2D t; void main(){ vec3 b = vec3(0.0); for (int i = 0; i < 4; i++) for (int k = 0; k < 4; k++) { vec3 c = texture2D(t, v + (vec2(float(i), float(k)) - 1.5) * ${(2 / N).toFixed(8)}).rgb; b += min(max(c - 1.05, 0.0), 6.0); } gl_FragColor = vec4(b / 16.0, 1.0); }`, { t: { value: rt.texture } });
  const akhir = layar(`varying vec2 v; uniform sampler2D t, k; vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); } void main(){ vec3 b = vec3(0.0); float w = 0.0; for (int i = -6; i <= 6; i++) for (int j = -6; j <= 6; j++) { vec2 o = vec2(float(i), float(j)); float g = exp(-dot(o, o) * 0.075); b += texture2D(k, v + o * ${(1 / K).toFixed(8)}).rgb * g; w += g; } vec3 c = texture2D(t, v).rgb + b / w * 0.9; gl_FragColor = vec4(pow(aces(c * 1.12), vec3(1.0 / 2.2)), 1.0); }`, { t: { value: rt.texture }, k: { value: kecil.texture } });
  for (const id of ids) {
    const ch = new Char(id); await ch.ready; ch.t = 3.3; ch.lk = 0; ch.look = 0; ch.nl = 99; ch.snap = true; ch.update(0); const [y, h, ry, dx = 0] = B[id], d = h / Math.tan(cam.fov * Math.PI / 360); ch.root.rotation.y = ry; S.add(ch.root); bg.material.uniforms.c.value.set(CREWMATE[id].color); cam.position.set(dx, y + 0.03, d); cam.lookAt(dx, y, 0); cam.updateMatrixWorld(); ch.shade(r); r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(); r.render(S, cam); r.setRenderTarget(kecil); r.render(sari, cam); r.setRenderTarget(rt2); r.render(akhir, cam); r.readRenderTargetPixels(rt2, 0, 0, N, N, buf);
    const a = document.createElement('canvas'); a.width = a.height = N; const im = new ImageData(N, N); for (let k = 0; k < N; k++) im.data.set(buf.subarray((N - 1 - k) * N * 4, (N - k) * N * 4), k * N * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; a.getContext('2d').putImageData(im, 0, 0); const c = document.createElement('canvas'); c.width = c.height = SZ; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, SZ, SZ); hasil[id] = c.toDataURL('image/webp', 0.88).split(',')[1]; ch.dispose();
  }
  return hasil;
}, [ids, BINGKAI, SZ]);
for (const id in out) { const f = path.join(OUT, `kru-${id}.webp`), d = Buffer.from(out[id], 'base64'); fs.writeFileSync(f, d); console.log(path.relative(process.cwd(), f), (d.length / 1024).toFixed(1) + ' KB'); }
await b.close(); stop(); process.exit(0);
