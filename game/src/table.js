// Lentera Kota — the table layout: every wall, bumper, target, lane, ramp,
// orbit, slingshot, flipper, drain and plunger, in logical 1280x720 pixels.
// The table lives below the HUD (y 100..684) and above the control strip.
// All twelve lanterns are table elements: 3 bumpers + 3 standup targets +
// 4 rollover lanes + 2 ramp mouths. The Sungai orbit is a ramp, not a lantern.

export const WALLS = [
  // Outer frame.
  { x1: 8, y1: 100, x2: 1272, y2: 100, rest: 0.3 }, // top
  { x1: 8, y1: 100, x2: 8, y2: 660, rest: 0.3 }, // left
  { x1: 1272, y1: 100, x2: 1272, y2: 660, rest: 0.3 }, // right
  // Plunger lane (far right): the ball launches up it, then rolls along the
  // top rail into the lanes. The lane's left wall starts at y 150 so the
  // ball can leave through the gap above it.
  { x1: 1216, y1: 150, x2: 1216, y2: 660, rest: 0.3 },
  { x1: 1216, y1: 659, x2: 1272, y2: 659, rest: 0.4 }, // plunger floor
  // Return guides above the flippers: a shallow upper funnel, then a steep
  // lower run that drops the ball onto the flipper's outer half with speed,
  // so it never rests in the pocket by the pivot.
  { x1: 140, y1: 570, x2: 420, y2: 600, rest: 0.05 }, // left guide upper
  { x1: 420, y1: 600, x2: 545, y2: 648, rest: 0.05 }, // left guide lower
  { x1: 1140, y1: 570, x2: 860, y2: 600, rest: 0.05 }, // right guide upper
  { x1: 860, y1: 600, x2: 735, y2: 648, rest: 0.05 }, // right guide lower
  // Bottom gutters: an outlane ball rolls along one of these into the drain.
  { x1: 8, y1: 655, x2: 545, y2: 705, rest: 0.05 }, // left bottom
  { x1: 1272, y1: 655, x2: 720, y2: 705, rest: 0.05 }, // right bottom
];

/** The three pop bumpers, upper left — each one is a lantern. */
export const BUMPERS = [
  { id: 'bumper-red', x: 230, y: 235, r: 30, color: '#e53935', name: 'Merah' },
  { id: 'bumper-gold', x: 350, y: 200, r: 30, color: '#ffc107', name: 'Emas' },
  { id: 'bumper-teal', x: 345, y: 310, r: 30, color: '#00838f', name: 'Teal' },
];

/** The three standup targets spelling L-E-N — each one is a lantern. */
export const TARGETS = [
  { id: 'target-l', letter: 'L', x: 560, y: 270, w: 36, h: 70 },
  { id: 'target-e', letter: 'E', x: 640, y: 270, w: 36, h: 70 },
  { id: 'target-n', letter: 'N', x: 720, y: 270, w: 36, h: 70 },
];

/** The four rollover lanes spelling K-O-T-A — each one is a lantern. */
export const LANES = [
  { id: 'lane-k', letter: 'K', x: 464, y: 128, w: 72, h: 44 },
  { id: 'lane-o', letter: 'O', x: 554, y: 128, w: 72, h: 44 },
  { id: 'lane-t', letter: 'T', x: 644, y: 128, w: 72, h: 44 },
  { id: 'lane-a', letter: 'A', x: 734, y: 128, w: 72, h: 44 },
];

/**
 * A ramp mouth: the ball enters the circle fast enough and rides the curved
 * path to the exit, a pass shot to the opposite flipper. Jembatan and Menara
 * are lanterns; the Sungai orbit is a ramp but not a lantern.
 */
export const RAMPS = [
  {
    id: 'ramp-jembatan', name: 'Jembatan', lantern: true,
    mouth: { x: 200, y: 420, r: 55 }, minSpeed: 150,
    path: [[140, 420], [95, 320], [105, 170], [300, 115], [700, 108], [1000, 130], [1050, 175]],
    duration: 0.85, exitVx: -70, exitVy: 320,
  },
  {
    id: 'ramp-menara', name: 'Menara', lantern: true,
    mouth: { x: 1080, y: 420, r: 55 }, minSpeed: 150,
    path: [[1140, 420], [1185, 320], [1175, 170], [980, 115], [580, 108], [280, 130], [230, 175]],
    duration: 0.85, exitVx: 70, exitVy: 320,
  },
];

/** The Sungai orbit: a loop around the table's edge, entered at the top moving left. */
export const ORBIT = {
  id: 'orbit-sungai', name: 'Sungai',
  gate: { x: 800, y: 100, w: 350, h: 50 }, minVx: -300,
  path: [[1000, 125], [700, 102], [400, 102], [160, 140], [62, 300], [62, 500], [150, 600], [350, 640], [600, 652], [850, 640], [780, 610], [700, 590]],
  duration: 1.5, exitVx: -100, exitVy: -100,
};

/** The two slingshot triangles above the flippers. */
export const SLINGSHOTS = [
  { id: 'sling-left', points: [[450, 485], [545, 565], [450, 565]] },
  { id: 'sling-right', points: [[830, 485], [735, 565], [830, 565]] },
];

/** Inlane zones: a ball dropping through one lights its lamp; both lit is an extra ball. */
export const INLANES = [
  { id: 'inlane-left', x: 150, y: 520, w: 80, h: 80 },
  { id: 'inlane-right', x: 1050, y: 520, w: 80, h: 80 },
];

/** Outlane zones: a ball dropping through one is on its way to the drain. */
export const OUTLANES = [
  { id: 'outlane-left', x: 16, y: 520, w: 104, h: 120 },
  { id: 'outlane-right', x: 1160, y: 520, w: 56, h: 120 },
];

/** The two flippers, bright orange, in the middle of the bottom. */
export const FLIPPERS = {
  left: { pivotX: 500, pivotY: 640, length: 120, restAngle: Math.PI / 6, activeAngle: -0.14 },
  right: { pivotX: 780, pivotY: 640, length: 120, restAngle: Math.PI - Math.PI / 6, activeAngle: Math.PI + 0.14 },
};

/** The drain: the gap between the flipper tips, at the bottom. */
export const DRAIN = { x: 540, y: 702, w: 185, h: 18 };

/** The plunger lane and where a fresh ball rests in it. */
export const PLUNGER = {
  lane: { x: 1216, y: 100, w: 56, h: 560 },
  restX: 1240, restY: 645,
  /** The top rail a launched ball rolls along into the lanes. */
  rail: { x: 860, y: 135 },
};

/** The twelve lanterns, in the order the multiball shot lights them. */
export const LANTERNS = [
  { id: 'bumper-red', label: 'Bumper Merah' },
  { id: 'bumper-gold', label: 'Bumper Emas' },
  { id: 'bumper-teal', label: 'Bumper Teal' },
  { id: 'target-l', label: 'Target L' },
  { id: 'target-e', label: 'Target E' },
  { id: 'target-n', label: 'Target N' },
  { id: 'lane-k', label: 'Lane K' },
  { id: 'lane-o', label: 'Lane O' },
  { id: 'lane-t', label: 'Lane T' },
  { id: 'lane-a', label: 'Lane A' },
  { id: 'ramp-jembatan', label: 'Ramp Jembatan' },
  { id: 'ramp-menara', label: 'Ramp Menara' },
];

/** Which lanterns each mission needs. */
export const MISSION_LANTERNS = {
  kota: ['lane-k', 'lane-o', 'lane-t', 'lane-a'],
  len: ['target-l', 'target-e', 'target-n'],
};
