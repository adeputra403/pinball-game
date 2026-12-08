// Lentera Kota — every tuning number, colour and score value in one place.
// The table is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels per second squared pulling the ball down. */
export const GRAVITY = 1500;

/** The ball: big on purpose, so it reads at a glance on a 768 px contact sheet. */
export const BALL = { radius: 14, restitution: 0.55, maxSpeed: 1600 };

/** How many balls a game starts with, and the most extra balls can raise it to. */
export const BALLS_PER_GAME = 3;
export const MAX_BALLS = 5;

/** Seconds of ball save after a launch: a drain inside this window returns the ball. */
export const BALL_SAVE_SECONDS = 12;

/** Nudges inside this window count toward a tilt; the tilt then lasts this long. */
export const TILT_WINDOW_SECONDS = 4;
export const TILT_NUDGES = 3;
export const TILT_SECONDS = 5;

/** A scoring hit within this many seconds of the last one extends the combo. */
export const COMBO_WINDOW_SECONDS = 3;

export const SCORE = {
  bumper: 100,
  slingshot: 50,
  target: 250,
  lane: 500,
  orbit: 750,
  ramp: 1000,
  skillShot: 2500,
  missionOne: 5000,
  missionTwo: 15000,
  jackpot: 50000,
  jackpotStep: 25000,
  endOfBallPerLantern: 500,
};

/** The twelve lanterns, in the order they are counted: 3 bumpers, 3 targets,
 *  4 rollover lanes, 2 ramp mouths. The numbers in the title, the HUD and the
 *  submit title all come from this one list. */
export const LANTERN_KINDS = {
  bumper: 'bumper',
  target: 'target',
  lane: 'lane',
  ramp: 'ramp',
};

export const MISSIONS = [
  { lanterns: 4, name: 'Empat Lentera', bonus: SCORE.missionOne, multiplier: 2 },
  { lanterns: 8, name: 'Delapan Lentera', bonus: SCORE.missionTwo, multiplier: 3 },
  { lanterns: 12, name: 'FESTIVAL AGUNG', bonus: SCORE.jackpot, multiplier: 3 },
];

/** Combo hits needed for each multiplier step. */
export const COMBO_STEPS = [
  { hits: 5, multiplier: 2 },
  { hits: 10, multiplier: 3 },
  { hits: 20, multiplier: 5 },
];

/** The plunger power window that lands the skill shot lane. */
export const SKILL_SHOT = { min: 0.6, max: 0.76 };

export const PALETTE = {
  backdrop: '#0b0c2a',
  table: '#1a1b4b',
  tableEdge: '#2e2f6e',
  gold: '#ffc107',
  goldBright: '#ffe082',
  lanternLit: '#ffd54f',
  lanternUnlit: '#4a4a5e',
  river: '#00838f',
  flipper: '#ff6d00',
  flipperTip: '#fff3e0',
  ball: '#fff8e1',
  ballGlow: '#ffd54f',
  drain: '#05051a',
  text: '#f5f0ff',
  muted: '#b9b3e0',
  panel: '#23245c',
  panelEdge: '#ffc107',
  safe: '#69f0ae',
  slingshot: '#7e57c2',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lentera-kota.best';
