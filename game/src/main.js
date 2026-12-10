// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, launch/play, paused and game over.
//
// ?seed=N fixes the random stream. ?shot=cover|multiball|jackpot|mission3 (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?autoplay=1 hands the input to the autopilot,
// which the sim-test drives through window.advanceTime.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAutopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autoplay = params.get('autoplay') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
input.setView(renderer.cssView);
const autopilot = createAutopilot();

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

/** A short JSON summary of the game, for the sim-test and the shot driver to read. */
function renderGameToText() {
  const state = world.state;
  const missions = state.missions.state;
  return JSON.stringify({
    phase: state.phase,
    score: missions.score,
    ballsLeft: state.ballsLeft,
    mission: missions.missionIndex + 1,
    lanterns: state.missions.litLanterns(),
    ramps: state.missions.rampsHit(),
    multiball: missions.multiball,
    elapsed: Math.round(state.elapsed * 10) / 10,
    activeBalls: world.activeBalls(),
    stats: missions.stats,
    balls: state.balls.filter((ball) => ball.active).map((ball) => ({
      x: Math.round(ball.x), y: Math.round(ball.y),
    })),
  });
}

function runShot(name) {
  const scene = stageShot(name, world, input);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  // A resize clears the canvas (setting canvas.width/height resets it), so a
  // viewport change after the two paints would leave a blank screenshot. Repaint
  // the staged scene on every resize; the live game repaints every frame anyway.
  window.addEventListener('resize', paint);
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let paused = false;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let overSaved = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      world.startGame();
      screen = SCREEN_PLAY;
      paused = false;
      overSaved = false;
      announce('Playing. 3 balls. Light the 12 lanterns.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Playing.');
    }
    for (const click of input.takeClicks()) {
      if (screen === SCREEN_TITLE && click.x > 370 && click.x < 910 && click.y > 150 && click.y < 550) {
        world.startGame();
        screen = SCREEN_PLAY;
        overSaved = false;
        announce('Playing. 3 balls. Light the 12 lanterns.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    if (autoplay) autopilot.decide(world, input);
    world.step(STEP, input);
    if (world.state.phase === 'over' && !overSaved) {
      overSaved = true;
      screen = SCREEN_OVER;
      if (world.state.missions.state.score > best) {
        best = world.state.missions.state.score;
        saveBest(best);
      }
      announce('Game over. Score ' + world.state.missions.state.score + '. Best ' + best + '.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (!paused) {
      while (accumulator >= STEP && screen !== SCREEN_TITLE && screen !== SCREEN_OVER) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, paused ? SCREEN_PAUSED : screen, best);
  }

  // Leaving the tab pauses a running game rather than letting balls drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && !paused) {
      paused = true;
      announce('Paused.');
    }
  });

  announce('Lentera Kota. Press Enter or click to start.');
  if (autoplay) {
    // Driven externally through window.advanceTime (sim-test): no live loop, so the
    // world is stepped exactly once per advanceTime call, deterministically.
    return;
  }
  requestAnimationFrame(frame);
}

// Deterministic hooks for the sim-test and the shot driver: advance the game by a
// fixed number of milliseconds (starting it first if it is still on the title screen)
// and read its state back as text.
window.advanceTime = function advanceTime(milliseconds) {
  if (world.state.phase === 'title') world.startGame();
  const steps = Math.max(0, Math.round(milliseconds / 1000 / STEP));
  for (let index = 0; index < steps; index += 1) {
    if (autoplay) autopilot.decide(world, input);
    world.step(STEP, input);
  }
  renderer.draw(world.state, SCREEN_PLAY, readBest());
  return renderGameToText();
};
window.render_game_to_text = renderGameToText;
window.__world = world;

if (shot) runShot(shot);
else runGame();
