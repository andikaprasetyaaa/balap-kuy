// Menjaga kedua bahasa tetap lengkap: setiap teks di kode dan data harus punya terjemahan Inggris, dan sebaliknya.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EN, angka, getLang, luput, setLang, t } from '../public/js/i18n.js';
import { ARENAS } from '../shared/arenas.js';
import { CREW } from '../shared/crew.js';
import { CARS, LIVERIES } from '../shared/cars.js';
import { SKILLS } from '../shared/skills.js';
import { DIFFS } from '../shared/ai.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), JS = path.join(ROOT, 'public', 'js');
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.js') && e.name !== 'i18n.js' ? [path.join(d, e.name)] : []));
const literals = (s) => [...s.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")).filter(Boolean);
// Argumen pertama tiap panggilan t(...) atau tr(...).
function firstArgs(src) {
  const out = [];
  for (const m of src.matchAll(/(?<![\w.$])tr?\(/g)) { let i = m.index + m[0].length, d = 0, q = ''; const a = i; for (; i < src.length; i++) { const c = src[i]; if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; } if (c === "'" || c === '`' || c === '"') q = c; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) { if (d-- === 0) break; } else if (c === ',' && d === 0) break; } out.push(src.slice(a, i)); }
  return out;
}
const table = (file, name) => { const s = fs.readFileSync(path.join(JS, file), 'utf8'), i = s.indexOf(`const ${name} = [`); assert.ok(i >= 0, `${name} di ${file}`); let d = 0, k = s.indexOf('[', i); const a = k; for (; ; k++) { if (s[k] === '[') d++; else if (s[k] === ']' && --d === 0) break; } return literals(s.slice(a, k + 1)); };

const used = new Set(['Kurangi lap', 'Tambah lap', 'Kurangi bot', 'Tambah bot', 'Markas {n}']);
for (const f of files(JS)) for (const a of firstArgs(fs.readFileSync(f, 'utf8'))) if (!/^\s*[a-z]+\s*===?/.test(a) || a.includes('?')) for (const l of literals(a.replace(/\w+(\.\w+|\[[^\]]*\])*\s*===\s*'[^']*'/g, ''))) used.add(l);
for (const a of ARENAS) for (const k of ['name', 'tag', 'level', 'desc', 'weather']) used.add(a[k]);
for (const c of CREW) for (const k of ['alias', 'crew', 'bio', 'quote']) used.add(c[k]);
for (const c of CARS) used.add(c.nick); for (const l of LIVERIES) used.add(l.name); for (const s of Object.values(SKILLS)) { used.add(s.name); used.add(s.desc); } for (const d of Object.values(DIFFS)) used.add(d.name);
for (const [f, n] of [['ui/icons.js', 'EMOTES'], ['game/camera.js', 'CAMS'], ['game/objects.js', 'WORDS'], ['game/assist.js', 'BANTU'], ['store.js', 'NICK'], ['store.js', 'RANKS'], ['ui/screens.js', 'TIPS'], ['ui/screens.js', 'TRIK'], ['game/hud.js', 'ORD']]) for (const l of table(f, n)) used.add(l);
{ const s = fs.readFileSync(path.join(JS, 'ui/screens.js'), 'utf8'), i = s.indexOf('const nav = ['), blk = s.slice(i, s.indexOf(']];', i)); for (const r of blk.split('],')) { const l = literals(r); used.add(l[3]); used.add(l[4]); } } // kartu menu utama
for (const m of fs.readFileSync(path.join(JS, 'main.js'), 'utf8').matchAll(/fail\(('.*?'), ('.*?')\)/g)) for (const l of literals(m[0])) used.add(l);
for (const m of fs.readFileSync(path.join(ROOT, 'server', 'hub.js'), 'utf8').matchAll(/ m: '([^']+)'/g)) used.add(m[1]);
for (const m of fs.readFileSync(path.join(JS, 'gfx/pipeline.js'), 'utf8').matchAll(/label: '([^']+)'/g)) used.add(m[1]);

test('setiap teks punya terjemahan Inggris', () => { const miss = [...used].filter((s) => !(s in EN)); assert.deepEqual(miss, []); });
test('kamus tidak menyimpan teks yang sudah tidak dipakai', () => { const extra = Object.keys(EN).filter((s) => !used.has(s)); assert.deepEqual(extra, []); });
test('isian {..} sama di kedua bahasa', () => { const slots = (s) => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort(); for (const [id, en] of Object.entries(EN)) assert.deepEqual(slots(en), slots(id), id); });
test('ganti bahasa, bentuk jamak, dan urutan', () => {
  const old = getLang(); setLang('en'); assert.equal(t('{n} lap', { n: 1 }), '1 lap'); assert.equal(t('{n} lap', { n: 3 }), '3 laps'); assert.deepEqual([1, 2, 3, 4, 10].map((n) => t('Finis ke-{n}', { n })), ['Finished 1st', 'Finished 2nd', 'Finished 3rd', 'Finished 4th', 'Finished 10th']); assert.equal(t('FINIS KE-{n}', { n: 5 }), 'FINISHED 5TH'); assert.equal(angka(1234.5, 1), '1,234.5'); luput.clear(); assert.equal(t('teks asing'), 'teks asing'); assert.ok(luput.has('teks asing'));
  setLang('id'); assert.equal(t('{n} lap', { n: 3 }), '3 lap'); assert.equal(angka(1234.5, 1), '1.234,5'); setLang(old);
});
