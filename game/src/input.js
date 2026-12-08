// Lentera Kota — keyboard and mouse. Held keys flip the flippers; the space
// bar charges the plunger while it is held and launches on release; one-shot
// presses (start, pause, nudge, mute) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost or counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_NUDGE = 4;
export const ACTION_MUTE = 8;

const LEFT_FLIPPER = new Set(['KeyZ', 'ShiftLeft', 'ArrowLeft']);
const RIGHT_FLIPPER = new Set(['Slash', 'ShiftRight', 'ArrowRight']);
const CONFIRM = new Set(['Enter']);
const PLUNGE = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const NUDGE = new Set(['KeyN']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let leftFlipper = false;
  let rightFlipper = false;
  let plungerHeld = false;
  let actions = 0;
  let plungerPressedAt = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT_FLIPPER.has(event.code)) leftFlipper = true;
    else if (RIGHT_FLIPPER.has(event.code)) rightFlipper = true;
    else if (PLUNGE.has(event.code)) {
      if (!event.repeat) {
        plungerHeld = true;
        plungerPressedAt = performance.now();
      }
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (NUDGE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_NUDGE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_FLIPPER.has(event.code)) leftFlipper = false;
    else if (RIGHT_FLIPPER.has(event.code)) rightFlipper = false;
    else if (PLUNGE.has(event.code)) plungerHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    leftFlipper = false;
    rightFlipper = false;
    plungerHeld = false;
  });

  // Mouse: the lower left and right quarters flip; the plunger lane charges
  // while the pointer is held there and launches on release; buttons on the
  // title and game-over panels confirm. Coordinates arrive already scaled to
  // the 1280x720 logical field by the caller.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    if (y > 480 && x < 640) leftFlipper = true;
    else if (y > 480 && x >= 640) rightFlipper = true;
    if (x > 1180) {
      plungerHeld = true;
      plungerPressedAt = performance.now();
    }
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointerup', (event) => {
    const rect = target.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    if (yOf(event, rect) > 480 && x < 640) leftFlipper = false;
    else if (yOf(event, rect) > 480 && x >= 640) rightFlipper = false;
    plungerHeld = false;
  });
  target.addEventListener('pointerleave', () => {
    leftFlipper = false;
    rightFlipper = false;
    plungerHeld = false;
  });

  function yOf(event, rect) {
    return ((event.clientY - rect.top) / rect.height) * 720;
  }

  return {
    leftFlipper() { return leftFlipper; },
    rightFlipper() { return rightFlipper; },
    plungerHeld() { return plungerHeld; },
    plungerHeldSeconds() { return plungerHeld ? (performance.now() - plungerPressedAt) / 1000 : 0; },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** For the tests and the shot stager: press a flipper without a real key. */
    pressFlipper(side, down) {
      if (side === 'left') leftFlipper = down;
      else rightFlipper = down;
    },
    holdPlunger(down) {
      plungerHeld = down;
      if (down) plungerPressedAt = performance.now();
    },
  };
}
