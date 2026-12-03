// Glacier Cave Rally — the entry point. Wires the modules together: the
// track, the eight cars, the ice physics, the race, the renderer, the HUD
// and the sound. One fixed-step loop (60 Hz) so the game plays the same on
// every machine, and a `?shot=` query that puts the race into a fixed state
// for screenshots.

import { CAR_SPECS } from './config.js';
import { buildTrack } from './track.js';
import { makeCar } from './car.js';
import { stepCar } from './physics.js';
import { initOpponents, placeGrid, updateOpponents } from './opponents.js';
import { makeRace, startRace, updateRace } from './race.js';
import { makeRenderer, renderWorld, recordSkids } from './render.js';
import { drawHud } from './hud.js';
import { makeAudio, ensureAudio, updateAudio, countdownBeeps, finishFanfare, setMuted } from './audio.js';
import { makeInput, attachInput, readControl, consumeRestart, consumeMute } from './input.js';
import { applyShot } from './shots.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot') || '';

const track = buildTrack();
const rng = makeRng(seed);
const cars = CAR_SPECS.map((spec, i) => makeCar(spec, i));
const race = makeRace();
const renderer = makeRenderer(seed);
const audio = makeAudio();
const input = makeInput();

const game = {
  track,
  cars,
  race,
  renderer,
  audio,
  input,
  time: 0,
};

initOpponents(cars, track, rng);
placeGrid(cars, track);
startRace(race);
renderer.camX = cars[0].x;
renderer.camY = cars[0].y;

let fanfarePlayed = false;

function resetRace() {
  placeGrid(cars, track);
  startRace(race);
  for (const car of cars) {
    car.lap = 1;
    car.progress = 0;
    car.prevIndex = undefined;
    car.prevD = undefined;
    car.lapTravelled = 0;
    car.finished = false;
    car.finishMs = null;
    car.bestLapMs = null;
    car.lastLapMs = null;
  }
  fanfarePlayed = false;
  renderer.camX = cars[0].x;
  renderer.camY = cars[0].y;
  renderer.skidMarks = [];
}

attachInput(input, () => ensureAudio(audio));

if (shotName) {
  // A screenshot state: deterministic, no countdown wait, no input needed.
  applyShot(game, shotName);
  game.time = 3;
} else {
  resetRace();
}

function step(dt) {
  game.time += dt;
  if (consumeRestart(input)) resetRace();
  if (consumeMute(input)) setMuted(audio, !audio.muted);

  const prevPhase = race.phase;
  updateRace(race, cars, track, dt, performance.now());
  countdownBeeps(audio, race);
  if (race.phase === 'finished' && prevPhase !== 'finished' && !fanfarePlayed) {
    fanfarePlayed = true;
    finishFanfare(audio);
  }

  if (race.phase === 'racing') {
    const control = readControl(input);
    stepCar(cars[0], control, dt, track);
    updateOpponents(game, dt);
  } else if (race.phase === 'countdown') {
    // Cars sit on the grid, engines idling; a little rev shows the start.
    for (const car of cars) {
      car.vx = 0;
      car.vy = 0;
      car.speed = 0;
      car.drift = 0;
    }
  } else {
    // Finished: the field cruises on behind the line.
    updateOpponents(game, dt);
  }
  recordSkids(game, renderer);
  updateAudio(audio, game);
}

let lastT = 0;
function frame(now) {
  // A screenshot state is frozen: the preset already holds the moment, so
  // the frame is rendered as-is and the race never advances past it.
  if (!shotName) {
    // Real elapsed time, in fixed 1/60 s substeps: the race runs at true
    // speed even on a slow machine, and the physics stays stable.
    if (!lastT) lastT = now;
    let dt = Math.min((now - lastT) / 1000, 0.12);
    lastT = now;
    let sub = Math.max(1, Math.min(6, Math.ceil(dt / (1 / 60))));
    for (let i = 0; i < sub; i++) step(1 / 60);
  }
  renderWorld(ctx, game, renderer);
  drawHud(ctx, game);
  requestAnimationFrame(frame);
}

// Debug hook for automated play-tests (read-only state, no cheats).
window.__glacier = game;

requestAnimationFrame(frame);
