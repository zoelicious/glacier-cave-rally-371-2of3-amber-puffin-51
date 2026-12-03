// Glacier Cave Rally — ice physics. The car has a heading and a velocity
// vector, and on ice the two disagree: velocity only slowly aligns with the
// nose, so the car slides. That slide is the game: brake early, turn in
// smooth, and the drift carries speed through the corner; brake late and
// the wall collects you.
//
// stepCar(car, control, dt, track) moves one car for one frame.
// control: { throttle: -1..1, steer: -1..1, handbrake: bool }
// Returns nothing; the car is mutated in place.

import {
  ENGINE_ACCEL, BRAKE_ACCEL, REVERSE_ACCEL, MAX_SPEED, MAX_REVERSE,
  STEER_RATE, GRIP_FORWARD, GRIP_LATERAL, OFFROAD_DRAG, WALL_BOUNCE,
  HANDBRAKE_GRIP,
} from './config.js';
import { clamp } from './random.js';
import { nearestSample } from './track.js';

export function stepCar(car, control, dt, track) {
  const speed = Math.hypot(car.vx, car.vy);
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  // Forward speed along the nose (negative = sliding backwards).
  const forward = car.vx * fx + car.vy * fy;

  // Steering: full lock only at low speed, easing off as the car goes fast,
  // and useless when the car is barely moving.
  const steerAuthority = clamp(speed / 90, 0, 1) * (1 / (1 + speed / 620));
  car.angle += control.steer * STEER_RATE * steerAuthority * dt * (forward < -10 ? -1 : 1);
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);

  // Engine / brake along the nose.
  if (control.throttle > 0) {
    car.vx += nx * ENGINE_ACCEL * control.throttle * dt;
    car.vy += ny * ENGINE_ACCEL * control.throttle * dt;
  } else if (control.throttle < 0) {
    if (forward > 30) {
      car.vx -= nx * BRAKE_ACCEL * -control.throttle * dt;
      car.vy -= ny * BRAKE_ACCEL * -control.throttle * dt;
    } else {
      car.vx -= nx * REVERSE_ACCEL * -control.throttle * dt;
      car.vy -= ny * REVERSE_ACCEL * -control.throttle * dt;
    }
  }

  // Grip: split velocity into forward and sideways parts. Forward velocity
  // is kept; sideways velocity decays slowly on ice — that is the drift.
  // The handbrake kills lateral grip almost entirely for a big slide.
  const fwd = car.vx * nx + car.vy * ny;
  let sx = car.vx - nx * fwd;
  let sy = car.vy - ny * fwd;
  const grip = control.handbrake ? GRIP_LATERAL * HANDBRAKE_GRIP : GRIP_LATERAL;
  const decay = Math.exp(-grip * dt);
  sx *= decay;
  sy *= decay;
  car.vx = nx * fwd + sx;
  car.vy = ny * fwd + sy;

  // Gentle rolling drag, stronger off the road.
  const drag = Math.exp(-0.22 * dt);
  car.vx *= drag;
  car.vy *= drag;

  // Cap speed.
  const sp = Math.hypot(car.vx, car.vy);
  if (sp > MAX_SPEED) {
    car.vx *= MAX_SPEED / sp;
    car.vy *= MAX_SPEED / sp;
  }
  if (fwd < -MAX_REVERSE) {
    car.vx -= nx * (fwd + MAX_REVERSE);
    car.vy -= ny * (fwd + MAX_REVERSE);
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Track limits: how far off the centreline, and the wall beyond it.
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.offRoad = near.offRoad > 0;
  if (car.offRoad) {
    const od = Math.exp(-OFFROAD_DRAG * dt);
    car.vx *= od;
    car.vy *= od;
  }
  const wallDist = track.roadHalf + 16;
  if (near.dist > wallDist) {
    // Push the car back onto the road and kill the outward velocity.
    const s = near.sample;
    const ox = car.x - s.x;
    const oy = car.y - s.y;
    const len = Math.hypot(ox, oy) || 1;
    const ux = ox / len;
    const uy = oy / len;
    car.x = s.x + ux * wallDist;
    car.y = s.y + uy * wallDist;
    const outward = car.vx * ux + car.vy * uy;
    if (outward > 0) {
      car.vx -= ux * outward * (1 + WALL_BOUNCE);
      car.vy -= uy * outward * (1 + WALL_BOUNCE);
    }
    car.scrape = 0.35;
    // A scrape also scrubs a little speed, so the wall is never free.
    car.vx *= 0.96;
    car.vy *= 0.96;
  }

  // Drift amount for the renderer and the audio: sideways speed over total.
  const fwd2 = car.vx * nx + car.vy * ny;
  const lat = Math.hypot(car.vx - nx * fwd2, car.vy - ny * fwd2);
  const tot = Math.hypot(car.vx, car.vy);
  car.drift = tot > 60 ? clamp(lat / tot, 0, 1) : 0;
  car.speed = tot;
  if (car.scrape > 0) car.scrape -= dt;
}

// Keep a car on the racing line after a reset: used by the grid and by the
// R key, never during normal driving.
export function placeOnTrack(car, track, sampleIndex, lateral) {
  const s = track.samples[((sampleIndex % track.count) + track.count) % track.count];
  const t = tangentAtLocal(track, sampleIndex);
  const px = -t.y;
  const py = t.x;
  car.x = s.x + px * lateral;
  car.y = s.y + py * lateral;
  car.angle = Math.atan2(t.y, t.x);
  car.vx = 0;
  car.vy = 0;
  car.sampleIndex = sampleIndex;
}

function tangentAtLocal(track, i) {
  const n = track.count;
  const a = track.samples[((i - 2) % n + n) % n];
  const b = track.samples[((i + 2) % n + n) % n];
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
}
