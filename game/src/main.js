// Ember Coast Grand Prix — entry point: loop, screens and demo mode.
// One job: wire input, race and renderer together and run the game.

import { Race } from './race.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(location.search);
// ?demo=1 plays the race with an autopilot (used to take real screenshots).
// ?laps=N shortens the race for testing.
const demo = params.get('demo') === '1';
const laps = Number.parseInt(params.get('laps') || '', 10);

const sound = new SoundEngine();
const race = new Race(sound);
if (Number.isFinite(laps) && laps >= 1 && laps <= 9) race.laps = laps;
race.demo = demo;
const renderer = new Renderer(canvas, race);
const input = new Input(canvas);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  renderer.zoom = canvas.width >= 1600 ? 0.95 : 0.85;
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let fpsAccum = 0;
let fpsFrames = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fpsAccum += dt;
  fpsFrames += 1;
  if (fpsAccum >= 1) {
    window.__fps = Math.round(fpsFrames / fpsAccum);
    fpsAccum = 0;
    fpsFrames = 0;
  }

  // Keys that work on any screen.
  if (input.pressed('m')) sound.setMuted(!sound.muted);
  if (input.pressed('r')) {
    if (race.state === 'racing' || race.state === 'finished' || race.state === 'countdown') {
      renderer.resetSkids();
      race.startRace();
    }
  }
  if (input.pressed('p')) race.togglePause();
  if (input.pressed('escape')) {
    if (race.state !== 'menu') race.resetToMenu();
  }

  if (race.state === 'menu') {
    for (const c of input.consumeClicks()) {
      const hit = renderer.handleMenuClick(c.x, c.y);
      if (hit === 'start') {
        sound.ensure();
        sound.resume();
        renderer.resetSkids();
        race.startRace();
      } else if (hit === 'car') {
        sound.ensure();
      }
    }
    if (input.pressed('enter')) {
      sound.ensure();
      sound.resume();
      renderer.resetSkids();
      race.startRace();
    }
    // Arrow keys pick a car on the menu.
    if (input.pressed('arrowleft', 'a')) race.selectedCar = (race.selectedCar + 2) % 3;
    if (input.pressed('arrowright', 'd')) race.selectedCar = (race.selectedCar + 1) % 3;
  } else {
    input.consumeClicks();
  }

  if (race.state === 'countdown' || race.state === 'racing') {
    sound.ensure();
    const speed01 = Math.min(1, Math.abs(race.player.speed) / 620);
    sound.update(speed01, race.player.drifting, race.state === 'racing');
  }

  race.update(dt, input);
  renderer.draw(dt);
  requestAnimationFrame(frame);
}

// Expose a little state for headless testing and screenshots.
window.__game = {
  race,
  get state() {
    return race.state;
  },
  get position() {
    return race.positionOf(race.player);
  },
  get lap() {
    return race.player.lap;
  },
  get speed() {
    return race.player.speed;
  },
};

if (demo) {
  // Auto-start so screenshots show a real race in progress.
  sound.ensure();
  renderer.resetSkids();
  race.startRace();
}

requestAnimationFrame(frame);
