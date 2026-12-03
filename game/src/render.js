// Glacier Cave Rally — the renderer. Top-down 2D canvas: a camera follows
// the player buggy, the cave walls stay dark rock, the ice road glows pale
// blue, and the cave dressing — stalactites, glowing crystals, shafts of
// light through cracks in the ice above, drifting snow — makes the place
// read as a glacier cave in a single screenshot.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H } from './config.js';
import { makeRng, range } from './random.js';
import { drawCar } from './car.js';

// Cave dressing, placed once from a fixed seed so the cave never moves.
function buildScenery(seed) {
  const rng = makeRng(seed);
  const crystals = [];
  const stalactites = [];
  const rocks = [];
  const beams = [];
  for (let i = 0; i < 46; i++) {
    crystals.push({
      x: range(rng, 80, WORLD_W - 80),
      y: range(rng, 80, WORLD_H - 80),
      size: range(rng, 10, 26),
      phase: range(rng, 0, Math.PI * 2),
    });
  }
  for (let i = 0; i < 120; i++) {
    stalactites.push({
      x: range(rng, 40, WORLD_W - 40),
      y: range(rng, 40, WORLD_H - 40),
      len: range(rng, 14, 44),
      w: range(rng, 6, 14),
    });
  }
  for (let i = 0; i < 260; i++) {
    rocks.push({
      x: range(rng, 0, WORLD_W),
      y: range(rng, 0, WORLD_H),
      r: range(rng, 2, 9),
      shade: range(rng, 0.05, 0.16),
    });
  }
  for (let i = 0; i < 7; i++) {
    beams.push({
      x: range(rng, 300, WORLD_W - 300),
      y: range(rng, 200, WORLD_H - 200),
      w: range(rng, 90, 200),
      angle: range(rng, -0.5, 0.5),
    });
  }
  const snow = [];
  for (let i = 0; i < 130; i++) {
    snow.push({
      x: range(rng, 0, WORLD_W),
      y: range(rng, 0, WORLD_H),
      r: range(rng, 1, 3),
      drift: range(rng, 6, 22),
    });
  }
  return { crystals, stalactites, rocks, beams, snow };
}

function pointNearRoad(track, x, y, margin) {
  // True when (x, y) sits within margin of the centreline: dressing must
  // stay off the road, or it would clutter the driving line.
  for (let i = 0; i < track.count; i += 4) {
    const s = track.samples[i];
    const dx = s.x - x;
    const dy = s.y - y;
    if (dx * dx + dy * dy < margin * margin) return true;
  }
  return false;
}

export function makeRenderer(seed) {
  return {
    scenery: buildScenery(seed),
    camX: 0,
    camY: 0,
    zoom: 0.92,
    skidMarks: [], // {x, y, angle, life}
  };
}

function drawTrackShape(ctx, track, half, style) {
  ctx.beginPath();
  // Outer edge.
  for (let i = 0; i <= track.count; i++) {
    const s = track.samples[i % track.count];
    const t = tangentAtIdx(track, i % track.count);
    const x = s.x + -t.y * half;
    const y = s.y + t.x * half;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  // Inner edge, back the other way.
  for (let i = track.count; i >= 0; i--) {
    const s = track.samples[i % track.count];
    const t = tangentAtIdx(track, i % track.count);
    ctx.lineTo(s.x + t.y * half, s.y - t.x * half);
  }
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function tangentAtIdx(track, i) {
  const n = track.count;
  const a = track.samples[((i - 2) % n + n) % n];
  const b = track.samples[((i + 2) % n + n) % n];
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
}

export function renderWorld(ctx, game, renderer) {
  const { track, cars, time } = game;
  const player = cars[0];

  // Camera: follow the player, eased, with a little look-ahead by velocity.
  const lookX = player.x + player.vx * 0.22;
  const lookY = player.y + player.vy * 0.22;
  renderer.camX += (lookX - renderer.camX) * 0.12;
  renderer.camY += (lookY - renderer.camY) * 0.12;
  const zoom = renderer.zoom;
  const camX = renderer.camX;
  const camY = renderer.camY;

  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#04121f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  // Rock floor.
  ctx.fillStyle = '#0a2438';
  ctx.fillRect(camX - VIEW_W, camY - VIEW_H, VIEW_W * 2, VIEW_H * 2);
  const sc = renderer.scenery;
  for (const r of sc.rocks) {
    ctx.fillStyle = `rgba(180, 220, 245, ${r.shade})`;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shafts of light through cracks in the ice above.
  for (const b of sc.beams) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    const grad = ctx.createLinearGradient(0, -700, 0, 700);
    grad.addColorStop(0, 'rgba(200, 240, 255, 0.13)');
    grad.addColorStop(1, 'rgba(200, 240, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-b.w / 2, -700);
    ctx.lineTo(b.w / 2, -700);
    ctx.lineTo(b.w * 0.9, 700);
    ctx.lineTo(-b.w * 0.9, 700);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // The ice road: dark bed, pale ice, glowing edge, dashed centre line.
  drawTrackShape(ctx, track, track.roadHalf + 14, '#0d2f47');
  drawTrackShape(ctx, track, track.roadHalf + 2, '#5f9cc4');
  drawTrackShape(ctx, track, track.roadHalf, '#a8d8ef');
  drawTrackShape(ctx, track, track.roadHalf - 8, '#bfe6f7');
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish: a checkered band across the road at sample 0.
  drawStartLine(ctx, track);

  // Crystals off the road, glowing and pulsing slowly.
  for (const c of sc.crystals) {
    if (pointNearRoad(track, c.x, c.y, track.roadHalf + 60)) continue;
    const pulse = 0.55 + 0.35 * Math.sin(time * 1.4 + c.phase);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#5ff2ff';
    ctx.shadowColor = '#5ff2ff';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(0, -c.size);
    ctx.lineTo(c.size * 0.45, 0);
    ctx.lineTo(0, c.size);
    ctx.lineTo(-c.size * 0.45, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Stalactites hanging from the cave roof, off the road.
  for (const st of sc.stalactites) {
    if (pointNearRoad(track, st.x, st.y, track.roadHalf + 40)) continue;
    ctx.fillStyle = '#9fc6dd';
    ctx.beginPath();
    ctx.moveTo(st.x - st.w / 2, st.y - st.len / 2);
    ctx.lineTo(st.x + st.w / 2, st.y - st.len / 2);
    ctx.lineTo(st.x, st.y + st.len / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(st.x - st.w / 2, st.y - st.len / 2);
    ctx.lineTo(st.x, st.y + st.len / 2);
    ctx.lineTo(st.x - st.w * 0.1, st.y - st.len / 2);
    ctx.closePath();
    ctx.fill();
  }

  // Skid marks where cars drifted.
  for (const m of renderer.skidMarks) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.globalAlpha = Math.max(0, m.life * 0.5);
    ctx.fillStyle = '#1c3d55';
    ctx.fillRect(-7, -2, 14, 4);
    ctx.restore();
  }

  // Cars, backmarkers first so the leader draws on top.
  const order = [...cars].sort((a, b) => a.progress - b.progress);
  for (const car of order) drawCar(ctx, car);

  // Wall-scrape sparks on the player.
  if (player.scrape > 0) {
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 20 + Math.random() * 14;
      ctx.beginPath();
      ctx.arc(player.x + Math.cos(a) * r, player.y + Math.sin(a) * r, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Drifting snow, in world space so it parallaxes with the camera.
  ctx.fillStyle = 'rgba(244, 251, 255, 0.7)';
  for (const s of sc.snow) {
    const sx = ((s.x + time * s.drift) % (WORLD_W + 40)) - 20;
    ctx.beginPath();
    ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStartLine(ctx, track) {
  const s = track.samples[0];
  const t = tangentAtIdx(track, 0);
  const px = -t.y;
  const py = t.x;
  const half = track.roadHalf;
  const cols = 8;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const across = -half + (c + 0.5) * ((half * 2) / cols);
      const along = (r - 0.5) * 9;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f4fbff' : '#101418';
      ctx.save();
      ctx.translate(s.x + t.x * along + px * across, s.y + t.y * along + py * across);
      ctx.rotate(Math.atan2(t.y, t.x));
      ctx.fillRect(-4.5, -half / cols, 9, (half * 2) / cols);
      ctx.restore();
    }
  }
}

// Record fresh skid marks while any car drifts hard.
export function recordSkids(game, renderer) {
  for (const car of game.cars) {
    if (car.drift > 0.55 && car.speed > 150) {
      renderer.skidMarks.push({
        x: car.x - Math.cos(car.angle) * 12,
        y: car.y - Math.sin(car.angle) * 12,
        angle: car.angle,
        life: 1,
      });
    }
  }
  if (renderer.skidMarks.length > 420) {
    renderer.skidMarks.splice(0, renderer.skidMarks.length - 420);
  }
  for (const m of renderer.skidMarks) m.life -= 0.004;
  renderer.skidMarks = renderer.skidMarks.filter((m) => m.life > 0);
}
