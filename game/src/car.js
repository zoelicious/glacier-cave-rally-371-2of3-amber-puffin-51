// Glacier Cave Rally — the cars. One factory builds the player buggy and
// the seven rivals; each spec from config.js gives a car its colour and its
// silhouette (buggy / coupe / hatch), so the field reads at a glance.

import { CAR_LEN, CAR_HALF_W } from './config.js';

export function makeCar(spec, slot) {
  return {
    name: spec.name,
    body: spec.body,
    trim: spec.trim,
    roof: spec.roof,
    kind: spec.kind,
    player: !!spec.player,
    slot,
    // Pose on the track.
    x: 0,
    y: 0,
    angle: 0,
    vx: 0,
    vy: 0,
    // Race progress.
    lap: 1,
    sampleIndex: 0,
    progress: 0, // lap-1 * totalLen + distance along the lap
    lapStartMs: 0,
    lastLapMs: null,
    bestLapMs: null,
    totalMs: 0,
    finished: false,
    finishMs: null,
    // Feel.
    drift: 0, // 0..1, how sideways the car is travelling right now
    offRoad: false,
    scrape: 0, // wall-scrape flash timer
    speed: 0, // px/s, for the HUD
    // AI only.
    aiOffset: 0,
    aiSkill: 1,
    aiWobble: 0,
  };
}

export function carSpeed(car) {
  return Math.hypot(car.vx, car.vy);
}

// Draw one car, nose pointing along +x before rotation. The three kinds
// really do look different: the buggy has an open roll cage and big rear
// tyres, the coupe a long sleek nose, the hatch a short square tail.
export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const L = CAR_LEN;
  const W = CAR_HALF_W * 2;
  const half = L / 2;

  // Shadow.
  ctx.fillStyle = 'rgba(2, 10, 18, 0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 3, half + 3, W / 2 + 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tyres.
  ctx.fillStyle = '#101418';
  const tyre = (tx, ty, tw, th) => {
    ctx.fillRect(tx - tw / 2, ty - th / 2, tw, th);
  };
  if (car.kind === 'buggy') {
    tyre(-half + 7, -W / 2 - 2, 11, 6);
    tyre(-half + 7, W / 2 - 4, 11, 6);
    tyre(half - 9, -W / 2 - 2, 9, 6);
    tyre(half - 9, W / 2 - 4, 9, 6);
  } else {
    tyre(-half + 8, -W / 2 - 1, 10, 5);
    tyre(-half + 8, W / 2 - 4, 10, 5);
    tyre(half - 10, -W / 2 - 1, 10, 5);
    tyre(half - 10, W / 2 - 4, 10, 5);
  }

  // Body.
  ctx.fillStyle = car.body;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (car.kind === 'coupe') {
    ctx.moveTo(half, 0);
    ctx.lineTo(half - 6, -W / 2 + 2);
    ctx.lineTo(-half + 8, -W / 2 + 1);
    ctx.lineTo(-half, -W / 2 + 5);
    ctx.lineTo(-half, W / 2 - 5);
    ctx.lineTo(-half + 8, W / 2 - 1);
    ctx.lineTo(half - 6, W / 2 - 2);
  } else if (car.kind === 'hatch') {
    ctx.moveTo(half - 2, -W / 2 + 3);
    ctx.lineTo(half - 8, -W / 2);
    ctx.lineTo(-half + 4, -W / 2);
    ctx.lineTo(-half, -W / 2 + 4);
    ctx.lineTo(-half, W / 2 - 4);
    ctx.lineTo(-half + 4, W / 2);
    ctx.lineTo(half - 8, W / 2);
    ctx.lineTo(half - 2, W / 2 - 3);
  } else {
    // Buggy: short nose, wide open middle.
    ctx.moveTo(half, 0);
    ctx.lineTo(half - 5, -W / 2 + 2);
    ctx.lineTo(-half + 10, -W / 2 + 1);
    ctx.lineTo(-half, -W / 2 + 5);
    ctx.lineTo(-half, W / 2 - 5);
    ctx.lineTo(-half + 10, W / 2 - 1);
    ctx.lineTo(half - 5, W / 2 - 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cabin / roof, shaped per kind.
  ctx.fillStyle = car.roof;
  ctx.beginPath();
  if (car.kind === 'buggy') {
    // Open cockpit + roll cage bars.
    ctx.fillRect(-6, -W / 2 + 4, 12, W - 8);
    ctx.strokeStyle = '#20262c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -W / 2 + 4);
    ctx.lineTo(6, -W / 2 + 4);
    ctx.moveTo(-6, W / 2 - 4);
    ctx.lineTo(6, W / 2 - 4);
    ctx.stroke();
  } else if (car.kind === 'coupe') {
    ctx.ellipse(-2, 0, 11, W / 2 - 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-10, -W / 2 + 4, 16, W - 8);
  }
  ctx.closePath();

  // Nose stripe + headlights so the front reads at a glance.
  ctx.fillStyle = car.trim;
  ctx.fillRect(half - 5, -W / 2 + 4, 3, W - 8);
  ctx.fillStyle = '#fff8c9';
  ctx.fillRect(half - 2, -W / 2 + 2, 2, 3);
  ctx.fillRect(half - 2, W / 2 - 5, 2, 3);

  // Player marker: a small white chevron above the buggy.
  if (car.player) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -W / 2 - 8);
    ctx.lineTo(-5, -W / 2 - 15);
    ctx.lineTo(5, -W / 2 - 15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
