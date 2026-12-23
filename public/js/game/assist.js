// Bantuan mengemudi untuk pemain: ikut membelokkan mobil searah jalan, menjauhkan dari dinding, dan mengerem saat kebablasan.
// Hanya mengubah input pemain sendiri; bot dan fisika tidak tersentuh.
import { clamp, lerp, mod, wrapPi } from '../../../shared/mathx.js';
import { pointAt, speedProfile } from '../../../shared/track.js';

export const BANTU = ['Mati', 'Ringan', 'Penuh'];
// setir: porsi belokan saat tombol dilepas; sisa: kelebihan belok yang masih dibolehkan; lawan: tarikan balik saat pemain melawan arah jalan;
// dinding: dorongan menjauhi pembatas; rem: seberapa jauh boleh melewati kecepatan aman sebelum direm; tikung: cengkeraman yang dipakai menghitung kecepatan aman
const SETEL = [null, { setir: 0.62, sisa: 0.6, lawan: 0.1, dinding: 0.45, rem: 1.12, tikung: 0.74 }, { setir: 1, sisa: 0.22, lawan: 0.35, dinding: 0.8, rem: 1, tikung: 0.6 }];
const p = {};

export class Assist {
  constructor(T, P) { this.T = T; this.P = P; this.out = {}; this.prof = {}; }
  apply(c, I, level) {
    const o = Object.assign(this.out, I), K = SETEL[level], T = this.T; if (!K || !c.onGround || c.fx.spin > 0 || c.fx.invert > 0 || c.vf < 5) return o; // kutukan kebalik sengaja tidak dibantu
    const v = Math.max(8, c.vf), look = 5 + v * 0.42, li = mod(c.idx + Math.round(look / T.ds), T.n), L = T.lim[li] - 1; pointAt(T, c.s + look, clamp(lerp(c.lat, T.line[li], 0.22), -L, L), p); if (Math.abs(wrapPi(T.hd[c.idx] - c.yaw)) > 1.5) return o; // sedang putar balik
    const e = wrapPi(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw), kMax = Math.min(1 / c.P.turnR, (c.P.grip * T.grip) / Math.max(16, v * v)), need = clamp((-2 * Math.sin(e)) / look / kMax, -1, 1), n = Math.sign(need) * Math.abs(need) ** 0.8, s = I.steer;
    if (!c.drift) {
      if (Math.abs(s) < 0.1) o.steer = n * K.setir; else if (s * n >= 0) o.steer = Math.sign(s) * clamp(Math.max(Math.abs(s) * 0.35, Math.min(Math.abs(s), Math.abs(n) + K.sisa)), 0, 1); else o.steer = lerp(s * (0.5 + K.sisa), n, K.lawan);
      const sisi = Math.sign(c.lat), dekat = clamp((Math.abs(c.lat) - (c.lim ?? T.lim[c.idx]) + 1.7) / 1.7, 0, 1); if (dekat > 0 && s * sisi > -0.3) o.steer = clamp(o.steer - sisi * dekat * K.dinding, -1, 1); if (Math.abs(s) < 0.1) o.analog = true;
    }
    if (!I.handbrake && !c.drift && I.brake < 0.1) { const pr = (this.prof[level] ||= speedProfile(T, this.P.grip * T.grip * K.tikung, this.P.brake * 0.72, this.P.vTop * 1.4)), vt = pr[mod(c.idx + Math.round((v * 0.16) / T.ds), T.n)] * K.rem, over = v - vt; if (over > 1.5) { o.throttle = 0; o.nitro = false; if (over > 3) o.brake = clamp((over - 2) / 8, 0.15, 0.9); } }
    return o;
  }
}
