// Potongan kecil pembangun antarmuka.
import { icon } from './icons.js';
import { esc } from '../game/hud.js';
import { angka, getLang, t } from '../i18n.js';
import qrcode from '../../vendor/qrcode.mjs';

export const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
export const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
// Memberi browser kesempatan menggambar, tapi tetap jalan walau tab sedang tersembunyi.
export const breathe = () => new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r); }); });
export { angka, t };
export const portrait = (id) => `img/kru-${id}.webp`;
// Pemilih bahasa: tombolnya ditangani app.js lewat data-lang.
export const bahasa = () => `<div class="seg bhs" role="group" aria-label="${t('Bahasa')}">${[['id', 'ID', 'Bahasa Indonesia'], ['en', 'EN', 'English']].map(([k, s, l]) => `<button type="button" data-lang="${k}" lang="${k}" title="${l}" aria-label="${l}" aria-pressed="${getLang() === k}">${s}</button>`).join('')}</div>`;

export const head = (title, sub = '', { c = 'var(--p)', extra = '', back = t('Kembali') } = {}) => `<header class="kepala"><button class="balik" type="button" data-a="balik" aria-label="${back}">${icon('kiri')}</button><div><h2 class="gr" style="--hc:${c}">${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><span class="sp"></span>${extra}</header>`;
export const row = (label, sub, ctl) => `<div class="br"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span>${ctl}</div>`;
export const seg = (k, list, v, label) => `<div class="seg" role="group" aria-label="${label}" data-seg="${k}">${list.map(([q, l]) => `<button type="button" data-v="${q}" aria-pressed="${String(q) === String(v)}">${l}</button>`).join('')}</div>`;
export const tog = (k, v, label) => `<button type="button" class="tog" role="switch" aria-checked="${!!v}" aria-label="${label}" data-tog="${k}"></button>`;
export const step = (k, v, a, b, label) => `<div class="step" data-step="${k}" data-min="${a}" data-max="${b}"><button type="button" data-d="-1" aria-label="${t(`Kurangi ${label}`)}">−</button><b aria-live="polite">${v}</b><button type="button" data-d="1" aria-label="${t(`Tambah ${label}`)}">+</button></div>`;
export const range = (k, v, label) => `<input type="range" min="0" max="100" step="5" value="${v}" data-range="${k}" aria-label="${label}" style="--v:${v}%">`;
export const bars = (list) => `<div class="stt">${list.map(([l, v, c]) => `<span>${l}</span><div class="bar" style="--c:${c || 'var(--y)'}"><i style="--n:${v}"></i></div><b>${v}</b>`).join('')}</div>`;

// Menyambungkan kendali di atas ke objek nilai S; change(k, v) dipanggil tiap kali berubah.
export function bind(root, S, change) {
  let tm = 0; const stop = () => { clearTimeout(tm); clearInterval(tm); };
  const bump = (g, d) => { const k = g.dataset.step, v = Math.max(+g.dataset.min, Math.min(+g.dataset.max, S[k] + d)); if (v === S[k]) return; S[k] = v; g.children[1].textContent = v; change(k, v); };
  root.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-step] button'); if (!b) return; stop(); tm = setTimeout(() => { tm = setInterval(() => bump(b.parentNode, +b.dataset.d), 90); }, 420); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(n, stop, true);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const g = b.closest('[data-seg]'), s = b.closest('[data-step]');
    if (g) { const k = g.dataset.seg, v = typeof S[k] === 'number' ? +b.dataset.v : b.dataset.v; S[k] = v; for (const q of g.children) q.setAttribute('aria-pressed', q === b); change(k, v); } else if (s) bump(s, +b.dataset.d); else if (b.dataset.tog) { const k = b.dataset.tog; S[k] = !S[k]; b.setAttribute('aria-checked', S[k]); change(k, S[k]); }
  });
  root.addEventListener('input', (e) => { const k = e.target.dataset?.range; if (!k) return; S[k] = +e.target.value; e.target.style.setProperty('--v', `${S[k]}%`); change(k, S[k]); });
}
export function refresh(root, S) { // menyamakan tampilan kendali dengan nilai terbaru
  for (const g of root.querySelectorAll('[data-seg]')) for (const b of g.children) b.setAttribute('aria-pressed', b.dataset.v === String(S[g.dataset.seg])); for (const s of root.querySelectorAll('[data-step]')) s.children[1].textContent = S[s.dataset.step]; for (const t of root.querySelectorAll('[data-tog]')) t.setAttribute('aria-checked', !!S[t.dataset.tog]);
}

export function qrCanvas(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), k = 6, c = document.createElement('canvas'); c.width = c.height = n * k; c.setAttribute('role', 'img'); c.setAttribute('aria-label', t('Kode QR menuju {u}', { u: text })); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#0d0d10'; for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) if (q.isDark(r, i)) g.fillRect(i * k, r * k, k, k); return c;
}
// Berpindah fokus dengan panah keyboard atau D-pad.
export function moveFocus(dir) {
  const box = document.querySelector('#modal > *') || document.querySelector('#ui > *'); if (!box) return; const all = [...box.querySelectorAll('button, input, a[href]')].filter((n) => !n.disabled && n.offsetParent !== null); if (!all.length) return; const cur = all.includes(document.activeElement) ? document.activeElement : null; if (!cur) { (box.querySelector('.utama, [aria-pressed="true"], .btn') || all[0]).focus(); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, X = { left: -1, right: 1 }[dir] || 0, Y = { up: -1, down: 1 }[dir] || 0; let best = null, bd = 1e9;
  for (const n of all) { if (n === cur) continue; const b = n.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay, f = dx * X + dy * Y; if (f < 4) continue; const gapX = Math.max(0, Math.abs(dx) - (a.width + b.width) / 2), gapY = Math.max(0, Math.abs(dy) - (a.height + b.height) / 2), side = X ? gapY : gapX, d = (X ? gapX : gapY) + side * 3 + Math.abs(X ? dy : dx) * 0.15; if (d < bd) { bd = d; best = n; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
export { esc, icon };

// Nama mobil pendek untuk daftar yang sempit.
export const carShort = (c) => c.name.replace(/ (GT-Apex|V·spec II|426 HEMI)$/, '');
