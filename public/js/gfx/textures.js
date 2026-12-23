// Semua tekstur game dibuat di sini lewat kanvas, tanpa berkas gambar dari luar.
import { THREE } from './common.js';
import { rng, lerp, clamp } from '../../../shared/mathx.js';

const FONTS = ['400 40px "Wet Paint"', '400 40px "Tilt Neon"', '400 40px Monoton', '400 40px Pacifico', '400 40px Bungee', '400 40px Knewave', '400 40px Sedgwick', '700 40px Barlow', 'italic 700 20px Barlow'];
export const loadFonts = () => Promise.all(FONTS.map((f) => document.fonts.load(f).catch(() => 0)));

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function toTex(c, { srgb = true, repeat = false, aniso = 4, mips = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return t;
}

// ---------- derau berulang untuk aspal, tanah, dan genangan ----------
function tileNoise(n, per, seed) {
  const r = rng(seed), g = new Float32Array(per * per).map(() => r()), out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = (x / n) * per, fy = (y / n) * per, xi = fx | 0, yi = fy | 0;
    let u = fx - xi, v = fy - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const x1 = (xi + 1) % per, y1 = (yi + 1) % per;
    out[y * n + x] = lerp(lerp(g[yi * per + xi], g[yi * per + x1], u), lerp(g[y1 * per + xi], g[y1 * per + x1], u), v);
  }
  return out;
}
function tileFbm(n, per, oct, seed) {
  const o = new Float32Array(n * n); let a = 0.5, s = 0;
  for (let i = 0; i < oct; i++) { const t = tileNoise(n, per << i, seed + i * 7); for (let k = 0; k < o.length; k++) o[k] += t[k] * a; s += a; a *= 0.5; }
  for (let k = 0; k < o.length; k++) o[k] /= s;
  return o;
}
let asph;
export function asphaltTex(n = 512, aniso = 8) {
  if (asph) return asph;
  const grit = tileFbm(n, 64, 3, 3), mid = tileFbm(n, 6, 4, 11), pud = tileFbm(n, 4, 4, 29), cr = tileFbm(n, 8, 4, 41);
  const d = new Uint8Array(n * n * 4), nm = new Uint8Array(n * n * 4), h = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const crack = clamp(1 - Math.abs(cr[i] - 0.5) * 34, 0, 1) * (mid[i] > 0.47 ? 1 : 0);
    d[i * 4] = grit[i] * 255; d[i * 4 + 1] = clamp((mid[i] - 0.25) * 2, 0, 1) * 255; d[i * 4 + 2] = crack * 255; d[i * 4 + 3] = clamp((pud[i] - 0.2) * 1.67, 0, 1) * 255;
    h[i] = grit[i] * 0.9 - crack * 0.5 + mid[i] * 0.3;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, a = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)], b = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    nm[i * 4] = clamp(0.5 - a * 1.4, 0, 1) * 255; nm[i * 4 + 1] = clamp(0.5 - b * 1.4, 0, 1) * 255; nm[i * 4 + 2] = 255; nm[i * 4 + 3] = 255;
  }
  const mk = (q) => { const t = new THREE.DataTexture(q, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  return (asph = { map: mk(d), nrm: mk(nm) });
}

// ---------- papan neon ----------
const NEON = ['#ff2e7e', '#19f0d0', '#ffd400', '#ff5a1f', '#39ff6a', '#2fa8ff', '#c46bff', '#ff3b3b', '#fff2d8'];
const SIGNS_H = [
  ['WARKOP', '24 JAM', 'kopi'], ['BAKSO', 'MERCON', 'mangkok'], ['NASGOR', 'GILA', 'api'], ['TAMBAL BAN', 'BUKA 25 JAM', 'ban'], ['RENTAL PS 9', 'main sampai subuh', 'stik'],
  ['PULSA & KUOTA', 'sinyal penuh', 'petir'], ['KNALPOT', 'RACING', 'api'], ['MARTABAK', '2099', 'bintang'], ['ES TEH', 'JUMBO', 'kopi'], ['PECEL LELE', 'CYBER', 'ikan'],
  ['KARAOKE', 'suara fals gratis', 'bintang'], ['BENGKEL', 'GASPOL', 'ban'], ['OPTIK', 'MATA ROBOT', 'mata'], ['JAMU 4.0', 'anti masuk angin', 'daun'], ['MIE AYAM', 'NEON', 'mangkok'],
  ['LAUNDRY', 'KILAT', 'petir'], ['CUCI STEAM', 'mobil & masa lalu', 'tetes'], ['HOTEL', 'BINTANG 0', 'bintang'], ['PASAR MALAM', 'masuk gratis', 'bintang'], ['SATE', 'TURBO', 'api'],
  ['ラーメン', 'RAMEN', 'mangkok'], ['湾岸線', 'WANGAN', 'ban'], ['居酒屋', 'KEDAI', 'kopi'], ['東京', 'TOKYO', 'bintang'],
];
const SIGNS_V = ['HOTEL', 'BAKSO', 'KOPI', 'WARTEG', 'PADANG', 'KARAOKE', 'BENGKEL', 'NASGOR', 'RAMEN', 'カラオケ', '酒場', '麺', 'DISKO', 'JAMU', 'GASPOL', 'TELOLET'];
const LEDS = [['ASPAL LIAR', 'balapan malam ini'], ['GASPOL', 'rem belakangan'], ['PAKAI SABUK', 'keren itu selamat'], ['OM TELOLET OM', '♪ ♫ ♪'], ['NEON COLA', 'rasa listrik'], ['KOPI TUBRUK', 'melek sampai 2100'], ['RAJA ASPAL', 'siapa berani?'], ['KNALPOT BOCOR', 'crew nomor satu']];

function icon(g, k, x, y, s, c) {
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 0.11; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  if (k === 'kopi') { g.rect(-0.5, -0.2, 0.8, 0.7); g.moveTo(0.3, -0.05); g.arc(0.35, 0.12, 0.2, -1.4, 1.4); for (const q of [-0.3, 0, 0.25]) { g.moveTo(q, -0.4); g.quadraticCurveTo(q + 0.15, -0.6, q, -0.8); } }
  else if (k === 'mangkok') { g.arc(0, 0, 0.62, 0.1, Math.PI - 0.1); g.closePath(); g.moveTo(-0.3, -0.05); g.arc(-0.12, -0.12, 0.2, 2.9, 6.3); g.moveTo(0.42, -0.1); g.arc(0.22, -0.12, 0.2, 2.9, 6.3); g.moveTo(0.1, -0.35); g.lineTo(0.65, -0.85); g.moveTo(0.25, -0.3); g.lineTo(0.8, -0.72); }
  else if (k === 'api') { g.moveTo(0, 0.6); g.bezierCurveTo(-0.7, 0.5, -0.5, -0.1, -0.15, -0.3); g.bezierCurveTo(-0.1, -0.5, -0.1, -0.7, 0.05, -0.85); g.bezierCurveTo(0.15, -0.4, 0.6, -0.2, 0.45, 0.2); g.bezierCurveTo(0.4, 0.45, 0.2, 0.6, 0, 0.6); }
  else if (k === 'ban') { g.arc(0, 0, 0.62, 0, 7); g.moveTo(0.3, 0); g.arc(0, 0, 0.3, 0, 7); for (let i = 0; i < 5; i++) { const a = i * 1.257; g.moveTo(Math.cos(a) * 0.3, Math.sin(a) * 0.3); g.lineTo(Math.cos(a) * 0.6, Math.sin(a) * 0.6); } }
  else if (k === 'stik') { g.roundRect(-0.7, -0.3, 1.4, 0.65, 0.3); g.moveTo(-0.4, -0.1); g.lineTo(-0.4, 0.2); g.moveTo(-0.55, 0.05); g.lineTo(-0.25, 0.05); g.moveTo(0.42, 0.05); g.arc(0.35, 0.05, 0.07, 0, 7); }
  else if (k === 'petir') { g.moveTo(0.15, -0.8); g.lineTo(-0.35, 0.1); g.lineTo(0, 0.1); g.lineTo(-0.15, 0.75); g.lineTo(0.4, -0.15); g.lineTo(0.05, -0.15); g.closePath(); }
  else if (k === 'bintang') { for (let i = 0; i < 11; i++) { const a = -1.571 + (i * Math.PI) / 5, r = i % 2 ? 0.28 : 0.68; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } }
  else if (k === 'ikan') { g.moveTo(-0.7, 0); g.quadraticCurveTo(-0.1, -0.55, 0.4, 0); g.quadraticCurveTo(-0.1, 0.55, -0.7, 0); g.moveTo(0.4, 0); g.lineTo(0.75, -0.35); g.lineTo(0.75, 0.35); g.closePath(); g.moveTo(-0.4, -0.05); g.arc(-0.45, -0.05, 0.04, 0, 7); }
  else if (k === 'mata') { g.moveTo(-0.75, 0); g.quadraticCurveTo(0, -0.75, 0.75, 0); g.quadraticCurveTo(0, 0.75, -0.75, 0); g.moveTo(0.24, 0); g.arc(0, 0, 0.24, 0, 7); }
  else if (k === 'daun') { g.moveTo(-0.5, 0.55); g.quadraticCurveTo(-0.6, -0.5, 0.6, -0.65); g.quadraticCurveTo(0.6, 0.45, -0.5, 0.55); g.moveTo(-0.5, 0.55); g.lineTo(0.25, -0.3); }
  else { g.moveTo(0, -0.75); g.bezierCurveTo(0.8, 0.2, 0.4, 0.65, 0, 0.65); g.bezierCurveTo(-0.4, 0.65, -0.8, 0.2, 0, -0.75); }
  g.stroke(); g.restore();
}
// Tabung neon: pendaran lebar, warna inti, lalu garis hampir putih di tengah.
function glow(g, c, fn, w = 5) {
  g.save(); g.lineJoin = g.lineCap = 'round';
  g.shadowColor = c; g.shadowBlur = 26; g.strokeStyle = c; g.fillStyle = c; g.lineWidth = w; fn(1); g.shadowBlur = 10; fn(1);
  g.shadowBlur = 0; g.globalAlpha = 0.75; g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = w * 0.36; fn(2); g.restore();
}
function fit(g, txt, font, size, maxW) { g.font = font.replace('$', size); const w = g.measureText(txt).width; if (w > maxW) { size *= maxW / w; g.font = font.replace('$', size); } return size; }
const JP = ', "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic", "MS Gothic", sans-serif';

let signs;
export function signAtlas(hi = true) {
  if (signs) return signs;
  const S = 2048, [c, g] = canvas(S, S), r = rng(77), H = [], V = [], L = [];
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle';
  const uv = (x, y, w, h) => [x / S, 1 - (y + h) / S, w / S, h / S];
  const CW = 512, CH = 192;
  SIGNS_H.forEach(([a, b, ic], i) => {
    const x = (i % 4) * CW, y = ((i / 4) | 0) * CH, c1 = NEON[(i * 5 + 1) % NEON.length], c2 = NEON[(i * 3 + 4) % NEON.length], st = i % 5;
    g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip(); g.translate(x, y);
    const bg = g.createLinearGradient(0, 0, 0, CH);
    if (st === 1) { bg.addColorStop(0, c1); bg.addColorStop(1, c2); g.fillStyle = bg; g.globalAlpha = 0.55; g.fillRect(0, 0, CW, CH); g.globalAlpha = 1; } // kotak lampu
    else { bg.addColorStop(0, '#0d0d15'); bg.addColorStop(1, '#05050a'); g.fillStyle = bg; g.fillRect(0, 0, CW, CH); g.fillStyle = 'rgba(255,255,255,.03)'; for (let k = 0; k < CW; k += 16) g.fillRect(k, 0, 2, CH); }
    const jp = /[^\x00-\xff]/.test(a), f = (jp ? '700 $px "Bungee"' : ['400 $px "Tilt Neon"', '400 $px "Bungee"', '400 $px "Pacifico"', '400 $px "Bungee"', '400 $px "Monoton"'][st]) + JP;
    const tx = 312, wid = 350;
    if (st === 1) {
      fit(g, a, f, 78, wid); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 14; g.fillText(a, tx, 78);
      g.shadowBlur = 0; g.fillStyle = '#0b0b12'; fit(g, b, '700 $px Barlow' + JP, 40, wid); g.fillText(b.toUpperCase(), tx, 140);
      g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeRect(8, 8, CW - 16, CH - 16); icon(g, ic, 80, 98, 66, '#ffffff');
    } else {
      fit(g, a, f, st === 4 ? 84 : 80, wid);
      const solid = st === 3 || jp;
      glow(g, c1, (k) => (solid && k === 1 ? g.fillText(a, tx, 74) : k === 2 && !solid ? g.fillText(a, tx, 74) : solid ? g.strokeText(a, tx, 74) : g.strokeText(a, tx, 74)), solid ? 2.5 : 4);
      fit(g, b, (b === b.toUpperCase() ? '400 $px "Tilt Neon"' : '400 $px "Pacifico"') + JP, 42, wid);
      glow(g, c2, (k) => (k === 1 ? g.strokeText(b, tx, 142) : g.fillText(b, tx, 142)), 2.4);
      glow(g, c2, () => { g.beginPath(); if (st === 0) g.roundRect(14, 14, CW - 28, CH - 28, 24); else if (st === 2) { g.moveTo(136, 172); g.quadraticCurveTo(300, 186, 490, 168); } else if (st === 3) { g.rect(14, 14, CW - 28, CH - 28); g.rect(24, 24, CW - 48, CH - 48); } else { g.moveTo(130, 20); g.lineTo(130, 172); } g.stroke(); }, st === 3 ? 3 : 5);
      glow(g, c1, () => icon(g, ic, 76, 98, 60, g.strokeStyle), 4);
    }
    g.restore();
    H.push(uv(x + 2, y + 2, CW - 4, CH - 4));
  });
  const vy = CH * 6, VW = 128, VH = 480;
  SIGNS_V.forEach((t, i) => {
    const x = i * VW, c1 = NEON[(i * 4 + 2) % NEON.length], c2 = NEON[(i * 7 + 5) % NEON.length], L2 = [...t];
    g.save(); g.beginPath(); g.rect(x, vy, VW, VH); g.clip(); g.translate(x, vy);
    if (i % 3 === 0) { g.fillStyle = c1; g.globalAlpha = 0.5; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; } else { g.fillStyle = '#07070d'; g.fillRect(0, 0, VW, VH); }
    const st = Math.min(104, (VH - 40) / L2.length); g.font = `400 ${st * 0.82}px Bungee${JP}`;
    L2.forEach((ch, k) => { const y = VH / 2 + (k - (L2.length - 1) / 2) * st; if (i % 3 === 0) { g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 12; g.fillText(ch, VW / 2, y); g.shadowBlur = 0; } else glow(g, c1, (q) => (q === 1 ? g.fillText(ch, VW / 2, y) : g.strokeText(ch, VW / 2, y)), 2); });
    glow(g, c2, () => { g.beginPath(); g.roundRect(9, 9, VW - 18, VH - 18, 12); g.stroke(); }, 4);
    g.restore(); V.push(uv(x + 1, vy + 1, VW - 2, VH - 2));
  });
  const ly = vy + VH, LW = 512, LH = 192;
  LEDS.forEach(([a, b], i) => {
    const x = (i % 4) * LW, y = ly + ((i / 4) | 0) * LH, c1 = NEON[(i * 2) % NEON.length], c2 = NEON[(i * 5 + 3) % NEON.length];
    g.save(); g.beginPath(); g.rect(x, y, LW, LH); g.clip(); g.translate(x, y);
    const bg = g.createLinearGradient(0, 0, LW, LH); bg.addColorStop(0, c1); bg.addColorStop(0.5, '#12061f'); bg.addColorStop(1, c2); g.fillStyle = bg; g.fillRect(0, 0, LW, LH);
    g.globalAlpha = 0.35; for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? c1 : c2; g.beginPath(); g.moveTo(r() * LW, 0); g.lineTo(r() * LW, LH); g.lineTo(r() * LW, LH); g.closePath(); g.fill(); } g.globalAlpha = 1;
    fit(g, a, '400 $px Knewave', 92, LW - 50); g.fillStyle = '#05050a'; g.fillText(a, LW / 2 + 5, 83); g.fillStyle = '#fff'; g.fillText(a, LW / 2, 78);
    fit(g, b, '700 $px Barlow', 34, LW - 60); g.fillStyle = '#fff'; g.fillText(b, LW / 2, 150);
    g.restore(); L.push(uv(x + 2, y + 2, LW - 4, LH - 4));
  });
  let src = c;
  if (!hi) { const [c2, g2] = canvas(1024, 1024); g2.drawImage(c, 0, 0, 1024, 1024); src = c2; }
  return (signs = { tex: toTex(src, { aniso: 8 }), H, V, L, jpStart: 20, canvas: c });
}

// ---------- grafiti untuk tembok & pembatas ----------
const TAGS = ['ASPAL LIAR', 'KNALPOT BOCOR', 'NYAI NEON', 'GASPOL!', 'KABEL RUWET', 'OM TELOLET', 'JAKA OLI', 'RAJA JALANAN', 'ANTI REM', 'BENGKEL 24', 'KABUT PAGI', 'MBAH WAS HERE'];
let graf;
export function graffitiTex(hi = true) {
  if (graf) return graf;
  const W = 2048, H = 768, [c, g] = canvas(W, H), r = rng(5), CW = 512, CH = 256;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  TAGS.forEach((t, i) => {
    const x = (i % 4) * CW, y = ((i / 4) | 0) * CH, c1 = NEON[i % 8], c2 = NEON[(i * 3 + 3) % 8], c3 = NEON[(i * 5 + 1) % 9];
    g.save(); g.beginPath(); g.rect(x + 2, y + 2, CW - 4, CH - 4); g.clip(); g.translate(x + CW / 2, y + CH / 2);
    // semburan latar
    for (let k = 0; k < 26; k++) { const a = r() * 6.28, d = r() * 1; const R = 14 + r() * 50, px = Math.cos(a) * d * 190, py = Math.sin(a) * d * 70; const q = g.createRadialGradient(px, py, 0, px, py, R); q.addColorStop(0, k % 2 ? c2 : c3); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.34; g.fillStyle = q; g.fillRect(px - R, py - R, R * 2, R * 2); }
    g.globalAlpha = 1; g.rotate(-0.06 + r() * 0.08);
    const f = ['400 $px "Wet Paint"', '400 $px Knewave', '400 $px Sedgwick'][i % 3], sz = fit(g, t, f, i % 3 === 2 ? 130 : 104, 440);
    g.lineWidth = sz * 0.3; g.strokeStyle = '#0a0a0c'; g.strokeText(t, 7, 9); g.strokeStyle = '#fff'; g.lineWidth = sz * 0.2; g.strokeText(t, 0, 0); g.strokeStyle = '#0a0a0c'; g.lineWidth = sz * 0.1; g.strokeText(t, 0, 0);
    const lg = g.createLinearGradient(0, -sz * 0.5, 0, sz * 0.5); lg.addColorStop(0, c1); lg.addColorStop(0.55, c1); lg.addColorStop(1, c2); g.fillStyle = lg; g.fillText(t, 0, 0);
    g.globalAlpha = 0.85; g.fillStyle = '#fff'; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc((r() - 0.5) * 380, -sz * 0.24 + r() * 8, 2 + r() * 4, 0, 7); g.fill(); }
    // tetesan & cipratan
    g.fillStyle = c1; for (let k = 0; k < 7; k++) { const px = (r() - 0.5) * 380, l = 20 + r() * 50; g.globalAlpha = 0.9; g.fillRect(px, sz * 0.28, 3.5, l); g.beginPath(); g.arc(px + 1.7, sz * 0.28 + l, 3.4, 0, 7); g.fill(); }
    for (let k = 0; k < 40; k++) { g.globalAlpha = 0.7; g.fillStyle = [c1, c2, c3][k % 3]; g.beginPath(); g.arc((r() - 0.5) * 470, (r() - 0.5) * 220, r() * 3.4, 0, 7); g.fill(); }
    if (i % 4 === 0) { g.globalAlpha = 1; g.strokeStyle = '#ffd400'; g.lineWidth = 7; g.beginPath(); const cy = -sz * 0.62; g.moveTo(-190, cy); g.lineTo(-198, cy - 42); g.lineTo(-172, cy - 20); g.lineTo(-156, cy - 50); g.lineTo(-140, cy - 20); g.lineTo(-114, cy - 42); g.lineTo(-122, cy); g.closePath(); g.stroke(); }
    g.restore();
  });
  let src = c;
  if (!hi) { const [c2, g2] = canvas(1024, 384); g2.drawImage(c, 0, 0, 1024, 384); src = c2; }
  const tex = toTex(src, { aniso: 4 }); tex.premultiplyAlpha = false;
  return (graf = { tex, cols: 4, rows: 3, n: 12, canvas: c });
}

// ---------- sprite efek: 4x4 sel ----------
export const SPR = { asap: 0, asap2: 1, asap3: 2, halus: 3, glow: 4, flare: 5, percik: 6, cincin: 7, mahkota: 8, sayap: 9, kilat: 10, garis: 11, api: 12, bintang: 13, hex: 14, cat: 15 };
let sprites;
export function spriteTex() {
  if (sprites) return sprites;
  const n = 256, [c, g] = canvas(n * 4, n * 4), r = rng(9);
  const cell = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 4) * n + 1, ((i / 4) | 0) * n + 1, n - 2, n - 2); g.clip(); g.translate((i % 4) * n + n / 2, ((i / 4) | 0) * n + n / 2); g.lineCap = g.lineJoin = 'round'; fn(); g.restore(); };
  const rad = (R, st) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, R); st.forEach(([p, s]) => q.addColorStop(p, s)); g.fillStyle = q; g.fillRect(-n / 2, -n / 2, n, n); };
  // asap kartun: gumpalan bergaris tepi seperti coretan grafiti
  for (let k = 0; k < 3; k++) cell(k, () => {
    const b = []; const m = 6 + k; for (let i = 0; i < m; i++) { const a = (i / m) * 6.28 + r() * 0.4; b.push([Math.cos(a) * 44, Math.sin(a) * 38, 32 + r() * 16]); } b.push([0, 0, 52]);
    g.fillStyle = 'rgba(20,20,26,.95)'; for (const [x, y, q] of b) { g.beginPath(); g.arc(x, y, q + 7, 0, 7); g.fill(); }
    g.fillStyle = '#c9ccd6'; for (const [x, y, q] of b) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }
    g.fillStyle = '#ffffff'; for (const [x, y, q] of b) { g.beginPath(); g.arc(x - 7, y - 8, q * 0.78, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(20,20,26,.8)'; g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-20 + i * 24, 6 + (i % 2) * 14, 13 + r() * 8, 0.4, 2.6 + r()); g.stroke(); }
  });
  cell(3, () => { for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = r() * 52, R = 34 + r() * 34, x = Math.cos(a) * d, y = Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-n / 2, -n / 2, n, n); } });
  cell(4, () => rad(n / 2, [[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,255,255,.7)'], [0.35, 'rgba(255,255,255,.2)'], [0.7, 'rgba(255,255,255,.04)'], [1, 'rgba(255,255,255,0)']]));
  cell(5, () => { rad(n / 2, [[0, 'rgba(255,255,255,1)'], [0.08, 'rgba(255,255,255,.55)'], [0.3, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,0)']]); g.globalCompositeOperation = 'lighter'; for (const [w, h, a] of [[124, 2.2, 0.9], [96, 5, 0.3], [2, 60, 0.4]]) { g.save(); g.scale(w, h); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); } });
  cell(6, () => { g.scale(1, 0.09); rad(n / 2, [[0, '#fff'], [0.5, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]); });
  cell(7, () => { rad(n / 2, [[0, 'rgba(255,255,255,0)'], [0.72, 'rgba(255,255,255,0)'], [0.88, 'rgba(255,255,255,1)'], [0.94, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]); });
  const doodle = (fn, w = 11) => { for (const [cl, lw] of [['rgba(12,12,16,.95)', w * 2.1], ['#fff', w]]) { g.strokeStyle = cl; g.lineWidth = lw; g.beginPath(); fn(); g.stroke(); } };
  cell(8, () => doodle(() => { g.moveTo(-74, 52); g.lineTo(-92, -40); g.lineTo(-42, 2); g.lineTo(-4, -72); g.lineTo(36, 0); g.lineTo(92, -46); g.lineTo(76, 50); g.closePath(); g.moveTo(-68, 74); g.lineTo(72, 72); }));
  cell(9, () => doodle(() => { g.moveTo(-108, 60); g.quadraticCurveTo(-70, -70, 100, -92); g.quadraticCurveTo(70, -54, 34, -44); g.moveTo(72, -58); g.quadraticCurveTo(44, -16, 2, -10); g.moveTo(44, -22); g.quadraticCurveTo(10, 22, -34, 22); g.moveTo(6, 14); g.quadraticCurveTo(-40, 60, -108, 60); }));
  cell(10, () => doodle(() => { g.moveTo(30, -104); g.lineTo(-46, 12); g.lineTo(6, 8); g.lineTo(-30, 104); g.lineTo(56, -22); g.lineTo(4, -16); g.closePath(); }));
  cell(11, () => { for (let k = 0; k < 7; k++) { const y = -90 + k * 30 + r() * 10; g.strokeStyle = '#fff'; g.lineWidth = 3 + r() * 6; g.globalAlpha = 0.5 + r() * 0.5; g.beginPath(); g.moveTo(-110 + r() * 60, y); g.lineTo(40 + r() * 70, y + r() * 6 - 3); g.stroke(); } });
  cell(12, () => { g.save(); g.scale(1, 0.5); rad(n / 2, [[0, '#fff'], [0.25, 'rgba(255,255,255,.9)'], [0.6, 'rgba(255,255,255,.3)'], [1, 'rgba(255,255,255,0)']]); g.restore(); });
  cell(13, () => doodle(() => { for (let i = 0; i < 11; i++) { const a = -1.571 + (i * Math.PI) / 5, R = i % 2 ? 40 : 100; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); } }, 9));
  cell(14, () => { g.strokeStyle = '#fff'; g.lineWidth = 6; for (let y = -3; y < 4; y++) for (let x = -3; x < 4; x++) { const X = x * 52 + (y % 2) * 26, Y = y * 45; g.beginPath(); for (let i = 0; i < 7; i++) g[i ? 'lineTo' : 'moveTo'](X + Math.sin(i * 1.047) * 28, Y + Math.cos(i * 1.047) * 28); g.stroke(); } });
  cell(15, () => { g.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc((r() - 0.5) * 90, (r() - 0.5) * 90, 24 + r() * 22, 0, 7); g.fill(); } for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = 70 + r() * 45; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 2 + r() * 8, 0, 7); g.fill(); } for (let i = 0; i < 6; i++) g.fillRect((r() - 0.5) * 120, 20, 5 + r() * 5, 40 + r() * 50); });
  sprites = toTex(c, { srgb: false, aniso: 2 }); sprites.userData = { canvas: c };
  return sprites;
}

// ---------- corak mobil: kanal R = warna kedua, G = warna ketiga (hitam/putih), alpha = tutup ----------
export const LIV = { polos: 0, strip: 1, pilox: 2, macan: 3, api: 4, sirkuit: 5, batik: 6 };
let liv;
export function liveryTex() {
  if (liv) return liv;
  // 4x2 sel, tiap sel 512x256 = tampak samping mobil (depan di kanan). Baris bawah dipakai juga untuk tampak atas.
  const W = 512, H = 256, [c, g] = canvas(W * 4, H * 2), r = rng(21);
  g.fillStyle = '#000'; g.fillRect(0, 0, W * 4, H * 2);
  const cell = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 4) * W, ((i / 4) | 0) * H, W, H); g.clip(); g.translate((i % 4) * W, ((i / 4) | 0) * H); g.lineCap = g.lineJoin = 'round'; fn(); g.restore(); };
  const A = '#ff0000', B = '#00ff00';
  cell(1, () => { g.fillStyle = A; g.beginPath(); g.moveTo(0, 150); g.lineTo(W, 96); g.lineTo(W, 128); g.lineTo(0, 200); g.fill(); g.fillStyle = B; g.beginPath(); g.moveTo(0, 210); g.lineTo(W, 136); g.lineTo(W, 144); g.lineTo(0, 226); g.fill(); g.font = '700 italic 92px Barlow'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = B; g.save(); g.translate(250, 128); g.rotate(-0.12); g.fillText('99', 0, 0); g.restore(); });
  cell(2, () => { g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H, R = 20 + r() * 60, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,0,0,.6)'); q.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); } const T = [['LIAR', 130, 150, 120, -0.1], ['GASPOL', 360, 92, 74, 0.05], ['99', 420, 190, 90, -0.1], ['NEON', 250, 210, 60, 0.04], ['ANTI REM', 110, 56, 46, 0.08]]; for (const [t, x, y, s, a] of T) { g.save(); g.translate(x, y); g.rotate(a); g.font = `400 ${s}px "Wet Paint"`; g.strokeStyle = '#000'; g.lineWidth = s * 0.2; g.strokeText(t, 0, 0); g.fillStyle = s > 70 ? A : B; g.fillText(t, 0, 0); g.restore(); } for (let i = 0; i < 90; i++) { g.fillStyle = i % 2 ? A : B; g.beginPath(); g.arc(r() * W, r() * H, r() * 4, 0, 7); g.fill(); } });
  cell(3, () => { g.fillStyle = B; for (let i = 0; i < 20; i++) { const x = i * 28 + r() * 10 - 20; for (const s of [0, 1]) { const y0 = s ? H + 6 : -6, d = s ? -1 : 1, l = 74 + r() * 74; g.beginPath(); g.moveTo(x, y0); g.bezierCurveTo(x + 26, y0 + d * l * 0.4, x - 16, y0 + d * l * 0.7, x + 18 + r() * 16, y0 + d * l); g.bezierCurveTo(x + 14, y0 + d * l * 0.6, x + 44, y0 + d * l * 0.4, x + 17, y0); g.fill(); } } });
  cell(4, () => { for (const [cl, off, k] of [[A, 0, 1], [B, 22, 0.74]]) { g.fillStyle = cl; g.beginPath(); g.moveTo(W, 40 + off); for (let i = 0; i < 8; i++) { const x = W - 40 - i * 56 * k, y = 60 + off + i * 13; g.bezierCurveTo(x + 40, y - 14, x + 8, y - 22, x - 46 * k, y - 30 + (i % 2) * 20); g.bezierCurveTo(x - 6, y + 2, x - 4, y + 16, x + 10, y + 20); } g.lineTo(W - 440 * k, 206); g.bezierCurveTo(W - 200, 190, W - 90, 232, W, 218 - off); g.closePath(); g.fill(); } });
  cell(5, () => { g.strokeStyle = A; g.lineWidth = 4; for (let i = 0; i < 46; i++) { let x = Math.floor(r() * 32) * 16, y = Math.floor(r() * 16) * 16; g.strokeStyle = i % 4 ? A : B; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { const d = 16 * (1 + Math.floor(r() * 4)); if (k % 2) y += r() < 0.5 ? d : -d; else x += d; g.lineTo(x, y); } g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } });
  cell(6, () => { const s = 64; g.lineWidth = 3; for (let y = 0; y <= 4; y++) for (let x = 0; x <= 8; x++) { for (let k = 0; k < 4; k++) { g.save(); g.translate(x * s, y * s); g.rotate(k * 1.571 + 0.785); g.fillStyle = A; g.beginPath(); g.ellipse(22, 0, 20, 10, 0, 0, 7); g.fill(); g.strokeStyle = B; g.beginPath(); g.moveTo(8, 0); g.lineTo(34, 0); g.stroke(); g.restore(); } g.fillStyle = B; g.beginPath(); g.arc(x * s, y * s, 4, 0, 7); g.fill(); } });
  liv = toTex(c, { srgb: false, aniso: 4 }); liv.userData = { canvas: c };
  return liv;
}

// ---------- etalase toko: 4x2 petak; alfa = seberapa terang petak itu menyala ----------
let shop;
export function shopTex() {
  if (shop) return shop;
  const W = 256, H = 192, [c, g] = canvas(W * 4, H * 2), r = rng(77);
  const cell = (k, bg, fn) => { g.save(); g.translate((k % 4) * W, (k >> 2) * H); g.beginPath(); g.rect(0, 0, W, H); g.clip(); const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, bg[0]); q.addColorStop(1, bg[1]); g.fillStyle = q; g.fillRect(0, 0, W, H); fn(); g.restore(); };
  const P = ['#e8413c', '#f4b41a', '#2f9e5a', '#2b6cc4', '#f2ede0', '#d94f9a', '#f07a28', '#6a3fb0'], pick = () => P[(r() * P.length) | 0];
  const person = (x, y, s, col = '#120d14') => { g.fillStyle = col; g.beginPath(); g.arc(x, y - 58 * s, 10 * s, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - 16 * s, y - 46 * s, 32 * s, 60 * s, 10 * s); g.fill(); };
  cell(0, ['#ffe2a6', '#c98a45'], () => { // warung: renceng sachet, toples, meja
    for (let i = 0; i < 15; i++) { const x = 8 + i * 17, l = 5 + ((r() * 4) | 0), k = pick(); for (let j = 0; j < l; j++) { g.fillStyle = k; g.fillRect(x, 4 + j * 12, 13, 11); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 3, 7 + j * 12, 7, 3); } }
    person(62, 142, 1.15); person(190, 146, 1.0, '#1a1020'); g.fillStyle = '#5a3218'; g.fillRect(0, 128, W, 64); g.fillStyle = '#7a4a26'; g.fillRect(0, 124, W, 7);
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(12 + i * 27, 98, 19, 26); g.fillStyle = pick(); g.fillRect(14 + i * 27, 106, 15, 17); g.fillStyle = '#d33'; g.fillRect(12 + i * 27, 95, 19, 5); }
    g.fillStyle = '#ffd400'; g.fillRect(20, 142, 92, 34); g.fillStyle = '#c21'; g.font = '700 20px Barlow'; g.fillText('KOPI 5K', 30, 166); });
  cell(1, ['#f6fbff', '#cfe0ea'], () => { // minimarket
    for (let y = 0; y < 4; y++) { g.fillStyle = '#9fb3bf'; g.fillRect(0, 42 + y * 36, W, 5); for (let x = 0; x < 24; x++) { g.fillStyle = pick(); const h = 14 + r() * 14; g.fillRect(x * 11 + 1, 42 + y * 36 - h, 9, h); } }
    g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) g.fillRect(14 + i * 62, 4, 44, 5); g.fillStyle = 'rgba(210,230,245,.35)'; g.fillRect(100, 0, 56, H); g.strokeStyle = '#8aa'; g.lineWidth = 3; g.strokeRect(100, 8, 28, H); g.strokeRect(128, 8, 28, H); person(196, 178, 1.3, '#18202c'); });
  cell(2, ['#ffcf9a', '#8a4a2a'], () => { // bengkel
    g.fillStyle = '#5c2f1c'; g.fillRect(0, 150, W, 42); for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) { g.fillStyle = '#17171a'; g.beginPath(); g.ellipse(30 + k * 26, 172 - j * 15, 15, 9, 0, 0, 7); g.fill(); g.strokeStyle = '#444'; g.lineWidth = 2; g.stroke(); }
    g.fillStyle = '#c22'; g.fillRect(150, 92, 74, 84); g.fillStyle = '#eee'; for (let j = 0; j < 5; j++) g.fillRect(158, 100 + j * 15, 58, 3); g.strokeStyle = '#333'; g.lineWidth = 4; for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(16 + i * 24, 26); g.lineTo(16 + i * 24, 48 + r() * 24); g.stroke(); } g.strokeStyle = '#222'; g.lineWidth = 6; g.beginPath(); g.arc(120, 74, 20, 0, 7); g.stroke(); person(132, 182, 1.2, '#1a1f3a'); });
  cell(3, ['#1a1440', '#0c0a22'], () => { // rental PS
    for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) { const X = 12 + x * 61, Y = 22 + y * 62; g.fillStyle = ['#2fa8ff', '#ff2e7e', '#39ff6a', '#ffd400', '#c46bff'][(r() * 5) | 0]; g.fillRect(X, Y, 50, 32); g.fillStyle = 'rgba(0,0,0,.5)'; for (let i = 0; i < 5; i++) g.fillRect(X + r() * 40, Y + r() * 24, 10, 6); }
    for (let x = 0; x < 4; x++) person(38 + x * 61, 182, 1.05, '#05040c'); });
  cell(4, ['#fff0d2', '#d8a26a'], () => { // gerai bakso & mie
    g.fillStyle = '#c22'; g.fillRect(0, 0, W, 26); g.fillStyle = '#fff'; g.font = '24px Knewave'; g.fillText('BAKSO  MIE AYAM', 18, 21); person(66, 150, 1.2); person(150, 152, 1.1, '#26140f'); g.fillStyle = '#dfe6ea'; g.fillRect(18, 104, 220, 56); g.fillStyle = '#9ab'; g.fillRect(18, 104, 220, 4); for (let i = 0; i < 7; i++) { g.fillStyle = ['#8a5a3a', '#e8d9a8', '#7a3b22'][i % 3]; g.beginPath(); g.arc(40 + i * 30, 132, 11, 0, 7); g.fill(); } g.fillStyle = '#8a1f1a'; g.fillRect(0, 160, W, 32); g.fillStyle = 'rgba(255,255,255,.6)'; for (const x of [196, 214, 206]) { g.beginPath(); g.arc(x, 84 - r() * 34, 13, 0, 7); g.fill(); } });
  cell(5, ['#ffd9ee', '#a34f86'], () => { // pangkas rambut
    for (let i = 0; i < 3; i++) { g.fillStyle = '#e9f6ff'; g.fillRect(20 + i * 78, 34, 58, 66); g.strokeStyle = '#ffd400'; g.lineWidth = 4; g.strokeRect(20 + i * 78, 34, 58, 66); person(48 + i * 78, 172, 1.05, '#2a1024'); } g.fillStyle = '#fff'; g.fillRect(236, 20, 14, 110); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#e33' : '#24c'; g.fillRect(236, 24 + i * 18, 14, 9); } });
  g.globalAlpha = 1;
  const door = (k, col, txt, tc) => cell(k, col, () => { for (let y = 0; y < H; y += 8) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, W, 2); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(0, y + 3, W, 2); } g.save(); g.translate(128, 112); g.rotate(-0.06); g.font = '84px "Wet Paint"'; g.textAlign = 'center'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#0b0b0f'; g.strokeText(txt, 0, 24); g.fillStyle = tc; g.fillText(txt, 0, 24); g.restore(); });
  door(6, ['#8b8f98', '#5a5d66'], 'LIAR', '#ff2e7e'); door(7, ['#3f7a86', '#28505a'], 'GASS', '#ffd400');
  // alfa: pintu tertutup tidak menyala
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const k = (x / W | 0) + (y / H | 0) * 4, i = (y * c.width + x) * 4; a[i + 3] = k > 5 ? 26 : 235; }
  const t = new THREE.DataTexture(new Uint8Array(a.buffer), c.width, c.height, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return (shop = t);
}
