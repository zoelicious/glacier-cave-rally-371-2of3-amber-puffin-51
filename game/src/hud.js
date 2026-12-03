// Glacier Cave Rally — the HUD, drawn on the canvas so it is in every
// screenshot exactly as the player sees it. Big numbers, off the road:
// LAP top-left, SPEED top-centre, POSITION + BEST LAP top-right, the
// minimap bottom-right, the controls bottom-left.

import { KMH_PER_PXS, TOTAL_LAPS, VIEW_W, VIEW_H } from './config.js';
import { formatLapTime } from './random.js';
import { countdownLabel, finalStandings, playerPosition } from './race.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(3, 18, 32, ${alpha})`;
  ctx.strokeStyle = 'rgba(160, 220, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, game) {
  const { race, cars, track } = game;
  const player = cars[0];
  const pos = playerPosition(race, cars);
  const kmh = Math.round(player.speed * KMH_PER_PXS);

  // LAP — top-left, big.
  panel(ctx, 16, 14, 168, 74);
  label(ctx, 'LAP', 30, 40, 15, '#8fd4ff');
  label(ctx, `${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 74, 34, '#ffffff');

  // SPEED — top-centre, biggest number on screen.
  panel(ctx, VIEW_W / 2 - 110, 14, 220, 74);
  label(ctx, 'SPEED', VIEW_W / 2, 40, 15, '#8fd4ff', 'center');
  label(ctx, `${kmh}`, VIEW_W / 2 - 18, 76, 40, '#ffffff', 'center');
  label(ctx, 'km/h', VIEW_W / 2 + 62, 74, 15, '#bfe6ff', 'center');

  // POSITION + BEST LAP — top-right.
  panel(ctx, VIEW_W - 284, 14, 268, 74);
  label(ctx, 'POSITION', VIEW_W - 268, 40, 15, '#8fd4ff');
  label(ctx, `${pos}/8`, VIEW_W - 268, 74, 34, pos <= 3 ? '#ffd166' : '#ffffff');
  label(ctx, 'BEST LAP', VIEW_W - 150, 40, 13, '#8fd4ff');
  label(ctx, formatLapTime(player.bestLapMs), VIEW_W - 150, 70, 20, '#ffffff');

  // Race clock + last lap, under the lap panel.
  panel(ctx, 16, 96, 168, 52, 0.6);
  label(ctx, 'TIME', 30, 118, 12, '#8fd4ff');
  label(ctx, formatLapTime(race.raceMs), 30, 140, 18, '#ffffff');
  label(ctx, 'LAST', 122, 118, 12, '#8fd4ff');
  label(ctx, formatLapTime(player.lastLapMs), 122, 140, 14, '#ffffff');

  // Controls — bottom-left.
  panel(ctx, 16, VIEW_H - 64, 330, 48, 0.6);
  label(ctx, 'UP/W accelerate    DOWN/S brake    LEFT/RIGHT steer    SPACE drift    R restart', 28, VIEW_H - 36, 13, '#cfeeff', 'left', 600);

  drawMinimap(ctx, game);
  drawCountdown(ctx, game);
  if (race.phase === 'finished') drawResults(ctx, game);
}

// The minimap: the whole cave loop as an outline, with a dot per car, so
// the track's shape reads even while the camera follows one car.
export function drawMinimap(ctx, game) {
  const { track, cars } = game;
  const mw = 218;
  const mh = 132;
  const mx = VIEW_W - mw - 16;
  const my = VIEW_H - mh - 16;
  panel(ctx, mx, my, mw, mh, 0.72);
  const scale = Math.min((mw - 24) / 2600, (mh - 24) / 1800);
  const ox = mx + 12 + (mw - 24 - 2600 * scale) / 2;
  const oy = my + 12 + (mh - 24 - 1800 * scale) / 2;
  const X = (x) => ox + x * scale;
  const Y = (y) => oy + y * scale;

  ctx.strokeStyle = '#7fb8d9';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(X(s.x), Y(s.y));
    else ctx.lineTo(X(s.x), Y(s.y));
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#dff4ff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Start/finish tick on the minimap.
  const s0 = track.samples[0];
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(X(s0.x) - 5, Y(s0.y));
  ctx.lineTo(X(s0.x) + 5, Y(s0.y));
  ctx.stroke();

  for (const car of cars) {
    ctx.fillStyle = car.player ? '#ffffff' : car.body;
    ctx.strokeStyle = '#04121f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(X(car.x), Y(car.y), car.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  label(ctx, 'TRACK', mx + 12, my + 16, 11, '#8fd4ff');
}

// The 3-2-1-GO lights: three lamps plus one huge number in the middle of
// the screen, so the start feels like a start even in a still screenshot.
export function drawCountdown(ctx, game) {
  const { race } = game;
  if (race.phase !== 'countdown') return;
  const cx = VIEW_W / 2;
  const cy = 250;
  const step = race.countdownStep;
  const colors = ['#ff5c5c', '#ffd166', '#3ddc84'];
  for (let i = 0; i < 3; i++) {
    const lit = 3 - i <= step && step > 0;
    ctx.fillStyle = lit ? colors[i] : 'rgba(120, 150, 170, 0.35)';
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx - 64 + i * 64, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Title + subtitle get a dark outline so a light beam never washes them out.
  ctx.textAlign = 'center';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(3,18,32,0.85)';
  ctx.lineWidth = 5;
  ctx.strokeText('GLACIER CAVE RALLY', cx, cy - 96);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GLACIER CAVE RALLY', cx, cy - 96);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.strokeText('3 LAPS  •  8 CARS  •  BRAKE EARLY ON ICE', cx, cy - 66);
  ctx.fillStyle = '#bfe6ff';
  ctx.fillText('3 LAPS  •  8 CARS  •  BRAKE EARLY ON ICE', cx, cy - 66);
  const big = countdownLabel(race);
  if (big) {
    ctx.font = '800 104px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = step === 0 ? '#3ddc84' : '#ffffff';
    ctx.strokeStyle = 'rgba(3,18,32,0.8)';
    ctx.lineWidth = 10;
    ctx.strokeText(big, cx, cy + 150);
    ctx.fillText(big, cx, cy + 150);
  }
}

function drawResults(ctx, game) {
  const { race, cars } = game;
  const player = cars[0];
  const pos = playerPosition(race, cars);
  const w = 460;
  const h = 330;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 20;
  ctx.fillStyle = 'rgba(2, 12, 22, 0.88)';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  label(ctx, 'RACE FINISH', x + w / 2, y + 44, 26, '#ffd166', 'center');
  label(ctx, `YOU FINISHED  P${pos}  OF 8`, x + w / 2, y + 78, 20, '#ffffff', 'center');
  label(ctx, `BEST LAP  ${formatLapTime(player.bestLapMs)}`, x + w / 2, y + 108, 17, '#bfe6ff', 'center');
  const rows = finalStandings(race, cars).slice(0, 5);
  rows.forEach((row, i) => {
    const ry = y + 146 + i * 28;
    const mine = row.car.player;
    label(ctx, `${row.rank}.`, x + 36, ry, 16, mine ? '#ffd166' : '#8fd4ff');
    label(ctx, row.car.name, x + 70, ry, 16, mine ? '#ffffff' : '#cfeeff', 'left', mine ? 800 : 600);
    label(ctx, row.timeMs != null ? formatLapTime(row.timeMs) : '—', x + w - 36, ry, 16, '#ffffff', 'right');
  });
  label(ctx, 'Press R to race again', x + w / 2, y + h - 18, 14, '#8fd4ff', 'center');
}
