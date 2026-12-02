// Ember Coast Grand Prix — shared constants, car roster and track shape.
// One job: the numbers every other module reads, nothing else.

export const WORLD = { width: 3600, height: 2400 };
export const TRACK_WIDTH = 150;
export const LAPS = 3;
export const COUNTDOWN_MS = 3000;

// World units per second at 300 km/h display speed; physics runs in world units.
export const KMH_PER_UNIT = 0.62;

export const CAR_DEFS = [
  {
    id: 'comet',
    name: 'Comet GT',
    tag: 'Balanced all-rounder',
    color: '#e63b2e',
    dark: '#8f1d14',
    accent: '#ffd23f',
    topSpeed: 560,
    accel: 430,
    grip: 1.0,
    steer: 1.0,
    desc: 'Quick everywhere, forgiving.',
  },
  {
    id: 'falcon',
    name: 'Falcon S',
    tag: 'Top-speed missile',
    color: '#2563eb',
    dark: '#12275e',
    accent: '#7dd3fc',
    topSpeed: 640,
    accel: 380,
    grip: 0.86,
    steer: 0.92,
    desc: 'Fastest on the straights.',
  },
  {
    id: 'badger',
    name: 'Badger R',
    tag: 'Grip monster',
    color: '#f59e0b',
    dark: '#7c4a03',
    accent: '#fef08a',
    topSpeed: 510,
    accel: 500,
    grip: 1.18,
    steer: 1.12,
    desc: 'Grips and launches out of hairpins.',
  },
];

export const AI_DEFS = [
  { name: 'Mara', color: '#10b981', dark: '#064e3b', accent: '#a7f3d0', topSpeed: 545, accel: 420, grip: 1.0, steer: 1.0, offset: -34, skill: 0.99 },
  { name: 'Juno', color: '#a855f7', dark: '#4c1d95', accent: '#e9d5ff', topSpeed: 560, accel: 410, grip: 0.97, steer: 1.0, offset: 30, skill: 0.97 },
  { name: 'Pip', color: '#ec4899', dark: '#831843', accent: '#fbcfe8', topSpeed: 530, accel: 430, grip: 1.02, steer: 1.0, offset: 0, skill: 0.95 },
];

// Control points of the Ember Coast loop, clockwise. The bottom straight
// (between the last points) holds the start/finish line.
export const TRACK_POINTS = [
  [520, 1750],
  [500, 950],
  [720, 520],
  [1300, 360],
  [1980, 420],
  [2580, 350],
  [3080, 620],
  [3200, 1120],
  [2880, 1500],
  [3120, 1920],
  [2620, 2120],
  [1820, 2060],
  [1180, 2160],
  [700, 2060],
];

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function fmtTime(ms) {
  if (ms == null || !isFinite(ms)) return '--:--.---';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const mm = Math.floor(total % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}

export function fmtSpeed(unitsPerSec) {
  return Math.round(Math.abs(unitsPerSec) * KMH_PER_UNIT);
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
