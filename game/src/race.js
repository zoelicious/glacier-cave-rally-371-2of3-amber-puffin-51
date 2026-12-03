// Glacier Cave Rally — the race itself: countdown, laps, timing and the
// running order. A lap counts when a car crosses the start line heading the
// right way, after having covered most of the lap — so cutting across the
// infield can never steal a lap.

import { COUNTDOWN_STEP, TOTAL_LAPS } from './config.js';

export function makeRace() {
  return {
    phase: 'countdown', // countdown | racing | finished
    countdownT: 0, // seconds since the countdown began
    countdownStep: 3, // 3, 2, 1, 0 = GO
    raceMs: 0, // ms since GO
    positions: [], // car indices sorted best-first
    leaderProgress: 0,
    message: '',
    messageT: 0,
  };
}

export function startRace(race) {
  race.phase = 'countdown';
  race.countdownT = 0;
  race.countdownStep = 3;
  race.raceMs = 0;
  race.positions = [];
  race.message = '';
  race.messageT = 0;
}

export function updateRace(race, cars, track, dt, nowMs) {
  if (race.phase === 'countdown') {
    race.countdownT += dt;
    const step = 3 - Math.floor(race.countdownT / COUNTDOWN_STEP);
    race.countdownStep = Math.max(0, step);
    if (race.countdownT >= COUNTDOWN_STEP * 3) {
      race.phase = 'racing';
      race.raceMs = 0;
      for (const car of cars) car.lapStartMs = 0;
    }
    return;
  }
  if (race.phase !== 'racing') return;
  race.raceMs += dt * 1000;

  for (const car of cars) {
    if (car.finished) continue;
    // Progress = laps completed * lap length + distance along this lap.
    // On lap 1 a car still behind the line (the grid) counts negative
    // distance, so nobody starts the race looking like the leader.
    const d = track.samples[car.sampleIndex].d;
    let along = d;
    if (car.lap === 1 && d > track.totalLen * 0.5) along = d - track.totalLen;
    const lapBase = (car.lap - 1) * track.totalLen;
    car.progress = lapBase + along;
    // Distance actually travelled this lap, so the start-line crossing at
    // the green light (the grid sits behind the line) can never count as
    // a lap: only a crossing after most of the lap is covered counts.
    if (car.prevD !== undefined) {
      let delta = d - car.prevD;
      if (delta < -track.totalLen * 0.5) delta += track.totalLen;
      if (delta > track.totalLen * 0.5) delta -= track.totalLen;
      car.lapTravelled = (car.lapTravelled || 0) + Math.max(0, delta);
    }
    car.prevD = d;
    // Crossing the line: the car's sample index wrapped from the end of the
    // loop back to the start while it was near the line.
    if (car.prevIndex !== undefined) {
      const wrapped = car.prevIndex > track.count * 0.8 && car.sampleIndex < track.count * 0.2;
      const forward = track.samples[car.sampleIndex].d < track.samples[car.prevIndex].d;
      if (wrapped && forward && (car.lapTravelled || 0) > track.totalLen * 0.7) {
        const lapMs = race.raceMs - car.lapStartMs;
        car.lastLapMs = lapMs;
        if (car.bestLapMs == null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
        car.lapStartMs = race.raceMs;
        car.lapTravelled = 0;
        car.lap += 1;
        if (car.lap > TOTAL_LAPS) {
          car.finished = true;
          car.finishMs = race.raceMs;
          car.lap = TOTAL_LAPS;
          car.progress = TOTAL_LAPS * track.totalLen + (car.finishMs % 1000) * 0.001;
        }
      }
    }
    car.prevIndex = car.sampleIndex;
  }

  // Running order, best first.
  race.positions = cars
    .map((car, i) => i)
    .sort((a, b) => {
      const ca = cars[a];
      const cb = cars[b];
      if (ca.finished && cb.finished) return (ca.finishMs || 0) - (cb.finishMs || 0);
      if (ca.finished) return -1;
      if (cb.finished) return 1;
      return cb.progress - ca.progress;
    });
  race.leaderProgress = cars[race.positions[0]].progress;

  // The race ends when the player finishes, or when everyone is home.
  const player = cars[0];
  if (player.finished || cars.every((c) => c.finished)) {
    race.phase = 'finished';
    race.message = player.finished ? 'FINISH!' : 'RACE OVER';
    race.messageT = 0;
  }
}

export function playerPosition(race, cars) {
  if (!race.positions.length) return 8;
  return race.positions.indexOf(0) + 1;
}

export function countdownLabel(race) {
  if (race.phase !== 'countdown') return '';
  return race.countdownStep > 0 ? String(race.countdownStep) : 'GO!';
}

// Final standings for the results panel, best first.
export function finalStandings(race, cars) {
  const order = race.positions.length ? race.positions : cars.map((_, i) => i);
  return order.map((i, rank) => ({
    rank: rank + 1,
    car: cars[i],
    timeMs: cars[i].finishMs,
  }));
}
