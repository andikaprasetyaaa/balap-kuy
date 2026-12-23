import { dict } from './mathx.js';

// Karakter orisinal. Total stat 25 untuk semua supaya adil.
// gas = akselerasi, setir = cengkeraman, drift, nitro, mental = cepat pulih & cooldown skill.
export const CREW = [
  {
    id: 'raka', name: 'Raka', alias: 'Si Knalpot', crew: 'Geng Knalpot Bocor', skill: 'gaspol', color: '#ff5a1f',
    bio: 'Ketua geng yang sudah insaf bikin onar. Pelindung bahunya pipa knalpot bekas, masih panas.', quote: 'Rem itu buat yang ragu.',
    stat: { gas: 7, setir: 4, drift: 4, nitro: 6, mental: 4 },
  },
  {
    id: 'volt', name: 'Voltara', alias: 'Ratu Korslet', crew: 'Kabel Ruwet', skill: 'colongan', color: '#2fa8ff',
    bio: 'Peretas lampu merah se-kota. Zirahnya dialiri 220 volt, jadi jangan salaman.', quote: 'Mesinmu? Sudah kupinjam sebentar.',
    stat: { gas: 5, setir: 6, drift: 4, nitro: 4, mental: 6 },
  },
  {
    id: 'beton', name: 'Beton', alias: 'Tembok Berjalan', crew: 'Jatah Preman Insaf', skill: 'seruduk', color: '#ff2b2b',
    bio: 'Mantan penjaga parkir berzirah beton. Lebih lebar dari spion truk.', quote: 'Permisi. Atau minggir.',
    stat: { gas: 6, setir: 4, drift: 3, nitro: 5, mental: 7 },
  },
  {
    id: 'bayu', name: 'Bayu Caping', alias: 'Angin Malam', crew: 'Sawah Digital', skill: 'siluman', color: '#8fa2ff',
    bio: 'Roh sawah dari akar hitam. Muncul dari kabut, hilang sebelum garis finis dibongkar.', quote: '...',
    stat: { gas: 5, setir: 7, drift: 5, nitro: 4, mental: 4 },
  },
  {
    id: 'oli', name: 'Jaka Oli', alias: 'Montir Sableng', crew: 'Bengkel 24 Jam', skill: 'banjiroli', color: '#e0b400',
    bio: 'Bisa membongkar mesin sambil merem. Masalahnya, dia sering merem.', quote: 'Tenang, bautnya cuma sisa tiga.',
    stat: { gas: 6, setir: 5, drift: 4, nitro: 6, mental: 4 },
  },
  {
    id: 'nyai', name: 'Nyai Neon', alias: 'Penguasa Pasar Malam', crew: 'Lapak Terakhir', skill: 'semprot', color: '#ff2e7e',
    bio: 'Ratu pasar malam dengan kebaya menyala. Semua mural di kota ini karyanya.', quote: 'Kotamu butuh warna, sayang.',
    stat: { gas: 4, setir: 5, drift: 5, nitro: 5, mental: 6 },
  },
  {
    id: 'telolet', name: 'Buto Telolet', alias: 'Raja Klakson', crew: 'Armada Malam', skill: 'telolet', color: '#ffd400',
    bio: 'Raksasa hutan yang pensiun jadi sopir bus malam. Klaksonnya ikut pensiun ke mobil ini.', quote: 'Om telolet, om? SIAP.',
    stat: { gas: 6, setir: 4, drift: 4, nitro: 5, mental: 6 },
  },
  {
    id: 'dewi', name: 'Dewi Drift', alias: 'Penari Puncak', crew: 'Kabut Pagi', skill: 'tarian', color: '#ff7ad9',
    bio: 'Belajar nyetir di jalan kebun teh. Tikungan adalah panggungnya.', quote: 'Lurus itu membosankan.',
    stat: { gas: 4, setir: 5, drift: 8, nitro: 5, mental: 3 },
  },
  {
    id: 'kaleng', name: 'K-L3NG', alias: 'Robot Rongsok', crew: 'Lapak Besi Tua', skill: 'pemburu', color: '#39ff6a',
    bio: 'Dirakit dari kulkas, motor bebek, dan dendam. Bahan bakarnya kopi tubruk.', quote: 'BIP. KAMU LAMBAT. BIP.',
    stat: { gas: 5, setir: 6, drift: 3, nitro: 5, mental: 6 },
  },
  {
    id: 'mbah', name: 'Mbah Digital', alias: 'Sesepuh Server', crew: 'Padepokan Wi-Fi', skill: 'kebalik', color: '#9d5cff',
    bio: 'Topengnya berumur 300 tahun, Wi-Fi-nya baru. Kata sandinya rahasia.', quote: 'Kiri itu kanan, Nak. Percayalah.',
    stat: { gas: 4, setir: 6, drift: 4, nitro: 4, mental: 7 },
  },
];
export const CREWMATE = dict(CREW);
