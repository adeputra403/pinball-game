// Lentera Kota — the world: the state machine (title, play, paused, over),
// the balls, the plunger, the ball save, nudge and tilt, and the glue
// between physics, missions, particles and sound. Nothing here draws; the
// renderer reads this state. Deterministic: one seed, one fixed step at a
// time, no wall clock in the rules.

import {
  BALLS_PER_GAME, BALL_SAVE_SECONDS, FIELD, MAX_BALLS, POINTS, STEP, TILT,
} from './config.js';
import { createRandom } from './random.js';
import {
  BUMPERS, DRAIN, FLIPPERS, INLANES, LANES, ORBIT, OUTLANES, PLUNGER,
  RAMPS, SLINGSHOTS, TARGETS, WALLS,
} from './table.js';
import { ballSpeed, createBall, samplePath, stepBall } from './physics.js';
import { collideFlipper, createFlippers, stepFlipper } from './flippers.js';
import { createMissions } from './missions.js';
import {
  burstConfetti, burstSparks, createParticles, drawParticles, floatScore,
  launchFirework, stepParticles,
} from './particles.js';
import { createAudio } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Launch power in this window is a skill shot (the gold zone of the power bar). */
const SKILL_WINDOW = [0.6, 0.8];
/** A lane or inlane can fire again this soon after it last did. */
const ZONE_COOLDOWN = 0.5;

export function createWorld(random) {
  const audio = createAudio();
  const particles = createParticles(random);
  const flippers = createFlippers();
  const table = {
    walls: WALLS, bumpers: BUMPERS, targets: TARGETS, slingshots: SLINGSHOTS,
    bumperKick: 780, slingKick: 300, random,
  };

  const state = {
    screen: SCREEN_TITLE, score: 0, best: 0, ballsLeft: BALLS_PER_GAME,
    balls: [], plungerBall: null, plungerPower: 0, plungerDir: 1,
    autoLaunchTimer: 0, launchQueue: [], elapsed: 0, playTime: 0,
    tiltTimer: 0, nudgeCount: 0, nudgeWindow: 0, shake: 0, flash: {},
    skillShotArmed: false, skillShotTimer: 0,
    stats: freshStats(), time: 0,
  };
  const zoneCooldown = new Map();

  function freshStats() {
    return {
      hits: 0, ramps: 0, bumpers: 0, targets: 0, lanes: 0, orbits: 0,
      maxLanterns: 0, bestCombo: 1, jackpots: 0, extraBalls: 0,
      skillShots: 0, outlanes: 0, ballsPlayed: 0,
    };
  }

  const fx = {
    addScore(points, x, y, label) {
      state.score += points;
      if (label) floatScore(particles, x, y, label);
    },
    sound(name, arg) { audio[name](arg); },
    confetti(count) { burstConfetti(particles, count); },
    lanternLit(id, x, y) {
      burstSparks(particles, x, y, '#ffd54f', 10);
      state.stats.maxLanterns = Math.max(state.stats.maxLanterns, missions.lanternsLit());
    },
    jackpotWon() { state.stats.jackpots += 1; },
    extraBallWon() {
      state.ballsLeft = Math.min(MAX_BALLS, state.ballsLeft + 1);
      state.stats.extraBalls += 1;
    },
    launchExtraBall() {
      state.launchQueue.push({ delay: 0.45 * state.launchQueue.length + 0.3, auto: true });
    },
    ballsInPlay() { return state.balls.length; },
    skillShotArmed() { return state.skillShotArmed; },
    skillShotAwarded() {
      state.skillShotArmed = false;
      state.stats.skillShots += 1;
    },
    setMultiball(value) { audio.setMultiball(value); },
    missionComplete() {},
  };
  let missions = createMissions(fx);
  function resetMissions() {
    missions.reset();
  }

  function serveBall(auto) {
    if (state.plungerBall) return false;
    const ball = createBall(PLUNGER.restX, PLUNGER.restY);
    ball.saveTimer = BALL_SAVE_SECONDS;
    state.plungerBall = ball;
    state.stats.ballsPlayed += 1;
    if (auto) state.autoLaunchTimer = 0.3;
    return true;
  }

  function launchPlungerBall(power) {
    const ball = state.plungerBall;
    if (!ball) return;
    state.plungerBall = null;
    ball.vx = 0;
    // Strong enough to climb the whole lane (490 px up needs about -1210);
    // a weak launch falls back into the lane and is served again.
    ball.vy = -(900 + power * 900);
    ball.launchPower = power;
    ball.freshLaunch = true;
    ball.topGuide = false;
    ball.guideTimer = 0;
    state.plungerPower = 0;
    state.plungerDir = 1;
    if (power >= SKILL_WINDOW[0] && power <= SKILL_WINDOW[1]) {
      state.skillShotArmed = true;
      state.skillShotTimer = 3;
    }
    state.balls.push(ball);
    audio.launchThunk();
  }

  function startGame() {
    resetMissions();
    state.score = 0;
    state.ballsLeft = BALLS_PER_GAME;
    state.balls = [];
    state.plungerBall = null;
    state.launchQueue = [];
    state.elapsed = 0;
    state.playTime = 0;
    state.tiltTimer = 0;
    state.nudgeCount = 0;
    state.skillShotArmed = false;
    state.stats = freshStats();
    state.screen = SCREEN_PLAY;
    serveBall(false);
    audio.startMusic();
  }

  function endGame() {
    state.screen = SCREEN_OVER;
    if (state.score > state.best) state.best = state.score;
    audio.stopMusic();
    audio.gameOverMelody();
    if (state.score >= 100000) {
      for (let i = 0; i < 6; i += 1) launchFirework(particles, 200 + random() * 880, 500 + random() * 120);
    }
  }

  function drainBall(ball) {
    const index = state.balls.indexOf(ball);
    if (index >= 0) state.balls.splice(index, 1);
    missions.resetCombo();
    audio.drainPlop();
    if (ball.saveTimer > 0) {
      missions.showBanner('BALL SAVE!', 'ballSave', 2);
      audio.ballSaveChime();
      state.launchQueue.push({ delay: 0.3, auto: true });
      return;
    }
    // Multiball balls are extras: draining one must never drive the
    // remaining-ball count below zero (the HUD would show -1).
    state.ballsLeft = Math.max(0, state.ballsLeft - 1);
    audio.setLastBall(state.ballsLeft === 1 && state.balls.length === 0);
    if (state.ballsLeft > 0) {
      state.launchQueue.push({ delay: 0.6, auto: false });
    } else if (state.balls.length === 0) {
      endGame();
    }
  }

  function startRide(ball, kind, def) {
    ball.riding = { kind, def, t: 0 };
    ball.vx = 0;
    ball.vy = 0;
    ball.trail = [];
  }

  function finishRide(ball) {
    const ride = ball.riding;
    ball.riding = null;
    if (!ride) return;
    if (ride.kind === 'ramp') {
      ball.vx = ride.def.exitVx;
      ball.vy = ride.def.exitVy;
      state.stats.ramps += 1;
      missions.rideRamp(ride.def);
    } else {
      ball.vx = ORBIT.exitVx;
      ball.vy = ORBIT.exitVy;
      state.stats.orbits += 1;
      missions.rideOrbit();
    }
    ball.freshLaunch = false;
  }

  function zoneReady(id) {
    return (zoneCooldown.get(id) ?? 0) <= 0;
  }

  function zoneUsed(id) {
    zoneCooldown.set(id, ZONE_COOLDOWN);
  }

  function stepBallInPlay(ball, dt) {
    if (ball.riding) {
      const ride = ball.riding;
      ride.t += dt / ride.def.duration;
      const pos = samplePath(ride.def.path, Math.min(1, ride.t));
      ball.x = pos.x;
      ball.y = pos.y;
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 8) ball.trail.shift();
      if (ride.t >= 1) finishRide(ball);
      return;
    }

    if (ball.saveTimer > 0) ball.saveTimer -= dt;
    if (ball.guideTimer > 0) {
      ball.guideTimer -= dt;
      if (ball.guideTimer <= 0 || ball.x < PLUNGER.rail.x) ball.topGuide = false;
    }
    // A launched ball leaves the plunger lane along the top rail, then drops
    // into the lanes; a ball that fell back into the lane just rests there.
    if (ball.x > PLUNGER.lane.x && ball.y < 155 && ball.vy < 0 && !ball.topGuide) {
      ball.topGuide = true;
      ball.guideTimer = 1.5;
      ball.vx = -(330 + ball.launchPower * 260);
      ball.vy = 40;
    }

    const hits = {};
    stepBall(ball, dt, table, hits);
    if (hits.bumper) {
      state.stats.bumpers += 1;
      state.stats.hits += 1;
      const index = BUMPERS.indexOf(hits.bumper);
      audio.bumperThunk(index);
      state.flash[hits.bumper.id] = 0.15;
      burstSparks(particles, hits.bumper.x, hits.bumper.y, hits.bumper.color, 8);
      missions.hitBumper(hits.bumper);
      ball.freshLaunch = false;
    }
    if (hits.slingshot) {
      state.stats.hits += 1;
      audio.slingshotCrack();
      state.flash[hits.slingshot.id] = 0.12;
      missions.hitSlingshot(hits.slingshot);
    }
    if (hits.target) {
      state.stats.targets += 1;
      state.stats.hits += 1;
      audio.targetChime();
      state.flash[hits.target.id] = 0.15;
      burstSparks(particles, hits.target.x + hits.target.w / 2, hits.target.y, '#ffd54f', 8);
      missions.hitTarget(hits.target);
      ball.freshLaunch = false;
    }
    collideFlipper(ball, flippers.left);
    collideFlipper(ball, flippers.right);

    // Rollover lanes: the ball must be falling through one to light it.
    for (let i = 0; i < LANES.length; i += 1) {
      const lane = LANES[i];
      if (ball.vy > 150 && ball.x > lane.x && ball.x < lane.x + lane.w
        && ball.y > lane.y && ball.y < lane.y + lane.h && zoneReady(lane.id)) {
        zoneUsed(lane.id);
        state.stats.lanes += 1;
        state.stats.hits += 1;
        missions.passLane(lane, i);
        ball.freshLaunch = false;
      }
    }
    // Inlanes light their lamp; outlanes are the road to the drain.
    for (const lane of INLANES) {
      const side = lane.id.includes('left') ? 'left' : 'right';
      if (ball.vy > 0 && ball.x > lane.x && ball.x < lane.x + lane.w
        && ball.y > lane.y && ball.y < lane.y + lane.h && zoneReady(lane.id)) {
        zoneUsed(lane.id);
        missions.passInlane(side);
      }
    }
    for (const lane of OUTLANES) {
      if (ball.vy > 0 && ball.x > lane.x && ball.x < lane.x + lane.w
        && ball.y > lane.y && ball.y < lane.y + lane.h && zoneReady(lane.id)) {
        zoneUsed(lane.id);
        state.stats.outlanes += 1;
      }
    }
    // Ramp mouths: fast enough into the mouth and the ball rides the curve.
    for (const ramp of RAMPS) {
      const dx = ball.x - ramp.mouth.x;
      const dy = ball.y - ramp.mouth.y;
      if (Math.hypot(dx, dy) < ramp.mouth.r && ballSpeed(ball) >= ramp.minSpeed) {
        startRide(ball, 'ramp', ramp);
        return;
      }
    }
    // The Sungai orbit: entered at the top, moving left, fresh from the
    // plunger excluded (a launch is not an orbit).
    if (!ball.freshLaunch && ball.vx < ORBIT.minVx
      && ball.x > ORBIT.gate.x && ball.x < ORBIT.gate.x + ORBIT.gate.w
      && ball.y > ORBIT.gate.y && ball.y < ORBIT.gate.y + ORBIT.gate.h) {
      startRide(ball, 'orbit', ORBIT);
      return;
    }

    // The drain: between the flipper tips, below the table.
    if ((ball.y > DRAIN.y && ball.x > DRAIN.x && ball.x < DRAIN.x + DRAIN.w) || ball.y > FIELD.height - 5) {
      drainBall(ball);
    }
  }

  function step(dt, input) {
    state.time += dt;
    stepParticles(particles, dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    for (const [id, left] of zoneCooldown) {
      if (left <= dt) zoneCooldown.delete(id);
      else zoneCooldown.set(id, left - dt);
    }
    for (const id of Object.keys(state.flash)) {
      state.flash[id] -= dt;
      if (state.flash[id] <= 0) delete state.flash[id];
    }

    if (state.screen === SCREEN_TITLE) {
      audio.musicStep(dt);
      return;
    }
    if (state.screen !== SCREEN_PLAY) return;

    state.elapsed += dt;
    state.playTime += dt;
    missions.step(dt);
    audio.musicStep(dt);

    const frozen = state.tiltTimer > 0;
    if (state.tiltTimer > 0) state.tiltTimer -= dt;
    flippers.left.pressed = Boolean(input.left) && !frozen;
    flippers.right.pressed = Boolean(input.right) && !frozen;
    stepFlipper(flippers.left, dt, frozen);
    stepFlipper(flippers.right, dt, frozen);
    if ((input.left && !state.leftWasDown) || (input.right && !state.rightWasDown)) {
      audio.flipperSnap(input.left ? 'left' : 'right');
    }
    state.leftWasDown = Boolean(input.left);
    state.rightWasDown = Boolean(input.right);

    // Nudge: a shove to the ball, three in four seconds tilts the table.
    if (input.nudge) {
      if (state.tiltTimer <= 0) {
        state.nudgeCount += 1;
        state.nudgeWindow = TILT.window;
        const dir = state.nudgeCount % 2 === 0 ? 1 : -1;
        for (const ball of state.balls) {
          ball.vx += dir * 110;
          ball.vy -= 50;
        }
        state.shake = 4;
        audio.nudgeThud();
        if (state.nudgeCount >= TILT.nudges) {
          state.tiltTimer = TILT.frozenSeconds;
          state.nudgeCount = 0;
          missions.showBanner('TILT!', 'tilt', 2);
          audio.tiltAlarm();
        }
      }
    }
    if (state.nudgeWindow > 0) {
      state.nudgeWindow -= dt;
      if (state.nudgeWindow <= 0) state.nudgeCount = 0;
    }

    // Serve queued balls into the plunger, staggered.
    if (state.launchQueue.length > 0 && !state.plungerBall) {
      const next = state.launchQueue[0];
      next.delay -= dt;
      if (next.delay <= 0) {
        state.launchQueue.shift();
        serveBall(next.auto);
      }
    }
    if (state.autoLaunchTimer > 0) {
      state.autoLaunchTimer -= dt;
      if (state.autoLaunchTimer <= 0 && state.plungerBall) launchPlungerBall(0.7);
    }

    // The plunger: hold Space to charge, release to launch.
    if (state.plungerBall) {
      if (input.plungerHeld) {
        state.plungerPower += state.plungerDir * dt / 1.2;
        if (state.plungerPower >= 1) { state.plungerPower = 1; state.plungerDir = -1; }
        if (state.plungerPower <= 0) { state.plungerPower = 0; state.plungerDir = 1; }
      } else if (input.plungerReleased) {
        launchPlungerBall(Math.max(0.05, state.plungerPower));
      }
    }
    if (state.skillShotTimer > 0) {
      state.skillShotTimer -= dt;
      if (state.skillShotTimer <= 0) state.skillShotArmed = false;
    }

    // The balls, one step each.
    for (const ball of [...state.balls]) stepBallInPlay(ball, dt);

    // A ball that fell back into the shooter lane and came to rest there is
    // served again as the plunger ball, instead of sitting there forever.
    for (const ball of [...state.balls]) {
      if (ball.x > PLUNGER.lane.x && ball.y > 550 && ballSpeed(ball) < 60 && !state.plungerBall) {
        state.balls.splice(state.balls.indexOf(ball), 1);
        ball.x = PLUNGER.restX;
        ball.y = PLUNGER.restY;
        ball.vx = 0;
        ball.vy = 0;
        ball.riding = null;
        ball.topGuide = false;
        ball.freshLaunch = false;
        state.plungerBall = ball;
      }
    }

    // Safety net: a ball that has crawled to a near-standstill in open play
    // (wedged on a rail) gets a small jolt so the game can never stall.
    for (const ball of state.balls) {
      if (ball.riding) { ball.stillTime = 0; continue; }
      if (ballSpeed(ball) < 50) {
        ball.stillTime = (ball.stillTime ?? 0) + dt;
        if (ball.stillTime > 3) {
          // Straight up only: a sideways kick can fight the ball's own roll
          // toward a flipper or the drain and keep it rocking in place.
          ball.vy -= 350;
          ball.stillTime = 0;
        }
      } else ball.stillTime = 0;
    }

    // The festival ends when the table is back to one ball.
    if (missions.state.multiballActive && state.balls.length <= 1 && state.launchQueue.length === 0) {
      missions.endMultiball();
    }
    state.stats.bestCombo = Math.max(state.stats.bestCombo, missions.multiplier());
  }

  return {
    state, missions, particles, flippers, audio, table, step,
    startGame, endGame,
    reset() {
      state.screen = SCREEN_TITLE;
      state.score = 0;
      state.balls = [];
      state.plungerBall = null;
      state.launchQueue = [];
      state.ballsLeft = BALLS_PER_GAME;
      state.stats = freshStats();
      resetMissions();
    },
    drawParticles: (ctx) => drawParticles(ctx, particles),
  };
}
