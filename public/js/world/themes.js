// Suasana tiap arena: cahaya, kabut, langit, lampu jalan, dan gaya pembatas.
export const THEMES = {
  jakarta: {
    barrier: 'jersey', walk: 4.2, lanes: 4, road: 0, roadCol: '#2b2b33', neonA: '#ff2e7e', neonB: '#19f0d0',
    lamp: { col: '#ffd9a8', int: 0.95, step: 30, h: 8.6, out: 0.4 }, wet: 1, rain: 1, weather: ['rain', 5200],
    fog: { col: '#171a36', sun: '#4a2350', den: 0.0042, h: 0.012 }, sun: { dir: [0.35, 0.55, 0.6], col: '#2c3a66' }, amb: { up: '#4d5a98', dn: '#54365e' }, cityGlow: 0.75,
    sky: { zen: '#05060f', mid: '#131433', hor: '#4b2756', cloud: 0.75, cloudCol: '#3a2a5c', stars: 0.15, moon: 0 }, expo: 1.12, probeK: 1,
  },
  wangan: {
    barrier: 'jersey', walk: 0, lanes: 4, road: 0, roadCol: '#4c4e56', neonA: '#2fa8ff', neonB: '#ff5a1f', graf: 0.35, tunnel: '#ff9436',
    lamp: { col: '#ffc27a', int: 1.7, step: 36, h: 10, out: 0.2 }, wet: 0.2, rain: 0,
    fog: { col: '#0c1730', sun: '#2a2f55', den: 0.0016, h: 0.006 }, sun: { dir: [0.75, 0.42, 0.45], col: '#5a72a8' }, amb: { up: '#46588c', dn: '#2c3050' },
    sky: { zen: '#03060f', mid: '#0b1a3a', hor: '#3a3f72', cloud: 0.35, cloudCol: '#2a3866', stars: 1, moon: 1 }, expo: 1.12, probeK: 1,
  },
  puncak: {
    barrier: 'rel', walk: 0, lanes: 2, road: 2, roadCol: '#4c4c52', neonA: '#ff7ad9', neonB: '#ffb040', graf: 0, weather: ['firefly', 260],
    lamp: { col: '#ffc27a', int: 1.35, step: 40, h: 7, out: 1.4 }, wet: 0.24, rain: 0,
    fog: { col: '#5c6c93', sun: '#c98f86', den: 0.0046, h: 0.012 }, sun: { dir: [0.82, 0.3, 0.45], col: '#ffb79a' }, amb: { up: '#8496c8', dn: '#4a5560' },
    sky: { mt: [0.34, 1.7, 2.6, 0.55], mtCol: '#22304a', zen: '#141d42', mid: '#475a92', hor: '#d79a88', cloud: 0.6, cloudCol: '#a887a4', stars: 0.35, moon: 1 }, expo: 1.0, probeK: 1,
  },
  priok: {
    barrier: 'jersey', walk: 0, lanes: 3, road: 0, roadCol: '#4e4a45', neonA: '#ffd400', neonB: '#ff5a1f', weather: ['ash', 240],
    lamp: { col: '#ffa040', int: 1.7, step: 28, h: 10.5, out: 0.5 }, wet: 0.34, rain: 0,
    fog: { col: '#4a3422', sun: '#7a4a22', den: 0.0038, h: 0.013 }, sun: { dir: [0.5, 0.5, -0.45], col: '#8a7c90' }, amb: { up: '#7a7488', dn: '#6a5038' },
    sky: { zen: '#07080d', mid: '#1c1a22', hor: '#8a5630', cloud: 0.8, cloudCol: '#6b4a30', stars: 0.1, moon: 0 }, expo: 1.1, probeK: 1,
  },
  bali: {
    barrier: 'batu', walk: 0, lanes: 2, road: 2, roadCol: '#554c50', neonA: '#ff5f9e', neonB: '#ffd36b', graf: 0.25, weather: ['petal', 420],
    lamp: { col: '#ffb070', int: 0.6, step: 38, h: 7, out: 0.8 }, wet: 0, rain: 0,
    fog: { col: '#b0587a', sun: '#ff9a5a', den: 0.0013, h: 0.006 }, sun: { dir: [0.8, 0.135, -0.58], col: '#ff9a55' }, amb: { up: '#8a5fa6', dn: '#6a3d44' },
    sky: { mt: [0.13, 1.5, 4.0, 1.7], mtCol: '#5a2a62', zen: '#2a1657', mid: '#a03a86', hor: '#ff9a4e', cloud: 0.5, cloudCol: '#ff7a8a', stars: 0.25, moon: 0, sunDisc: 1 }, expo: 1.0, sunK: 1.9, probeK: 1,
  },
  bromo: {
    barrier: 'tanggul', walk: 0, lanes: 2, road: 1, roadCol: '#8a6a54', neonA: '#ff4a1f', neonB: '#19f0d0', graf: 0, weather: ['dust', 1300],
    lamp: { col: '#7ff5e6', int: 0.5, step: 44, h: 6.5, out: 3 }, wet: 0, rain: 0,
    fog: { col: '#7a4632', sun: '#f08a45', den: 0.0027, h: 0.011 }, sun: { dir: [0.86, 0.24, 0.42], col: '#ffa870' }, amb: { up: '#8a6a72', dn: '#5a3a2c' },
    sky: { mt: [0.2, 2.1, 0.9, 1.2], mtCol: '#5a3030', zen: '#2b1c35', mid: '#8a4a42', hor: '#f09a55', cloud: 0.7, cloudCol: '#c06a48', stars: 0.1, moon: 0, sunDisc: 0.5 }, expo: 1.0, sunK: 1.25, probeK: 1,
  },
};
