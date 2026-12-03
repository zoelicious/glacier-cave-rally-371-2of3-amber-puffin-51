// Glacier Cave Rally — the track. A closed loop of ice through a cave,
// sampled from a Catmull-Rom spline so the road is smooth but the corners
// still bite: a long straight, an S-bend, a tight hairpin and a fast kink.
//
// The track answers three questions for the rest of the game:
//   pointAt(d)      — where is the centreline d pixels along the lap?
//   nearest(x, y, hint) — which sample is closest to a car, and how far off
//                         the centreline is it? (drives lap progress + walls)
//   tangentAt(i)    — which way does the road point at sample i? (AI steering)

import { ROAD_HALF, TRACK_SAMPLES } from './config.js';
import { wrapIndex } from './random.js';

// Control points of the cave loop, in world pixels. The loop runs clockwise
// and the start/finish straight sits on the left, heading down.
const CONTROL = [
  [430, 900], [500, 590], [760, 400], [1150, 335], [1580, 360],
  [1980, 480], [2240, 740], [2190, 1080], [1980, 1380], [1620, 1530],
  [1200, 1480], [940, 1290], [760, 1430], [520, 1330], [380, 1100],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export function buildTrack() {
  const n = CONTROL.length;
  const samples = [];
  const perSeg = Math.floor(TRACK_SAMPLES / n);
  for (let s = 0; s < n; s++) {
    const p0 = CONTROL[wrapIndex(s - 1, n)];
    const p1 = CONTROL[s];
    const p2 = CONTROL[wrapIndex(s + 1, n)];
    const p3 = CONTROL[wrapIndex(s + 2, n)];
    for (let k = 0; k < perSeg; k++) {
      const t = k / perSeg;
      samples.push({
        x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
        d: 0, // filled in below: distance along the lap
      });
    }
  }
  // Cumulative distance along the loop.
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[wrapIndex(i + 1, samples.length)];
    a.d = total;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return {
    samples,
    count: samples.length,
    totalLen: total,
    roadHalf: ROAD_HALF,
    startIndex: 0,
  };
}

export function tangentAt(track, i) {
  const a = track.samples[wrapIndex(i - 2, track.count)];
  const b = track.samples[wrapIndex(i + 2, track.count)];
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
}

export function pointAtDistance(track, dist) {
  let d = ((dist % track.totalLen) + track.totalLen) % track.totalLen;
  // Binary search on the cumulative distances.
  let lo = 0;
  let hi = track.count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.samples[mid].d <= d) lo = mid;
    else hi = mid - 1;
  }
  const a = track.samples[lo];
  const b = track.samples[wrapIndex(lo + 1, track.count)];
  const segLen = (b.d - a.d + track.totalLen) % track.totalLen || 1;
  const t = Math.min(1, Math.max(0, (d - a.d) / segLen));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    index: lo,
  };
}

// Find the nearest centreline sample to (x, y). The hint is the car's last
// sample index, so the search stays local and cheap — and, crucially, it
// cannot jump across the loop to the wrong side of the track.
export function nearestSample(track, x, y, hint) {
  const n = track.count;
  let best = hint | 0;
  let bestD = Infinity;
  // Search a window around the hint first; widen only if nothing is near.
  // The window is always centred on the hint: moving the centre mid-scan
  // let the index jump across the loop and double-count lap crossings.
  for (let span = 24; span <= 320; span *= 2) {
    for (let off = -span; off <= span; off++) {
      const i = wrapIndex(hint + off, n);
      const s = track.samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (bestD < 220 * 220) break;
  }
  const s = track.samples[best];
  const offRoad = Math.sqrt(bestD) - track.roadHalf;
  return { index: best, dist: Math.sqrt(bestD), offRoad, sample: s };
}

// How far along the lap a sample index is, in pixels.
export function sampleDistance(track, i) {
  return track.samples[wrapIndex(i, track.count)].d;
}
