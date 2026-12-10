// The table: every wall segment and every scoring element, with its runtime state.
// Geometry comes from config.js; this module builds the collision segments (the shallow
// top arch is sampled into short straight pieces) and the live element objects the
// missions and the renderer read.
import {
  ARCH, BUMPERS, INLANES, LANES, LANE_DIVIDERS, LANE_TOP, LANE_BOTTOM, OUTLANES,
  PLUNGER, RAMPS, SLINGSHOTS, TABLE, TARGETS,
} from './config.js';

function archPoint(x) {
  const dx = x - ARCH.cx;
  return { x, y: ARCH.cy - Math.sqrt(ARCH.r * ARCH.r - dx * dx) };
}

export function createTable() {
  const walls = [];

  // The shallow top arch, sampled into 28 short segments from the left wall to the right.
  const archSteps = 28;
  let previous = archPoint(TABLE.left);
  for (let step = 1; step <= archSteps; step += 1) {
    const x = TABLE.left + ((TABLE.right - TABLE.left) * step) / archSteps;
    const point = archPoint(x);
    walls.push({ ax: previous.x, ay: previous.y, bx: point.x, by: point.y, restitution: 0.45 });
    previous = point;
  }

  // Side walls, guide walls that feed the flippers, and the floor — with the drain gap
  // in the middle and the outlane slots open at the sides, so an outlane ball drains.
  walls.push({ ax: TABLE.left, ay: 50, bx: TABLE.left, by: 610, restitution: 0.45 });
  walls.push({ ax: TABLE.right, ay: 50, bx: TABLE.right, by: 610, restitution: 0.45 });
  walls.push({ ax: 395, ay: 655, bx: 540, by: 678, restitution: 0.45 }); // left guide
  walls.push({ ax: 885, ay: 655, bx: 740, by: 678, restitution: 0.45 }); // right guide
  walls.push({ ax: 420, ay: TABLE.bottom, bx: 600, by: TABLE.bottom, restitution: 0.45 });
  walls.push({ ax: 680, ay: TABLE.bottom, bx: 860, by: TABLE.bottom, restitution: 0.45 });
  walls.push({ ax: 925, ay: 700, bx: TABLE.right, by: 700, restitution: 0.45 }); // plunger floor

  // The plunger lane divider: a full-height wall from the top of the lane to its floor.
  walls.push({ ax: PLUNGER.laneLeft, ay: 60, bx: PLUNGER.laneLeft, by: TABLE.bottom, restitution: 0.45 });

  // KOTA lane dividers.
  for (const x of [360, 470, 580, 690, 800]) {
    walls.push({ ax: x, ay: LANE_TOP, bx: x, by: LANE_BOTTOM, restitution: 0.3 });
  }

  // Inlane / outlane dividers.
  for (const divider of LANE_DIVIDERS) {
    walls.push({ ax: divider.x, ay: divider.y0, bx: divider.x, by: divider.y1, restitution: 0.45 });
  }

  const bumpers = BUMPERS.map((b) => ({ ...b, lit: false, flash: 0 }));
  const lanes = LANES.map((lane) => ({ ...lane, lit: false, armed: true }));
  const targets = TARGETS.map((target) => ({ ...target, lit: false, cooldown: 0 }));
  const ramps = RAMPS.map((ramp) => ({ ...ramp, hit: false, flash: 0 }));
  const slingshots = SLINGSHOTS.map((sling) => ({ ...sling, flash: 0, cooldown: 0 }));
  const inlanes = INLANES.map((lane) => ({ ...lane, lit: false, armed: true }));
  const outlanes = OUTLANES.map((lane) => ({ ...lane, armed: true }));

  return { walls, bumpers, lanes, targets, ramps, slingshots, inlanes, outlanes };
}

/** The lane whose x-range holds the ball while it drops through the lane row, if any. */
export function laneUnderBall(table, ball) {
  if (ball.y < LANE_TOP || ball.y > LANE_BOTTOM || ball.vy <= 0) return null;
  for (const lane of table.lanes) {
    if (ball.x >= lane.x0 && ball.x < lane.x1) return lane;
  }
  return null;
}

/** The inlane or outlane zone the ball is dropping through, if any. */
export function sideLaneUnderBall(table, ball) {
  if (ball.vy <= 0) return null;
  for (const lane of table.inlanes) {
    if (ball.x >= lane.x0 && ball.x < lane.x1 && ball.y >= lane.y0 && ball.y <= lane.y1) return { kind: 'inlane', lane };
  }
  for (const lane of table.outlanes) {
    if (ball.x >= lane.x0 && ball.x < lane.x1 && ball.y >= lane.y0 && ball.y <= lane.y1) return { kind: 'outlane', lane };
  }
  return null;
}

/** The ramp mouth the ball is entering fast enough to ride, if any. */
export function rampMouthUnderBall(table, ball, minSpeed) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < minSpeed || ball.x > PLUNGER.laneLeft) return null;
  for (const ramp of table.ramps) {
    const dx = ball.x - ramp.mouth.x;
    const dy = ball.y - ramp.mouth.y;
    if (dx * dx + dy * dy < ramp.mouth.r * ramp.mouth.r) return ramp;
  }
  return null;
}
