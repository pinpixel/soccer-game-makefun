/**
 * input.js — keyboard + mouse input for ROAR LEAGUE.
 *
 * Tracks held keys and edge-triggered presses (pass/shoot/confirm/back) and
 * the mouse position over the canvas. readInput() returns a fresh snapshot
 * each frame: movement vector (mx, my), sprint, and one-shot flags that are
 * consumed on read. The sim never touches the DOM events directly.
 */

// Keys currently held down (by event.code).
const keysDown = new Set();
// Keys pressed since the last readInput() (edge-triggered).
const pressed = new Set();
// Mouse state, in canvas coordinates.
const mouse = { x: 480, y: 300, down: false, rightDown: false, clicked: false, rightClicked: false };

// Hold-to-charge: the timestamp (performance.now) when J/Space was first
// pressed, and the shot queued when the key is released. A tap shoots
// weakly (power 0.35); holding up to 0.9s charges it to full (1.0).
let chargeStart = null;
let pendingShot = null;
// Pointer y captured at right-click time, so the shot aims where the
// player clicked even if the mouse moved since.
let rightAimY = null;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

let attached = false;

/** Attach window/canvas listeners once. Safe to call repeatedly. */
export function attachInput(canvas) {
  if (attached) return;
  attached = true;

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keysDown.add(e.code);
    // Start the shot charge on the first press of J/Space (no repeat).
    if ((e.code === 'KeyJ' || e.code === 'Space') && !e.repeat && chargeStart === null) {
      chargeStart = performance.now();
    }
  });
  window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
    // Release fires the charged shot: power grows with hold time.
    if ((e.code === 'KeyJ' || e.code === 'Space') && chargeStart !== null) {
      const held = (performance.now() - chargeStart) / 1000;
      chargeStart = null;
      pendingShot = { power: 0.35 + Math.min(held / 0.9, 1) * 0.65 };
    }
  });
  window.addEventListener('blur', () => {
    keysDown.clear();
    chargeStart = null; // focus lost mid-charge: drop it, no shot
  });

  if (canvas) {
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { mouse.down = true; mouse.clicked = true; }
      if (e.button === 2) { mouse.rightDown = true; mouse.rightClicked = true; rightAimY = mouse.y; }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) mouse.down = false;
      if (e.button === 2) mouse.rightDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}

/** Is a key currently held? */
export function isDown(code) {
  return keysDown.has(code);
}

/** Was a key pressed since the last readInput()? (consumed on read) */
export function wasPressed(code) {
  return pressed.has(code);
}

function consume(code) {
  const hit = pressed.has(code);
  if (hit) pressed.delete(code);
  return hit;
}

/**
 * Snapshot the input state for this frame. Edge flags are consumed here,
 * so each press is reported exactly once.
 * Returns { mx, my, sprint, pass, shoot, shootPower, shootAimY, tackle,
 *   pause, mute, confirm, back, click, rightClick, mouseX, mouseY, up,
 *   down, left, right, boost }.
 * Controls (as the help screen states them): J or Space shoots — hold to
 * charge, release to shoot; K passes, L tackles, Shift sprints. Mouse
 * click passes toward the pointer, right-click shoots toward it
 * (shootAimY carries the pointer's y at click time). The up/down/left/
 * right edge flags drive menu navigation (held keys would scroll too
 * fast).
 * Edge flags are consumed here, so readInput() must be called exactly ONCE
 * per frame and the same snapshot reused — a second call in the same frame
 * would see the presses already eaten and lose them.
 */
export function readInput() {
  let mx = 0;
  let my = 0;
  for (const code of keysDown) {
    const v = MOVE_KEYS[code];
    if (v) { mx += v[0]; my += v[1]; }
  }
  const mag = Math.hypot(mx, my);
  if (mag > 1) { mx /= mag; my /= mag; }

  // A keyboard shot fires on key RELEASE (pendingShot, queued by keyup);
  // a right-click fires on press, aimed at the pointer.
  const shot = pendingShot;
  pendingShot = null;
  const rightShot = mouse.rightClicked;
  // J/Space are handled by the charge mechanism, not by the edge set.
  pressed.delete('KeyJ');
  pressed.delete('Space');

  const out = {
    mx, my,
    sprint: keysDown.has('ShiftLeft') || keysDown.has('ShiftRight'),
    pass: consume('KeyK') || mouse.clicked,
    shoot: shot !== null || rightShot,
    tackle: consume('KeyL'),
    shootPower: shot ? shot.power : 0.6,
    shootAimY: rightShot ? rightAimY : null,
    pause: consume('KeyP'),
    mute: consume('KeyM'),
    confirm: consume('Enter'),
    back: consume('Escape'),
    boost: consume('KeyB'),
    up: consume('ArrowUp') || consume('KeyW'),
    down: consume('ArrowDown') || consume('KeyS'),
    left: consume('ArrowLeft') || consume('KeyA'),
    right: consume('ArrowRight') || consume('KeyD'),
    click: mouse.clicked,
    rightClick: mouse.rightClicked,
    mouseX: mouse.x,
    mouseY: mouse.y,
  };
  // Mouse clicks are one-shot too.
  mouse.clicked = false;
  mouse.rightClicked = false;
  return out;
}

/** Current mouse position in canvas coordinates. */
export function mousePos() {
  return { x: mouse.x, y: mouse.y };
}
