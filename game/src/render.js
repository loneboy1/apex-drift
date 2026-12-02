// render.js — everything you see on the road. The night-city track is
// painted once onto an offscreen canvas (asphalt, red-white curbs, neon
// edge glow, grandstands and city lights around it); each frame the
// camera draws the slice around the player, then the skid-mark layer,
// the cars, the smoke and the speed lines on top.

import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';

// Paint the whole world once: background city, the track ribbon, curbs,
// the checkered start line and the boost pads.
export function paintTrackLayer(track) {
  const layer = document.createElement('canvas');
  layer.width = CONFIG.worldWidth;
  layer.height = CONFIG.worldHeight;
  const c = layer.getContext('2d');

  // Night ground: deep blue-green with a faint street grid.
  c.fillStyle = '#0a0f1e';
  c.fillRect(0, 0, layer.width, layer.height);
  c.strokeStyle = 'rgba(60, 80, 140, 0.16)';
  c.lineWidth = 2;
  for (let x = 100; x < layer.width; x += 180) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, layer.height); c.stroke();
  }
  for (let y = 100; y < layer.height; y += 180) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(layer.width, y); c.stroke();
  }

  // City lights: deterministic scatter of warm windows, kept clear of
  // the track ribbon itself.
  const rng = mulberry32(20261202);
  const s = track.samples;
  const nearTrack = (x, y) => {
    for (let i = 0; i < s.length; i += 6) {
      const dx = s[i].x - x;
      const dy = s[i].y - y;
      if (dx * dx + dy * dy < 130 * 130) return true;
    }
    return false;
  };
  for (let i = 0; i < 900; i++) {
    const x = rng() * layer.width;
    const y = rng() * layer.height;
    if (nearTrack(x, y)) continue;
    c.fillStyle = rng() < 0.7 ? 'rgba(255, 190, 90, 0.75)' : 'rgba(120, 200, 255, 0.6)';
    const r = 1 + rng() * 2.4;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  // Grandstand blocks: bright blocks with rows of tiny crowd dots.
  for (let i = 0; i < 26; i++) {
    const x = rng() * (layer.width - 260) + 40;
    const y = rng() * (layer.height - 130) + 40;
    if (nearTrack(x + 130, y + 60)) continue;
    c.fillStyle = '#141b33';
    c.fillRect(x, y, 260, 120);
    c.fillStyle = '#1e2a4d';
    c.fillRect(x + 6, y + 6, 248, 108);
    for (let d = 0; d < 60; d++) {
      c.fillStyle = ['#ffd166', '#ff6b9d', '#7dd3fc', '#e2e8f0'][Math.floor(rng() * 4)];
      c.fillRect(x + 12 + rng() * 236, y + 14 + rng() * 92, 3, 3);
    }
  }

  const path = () => {
    c.beginPath();
    c.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i++) c.lineTo(s[i].x, s[i].y);
    c.closePath();
  };

  // Neon glow under the asphalt, then the asphalt ribbon itself.
  path();
  c.strokeStyle = 'rgba(139, 92, 246, 0.35)';
  c.lineWidth = CONFIG.trackHalfWidth * 2 + 26;
  c.lineJoin = 'round';
  c.stroke();
  path();
  c.strokeStyle = '#2b2f3a';
  c.lineWidth = CONFIG.trackHalfWidth * 2;
  c.stroke();
  // Centre dashed line.
  path();
  c.strokeStyle = 'rgba(226, 232, 240, 0.28)';
  c.lineWidth = 4;
  c.setLineDash([26, 34]);
  c.stroke();
  c.setLineDash([]);
  // Red-white curbs on both edges.
  for (const side of [-1, 1]) {
    c.beginPath();
    for (let i = 0; i < s.length; i++) {
      const p = s[i];
      const x = p.x + p.nx * side * (CONFIG.trackHalfWidth - 4);
      const y = p.y + p.ny * side * (CONFIG.trackHalfWidth - 4);
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
    c.strokeStyle = '#e11d48';
    c.lineWidth = 10;
    c.setLineDash([18, 18]);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    for (let i = 0; i < s.length; i++) {
      const p = s[i];
      const x = p.x + p.nx * side * (CONFIG.trackHalfWidth - 4);
      const y = p.y + p.ny * side * (CONFIG.trackHalfWidth - 4);
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
    c.strokeStyle = '#f8fafc';
    c.lineWidth = 10;
    c.setLineDash([18, 18]);
    c.lineDashOffset = 18;
    c.stroke();
    c.setLineDash([]);
    c.lineDashOffset = 0;
  }
  // Neon edge lines: cyan inside, magenta outside.
  for (const [side, color] of [[-1, '#22d3ee'], [1, '#e879f9']]) {
    c.beginPath();
    for (let i = 0; i < s.length; i++) {
      const p = s[i];
      const x = p.x + p.nx * side * (CONFIG.trackHalfWidth + 6);
      const y = p.y + p.ny * side * (CONFIG.trackHalfWidth + 6);
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.globalAlpha = 0.9;
    c.stroke();
    c.globalAlpha = 1;
  }

  // Checkered start/finish line across the ribbon at sample 0.
  const start = s[0];
  const cols = 8;
  const rows = 2;
  const cellW = (CONFIG.trackHalfWidth * 2) / cols;
  const cellH = 12;
  c.save();
  c.translate(start.x, start.y);
  c.rotate(start.angle);
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      c.fillStyle = (r + col) % 2 === 0 ? '#f8fafc' : '#0f172a';
      c.fillRect(-CONFIG.trackHalfWidth + col * cellW, -cellH + r * cellH, cellW, cellH);
    }
  }
  c.restore();

  // Boost pads: glowing cyan chevrons on the straights.
  for (const idx of CONFIG.boostPadSamples) {
    const p = s[idx % s.length];
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.angle);
    c.fillStyle = 'rgba(34, 211, 238, 0.85)';
    c.beginPath();
    c.moveTo(-14, -30); c.lineTo(10, 0); c.lineTo(-14, 30);
    c.lineTo(-4, 30); c.lineTo(20, 0); c.lineTo(-4, -30);
    c.closePath();
    c.fill();
    c.restore();
  }
  return layer;
}

// A transparent layer that only ever gains skid marks.
export function createSkidLayer() {
  const layer = document.createElement('canvas');
  layer.width = CONFIG.worldWidth;
  layer.height = CONFIG.worldHeight;
  return layer;
}

// One car, top-down, drawn by silhouette so the six drivers read apart
// at a glance: GT coupe, wedge, or open-wheeler.
export function drawCar(c, car, time) {
  const d = car.driver;
  c.save();
  c.translate(car.x, car.y);
  c.rotate(car.angle);
  // Headlight cone ahead.
  const glow = c.createRadialGradient(22, 0, 4, 22, 0, 90);
  glow.addColorStop(0, 'rgba(255, 240, 180, 0.28)');
  glow.addColorStop(1, 'rgba(255, 240, 180, 0)');
  c.fillStyle = glow;
  c.beginPath(); c.arc(22, 0, 90, -0.5, 0.5); c.fill();
  // Shadow.
  c.fillStyle = 'rgba(0, 0, 0, 0.35)';
  c.beginPath(); c.ellipse(2, 3, 26, 14, 0, 0, Math.PI * 2); c.fill();

  if (d.silhouette === 'open') {
    // Open-wheeler: slim body, four exposed wheels.
    c.fillStyle = '#0f172a';
    for (const [wx, wy] of [[14, -13], [14, 13], [-14, -13], [-14, 13]]) {
      c.fillRect(wx - 7, wy - 5, 14, 10);
    }
    drawBody(c, d, 24, 11, true);
    c.fillStyle = d.color;
    c.fillRect(-24, -3, 8, 6); // rear wing
  } else if (d.silhouette === 'wedge') {
    drawBody(c, d, 26, 12, false, true);
  } else {
    drawBody(c, d, 25, 12, false, false);
  }
  // Driver number on the roof, readable when the camera is close.
  c.fillStyle = '#ffffff';
  c.font = 'bold 11px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(d.number), -2, 0);
  // Player marker: a small gold chevron above the player's car.
  if (d.isPlayer) {
    const bob = Math.sin(time * 5) * 2;
    c.fillStyle = '#fbbf24';
    c.beginPath();
    c.moveTo(0, -26 + bob); c.lineTo(-7, -34 + bob); c.lineTo(7, -34 + bob);
    c.closePath(); c.fill();
  }
  c.restore();
}

function drawBody(c, d, halfLen, halfWid, slim, wedge) {
  c.fillStyle = d.dark;
  c.beginPath();
  if (wedge) {
    c.moveTo(halfLen, 0);
    c.lineTo(halfLen - 12, -halfWid);
    c.lineTo(-halfLen + 6, -halfWid);
    c.lineTo(-halfLen, -halfWid + 4);
    c.lineTo(-halfLen, halfWid - 4);
    c.lineTo(-halfLen + 6, halfWid);
    c.lineTo(halfLen - 12, halfWid);
  } else {
    c.ellipse(0, 0, halfLen, halfWid, 0, 0, Math.PI * 2);
  }
  c.closePath();
  c.fill();
  c.fillStyle = d.color;
  c.beginPath();
  if (wedge) {
    c.moveTo(halfLen - 2, 0);
    c.lineTo(halfLen - 12, -halfWid + 3);
    c.lineTo(-halfLen + 8, -halfWid + 3);
    c.lineTo(-halfLen + 2, 0);
    c.lineTo(-halfLen + 8, halfWid - 3);
    c.lineTo(halfLen - 12, halfWid - 3);
  } else {
    c.ellipse(0, 0, halfLen - 3, halfWid - 2, 0, 0, Math.PI * 2);
  }
  c.closePath();
  c.fill();
  // Cockpit + spoiler.
  c.fillStyle = 'rgba(15, 23, 42, 0.9)';
  c.beginPath(); c.ellipse(2, 0, 8, 6, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = d.dark;
  c.fillRect(-halfLen - 2, -halfWid, 5, halfWid * 2);
}

// Speed lines at high speed: short white streaks rushing past the edges.
export function drawSpeedLines(c, speedKmh, rngSeed) {
  if (speedKmh < 150) return;
  const rng = mulberry32(rngSeed);
  const count = Math.min(26, Math.floor((speedKmh - 140) / 8));
  c.save();
  c.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  c.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const x = rng() * CONFIG.canvasWidth;
    const y = rng() * CONFIG.canvasHeight;
    const len = 20 + rng() * 60;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - len, y); c.stroke();
  }
  c.restore();
}
