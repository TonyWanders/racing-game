// Ember Coast Grand Prix — drawing: world, cars, effects and the HUD.
// One job: everything the player sees, from the menu to the results table.

import { WORLD, CAR_DEFS, LAPS, fmtTime, fmtSpeed, ordinal, clamp } from './config.js';

export class Renderer {
  constructor(canvas, race) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.race = race;
    this.trackLayer = race.track.renderLayer();
    this.skidLayer = document.createElement('canvas');
    this.skidLayer.width = WORLD.width;
    this.skidLayer.height = WORLD.height;
    this.skidCtx = this.skidLayer.getContext('2d');
    this.particles = [];
    this.camera = { x: 0, y: 0 };
    this.shake = 0;
    this.menuButtons = [];
    this.carCards = [];
    this.zoom = 0.85;
  }

  resetSkids() {
    this.skidCtx.clearRect(0, 0, WORLD.width, WORLD.height);
    this.particles = [];
  }

  addSkid(car) {
    const g = this.skidCtx;
    const dx = Math.cos(car.angle);
    const dy = Math.sin(car.angle);
    const px = -dy;
    const py = dx;
    g.strokeStyle = 'rgba(20,20,20,0.55)';
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (const side of [-9, 9]) {
      g.beginPath();
      g.moveTo(car.x + px * side - dx * 14, car.y + py * side - dy * 14);
      g.lineTo(car.x + px * side + dx * 4, car.y + py * side + dy * 4);
      g.stroke();
    }
  }

  addSmoke(car) {
    if (this.particles.length > 240) return;
    const dx = Math.cos(car.angle);
    const dy = Math.sin(car.angle);
    this.particles.push({
      x: car.x - dx * 20 + (Math.random() - 0.5) * 14,
      y: car.y - dy * 20 + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 20,
      vy: (Math.random() - 0.5) * 20,
      r: 6 + Math.random() * 6,
      life: 0.7,
      max: 0.7,
    });
  }

  drawCar(g, car) {
    g.save();
    g.translate(car.x, car.y);
    g.rotate(car.angle);
    // Shadow.
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    g.ellipse(2, 3, 26, 14, 0, 0, Math.PI * 2);
    g.fill();
    // Wheels.
    g.fillStyle = '#141414';
    const wheels = [[-15, -12], [15, -12], [-15, 12], [15, 12]];
    for (const [wx, wy] of wheels) g.fillRect(wx - 6, wy - 3, 12, 6);
    // Body: a long-nosed silhouette that reads at a glance.
    g.fillStyle = car.color;
    g.beginPath();
    g.moveTo(24, 0);
    g.quadraticCurveTo(20, -11, 6, -12);
    g.lineTo(-16, -12);
    g.quadraticCurveTo(-24, -10, -24, 0);
    g.quadraticCurveTo(-24, 10, -16, 12);
    g.lineTo(6, 12);
    g.quadraticCurveTo(20, 11, 24, 0);
    g.closePath();
    g.fill();
    // Nose stripe and roof.
    g.fillStyle = car.accent;
    g.fillRect(8, -2, 14, 4);
    g.fillStyle = car.dark;
    g.beginPath();
    g.roundRect(-8, -8, 16, 16, 5);
    g.fill();
    g.fillStyle = 'rgba(180,220,255,0.85)';
    g.beginPath();
    g.roundRect(-4, -6, 8, 12, 3);
    g.fill();
    // Spoiler.
    g.fillStyle = car.dark;
    g.fillRect(-26, -13, 4, 26);
    // Headlights.
    g.fillStyle = '#fff8c9';
    g.fillRect(22, -9, 3, 4);
    g.fillRect(22, 5, 3, 4);
    g.restore();
    // Name tag above AI cars.
    if (!car.isPlayer) {
      g.save();
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.font = 'bold 13px system-ui, sans-serif';
      g.textAlign = 'center';
      const w = g.measureText(car.name).width + 10;
      g.beginPath();
      g.roundRect(car.x - w / 2, car.y - 34, w, 17, 8);
      g.fill();
      g.fillStyle = '#fff';
      g.fillText(car.name, car.x, car.y - 21);
      g.restore();
    }
  }

  draw(dt) {
    const g = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const race = this.race;
    g.clearRect(0, 0, W, H);

    if (race.state === 'menu') {
      this.drawMenu(g, W, H);
      return;
    }

    // Camera follows the player with a little look-ahead and shake.
    const p = race.player;
    const lookX = Math.cos(p.velAngle) * p.speed * 0.18;
    const lookY = Math.sin(p.velAngle) * p.speed * 0.18;
    const tx = p.x + lookX - W / 2 / this.zoom;
    const ty = p.y + lookY - H / 2 / this.zoom;
    const camSpeed = Math.min(1, dt * 5);
    this.camera.x += (tx - this.camera.x) * camSpeed;
    this.camera.y += (ty - this.camera.y) * camSpeed;
    this.camera.x = clamp(this.camera.x, 0, WORLD.width - W / this.zoom);
    this.camera.y = clamp(this.camera.y, 0, WORLD.height - H / this.zoom);
    if (p.offTrack && Math.abs(p.speed) > 200) this.shake = 3;
    this.shake = Math.max(0, this.shake - dt * 14);
    const shX = (Math.random() - 0.5) * this.shake;
    const shY = (Math.random() - 0.5) * this.shake;

    g.save();
    g.scale(this.zoom, this.zoom);
    g.translate(-this.camera.x + shX, -this.camera.y + shY);
    g.drawImage(this.trackLayer, 0, 0);
    g.drawImage(this.skidLayer, 0, 0);

    // Skid marks and smoke for sliding cars.
    for (const c of race.cars) {
      if (c.skid > 0.45 && Math.abs(c.speed) > 120) {
        this.addSkid(c);
        if (Math.random() < 0.6) this.addSmoke(c);
      }
    }
    // Particles.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      g.fillStyle = `rgba(230,230,230,${(pt.life / pt.max) * 0.5})`;
      g.beginPath();
      g.arc(pt.x, pt.y, pt.r * (1.6 - pt.life / pt.max), 0, Math.PI * 2);
      g.fill();
    }

    // Cars, furthest first so the player draws on top.
    const order = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
    for (const c of order) this.drawCar(g, c);

    // Speed streaks at the screen edges when flat out.
    const speed01 = clamp(Math.abs(p.speed) / 620, 0, 1);
    if (speed01 > 0.72) {
      g.strokeStyle = `rgba(255,255,255,${(speed01 - 0.72) * 1.6})`;
      g.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const y = ((i * 173 + performance.now() * 0.9) % 900) - 50;
        g.beginPath();
        g.moveTo(this.camera.x - 20, this.camera.y + y);
        g.lineTo(this.camera.x + 60, this.camera.y + y);
        g.stroke();
      }
    }
    g.restore();

    if (race.state !== 'finished') this.drawHud(g, W, H, speed01);
    if (race.state === 'countdown') this.drawCountdown(g, W, H);
    if (race.state === 'finished' && race.results) this.drawResults(g, W, H);
    if (race.paused) {
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff';
      g.font = 'bold 52px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('PAUSED', W / 2, H / 2 - 8);
      g.font = '20px system-ui, sans-serif';
      g.fillText('Press P to resume  ·  R to restart  ·  Esc for menu', W / 2, H / 2 + 34);
    }
  }

  drawHud(g, W, H, speed01) {
    const race = this.race;
    const p = race.player;
    // Top-left panel: lap, position, time.
    g.fillStyle = 'rgba(8,12,20,0.72)';
    g.beginPath();
    g.roundRect(14, 14, 250, 108, 12);
    g.fill();
    g.textAlign = 'left';
    g.fillStyle = '#ffd23f';
    g.font = 'bold 30px system-ui, sans-serif';
    g.fillText(`LAP ${Math.min(p.lap + 1, LAPS)}/${LAPS}`, 30, 52);
    g.fillStyle = '#fff';
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText(ordinal(race.positionOf(p)), 150, 52);
    g.fillStyle = '#cfe3ff';
    g.font = '19px system-ui, sans-serif';
    g.fillText(`TIME ${fmtTime(race.elapsed)}`, 30, 84);
    g.fillText(`BEST ${fmtTime(race.bestLap)}`, 30, 108);

    // Top-right: speed.
    g.fillStyle = 'rgba(8,12,20,0.72)';
    g.beginPath();
    g.roundRect(W - 214, 14, 200, 108, 12);
    g.fill();
    g.textAlign = 'right';
    g.fillStyle = '#fff';
    g.font = 'bold 56px system-ui, sans-serif';
    g.fillText(String(fmtSpeed(p.speed)), W - 40, 76);
    g.fillStyle = '#cfe3ff';
    g.font = '17px system-ui, sans-serif';
    g.fillText('km/h', W - 40, 104);
    // Speed bar.
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(W - 194, 14, 160, 6);
    g.fillStyle = speed01 > 0.85 ? '#ff5a3c' : '#ffd23f';
    g.fillRect(W - 194, 14, 160 * speed01, 6);

    // Centre message (GO!, FINAL LAP, WRONG WAY).
    const now = performance.now();
    if (race.message && now < race.messageUntil) {
      g.textAlign = 'center';
      g.fillStyle = '#ffd23f';
      g.font = 'bold 54px system-ui, sans-serif';
      g.fillText(race.message, W / 2, 150);
    }
    if (p.wrongWay && race.state === 'racing') {
      g.textAlign = 'center';
      g.fillStyle = '#ff5a3c';
      g.font = 'bold 34px system-ui, sans-serif';
      g.fillText('WRONG WAY — TURN AROUND', W / 2, 190);
    }

    // Lap times, bottom-left.
    if (p.lapTimes.length > 0) {
      g.fillStyle = 'rgba(8,12,20,0.6)';
      g.beginPath();
      g.roundRect(14, H - 44 - p.lapTimes.length * 26, 220, 30 + p.lapTimes.length * 26, 10);
      g.fill();
      g.textAlign = 'left';
      g.fillStyle = '#cfe3ff';
      g.font = '16px system-ui, sans-serif';
      p.lapTimes.forEach((t, i) => {
        g.fillText(`Lap ${i + 1}`, 28, H - 22 - (p.lapTimes.length - 1 - i) * 26);
        g.fillStyle = '#fff';
        g.fillText(fmtTime(t), 100, H - 22 - (p.lapTimes.length - 1 - i) * 26);
        g.fillStyle = '#cfe3ff';
      });
    }

    this.drawMinimap(g, W, H);
  }

  drawMinimap(g, W, H) {
    const size = 190;
    const x0 = W - size - 14;
    const y0 = H - size - 14;
    g.fillStyle = 'rgba(8,12,20,0.72)';
    g.beginPath();
    g.roundRect(x0 - 8, y0 - 8, size + 16, size + 16, 12);
    g.fill();
    const sx = size / WORLD.width;
    const sy = size / WORLD.height;
    const s = Math.min(sx, sy);
    g.strokeStyle = '#8a94a6';
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.beginPath();
    const pts = this.race.track.samples;
    g.moveTo(x0 + pts[0].x * s, y0 + pts[0].y * s);
    for (let i = 1; i < pts.length; i += 4) g.lineTo(x0 + pts[i].x * s, y0 + pts[i].y * s);
    g.closePath();
    g.stroke();
    // Start line tick.
    const st = this.race.track.start;
    g.fillStyle = '#fff';
    g.fillRect(x0 + st.x * s - 4, y0 + st.y * s - 4, 8, 8);
    for (const c of this.race.cars) {
      g.fillStyle = c.isPlayer ? '#fff' : c.color;
      g.beginPath();
      g.arc(x0 + c.x * s, y0 + c.y * s, c.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      g.fill();
      if (c.isPlayer) {
        g.strokeStyle = '#000';
        g.lineWidth = 2;
        g.stroke();
      }
    }
  }

  drawCountdown(g, W, H) {
    const race = this.race;
    const n = Math.ceil(race.countdownLeft / 1000);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = '#ffd23f';
    g.font = 'bold 150px system-ui, sans-serif';
    g.fillText(n > 0 ? String(n) : 'GO!', W / 2, H / 2 + 50);
    g.fillStyle = '#fff';
    g.font = '24px system-ui, sans-serif';
    g.fillText('Hold UP to launch — brake late, drift the hairpins', W / 2, H / 2 + 110);
  }

  drawResults(g, W, H) {
    const race = this.race;
    g.fillStyle = 'rgba(5,8,16,0.82)';
    g.fillRect(0, 0, W, H);
    const px = W / 2 - 300;
    g.textAlign = 'center';
    g.fillStyle = '#ffd23f';
    g.font = 'bold 46px system-ui, sans-serif';
    const myRow = race.results.find((r) => r.isPlayer);
    g.fillText(`YOU FINISHED ${ordinal(myRow.position).toUpperCase()}`, W / 2, 110);
    g.fillStyle = '#fff';
    g.font = '22px system-ui, sans-serif';
    g.fillText(`Total ${fmtTime(myRow.totalTime)}  ·  Best lap ${fmtTime(myRow.bestLap)}`, W / 2, 146);
    // Table.
    let y = 200;
    g.font = '20px system-ui, sans-serif';
    for (const r of race.results) {
      const isMe = r.isPlayer;
      if (isMe) {
        g.fillStyle = 'rgba(255,210,63,0.18)';
        g.beginPath();
        g.roundRect(px, y - 28, 600, 36, 8);
        g.fill();
      }
      g.fillStyle = r.color;
      g.beginPath();
      g.arc(px + 24, y - 8, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.textAlign = 'left';
      g.fillText(`${ordinal(r.position)}`, px + 48, y);
      g.fillText(r.name, px + 120, y);
      g.textAlign = 'right';
      g.fillText(fmtTime(r.totalTime), px + 560, y);
      y += 40;
    }
    g.textAlign = 'center';
    g.fillStyle = '#cfe3ff';
    g.font = '20px system-ui, sans-serif';
    g.fillText('Press R to race again  ·  Esc for the menu', W / 2, y + 30);
  }

  drawMenu(g, W, H) {
    const race = this.race;
    // Sunset backdrop.
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1b2a52');
    sky.addColorStop(0.45, '#c65d7b');
    sky.addColorStop(0.75, '#f2a65a');
    sky.addColorStop(1, '#ffd23f');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    // Sun, top-right, clear of the car cards.
    g.fillStyle = '#fff3c4';
    g.beginPath();
    g.arc(W * 0.86, H * 0.13, 62, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(20,20,40,0.85)';
    g.lineWidth = 16;
    g.beginPath();
    const pts = race.track.samples;
    const s = 0.24;
    const ox = W / 2 - (WORLD.width * s) / 2;
    const oy = H * 0.52;
    g.moveTo(ox + pts[0].x * s, oy + pts[0].y * s);
    for (let i = 1; i < pts.length; i += 3) g.lineTo(ox + pts[i].x * s, oy + pts[i].y * s);
    g.closePath();
    g.stroke();
    // Title.
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.font = 'bold 64px system-ui, sans-serif';
    g.fillText('EMBER COAST', W / 2, 118);
    g.font = 'bold 64px system-ui, sans-serif';
    g.fillStyle = '#ffd23f';
    g.fillText('GRAND PRIX', W / 2, 184);
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.font = '21px system-ui, sans-serif';
    g.fillText('3 laps · 4 cars · one sunset coastline — brake late, drift the hairpins', W / 2, 222);

    // Car cards.
    this.carCards = [];
    const cardW = 250;
    const gap = 26;
    const totalW = cardW * 3 + gap * 2;
    let x = (W - totalW) / 2;
    const y = 268;
    CAR_DEFS.forEach((def, i) => {
      const sel = race.selectedCar === i;
      g.fillStyle = sel ? 'rgba(255,255,255,0.96)' : 'rgba(10,14,24,0.72)';
      g.beginPath();
      g.roundRect(x, y, cardW, 190, 14);
      g.fill();
      if (sel) {
        g.strokeStyle = '#ffd23f';
        g.lineWidth = 4;
        g.stroke();
      }
      // Car drawing, top-down, scaled up.
      g.save();
      g.translate(x + cardW / 2, y + 62);
      g.rotate(-Math.PI / 2);
      g.scale(1.7, 1.7);
      const fake = { x: 0, y: 0, angle: 0, color: def.color, dark: def.dark, accent: def.accent, isPlayer: true, name: '' };
      this.drawCar(g, fake);
      g.restore();
      g.textAlign = 'center';
      g.fillStyle = sel ? '#111' : '#fff';
      g.font = 'bold 24px system-ui, sans-serif';
      g.fillText(def.name, x + cardW / 2, y + 128);
      g.fillStyle = sel ? '#444' : '#cfe3ff';
      g.font = '16px system-ui, sans-serif';
      g.fillText(def.tag, x + cardW / 2, y + 152);
      g.fillText(def.desc, x + cardW / 2, y + 176);
      this.carCards.push({ x, y, w: cardW, h: 190, index: i });
      x += cardW + gap;
    });

    // Start button.
    const bw = 340;
    const bx = W / 2 - bw / 2;
    const by = H - 190;
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.roundRect(bx, by, bw, 62, 12);
    g.fill();
    g.fillStyle = '#1a1a1a';
    g.font = 'bold 28px system-ui, sans-serif';
    g.fillText('START RACE', W / 2, by + 40);
    this.menuButtons = [{ x: bx, y: by, w: bw, h: 62, action: 'start' }];

    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.font = '18px system-ui, sans-serif';
    g.fillText('Arrows / WASD to drive · Space to drift · P pause · R restart · M mute · Click a car, then START', W / 2, H - 96);
    g.fillText('First to the line after 3 laps wins. The field stays close — mind the hairpins.', W / 2, H - 66);
  }

  // Menu clicks: returns 'start' when the start button was hit.
  handleMenuClick(cx, cy) {
    for (const b of this.menuButtons) {
      if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) return b.action;
    }
    for (const c of this.carCards) {
      if (cx >= c.x && cx <= c.x + c.w && cy >= c.y && cy <= c.y + c.h) {
        this.race.selectedCar = c.index;
        return 'car';
      }
    }
    return null;
  }
}
