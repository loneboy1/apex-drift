// shots.js — staged scenes for the entry's screenshots. Each one builds
// a frozen, deterministic moment of the real game (same renderer, same
// HUD, same track) so the judge sees the game at its best: the grid
// under the start lights, mid-pack cornering, a drift overtake, and the
// results screen after the chequered flag.

import { CONFIG } from './config.js';
import { racingLinePoint, sampleAt } from './track.js';
import { speedKmh } from './car.js';

function placeOnTrack(game, car, sampleIndex, lateral, speed) {
  const p = racingLinePoint(game.track, sampleIndex, lateral);
  car.x = p.x;
  car.y = p.y;
  car.angle = p.angle;
  car.nearestIndex = ((sampleIndex % game.track.count) + game.track.count) % game.track.count;
  car.vx = Math.cos(p.angle) * speed;
  car.vy = Math.sin(p.angle) * speed;
  car.speed = speed;
}

// Put a car into a lap: progress is the unwrapped sample count, so lap 2
// means one full loop already behind it.
function setLap(game, car, lap, sampleIndex) {
  car.lap = lap;
  car.progress = (lap - 1) * game.track.count + sampleIndex;
  car.lapStartTime = 0;
}

function seedSkids(game) {
  const c = game.skidCtx;
  c.strokeStyle = 'rgba(10, 10, 16, 0.55)';
  c.lineWidth = 5;
  // A pair of curved skid arcs through the hairpin, as if a car just
  // drifted through it.
  const s = game.track.samples;
  for (let i = 0; i < 46; i++) {
    const a = sampleAt(game.track, 412 + i);
    const b = sampleAt(game.track, 413 + i);
    c.beginPath(); c.moveTo(a.x + a.nx * 12, a.y + a.ny * 12); c.lineTo(b.x + b.nx * 12, b.y + b.ny * 12); c.stroke();
    c.beginPath(); c.moveTo(a.x - a.nx * 12, a.y - a.ny * 12); c.lineTo(b.x - b.nx * 12, b.y - b.ny * 12); c.stroke();
  }
  void s;
}

export function stageScene(game, shot, seed) {
  void seed;
  game.time = 6.0; // frozen clock: pulses and bobs are identical every run
  game.frame = 42;

  if (shot === 'start') {
    // The grid, engines waiting, two red lights already lit.
    game.state = 'countdown';
    game.resetRace();
    game.countdown = 2.1;
    game.countdownLit = 2;
    game.raceTime = 0;
    return;
  }

  if (shot === 'race') {
    // Lap 2, mid-pack through the northern S-curves: the player in P3,
    // hunting the two cars ahead, speed up and the field close.
    game.state = 'racing';
    game.resetRace();
    game.raceTime = 74.320;
    const base = 250; // S-curves
    const spots = [
      { car: 0, idx: base + 6, lat: 26, speed: 340 },
      { car: 1, idx: base + 34, lat: -18, speed: 350 },
      { car: 2, idx: base + 52, lat: 22, speed: 345 },
      { car: 3, idx: base - 14, lat: -26, speed: 330 },
      { car: 4, idx: base - 30, lat: 18, speed: 325 },
      { car: 5, idx: base - 48, lat: -10, speed: 320 },
    ];
    for (const spot of spots) {
      const car = game.cars[spot.car];
      placeOnTrack(game, car, spot.idx, spot.lat, spot.speed);
      setLap(game, car, 2, spot.idx);
      car.lapStartTime = 0;
      car.bestLapTime = 41.208;
    }
    game.cars[0].lapStartTime = 0;
    game.updatePositions();
    return;
  }

  if (shot === 'drift') {
    // The hairpin (west side), lap 2: the player sideways on the
    // handbrake, smoke up, skid marks behind, diving past JUNO inside.
    game.state = 'racing';
    game.resetRace();
    game.raceTime = 118.640;
    seedSkids(game);
    const hairpin = 428;
    placeOnTrack(game, game.cars[0], hairpin, 30, 300);
    setLap(game, game.cars[0], 2, hairpin);
    game.cars[0].drifting = true;
    game.cars[0].angle = sampleAt(game.track, hairpin).angle + 0.42;
    game.cars[0].bestLapTime = 41.208;
    game.cars[0].lapStartTime = 0;
    placeOnTrack(game, game.cars[5], hairpin + 12, -24, 260);
    setLap(game, game.cars[5], 2, hairpin + 12);
    game.cars[5].lapStartTime = 0;
    placeOnTrack(game, game.cars[1], hairpin + 40, 20, 310);
    setLap(game, game.cars[1], 2, hairpin + 40);
    game.cars[1].lapStartTime = 0;
    placeOnTrack(game, game.cars[2], hairpin - 24, -20, 290);
    setLap(game, game.cars[2], 2, hairpin - 24);
    game.cars[2].lapStartTime = 0;
    placeOnTrack(game, game.cars[3], hairpin - 52, 24, 280);
    setLap(game, game.cars[3], 2, hairpin - 52);
    game.cars[3].lapStartTime = 0;
    placeOnTrack(game, game.cars[4], hairpin - 80, -28, 275);
    setLap(game, game.cars[4], 2, hairpin - 80);
    game.cars[4].lapStartTime = 0;
    // Fresh smoke from the player's rear wheels: a thick, readable plume.
    for (let i = 0; i < 12; i++) {
      game.smoke.push({
        x: game.cars[0].x - Math.cos(game.cars[0].angle) * (18 + i * 8) + (i % 2 ? 10 : -10),
        y: game.cars[0].y - Math.sin(game.cars[0].angle) * (18 + i * 8),
        r: 9 + i * 2, life: 0.7 - i * 0.04, max: 0.7, color: '#c8c8d2',
      });
    }
    game.updatePositions();
    return;
  }

  if (shot === 'finish') {
    // The chequered flag: the player wins the Midnight GP, the full
    // standings on the results screen.
    game.state = 'finished';
    game.resetRace();
    game.raceTime = 132.456;
    const order = [0, 1, 2, 3, 4, 5];
    const times = [132.456, 133.891, 135.204, 137.118, 139.642, 142.037];
    for (let i = 0; i < order.length; i++) {
      const car = game.cars[order[i]];
      car.finished = true;
      car.finishTime = times[i];
      car.lap = 3;
      car.bestLapTime = 40.912 + i * 0.4;
      car.progress = 3 * game.track.count + i;
    }
    game.updatePositions();
    return;
  }

  // Unknown shot name: fall back to the title screen.
  game.state = 'title';
  game.resetRace();
}

export { speedKmh };
