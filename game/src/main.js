// Lentera Kota — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the random pattern. ?shot=cover|multiball|title|final (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
//
// The test hooks prove the state inside matches what the screenshots show:
// window.advanceTime(ms) steps the game deterministically, and
// window.render_game_to_text returns the state as JSON. window.__game
// carries simulate() (the autopilot plays a whole game headlessly) and
// testAudio() (every sound function once, plus the mute toggle).
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { autopilotStep, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, seed);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, () => world.audio.unlock());
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const snapshot = input.takeSnapshot();
    if (snapshot.mute) world.audio.toggleMute();
    const screen = world.state.screen;
    if (snapshot.confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      world.startGame();
      announce('Playing. Three balls. Light twelve lanterns.');
    } else if (snapshot.pause && screen === SCREEN_PLAY) {
      world.state.screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if ((snapshot.pause || snapshot.confirm) && screen === SCREEN_PAUSED) {
      world.state.screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (snapshot.pause && screen === SCREEN_OVER) {
      world.reset();
      announce('Lentera Kota. Press Space or click to start.');
    }
    // One-shot presses are consumed once per frame, not once per step.
    while (accumulator >= STEP) {
      world.step(STEP, snapshot);
      snapshot.nudge = false;
      snapshot.plungerReleased = false;
      accumulator -= STEP;
    }
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    renderer.draw(world, world.state.screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ball drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.screen === SCREEN_PLAY) {
      world.state.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lentera Kota. Press Space or click to start.');
  requestAnimationFrame(frame);
}

/** A short JSON summary of the game state, for tests and the shot driver. */
function renderGameToText() {
  const st = world.state;
  return JSON.stringify({
    score: st.score,
    ballsLeft: st.ballsLeft,
    ballsInPlay: st.balls.length,
    mission: st.screen === SCREEN_PLAY ? world.missions.state.mission + 1 : 0,
    lanternsLit: world.missions.lanternsLit(),
    multiplier: world.missions.multiplier(),
    screen: st.screen,
    stats: st.stats,
  });
}

if (shot) runShot(shot);
else runGame();

window.__game = {
  world,
  seed,
  /** Play a whole game headlessly with the autopilot; returns the outcome. */
  simulate(seconds, pilot) {
    world.reset();
    world.startGame();
    const random = createRandom((seed ^ 0x5f3759df) >>> 0);
    const memory = { leftHold: 0, rightHold: 0, leftCool: 0, rightCool: 0, charging: false };
    const steps = Math.floor(seconds / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (world.state.screen === SCREEN_OVER) break;
      world.step(STEP, autopilotStep(world, pilot, random, memory));
    }
    const st = world.state;
    return {
      score: st.score,
      lanternsLit: world.missions.lanternsLit(),
      mission: world.missions.state.mission + 1,
      multiplier: world.missions.multiplier(),
      jackpotsWon: st.stats.jackpots,
      extraBallsWon: st.stats.extraBalls,
      ballsLeft: st.ballsLeft,
      screen: st.screen,
      stats: st.stats,
    };
  },
  /** Every sound function once, plus the mute toggle. */
  testAudio() {
    return world.audio.testAll();
  },
  /** Step the live game forward by milliseconds, deterministically. */
  advanceTime(ms) {
    const steps = Math.round(ms / 1000 / STEP);
    for (let i = 0; i < steps; i += 1) {
      world.step(STEP, {
        left: false, right: false, plungerHeld: false, plungerReleased: false,
        nudge: false, confirm: false, pause: false, mute: false,
      });
    }
    return renderGameToText();
  },
  render_game_to_text: renderGameToText,
};
