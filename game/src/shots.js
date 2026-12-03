// Glacier Cave Rally — screenshot presets. The screenshots are real renders
// of the game in a browser; `?shot=cover|start|action|finish` puts the race
// into a fixed, deterministic state first, so each shot shows the moment
// its name promises: the grid under the lights, the pack mid-race, a drift
// through the hairpin, the finish with the results.
//
// Nothing here is a mock: the cars are placed on the real track and the
// real race state (laps, times, positions) is set, then the normal render
// loop draws the frame.

import { pointAtDistance, tangentAt } from './track.js';
import { placeGrid } from './opponents.js';
import { updateRace } from './race.js';

function setCarOnRoad(game, car, dist, lateral, speed, slideAngle = 0) {
  const { track } = game;
  const pt = pointAtDistance(track, dist);
  const t = tangentAt(track, pt.index);
  const px = -t.y;
  const py = t.x;
  car.x = pt.x + px * lateral;
  car.y = pt.y + py * lateral;
  car.angle = Math.atan2(t.y, t.x) + slideAngle * 0.4;
  car.vx = Math.cos(car.angle) * speed;
  car.vy = Math.sin(car.angle) * speed;
  // Sideways velocity makes the drift read: the nose points one way,
  // the car travels another.
  if (slideAngle !== 0) {
    const side = slideAngle * speed * 0.55;
    car.vx += -Math.sin(car.angle) * side;
    car.vy += Math.cos(car.angle) * side;
  }
  car.sampleIndex = pt.index;
  car.speed = Math.hypot(car.vx, car.vy);
  car.drift = Math.abs(slideAngle);
  car.scrape = 0;
}

function snapCamera(game) {
  const player = game.cars[0];
  game.renderer.camX = player.x + player.vx * 0.22;
  game.renderer.camY = player.y + player.vy * 0.22;
}

function settlePositions(game) {
  // One race update recomputes every car's progress and the running order.
  for (const car of game.cars) {
    car.prevIndex = undefined;
    car.prevD = undefined;
    car.lapTravelled = 0;
  }
  updateRace(game.race, game.cars, game.track, 0.016, 0);
}

export function hairpinIndex(track) {
  // The tightest corner on the loop: the biggest heading change over a
  // short stretch. The action shot lives here.
  let best = 0;
  let bestTurn = -1;
  for (let i = 0; i < track.count; i += 4) {
    const a = tangentAt(track, i);
    const b = tangentAt(track, i + 42);
    const cross = Math.abs(a.x * b.y - a.y * b.x);
    if (cross > bestTurn) {
      bestTurn = cross;
      best = i;
    }
  }
  return best;
}

export function applyShot(game, name) {
  const { track, cars, race } = game;
  const player = cars[0];

  if (name === 'start') {
    placeGrid(cars, track);
    race.phase = 'countdown';
    race.countdownT = 0.25; // the "3" lamp, grid set, lights on
    race.countdownStep = 3;
    race.raceMs = 0;
    race.positions = [1, 2, 3, 4, 5, 6, 7, 0]; // the player starts P8
    game.renderer.zoom = 0.85;
    snapCamera(game);
    // Drop the grid below the countdown number: the lights and the big
    // "3" stay clear of the cars.
    game.renderer.camY -= 170;
    return;
  }

  if (name === 'action') {
    const hp = hairpinIndex(track);
    const d = track.samples[hp].d;
    race.phase = 'racing';
    race.raceMs = 47800;
    for (const car of cars) {
      car.lap = 2;
      car.lapStartMs = 21400;
      car.bestLapMs = 21400 + Math.round(600 + car.slot * 340);
      car.lastLapMs = car.bestLapMs;
    }
    // The player, mid-drift on the hairpin entry, rivals tight behind.
    setCarOnRoad(game, player, d - 40, -18, 330, 0.55);
    player.lap = 2;
    const gaps = [150, 210, 260, 320, 390, 470, 560];
    for (let i = 1; i < cars.length; i++) {
      setCarOnRoad(game, cars[i], d - 40 - gaps[i - 1], (i % 2 === 0 ? 26 : -30), 300 - i * 8, i === 1 ? 0.3 : 0.12);
      cars[i].lap = 2;
    }
    game.renderer.zoom = 0.95;
    settlePositions(game);
    snapCamera(game);
    return;
  }

  if (name === 'finish') {
    race.phase = 'finished';
    race.raceMs = 66800;
    race.message = 'FINISH!';
    // The player crosses the line in P2, rivals strung out behind.
    setCarOnRoad(game, player, 60, 0, 240, 0);
    player.lap = 3;
    player.finished = true;
    player.finishMs = 66800;
    player.bestLapMs = 21400;
    player.lastLapMs = 22100;
    const rivals = [
      { d: 240, ms: 66300, best: 21100 },
      { d: -260, ms: null, best: 21600 },
      { d: -520, ms: null, best: 21900 },
      { d: -760, ms: null, best: 22200 },
      { d: -1040, ms: null, best: 22600 },
      { d: -1300, ms: null, best: 22900 },
      { d: -1600, ms: null, best: 23400 },
    ];
    for (let i = 1; i < cars.length; i++) {
      const r = rivals[i - 1];
      setCarOnRoad(game, cars[i], r.d, (i % 2 === 0 ? 24 : -28), r.ms ? 250 : 300, 0);
      cars[i].lap = 3;
      cars[i].bestLapMs = r.best;
      cars[i].lastLapMs = r.best + 900;
      if (r.ms) {
        cars[i].finished = true;
        cars[i].finishMs = r.ms;
      }
    }
    game.renderer.zoom = 0.9;
    // Positions are final: rival EMBER won by half a second, the player
    // takes P2. (updateRace returns early once the phase is 'finished',
    // so the order is set here, not recomputed.)
    race.positions = [1, 0, 2, 3, 4, 5, 6, 7];
    snapCamera(game);
    // Drop the player below the results panel so the car and the
    // checkered line stay visible beside the standings.
    game.renderer.camY -= 230;
    return;
  }

  // Default: cover — lap 2, mid-race, the pack bunched on a fast sweeper.
  const d = track.totalLen * 0.36;
  race.phase = 'racing';
  race.raceMs = 33200;
  for (const car of cars) {
    car.lap = 2;
    car.lapStartMs = 21400;
    car.bestLapMs = 21400 + car.slot * 420;
    car.lastLapMs = car.bestLapMs;
  }
  setCarOnRoad(game, player, d, -12, 400, 0.12);
  player.lap = 2;
  const gaps = [90, 150, 210, 280, 360, 450, 540];
  for (let i = 1; i < cars.length; i++) {
    setCarOnRoad(game, cars[i], d - gaps[i - 1], (i % 2 === 0 ? 30 : -34), 390 - i * 6, 0.08);
    cars[i].lap = 2;
  }
  game.renderer.zoom = 0.8; // pulled back, so the track's shape reads
  settlePositions(game);
  snapCamera(game);
}
