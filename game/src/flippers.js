// The two flippers: rotating segments with a fast snap up and a slower return.
// A flipper's surface velocity at the contact point is what throws the ball, so the
// physics module can treat it like any other moving wall.
import { FLIPPER } from './config.js';

export function createFlipper(pivot, outward) {
  // `outward` is -1 for the left flipper (it points left) and +1 for the right one.
  return {
    pivot: { x: pivot.x, y: pivot.y },
    outward,
    angle: FLIPPER.restAngle,
    angularVelocity: 0,
    pressed: false,
    dead: false, // set while the table is tilted
  };
}

export function createFlippers() {
  return {
    left: createFlipper(FLIPPER.leftPivot, -1),
    right: createFlipper(FLIPPER.rightPivot, 1),
  };
}

/** Where the flipper's tip is right now. */
export function flipperTip(flipper) {
  const direction = flipper.outward < 0 ? Math.PI - flipper.angle : flipper.angle;
  // Left flipper: angle measured from the negative x axis; right: from the positive x axis.
  const dx = Math.cos(direction) * FLIPPER.length;
  const dy = Math.sin(direction) * FLIPPER.length;
  return { x: flipper.pivot.x + dx, y: flipper.pivot.y + dy };
}

/** The flipper's two ends as a collision segment, plus its surface velocity at a point. */
export function flipperSegment(flipper) {
  const tip = flipperTip(flipper);
  return { ax: flipper.pivot.x, ay: flipper.pivot.y, bx: tip.x, by: tip.y };
}

export function flipperSurfaceVelocity(flipper, point) {
  // Surface velocity is perpendicular to the flipper, scaled by distance from the pivot.
  const dx = point.x - flipper.pivot.x;
  const dy = point.y - flipper.pivot.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return { x: 0, y: 0 };
  // Tangential direction for a flipper rotating from rest (down) to active (up).
  const sign = flipper.outward < 0 ? 1 : -1;
  const speed = flipper.angularVelocity * dist;
  return { x: (-dy / dist) * speed * sign * -1, y: (dx / dist) * speed * sign * -1 };
}

function targetAngle(flipper) {
  if (flipper.dead) return FLIPPER.restAngle;
  return flipper.pressed ? FLIPPER.activeAngle : FLIPPER.restAngle;
}

function swingRate(flipper) {
  const target = targetAngle(flipper);
  return target < flipper.angle ? (FLIPPER.restAngle - FLIPPER.activeAngle) / FLIPPER.swingSeconds
    : (FLIPPER.restAngle - FLIPPER.activeAngle) / FLIPPER.returnSeconds;
}

/** Move one flipper a step towards its target angle; the angular velocity is what the ball feels. */
export function updateFlipper(flipper, dt) {
  const target = targetAngle(flipper);
  const rate = swingRate(flipper);
  const before = flipper.angle;
  if (flipper.angle > target) flipper.angle = Math.max(target, flipper.angle - rate * dt);
  else if (flipper.angle < target) flipper.angle = Math.min(target, flipper.angle + rate * dt);
  flipper.angularVelocity = (flipper.angle - before) / dt;
}
