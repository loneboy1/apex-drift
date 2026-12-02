// ai.js — the five rival drivers. Each one chases a point ahead on the
// racing line, brakes when the corner ahead is sharp, and carries its
// own skill, nerve and aggression so the field stays close all race:
// the fast ones pull away on the straights, the brave ones dive late
// into corners, and nobody ever runs away with it.

import { CONFIG } from './config.js';
import { racingLinePoint, maxCurvatureAhead, sampleAt } from './track.js';
import { mulberry32 } from './random.js';

export function createDriverBrain(driver, seed) {
  const rng = mulberry32(seed * 977 + driver.number * 131);
  return {
    driver,
    rng,
    // Each driver holds a slightly different line through the corners,
    // and re-picks it every few seconds like a real driver hunting grip.
    lateral: (rng() - 0.5) * 50,
    lateralTimer: 0,
    reaction: 0.85 + rng() * 0.3,
    wobble: rng() * Math.PI * 2,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// Returns { throttle, brake, steer, handbrake } for one AI car.
export function driveAI(car, brain, track, dt, now, rivals) {
  const d = brain.driver;
  // Fresh line every few seconds; aggressive drivers swing wider.
  brain.lateralTimer -= dt;
  if (brain.lateralTimer <= 0) {
    brain.lateralTimer = 2.5 + brain.rng() * 3;
    const spread = 26 + d.aggression * 30;
    brain.lateral = (brain.rng() - 0.5) * 2 * spread;
  }
  const speed = Math.abs(car.speed);
  const lookahead = Math.round(10 + speed * 0.055);
  const target = racingLinePoint(track, car.nearestIndex + lookahead, brain.lateral);
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const wantAngle = Math.atan2(dy, dx);
  const angleDiff = wrapAngle(wantAngle - car.angle);
  const steer = Math.max(-1, Math.min(1, angleDiff * 2.4));

  // Brake early for corners: the sharper the bend ahead, the slower the
  // target speed. Skilful drivers brake later and carry more speed in.
  const corner = maxCurvatureAhead(track, car.nearestIndex + 8, 26);
  const cornerSpeed = 620 - Math.min(1, corner * 26) * (300 + (1 - d.skill) * 120);
  const targetSpeed = Math.min(620 * d.skill, cornerSpeed);
  // Nerve: high-aggression drivers hold the throttle a beat longer.
  const brakePoint = targetSpeed + d.aggression * 40;

  let throttle = 1;
  let brake = 0;
  if (speed > brakePoint) { throttle = 0; brake = 0.9; }
  else if (speed > targetSpeed) { throttle = 0.35; }

  // Rubber-banding, kept gentle: a rival far behind gets a small push,
  // one far ahead gets a small lift, so the pack never strings out.
  const player = rivals.find((r) => r.driver.isPlayer);
  if (player && !car.driver.isPlayer) {
    const gap = player.progress - car.progress;
    if (gap > 60) throttle = 1; // chasing: full throttle
    if (gap < -90) throttle = Math.min(throttle, 0.55); // leading: ease off
  }

  // If the car is pointing the wrong way (spun, or shoved off the line),
  // slow down and steer hard back toward the track instead of flooring it.
  if (Math.abs(angleDiff) > 1.9) { throttle = 0.2; brake = 0.4; }

  // A little human wobble so the field never looks robotic.
  brain.wobble += dt * 1.7;
  const wobbleSteer = Math.sin(brain.wobble) * 0.05;

  return {
    throttle,
    brake,
    steer: Math.max(-1, Math.min(1, steer + wobbleSteer)),
    handbrake: false,
  };
}

// Where a driver sits on the grid, staggered two abreast behind the line.
export function gridLateral(slot) {
  return slot % 2 === 0 ? -34 : 34;
}

export function sampleAhead(track, index, ahead) {
  return sampleAt(track, index + ahead);
}
