// Titik awal: memastikan browser sanggup, lalu menyalakan aplikasi.
import { t } from './i18n.js';
const fail = (j, d) => { document.getElementById('ui').innerHTML = `<div class="gagal"><h1 class="gr" style="font-size:3rem;color:#ffd400;margin-bottom:.6rem">${t(j)}</h1><p>${t(d)}</p></div>`; };
const ok = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (!ok) fail('Browser ini belum kuat', 'Game ini butuh WebGL 2. Pakai Chrome, Edge, Firefox, atau Safari terbaru, dan pastikan akselerasi grafis menyala.');
else import('./app.js').then(({ App }) => { const a = new App(); window.aspal = a; return a.boot(); }).catch((e) => { console.error(e); fail('Mesinnya mogok', 'Ada bagian yang gagal dimuat. Muat ulang halaman ini. Kalau masih mogok, coba browser lain.'); });
