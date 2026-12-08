// Lentera Kota — the physics core: a ball, straight wall segments, round posts
// and bumpers, and the two flippers. No engine, no library: gravity, a fixed
// step and elastic bounces, all deterministic from the seeded random only.
import { BALL, GRAVITY } from './config.js';

/** A wall segment the ball bounces off: {x1, y1, x2, y2, bounce}. */
export function makeWall(x1, y1, x2, y2, bounce) {
  return { x1, y1, x2, y2, bounce: bounce ?? 0.45 };
}

/** A round post or bumper: {x, y, radius, bounce}. */
export function makeCircle(x, y, radius, bounce) {
  return { x, y, radius, bounce: bounce ?? 0.6 };
}

export function createBall(x, y) {
  return { x, y, vx: 0, vy: 0, radius: BALL.radius, trail: [], onRamp: null, onOrbit: false, justLaunched: false };
}

/** Push the ball out of a circle and reflect its velocity along the normal. */
export function collideCircle(ball, circle) {
  const dx = ball.x - circle.x;
  const dy = ball.y - circle.y;
  const distance = Math.hypot(dx, dy);
  const minDistance = ball.radius + circle.radius;
  if (distance >= minDistance || distance === 0) return false;
  const nx = dx / distance;
  const ny = dy / distance;
  ball.x = circle.x + nx * minDistance;
  ball.y = circle.y + ny * minDistance;
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    const bounce = circle.bounce;
    ball.vx -= (1 + bounce) * into * nx;
    ball.vy -= (1 + bounce) * into * ny;
  }
  return true;
}

/** Push the ball out of a wall segment and reflect its velocity. Returns the
 *  impact speed along the normal (0 when the ball was not moving into it). */
export function collideSegment(ball, wall) {
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const lengthSquared = dx * dx + dy * dy;
  let t = ((ball.x - wall.x1) * dx + (ball.y - wall.y1) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));
  const closestX = wall.x1 + t * dx;
  const closestY = wall.y1 + t * dy;
  const ox = ball.x - closestX;
  const oy = ball.y - closestY;
  const distance = Math.hypot(ox, oy);
  if (distance >= ball.radius || distance === 0) return 0;
  const nx = ox / distance;
  const ny = oy / distance;
  ball.x = closestX + nx * ball.radius;
  ball.y = closestY + ny * ball.radius;
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    const bounce = wall.bounce;
    ball.vx -= (1 + bounce) * into * nx;
    ball.vy -= (1 + bounce) * into * ny;
    return -into;
  }
  return 0;
}

/** A flipper is a rotating segment: pivot, length, rest angle and active angle
 *  in radians (screen coordinates, y down). The tip sweeps from the rest angle
 *  to the active angle in about 80 ms — the snap that throws the ball. */
export function createFlipper(pivotX, pivotY, length, restAngle, activeAngle) {
  return {
    pivotX,
    pivotY,
    length,
    restAngle,
    activeAngle,
    angle: restAngle,
    angularVelocity: 0,
    pressed: false,
    snapSpeed: 26,
    returnSpeed: 9,
  };
}

export function flipperTip(flipper) {
  return {
    x: flipper.pivotX + Math.cos(flipper.angle) * flipper.length,
    y: flipper.pivotY + Math.sin(flipper.angle) * flipper.length,
  };
}

export function updateFlipper(flipper, dt) {
  const target = flipper.pressed ? flipper.activeAngle : flipper.restAngle;
  const speed = flipper.pressed ? flipper.snapSpeed : flipper.returnSpeed;
  const remaining = target - flipper.angle;
  const step = Math.max(-speed * dt, Math.min(speed * dt, remaining));
  flipper.angularVelocity = dt > 0 ? step / dt : 0;
  flipper.angle += step;
}

/** Collide the ball with a flipper segment, adding the flipper's own motion to
 *  the ball at the contact point — that is what makes a flipper throw. */
export function collideFlipper(ball, flipper) {
  const tip = flipperTip(flipper);
  const wall = {
    x1: flipper.pivotX,
    y1: flipper.pivotY,
    x2: tip.x,
    y2: tip.y,
    bounce: 0.35,
  };
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const lengthSquared = dx * dx + dy * dy;
  let t = ((ball.x - wall.x1) * dx + (ball.y - wall.y1) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));
  const closestX = wall.x1 + t * dx;
  const closestY = wall.y1 + t * dy;
  const ox = ball.x - closestX;
  const oy = ball.y - closestY;
  const distance = Math.hypot(ox, oy);
  if (distance >= ball.radius || distance === 0) return 0;
  const nx = ox / distance;
  const ny = oy / distance;
  ball.x = closestX + nx * ball.radius;
  ball.y = closestY + ny * ball.radius;
  // The surface point under the ball moves with the flipper's rotation.
  const rx = closestX - flipper.pivotX;
  const ry = closestY - flipper.pivotY;
  const surfaceVx = -flipper.angularVelocity * ry;
  const surfaceVy = flipper.angularVelocity * rx;
  const relativeVx = ball.vx - surfaceVx;
  const relativeVy = ball.vy - surfaceVy;
  const into = relativeVx * nx + relativeVy * ny;
  if (into < 0) {
    const bounce = wall.bounce;
    ball.vx = surfaceVx + relativeVx - (1 + bounce) * into * nx;
    ball.vy = surfaceVy + relativeVy - (1 + bounce) * into * ny;
    // A snapping flipper adds its own throw on top of the bounce.
    if (flipper.pressed) {
      ball.vx += surfaceVx * 0.35;
      ball.vy += surfaceVy * 0.35;
    }
    return -into;
  }
  return 0;
}

/** One fixed step of ball motion: gravity, then speed clamp. Collisions are
 *  resolved by the caller, against the table, after this step. */
export function stepBall(ball, dt) {
  ball.vy += GRAVITY * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 9) ball.trail.pop();
}
