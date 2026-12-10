// Lentera Kota — every tuning number, colour and piece of geometry in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. Layout v3 (portrait table): the table stands
// upright in the middle of a landscape canvas, a score panel on the left, a controls panel
// on the right, and NO control bar underneath — nothing may ever cover the flippers or the drain.

export const FIELD = { width: 1280, height: 720 };

// Side panels: left holds score, mission and the 12 lanterns; right holds controls.
export const PANEL_LEFT = { x: 0, width: 296 };
export const PANEL_RIGHT = { x: 984, width: 296 };

// The portrait table: x 304..976 (672 wide), y 8..712. Its interior walls sit 12 px inside.
export const TABLE = { x: 304, y: 8, width: 672, height: 704, left: 316, right: 964, bottom: 704 };
export const TABLE_CENTRE_X = 640;

// The top of the table is a very shallow arch: a circle of radius 1486 centred far below,
// so the arch meets the side walls at y ~ 50 and the plunger lane can send the ball over it.
export const ARCH = { cx: 640, cy: 1500, r: 1486 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const BALL = { radius: 13, maxSpeed: 1500 };
export const GRAVITY = 950;
export const BALLS_PER_GAME = 3;
export const BALL_SAVE_SECONDS = 12;

export const FLIPPER = {
  length: 95,
  restAngle: 0.49, // radians below the horizontal, pointing outward
  activeAngle: -0.49,
  swingSeconds: 0.06, // rest -> active
  returnSeconds: 0.12,
  leftPivot: { x: 612, y: 640 },
  rightPivot: { x: 668, y: 640 },
};

export const PLUNGER = {
  laneLeft: 920, // divider between the playfield and the launch lane
  laneRight: 964,
  ballX: 942,
  ballY: 668,
  chargeRate: 1.2, // power per second while Space is held
  minSpeed: 1150, // a soft launch still climbs the 598 px lane against gravity
  maxSpeed: 1750,
  skillLow: 0.6, // launch-power window that earns the skill shot
  skillHigh: 0.78,
  exitY: 70, // the ball leaves the lane at the top and arcs into the lanes
};

export const BUMPERS = [
  { id: 'bumper-red', x: 470, y: 270, r: 28, colour: '#e53935', points: 100 },
  { id: 'bumper-gold', x: 640, y: 235, r: 28, colour: '#ffb300', points: 100 },
  { id: 'bumper-teal', x: 810, y: 270, r: 28, colour: '#00acc1', points: 100 },
];

// Four rollover lanes across the top of the table, spelling K-O-T-A. Dividers are short
// vertical wall segments; a lane lights when the ball drops through it moving downwards.
export const LANES = [
  { id: 'lane-k', letter: 'K', x0: 360, x1: 470, points: 500 },
  { id: 'lane-o', letter: 'O', x0: 470, x1: 580, points: 500 },
  { id: 'lane-t', letter: 'T', x0: 580, x1: 690, points: 500 },
  { id: 'lane-a', letter: 'A', x0: 690, x1: 800, points: 500 },
];
export const LANE_TOP = 150;
export const LANE_BOTTOM = 220;

// Three standup targets in a row, spelling L-E-N. They sit ABOVE the Sungai ramp
// mouth on purpose: a ball dropping from the bumpers meets the targets before it can
// be caught by the ramp below them.
export const TARGETS = [
  { id: 'target-l', letter: 'L', x: 520, y: 440, w: 56, h: 38, points: 250 },
  { id: 'target-e', letter: 'E', x: 640, y: 440, w: 56, h: 38, points: 250 },
  { id: 'target-n', letter: 'N', x: 760, y: 440, w: 56, h: 38, points: 250 },
];

// The three ramps. Jembatan (left) and Menara (right) mouths are lanterns; Sungai (centre)
// is a twin-rail ramp, not a lantern — the 12 lanterns are 3 bumpers + 3 targets + 4 lanes
// + 2 ramp mouths. A ball that enters a mouth fast enough rides the rails to the top and
// comes out towards the opposite flipper (a pass shot); a slow ball just rolls past the gate.
export const RAMPS = [
  {
    id: 'ramp-jembatan', name: 'JEMBATAN', lantern: true, mouth: { x: 375, y: 395, r: 42 },
    path: [{ x: 375, y: 395 }, { x: 330, y: 230 }, { x: 450, y: 165 }, { x: 700, y: 155 }],
    exitVelocity: { x: 500, y: 260 }, points: 1000,
  },
  {
    id: 'ramp-menara', name: 'MENARA', lantern: true, mouth: { x: 905, y: 395, r: 42 },
    path: [{ x: 905, y: 395 }, { x: 950, y: 230 }, { x: 830, y: 165 }, { x: 580, y: 155 }],
    exitVelocity: { x: -500, y: 260 }, points: 1000,
  },
  {
    id: 'ramp-sungai', name: 'SUNGAI', lantern: false, mouth: { x: 640, y: 510, r: 42 },
    path: [{ x: 640, y: 510 }, { x: 700, y: 360 }, { x: 700, y: 220 }, { x: 640, y: 180 }],
    exitVelocity: { x: -350, y: 100 }, points: 1000,
  },
];
export const RAMP_MIN_SPEED = 220;
export const RAMP_RIDE_SECONDS = 0.8;

// Slingshots: triangles above the flippers; the long face kicks the ball back up.
export const SLINGSHOTS = [
  { id: 'sling-left', face: [{ x: 455, y: 540 }, { x: 560, y: 580 }], kick: { x: 0.36, y: -0.93 }, points: 50 },
  { id: 'sling-right', face: [{ x: 825, y: 540 }, { x: 720, y: 580 }], kick: { x: -0.36, y: -0.93 }, points: 50 },
];

// Inlane / outlane dividers and rollover zones, one pair per side. Lighting both inlanes
// earns an extra ball; the outlane is the risky outer channel down to the drain.
export const LANE_DIVIDERS = [
  { x: 395, y0: 490, y1: 655 },
  { x: 885, y0: 490, y1: 655 },
];
export const INLANES = [
  { id: 'inlane-left', x0: 395, x1: 465, y0: 480, y1: 580, points: 100 },
  { id: 'inlane-right', x0: 815, x1: 885, y0: 480, y1: 580, points: 100 },
];
export const OUTLANES = [
  { id: 'outlane-left', x0: 322, x1: 390, y0: 500, y1: 560 },
  { id: 'outlane-right', x0: 890, x1: 918, y0: 500, y1: 560 },
];

export const DRAIN = { x0: 596, x1: 684, y: 692 };
export const SKILL_SHOT_POINTS = 2500;

export const MISSIONS = [
  { id: 1, name: 'GERBANG KOTA', goal: 'Nyalakan KOTA + LEN', total: 7, reward: 5000, multiplier: 2 },
  { id: 2, name: 'ARAK-ARAKAN', goal: 'Lewati 3 ramp', total: 3, reward: 15000, multiplier: 3 },
  { id: 3, name: 'SERIBU LENTERA', goal: 'Nyalakan 12 lentera', total: 12, reward: 50000, multiplier: 3 },
];
export const JACKPOT_BASE = 50000;
export const JACKPOT_STEP = 25000;
export const LANTERN_TOTAL = 12;

export const COMBO_WINDOW = 3; // seconds between hits before the combo resets
export const COMBO_STEPS = [
  { hits: 5, multiplier: 2 },
  { hits: 10, multiplier: 3 },
  { hits: 20, multiplier: 5 },
];

export const NUDGE = { maxInWindow: 3, windowSeconds: 4, tiltSeconds: 5, impulse: 130 };

export const PALETTE = {
  backdrop: '#0d0f24',
  panel: '#171a38',
  panelEdge: '#2c3060',
  panelText: '#e8e4d8',
  muted: '#9a94b8',
  tableTop: '#23265e',
  tableBottom: '#1a1d4b',
  tableEdge: '#ffc107',
  wall: '#3a3f7d',
  gold: '#ffc107',
  goldBright: '#ffd54f',
  red: '#e53935',
  teal: '#00acc1',
  flipper: '#ff6d00',
  flipperTip: '#fff3e0',
  ball: '#fff8e1',
  ballGlow: '#ffca28',
  text: '#f5f1e6',
  danger: '#ff5252',
  green: '#66bb6a',
  duskSky: '#3d2b52',
  duskTable: '#4a2c4f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Noto Sans", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lentera-kota.best';
