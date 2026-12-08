// Lentera Kota — the screenshot scenes behind ?shot=cover|multiball|title|final.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (flip when a falling ball reaches a flipper, charge the
// plunger to a chosen power, aim flat for a ramp and steep for the middle),
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { EVENT_JACKPOT, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createRandom } from './random.js';

const COVER_SECONDS = 40;
const MULTIBALL_LIMIT_SECONDS = 600;
const FINAL_LIMIT_SECONDS = 600;

/**
 * The autopilot: one function per skill level, reading the world and returning
 * the input for the next step. `good` keeps the ball alive and aims its shots;
 * `lazy` flips late and misses half its chances, so a game ends.
 */
export function createAutopilot(world, random, skill) {
  let charging = false;
  let targetPower = 0.9;
  let chargeStarted = false;
  // The lazy pilot decides once per approach whether to flip this ball, so it
  // genuinely misses half its chances instead of flipping a frame later.
  let lazyDecision = null;
  let lazyBall = null;

  function pickTargetPower() {
    if (skill === 'lazy') return 0.85;
    return random() < 0.45 ? 0.68 : 0.92;
  }

  function aimFor() {
    const next = world.nextLantern();
    return next ? next.id : null;
  }

  function shouldFlip(side, ball) {
    const speed = Math.hypot(ball.vx, ball.vy);
    // A ball dying on a flipper — barely moving, low on the table — is flipped
    // at once; a ball flying upward is left alone.
    const dying = ball.y > 590 && speed < 150;
    if (ball.vy <= 0 && !dying) return false;
    const left = side === 'left';
    const pivotX = left ? 500 : 780;
    const tipX = left ? 605 : 675;
    const inZone = left ? ball.x < 660 : ball.x > 620;
    if (!inZone || ball.y < 470) return false;
    const aim = aimFor();
    if (skill === 'lazy') {
      if (lazyBall !== ball) {
        lazyBall = ball;
        lazyDecision = random() < 0.5;
      }
      return lazyDecision && ball.y > 620;
    }
    // Aim flat for a ramp on the far side: wait until the ball reaches the tip.
    if (aim === 'ramp-jembatan' && !left) return ball.x > tipX - 25 && ball.y > 560;
    if (aim === 'ramp-menara' && left) return ball.x < tipX + 25 && ball.y > 560;
    // Aim at the bumpers from the right flipper: a flat shot up the left side.
    if (aim && aim.startsWith('bumper') && !left) return ball.x > tipX - 30 && ball.y > 560;
    // Aim steep for the middle: flip while the ball is over the flipper's root.
    if (aim && (aim.startsWith('target') || aim.startsWith('lane'))) {
      return Math.abs(ball.x - pivotX) < 70 && ball.y > 520;
    }
    return ball.y > 500;
  }

  return function nextInput() {
    const state = world.state;
    let left = false;
    let right = false;
    let plungerHeld = false;
    if (state.phase === 'launch' && state.balls.length === 1) {
      if (!chargeStarted) {
        targetPower = pickTargetPower();
        charging = true;
        chargeStarted = true;
      }
      if (charging) {
        plungerHeld = true;
        if (state.plungerPower >= targetPower) {
          charging = false;
          chargeStarted = false;
          plungerHeld = false;
        }
      }
      return { left, right, plungerHeld, nudge: false };
    }
    for (const ball of state.balls) {
      if (ball.onRamp) continue;
      if (shouldFlip('left', ball)) left = true;
      if (shouldFlip('right', ball)) right = true;
    }
    // No ball is falling toward a flipper: the lazy pilot's next approach
    // gets a fresh decision.
    if (!state.balls.some((ball) => !ball.onRamp && ball.vy > 0 && ball.y > 470)) lazyBall = null;
    return { left, right, plungerHeld, nudge: false };
  };
}

/** Run the world forward with the autopilot until `stop` says so. */
function runAutopilot(world, random, skill, limitSeconds, stop) {
  const pilot = createAutopilot(world, random, skill);
  let events = 0;
  for (let index = 0; index < limitSeconds / STEP; index += 1) {
    events = world.step(STEP, pilot());
    if (stop && stop(events, world)) return events;
    if (events & EVENT_OVER) return events;
  }
  return events;
}

/**
 * Set `world` to the named scene (cover, multiball, title or final) and return
 * the screen to draw over it, the best score to show and the scene's time.
 */
export function stageShot(name, world, seed) {
  const random = createRandom((seed ?? 44) ^ 0x9e3779b9);
  world.reset();
  if (name === 'title') {
    world.state.screen = SCREEN_TITLE;
    for (let index = 0; index < 3 / STEP; index += 1) world.step(STEP, { left: false, right: false, plungerHeld: false, nudge: false });
    return { screen: SCREEN_TITLE, best: 0, time: 3 };
  }
  world.state.screen = SCREEN_PLAY;
  if (name === 'multiball') {
    // Play until the Festival Agung jackpot fires; if a game ends first,
    // start another and keep going. Then hold the frame while the banner is
    // up and all three balls are on the table. Several games are tried: a
    // single game only sometimes lights all twelve lanterns.
    let found = false;
    for (let game = 0; game < 8 && !found; game += 1) {
      if (game > 0) {
        world.reset();
        world.state.screen = SCREEN_PLAY;
      }
      runAutopilot(world, random, 'good', MULTIBALL_LIMIT_SECONDS, (events) => {
        if (events & EVENT_JACKPOT) {
          found = true;
          return true;
        }
        return false;
      });
    }
    const pilot = createAutopilot(world, random, 'good');
    for (let index = 0; index < 0.9 / STEP; index += 1) world.step(STEP, pilot());
    return { screen: SCREEN_PLAY, best: world.state.score, time: world.state.elapsed };
  }
  if (name === 'final') {
    runAutopilot(world, random, 'lazy', FINAL_LIMIT_SECONDS, (events) => (events & EVENT_OVER) !== 0);
    if (world.state.ballsLeft > 0) {
      // The lazy pilot survived: drain what is left by hand, so the frame is
      // the game-over panel the scene promises.
      while (world.state.ballsLeft > 0) {
        world.state.ballsLeft -= 1;
        if (world.state.ballsLeft === 0) break;
        world.serveBall();
      }
    }
    world.finishGame();
    return { screen: SCREEN_OVER, best: world.state.score, time: world.state.elapsed };
  }
  // Cover: open play, a good pilot, long enough to score and light lanterns.
  runAutopilot(world, random, 'good', COVER_SECONDS, null);
  return { screen: SCREEN_PLAY, best: world.state.score, time: world.state.elapsed };
}
