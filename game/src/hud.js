// hud.js — the interface, kept off the road: a top bar with the lap,
// speed and position, a minimap in the corner, and the title, countdown,
// pause and results screens. Everything is drawn on the canvas so the
// screenshots show the real game, HUD included.

import { CONFIG, DRIVERS } from './config.js';
import { speedKmh } from './car.js';

function fmtTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function pill(c, x, y, w, h, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, 10);
  c.fill();
}

export function drawTopBar(c, game) {
  const player = game.cars[0];
  // Top bar: translucent strip across the whole width.
  c.fillStyle = 'rgba(5, 8, 20, 0.78)';
  c.fillRect(0, 0, CONFIG.canvasWidth, 64);
  c.fillStyle = 'rgba(139, 92, 246, 0.9)';
  c.fillRect(0, 64, CONFIG.canvasWidth, 3);

  c.textBaseline = 'middle';
  // LAP, big and left.
  c.fillStyle = '#f8fafc';
  c.font = '800 30px system-ui, sans-serif';
  c.textAlign = 'left';
  c.fillText(`LAP ${Math.min(player.lap, CONFIG.totalLaps)}/${CONFIG.totalLaps}`, 22, 30);
  c.fillStyle = player.lapFlash > 0 ? '#fbbf24' : '#94a3b8';
  c.font = '600 13px system-ui, sans-serif';
  c.fillText(player.lapFlash > 0 ? 'LAP!' : `BEST ${fmtTime(player.bestLapTime)}`, 22, 54);

  // Speed, centre: big number + bar.
  const kmh = Math.round(speedKmh(player));
  c.textAlign = 'center';
  c.fillStyle = '#f8fafc';
  c.font = '800 34px system-ui, sans-serif';
  c.fillText(`${kmh}`, 640, 28);
  c.fillStyle = '#94a3b8';
  c.font = '600 13px system-ui, sans-serif';
  c.fillText('km/h', 640, 54);
  c.fillStyle = 'rgba(148, 163, 184, 0.3)';
  c.fillRect(520, 58, 240, 5);
  c.fillStyle = kmh > 200 ? '#f43f5e' : '#22d3ee';
  c.fillRect(520, 58, 240 * Math.min(1, kmh / 340), 5);

  // Position + time, right of centre.
  c.textAlign = 'right';
  c.fillStyle = '#fbbf24';
  c.font = '800 30px system-ui, sans-serif';
  c.fillText(`P${player.position}/6`, 900, 30);
  c.fillStyle = '#94a3b8';
  c.font = '600 13px system-ui, sans-serif';
  c.fillText(fmtTime(game.raceTime), 900, 54);

  // Off-track warning.
  if (player.offTrack) {
    c.textAlign = 'center';
    c.fillStyle = '#f43f5e';
    c.font = '800 18px system-ui, sans-serif';
    c.fillText('OFF TRACK — SLOW!', 640, 96);
  }
  if (game.raceTime < game.boostUntil - 0) { /* boost glow handled in world */ }
}

export function drawMinimap(c, game) {
  const w = CONFIG.minimapWidth;
  const h = CONFIG.minimapHeight;
  const x0 = CONFIG.canvasWidth - w - 18;
  const y0 = 78;
  pill(c, x0 - 8, y0 - 8, w + 16, h + 16, 'rgba(5, 8, 20, 0.78)');
  const sx = w / CONFIG.worldWidth;
  const sy = h / CONFIG.worldHeight;
  const s = game.track.samples;
  c.save();
  c.beginPath();
  c.rect(x0, y0, w, h);
  c.clip();
  c.strokeStyle = '#475569';
  c.lineWidth = 7;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(x0 + s[0].x * sx, y0 + s[0].y * sy);
  for (let i = 1; i < s.length; i++) c.lineTo(x0 + s[i].x * sx, y0 + s[i].y * sy);
  c.closePath();
  c.stroke();
  c.strokeStyle = '#22d3ee';
  c.lineWidth = 2;
  c.stroke();
  // Start line tick.
  c.fillStyle = '#f8fafc';
  c.fillRect(x0 + s[0].x * sx - 3, y0 + s[0].y * sy - 3, 6, 6);
  // Dots: rivals grey, player gold.
  for (const car of game.cars) {
    c.fillStyle = car.driver.isPlayer ? '#fbbf24' : car.driver.color;
    c.beginPath();
    c.arc(x0 + car.x * sx, y0 + car.y * sy, car.driver.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    c.fill();
    if (car.driver.isPlayer) {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.5;
      c.stroke();
    }
  }
  c.restore();
  c.fillStyle = '#94a3b8';
  c.font = '600 11px system-ui, sans-serif';
  c.textAlign = 'left';
  c.fillText('MIDNIGHT GP — 3 LAPS', x0, y0 + h + 18);
}

export function drawCountdownLights(c, game) {
  const cx = CONFIG.canvasWidth / 2;
  const cy = 150;
  const lit = game.countdownLit; // 0..3, then 4 = GO
  c.fillStyle = 'rgba(5, 8, 20, 0.82)';
  c.beginPath();
  c.roundRect(cx - 150, cy - 42, 300, 84, 16);
  c.fill();
  for (let i = 0; i < 3; i++) {
    const x = cx - 90 + i * 90;
    const on = lit > i;
    c.fillStyle = on ? '#ef4444' : '#334155';
    c.beginPath(); c.arc(x, cy, 30, 0, Math.PI * 2); c.fill();
    if (on) {
      c.fillStyle = 'rgba(239, 68, 68, 0.35)';
      c.beginPath(); c.arc(x, cy, 38, 0, Math.PI * 2); c.fill();
    }
  }
  if (lit >= 3) {
    c.fillStyle = '#22c55e';
    c.font = '800 44px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText('GO!', cx, cy + 90);
  } else {
    c.fillStyle = '#f8fafc';
    c.font = '800 20px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(`${3 - lit}`, cx, cy + 88);
  }
}

function menuButton(c, input, x, y, w, h, label, accent) {
  const hover = input.mouse.x >= x && input.mouse.x <= x + w && input.mouse.y >= y && input.mouse.y <= y + h;
  c.fillStyle = hover ? accent : 'rgba(139, 92, 246, 0.9)';
  c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill();
  c.fillStyle = '#ffffff';
  c.font = '800 22px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, x + w / 2, y + h / 2 + 1);
  return input.mouse.clicked
    && input.mouse.clickX >= x && input.mouse.clickX <= x + w
    && input.mouse.clickY >= y && input.mouse.clickY <= y + h;
}

export function drawTitle(c, game, input) {
  // Dim the world behind the title, then the title itself.
  c.fillStyle = 'rgba(3, 5, 14, 0.72)';
  c.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  c.textAlign = 'center';
  c.fillStyle = '#8b5cf6';
  c.font = '800 26px system-ui, sans-serif';
  c.fillText('MIDNIGHT GRAND PRIX', 640, 150);
  c.fillStyle = '#f8fafc';
  c.font = '900 84px system-ui, sans-serif';
  c.fillText('APEX DRIFT', 640, 235);
  c.fillStyle = '#22d3ee';
  c.font = '600 22px system-ui, sans-serif';
  c.fillText('3 laps · 6 cars · one night-city circuit · drift the hairpin, own the straight', 640, 285);
  // The grid, as a legend.
  c.font = '700 17px system-ui, sans-serif';
  c.textAlign = 'left';
  let y = 350;
  for (const d of DRIVERS) {
    c.fillStyle = d.color;
    c.beginPath(); c.arc(430, y - 6, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e2e8f0';
    c.fillText(`#${d.number}  ${d.name}${d.isPlayer ? '  (YOU)' : ''}`, 450, y);
    y += 30;
  }
  c.textAlign = 'center';
  c.fillStyle = '#94a3b8';
  c.font = '600 16px system-ui, sans-serif';
  c.fillText('Arrows / WASD drive · SPACE drift · P pause · M mute · R restart', 640, 560);
  const start = menuButton(c, input, 490, 585, 300, 58, 'START RACE', '#8b5cf6');
  if (start) game.requestStart();
  return start;
}

export function drawPause(c, game, input) {
  c.fillStyle = 'rgba(3, 5, 14, 0.68)';
  c.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  c.textAlign = 'center';
  c.fillStyle = '#f8fafc';
  c.font = '900 56px system-ui, sans-serif';
  c.fillText('PAUSED', 640, 300);
  c.fillStyle = '#94a3b8';
  c.font = '600 18px system-ui, sans-serif';
  c.fillText('P to resume · R to restart from the grid', 640, 350);
  if (menuButton(c, input, 490, 400, 300, 58, 'RESUME', '#22d3ee')) game.requestResume();
  if (menuButton(c, input, 490, 475, 300, 58, 'RESTART', '#8b5cf6')) game.requestRestart();
}

export function drawResults(c, game, input) {
  c.fillStyle = 'rgba(3, 5, 14, 0.78)';
  c.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  c.textAlign = 'center';
  const player = game.cars[0];
  const won = player.position === 1;
  c.fillStyle = won ? '#fbbf24' : '#f8fafc';
  c.font = '900 54px system-ui, sans-serif';
  c.fillText(won ? '🏆 YOU WIN THE MIDNIGHT GP!' : '🏁 RACE COMPLETE', 640, 120);
  c.fillStyle = '#94a3b8';
  c.font = '600 20px system-ui, sans-serif';
  c.fillText(`You finished P${player.position}/6 · Total ${fmtTime(player.finishTime)} · Best lap ${fmtTime(player.bestLapTime)}`, 640, 165);
  // Standings table.
  const rows = [...game.cars].sort((a, b) => (a.finished ? a.finishTime : Infinity) - (b.finished ? b.finishTime : Infinity) || b.progress - a.progress);
  c.font = '700 20px system-ui, sans-serif';
  let y = 225;
  c.textAlign = 'left';
  for (let i = 0; i < rows.length; i++) {
    const car = rows[i];
    const isYou = car.driver.isPlayer;
    c.fillStyle = isYou ? 'rgba(139, 92, 246, 0.35)' : 'rgba(255,255,255,0.05)';
    c.beginPath(); c.roundRect(390, y - 22, 500, 36, 8); c.fill();
    c.fillStyle = car.driver.color;
    c.beginPath(); c.arc(412, y - 4, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f8fafc';
    c.fillText(`${i + 1}.  #${car.driver.number} ${car.driver.name}${isYou ? ' (YOU)' : ''}`, 432, y);
    c.textAlign = 'right';
    c.fillStyle = '#94a3b8';
    c.fillText(car.finished ? fmtTime(car.finishTime) : `LAP ${car.lap}/3`, 868, y);
    c.textAlign = 'left';
    y += 46;
  }
  if (menuButton(c, input, 490, 540, 300, 58, 'RACE AGAIN', '#8b5cf6')) game.requestRestart();
  c.fillStyle = '#64748b';
  c.font = '600 14px system-ui, sans-serif';
  c.textAlign = 'center';
  c.fillText('Press R to race again', 640, 630);
}

export { fmtTime };
