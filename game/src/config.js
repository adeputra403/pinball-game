// Lentera Kota — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. The table itself
// lives below the HUD (y 100..684) and above the control strip (y 688..716).

export const FIELD = { width: 1280, height: 720, tableTop: 100, tableBottom: 684 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GRAVITY = 1500;
export const BALL_RADIUS = 14;
export const BALL_MAX_SPEED = 1500;

/** Balls a game starts with; extra balls can raise the count to MAX_BALLS. */
export const BALLS_PER_GAME = 3;
export const MAX_BALLS = 5;
/** Seconds after a launch during which a drain hands the ball back. */
export const BALL_SAVE_SECONDS = 12;

/** Points for each kind of hit. Mission and jackpot points are fixed, never multiplied. */
export const POINTS = {
  bumper: 100,
  slingshot: 50,
  target: 250,
  lane: 500,
  orbit: 750,
  ramp: 1000,
  skillShot: 2500,
  mission1: 5000,
  mission2: 15000,
  jackpotBase: 50000,
  jackpotStep: 25000,
  kotaStretch: 2500,
};

/** Combo: hits chained inside COMBO_WINDOW seconds raise the multiplier. */
export const COMBO = { window: 3, hitsForX2: 5, hitsForX3: 10, hitsForX5: 20 };

/** The twelve lanterns: 3 bumpers + 3 standup targets + 4 rollover lanes + 2 ramp mouths. */
export const LANTERN_COUNT = 12;

/** The three chained missions, in order. */
export const MISSIONS = [
  { name: 'GERBANG KOTA', short: 'MISI 1', goal: 'KOTA + LEN', need: 7, reward: POINTS.mission1 },
  { name: 'ARAK-ARAKAN', short: 'MISI 2', goal: '3 ramp', need: 3, reward: POINTS.mission2 },
  { name: 'SERIBU LENTERA', short: 'MISI 3', goal: '12 lentera', need: 12, reward: POINTS.jackpotBase },
];

/** Nudge: three nudges inside this window tilt the table. */
export const TILT = { nudges: 3, window: 4, frozenSeconds: 5 };

export const PALETTE = {
  backdrop: '#0d0e2a',
  table: '#1a1b4b',
  tableEdge: '#2c2e6b',
  skyTop: '#101130',
  skyBottom: '#241c50',
  rampWood: '#5a3d16',
  rampWoodMid: '#a67c2e',
  lanternRed: '#e53935',
  gold: '#ffc107',
  goldBright: '#ffd54f',
  goldDim: '#8a6d1a',
  lanternOff: '#4a4a58',
  red: '#e53935',
  teal: '#00838f',
  tealBright: '#26c6da',
  river: '#0b5f6b',
  flipper: '#ff6d00',
  flipperTip: '#ffffff',
  ball: '#fff3c4',
  text: '#ffffff',
  textDim: '#b9bce8',
  muted: '#8b93a3',
  panel: '#23245a',
  panelEdge: '#ffc107',
  dmd: '#10112e',
  dmdText: '#ffb300',
  danger: '#ff5252',
  ok: '#69f0ae',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * The display face for titles and banners: a heavy rounded sans, in the
 * Bungee style. No webfont is fetched (the game is offline): this is the
 * locally installed Noto Sans Black/ExtraBold, falling back to the system
 * bold face on a machine without it. Its O is a clean circle, which also
 * ends the lane tiles' "Ö" look.
 */
export const FONT_DISPLAY = '"Noto Sans", system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lentera-kota.best';
