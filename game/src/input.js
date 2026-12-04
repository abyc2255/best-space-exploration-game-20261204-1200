// input.js — keyboard and mouse input for Starlight Salvage.
// Holds the live key set and edge-triggered presses (Enter, R, P, M) so the
// main loop can tell a fresh press from a held key.

const keys = new Set();
const pressed = new Set();
let clicked = false;

const GAME_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'KeyR', 'KeyP', 'KeyM', 'Space'];

export function bindInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });
  canvas.addEventListener('mousedown', () => {
    clicked = true;
  });
}

/** The held control state for the ship: thrust, steer, brake. */
export function controlState() {
  return {
    thrust: keys.has('KeyW') || keys.has('ArrowUp'),
    left: keys.has('KeyA') || keys.has('ArrowLeft'),
    right: keys.has('KeyD') || keys.has('ArrowRight'),
    brake: keys.has('KeyS') || keys.has('ArrowDown'),
  };
}

/** True once for a key pressed since the last call to endFrame. */
export function wasPressed(code) {
  return pressed.has(code);
}

/** True once for a mouse click since the last call to endFrame. */
export function wasClicked() {
  return clicked;
}

/** Clear the edge-triggered presses; call once per frame. */
export function endFrame() {
  pressed.clear();
  clicked = false;
}
