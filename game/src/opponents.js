// Glacier Cave Rally — the seven rivals. Each one chases a lookahead point
// on the centreline, offset to its own lane, and brakes early for corners:
// the same rule the player has to learn. A little rubber-banding keeps the
// field close for the whole race instead of spreading out.

import { RIVAL_SKILL } from './config.js';
import { clamp } from './random.js';
import { pointAtDistance, tangentAt } from './track.js';
import { stepCar } from './physics.js';
import { wrapIndex } from './random.js';

export function initOpponents(cars, track, rng) {
  cars.forEach((car, i) => {
    if (car.player) return;
    car.aiSkill = RIVAL_SKILL[(i - 1) % RIVAL_SKILL.length];
    car.aiOffset = [-34, 34, -16, 16, -46, 46, 0][i - 1] || 0;
    car.aiWobble = rng() * Math.PI * 2;
  });
}

function curvatureAhead(track, sampleIndex, lookSamples) {
  // How much the road turns over the next stretch: 0 = straight, 1 = hairpin.
  const a = tangentAt(track, sampleIndex);
  const b = tangentAt(track, sampleIndex + lookSamples);
  const cross = Math.abs(a.x * b.y - a.y * b.x);
  return clamp(cross * 1.6, 0, 1);
}

export function updateOpponents(game, dt) {
  const { track, cars, race } = game;
  const player = cars[0];
  for (let i = 1; i < cars.length; i++) {
    const car = cars[i];
    if (car.finished) {
      stepCar(car, { throttle: 0.25, steer: 0, handbrake: false }, dt, track);
      continue;
    }
    // Lookahead grows with speed: fast cars aim further down the road.
    const speed = Math.hypot(car.vx, car.vy);
    const look = Math.round(14 + speed * 0.055);
    const target = pointAtDistance(track, track.samples[car.sampleIndex].d + look * (track.totalLen / track.count));
    const t = tangentAt(track, car.sampleIndex + look);
    const px = -t.y;
    const py = t.x;
    const wobble = Math.sin(game.time * 0.7 + car.aiWobble) * 6;
    const tx = target.x + px * (car.aiOffset + wobble);
    const ty = target.y + py * (car.aiOffset + wobble);

    // Steer toward the target point.
    const dx = tx - car.x;
    const dy = ty - car.y;
    const want = Math.atan2(dy, dx);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const steer = clamp(diff * 2.2, -1, 1);

    // Brake early: the tighter the corner ahead, the sooner they lift.
    const corner = curvatureAhead(track, car.sampleIndex, look + 26);
    const cornerSpeed = 520 * (1 - corner * 0.62) * car.aiSkill;
    let throttle = 1;
    if (speed > cornerSpeed) throttle = speed > cornerSpeed + 90 ? -0.9 : 0.05;

    // Rubber-band: rivals behind the player get a small push, rivals far
    // ahead ease off, so the pack stays a race instead of a parade.
    const gap = player.progress - car.progress;
    if (gap > 500) throttle = Math.min(1, throttle + 0.25);
    if (gap < -700) throttle = Math.min(throttle, 0.55);

    stepCar(car, { throttle, steer, handbrake: false }, dt, track);
    // Keep rivals from piling onto each other in the same lane.
    for (let j = 1; j < cars.length; j++) {
      if (j === i) continue;
      const o = cars[j];
      const ddx = car.x - o.x;
      const ddy = car.y - o.y;
      const d2 = ddx * ddx + ddy * ddy;
      if (d2 < 34 * 34 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const push = (34 - d) * 0.5;
        car.x += (ddx / d) * push;
        car.y += (ddy / d) * push;
      }
    }
  }
  void race;
  void wrapIndex;
}

// Grid placement: 8 cars in two columns behind the start line, player last
// so the opening is a fight through the pack.
export function placeGrid(cars, track) {
  const startD = track.samples[0].d;
  const step = track.totalLen / track.count;
  cars.forEach((car, i) => {
    // The player starts at the back of the grid (P8) and fights forward.
    const slot = car.player ? 7 : i - 1;
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const back = 26 + row * 46;
    const lateral = col === 0 ? -30 : 30;
    const d = startD - back;
    const idx = Math.round(d / step);
    const pt = pointAtDistance(track, d);
    const t = tangentAt(track, idx);
    car.x = pt.x + -t.y * lateral;
    car.y = pt.y + t.x * lateral;
    car.angle = Math.atan2(t.y, t.x);
    car.vx = 0;
    car.vy = 0;
    car.sampleIndex = ((idx % track.count) + track.count) % track.count;
    car.lap = 1;
    car.progress = 0;
    car.finished = false;
    car.finishMs = null;
    car.bestLapMs = null;
    car.lastLapMs = null;
  });
}
