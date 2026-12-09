// Lentera Kota — keyboard and mouse input. Held keys give the flipper and
// plunger state; one-shot presses (launch, nudge, start, pause, mute) are
// queued and taken once per frame, so a press between two frames is never
// lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const LEFT_KEYS = new Set(['KeyZ', 'ShiftLeft', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['Slash', 'ShiftRight', 'ArrowRight']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

export function createInput(canvas, onFirstGesture) {
  let left = false;
  let right = false;
  let plungerHeld = false;
  let plungerReleased = false;
  let nudge = false;
  let confirm = false;
  let pause = false;
  let mute = false;
  let gestured = false;

  function gesture() {
    if (!gestured) {
      gestured = true;
      if (onFirstGesture) onFirstGesture();
    }
  }

  window.addEventListener('keydown', (event) => {
    gesture();
    if (LEFT_KEYS.has(event.code)) left = true;
    else if (RIGHT_KEYS.has(event.code)) right = true;
    else if (event.code === 'Space') {
      plungerHeld = true;
      if (!event.repeat) confirm = true;
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) confirm = true;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) pause = true;
    } else if (event.code === 'KeyN') {
      if (!event.repeat) nudge = true;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) mute = true;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) left = false;
    else if (RIGHT_KEYS.has(event.code)) right = false;
    else if (event.code === 'Space') {
      plungerHeld = false;
      plungerReleased = true;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    plungerHeld = false;
  });

  // Mouse: the lower left and right of the table are the flippers; the
  // plunger lane on the far right is the plunger; a click anywhere on the
  // title screen starts, and on the game-over screen plays again.
  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    if (x > 1216) plungerHeld = true;
    else if (y > 480 && x < 640) left = true;
    else if (y > 480 && x >= 640) right = true;
    // Every click also counts as a confirm: on the title screen it starts
    // the game, on the game-over screen it plays again; in play it is ignored.
    confirm = true;
  });
  canvas.addEventListener('pointerup', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    if (x > 1216) {
      plungerHeld = false;
      plungerReleased = true;
    }
    left = false;
    right = false;
  });
  canvas.addEventListener('pointercancel', () => {
    left = false;
    right = false;
    plungerHeld = false;
  });

  return {
    /** The live state; one-shot flags are cleared by takeSnapshot. */
    takeSnapshot() {
      const snapshot = {
        left, right, plungerHeld, plungerReleased, nudge, confirm, pause, mute,
      };
      plungerReleased = false;
      nudge = false;
      confirm = false;
      pause = false;
      mute = false;
      return snapshot;
    },
  };
}
