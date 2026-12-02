// config.js — every tuning number for APEX DRIFT lives here, so the
// feel of the race can be retuned without touching the physics code.

export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  totalLaps: 3,
  worldWidth: 2600,
  worldHeight: 1800,
  trackHalfWidth: 78,
  cameraZoom: 0.62,
  // Car physics (world units are roughly pixels, speeds in units/second).
  playerTopSpeed: 620,
  aiTopSpeed: 600,
  accel: 520,
  brake: 900,
  reverseTopSpeed: 180,
  drag: 0.55,
  offTrackDrag: 2.4,
  steerRate: 2.9,
  grip: 7.5,
  driftGrip: 2.2,
  driftSteerBoost: 1.45,
  boostPadSpeed: 780,
  boostPadSeconds: 0.9,
  // Boost pads sit on the long start straight and on the back straight:
  // glowing cyan chevrons you can see a corner ahead.
  boostPadSamples: [26, 30, 34, 218, 222, 226],
  // Race presentation.
  countdownSeconds: 3,
  startLineSample: 0,
  minimapWidth: 210,
  minimapHeight: 150,
};

// Six drivers, one grid. The player is YOU, car #7 in violet; the five
// rivals each have a name, a colour, a silhouette and a personality that
// shows in how they drive: top speed, cornering nerve and aggression.
export const DRIVERS = [
  { name: 'YOU',     number: 7,  color: '#8b5cf6', dark: '#5b21b6', silhouette: 'gt',      skill: 1.0,  aggression: 0.5,  isPlayer: true },
  { name: 'VEX',     number: 11, color: '#f43f5e', dark: '#9f1239', silhouette: 'wedge',   skill: 0.99, aggression: 0.9,  isPlayer: false },
  { name: 'NOVA',    number: 23, color: '#f59e0b', dark: '#92400e', silhouette: 'gt',      skill: 0.97, aggression: 0.7,  isPlayer: false },
  { name: 'ORION',   number: 42, color: '#22d3ee', dark: '#155e75', silhouette: 'open',    skill: 0.95, aggression: 0.55, isPlayer: false },
  { name: 'KESTREL', number: 8,  color: '#34d399', dark: '#065f46', silhouette: 'wedge',   skill: 0.93, aggression: 0.75, isPlayer: false },
  { name: 'JUNO',    number: 55, color: '#f472b6', dark: '#9d174d', silhouette: 'open',    skill: 0.91, aggression: 0.4,  isPlayer: false },
];

// (Boost pad sample indices live in CONFIG.boostPadSamples.)
