// Kontrol: keyboard, gamepad, dan layar sentuh digabung jadi satu input mobil.
import { clamp, damp } from '../../../shared/mathx.js';

const MAP = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'rem', KeyS: 'rem', ArrowLeft: 'kiri', KeyA: 'kiri', ArrowRight: 'kanan', KeyD: 'kanan', Space: 'drift', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro', KeyB: 'belakang', KeyE: 'sig', KeyX: 'sig', KeyQ: 'item', Enter: 'item', KeyZ: 'item', KeyC: 'cam', KeyR: 'reset', Escape: 'pause', KeyP: 'pause', KeyM: 'bisu', KeyF: 'layar' };
export class Input {
  constructor() {
    this.k = new Set(); this.s = { steer: 0, throttle: 0, brake: 0, handbrake: false, nitro: false, analog: false }; this.touch = { steer: 0, gas: 0, brake: 0, drift: false, nitro: false, back: false, on: false }; this.cb = {}; this.active = false; this.back = false; this.pad = null; this.prev = {}; this.autoGas = false; this.last = 'keys'; this.gs = 0;
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return; const a = MAP[e.code]; if (this.active) this.last = 'keys';
      if (/^Digit[0-9]$/.test(e.code) && this.active && !e.repeat) { this.fire('emote', (+e.code.slice(5) + 9) % 10); return; }
      if (!a || e.metaKey || e.ctrlKey || e.altKey) return; if (this.active && !['layar'].includes(a)) e.preventDefault(); if (e.repeat) return; this.k.add(a); if (['sig', 'item', 'cam', 'reset', 'pause', 'bisu', 'layar'].includes(a) && (this.active || a === 'pause' || a === 'bisu' || a === 'layar')) this.fire(a);
    });
    addEventListener('keyup', (e) => { const a = MAP[e.code]; if (a) this.k.delete(a); }); addEventListener('blur', () => { this.k.clear(); this.fire('blur'); });
  }
  on(n, f) { this.cb[n] = f; } fire(n, v) { this.cb[n]?.(v); }
  gamepad() {
    let g = null; try { for (const q of navigator.getGamepads?.() || []) if (q && q.connected && q.mapping === 'standard') { g = q; break; } } catch { return null; } if (!g) { this.pad = null; return null; }
    const b = (i) => g.buttons[i]?.value ?? 0, dz = (v) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88); const o = { steer: dz(g.axes[0] || 0), gas: b(7), rem: b(6), drift: b(1) > 0.5 || b(5) > 0.5, nitro: b(0) > 0.5, back: b(4) > 0.5, any: 0 }; if (b(14)) o.steer = -1; if (b(15)) o.steer = 1;
    for (const [n, i] of [['item', 2], ['sig', 3], ['pause', 9], ['cam', 8], ['reset', 11]]) { const d = b(i) > 0.5; if (d && !this.prev[n]) { this.last = 'pad'; this.fire(n); } this.prev[n] = d; } if (Math.abs(o.steer) + o.gas + o.rem > 0.3 || o.drift || o.nitro) this.last = 'pad'; this.pad = g; return o;
  }
  rumble(s, w, ms) { if (this.last === 'pad') try { this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: w }); } catch { /* tidak didukung */ } else if (this.last === 'touch' && s > 0.4) try { navigator.vibrate?.(Math.min(60, ms / 4)); } catch { /* tidak didukung */ } }
  poll(dt) {
    const k = this.k, s = this.s, t = this.touch, g = this.gamepad(); let st = (k.has('kanan') ? 1 : 0) - (k.has('kiri') ? 1 : 0); s.analog = false; if (t.on && Math.abs(t.steer) > 0.02) { st = t.steer; s.analog = true; } if (g && Math.abs(g.steer) > 0.02 && !st) { st = Math.sign(g.steer) * Math.abs(g.steer) ** 1.35; s.analog = true; }
    s.steer = clamp(st, -1, 1); s.brake = Math.max(k.has('rem') ? 1 : 0, t.brake, g?.rem || 0); s.throttle = Math.max(k.has('gas') ? 1 : 0, t.gas, g?.gas || 0, this.autoGas && this.last !== 'pad' && s.brake < 0.1 ? 1 : 0); s.handbrake = k.has('drift') || t.drift || !!g?.drift; s.nitro = k.has('nitro') || t.nitro || !!g?.nitro; if (!this.active) { s.steer = s.brake = s.throttle = 0; s.handbrake = s.nitro = false; } this.back = k.has('belakang') || t.back || !!g?.back; this.gs = damp(this.gs, s.throttle, 8, dt); return s;
  }
  release() { this.k.clear(); Object.assign(this.touch, { steer: 0, gas: 0, brake: 0, drift: false, nitro: false, back: false }); }
}
