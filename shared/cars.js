import { dict } from './mathx.js';

// Daftar mobil dunia nyata.
// real  = spesifikasi asli (angka pabrikan / pengujian umum), ditampilkan di garasi.
// game  = nilai 0-100 untuk permainan. Totalnya sama (350) supaya semua mobil punya peluang menang.
export const CARS = [
  {
    id: 'r34', brand: 'Nissan', name: 'Skyline GT-R V·spec II', code: 'BNR34', year: 2000, nick: 'Si Biru Legenda',
    real: { engine: 'RB26DETT 2.6L I6 twin-turbo', ps: 280, nm: 392, kg: 1560, drive: 'AWD', t100: 4.9, vmax: 250, dim: [4600, 1785, 1360], wb: 2665 },
    game: { top: 70, acc: 76, grip: 82, drift: 62, nitro: 60 },
    engine: { cyl: 6, layout: 'I', turbo: 1, red: 8000, gears: 6 },
    colors: ['#1f4fd6', '#e9ebee', '#5b6068', '#141518', '#7a2bd6', '#c8102e'],
  },
  {
    id: 'supra', brand: 'Toyota', name: 'Supra RZ', code: 'JZA80', year: 1997, nick: 'Raja Tarikan Atas',
    real: { engine: '2JZ-GTE 3.0L I6 twin-turbo', ps: 280, nm: 451, kg: 1510, drive: 'RWD', t100: 5.1, vmax: 250, dim: [4520, 1810, 1275], wb: 2550 },
    game: { top: 80, acc: 72, grip: 64, drift: 66, nitro: 68 },
    engine: { cyl: 6, layout: 'I', turbo: 1, red: 7200, gears: 6 },
    colors: ['#ff6a13', '#d7dadd', '#c3121f', '#101114', '#f3c300', '#1c7a4a'],
  },
  {
    id: 'rx7', brand: 'Mazda', name: 'RX-7 Spirit R', code: 'FD3S', year: 2002, nick: 'Rotari Menjerit',
    real: { engine: '13B-REW 1.3L rotary twin-turbo', ps: 280, nm: 314, kg: 1270, drive: 'RWD', t100: 5.1, vmax: 250, dim: [4285, 1760, 1230], wb: 2425 },
    game: { top: 68, acc: 70, grip: 74, drift: 80, nitro: 58 },
    engine: { cyl: 3, layout: 'R', turbo: 1, red: 9000, gears: 5 },
    colors: ['#f2c200', '#c40f1c', '#6e747b', '#f0f1f3', '#0e0f12', '#2160c4'],
  },
  {
    id: 'ae86', brand: 'Toyota', name: 'Sprinter Trueno GT-Apex', code: 'AE86', year: 1986, nick: 'Penari Gunung',
    real: { engine: '4A-GEU 1.6L I4', ps: 130, nm: 149, kg: 940, drive: 'RWD', t100: 8.5, vmax: 195, dim: [4205, 1625, 1335], wb: 2400 },
    game: { top: 46, acc: 58, grip: 76, drift: 98, nitro: 72 },
    engine: { cyl: 4, layout: 'I', turbo: 0, red: 7800, gears: 5 },
    colors: ['#f2f2ee', '#c8191f', '#d8a615', '#2c3f8f', '#1b1c1f', '#3f8f5b'],
  },
  {
    id: 'ek9', brand: 'Honda', name: 'Civic Type R', code: 'EK9', year: 1998, nick: 'VTEC Anak Gang',
    real: { engine: 'B16B 1.6L I4 VTEC', ps: 185, nm: 160, kg: 1050, drive: 'FWD', t100: 6.7, vmax: 225, dim: [4180, 1695, 1360], wb: 2620 },
    game: { top: 52, acc: 64, grip: 92, drift: 56, nitro: 86 },
    engine: { cyl: 4, layout: 'I', turbo: 0, red: 8900, gears: 5 },
    colors: ['#f4f3ea', '#c4121a', '#f2b705', '#17181b', '#8f959c', '#1f55b5'],
  },
  {
    id: 'evo9', brand: 'Mitsubishi', name: 'Lancer Evolution IX', code: 'CT9A', year: 2005, nick: 'Reli Pasar Malam',
    real: { engine: '4G63 2.0L I4 turbo MIVEC', ps: 280, nm: 400, kg: 1410, drive: 'AWD', t100: 5.0, vmax: 250, dim: [4490, 1770, 1450], wb: 2625 },
    game: { top: 64, acc: 82, grip: 88, drift: 60, nitro: 56 },
    engine: { cyl: 4, layout: 'I', turbo: 1, red: 7600, gears: 6 },
    colors: ['#c8141c', '#eef0f1', '#1d4fb8', '#7d838a', '#111216', '#f0c40c'],
  },
  {
    id: 'm3csl', brand: 'BMW', name: 'M3 CSL', code: 'E46', year: 2003, nick: 'Juragan Tikungan',
    real: { engine: 'S54B32HP 3.2L I6', ps: 360, nm: 370, kg: 1385, drive: 'RWD', t100: 4.9, vmax: 250, dim: [4492, 1780, 1365], wb: 2729 },
    game: { top: 72, acc: 72, grip: 80, drift: 72, nitro: 54 },
    engine: { cyl: 6, layout: 'I', turbo: 0, red: 8000, gears: 6 },
    colors: ['#a9b0b8', '#17191c', '#2f5fc0', '#f0f1f2', '#e2b500', '#8a1c22'],
  },
  {
    id: 'gt3rs', brand: 'Porsche', name: '911 GT3 RS', code: '992', year: 2023, nick: 'Sayap Lebar',
    real: { engine: '4.0L flat-6', ps: 525, nm: 465, kg: 1450, drive: 'RWD', t100: 3.2, vmax: 296, dim: [4572, 1900, 1322], wb: 2457 },
    game: { top: 78, acc: 84, grip: 94, drift: 44, nitro: 50 },
    engine: { cyl: 6, layout: 'B', turbo: 0, red: 9000, gears: 7 },
    colors: ['#eceff1', '#3fbf3f', '#d71920', '#1b1c20', '#1a6fd1', '#f6c700'],
  },
  {
    id: 'svj', brand: 'Lamborghini', name: 'Aventador SVJ', code: 'LP770-4', year: 2019, nick: 'Banteng Ngamuk',
    real: { engine: '6.5L V12', ps: 770, nm: 720, kg: 1525, drive: 'AWD', t100: 2.8, vmax: 350, dim: [4943, 2098, 1136], wb: 2700 },
    game: { top: 98, acc: 92, grip: 78, drift: 36, nitro: 46 },
    engine: { cyl: 12, layout: 'V', turbo: 0, red: 8700, gears: 7 },
    colors: ['#6fd01f', '#ff7a00', '#f1f2f4', '#141519', '#e9c800', '#6a2fc4'],
  },
  {
    id: 'gt500', brand: 'Ford', name: 'Mustang Shelby GT500', code: 'S550', year: 2020, nick: 'Kobra Knalpot',
    real: { engine: 'Predator 5.2L V8 supercharged', ps: 771, nm: 847, kg: 1897, drive: 'RWD', t100: 3.6, vmax: 290, dim: [4811, 1948, 1379], wb: 2720 },
    game: { top: 84, acc: 82, grip: 56, drift: 70, nitro: 58 },
    engine: { cyl: 8, layout: 'V', turbo: 0, red: 7500, gears: 7 },
    colors: ['#c2171d', '#f26a1b', '#f3f4f5', '#1c3f94', '#101114', '#7bc22e'],
  },
  {
    id: 'charger', brand: 'Dodge', name: 'Charger R/T 426 HEMI', code: 'XS29', year: 1970, nick: 'Om-om Galak',
    real: { engine: '426 HEMI 7.0L V8', ps: 431, nm: 664, kg: 1760, drive: 'RWD', t100: 5.9, vmax: 240, dim: [5296, 1946, 1349], wb: 2972 },
    game: { top: 74, acc: 76, grip: 42, drift: 82, nitro: 76 },
    engine: { cyl: 8, layout: 'V', turbo: 0, red: 6400, gears: 4 },
    colors: ['#121316', '#e0541b', '#6b2fa0', '#d9c21d', '#e9e9e4', '#3f7a2c'],
  },
  {
    id: 'r35', brand: 'Nissan', name: 'GT-R NISMO', code: 'R35', year: 2020, nick: 'Godzilla Kampung',
    real: { engine: 'VR38DETT 3.8L V6 twin-turbo', ps: 600, nm: 652, kg: 1725, drive: 'AWD', t100: 2.8, vmax: 315, dim: [4690, 1895, 1370], wb: 2780 },
    game: { top: 86, acc: 90, grip: 82, drift: 42, nitro: 50 },
    engine: { cyl: 6, layout: 'V', turbo: 1, red: 7100, gears: 6 },
    colors: ['#f1f2f3', '#8d939b', '#c41620', '#15161a', '#e07a1f', '#2456b8'],
  },
];
export const CAR = dict(CARS);

export const NEONS = ['#19f0d0', '#ff2e7e', '#ffd400', '#7c4dff', '#39ff6a', '#ff5a1f', '#2fa8ff', '#ffffff', ''];
export const LIVERIES = [
  { id: 'polos', name: 'Polos' }, { id: 'strip', name: 'Strip Balap' }, { id: 'pilox', name: 'Pilox Gang' },
  { id: 'macan', name: 'Loreng Macan' }, { id: 'api', name: 'Lidah Api' }, { id: 'sirkuit', name: 'Sirkuit 2099' },
  { id: 'batik', name: 'Batik Kawung' },
];
