// Lentera Kota — the screenshot scenes behind ?shot=cover|multiball|title|final.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (flip when the ball is over a flipper, launch at 0.7
// power), so the frame is what a short game really looks like and the same
// seed always gives the same frame. The multiball scene lights the lanterns
// through the same code paths a ball hit would use, in the order the
// missions chain (KOTA+LEN, then the three ramps, then the bumpers), so the
// jackpot fires for real and the frame shows three balls, twelve lit
// lanterns and the FESTIVAL AGUNG banner — never the "2 BOLA" banner, which
// the rules suppress when the jackpot fires.

import { STEP } from './config.js';
import { LANES, ORBIT, RAMPS, TARGETS } from './table.js';
import { createRandom } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const COVER_SECONDS = 26;
const MULTIBALL_SEARCH_SECONDS = 12;
const FINAL_LIMIT_SECONDS = 900;

/** The autopilot's memory: flipper hold timers and whether it is charging. */
function createPilotMemory() {
  return { leftHold: 0, rightHold: 0, leftCool: 0, rightCool: 0, charging: false };
}

/**
 * One step of the autopilot. `style` is good (plays to win), end (a late,
 * sometimes-missing pilot, so the game eventually ends) or lazy (launches
 * and never flips, so the ball drains on its own).
 */
export function autopilotStep(world, style, random, memory) {
  const input = {
    left: false, right: false, plungerHeld: false, plungerReleased: false,
    nudge: false, confirm: false, pause: false, mute: false,
  };
  const st = world.state;
  if (st.plungerBall) {
    input.plungerHeld = true;
    if (st.plungerPower >= 0.7) {
      input.plungerHeld = false;
      input.plungerReleased = true;
    }
    return input;
  }
  if (style === 'lazy') return input;
  // A short cooldown after each flip keeps a ball resting on a flipper from
  // holding that flipper up forever; the flipper must return so the ball
  // rolls to the tip or drains and the game moves on.
  if (memory.leftCool > 0) memory.leftCool -= 1;
  if (memory.rightCool > 0) memory.rightCool -= 1;
  for (const ball of st.balls) {
    if (ball.riding) continue;
    const falling = ball.vy > -50;
    // Flip only once the ball has dropped onto a flipper (y > 620): flipping
    // while it is still high above the flipper just juggles it in place.
    const inLeft = ball.x > 380 && ball.x < 660 && ball.y > 620 && ball.y < 705 && falling;
    const inRight = ball.x > 620 && ball.x < 900 && ball.y > 620 && ball.y < 705 && falling;
    if (style === 'end') {
      if (inLeft && ball.y > 620 && random() < 0.85 && memory.leftCool <= 0) { memory.leftHold = 6; memory.leftCool = 24; }
      if (inRight && ball.y > 620 && random() < 0.85 && memory.rightCool <= 0) { memory.rightHold = 6; memory.rightCool = 24; }
    } else {
      if (inLeft && memory.leftCool <= 0) { memory.leftHold = 6; memory.leftCool = 24; }
      if (inRight && memory.rightCool <= 0) { memory.rightHold = 6; memory.rightCool = 24; }
    }
  }
  if (memory.leftHold > 0) {
    input.left = true;
    memory.leftHold -= 1;
  }
  if (memory.rightHold > 0) {
    input.right = true;
    memory.rightHold -= 1;
  }
  return input;
}

/** Play the world forward for `seconds` with the named pilot. */
export function playForward(world, seconds, style, random) {
  const memory = createPilotMemory();
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.screen === SCREEN_OVER) break;
    world.step(STEP, autopilotStep(world, style, random, memory));
  }
  return memory;
}

/** Step the world with the pilot until `ready(ball)` is true, or the limit. */
function waitFor(world, style, random, ready, limitSeconds) {
  const memory = createPilotMemory();
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.screen === SCREEN_OVER) return false;
    if (ready(world)) return true;
    world.step(STEP, autopilotStep(world, style, random, memory));
  }
  return ready(world);
}

function lightOne(world, id, x, y) {
  world.missions.lightLantern(id, x, y);
}

function rideOne(world, def) {
  if (def.id === ORBIT.id) world.missions.rideOrbit();
  else world.missions.rideRamp(def);
}

/**
 * Stage the multiball scene: play a little, then light the lanterns in the
 * order the missions chain, waiting for the ball to be safe before the last
 * light so it cannot drain before the frame is taken.
 */
function stageMultiball(world, random) {
  playForward(world, MULTIBALL_SEARCH_SECONDS, 'good', random);
  if (world.state.screen === SCREEN_OVER) return false;
  const wait = (seconds) => playForward(world, seconds, 'good', random);
  // The jackpot banner lasts three seconds, so as soon as it fires the
  // staging must stop lighting and freeze — lingering on the remaining
  // lanterns lets the banner expire before the frame is taken.
  const fired = () => world.missions.state.multiballActive;
  const light = (id, x, y) => { lightOne(world, id, x, y); wait(1); return fired(); };
  const ride = (def) => { rideOne(world, def); wait(1); return fired(); };
  // M1 GERBANG KOTA: the four lanes and the three targets.
  for (const lane of LANES) {
    if (world.state.screen === SCREEN_OVER) return false;
    if (light(lane.id, lane.x + lane.w / 2, lane.y)) break;
  }
  if (!fired()) {
    for (const target of TARGETS) {
      if (world.state.screen === SCREEN_OVER) return false;
      if (light(target.id, target.x + target.w / 2, target.y)) break;
    }
  }
  // M2 ARAK-ARAKAN: the three ramps, in order.
  if (!fired()) {
    for (const ramp of RAMPS) {
      if (world.state.screen === SCREEN_OVER) return false;
      if (ride(ramp)) break;
    }
  }
  if (!fired()) {
    ride(ORBIT);
  }
  // M3 SERIBU LENTERA: the bumpers. Wait for a safe ball before the last one.
  if (!fired()) {
    const bumpers = ['bumper-red', 'bumper-gold', 'bumper-teal'];
    for (let i = 0; i < bumpers.length; i += 1) {
      if (world.state.screen === SCREEN_OVER) return false;
      if (i === bumpers.length - 1) {
        const safe = waitFor(world, 'good', random, (w) => w.state.balls.some((b) => !b.riding && b.y < 450), 10);
        if (!safe) return false;
      }
      if (light(bumpers[i], 300, 250)) break;
    }
  }
  // The jackpot has fired: let the extra balls launch and spread, then freeze
  // while the banner is still up (it lasts three seconds).
  wait(0.8);
  return world.missions.state.multiballActive
    && world.missions.lanternsLit() === 12
    && world.state.balls.length >= 3
    && world.missions.activeBanner()?.kind === 'festival';
}

/**
 * Set `world` to the named scene (cover, multiball, title or final) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world, seed) {
  const random = createRandom((seed ^ 0x5f3759df) >>> 0);
  world.reset();
  if (name === 'title') {
    for (let i = 0; i < 120; i += 1) world.step(STEP, autopilotStep(world, 'lazy', random, createPilotMemory()));
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'multiball') {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      world.reset();
      world.startGame();
      if (stageMultiball(world, random)) return { screen: SCREEN_PLAY, best: world.state.score };
    }
    // The staged jackpot never fired: fall back to a lively mid-game frame.
    world.reset();
    world.startGame();
    playForward(world, COVER_SECONDS, 'good', random);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'final') {
    world.startGame();
    playForward(world, FINAL_LIMIT_SECONDS, 'end', random);
    if (world.state.screen !== SCREEN_OVER) {
      // Force the ending: one ball left, then walk every ball into the drain.
      world.state.ballsLeft = 1;
      for (const ball of [...world.state.balls]) {
        ball.x = 640;
        ball.y = 710;
        ball.vx = 0;
        ball.vy = 200;
        ball.riding = null;
        ball.saveTimer = 0;
      }
      playForward(world, 5, 'lazy', random);
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // cover: open play, frozen at a lively moment — a ball high on the table,
  // a score on the board, lanterns already lit. Retry while the game ends
  // before the frame is found.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    world.reset();
    world.startGame();
    playForward(world, COVER_SECONDS, 'good', random);
    if (world.state.screen === SCREEN_OVER) continue;
    const good = waitFor(world, 'good', random, (w) => {
      const ball = w.state.balls.find((b) => !b.riding);
      return Boolean(ball) && ball.y < 480 && w.state.score > 0 && w.missions.lanternsLit() >= 2;
    }, 10);
    if (world.state.screen !== SCREEN_OVER && (good || world.state.score > 0)) {
      return { screen: SCREEN_PLAY, best: world.state.score };
    }
  }
  world.reset();
  world.startGame();
  playForward(world, COVER_SECONDS, 'good', random);
  return { screen: SCREEN_PLAY, best: world.state.score };
}
