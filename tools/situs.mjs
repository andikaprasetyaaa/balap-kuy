// Mengekspor versi main-sendiri untuk web statis apa pun: node tools/situs.mjs <folder kosong>
// Mode satu Wi-Fi disembunyikan di versi ini karena membutuhkan server.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = process.argv[2];
if (!arg) { console.error('Pakai: node tools/situs.mjs <folder kosong>'); process.exit(1); }
const OUT = path.resolve(arg);
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) { console.error(`Folder ${OUT} tidak kosong. Pilih folder lain.`); process.exit(1); }

const keep = (src) => !path.basename(src).startsWith('.');
fs.cpSync(path.join(ROOT, 'public'), OUT, { recursive: true, filter: keep });
fs.cpSync(path.join(ROOT, 'shared'), path.join(OUT, 'shared'), { recursive: true, filter: keep });

// Di server Node, /shared sejajar dengan isi public. Di sini naik satu folder lebih sedikit, supaya jalan juga di alamat seperti contoh.com/game/.
for (const f of fs.readdirSync(path.join(OUT, 'js'), { recursive: true })) {
  if (!f.endsWith('.js')) continue;
  const p = path.join(OUT, 'js', f), s = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, s.replace(/(['"])\.\.\/((?:\.\.\/)+shared\/)/g, '$1$2'));
}
const html = path.join(OUT, 'index.html');
fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace('<html lang="id">', '<html lang="id" data-solo>'));

const all = fs.readdirSync(OUT, { recursive: true }).map((f) => fs.statSync(path.join(OUT, f))).filter((s) => s.isFile());
console.log(`${all.length} berkas, ${(all.reduce((a, s) => a + s.size, 0) / 1e6).toFixed(1)} MB di ${OUT}`);
