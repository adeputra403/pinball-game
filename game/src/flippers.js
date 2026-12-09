// Lentera Kota — the two flippers: bright orange, snapping up fast and
// falling back when released. A flipper is a rotating segment; the ball is
// struck by the segment's surface velocity at the contact point, so a ball
// near the tip flies much harder than one near the pivot.

import { FLIPPERS } from './table.js';
import { closestOnSegment } from './physics.js';

/** Snap time, in seconds, for a flipper to rise from rest to active. */
const SNAP_SECONDS = 0.06;
const FLIPPER_RADIUS = 12;

function makeFlipper(def) {
  return {
    pivotX: def.pivotX, pivotY: def.pivotY, length: def.length,
    restAngle: def.restAngle, activeAngle: def.activeAngle,
    angle: def.restAngle, angularVelocity: 0, pressed: false,
  };
}

export function createFlippers() {
  return { left: makeFlipper(FLIPPERS.left), right: makeFlipper(FLIPPERS.right) };
}

/** The flipper's current segment, as two points, for collision and drawing. */
export function flipperSegment(flipper) {
  return {
    x1: flipper.pivotX, y1: flipper.pivotY,
    x2: flipper.pivotX + Math.cos(flipper.angle) * flipper.length,
    y2: flipper.pivotY + Math.sin(flipper.angle) * flipper.length,
  };
}

/** Rotate toward the target angle; the angular velocity is what hits the ball. */
export function stepFlipper(flipper, dt, frozen) {
  const target = frozen ? flipper.restAngle : (flipper.pressed ? flipper.activeAngle : flipper.restAngle);
  const range = Math.abs(flipper.activeAngle - flipper.restAngle);
  const speed = range / SNAP_SECONDS;
  const previous = flipper.angle;
  if (flipper.angle < target) flipper.angle = Math.min(target, flipper.angle + speed * dt);
  else if (flipper.angle > target) flipper.angle = Math.max(target, flipper.angle - speed * dt);
  flipper.angularVelocity = (flipper.angle - previous) / dt;
}

/**
 * Collide the ball with a flipper segment. The flipper's surface velocity at
 * the contact point is added to the ball, so a snapping flipper launches it.
 * Returns true when the ball touched the flipper.
 */
export function collideFlipper(ball, flipper) {
  const seg = flipperSegment(flipper);
  const closest = closestOnSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
  let nx = ball.x - closest.x;
  let ny = ball.y - closest.y;
  const dist = Math.hypot(nx, ny);
  const min = ball.r + FLIPPER_RADIUS;
  if (dist >= min || dist === 0) return false;
  nx /= dist;
  ny /= dist;
  ball.x = closest.x + nx * min;
  ball.y = closest.y + ny * min;
  // Surface velocity at the contact point: omega cross r, perpendicular to
  // the segment, pointing along the flipper's swing.
  const rx = closest.x - flipper.pivotX;
  const ry = closest.y - flipper.pivotY;
  const surfaceVx = -flipper.angularVelocity * ry;
  const surfaceVy = flipper.angularVelocity * rx;
  const into = (ball.vx - surfaceVx) * nx + (ball.vy - surfaceVy) * ny;
  if (into < 0) {
    ball.vx -= 1.6 * into * nx;
    ball.vy -= 1.6 * into * ny;
  }
  // The snap itself throws the ball: blend the surface velocity in.
  ball.vx += surfaceVx * 0.9;
  ball.vy += surfaceVy * 0.9;
  return true;
}
