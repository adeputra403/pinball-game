// Lentera Kota — the ball and its collisions: gravity, wall segments, pop
// bumpers, slingshot faces, standup targets and the flippers' rotating
// segments. Rides (ramps and the orbit) are scripted paths, sampled here
// with a Catmull-Rom spline so the ball glides along the curve.

import { BALL_MAX_SPEED, BALL_RADIUS, GRAVITY } from './config.js';

/** A fresh ball, resting where the caller puts it. */
export function createBall(x, y) {
  return {
    x, y, vx: 0, vy: 0, r: BALL_RADIUS,
    trail: [], riding: null, freshLaunch: false, launchPower: 0,
    topGuide: false, guideTimer: 0, saveTimer: 0,
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

function clampSpeed(ball) {
  const speed = ballSpeed(ball);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
}

/** Closest point on segment (x1,y1)-(x2,y2) to (px,py), and its parameter t. */
export function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

/**
 * Push the ball out of a segment and reflect its velocity across the
 * segment's normal. Returns the hit normal, or null when there is no hit.
 */
export function collideSegment(ball, x1, y1, x2, y2, rest) {
  const closest = closestOnSegment(ball.x, ball.y, x1, y1, x2, y2);
  let nx = ball.x - closest.x;
  let ny = ball.y - closest.y;
  const dist = Math.hypot(nx, ny);
  if (dist >= ball.r || dist === 0) return null;
  nx /= dist;
  ny /= dist;
  ball.x = closest.x + nx * ball.r;
  ball.y = closest.y + ny * ball.r;
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    ball.vx -= (1 + rest) * into * nx;
    ball.vy -= (1 + rest) * into * ny;
  }
  return { nx, ny };
}

/** A Catmull-Rom sample of a waypoint path at parameter t (0..1). */
export function samplePath(points, t) {
  const n = points.length;
  if (n === 0) return { x: 0, y: 0 };
  if (n === 1 || t <= 0) return { x: points[0][0], y: points[0][1] };
  if (t >= 1) return { x: points[n - 1][0], y: points[n - 1][1] };
  const seg = Math.min(n - 2, Math.floor(t * (n - 1)));
  const local = t * (n - 1) - seg;
  const p0 = points[Math.max(0, seg - 1)];
  const p1 = points[seg];
  const p2 = points[seg + 1];
  const p3 = points[Math.min(n - 1, seg + 2)];
  const t2 = local * local;
  const t3 = t2 * local;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * local + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * local + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return { x, y };
}

/**
 * One physics step for a free ball: gravity, integration, then the table's
 * walls. Bumper, slingshot, target and flipper hits are reported through the
 * `hits` object the caller reads (the world turns them into score and light).
 */
export function stepBall(ball, dt, table, hits) {
  if (ball.riding) return;
  if (ball.topGuide) {
    // Rolling along the top rail after a launch: no gravity, held to the rail.
    ball.vy = Math.max(-40, Math.min(40, ball.vy));
    ball.y = Math.max(108, Math.min(132, ball.y));
  } else {
    ball.vy += GRAVITY * dt;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  clampSpeed(ball);

  for (const wall of table.walls) {
    collideSegment(ball, wall.x1, wall.y1, wall.x2, wall.y2, wall.rest);
  }
  for (const bumper of table.bumpers) {
    const dx = ball.x - bumper.x;
    const dy = ball.y - bumper.y;
    const dist = Math.hypot(dx, dy);
    const min = ball.r + bumper.r;
    if (dist < min && dist > 0) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = bumper.x + nx * min;
      ball.y = bumper.y + ny * min;
      // A pop bumper throws the ball back hard, with a small seeded wobble
      // so the ball never falls into the same loop twice.
      const kick = table.bumperKick;
      const wobble = (table.random() - 0.5) * 0.5;
      const speed = kick + table.random() * 60;
      ball.vx = nx * speed - ny * wobble * speed * 0.2;
      ball.vy = ny * speed + nx * wobble * speed * 0.2;
      hits.bumper = bumper;
    }
  }
  for (const sling of table.slingshots) {
    for (let i = 0; i < 3; i += 1) {
      const a = sling.points[i];
      const b = sling.points[(i + 1) % 3];
      const hit = collideSegment(ball, a[0], a[1], b[0], b[1], 0.4);
      if (hit) {
        // The slingshot kicks the ball away from its face.
        ball.vx += hit.nx * table.slingKick;
        ball.vy += hit.ny * table.slingKick;
        hits.slingshot = sling;
      }
    }
  }
  for (const target of table.targets) {
    const cx = Math.max(target.x, Math.min(ball.x, target.x + target.w));
    const cy = Math.max(target.y, Math.min(ball.y, target.y + target.h));
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < ball.r) {
      if (dist > 0) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = cx + nx * ball.r;
        ball.y = cy + ny * ball.r;
        const into = ball.vx * nx + ball.vy * ny;
        if (into < 0) {
          ball.vx -= 1.5 * into * nx;
          ball.vy -= 1.5 * into * ny;
        }
      } else {
        ball.vy = -Math.abs(ball.vy) - 120;
      }
      hits.target = target;
    }
  }

  // Remember the trail for the renderer's motion streak.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 8) ball.trail.shift();
}
