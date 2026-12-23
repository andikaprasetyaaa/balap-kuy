// Penyimpanan lokal: profil, setelan, rekor lap, dan REP. Semua tetap di perangkat pemain.
import { cleanProfile, cleanSettings } from '../../shared/room.js';
import { CAR } from '../../shared/cars.js';
import { guessLang, setLang, t } from './i18n.js';

const KEY = 'aspal-liar';
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const NICK = ['Joki', 'Juragan', 'Bocil', 'Gaspol', 'Kapten', 'Begawan'];
export const RANKS = [[0, 'Anak Baru'], [150, 'Anak Nongkrong'], [450, 'Joki Malam'], [1000, 'Jagoan Blok'], [2000, 'Ketua Geng'], [4000, 'Raja Aspal'], [8000, 'Legenda Nusantara']];
export const rankOf = (rep) => { let i = 0; while (i + 1 < RANKS.length && rep >= RANKS[i + 1][0]) i++; const next = RANKS[i + 1]; return { name: RANKS[i][1], next: next?.[1] || null, left: next ? next[0] - rep : 0, k: next ? (rep - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 }; };

export class Store {
  constructor() {
    let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* mode privat atau data rusak */ }
    const o = d.opt || {}, pick = (v, l, f) => (l.includes(v) ? v : f), num = (v, f) => (Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : f);
    const lang = setLang(pick(o.lang, ['id', 'en'], guessLang())); this.named = !!d.named; this.prof = cleanProfile({ name: `${t(NICK[(Math.random() * NICK.length) | 0])} ${10 + ((Math.random() * 89) | 0)}`, ...d.prof });
    this.style = {}; for (const k in d.style || {}) if (CAR[k]) { const c = cleanProfile({ car: k, ...d.style[k] }); this.style[k] = { color: c.color, livery: c.livery }; }
    this.solo = cleanSettings(d.solo || {}, { bots: 7 }); this.room = cleanSettings(d.room || {}, { bots: 0 });
    this.opt = { lang, q: pick(o.q, ['auto', 'rendah', 'sedang', 'tinggi', 'ultra'], 'auto'), music: num(o.music, 70), sfx: num(o.sfx, 85), mute: !!o.mute, cam: pick(o.cam, [0, 1, 2, 3], 0), calm: typeof o.calm === 'boolean' ? o.calm : calm(), steer: pick(o.steer, ['geser', 'panah'], 'geser'), autoGas: o.autoGas !== false, assist: pick(o.assist, [0, 1, 2], 1), touch: pick(o.touch, ['auto', 'on', 'off'], 'auto') };
    this.best = {}; for (const k in d.best || {}) if (Number.isFinite(d.best[k]?.t)) this.best[k] = { t: d.best[k].t, car: CAR[d.best[k].car] ? d.best[k].car : null };
    this.rep = Math.max(0, d.rep | 0); this.races = d.races | 0; this.wins = d.wins | 0; this.autoQ = pick(d.autoQ, ['rendah', 'sedang', 'tinggi'], null); this.seen = !!d.seen;
  }
  save() { if (this.wiped) return; const { named, prof, style, solo, room, opt, best, rep, races, wins, autoQ, seen } = this; try { localStorage.setItem(KEY, JSON.stringify({ named, prof, style, solo, room, opt, best, rep, races, wins, autoQ, seen })); } catch { /* penyimpanan penuh atau diblokir */ } }
  wipe() { this.wiped = true; /* supaya penutupan halaman tidak menyimpannya lagi */ try { localStorage.removeItem(KEY); } catch { /* abaikan */ } }
  // Berganti mobil sambil mengingat cat tiap mobil.
  car(id) { const p = this.prof; this.style[p.car] = { color: p.color, livery: p.livery }; p.car = id; Object.assign(p, this.style[id] || { color: CAR[id].colors[0], livery: 'polos' }); this.save(); }
}
