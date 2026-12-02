// Ember Coast Grand Prix — the race: states, laps, positions and timing.
// One job: run a race from menu to results and know who is where.

import { LAPS, COUNTDOWN_MS, CAR_DEFS, AI_DEFS } from './config.js';
import { Car } from './car.js';
import { aiDrive } from './ai.js';
import { Track } from './track.js';

export class Race {
  constructor(sound) {
    this.sound = sound;
    this.track = new Track();
    this.state = 'menu'; // menu | countdown | racing | finished
    this.cars = [];
    this.player = null;
    this.selectedCar = 0;
    this.elapsed = 0; // race clock in ms, starts at GO
    this.countdownLeft = COUNTDOWN_MS;
    this.lastTick = -1;
    this.message = null;
    this.messageUntil = 0;
    this.laps = LAPS;
    this.results = null;
    this.paused = false;
    this.finishAnnounced = false;
    this.demo = false;
    this.bestLap = null;
    this.makeCars(0);
  }

  makeCars(selected) {
    this.cars = [];
    const playerDef = CAR_DEFS[selected];
    this.player = new Car(playerDef, this.track, true);
    this.player.placeAtStart(3); // player starts at the back of the grid
    this.cars.push(this.player);
    AI_DEFS.forEach((def, i) => {
      const c = new Car(def, this.track, false);
      c.placeAtStart(i);
      this.cars.push(c);
    });
  }

  startRace() {
    this.makeCars(this.selectedCar);
    this.state = 'countdown';
    this.elapsed = 0;
    this.countdownLeft = COUNTDOWN_MS;
    this.lastTick = -1;
    this.message = null;
    this.results = null;
    this.finishAnnounced = false;
    this.finalLapAnnounced = false;
    this.playerFinishedAt = 0;
    this.bestLap = null;
    this.paused = false;
    this.cars.forEach((c) => {
      c.lapStart = 0;
    });
  }

  // Order cars by total race distance covered (laps + progress).
  standings() {
    const total = (c) => c.lap * this.track.length + c.progress;
    return [...this.cars].sort((a, b) => total(b) - total(a));
  }

  positionOf(car) {
    return this.standings().indexOf(car) + 1;
  }

  update(dt, input) {
    if (this.state === 'countdown') {
      this.countdownLeft -= dt * 1000;
      const tick = Math.ceil(this.countdownLeft / 1000);
      if (tick !== this.lastTick && tick >= 0 && tick <= 3) {
        this.lastTick = tick;
        this.sound.countdownTick(tick === 0);
      }
      if (this.countdownLeft <= 0) {
        this.state = 'racing';
        this.sound.countdownTick(true);
        this.showMessage('GO!', 1200);
      }
      return;
    }
    if (this.state !== 'racing') return;
    if (this.paused) return;

    this.elapsed += dt * 1000;

    // Player input (or autopilot in demo mode).
    const drive = this.demo ? aiDrive(this.player, this, dt) : input.drive();
    this.player.update(dt, drive, this.elapsed);
    for (const c of this.cars) {
      if (c.isPlayer) continue;
      c.update(dt, aiDrive(c, this, dt), this.elapsed);
    }

    // Best lap so far.
    const laps = this.player.lapTimes;
    if (laps.length > 0) {
      const best = Math.min(...laps);
      if (this.bestLap === null || best < this.bestLap) this.bestLap = best;
    }

    // Final lap callout, once.
    if (this.player.lap === this.laps - 1 && this.player.lapTimes.length === this.laps - 1 && !this.finalLapAnnounced) {
      this.finalLapAnnounced = true;
      this.showMessage('FINAL LAP', 2000);
    }

    // Finish: player crosses the line after the last lap.
    if (this.player.lap >= this.laps && !this.player.finished) {
      this.player.finished = true;
      this.player.finishTime = this.elapsed;
      this.sound.fanfare();
      this.showMessage('FINISH!', 2500);
      this.playerFinishedAt = this.elapsed;
    }
    for (const c of this.cars) {
      if (!c.isPlayer && c.lap >= this.laps && !c.finished) {
        c.finished = true;
        c.finishTime = this.elapsed;
      }
    }
    // Results once everyone is in, or 8 seconds after the player finished.
    if (this.player.finished && !this.results) {
      const allIn = this.cars.every((c) => c.finished);
      if (allIn || this.elapsed - this.playerFinishedAt > 8000) {
        this.state = 'finished';
        this.buildResults();
      }
    }
  }

  buildResults() {
    const order = this.standings();
    this.results = order.map((c, i) => ({
      position: i + 1,
      name: c.isPlayer ? `${c.name} (YOU)` : c.name,
      color: c.color,
      totalTime: c.finishTime ?? this.elapsed,
      bestLap: c.lapTimes.length > 0 ? Math.min(...c.lapTimes) : null,
      lapTimes: [...c.lapTimes],
      isPlayer: c.isPlayer,
    }));
  }

  showMessage(text, ms) {
    this.message = text;
    this.messageUntil = performance.now() + ms;
  }

  togglePause() {
    if (this.state === 'racing') this.paused = !this.paused;
  }

  resetToMenu() {
    this.state = 'menu';
    this.makeCars(this.selectedCar);
    this.results = null;
    this.elapsed = 0;
    this.paused = false;
  }
}
