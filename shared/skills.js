// Skill khas tiap karakter (sig) dan skill sekali pakai dari kotak di lintasan (item).
export const SKILLS = {
  // --- khas karakter ---
  gaspol: { sig: 1, name: 'Gas Pol', cd: 20, dur: 3.4, color: '#ff5a1f', desc: 'Semburan nitro 3,4 detik tanpa menguras tabung, plus isi nitro.' },
  colongan: { sig: 1, name: 'EMP Colongan', cd: 25, dur: 1.9, range: 95, back: 18, color: '#2fa8ff', desc: 'Gelombang listrik mematikan mesin lawan di depan dan sekitarmu.' },
  seruduk: { sig: 1, name: 'Seruduk Banteng', cd: 22, dur: 5, color: '#ff2b2b', desc: 'Mobil jadi seberat truk 5 detik. Siapa pun yang tersenggol terpental.' },
  siluman: { sig: 1, name: 'Mode Siluman', cd: 23, dur: 4.6, color: '#b9c4ff', desc: 'Tembus pandang: menembus mobil lain dan kebal semua serangan.' },
  banjiroli: { sig: 1, name: 'Banjir Oli', cd: 21, color: '#c9a400', desc: 'Menumpahkan tiga genangan oli sekaligus di belakangmu.' },
  semprot: { sig: 1, name: 'Hujan Pilox', cd: 25, dur: 3.6, range: 170, color: '#ff2e7e', desc: 'Kaca depan semua lawan di depanmu disemprot cat neon.' },
  telolet: { sig: 1, name: 'Telolet Maut', cd: 20, dur: 0.9, range: 30, color: '#ffd400', desc: 'Klakson raksasa yang melempar semua mobil di sekitarmu ke pinggir.' },
  tarian: { sig: 1, name: 'Tarian Aspal', cd: 22, dur: 6, color: '#ff7ad9', desc: 'Cengkeraman sempurna, dan drift mengisi nitro tiga kali lipat.' },
  pemburu: { sig: 1, name: 'Drone Pemburu', cd: 25, dur: 1.15, color: '#39ff6a', desc: 'Drone mengejar pembalap di depanmu dan membuatnya melintir.' },
  kebalik: { sig: 1, name: 'Kutukan Kebalik', cd: 26, dur: 2.7, range: 220, color: '#9d5cff', desc: 'Setir tiga lawan terdekat di depan jadi terbalik kiri-kanan.' },
  // --- dari kotak skill ---
  nitro: { name: 'Nitro Kilat', dur: 2.1, color: '#ff8a1f', desc: 'Dorongan instan.', w: [1, 3] },
  perisai: { name: 'Perisai Neon', dur: 7, color: '#19f0d0', desc: 'Menahan satu serangan.', w: [4, 1.5] },
  oli: { name: 'Oli Tumpah', color: '#c9a400', desc: 'Genangan licin di belakang mobil.', w: [4, 0.6] },
  drone: { name: 'Drone Iseng', dur: 1.05, color: '#39ff6a', desc: 'Mengejar mobil di depan.', w: [0, 2.4] },
  emp: { name: 'EMP Mini', dur: 1.4, range: 55, back: 14, color: '#2fa8ff', desc: 'Setrum lawan di dekatmu.', w: [1, 1.8] },
  pilox: { name: 'Semprot Pilox', dur: 2.8, range: 110, color: '#ff2e7e', desc: 'Kaca lawan di depan kena cat.', w: [0, 1.6] },
  derek: { name: 'Tali Derek', dur: 2.6, range: 130, color: '#ffffff', desc: 'Menarikmu ke mobil di depan.', w: [0, 2] },
  tilang: { name: 'Kamera Tilang', dur: 2.6, color: '#ff3b3b', desc: 'Pemimpin balapan kena tilang: laju dibatasi.', w: [0, 0.9] },
};
export const ITEMS = Object.keys(SKILLS).filter((k) => !SKILLS[k].sig);

// Memilih item: posisi depan cenderung dapat alat bertahan, posisi belakang dapat alat mengejar.
export function rollItem(rand, rank, count) {
  const f = count > 1 ? (rank - 1) / (count - 1) : 0.5;
  const ws = ITEMS.map((k) => {
    const [a, b] = SKILLS[k].w;
    return rank === 1 && a === 0 ? 0 : a + (b - a) * f;
  });
  let r = rand() * ws.reduce((s, v) => s + v, 0);
  for (let i = 0; i < ITEMS.length; i++) if ((r -= ws[i]) <= 0) return ITEMS[i];
  return 'nitro';
}
