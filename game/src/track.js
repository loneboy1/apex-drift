// track.js — the Midnight Grand Prix circuit: one memorable serpentine
// loop through a night city. The centreline is a closed Catmull-Rom
// spline through hand-placed control points: a long start straight, a
// hairpin on the west side, S-curves across the north, and a sweeping
// banked corner on the east. Everything else (racing line, lap counting,
// off-track checks, boost pads) is derived from the sampled spline.

import { CONFIG } from './config.js';

// Control points, world coordinates (y grows downwards). The shape is
// the thing you remember from one screenshot: straight, hairpin, S, sweep.
const CONTROL_POINTS = [
  { x: 500, y: 1420 },   // start/finish, bottom straight
  { x: 1050, y: 1420 },
  { x: 1650, y: 1400 },
  { x: 2050, y: 1300 },  // sweeping banked corner, east
  { x: 2280, y: 1000 },
  { x: 2240, y: 620 },
  { x: 1950, y: 360 },   // north-east
  { x: 1550, y: 300 },
  { x: 1250, y: 430 },   // S-curves across the north
  { x: 950, y: 280 },
  { x: 620, y: 330 },
  { x: 380, y: 520 },    // hairpin approach, west
  { x: 300, y: 820 },    // hairpin
  { x: 360, y: 1120 },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

// Sample the spline densely so the racing line, the minimap and the
// renderer all share one exact centreline.
export function buildTrack() {
  const samples = [];
  const n = CONTROL_POINTS.length;
  const stepsPerSegment = 34;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < stepsPerSegment; s++) {
      samples.push(catmullRom(p0, p1, p2, p3, s / stepsPerSegment));
    }
  }
  // Tangents, cumulative distance and per-sample curvature (how sharp the
  // corner ahead is — the AI brakes on this, and the player should too).
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.dist = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    const s = samples[i];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    s.tx = dx / len;
    s.ty = dy / len;
    s.nx = -s.ty;
    s.ny = s.tx;
    s.angle = Math.atan2(s.ty, s.tx);
    // Curvature from the turn of the tangent over neighbours.
    const a1 = Math.atan2(next.y - s.y, next.x - s.x);
    const a0 = Math.atan2(s.y - prev.y, s.x - prev.x);
    let turn = a1 - a0;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    s.curvature = turn;
  }
  return { samples, count: samples.length, length, halfWidth: CONFIG.trackHalfWidth };
}

export function sampleAt(track, index) {
  const n = track.count;
  return track.samples[((index % n) + n) % n];
}

// The sample nearest a point, searched only around a hint index so it
// stays cheap every frame even with 476 samples.
export function nearestSampleIndex(track, x, y, hint) {
  const n = track.count;
  let best = hint;
  let bestDist = Infinity;
  for (let d = -24; d <= 24; d++) {
    const i = ((hint + d) % n + n) % n;
    const s = track.samples[i];
    const dd = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (dd < bestDist) { bestDist = dd; best = i; }
  }
  // If the hint was stale (a teleport, a staged scene), fall back to a
  // full scan so the answer is still right.
  if (bestDist > 400 * 400) {
    for (let i = 0; i < n; i++) {
      const s = track.samples[i];
      const dd = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (dd < bestDist) { bestDist = dd; best = i; }
    }
  }
  return { index: best, dist: Math.sqrt(bestDist) };
}

// True while the car is on asphalt: within the half-width of the line.
export function isOnTrack(track, x, y, hint) {
  const near = nearestSampleIndex(track, x, y, hint);
  return { onTrack: near.dist <= track.halfWidth, index: near.index, dist: near.dist };
}

// How far along the lap a sample index is, as a fraction 0..1.
export function lapFraction(track, index) {
  return sampleAt(track, index).dist / track.length;
}

// Advance a car's unwrapped progress (in samples) from its previous
// nearest index, handling the wrap past the start line.
export function advanceProgress(track, prevIndex, newIndex, progress) {
  let delta = newIndex - prevIndex;
  const n = track.count;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  return progress + delta;
}

// A point on the racing line: the centreline offset laterally, so cars
// can run side by side instead of in single file.
export function racingLinePoint(track, index, lateral) {
  const s = sampleAt(track, index);
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, angle: s.angle };
}

// The sharpest curvature in the next stretch of track: the AI (and the
// speed-hint in the HUD) brake on this.
export function maxCurvatureAhead(track, index, lookahead) {
  let worst = 0;
  for (let i = 0; i < lookahead; i++) {
    const c = Math.abs(sampleAt(track, index + i).curvature);
    if (c > worst) worst = c;
  }
  return worst;
}
