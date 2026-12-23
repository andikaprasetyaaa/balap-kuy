// Tampilan di atas layar selama balapan.
import { icon, EMOTES } from '../ui/icons.js';
import { SKILLS } from '../../../shared/skills.js';
import { clamp, damp } from '../../../shared/mathx.js';
import { Splat } from './splat.js';
import { t } from '../i18n.js';

const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fmt = (t) => { if (t === null || t === undefined || !isFinite(t)) return '-:--.--'; t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };
const ORD = ['', 'JUARA 1!', 'JUARA 2!', 'JUARA 3!'];

export class Hud {
  constructor(app) { this.app = app; this.root = null; this.txt = new Map(); }
  begin(race) {
    this.end(); this.race = race; const tc = this.app.touch, me = race.me, S = race.sigInfo, sk = race.info.skills;
    this.root = el(`<div class="hud ${tc ? 'sentuh' : ''} ${sk ? '' : 'tanpaskill'}">
      <div class="h-pos"><b data-k="pos">1</b><i>/${race.racers.length}</i><span class="h-lap">${t('LAP')} <em data-k="lap">1/${race.info.laps}</em></span></div>
      <div class="h-time"><span data-k="time">0:00.00</span><small data-k="ltime"></small></div>
      <div class="h-map"><canvas width="300" height="300"></canvas></div>
      <ol class="h-rank">${race.racers.map((r) => `<li data-r="${r.rid}" class="${r.me ? 'aku' : ''}" style="--c:${r.crewColor}"><b></b><span>${esc(r.name)}</span><i></i></li>`).join('')}</ol>
      <div class="h-speed"><canvas width="440" height="440"></canvas><div class="h-num"><b data-k="spd">0</b><small>${t('KM/J')}</small></div><span class="h-gear" data-k="gear">1</span></div>
      <div class="h-nitro"><i></i><span>${t('NITRO')}</span></div>
      <div class="h-skill"><button class="sk sig" type="button" aria-label="${esc(t(S.name))}" style="--c:${S.color}"><s></s>${icon(me.crewInfo.skill)}<em data-k="cd"></em><kbd>E</kbd></button><button class="sk item kosong" type="button" aria-label="${t('Skill dari kotak')}"><s></s><div></div><kbd>Q</kbd></button><span class="h-iname"></span></div>
      <div class="h-feed" aria-live="polite"></div><div class="h-big"></div><div class="h-drift"><b></b><small>${t('DRIFT')}</small></div><div class="h-wrong">${t('SALAH ARAH!')}<small>${t('putar balik, Bos')}</small></div><div class="h-cut"></div><div class="h-em"></div>
      <canvas class="h-splat"></canvas>
      <button class="h-menu" type="button" aria-label="${t('Menu balapan')}">${icon('jeda')}</button></div>`);
    this.app.layer.append(this.root); this.$ = {}; for (const n of this.root.querySelectorAll('[data-k]')) this.$[n.dataset.k] = n; const q = (s) => this.root.querySelector(s); this.cSpeed = q('.h-speed canvas'); this.gS = this.cSpeed.getContext('2d'); this.cMap = q('.h-map canvas'); this.gM = this.cMap.getContext('2d'); this.elN = q('.h-nitro i'); this.elNb = q('.h-nitro'); this.elSig = q('.sig'); this.elItem = q('.item'); this.elIname = q('.h-iname'); this.elFeed = q('.h-feed'); this.elBig = q('.h-big'); this.elDrift = q('.h-drift'); this.elWrong = q('.h-wrong'); this.elCut = q('.h-cut'); this.elEm = q('.h-em'); this.sp = new Splat(q('.h-splat')); this.rows = new Map([...this.root.querySelectorAll('.h-rank li')].map((l) => [+l.dataset.r, l])); this.txt.clear(); this.st = 0; this.rt = 0; this.rpm = 0; this.vis = -1; this.cdn = null; this.ems = new Map();
    const press = (e, f) => e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); f(); }); press(this.elSig, () => race.use('sig')); press(this.elItem, () => race.use('item')); q('.h-menu').addEventListener('click', () => this.app.pause());
    this.makeMap(); this.item(null); if (tc) this.app.touchUi(this.root); requestAnimationFrame(() => this.root?.classList.add('masuk'));
  }
  end() { this.root?.remove(); this.root = null; clearTimeout(this.bt); }
  set(k, v) { if (this.txt.get(k) !== v) { this.txt.set(k, v); const e = this.$[k]; if (e) e.textContent = v; } }

  makeMap() { const T = this.race.T; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.n; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); } const k = 250 / Math.max(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; this.mp = (x, z) => [150 - (x - cx) * k, 150 - (z - cz) * k]; const c = document.createElement('canvas'); c.width = c.height = 300; const g = c.getContext('2d'); g.lineJoin = 'round'; const path = () => { g.beginPath(); for (let i = 0; i < T.n; i += 3) g[i ? 'lineTo' : 'moveTo'](...this.mp(T.x[i], T.z[i])); g.closePath(); }; path(); g.strokeStyle = 'rgba(8,8,12,.85)'; g.lineWidth = 17; g.stroke(); path(); g.strokeStyle = '#f4f4f0'; g.lineWidth = 7; g.stroke(); const [sx, sy] = this.mp(T.x[0], T.z[0]), a = Math.atan2(-T.rz[0], -T.rx[0]); g.save(); g.translate(sx, sy); g.rotate(a); for (let i = -2; i < 2; i++) { g.fillStyle = i % 2 ? '#111' : '#ffd400'; g.fillRect(i * 6, -4, 6, 8); } g.restore(); this.mapBg = c; }
  drawMap() { const g = this.gM, r = this.race; g.clearRect(0, 0, 300, 300); g.drawImage(this.mapBg, 0, 0); for (const q of [...r.racers].sort((a, b) => (a.me ? 1 : 0) - (b.me ? 1 : 0) || b.rank - a.rank)) { const [x, y] = this.mp(q.c.x, q.c.z); if (q.me) { g.save(); g.translate(x, y); g.rotate(-q.c.yaw); g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#ffd400'; g.strokeStyle = '#0d0d10'; g.lineWidth = 5; g.stroke(); g.fill(); g.restore(); } else { g.beginPath(); g.arc(x, y, q.rank === 1 ? 8 : 6.5, 0, 7); g.fillStyle = q.crewColor; g.strokeStyle = '#0d0d10'; g.lineWidth = 4; g.stroke(); g.fill(); } } }
  // Takometer: busur garis-garis ala stiker balap.
  drawSpeed(c, dt) {
    const g = this.gS, red = c.P.red, max = Math.ceil((red + 600) / 1000) * 1000; this.rpm = damp(this.rpm, c.rpm, 26, dt); const f = clamp(this.rpm / max, 0, 1), a0 = Math.PI * 0.78, a1 = Math.PI * 2.02, N = 44, rf = red / max; g.clearRect(0, 0, 440, 440); g.save(); g.translate(220, 224); for (let i = 0; i < N; i++) { const q = i / (N - 1), a = a0 + (a1 - a0) * q, on = q <= f, hot = q > rf - 0.09, big = i % 6 === 0, r0 = big ? 158 : 168; g.strokeStyle = on ? (hot ? '#ff2e4e' : q > 0.55 ? '#ffd400' : '#ffffff') : hot ? 'rgba(255,46,78,.35)' : 'rgba(255,255,255,.22)'; g.lineWidth = big ? 9 : 6; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * 200, Math.sin(a) * 200); g.stroke(); } const a = a0 + (a1 - a0) * f; g.strokeStyle = '#0d0d10'; g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(a) * 118, Math.sin(a) * 118); g.lineTo(Math.cos(a) * 192, Math.sin(a) * 192); g.stroke(); g.strokeStyle = this.rpm > red * 0.93 ? '#ff2e4e' : '#19f0d0'; g.lineWidth = 8; g.stroke(); g.restore();
  }

  frame(dt, race, rt) {
    if (!this.root) return; const me = race.me, c = me.c, n = race.racers.length; this.set('spd', String(Math.round(c.speed * 3.6))); this.set('gear', c.vf < -0.6 ? t('M') : String(c.gear)); const pos = race.finPos || me.rank; if (pos !== this.pos) { this.$.pos.parentNode.classList.remove('naik', 'turun'); void this.root.offsetWidth; if (this.pos) this.$.pos.parentNode.classList.add(pos < this.pos ? 'naik' : 'turun'); this.pos = pos; } this.set('pos', String(pos)); this.set('lap', `${Math.min(me.lap, race.info.laps)}/${race.info.laps}`);
    if ((this.st -= dt) <= 0) { this.st = 1 / 30; this.drawSpeed(c, 1 / 30); this.drawMap(); this.set('time', fmt(race.fin ?? Math.max(0, rt))); if (rt >= 0 && race.fin === null && this.lt < 0) this.set('ltime', `${t('Lap {t}', { t: fmt(rt - race.lapStart) })}${race.best ? `  ·  ${t('Terbaik {t}', { t: fmt(race.best) })}` : ''}`); }
    this.lt = Math.max(-1, (this.lt ?? -1) - dt); this.elN.style.transform = `scaleX(${(c.nitro / 100).toFixed(3)})`; const nc = c.nitroOn ? 'h-nitro nyala' : c.nitro > 99 ? 'h-nitro penuh' : 'h-nitro'; if (this.nc !== nc) this.elNb.className = this.nc = nc;
    const cd = Math.max(0, (race.sigAt - race.now) / 1000), k = race.sigCd > 0 ? clamp(cd / race.sigCd, 0, 1) : 0; if (Math.abs(k - this.vis) > 0.004) { this.elSig.style.setProperty('--cd', k.toFixed(3)); if (this.vis > 0 && k <= 0) { this.elSig.classList.remove('siap'); void this.elSig.offsetWidth; this.app.audio?.play('ready'); } this.elSig.classList.toggle('siap', k <= 0); this.vis = k; } this.set('cd', cd > 0 ? String(Math.ceil(cd)) : '');
    if ((this.rt -= dt) <= 0) { this.rt = 0.25; const o = [...race.racers].sort((a, b) => a.rank - b.rank), v = Math.max(20, c.speed); o.forEach((r, i) => { const li = this.rows.get(r.rid); li.style.transform = `translateY(${i * 100}%)`; li.children[0].textContent = i + 1; const g = (r.prog - me.prog) / v; li.children[2].textContent = r.me ? '' : r.fin !== null || r.done ? t('finis') : race.phase === 'count' ? '' : Math.abs(g) > 99 ? '' : `${g > 0 ? '-' : '+'}${Math.abs(g).toFixed(1)}`; li.classList.toggle('dekat', Math.abs(i - (me.rank - 1)) <= 1); }); }
    if (race.phase === 'count') { const s = Math.ceil(-rt); if (s <= 3 && s > 0 && s !== this.cdn) { this.cdn = s; this.big(String(s), ['#ff2e7e', '#ffd400', '#19f0d0'][s - 1], 'hitung'); this.app.audio?.play('beep'); } }
    this.sp.frame(dt); for (const [id, e] of this.ems) { e.t -= dt; const r = race.racers[id]; if (e.t <= 0 || !r) { e.n.remove(); this.ems.delete(id); continue; } const cam = race.rig.cam; P.set(r.c.x, r.c.y + 2.6, r.c.z).project(cam); const off = P.z > 1 || Math.abs(P.x) > 1.1; e.n.style.transform = r.me && race.mode !== 'hood' ? 'translate(-50%,0) translate(50vw,34vh)' : `translate(-50%,-100%) translate(${((P.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - P.y * 0.5) * innerHeight).toFixed(1)}px)`; e.n.style.opacity = off && !r.me ? 0 : 1; } void n;
  }

  count() {} go() { this.cdn = null; this.big(t('GAS!'), '#ffd400', 'gas'); this.app.audio?.play('go'); }
  big(s, c = '#fff', cls = '') { if (!this.root) return; clearTimeout(this.bt); this.elBig.innerHTML = `<b class="${cls}" style="--c:${c}">${esc(s)}</b>`; this.bt = setTimeout(() => { if (this.elBig) this.elBig.innerHTML = ''; }, cls === 'hitung' ? 950 : 1500); }
  feed(s, cls = '') { if (!this.root || !s) return; const e = el(`<p class="${cls}">${esc(s)}</p>`); this.elFeed.prepend(e); while (this.elFeed.children.length > 3) this.elFeed.lastChild.remove(); setTimeout(() => e.classList.add('pergi'), 2600); setTimeout(() => e.remove(), 3000); }
  lap(n, s, best) { this.set('ltime', t(best ? 'Lap terbaik! {t}' : 'Lap {t}', { t: fmt(s) })); this.lt = 3.2; if (best) this.feed(t('Rekor lap barumu!'), 'good'); }
  finalLap() { this.big(t('LAP TERAKHIR!'), '#ff2e7e'); }
  lastCall(s) { this.feed(t('Balapan ditutup {n} detik lagi!', { n: s }), 'bad'); }
  item(k) { if (!this.root) return; clearInterval(this.ri); const S = SKILLS[k], b = this.elItem; b.classList.toggle('kosong', !k); b.classList.remove('acak'); b.style.setProperty('--c', S?.color || '#fff'); b.querySelector('div').innerHTML = k ? icon(k) : ''; this.elIname.textContent = S ? t(S.name) : ''; if (k) { b.classList.remove('baru'); void b.offsetWidth; b.classList.add('baru'); } }
  roll() { const b = this.elItem, ks = Object.keys(SKILLS).filter((k) => !SKILLS[k].sig); let i = 0; clearInterval(this.ri); b.classList.remove('kosong'); b.classList.add('acak'); this.ri = setInterval(() => { i++; if (!this.root || i > 24) return clearInterval(this.ri); const k = ks[(Math.random() * ks.length) | 0]; b.style.setProperty('--c', SKILLS[k].color); b.querySelector('div').innerHTML = icon(k); }, 70); }
  deny() { this.elSig.classList.remove('tolak'); void this.elSig.offsetWidth; this.elSig.classList.add('tolak'); }
  used(S) { if (S.sig) this.cut(this.race.me, S); }
  sigCall(r, S) { if (this.race.fin === null) this.cut(r, S, true); }
  // Potongan gambar karakter saat skill khas dipakai.
  cut(r, S, foe) { if (!this.root) return; const p = this.app.portrait?.(r.crew); this.elCut.innerHTML = `<div class="${foe ? 'lawan' : ''}" style="--c:${S.color}">${p ? `<img alt="" src="${p}">` : ''}<span><small>${esc(foe ? r.name : r.crewInfo.name)}</small>${esc(t(S.name))}</span></div>`; clearTimeout(this.ct); this.ct = setTimeout(() => { if (this.elCut) this.elCut.innerHTML = ''; }, 1700); }
  drift(p, end) { const e = this.elDrift; if (!e) return; if (end) { e.children[0].textContent = `+${p}`; e.className = 'h-drift ada selesai'; clearTimeout(this.dt); this.dt = setTimeout(() => { e.className = 'h-drift'; }, 900); } else if (p > 40) { clearTimeout(this.dt); e.children[0].textContent = p; e.className = 'h-drift ada'; } else if (e.className === 'h-drift ada') e.className = 'h-drift'; }
  wrong(b) { if (b !== this.wr) { this.wr = b; this.elWrong.classList.toggle('ada', b); } }
  emote(m) { const r = this.race?.racers[m.rid]; if (!r || !this.root) return; const o = this.ems.get(m.rid); o?.n.remove(); const n = el(`<div class="gelembung ${r.me ? 'aku' : ''}" style="--c:${r.crewColor}">${esc(EMOTES[m.id] ? t(EMOTES[m.id]) : '')}</div>`); this.elEm.append(n); this.ems.set(m.rid, { n, t: 2.6 }); this.app.audio?.play('emote'); }
  splat(d) { this.sp?.hit(d); }
  finish(pos, s, n) { this.big(ORD[pos] ? t(ORD[pos]) : t('FINIS KE-{n}', { n: pos }), pos === 1 ? '#ffd400' : pos <= 3 ? '#19f0d0' : '#ffffff', 'finis'); this.root.classList.add('selesai'); this.sp.sec = Math.min(this.sp.sec || 0, (this.sp.t || 0) + 0.2); this.set('ltime', t('Total {t}', { t: fmt(s) })); void n; }
}
import { THREE } from '../gfx/common.js';
const P = new THREE.Vector3();
