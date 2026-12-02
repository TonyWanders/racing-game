# Ember Coast Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/TonyWanders/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/TonyWanders/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down racing game that plays offline in a desktop browser from its own files. Three laps around a sunset coastline, four cars on the grid, hairpins that reward braking early and a drift that reads in the tyre smoke.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server, e.g. `node serve.ts` then http://localhost:8080).

- **Arrows / WASD** — drive
- **Space** — drift (handbrake)
- **P** — pause · **R** — restart · **M** — mute · **Esc** — menu
- Click a car card on the menu to pick your car, then **START RACE** (or press Enter).

## The race

- 3 laps of the Ember Coast loop: a long start straight, S-curves, two hairpins and a seaside run, with kerbs, tyre stacks, palms and a grandstand.
- 3 AI rivals (Mara, Juno, Pip) on their own racing lines with a rubber band that keeps the field close all race.
- 3 cars that play differently: Comet GT (balanced), Falcon S (top speed, slides wide), Badger R (grip, launches out of hairpins).
- Live HUD: lap counter, position, race time, best lap, speed in km/h, lap times and a minimap. Countdown start, FINAL LAP callout, results table with every finisher.
- Synthesized sound only (WebAudio engine, skid and fanfare) — no audio files, no network requests.

## Files

- `game/index.html` — the page
- `game/src/main.js` — loop, screens, demo mode
- `game/src/race.js` — race states, laps, positions, timing
- `game/src/track.js` — spline track, geometry and painted world
- `game/src/car.js` — arcade physics, drift, off-track
- `game/src/ai.js` — rival drivers and rubber-banding
- `game/src/render.js` — world, cars, effects, HUD, menus
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sounds
- `game/src/config.js` — constants, cars, track shape
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — real renders of the game's own code

Built for the [make.fun](https://make.fun/bounty/best-racing-game-20261202-2000) "Make the best racing game" bounty by @anthony-orji.
