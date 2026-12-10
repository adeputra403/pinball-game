// Ball physics: gravity, circle-vs-segment and circle-vs-circle collisions, and the
// ramp ride. Everything here is deterministic — no Math.random, no Date.now — and runs
// in fixed steps, so one seed always replays the same game.
import { BALL, GRAVITY, RAMP_RIDE_SECONDS } from './config.js';

export function createBall(x, y) {
  return {
    x, y, vx: 0, vy: 0, r: BALL.radius, active: true,
    onRamp: null, rampT: 0, trail: [],
  };
}

function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
}

/** Integrate gravity and motion for one substep, and remember the trail for the render. */
export function integrateBall(ball, dt) {
  ball.vy += GRAVITY * dt;
  clampSpeed(ball);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 8) ball.trail.shift();
}

/** Closest point on the segment a-b to the point p. */
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + dx * t, y: ay + dy * t };
}

/**
 * Push the ball out of a wall segment and reflect the velocity component that points
 * into the wall. Returns true when a collision happened. `surfaceVelocity` lets a
 * moving flipper hand the ball its own speed at the contact point.
 */
export function collideSegment(ball, ax, ay, bx, by, restitution, surfaceVelocity) {
  const closest = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  let nx = ball.x - closest.x;
  let ny = ball.y - closest.y;
  const dist = Math.hypot(nx, ny);
  if (dist >= ball.r || dist === 0) return false;
  nx /= dist;
  ny /= dist;
  ball.x = closest.x + nx * ball.r;
  ball.y = closest.y + ny * ball.r;
  const svx = surfaceVelocity ? surfaceVelocity.x : 0;
  const svy = surfaceVelocity ? surfaceVelocity.y : 0;
  const relVx = ball.vx - svx;
  const relVy = ball.vy - svy;
  const into = relVx * nx + relVy * ny;
  if (into < 0) {
    ball.vx -= (1 + restitution) * into * nx;
    ball.vy -= (1 + restitution) * into * ny;
  }
  return true;
}

/**
 * Bounce the ball off a circular bumper. The bumper adds speed along its normal, so a
 * hit always sends the ball away with energy — the table never goes dead around bumpers.
 */
export function collideCircle(ball, cx, cy, r, restitution, extraSpeed) {
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  const dist = Math.hypot(nx, ny);
  const minDist = r + ball.r;
  if (dist >= minDist || dist === 0) return false;
  nx /= dist;
  ny /= dist;
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    ball.vx -= (1 + restitution) * into * nx;
    ball.vy -= (1 + restitution) * into * ny;
  }
  ball.vx += nx * extraSpeed;
  ball.vy += ny * extraSpeed;
  clampSpeed(ball);
  return true;
}

/** A point on a cubic Bezier curve — the path a ball rides when it takes a ramp. */
export function cubicPoint(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}

/**
 * Advance a ball that is riding a ramp. While riding, the ball ignores gravity and
 * collisions and simply follows the rails; at the end it is released with the ramp's
 * exit velocity towards the opposite flipper. Returns true when the ride is finished.
 */
export function updateRampRide(ball, ramp, dt) {
  ball.rampT += dt / RAMP_RIDE_SECONDS;
  if (ball.rampT >= 1) {
    const end = ramp.path[ramp.path.length - 1];
    ball.x = end.x;
    ball.y = end.y;
    ball.vx = ramp.exitVelocity.x;
    ball.vy = ramp.exitVelocity.y;
    ball.onRamp = null;
    ball.rampT = 0;
    return true;
  }
  const point = cubicPoint(ramp.path[0], ramp.path[1], ramp.path[2], ramp.path[3], ball.rampT);
  ball.x = point.x;
  ball.y = point.y;
  ball.vx = 0;
  ball.vy = 0;
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 8) ball.trail.shift();
  return false;
}
