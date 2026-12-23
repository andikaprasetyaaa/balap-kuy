import { dict } from './mathx.js';

// Definisi arena. path: [x, z, radius sudut, tinggi, lebar jalan]
// Titik ber-radius 0 hanya dipakai untuk mengatur tinggi/lebar di jalan lurus.
// Semua pecahan (start, boxes, pads, ...) dihitung dari panjang lap, 0..1.
export const ARENAS = [
  {
    id: 'jakarta', name: 'Neo Jakarta', tag: 'Sudirman Basah', level: 'Sedang',
    desc: 'Hujan, papan neon, dan jalan layang yang melintas di atas garis start. Aspal licin, jadi rem lebih awal.',
    music: 'sudirman', weather: 'Hujan malam', shoulder: 1.6, grip: 0.95, start: 0.115,
    path: [
      [0, -400, 46, 0, 20], [0, 20, 0, 0, 20], [0, 350, 48, 0, 20], [150, 362, 0, 0, 19], [350, 350, 52, 0, 18],
      [350, 120, 42, 1, 18], [170, 108, 0, 8.6, 18], [-110, 82, 0, 9.2, 18], [-300, 60, 58, 2.4, 18],
      [-300, -130, 38, 0, 18], [-170, -190, 38, 0, 18], [-170, -400, 44, 0, 19],
    ],
    bridges: [[0.4, 0.66]],
    boxes: [0.06, 0.245, 0.4, 0.56, 0.73, 0.9],
    pads: [[0.16, -0.5], [0.33, 0.45], [0.6, 0], [0.955, 0.5]],
  },
  {
    id: 'wangan', name: 'Wangan Tokyo', tag: 'Jalur Teluk 3 Pagi', level: 'Mudah',
    desc: 'Tol layang di atas teluk. Lurusan panjang, jembatan gantung, dan terowongan lampu jingga. Surga mobil kencang.',
    music: 'wangan', weather: 'Malam cerah', shoulder: 1.4, grip: 1, start: 0.064,
    path: [
      [-560, 0, 170, 9, 24], [-300, 0, 0, 13, 24], [0, 0, 0, 17, 24], [300, 0, 0, 13, 24], [600, 0, 180, 9, 24],
      [760, -330, 150, 8, 22], [430, -450, 190, 5, 22], [90, -330, 210, 3, 22], [-240, -480, 210, 3, 22],
      [-560, -440, 160, 6, 22], [-760, -200, 150, 8, 23],
    ],
    tunnels: [[0.505, 0.705]], bridges: [[0.975, 0.235]],
    boxes: [0.07, 0.25, 0.4, 0.57, 0.74, 0.89],
    pads: [[0.15, 0.5], [0.33, -0.5], [0.49, 0.4], [0.65, -0.4], [0.83, 0]],
  },
  {
    id: 'puncak', name: 'Touge Puncak', tag: 'Kabut Kebun Teh', level: 'Sulit',
    desc: 'Jalan gunung sempit di antara kebun teh dan pinus. Tikungan tusuk konde bertumpuk. Kuasai drift atau cium pagar.',
    music: 'touge', weather: 'Kabut subuh', shoulder: 0.9, grip: 1, start: 0.057, bankFactor: 2.6, bankMax: 0.08,
    path: [
      [-100, 4, 56, 9, 12], [120, -10, 45, 13, 12], [190, 80, 42, 19, 12], [130, 180, 40, 26, 12], [200, 290, 48, 33, 12],
      [340, 310, 46, 40, 12], [390, 200, 42, 46, 12], [500, 160, 44, 51, 12.5], [610, 210, 40, 54, 12.5], [690, 110, 40, 53, 12.5],
      [640, -10, 26, 48, 12.5], [470, 20, 24, 42, 12.5], [440, -70, 25, 37, 12.5], [640, -100, 25, 31, 12.5],
      [650, -200, 26, 26, 12.5], [450, -170, 40, 20, 12], [330, -220, 46, 16, 12], [200, -140, 46, 12, 12], [60, -200, 48, 8, 12], [-140, -140, 50, 7, 12],
    ],
    boxes: [0.055, 0.21, 0.35, 0.5, 0.68, 0.85],
    pads: [[0.13, 0], [0.43, 0], [0.78, 0], [0.94, 0]],
  },
  {
    id: 'priok', name: 'Pelabuhan Priok', tag: 'Labirin Kontainer', level: 'Sedang',
    desc: 'Lorong peti kemas, derek raksasa, dan lampu natrium. Tikungan siku rapat, cocok buat main sikut.',
    music: 'priok', weather: 'Malam berdebu', shoulder: 1.2, grip: 0.98, start: 0.09,
    path: [
      [0, -270, 32, 0, 17], [0, 230, 30, 0, 17], [150, 230, 28, 0, 16], [150, 90, 27, 0, 16], [300, 90, 28, 0, 16],
      [300, 290, 32, 0, 16], [460, 290, 34, 0, 17], [460, 80, 0, 3.4, 17], [460, -90, 34, 0, 17], [290, -130, 30, 0, 16], [290, -270, 32, 0, 16],
      [150, -300, 40, 0, 16],
    ],
    ramps: [{ at: 0.6, len: 26, h: 1.4 }],
    boxes: [0.05, 0.235, 0.36, 0.5, 0.68, 0.86],
    pads: [[0.135, 0.5], [0.42, 0], [0.575, 0], [0.93, -0.45]],
  },
  {
    id: 'bali', name: 'Pesisir Bali', tag: 'Senja Synthwave', level: 'Mudah',
    desc: 'Jalan tebing menghadap laut saat matahari tenggelam. Gerbang candi, pohon kelapa, dan tikungan panjang yang mengalir.',
    music: 'bali', weather: 'Senja', shoulder: 1.2, grip: 1, start: 0.054,
    path: [
      [-40, 0, 90, 7, 16], [270, 50, 100, 9, 16], [500, -70, 90, 16, 16], [740, 20, 80, 24, 16], [860, 230, 62, 29, 16],
      [720, 360, 58, 26, 16], [560, 270, 66, 20, 16], [390, 400, 74, 14, 16], [190, 330, 74, 9, 16], [20, 430, 70, 7, 16],
      [-190, 340, 74, 7, 16], [-200, 90, 80, 6, 16],
    ],
    bridges: [[0.27, 0.34]],
    boxes: [0.06, 0.21, 0.37, 0.53, 0.69, 0.86],
    pads: [[0.13, -0.5], [0.31, 0.4], [0.6, 0], [0.92, 0.5]],
  },
  {
    id: 'bromo', name: 'Kaldera Bromo', tag: 'Badai Pasir Vulkanik', level: 'Sulit',
    desc: 'Lautan pasir di kaki kawah yang masih menyala. Gundukan lompat, jalur lebar, dan ban yang susah mencengkeram.',
    music: 'bromo', weather: 'Badai pasir', shoulder: 2.4, grip: 0.88, start: 0.05, bankFactor: 4, bankMax: 0.12,
    path: [
      [-60, 0, 90, 2, 20], [400, -40, 100, 5, 20], [640, 140, 84, 12, 20], [560, 370, 78, 18, 20], [330, 330, 66, 13, 19],
      [190, 520, 70, 8, 19], [-100, 520, 84, 5, 20], [-200, 300, 60, 9, 19], [-60, 190, 52, 7, 19], [-230, 90, 58, 3, 19],
    ],
    ramps: [{ at: 0.1, len: 34, h: 2.6 }, { at: 0.41, len: 30, h: 2.4 }, { at: 0.625, len: 30, h: 2.2 }],
    boxes: [0.045, 0.19, 0.33, 0.49, 0.6, 0.81],
    pads: [[0.075, 0], [0.385, 0], [0.57, -0.4], [0.9, 0.4]],
  },
];
export const ARENA = dict(ARENAS);
