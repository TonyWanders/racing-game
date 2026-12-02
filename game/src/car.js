// Ember Coast Grand Prix — the car: arcade physics, drift and off-track.
// One job: how a car moves, slides and slows, for player and AI alike.

import { clamp, angleDiff } from './config.js';

export class Car {
  constructor(def, track, isPlayer) {
    this.def = def;
    this.track = track;
    this.isPlayer = isPlayer;
    this.name = def.name;
    this.color = def.color;
    this.dark = def.dark;
    this.accent = def.accent;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.speed = 0; // signed world units per second, forward positive
    this.velAngle = 0; // direction the car is actually travelling (drift)
    this.steerAngle = 0;
    this.offTrack = false;
    this.drifting = false;
    this.skid = 0; // 0..1, how hard the tyres are sliding
    this.sampleIndex = 0;
    this.progress = 0; // world units along the lap from the start line
    this.lap = 0;
    this.lapStart = 0;
    this.lapTimes = [];
    this.finished = false;
    this.finishTime = null;
    this.wrongWay = false;
    this.wrongWayTime = 0;
    this.lastProgress = 0;
    this.stuckTime = 0;
  }

  placeAtStart(slot) {
    const st = this.track.start;
    // Grid slots: two columns behind the line, player at the back.
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const back = 60 + row * 62;
    const side = (col === 0 ? -1 : 1) * 36;
    const bx = Math.cos(st.angle);
    const by = Math.sin(st.angle);
    this.x = st.x - bx * back + st.nx * side;
    this.y = st.y - by * back + st.ny * side;
    this.angle = st.angle;
    this.velAngle = st.angle;
    this.speed = 0;
    this.sampleIndex = this.track.startIndex;
    this.progress = -back;
    this.lastProgress = this.progress;
  }

  update(dt, input, elapsed) {
    const def = this.def;
    const top = def.topSpeed;
    const grip = def.grip;

    // Throttle / brake / reverse.
    if (input.throttle) {
      const fwd = this.speed < top ? 1 : 0;
      this.speed += def.accel * fwd * dt;
    }
    if (input.brake) {
      if (this.speed > 30) this.speed -= def.accel * 1.9 * dt;
      else this.speed -= def.accel * 0.55 * dt; // reverse
      if (this.speed < -180) this.speed = -180;
    }
    if (!input.throttle && !input.brake) {
      this.speed -= this.speed * 0.35 * dt;
      if (Math.abs(this.speed) < 4) this.speed = 0;
    }

    // Steering: sharper at low speed, calmer flat out. Drift loosens the rear.
    const speedFactor = clamp(Math.abs(this.speed) / 320, 0, 1);
    const steerRate = (2.6 - speedFactor * 1.15) * def.steer;
    const targetSteer = (input.steer || 0) * steerRate;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * 9);
    const wantDrift = !!input.drift && Math.abs(this.speed) > 180;
    this.drifting = wantDrift;
    const gripNow = wantDrift ? grip * 0.45 : grip;
    this.angle += this.steerAngle * dt * clamp(this.speed / 220, -1, 1) * (this.speed < 0 ? -1 : 1);

    // Velocity follows heading, lagging while drifting (the slide).
    const lag = clamp(dt * (wantDrift ? 2.2 : 9) * gripNow, 0, 1);
    this.velAngle += angleDiff(this.angle, this.velAngle) * lag;
    this.skid = clamp(Math.abs(angleDiff(this.angle, this.velAngle)) * 2.2, 0, 1);

    // Off-track check: grass drag and a lower top speed.
    const near = this.track.nearest(this.x, this.y, this.sampleIndex);
    this.sampleIndex = near.index;
    const lat = this.track.lateral(this.x, this.y, near.index);
    this.offTrack = Math.abs(lat) > this.track.halfWidth + 4;
    const grass = this.offTrack;
    if (grass) {
      this.speed -= this.speed * 1.1 * dt;
      if (this.speed > 300) this.speed = 300;
    }
    // Soft wall: push back inside the shoulder instead of a hard stop.
    const maxLat = this.track.halfWidth + 34;
    if (Math.abs(lat) > maxLat) {
      const push = Math.abs(lat) - maxLat;
      const s = this.track.samples[near.index];
      const dir = lat > 0 ? -1 : 1;
      this.x += s.nx * dir * push;
      this.y += s.ny * dir * push;
      this.speed *= 1 - Math.min(0.5, dt * 4);
      this.velAngle = this.angle;
    }

    this.x += Math.cos(this.velAngle) * this.speed * dt;
    this.y += Math.sin(this.velAngle) * this.speed * dt;

    // Progress along the lap, from the start line.
    const prog = this.track.progress(near.index);
    const delta = prog - this.lastProgress;
    if (delta > this.track.length * 0.5) this.progress -= this.track.length - delta;
    else if (delta < -this.track.length * 0.5) this.progress += this.track.length + delta;
    else this.progress += delta;
    this.lastProgress = prog;

    // Wrong-way detection: progress falling while moving.
    if (this.speed > 60 && delta < -0.5) {
      this.wrongWayTime += dt;
      this.wrongWay = this.wrongWayTime > 0.8;
    } else {
      this.wrongWayTime = Math.max(0, this.wrongWayTime - dt * 2);
      if (this.wrongWayTime <= 0) this.wrongWay = false;
    }

    // Lap counting: crossing the start line after most of a lap.
    if (this.progress >= this.track.length) {
      this.progress -= this.track.length;
      this.lap += 1;
      const lapTime = elapsed - this.lapStart;
      this.lapTimes.push(lapTime);
      this.lapStart = elapsed;
    }
    if (Math.abs(this.speed) < 8) this.stuckTime += dt;
    else this.stuckTime = 0;
  }

  // Put the car back on the centreline facing the right way.
  resetToTrack() {
    const s = this.track.samples[this.sampleIndex];
    this.x = s.x;
    this.y = s.y;
    this.angle = s.angle;
    this.velAngle = s.angle;
    this.speed = 0;
  }
}
