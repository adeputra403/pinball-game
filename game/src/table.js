// Lentera Kota — the table layout: every wall, bumper, ramp, lane, target,
// slingshot, inlane and outlane, with the numbers the physics and the renderer
// both read. The table is landscape (1280x720): the ball still falls down,
// the flippers sit at the bottom centre, the drain between them.
import { makeCircle, makeWall } from './physics.js';
import { LANTERN_KINDS } from './config.js';

/** The three pop bumpers, upper left, each one a lantern. The gold bumper sits
 *  under the K lane's exit, so a ball dropping through the top deck meets it. */
export const BUMPERS = [
  { id: 'bumper-red', kind: LANTERN_KINDS.bumper, label: 'Merah', x: 280, y: 252, radius: 27, color: '#e53935', flash: 0 },
  { id: 'bumper-gold', kind: LANTERN_KINDS.bumper, label: 'Emas', x: 400, y: 216, radius: 27, color: '#ffb300', flash: 0 },
  { id: 'bumper-teal', kind: LANTERN_KINDS.bumper, label: 'Teal', x: 400, y: 300, radius: 27, color: '#00838f', flash: 0 },
];

/** The three standup targets spelling L-E-N across the middle of the table. */
export const TARGETS = [
  { id: 'target-l', kind: LANTERN_KINDS.target, label: 'L', x: 560, y: 372, width: 30, height: 66, flash: 0 },
  { id: 'target-e', kind: LANTERN_KINDS.target, label: 'E', x: 640, y: 372, width: 30, height: 66, flash: 0 },
  { id: 'target-n', kind: LANTERN_KINDS.target, label: 'N', x: 760, y: 372, width: 30, height: 66, flash: 0 },
];

/** The four rollover lanes spelling K-O-T-A across the top deck. */
export const LANES = [
  { id: 'lane-k', kind: LANTERN_KINDS.lane, label: 'K', x1: 400, x2: 455, chime: 523 },
  { id: 'lane-o', kind: LANTERN_KINDS.lane, label: 'O', x1: 480, x2: 535, chime: 587 },
  { id: 'lane-t', kind: LANTERN_KINDS.lane, label: 'T', x1: 550, x2: 625, chime: 659 },
  { id: 'lane-a', kind: LANTERN_KINDS.lane, label: 'A', x1: 640, x2: 695, chime: 784 },
];

/**
 * A ramp is a one-way curved ride: the ball enters the mouth fast enough, is
 * carried along the curve, and comes out at the top over the opposite flipper
 * (a pass shot). The mouth is wide — at least twice the ball — so a good shot
 * is rewarded instead of punished. Sungai, the middle ramp, is the orbit loop
 * itself and lights no lantern; Jembatan and Menara each light one.
 */
export const RAMPS = [
  {
    id: 'ramp-jembatan', kind: LANTERN_KINDS.ramp, name: 'Jembatan', lantern: true,
    mouth: { x: 215, y: 478, radius: 42 }, minSpeed: 450, cooldown: 0,
    curve: { x1: 215, y1: 478, cx1: 130, cy1: 330, cx2: 420, cy2: 150, x2: 1010, y2: 238 },
    exit: { x: 1010, y: 238, vx: 260, vy: 320 },
  },
  {
    id: 'ramp-menara', kind: LANTERN_KINDS.ramp, name: 'Menara', lantern: true,
    mouth: { x: 1065, y: 478, radius: 42 }, minSpeed: 450, cooldown: 0,
    curve: { x1: 1065, y1: 478, cx1: 1150, cy1: 330, cx2: 860, cy2: 150, x2: 270, y2: 238 },
    exit: { x: 270, y: 238, vx: -260, vy: 320 },
  },
  {
    id: 'ramp-sungai', kind: LANTERN_KINDS.ramp, name: 'Sungai', lantern: false,
    mouth: { x: 1220, y: 128, radius: 40 }, minSpeed: 500, cooldown: 0,
    curve: { x1: 1220, y1: 128, cx1: 1180, cy1: 88, cx2: 300, cy2: 88, x2: 150, y2: 118 },
    exit: { x: 150, y: 118, vx: 380, vy: 60 },
  },
];

/** The two slingshots above the flippers: a kick, a flash, fifty points. */
export const SLINGSHOTS = [
  {
    id: 'sling-left', points: 50, flash: 0,
    face: { x1: 428, y1: 522, x2: 508, y2: 566 },
    body: [[428, 522], [508, 566], [424, 602]],
  },
  {
    id: 'sling-right', points: 50, flash: 0,
    face: { x1: 852, y1: 522, x2: 772, y2: 566 },
    body: [[852, 522], [772, 566], [856, 602]],
  },
];

/** The plunger lane on the right edge, and the skill-shot lane up top. */
export const PLUNGER = {
  laneX: 1220, wallX: 1196, restY: 656, topY: 128,
  skillLane: { x1: 600, x2: 680, y: 96 },
};

/** The drain gap between the flipper tips, and the outlane corners. */
export const DRAIN = { x1: 600, x2: 680, y: 700 };

/** The flippers' pivots, lengths and angles (radians, screen coordinates).
 *  The rest angle matches the lower slope's angle, so the ball rolls from the
 *  slope onto the flipper with no corner to sit in. */
export const FLIPPER_DEFS = {
  left: { pivotX: 500, pivotY: 640, length: 110, rest: 0.09, active: -0.88 },
  right: { pivotX: 780, pivotY: 640, length: 110, rest: Math.PI - 0.09, active: Math.PI + 0.88 },
};

/**
 * The walls: the outer boundary, the lane deck across the top, the two lower
 * slopes that feed the flippers, the bottom apron with its drain gap, the
 * plunger lane wall, and the inlane/outlane dividers.
 */
export function buildWalls() {
  const walls = [];
  const add = (x1, y1, x2, y2, bounce) => walls.push(makeWall(x1, y1, x2, y2, bounce));
  // Outer boundary (top, left, right above the plunger wall).
  add(36, 76, 1196, 76, 0.4);
  add(36, 76, 36, 600, 0.4);
  // Plunger lane wall: the lane is the channel between this and the right edge.
  add(1196, 120, 1196, 600, 0.4);
  // Lower slopes feeding the flippers. Each slope runs past its flipper's
  // pivot and onto the flipper itself, so the ball rolls from the slope onto
  // the flipper with no corner to sit in.
  add(36, 600, 520, 644, 0.35);
  add(1196, 600, 760, 644, 0.35);
  // Bottom apron, sloping gently toward the drain gap in the middle.
  add(36, 684, 600, 710, 0.3);
  add(1244, 684, 680, 710, 0.3);
  add(1244, 76, 1244, 684, 0.4);
  // The lane deck across the top: four gaps (K O T A) between the posts.
  add(100, 166, 400, 171, 0.4);
  add(455, 172, 480, 172, 0.4);
  add(535, 173, 550, 173, 0.4);
  add(625, 174, 640, 174, 0.4);
  add(695, 175, 1180, 182, 0.4);
  // Inlane / outlane dividers, left and right. The inlane dividers end well
  // above the lower slope, so a slow ball can never balance on their tip.
  add(150, 480, 150, 580, 0.4);
  add(240, 520, 240, 560, 0.4);
  add(1130, 480, 1130, 580, 0.4);
  add(1040, 520, 1040, 560, 0.4);
  return walls;
}

/** Small round posts that shape the ball's path: lane-deck posts, two guides,
 *  and a centre post above the targets that splits the ball left and right. */
export function buildPosts() {
  const posts = [];
  // No posts on the lane deck itself: a post sitting on the deck surface
  // blocks the ball rolling along it, so the ball could never reach the
  // farther K-O-T-A gaps (it bounced off the O post back into the O lane).
  posts.push(makeCircle(100, 168, 9, 0.5));
  posts.push(makeCircle(1180, 182, 9, 0.5));
  posts.push(makeCircle(330, 430, 10, 0.55));
  posts.push(makeCircle(950, 430, 10, 0.55));
  posts.push(makeCircle(640, 258, 11, 0.6));
  return posts;
}

/** The twelve lanterns, one per scoring feature, in counting order. */
export function buildLanterns() {
  const lanterns = [];
  for (const bumper of BUMPERS) {
    lanterns.push({ id: bumper.id, kind: LANTERN_KINDS.bumper, label: bumper.label, x: bumper.x, y: bumper.y, lit: false, feature: bumper });
  }
  for (const target of TARGETS) {
    lanterns.push({ id: target.id, kind: LANTERN_KINDS.target, label: target.label, x: target.x, y: target.y, lit: false, feature: target });
  }
  for (const lane of LANES) {
    const x = (lane.x1 + lane.x2) / 2;
    lanterns.push({ id: lane.id, kind: LANTERN_KINDS.lane, label: lane.label, x, y: 186, lit: false, feature: lane });
  }
  for (const ramp of RAMPS) {
    if (!ramp.lantern) continue;
    lanterns.push({ id: ramp.id, kind: LANTERN_KINDS.ramp, label: ramp.name, x: ramp.mouth.x, y: ramp.mouth.y, lit: false, feature: ramp });
  }
  return lanterns;
}

/** The inlane and outlane sensor zones, left and right. The inlane is the
 *  channel between the outlane divider and the slingshot, down the lower
 *  slope to the flipper; the outlane is the narrow outer channel along the
 *  wall. Wide side-descent zones lit the inlane on every fall, so the zone
 *  is the channel itself, not the whole side of the table. */
export const LANES_RETURN = {
  inlaneLeft: { x1: 160, y1: 540, x2: 420, y2: 630 },
  outlaneLeft: { x1: 40, y1: 480, x2: 150, y2: 600 },
  inlaneRight: { x1: 860, y1: 540, x2: 1120, y2: 630 },
  outlaneRight: { x1: 1130, y1: 480, x2: 1192, y2: 600 },
};

/** Point on a cubic bezier at parameter t, for the ramp rides. */
export function bezierPoint(curve, t) {
  const u = 1 - t;
  return {
    x: u * u * u * curve.x1 + 3 * u * u * t * curve.cx1 + 3 * u * t * t * curve.cx2 + t * t * t * curve.x2,
    y: u * u * u * curve.y1 + 3 * u * u * t * curve.cy1 + 3 * u * t * t * curve.cy2 + t * t * t * curve.y2,
  };
}

/** The ball's resting spot in the plunger lane. */
export function plungerRest() {
  return { x: PLUNGER.laneX, y: PLUNGER.restY };
}
