// car.js — arcade car physics with real drift: acceleration, braking,
// steering that bites less at speed, grip that pulls the car back onto
// its heading, and a handbrake that breaks that grip on purpose so the
// tail steps out, lays skid marks and throws tyre smoke.

import { CONFIG } from './config.js';
import { nearestSampleIndex, advanceProgress, isOnTrack } from './track.js';

export function createCar(driver, track, gridSlot) {
  const start = track.samples[CONFIG.startLineSample];
  const back = track.samples[(CONFIG.startLineSample - 14 - gridSlot * 9 + track.count) % track.count];
  const lateral = gridSlot % 2 === 0 ? -34 : 34;
  return {
    driver,
    x: back.x + back.nx * lateral,
    y: back.y + back.ny * lateral,
    angle: back.angle,
    vx: 0,
    vy: 0,
    speed: 0,          // forward speed along the heading
    steer: 0,
    drifting: false,
    offTrack: false,
    nearestIndex: (CONFIG.startLineSample - 14 - gridSlot * 9 + track.count) % track.count,
    progress: -14 - gridSlot * 9, // unwrapped samples; lap 1 starts below 0
    lap: 1,
    lapStartTime: 0,
    lastLapTime: 0,
    bestLapTime: 0,
    totalTime: 0,
    finished: false,
    finishTime: 0,
    position: gridSlot + 1,
    boostUntil: 0,
    boostTimer: 0,
    smokeTimer: 0,
    lapFlash: 0,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// One physics step. `drive` is { throttle: 0..1, brake: 0..1, steer: -1..1,
// handbrake: bool }. `effects` collects skid marks and smoke for render.
export function updateCar(car, drive, track, dt, now, effects) {
  const topSpeed = (car.driver.isPlayer ? CONFIG.playerTopSpeed : CONFIG.aiTopSpeed)
    * car.driver.skill;
  const boosted = now < car.boostUntil;
  const cap = boosted ? CONFIG.boostPadSpeed : topSpeed;

  // Steering: full lock at low speed, gentler as the car goes faster,
  // sharper again with the handbrake held.
  const speedFactor = 1 / (1 + Math.abs(car.speed) * 0.0022);
  const steerRate = CONFIG.steerRate * speedFactor * (drive.handbrake ? CONFIG.driftSteerBoost : 1);
  car.steer += (drive.steer - car.steer) * Math.min(1, dt * 10);
  car.angle += car.steer * steerRate * dt * (car.speed >= 0 ? 1 : -1) * Math.min(1, Math.abs(car.speed) / 60 + 0.25);

  // Longitudinal: throttle, brake, reverse, drag, and the grass penalty.
  const prevNearest = car.nearestIndex;
  const onTrackNow = isOnTrack(track, car.x, car.y, car.nearestIndex);
  car.offTrack = !onTrackNow.onTrack;
  car.nearestIndex = onTrackNow.index;
  if (drive.throttle > 0) car.speed += CONFIG.accel * drive.throttle * dt;
  if (drive.brake > 0) {
    if (car.speed > 5) car.speed -= CONFIG.brake * drive.brake * dt;
    else car.speed -= CONFIG.accel * 0.5 * drive.brake * dt; // reverse
  }
  car.speed -= car.speed * (car.offTrack ? CONFIG.offTrackDrag : CONFIG.drag) * dt;
  if (car.speed > cap) car.speed = Math.max(cap, car.speed - 900 * dt);
  if (car.speed < -CONFIG.reverseTopSpeed) car.speed = -CONFIG.reverseTopSpeed;

  // Velocity follows the heading, then grip kills sideways slide.
  // Handbrake (or a hard steer at speed) drops the grip so the car drifts.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const forward = car.vx * fx + car.vy * fy;
  const lateralVx = car.vx - forward * fx;
  const lateralVy = car.vy - forward * fy;
  const wantDrift = drive.handbrake && Math.abs(car.speed) > 180;
  const hardTurn = Math.abs(car.steer) > 0.75 && Math.abs(car.speed) > 320;
  car.drifting = wantDrift || hardTurn;
  const grip = car.drifting ? CONFIG.driftGrip : CONFIG.grip;
  const keep = Math.exp(-grip * dt);
  // Recompose the velocity: the fresh forward speed along the heading,
  // plus whatever sideways slide the grip has not killed yet.
  car.vx = car.speed * fx + lateralVx * keep;
  car.vy = car.speed * fy + lateralVy * keep;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Skid marks + smoke while drifting, from the rear wheels.
  if (car.drifting && Math.abs(car.speed) > 120 && effects) {
    const bx = car.x - fx * 16;
    const by = car.y - fy * 16;
    const px = -fy;
    const py = fx;
    effects.addSkid(bx + px * 9, by + py * 9, bx - px * 9, by - py * 9);
    car.smokeTimer -= dt;
    if (car.smokeTimer <= 0) {
      car.smokeTimer = 0.05;
      effects.addSmoke(bx, by, car.driver.color);
    }
  }

  // Progress and laps: unwrapped sample count, one lap per full loop.
  car.progress = advanceProgress(track, prevNearest, car.nearestIndex, car.progress);
  return car;
}

// Called once per frame after updateCar: lap timing and finish detection.
export function updateLap(car, track, now) {
  const lapLength = track.count;
  const lapNow = Math.floor(car.progress / lapLength) + 1;
  if (lapNow > car.lap && !car.finished) {
    const lapTime = now - car.lapStartTime;
    car.lastLapTime = lapTime;
    if (car.bestLapTime === 0 || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
    car.lap = lapNow;
    car.lapStartTime = now;
    car.lapFlash = 1.2;
    if (car.lap > CONFIG.totalLaps) {
      car.finished = true;
      car.finishTime = now;
      car.lap = CONFIG.totalLaps;
    }
  }
  car.totalTime = now;
  if (car.lapFlash > 0) car.lapFlash -= 1 / 60;
}

// Simple car-to-car shove so rivals (and the player) cannot ghost
// through each other in a pack.
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 44;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export function speedKmh(car) {
  return Math.abs(car.speed) * 0.55;
}
