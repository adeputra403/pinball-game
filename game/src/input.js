// Keyboard and pointer input. Held keys give flipper holds; one-shot presses (start,
// pause, nudge, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The plunger is charged by
// holding Space (or the launch lane) and fired on release.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_NUDGE = 4;
export const ACTION_MUTE = 8;

const LEFT_KEYS = new Set(['KeyZ', 'ShiftLeft', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['Slash', 'ShiftRight', 'ArrowRight']);
const PLUNGER_KEYS = new Set(['Space']);
const CONFIRM_KEYS = new Set(['Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const NUDGE_KEYS = new Set(['KeyN']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(target) {
  let leftKey = false;
  let rightKey = false;
  let plungerKey = false;
  let leftPointer = false;
  let rightPointer = false;
  let plungerPointer = false;
  let actions = 0;
  let clicks = [];
  // Autopilot override (sim-test and shot staging): when set, it replaces the human input.
  let auto = null;
  // The renderer's CSS-pixel view, set by main.js: logical = (client - offset) / scale.
  const view = { scale: 1, ox: 0, oy: 0 };

  function toLogical(clientX, clientY) {
    const rect = target.getBoundingClientRect();
    return { x: (clientX - rect.left - view.ox) / view.scale, y: (clientY - rect.top - view.oy) / view.scale };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT_KEYS.has(event.code)) leftKey = true;
    else if (RIGHT_KEYS.has(event.code)) rightKey = true;
    else if (PLUNGER_KEYS.has(event.code)) {
      if (!event.repeat) plungerKey = true;
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (NUDGE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_NUDGE;
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) leftKey = false;
    else if (RIGHT_KEYS.has(event.code)) rightKey = false;
    else if (PLUNGER_KEYS.has(event.code)) plungerKey = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    leftKey = false;
    rightKey = false;
    plungerKey = false;
    leftPointer = false;
    rightPointer = false;
    plungerPointer = false;
  });

  target.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    clicks.push(point);
    if (point.x > 920 && point.y > 480) plungerPointer = true;
    else if (point.y > 520) {
      if (point.x < 640) leftPointer = true;
      else rightPointer = true;
    } else {
      actions |= ACTION_CONFIRM;
    }
    event.preventDefault();
  });
  target.addEventListener('pointerup', () => {
    leftPointer = false;
    rightPointer = false;
    plungerPointer = false;
  });
  target.addEventListener('pointercancel', () => {
    leftPointer = false;
    rightPointer = false;
    plungerPointer = false;
  });

  return {
    setView(next) {
      view.scale = next.scale;
      view.ox = next.ox;
      view.oy = next.oy;
    },
    flipperLeft() { return auto ? auto.left : (leftKey || leftPointer); },
    flipperRight() { return auto ? auto.right : (rightKey || rightPointer); },
    plungerHeld() { return auto ? auto.plunger : (plungerKey || plungerPointer); },
    /** Drive the game from the autopilot instead of the human; pass null to hand back control. */
    setAuto(next) { auto = next; },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Queue a one-shot press (used by the autopilot to nudge). */
    queueAction(action) {
      actions |= action;
    },
    /** Pointer clicks since the last call, in logical coordinates. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
