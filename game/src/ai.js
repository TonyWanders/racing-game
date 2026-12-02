// Ember Coast Grand Prix — the AI drivers.
// One job: decide throttle, brake, steering and drift for one rival car.

import { clamp, angleDiff } from './config.js';

export function aiDrive(car, race, dt) {
  const track = car.track;
  const speed = Math.abs(car.speed);
  const skill = car.def.skill ?? 1;

  // Look ahead further the faster we go, and aim at our own racing line.
  const offset = car.def.offset || 0;
  const lookAhead = clamp(90 + speed * 0.55, 90, 420);
  const targetDist = car.progress + lookAhead;
  const target = track.pointAt(targetDist + offset * 0.4);
  const aimX = target.x + target.nx * offset;
  const aimY = target.y + target.ny * offset;
  const wantAngle = Math.atan2(aimY - car.y, aimX - car.x);
  const steer = clamp(angleDiff(wantAngle, car.angle) * 2.4, -1, 1);

  // Brake for the corner ahead: the sharper the bend, the slower we go.
  let maxCornerSpeed = 620;
  for (let d = 40; d < 560; d += 40) {
    const p = track.pointAt(car.progress + d);
    const cornerSpeed = 620 - Math.abs(p.curve) * 12000;
    if (cornerSpeed < maxCornerSpeed) maxCornerSpeed = cornerSpeed;
  }
  maxCornerSpeed = Math.max(170, maxCornerSpeed);

  // Rubber band: stay close to the player so the field never spreads out.
  const player = race.player;
  let band = 1;
  if (player && !car.isPlayer) {
    const gap = player.progress + player.lap * track.length - (car.progress + car.lap * track.length);
    if (gap > 500) band = 1.07;
    else if (gap < -700) band = 0.94;
  }
  const targetSpeed = maxCornerSpeed * skill * band;

  let throttle = false;
  let brake = false;
  if (speed < targetSpeed) throttle = true;
  else if (speed > targetSpeed + 40) brake = true;

  // Drift the tightest hairpins instead of crawling through them.
  const ahead = track.pointAt(car.progress + 160);
  const drift = Math.abs(ahead.curve) > 0.04 && speed > 230 && Math.abs(steer) > 0.45;

  // Unstick: if we have not moved in a while, reverse briefly.
  if (car.stuckTime > 1.2) {
    return { throttle: false, brake: true, steer: -steer, drift: false };
  }
  return { throttle, brake, steer, drift };
}
