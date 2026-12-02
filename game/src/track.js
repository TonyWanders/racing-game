// Ember Coast Grand Prix — the track: spline, geometry and static artwork.
// One job: turn TRACK_POINTS into a drivable loop and paint the world once.

import { WORLD, TRACK_POINTS, TRACK_WIDTH, clamp } from './config.js';

const SAMPLES = 900;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export class Track {
  constructor() {
    const pts = TRACK_POINTS;
    const n = pts.length;
    const per = SAMPLES / n;
    this.samples = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      const count = Math.round(per);
      for (let j = 0; j < count; j++) {
        const [x, y] = catmullRom(p0, p1, p2, p3, j / count);
        this.samples.push({ x, y, s: 0, angle: 0, nx: 0, ny: 0, curve: 0 });
      }
    }
    // Tangents, normals, cumulative distance, curvature.
    let total = 0;
    const m = this.samples.length;
    for (let i = 0; i < m; i++) {
      const a = this.samples[i];
      const b = this.samples[(i + 1) % m];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      a.s = total;
      total += len;
      a.angle = Math.atan2(dy, dx);
      a.nx = -dy / len;
      a.ny = dx / len;
    }
    this.length = total;
    for (let i = 0; i < m; i++) {
      const prev = this.samples[(i - 1 + m) % m];
      const cur = this.samples[i];
      const next = this.samples[(i + 1) % m];
      let d = next.angle - prev.angle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      cur.curve = d;
    }
    // Start/finish: the sample nearest the middle of the bottom straight.
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < m; i++) {
      const a = this.samples[i];
      const d = Math.hypot(a.x - 1500, a.y - 2100);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.startIndex = best;
    this.start = this.samples[best];
    this.halfWidth = TRACK_WIDTH / 2;
  }

  // Centreline point at `distance` world units past the start line
  // (the same origin as Car.progress, so AI look-ahead lines up).
  pointAt(distance) {
    const d = (((distance + this.start.s) % this.length) + this.length) % this.length;
    const idx = Math.floor((d / this.length) * this.samples.length) % this.samples.length;
    return this.samples[idx];
  }

  // Nearest centreline sample to (x, y), searching around a previous index.
  nearest(x, y, fromIndex) {
    const m = this.samples.length;
    let best = fromIndex;
    let bestD = Infinity;
    for (let k = -60; k <= 60; k++) {
      const i = (((fromIndex + k) % m) + m) % m;
      const a = this.samples[i];
      const d = (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    // If we are far from the line, widen the search once.
    if (bestD > 400 * 400) {
      for (let i = 0; i < m; i += 2) {
        const a = this.samples[i];
        const d = (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    return { index: best, dist: Math.sqrt(bestD), sample: this.samples[best] };
  }

  // Signed lateral offset from the centreline at sample i (positive = left of travel).
  lateral(x, y, i) {
    const a = this.samples[i];
    return (x - a.x) * a.nx + (y - a.y) * a.ny;
  }

  // Progress in world units along the lap, measured from the start line.
  progress(index) {
    const rel = (this.samples[index].s - this.start.s + this.length) % this.length;
    return rel;
  }

  // Paint the static world once onto an offscreen canvas. Returns it.
  renderLayer() {
    const c = document.createElement('canvas');
    c.width = WORLD.width;
    c.height = WORLD.height;
    const g = c.getContext('2d');

    // Grass base with mow stripes.
    const grass = g.createLinearGradient(0, 0, WORLD.width, WORLD.height);
    grass.addColorStop(0, '#3d8b40');
    grass.addColorStop(0.5, '#357d38');
    grass.addColorStop(1, '#2f7034');
    g.fillStyle = grass;
    g.fillRect(0, 0, WORLD.width, WORLD.height);
    g.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < WORLD.height; y += 160) g.fillRect(0, y, WORLD.width, 80);

    // The sea along the east edge, with a sand beach.
    g.fillStyle = '#1d7fb8';
    g.fillRect(3300, 0, 300, WORLD.height);
    g.fillStyle = '#2fa3d8';
    g.fillRect(3300, 0, 60, WORLD.height);
    g.fillStyle = '#e8d29a';
    g.fillRect(3260, 0, 46, WORLD.height);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 40; i++) {
      const y = (i * 173) % WORLD.height;
      g.fillRect(3320 + ((i * 37) % 200), y, 60 + ((i * 53) % 90), 4);
    }

    // Asphalt: wide stroke along the centreline, then the surface.
    const path = new Path2D();
    const m = this.samples.length;
    path.moveTo(this.samples[0].x, this.samples[0].y);
    for (let i = 1; i < m; i++) path.lineTo(this.samples[i].x, this.samples[i].y);
    path.closePath();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = '#c8c8c8';
    g.lineWidth = TRACK_WIDTH + 26;
    g.stroke(path);
    g.strokeStyle = '#3a3f46';
    g.lineWidth = TRACK_WIDTH;
    g.stroke(path);

    // Subtle asphalt texture: darker patches.
    g.save();
    g.clip();
    g.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 260; i++) {
      const s = this.samples[(i * 37) % m];
      g.beginPath();
      g.arc(s.x + ((i * 91) % 140) - 70, s.y + ((i * 57) % 140) - 70, 14 + ((i * 13) % 26), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // Kerbs: red/white blocks where the track bends.
    for (let i = 0; i < m; i += 2) {
      const s = this.samples[i];
      if (Math.abs(s.curve) < 0.012) continue;
      const w = this.halfWidth + 6;
      const red = Math.floor(i / 2) % 2 === 0;
      g.fillStyle = red ? '#d23b2e' : '#f5f2e8';
      g.save();
      g.translate(s.x, s.y);
      g.rotate(s.angle);
      g.fillRect(-4, -w - 12, 8, 12);
      g.fillRect(-4, w, 8, 12);
      g.restore();
    }

    // Edge lines and centre dashes.
    g.strokeStyle = '#f5f2e8';
    g.lineWidth = 4;
    g.stroke(path);
    g.strokeStyle = '#3a3f46';
    g.lineWidth = TRACK_WIDTH - 14;
    g.stroke(path);
    g.strokeStyle = 'rgba(245,242,232,0.75)';
    g.lineWidth = 4;
    g.setLineDash([34, 40]);
    g.stroke(path);
    g.setLineDash([]);

    // Start/finish chequered line across the track.
    const st = this.start;
    g.save();
    g.translate(st.x, st.y);
    g.rotate(st.angle);
    const sq = 12;
    for (let r = -2; r < 2; r++) {
      for (let col = -6; col < 6; col++) {
        g.fillStyle = (r + col) % 2 === 0 ? '#111' : '#fff';
        g.fillRect(col * sq, r * sq, sq, sq);
      }
    }
    g.restore();

    // Start banner text on the asphalt.
    g.save();
    g.translate(st.x, st.y);
    g.rotate(st.angle);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.font = 'bold 26px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('EMBER COAST', 0, -this.halfWidth - 30);
    g.restore();

    this.decorate(g);
    return c;
  }

  decorate(g) {
    // Palm trees scattered off-track, never on the asphalt.
    const isClear = (x, y) => {
      const near = this.nearest(x, y, 0);
      return near.dist > this.halfWidth + 60;
    };
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 90; i++) {
      const x = 80 + rnd() * (WORLD.width - 160);
      const y = 80 + rnd() * (WORLD.height - 160);
      if (x > 3240) continue;
      if (!isClear(x, y)) continue;
      const r = 10 + rnd() * 8;
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.beginPath();
      g.ellipse(x + 6, y + 8, r + 6, (r + 6) * 0.5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1e6b34';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2fa04a';
      g.beginPath();
      g.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2);
      g.fill();
    }
    // Tyre stacks guarding the hairpins.
    for (let i = 0; i < this.samples.length; i++) {
      const s = this.samples[i];
      if (Math.abs(s.curve) < 0.03) continue;
      if (i % 6 !== 0) continue;
      const side = s.curve > 0 ? 1 : -1;
      const tx = s.x + s.nx * side * (this.halfWidth + 34);
      const ty = s.y + s.ny * side * (this.halfWidth + 34);
      g.fillStyle = '#1c1c1c';
      g.beginPath();
      g.arc(tx, ty, 13, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#333';
      g.beginPath();
      g.arc(tx, ty, 7, 0, Math.PI * 2);
      g.fill();
    }
    // Grandstand beside the start straight.
    const st = this.start;
    g.save();
    g.translate(st.x, st.y);
    g.rotate(st.angle);
    g.fillStyle = '#5b3a8c';
    g.fillRect(-190, this.halfWidth + 46, 380, 90);
    g.fillStyle = '#7a4fb5';
    for (let r = 0; r < 3; r++) g.fillRect(-190, this.halfWidth + 46 + r * 30, 380, 22);
    g.fillStyle = '#ffd23f';
    g.font = 'bold 30px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('EMBER COAST GP', 0, this.halfWidth + 40);
    g.restore();
    // A few spectator dots.
    g.fillStyle = '#fff';
    for (let i = 0; i < 60; i++) {
      const x = st.x - 180 + ((i * 53) % 360);
      const y = st.y + this.halfWidth + 60 + ((i * 29) % 70);
      g.fillRect(x, y, 3, 3);
    }
  }
}
