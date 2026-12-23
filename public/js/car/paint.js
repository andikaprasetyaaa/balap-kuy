// "Gambar teknik" tiap mobil dilukis ke atlas: warna komponen + data (lampu depan, lampu belakang, kilap).
import { THREE } from '../gfx/common.js';
import { ATLAS, SW } from './shape.js';

// [warna, lampu depan 0-1, lampu belakang 0-1, kilap 0-1]
const M = {
  gl: ['#0b0e14', 0, 0, 1], bk: ['#111215', 0, 0, 0.28], bg: ['#0c0d10', 0, 0, 0.75], cb: ['#17191d', 0, 0, 0.62], cr: ['#aeb6bf', 0, 0, 0.97], hl: ['#20262e', 0, 0, 0.95], hw: ['#c9d2da', 0.10, 0, 0.95], hb: ['#f6f9ff', 1, 0, 0.8], dr: ['#ffffff', 0.62, 0, 0.8],
  tl: ['#4a0508', 0, 0.22, 0.9], tb: ['#c4121a', 0, 1, 0.9], td: ['#2a0406', 0, 0.05, 0.9], or: ['#d8690c', 0, 0, 0.9], rv: ['#c9ced4', 0, 0, 0.9], rd: ['#b3121b', 0, 0, 0.6], wh: ['#e9ebee', 0, 0, 0.6], go: ['#c99a3a', 0, 0, 0.8], gy: ['#5a5f67', 0, 0, 0.5], ic: ['#8d949c', 0, 0, 0.45], dk: ['#050506', 0, 0, 0.05], tn: ['#6f6a88', 0, 0, 0.9], yl: ['#e8c81a', 0, 0, 0.6],
};
const hex = (v) => ('0' + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2);

export class Paint {
  constructor(A) {
    this.A = A; const mk = () => { const c = document.createElement('canvas'); c.width = c.height = A; return c; };
    this.c = [mk(), mk()]; this.g = this.c.map((c) => c.getContext('2d')); this.g[1].fillStyle = '#000'; this.g[1].fillRect(0, 0, A, A); for (const g of this.g) { g.lineJoin = 'round'; g.lineCap = 'round'; }
    Object.keys(SW).forEach((k) => { const m = { paint: null, black: 'bk', carbon: 'cb', chrome: 'cr', red: 'rd', gold: 'go', dark: 'dk', white: 'wh', tail: 'tb', glass: 'gl', lamp: 'hb' }[k]; if (!m) return; const x = SW[k] * 0.05 * A, d = M[m]; this.g[0].fillStyle = d[0]; this.g[0].fillRect(x, 0.95 * A, 0.05 * A, 0.05 * A); this.g[1].fillStyle = '#' + hex(d[1]) + hex(d[2]) + hex(d[3]); this.g[1].fillRect(x, 0.95 * A, 0.05 * A, 0.05 * A); });
    this.v = 's'; this.mesh = this.makeMesh();
  }
  makeMesh() { const s = Math.max(4, Math.round(this.A / 170)), c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); g.fillStyle = '#07080a'; g.fillRect(0, 0, s, s); g.strokeStyle = '#33363d'; g.lineWidth = Math.max(1, s * 0.16); g.beginPath(); g.moveTo(0, 0); g.lineTo(s, s); g.moveTo(s, 0); g.lineTo(0, s); g.stroke(); return this.g[0].createPattern(c, 'repeat'); }
  view(v) { this.v = v; const A = this.A, rg = { s: [0, 0, 1, 0.277], t: [0, 0.278, 1, 0.486 - 0.278], f: [0, 0.488, 0.5, 0.46], r: [0.5, 0.488, 0.5, 0.46] }[v]; for (const g of this.g) { g.restore(); g.save(); g.beginPath(); g.rect(rg[0] * A, rg[1] * A, rg[2] * A, rg[3] * A); g.clip(); } return this; }
  xy(p) { const u = this.v === 's' ? ATLAS.side(p[0], p[1]) : this.v === 't' ? ATLAS.top(p[0], p[1]) : this.v === 'f' ? ATLAS.front(p[0], p[1]) : ATLAS.rear(p[0], p[1]); return [u[0] * this.A, u[1] * this.A]; }
  get k() { return (this.v === 's' || this.v === 't' ? ATLAS.S1 : ATLAS.S2) * this.A; }
  path(g, pts, r, close = true) { // sudut dibulatkan radius r (mm)
    const q = pts.map((p) => this.xy(p)), n = q.length, R = r * this.k; g.beginPath();
    if (!r) { q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); return; }
    if (close) { const m = [(q[n - 1][0] + q[0][0]) / 2, (q[n - 1][1] + q[0][1]) / 2]; g.moveTo(...m); for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n], l = Math.min(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(a[0] - q[(i + n - 1) % n][0], a[1] - q[(i + n - 1) % n][1])) / 2; g.arcTo(a[0], a[1], b[0], b[1], Math.min(R, l * 0.95)); } g.closePath(); } else { g.moveTo(...q[0]); for (let i = 1; i < n - 1; i++) g.arcTo(...q[i], ...q[i + 1], R); g.lineTo(...q[n - 1]); }
  }
  both(m, fn, a = 1) { const d = M[m]; this.g[0].globalAlpha = a; this.g[0].fillStyle = this.g[0].strokeStyle = d[0]; this.g[1].globalAlpha = a; this.g[1].fillStyle = this.g[1].strokeStyle = '#' + hex(d[1]) + hex(d[2]) + hex(d[3]); fn(this.g[0], 0); fn(this.g[1], 1); this.g[0].globalAlpha = this.g[1].globalAlpha = 1; return this; }
  poly(pts, m, r = 0, a = 1) { return this.both(m, (g) => { this.path(g, pts, r); g.fill(); }, a); }
  grille(pts, r = 0, frame) { this.both('bk', (g, i) => { this.path(g, pts, r); if (i === 0) g.fillStyle = this.mesh; g.fill(); }); this.shade(pts, r); if (frame) this.line([...pts, pts[0], pts[1]], frame[1], frame[0], r); return this; }
  // Bayangan dalam di tepi atas bukaan supaya terasa berlubang.
  shade(pts, r) { const g = this.g[0], ys = pts.map((p) => this.xy(p)[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, 'rgba(0,0,0,.85)'); q.addColorStop(0.45, 'rgba(0,0,0,.25)'); q.addColorStop(1, 'rgba(0,0,0,.1)'); this.path(g, pts, r); g.fillStyle = q; g.fill(); return this; }
  line(pts, w, m = 'dk', r = 0, a = 1) { return this.both(m, (g) => { this.path(g, pts, r, false); g.lineWidth = Math.max(0.7, w * this.k); g.stroke(); }, a); }
  // Celah panel: garis gelap tipis + tepi terang halus di bawahnya.
  gap(pts, r = 0, w = 7) { const g = this.g[0]; this.path(g, pts, r, false); g.lineWidth = Math.max(0.8, w * this.k); g.strokeStyle = 'rgba(0,0,0,.72)'; g.stroke(); return this; }
  ell(x, y, rx, ry, m, rot = 0, a = 1) { return this.both(m, (g) => { const [px, py] = this.xy([x, y]); g.beginPath(); g.ellipse(px, py, rx * this.k, ry * this.k, -rot, 0, 7); g.fill(); }, a); }
  ring(x, y, rx, ry, w, m, rot = 0, a0 = 0, a1 = 6.2832) { return this.both(m, (g) => { const [px, py] = this.xy([x, y]); g.beginPath(); g.ellipse(px, py, rx * this.k, ry * this.k, -rot, a0, a1); g.lineWidth = Math.max(0.8, w * this.k); g.stroke(); }); }
  glow(x, y, r, c, a = 0.8) { const g = this.g[0], [px, py] = this.xy([x, y]), q = g.createRadialGradient(px, py, 0, px, py, r * this.k); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(px - r * this.k, py - r * this.k, 2 * r * this.k, 2 * r * this.k); g.globalAlpha = 1; return this; }
  // Lampu proyektor: rumah gelap, cincin krom, lensa terang.
  lamp(x, y, r, drl) { this.ell(x, y, r, r, 'hl'); this.ring(x, y, r * 0.9, r * 0.9, r * 0.12, 'cr'); this.ell(x, y, r * 0.66, r * 0.66, 'hw'); this.ell(x, y, r * 0.46, r * 0.46, 'hb'); if (drl) this.ring(x, y, r * 0.98, r * 0.98, r * 0.14, 'dr'); return this; }
  tail(x, y, r, ry = r) { this.ell(x, y, r * 1.1, ry * 1.1, 'bg'); this.ell(x, y, r, ry, 'tl'); this.ring(x, y, r * 0.8, ry * 0.8, r * 0.26, 'tb'); this.ell(x, y, r * 0.3, ry * 0.3, 'tb'); return this; }
  textures(aniso = 4) {
    for (const g of this.g) g.restore();
    return this.c.map((c, i) => { const t = new THREE.CanvasTexture(c); t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.premultiplyAlpha = i === 0; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; return t; });
  }
}
