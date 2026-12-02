// main.js — the game loop and its states: title, countdown, racing,
// paused, finished. It owns the camera, the race clock, the boost pads,
// the standings, and the smoke and skid-mark effects. A staged
// screenshot (?shot=<name>&seed=1) freezes a real moment of the race.

import { CONFIG, DRIVERS } from './config.js';
import { buildTrack } from './track.js';
import { createCar, updateCar, updateLap, separateCars, speedKmh } from './car.js';
import { createDriverBrain, driveAI } from './ai.js';
import { createInput, readDrive, wasPressed, endFrame } from './input.js';
import { AudioEngine } from './audio.js';
import { paintTrackLayer, createSkidLayer, drawCar, drawSpeedLines } from './render.js';
import { drawTopBar, drawMinimap, drawCountdownLights, drawTitle, drawPause, drawResults } from './hud.js';
import { stageScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

class Game {
  constructor() {
    this.track = buildTrack();
    this.trackLayer = paintTrackLayer(this.track);
    this.skidLayer = createSkidLayer();
    this.skidCtx = this.skidLayer.getContext('2d');
    this.input = createInput(canvas);
    this.audio = new AudioEngine();
    this.state = 'title';
    this.time = 0;
    this.raceTime = 0;
    this.countdown = 0;
    this.countdownLit = 0;
    this.lastBeep = -1;
    this.camera = { x: 0, y: 0, shake: 0 };
    this.smoke = [];
    this.boostUntil = 0;
    this.frame = 0;
    this.shotMode = false;
    this.resetRace();
  }

  resetRace() {
    this.cars = DRIVERS.map((d, i) => createCar(d, this.track, i));
    this.brains = DRIVERS.map((d, i) => createDriverBrain(d, 100 + i * 17));
    this.raceTime = 0;
    this.countdown = CONFIG.countdownSeconds;
    this.countdownLit = 0;
    this.lastBeep = -1;
    this.smoke = [];
    this.skidCtx.clearRect(0, 0, this.skidLayer.width, this.skidLayer.height);
    for (const car of this.cars) {
      car.lapStartTime = 0;
      car.boostUntil = 0;
    }
    this.updatePositions();
  }

  requestStart() {
    this.audio.ensure();
    this.resetRace();
    this.state = 'countdown';
  }

  requestResume() { this.state = 'racing'; }
  requestRestart() { this.resetRace(); this.state = 'countdown'; }

  effects() {
    return {
      addSkid: (x1, y1, x2, y2) => {
        this.skidCtx.strokeStyle = 'rgba(10, 10, 16, 0.55)';
        this.skidCtx.lineWidth = 5;
        this.skidCtx.beginPath();
        this.skidCtx.moveTo(x1, y1);
        this.skidCtx.lineTo(x2, y2);
        this.skidCtx.stroke();
      },
      addSmoke: (x, y, color) => {
        this.smoke.push({ x, y, r: 6, life: 0.7, max: 0.7, color });
      },
    };
  }

  updatePositions() {
    const order = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    order.forEach((car, i) => { car.position = i + 1; });
  }

  update(dt) {
    this.frame++;
    if (this.state === 'countdown') {
      this.countdown -= dt;
      const lit = Math.min(3, Math.floor((CONFIG.countdownSeconds - this.countdown) * 1.0));
      if (lit !== this.countdownLit) {
        this.countdownLit = lit;
        if (lit < 3) this.audio.countdownBeep();
        else this.audio.goBeep();
      }
      if (this.countdown <= 0) {
        this.state = 'racing';
        for (const car of this.cars) car.lapStartTime = 0;
      }
      return;
    }
    if (this.state !== 'racing') return;
    this.raceTime += dt;
    const now = this.raceTime;
    const fx = this.effects();
    // Player.
    const player = this.cars[0];
    const drive = readDrive(this.input);
    updateCar(player, drive, this.track, dt, now, fx);
    updateLap(player, this.track, now);
    // Rivals.
    for (let i = 1; i < this.cars.length; i++) {
      const car = this.cars[i];
      if (car.finished) continue;
      const aiDrive = driveAI(car, this.brains[i], this.track, dt, now, this.cars);
      updateCar(car, aiDrive, this.track, dt, now, fx);
      updateLap(car, this.track, now);
    }
    separateCars(this.cars);
    this.updatePositions();
    // Boost pads: on the straight, a pad under the car lights the boost.
    for (const car of this.cars) {
      for (const idx of CONFIG.boostPadSamples) {
        const p = this.track.samples[idx];
        if (Math.hypot(car.x - p.x, car.y - p.y) < 46 && now >= car.boostUntil) {
          car.boostUntil = now + CONFIG.boostPadSeconds;
        }
      }
    }
    // Smoke ages and fades.
    for (const puff of this.smoke) puff.life -= dt;
    this.smoke = this.smoke.filter((p) => p.life > 0);
    // Camera shake grows with speed; the camera chases the player.
    const kmh = speedKmh(player);
    this.camera.shake = kmh > 220 ? (kmh - 220) / 160 : 0;
    // Audio follows the player's speed and drift.
    this.audio.setEngine(kmh, player.drifting, true);
    // Race over when the player finishes (AI keeps its own finish times).
    if (player.finished && this.state === 'racing') {
      this.state = 'finished';
      this.audio.setEngine(0, false, false);
    }
  }

  handleKeys() {
    const input = this.input;
    if (wasPressed(input, 'KeyM')) {
      this.audio.ensure();
      this.audio.toggleMute();
    }
    if (wasPressed(input, 'KeyR') && this.state !== 'title') {
      this.requestRestart();
    }
    if (wasPressed(input, 'KeyP')) {
      if (this.state === 'racing') this.state = 'paused';
      else if (this.state === 'paused') this.state = 'racing';
    }
    if (this.state === 'title' && (wasPressed(input, 'Enter') || wasPressed(input, 'Space'))) {
      this.requestStart();
    }
    if (this.state === 'finished' && wasPressed(input, 'KeyR')) this.requestRestart();
    if (input.keys.size > 0 || input.mouse.clicked) this.audio.ensure();
  }

  render() {
    const player = this.cars[0];
    ctx.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    // Camera: centred on the player, clamped to the world, shaken a
    // touch at speed so velocity reads in the frame.
    const zoom = CONFIG.cameraZoom;
    let cx = player.x - CONFIG.canvasWidth / 2 / zoom;
    let cy = player.y - CONFIG.canvasHeight / 2 / zoom;
    cx = Math.max(-40, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth / zoom + 40, cx));
    cy = Math.max(-40, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight / zoom + 40, cy));
    const shakeX = this.camera.shake * (Math.random() - 0.5) * 7;
    const shakeY = this.camera.shake * (Math.random() - 0.5) * 7;
    ctx.save();
    ctx.translate(-(cx + shakeX) * zoom, -(cy + shakeY) * zoom);
    ctx.scale(zoom, zoom);
    ctx.drawImage(this.trackLayer, 0, 0);
    ctx.drawImage(this.skidLayer, 0, 0);
    // Smoke puffs, soft grey circles that grow and fade.
    for (const puff of this.smoke) {
      const age = 1 - puff.life / puff.max;
      ctx.fillStyle = `rgba(200, 200, 210, ${0.4 * (1 - age)})`;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r + age * 22, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cars, slowest first so the leaders draw on top.
    const order = [...this.cars].sort((a, b) => a.progress - b.progress);
    for (const car of order) drawCar(ctx, car, this.time);
    ctx.restore();

    // Speed lines over the world, under the HUD.
    drawSpeedLines(ctx, speedKmh(player), this.frame);

    // HUD + screens.
    if (this.state === 'title') {
      drawTitle(ctx, this, this.input);
    } else {
      drawTopBar(ctx, this);
      drawMinimap(ctx, this);
      if (this.state === 'countdown') drawCountdownLights(ctx, this);
      if (this.state === 'paused') drawPause(ctx, this, this.input);
      if (this.state === 'finished') drawResults(ctx, this, this.input);
    }
  }
}

const game = new Game();

// Staged screenshots: ?shot=start|race|drift|finish&seed=1 builds a
// frozen, deterministic moment of the real race and stops the clock.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  game.shotMode = true;
  const seed = Number(params.get('seed') || '1');
  stageScene(game, shot, seed);
  game.render();
  document.title = `APEX DRIFT — shot ${shot}`;
} else {
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.time += dt;
    game.handleKeys();
    game.update(dt);
    game.render();
    endFrame(game.input);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

// Exposed for the play-test harness: the real game state, live.
window.__apexDrift = game;
