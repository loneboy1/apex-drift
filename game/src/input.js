// input.js — keyboard + mouse, in one place. Arrows/WASD drive, SPACE
// is the handbrake, P pauses, M mutes, R restarts instantly. Mouse
// clicks are reported as canvas coordinates so menus can use real
// buttons; the game never needs a click to start driving.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    // One-shot actions, consumed by the game loop each frame.
    pressed: new Set(),
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'handbrake',
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.clickY = (e.clientY - r.top) * (canvas.height / r.height);
    input.mouse.clicked = true;
  });
  return input;
}

export function isDown(input, action) {
  const codes = {
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    handbrake: ['Space'],
  }[action] || [];
  return codes.some((c) => input.keys.has(c));
}

export function wasPressed(input, code) {
  return input.pressed.has(code);
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

// The driving controls, read fresh each frame.
export function readDrive(input) {
  return {
    throttle: isDown(input, 'up') ? 1 : 0,
    brake: isDown(input, 'down') ? 1 : 0,
    steer: (isDown(input, 'left') ? -1 : 0) + (isDown(input, 'right') ? 1 : 0),
    handbrake: isDown(input, 'handbrake'),
  };
}

// A clickable rectangle: true once, on the frame it is clicked.
export function clickedIn(input, x, y, w, h) {
  return input.mouse.clicked
    && input.mouse.clickX >= x && input.mouse.clickX <= x + w
    && input.mouse.clickY >= y && input.mouse.clickY <= y + h;
}

export function hoverIn(input, x, y, w, h) {
  return input.mouse.x >= x && input.mouse.x <= x + w
    && input.mouse.y >= y && input.mouse.y <= y + h;
}
