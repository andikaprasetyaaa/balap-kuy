// Cipratan cat pilox di "kaca" pemain. Tiap cipratan digambar sekali, lalu tinggal ditempel tiap frame.
import { clamp } from '../../../shared/mathx.js';

const WARNA = ['#ff2e7e', '#19f0d0', '#ffd400', '#7c4dff'], rr = (a, b) => a + Math.random() * (b - a);
// [x, y, besar] relatif terhadap layar: pinggir ditutup rapat, jalan di depan mobil masih kelihatan.
const TITIK = [[0.15, 0.24, 1.2], [0.85, 0.2, 1.15], [0.5, 0.07, 0.8], [0.09, 0.68, 0.95], [0.92, 0.64, 1], [0.33, 0.4, 0.66], [0.68, 0.43, 0.7]];

function cap(R, c) {
  const n = 26, cv = document.createElement('canvas'), S = Math.ceil(R * 3.2), g = cv.getContext('2d'), P = []; cv.width = cv.height = S; g.translate(S / 2, S / 2); g.fillStyle = c;
  for (let i = 0; i < n; i++) { const a = ((i + rr(-0.25, 0.25)) / n) * 6.2832, lidah = i % 2 && Math.random() < 0.7, r = R * (lidah ? rr(0.86, 1.36) : rr(0.5, 0.66)); P.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.beginPath(); g.moveTo(...mid(P[n - 1], P[0])); for (let i = 0; i < n; i++) g.quadraticCurveTo(...P[i], ...mid(P[i], P[(i + 1) % n])); g.fill();
  for (let i = 0; i < 15; i++) { const a = rr(0, 6.2832), d = R * rr(0.95, 1.5), r = R * rr(0.02, 0.085); g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * rr(1, 2.1), r, a, 0, 7); g.fill(); }
  // tebal cat: tepi bawah gelap, kilap di kiri atas
  g.globalCompositeOperation = 'source-atop'; const s = g.createLinearGradient(0, -R, 0, R); s.addColorStop(0, 'rgba(255,255,255,.2)'); s.addColorStop(0.45, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = s; g.fillRect(-S / 2, -S / 2, S, S);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineCap = 'round'; g.lineWidth = R * 0.05; g.beginPath(); g.arc(0, 0, R * 0.42, 3.5, 4.5); g.stroke(); return cv;
}

export class Splat {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.list = null; }
  hit(sec) {
    const w = innerWidth, h = innerHeight, k = Math.min(1, 1200 / Math.max(w, h)), m = Math.min(w, h * 1.25) * k; this.cv.width = Math.round(w * k); this.cv.height = Math.round(h * k); this.sec = sec; this.t = 0; const o = (Math.random() * 4) | 0;
    this.list = TITIK.map(([x, y, s], i) => { const R = m * 0.19 * s * rr(0.9, 1.12), c = WARNA[(i + o) % 4]; return { x: (x + rr(-0.03, 0.03)) * w * k, y: (y + rr(-0.03, 0.03)) * h * k, R, c, im: cap(R, c), a: rr(0, 6.28), at: i * 0.03, dr: Array.from({ length: 3 }, () => [rr(-0.45, 0.45), rr(0.7, 2.1), rr(0.06, 0.11)]) }; });
  }
  frame(dt) {
    if (!this.list) return; const { g, cv, sec } = this, t = (this.t += dt); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); if (t > sec + 0.35) { this.list = null; return; } const out = clamp((t - sec + 0.45) / 0.8, 0, 1); g.globalAlpha = 1 - out * out;
    for (const p of this.list) {
      const f = clamp((t - p.at) / 0.13, 0, 1); if (!f) continue; const s = f < 1 ? 0.3 + 0.9 * f : 1 + 0.2 * Math.max(0, 1 - (t - p.at - 0.13) / 0.1), y = p.y + t * p.R * 0.05 + out * p.R * 0.5; g.strokeStyle = p.c; g.lineCap = 'round';
      if (f === 1) for (const [x, l, lw] of p.dr) { const L = p.R * (0.35 + l * (1 - Math.exp(-(t - p.at) * 1.5))), X = p.x + x * p.R; g.lineWidth = lw * p.R; g.beginPath(); g.moveTo(X, y); g.lineTo(X, y + L); g.stroke(); g.fillStyle = p.c; g.beginPath(); g.arc(X, y + L, lw * p.R * 0.78, 0, 7); g.fill(); }
      g.save(); g.translate(p.x, y); g.rotate(p.a); g.scale(s, s); g.drawImage(p.im, -p.im.width / 2, -p.im.height / 2); g.restore();
    }
    g.globalAlpha = 1;
  }
}
