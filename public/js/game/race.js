// Jalannya balapan di sisi pemain: menggabungkan fisika mobil sendiri, data lawan, kamera, efek, suara, dan HUD.
import { THREE, U } from '../gfx/common.js';
import { World } from '../world/world.js';
import { Racer } from './racer.js';
import { Fx, SPR, rgb, rr } from './fx.js';
import { Objects } from './objects.js';
import { CamRig } from './camera.js';
import { getTrack } from '../../../shared/room.js';
import { applyFx, collideCars, draftOf, placeCar, stepCar, makeCar } from '../../../shared/physics.js';
import { driveBot, makeBot } from '../../../shared/ai.js';
import { packState, readSnap } from '../../../shared/proto.js';
import { SKILLS } from '../../../shared/skills.js';
import { clamp, damp, mod, rng, wrapPi } from '../../../shared/mathx.js';
import { locate } from '../../../shared/track.js';
import { Assist } from './assist.js';
import { t } from '../i18n.js';

const nul = new Proxy(() => {}, { get: (t, k) => (k === 'then' ? undefined : nul), apply: () => undefined });
export class Race {
  // app: {pipe, net, input, audio, hud, opt}
  constructor(app, info) {
    this.app = app; this.info = info; this.pipe = app.pipe; this.net = app.net; this.input = app.input; this.audio = app.audio || nul; this.hud = app.hud || nul; this.opt = app.opt; this.T = getTrack(info.arena); this.phase = 'load'; this.goAt = 0; this.time = 0; this.sendT = 0; this.item = null; this.sigAt = 0; this.sigCd = 1; this.tow = -1; this.auto = null; this.laps = []; this.lapStart = 0; this.best = null; this.wrong = 0; this.showTags = true; this.fin = null; this.revs = 0; this.gasAt = -9; this.perfect = null; this.glitch = 0; this.flash = 0; this.blind = 0; this.mode = 'chase'; this.stats = { drift: 0, air: 0, top: 0, hit: 0 }; this.stuck = 0; this.paused = false; this.lastRank = 0;
  }
  get now() { return this.net.now(); }
  raceT() { return (this.now - this.goAt) / 1000; }

  async build(step = () => {}) {
    const q = this.pipe.q, inf = this.info; this.world = new World(this.pipe, inf.arena); this.scene = this.world.scene; await this.world.build((k) => step(k * 0.7)); this.rig = new CamRig(this.T, q.far); this.rig.mode = this.opt.cam ?? 0;
    this.fx = new Fx(this.scene, q, this.world.th); this.racers = []; for (const d of inf.racers) { this.racers.push(new Racer(this, d, d.rid === inf.you, q)); await step(0.7 + (0.25 * this.racers.length) / inf.racers.length); }
    this.me = this.racers.find((r) => r.me) || this.racers[0]; this.assist = new Assist(this.T, this.me.c.P); this.objects = new Objects(this); this.sigInfo = SKILLS[this.me.crewInfo.skill]; this.cars = this.racers.map((r) => r.c); this.input.active = true; this.hud.begin?.(this);
    // pemanasan shader supaya tidak tersendat saat mulai
    this.frame(0.016, true); this.pipe.renderer.compile?.(this.scene, this.rig.cam); this.frame(0.016, true); await step(1); this.net.send({ t: 'loaded' }); return this;
  }

  // ---------- pesan dari ruang ----------
  onmsg(m) {
    const me = this.me, R = (i) => this.racers[i]; switch (m.t) {
      case 'count': this.goAt = m.goAt; this.phase = 'count'; this.hud.count?.(); break;
      case 'sync': { this.goAt = m.goAt; this.phase = m.phase === 'count' ? 'count' : 'race'; const c = me.c; Object.assign(c, { x: m.car.x, y: m.car.y, z: m.car.z, yaw: m.car.yaw, vx: m.car.vx, vz: m.car.vz, nitro: m.car.nitro, idx: m.car.idx }); locate(this.T, c.x, c.z, c.idx, L); me.lap = m.lap; this.laps = m.laps; this.lapStart = m.laps.reduce((a, b) => a + b, 0); this.item = m.item; this.sigAt = this.now + m.sigIn * 1000; if (m.fin !== null) this.finish(m.fin, me.rank); for (const o of m.oils) this.objects.oil(o); this.rig.snap(); break; }
      case 'item': this.item = m.k; if (m.k) { this.audio.play('item'); } this.hud.item?.(m.k); break;
      case 'sig': this.sigAt = this.now + m.in * 1000; this.sigCd = m.in; break;
      case 'push': me.c.vx += m.x; me.c.vz += m.z; me.c.drift = 0; this.rig.shake(1); break;
      case 'emote': this.hud.emote?.(m); break;
      case 'ev': this.event(m, R); break;
    }
  }
  onsnap(v) { const seen = this.objects.drones; readSnap(v, (r, t) => this.racers[r.rid]?.snap(r, t), (p, t) => this.objects.shot(p, t)); void seen; }

  event(m, R) {
    const me = this.me, r = R(m.r), fx = this.fx, A = this.audio, H = this.hud; switch (m.e) {
      case 'box': { const b = this.objects.take(m.b); if (b && r) { const c = rgb(['#ffd400', '#ff2e7e', '#19f0d0'][m.b % 3]); if (r.camD < 140) { fx.burst(b.x, b.y + 1, b.z, c, 16, SPR.hex, 7, 0.2, 0.8); fx.flash(b.x, b.y + 1, b.z, 2.2, c, 0.16); } if (r === me) { A.play('box'); H.roll?.(); } else A.at('box', b, 0.35); } break; }
      case 'use': this.useFx(m, r, R); break;
      case 'oil+': this.objects.oil(m); break;
      case 'oil-': { const o = this.objects.oilGone(m.id); void o; break; }
      case 'boom': { const d = this.objects.shotGone(m.id); if (r) { const c = r.c; fx.boom(c.x, c.y, c.z, c.vx, c.vz); A.at('boom', c, 1); if (r.camD < 30) this.rig.shake(r === me ? 1.1 : 0.4); } else if (d) { const p = d.m.position; fx.flash(p.x, p.y, p.z, 1.5, [0.2, 1.5, 0.4]); } break; }
      case 'hit': {
        r.hit(m.fx, m.d); const W = { spin: 'MELINTIR!', slow: 'KORSLET!', tilang: 'TILANG!', invert: 'KEBALIK!', blind: 'CAT!!' }[m.fx], src = R(m.s); if (m.k === 'telolet') { if (r !== me) this.objects.labels.pop('TELOLET!!', r); } else this.objects.labels.pop(W, r);
        if (r === me) {
          applyFx(me.c, m.fx, m.d); this.stats.hit++; this.input.rumble(0.9, 0.6, 320); if (m.fx === 'spin') { this.rig.shake(1); A.play('spin'); } if (m.fx === 'slow' && m.k !== 'telolet') { this.glitch = 1; A.play('zap'); } if (m.fx === 'blind') { H.splat?.(m.d * me.c.P.tough); A.play('splat'); } if (m.fx === 'invert') { A.play('hex'); this.glitch = 0.6; } if (m.fx === 'tilang') { this.flash = 1.4; A.play('camera'); }
          if (src && src !== me) H.feed?.(t('{a} mengenaimu: {b}', { a: src.name, b: SKILLS[m.k] ? t(SKILLS[m.k].name) : '' }), 'bad'); else if (m.k === 'oli' && src === me) H.feed?.(t('Kepleset oli sendiri!'), 'bad');
        } else if (R(m.s) === me) { H.feed?.(t('{a} kena {b}!', { a: r.name, b: SKILLS[m.k] ? t(SKILLS[m.k].name) : '' }), 'good'); A.play('ding'); } else A.at({ spin: 'spin', slow: 'zap', blind: 'splat', invert: 'hex', tilang: 'camera' }[m.fx], r.c, 0.5);
        break;
      }
      case 'block': { this.objects.labels.pop('DITAHAN!', r); fx.ring(r.c.x, r.c.y, r.c.z, 1, 5, [0.1, 1, 0.85], 0.4); r.c.fx.shield = 0; A.at('block', r.c, r === me ? 1 : 0.5); if (r === me) H.feed?.(t('Perisai menahan serangan!'), 'good'); break; }
      case 'miss': this.objects.labels.pop('MELESET', r); break;
      case 'lap': if (r === me) { this.laps.push(m.time); this.lapStart += m.time; const best = this.best === null || m.time < this.best; this.best = m.best; H.lap?.(m.lap, m.time, best && this.laps.length > 1); A.play('lap'); if (m.lap === this.info.laps && this.info.laps > 1) { H.finalLap?.(); A.finalLap?.(); } } break;
      case 'fin': r.fin = m.time; if (r === me) this.finish(m.time, m.pos); else H.feed?.(t('{a} finis ke-{n}', { a: r.name, n: m.pos }), ''); break;
      case 'lastcall': H.lastCall?.(m.in); break;
    }
  }

  useFx(m, r, R) {
    if (!r) return; const c = r.c, fx = this.fx, A = this.audio, mine = r === this.me, S = SKILLS[m.k], col = rgb(S.color), O = this.objects, near = r.camD < 160; if (mine) { if (m.fx) applyFx(c, m.fx, m.d); if (m.k === 'gaspol') c.nitro = Math.min(100, c.nitro + 40); if (m.k === 'derek') this.tow = m.to ?? -1; this.input.rumble(0.3, 0.7, 180); this.hud.used?.(S); } else r.towTo = m.k === 'derek' ? m.to : r.towTo;
    const snd = { gaspol: 'boost', nitro: 'boost', perisai: 'shield', seruduk: 'ram', siluman: 'ghost', tarian: 'sparkle', colongan: 'emp', emp: 'emp', semprot: 'spray', pilox: 'spray', kebalik: 'hex', tilang: 'camera', telolet: 'telolet', oli: 'glug', banjiroli: 'glug', drone: 'drone', pemburu: 'drone', derek: 'hook' }[m.k]; if (mine) A.play(snd); else A.at(snd, c, m.k === 'telolet' ? 1 : 0.7); if (S.sig && !mine && near && r.camD < 70) this.hud.sigCall?.(r, S); if (!near) return;
    switch (m.k) {
      case 'gaspol': case 'nitro': fx.ring(c.x, c.y, c.z, 0.8, 5, [1.2, 0.5, 0.1], 0.45); for (let i = 0; i < 6; i++) fx.smoke(c.x - Math.sin(c.yaw) * 2.4, c.y, c.z - Math.cos(c.yaw) * 2.4, c.vx, c.vz, [1.7, 0.8, 0.25], 1.3); if (mine) this.objects.labels.pop('GAS!', r, 0.8); break;
      case 'colongan': case 'emp': O.dome(c.x, c.y, c.z, m.k === 'emp' ? 26 : 46, [0.25, 0.8, 1.8], 3, 0.75); fx.ring(c.x, c.y, c.z, 1, m.k === 'emp' ? 24 : 42, [0.2, 0.7, 1.4], 0.7); fx.flash(c.x, c.y + 1, c.z, 6, [0.3, 0.8, 1.6]); for (let i = 0; i < 8; i++) fx.zap(c.x + rr(-3, 3), c.y + rr(0.3, 3), c.z + rr(-3, 3), rr(0.7, 1.4), [0.3, 0.8, 1.6], 0.25); break;
      case 'telolet': for (let k = 0; k < 3; k++) setTimeout(() => this.alive && fx.ring(c.x, c.y, c.z, 1.5, 28, [1.4, 1.1, 0.1], 0.65), k * 130); fx.flash(c.x, c.y + 1, c.z, 5, [1.4, 1.1, 0.2]); this.objects.labels.pop('TELOLET!!', r); if (r.camD < 40) this.rig.shake(0.7); break;
      case 'semprot': case 'pilox': { const fw = [Math.sin(c.yaw), Math.cos(c.yaw)], cs = [[1.7, 0.12, 0.5], [0.1, 1.3, 1.1], [1.7, 1.25, 0.05]]; for (let i = 0; i < 26 * fx.k; i++) { const v = rr(20, 62), a = rr(-0.22, 0.22), dx = fw[0] * Math.cos(a) - fw[1] * Math.sin(a), dz = fw[1] * Math.cos(a) + fw[0] * Math.sin(a), k = cs[i % 3]; fx.sp.emit({ x: c.x + fw[0] * 2.4, y: c.y + rr(0.6, 1.4), z: c.z + fw[1] * 2.4, vx: c.vx + dx * v, vy: rr(1, 6), vz: c.vz + dz * v, drag: 1.3, g: 3, s0: 0.3, s1: rr(1.6, 3), r: k[0], gg: k[1], b: k[2], a: 0.95, a1: 0, fade: 2, rot: rr(0, 6), vr: rr(-1, 1), cell: SPR.asap + (i % 3), life: rr(0.5, 1.1) }); } break; }
      case 'kebalik': fx.ring(c.x, c.y, c.z, 1, 14, [0.7, 0.3, 1.6], 0.7); fx.burst(c.x, c.y + 1.6, c.z, [0.7, 0.3, 1.5], 18, SPR.bintang, 9, 0.32); break;
      case 'tilang': { const f = this.racers.find((q) => q.rank === 1); if (f) { fx.flash(f.c.x, f.c.y + 2, f.c.z, 9, [1.4, 1.4, 1.5], 0.16); } break; }
      case 'perisai': fx.ring(c.x, c.y, c.z, 3, 1, [0.1, 1, 0.85], 0.4); break; case 'seruduk': fx.ring(c.x, c.y, c.z, 1, 7, [1.5, 0.1, 0.1], 0.5); if (mine) this.objects.labels.pop('SERUDUK!', r); break;
      case 'siluman': for (let i = 0; i < 10; i++) fx.haze(c.x + rr(-1, 1), c.y + rr(0, 1), c.z + rr(-1, 1), c.vx * 2, c.vz * 2, 1.3, [0.6, 0.65, 0.95], 0.8); break; case 'tarian': fx.burst(c.x, c.y + 1, c.z, [1.3, 0.4, 1], 20, SPR.bintang, 7, 0.26); break;
      case 'derek': if (R(m.to)) this.objects.labels.pop('NEMPEL!', R(m.to)); break; case 'oli': case 'banjiroli': for (let i = 0; i < 8; i++) fx.sp.emit({ x: c.x - Math.sin(c.yaw) * 2.3, y: c.y + 0.5, z: c.z - Math.cos(c.yaw) * 2.3, vx: c.vx * 0.5 + rr(-4, 4), vy: rr(1, 4), vz: c.vz * 0.5 + rr(-4, 4), g: 12, s0: 0.2, s1: 0.4, r: 0.02, gg: 0.02, b: 0.015, a: 1, a1: 0.6, cell: SPR.cat, life: 0.6 }); break;
      case 'drone': case 'pemburu': fx.flash(c.x, c.y + 1.8, c.z, 2, [0.2, 1.4, 0.5]); break;
    }
  }

  finish(time, pos) {
    if (this.fin !== null) return; const c = this.me.c; this.fin = time; this.finPos = pos; this.me.fin = time; this.phase = 'fin'; this.auto = makeBot({ rid: 0, car: this.me.car, crew: this.me.crew }, this.T, 'santai', rng(7)); this.auto.c = c; this.rig.t = 0; this.hud.finish?.(pos, time, this.racers.length); this.audio.finish?.(pos); this.fx.confetti(c.x + Math.sin(c.yaw) * 8, c.y + 3, c.z + Math.cos(c.yaw) * 8, 120); this.input.release(); this.finT = this.time;
  }

  // ---------- aksi pemain ----------
  use(slot) { const c = this.me.c; if (this.phase !== 'race' || c.fx.spin > 0 || !this.info.skills) return; if (slot === 'sig') { if (this.now < this.sigAt) { this.audio.play('deny'); this.hud.deny?.('sig'); return; } } else if (!this.item) { this.audio.play('deny'); return; } this.net.send({ t: 'use', slot }); }
  nextCam() { this.rig.mode = (this.rig.mode + 1) % 4; this.rig.snap(); this.opt.cam = this.rig.mode; this.app.saveOpt?.(); return this.rig.mode; }
  reset() { if (this.phase !== 'race') return; const c = this.me.c; if (c.speed > 25 && !this.wrong) return; const n = c.nitro, i = c.idx; placeCar(c, this.T, i, clamp(this.T.line[i], -this.T.lim[i], this.T.lim[i])); c.nitro = n; c.fx.ghost = Math.max(c.fx.ghost, 0.8); this.rig.snap(); }

  control(dt) {
    const c = this.me.c, T = this.T, inp = this.input.poll(dt); const rt = this.raceT();
    if (this.phase === 'count') { // injak gas pada saat yang tepat untuk start sempurna
      const on = inp.throttle > 0.5 && !this.input.autoGas ? 1 : inp.nitro ? 1 : 0; if (on && !this.was) this.gasAt = rt; if (!on) this.gasAt = -9; this.was = on; c.throttle = inp.throttle; c.steer = damp(c.steer, inp.steer, 9, dt); const red = c.P.red, want = 1000 + (inp.throttle > 0.1 || on ? red * 0.78 + Math.sin(this.time * 31) * red * 0.03 : 0); c.rpm = damp(c.rpm, want, 6, dt); c.speed = c.vf = 0;
      if (rt >= 0) { this.phase = 'race'; this.hud.go?.(); if (this.gasAt > -0.75 && this.gasAt < 0.05) { c.fx.boost = 1.15; this.hud.big?.(t('START SEMPURNA!'), '#ffd400'); this.audio.play('boost'); this.fx.ring(c.x, c.y, c.z, 1, 6, [1.3, 1, 0.1], 0.5); } } return;
    }
    if (this.phase !== 'race' && this.phase !== 'fin') return; const others = this.racers.filter((r) => r !== this.me).map((r) => r.c); let I = inp, pace = 1; const n = Math.max(1, Math.min(8, Math.ceil(dt / 0.0125))), h = dt / n; let hit = 0, landed = 0, shifted = 0, dEnd = 0, wall = 0; const nit0 = c.nitroOn, drift0 = c.drift, pad0 = c.fx.pad; c.draft = draftOf(c, others, T.len);
    for (let k = 0; k < n; k++) {
      if (this.auto) { pace = driveBot(this.auto, others.concat(c), h, T, 0); I = this.auto.inp; I.nitro = false; I.throttle *= 0.8; } else I = this.assist.apply(c, inp, this.opt.assist ?? 1);
      stepCar(c, I, h, T, { pace }); if (this.phase === 'race') for (const p of T.pads) if (Math.abs(p.s - c.s) < 3.5 && Math.abs(p.lat - c.lat) < 2.3) c.fx.pad = 0.8;
      if (c.fx.tow > 0 && this.racers[this.tow]) { const o = this.racers[this.tow].c; let g = o.s - c.s; if (g < -T.len / 2) g += T.len; if (g < 7) { c.fx.tow = 0; this.tow = -1; } }
      for (const o of others) hit = Math.max(hit, collideCars(c, o, false)); landed = Math.max(landed, c.landed); shifted = c.shifted || shifted; dEnd = Math.max(dEnd, c.driftEnd); wall = Math.max(wall, c.wall);
    }
    // umpan balik
    const A = this.audio, H = this.hud; if (hit > 3) { A.play('crash', clamp(hit / 22, 0.15, 1)); this.rig.shake(clamp(hit / 26, 0.1, 0.9)); this.input.rumble(clamp(hit / 25, 0.2, 1), 0.5, 160); const o = this.racers.filter((r) => r !== this.me).sort((a, b) => a.camD - b.camD)[0]; if (o) this.fx.sparks((c.x + o.c.x) / 2, c.y + 0.5, (c.z + o.c.z) / 2, 0, 0, c.vx, c.vz, 12); }
    if (wall > 5 && this.lastWall < 3) { A.play('crash', clamp(wall / 26, 0.2, 1)); this.rig.shake(clamp(wall / 24, 0.15, 1)); this.input.rumble(clamp(wall / 22, 0.3, 1), 0.6, 200); } this.lastWall = wall; if (landed > 1.5) { A.play('land', clamp(landed / 11, 0.2, 1)); this.rig.shake(clamp(landed / 13, 0.1, 0.7)); this.input.rumble(0.5, 0.4, 140); }
    if (shifted > 0) { A.shift?.(); if (this.me.camD < 30 && Math.random() < 0.7) for (const p of this.me.pipes) { V.set(...p).applyMatrix4(this.me.model.root.matrixWorld); this.fx.pop(V); } } if (c.nitroOn && !nit0) A.play('nitro'); if (c.fx.pad > 0 && pad0 <= 0) { A.play('pad'); this.input.rumble(0.2, 0.6, 120); } if (c.drift && !drift0) A.play('driftin', 0.5);
    if (this.phase === 'race') { if (dEnd > 60) { const p = Math.round(dEnd / 10) * 10; this.stats.drift += p; H.drift?.(p, true); } else if (c.drift) H.drift?.(Math.round(c.driftPts / 10) * 10, false); else H.drift?.(0, false); if (!c.onGround) this.stats.air += dt; this.stats.top = Math.max(this.stats.top, c.speed * 3.6);
      // salah arah & tersangkut
      const f = c.vx * T.tx[c.idx] + c.vz * T.tz[c.idx]; this.wrong = f < -6 ? this.wrong + dt : 0; H.wrong?.(this.wrong > 0.9); this.stuck = c.speed < 1.5 && (inp.throttle > 0.2) && c.fx.spin <= 0 ? this.stuck + dt : 0; if (this.stuck > 3) { this.stuck = 0; this.reset(); } }
  }

  // ---------- satu frame ----------
  frame(dt, warm) {
    this.time += dt; U.uTime.value = this.time % 3600; const now = this.now, me = this.me, rig = this.rig, cam = rig.cam, fx = this.fx, c = me.c; if (!warm) { this.control(dt); if ((this.phase === 'count' || this.phase === 'race' || this.phase === 'fin') && (this.sendT -= dt) <= 0) { this.sendT = Math.max(0, this.sendT + 1 / 30); this.net.state(packState(c, now)); } }
    for (const r of this.racers) if (!r.me) r.remote(dt, now);
    const rt = this.goAt ? this.raceT() : -9; this.mode = rig.mode >= 2 && this.phase === 'race' && !this.input.back ? 'hood' : 'chase'; me.model.root.visible = !(this.mode === 'hood');
    if (this.phase === 'load') rig.intro(dt, me, -9); else if (this.phase === 'count') rig.intro(dt, me, rt); else if (this.phase === 'fin' && this.time - this.finT > 1.6) rig.tv(dt, me); else rig.chase(dt, me, { back: this.input.back, reduce: this.opt.calm, out: this.phase === 'fin' });
    cam.updateMatrixWorld(); fx.begin(); this.objects.update(dt, fx, cam, now); for (const r of this.racers) r.visual(dt, cam, fx, this.objects); this.towLines(fx); this.objects.labels.update(dt); this.objects.flush(); fx.end(dt); this.heads(cam);
    this.world.update(dt, cam, { s: c.s, vx: c.vx, vz: c.vz });
    // lensa: kabur kecepatan, gangguan, kilat
    const P = this.pipe.fx, k = clamp((c.speed - 32) / 50, 0, 1), calm = this.opt.calm ? 0.35 : 1, boost = rig.pull; this.glitch = Math.max(0, damp(this.glitch, c.fx.slow > 0.1 ? 0.5 : 0, 5, dt)); this.flash = damp(this.flash, 0, 6, dt); P.speed = this.phase === 'race' ? (k * 0.34 + boost * 0.42) * calm : 0.05; P.glitch = this.glitch * calm; P.flash = this.flash * calm; P.chroma = (0.25 + boost * 0.9 + (c.fx.invert > 0 ? 1.6 : 0)) * calm; P.sat = c.fx.ghost > 0 ? 0.35 : 1.06; P.vig = 1 + boost * 0.4; P.tint.set(1, 1, 1); if (c.fx.invert > 0) P.tint.set(1.05, 0.86, 1.22);
    if (this.phase === 'race' && c.speed > 46 && calm === 1) this.wind(fx, cam, c, dt, boost);
    this.pipe.render(this.scene, cam, c); if (!warm) { this.hud.frame?.(dt, this, rt); this.audio.frame?.(dt, this); }
  }
  // Garis angin tipis di tepi layar saat ngebut.
  wind(fx, cam, c, dt, boost) { for (let n = fx.rate('wind', clamp((c.speed - 46) * 1.4, 0, 46) * (1 + boost), dt); n > 0; n--) { const a = rr(0, 6.28), d = rr(2.2, 5.5); V.set(Math.cos(a) * d, Math.abs(Math.sin(a)) * d * 0.7 - 0.6, -rr(14, 26)).applyQuaternion(cam.quaternion).add(cam.position); fx.sp.emit({ x: V.x, y: V.y, z: V.z, vx: c.vx * 0.12, vy: 0, vz: c.vz * 0.12, s0: 0.012, s1: 0.012, r: 1.1, gg: 1.2, b: 1.4, a: 0.35, a1: 0, add: 1, cell: SPR.percik, life: 0.22, st: 0.16 + c.speed * 0.002 }); } }
  towLines(fx) { for (const r of this.racers) { if (r.c.fx.tow <= 0) continue; const to = this.racers[r.me ? this.tow : r.towTo]; if (!to || to === r) continue; const a = r.c, b = to.c, x0 = a.x + Math.sin(a.yaw) * 2.1, z0 = a.z + Math.cos(a.yaw) * 2.1, y0 = a.y + 0.45, x1 = b.x - Math.sin(b.yaw) * 2.2, z1 = b.z - Math.cos(b.yaw) * 2.2, y1 = b.y + 0.5, n = 6; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, w = Math.sin(this.time * 30 + i * 2) * 0.06; fx.sp.push(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + w, z0 + (z1 - z0) * f, 0.09, SPR.percik, 1.2, 3.4, 3.2, 0.95, 1, 0, 0, (x1 - x0) / n / 1.6, (y1 - y0) / n / 1.6, (z1 - z0) / n / 1.6, 1); } } }
  // Sorot lampu depan: mobil sendiri + yang terdekat.
  heads(cam) { const n = this.pipe.q.heads, L4 = U.uHeadP.value, D4 = U.uHeadD.value; const l = this.racers.filter((r) => r !== this.me && r.camD < 80 && r.c.fx.slow <= 0).sort((a, b) => a.camD - b.camD), use = [this.me, ...l].slice(0, n), k = this.world.th.headK ?? 1; for (let i = 0; i < 4; i++) { const r = use[i]; if (!r) { L4[i].w = 0; continue; } const c = r.c, h = c.yaw + (r.me ? c.spinA : 0); L4[i].set(c.x + Math.sin(h) * 1.9, c.y + 0.62, c.z + Math.cos(h) * 1.9, (r === this.me && c.fx.slow > 0 ? 0.2 : 1) * k * (i ? 0.75 : 1)); D4[i].set(Math.sin(h), c.slope - 0.012, Math.cos(h)).normalize(); } void cam; }

  dispose() { this.alive = false; this.input.active = false; this.objects.dispose(); this.fx.dispose(); for (const r of this.racers) r.dispose(); this.world.dispose(); const P = this.pipe.fx; Object.assign(P, { speed: 0, glitch: 0, flash: 0, chroma: 0, sat: 1.06, vig: 1 }); P.tint.set(1, 1, 1); }
}
Race.prototype.alive = true;
const V = new THREE.Vector3(), L = {};
void mod; void wrapPi; void makeCar;
