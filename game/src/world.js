// Lentera Kota — the game's rules and state, with no drawing and no browser
// in it: the balls, the plunger, the flippers, the sensors, the score, the
// missions and the end of the game. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld
// returns, except the small trail the ball keeps.
import {
  BALLS_PER_GAME, BALL_SAVE_SECONDS, COMBO_WINDOW_SECONDS, MAX_BALLS,
  SCORE, SKILL_SHOT, TILT_NUDGES, TILT_SECONDS, TILT_WINDOW_SECONDS,
} from './config.js';
import {
  BUMPERS, DRAIN, FLIPPER_DEFS, LANES, LANES_RETURN, PLUNGER, RAMPS,
  SLINGSHOTS, TARGETS, bezierPoint, buildLanterns, buildPosts, buildWalls,
  plungerRest,
} from './table.js';
import {
  collideCircle, collideFlipper, collideSegment, createBall, createFlipper,
  stepBall, updateFlipper,
} from './physics.js';
import {
  EVENT_JACKPOT as MISSION_JACKPOT, EVENT_LANTERN as MISSION_LANTERN,
  EVENT_MISSION as MISSION_MISSION,
  activeMultiplier, awardExtraBall, checkKota, comboMultiplier, createMissions,
  lanternsLit, lightLantern, nextLantern, registerHit, resetCombo, resetForNextCycle,
  tickCombo,
} from './missions.js';
import { createParticles, spawnBurst, spawnConfetti, spawnFloatingText, spawnRing, updateParticles } from './particles.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const PHASE_LAUNCH = 'launch';
export const PHASE_PLAY = 'play';

export const EVENT_NONE = 0;
export const EVENT_BUMPER = 1;
export const EVENT_TARGET = 2;
export const EVENT_LANE = 4;
export const EVENT_RAMP = 8;
export const EVENT_ORBIT = 16;
export const EVENT_SLINGSHOT = 32;
export const EVENT_SKILL = 64;
export const EVENT_DRAIN = 128;
export const EVENT_BALL_SAVE = 256;
export const EVENT_TILT = 512;
export const EVENT_OVER = 1024;
export const EVENT_MULTIBALL = 2048;
export const EVENT_BONUS = 4096;
/**
 * The mission outcomes, as world flags. The missions module has its own
 * flags (LANTERN 1, MISSION 2, JACKPOT 4, EXTRA_BALL 8, KOTA 16) for the
 * values lightLantern and friends return; those bits collide with the
 * world flags above (BUMPER 1, TARGET 2, LANE 4, RAMP 8, ORBIT 16), so
 * they are aliased on import (MISSION_*) and never returned from step().
 * What step() returns uses only the flags in this file.
 */
export const EVENT_JACKPOT = 8192;
export const EVENT_KOTA = 16384;
export const EVENT_EXTRA_BALL = 32768;

function inZone(ball, zone) {
  return ball.x >= zone.x1 && ball.x <= zone.x2 && ball.y >= zone.y1 && ball.y <= zone.y2;
}

/** Collide the ball with a rectangle from any side; returns the impact speed. */
function collideRect(ball, x, y, width, height, bounce) {
  let hit = 0;
  hit += collideSegment(ball, { x1: x, y1: y, x2: x + width, y2: y, bounce });
  hit += collideSegment(ball, { x1: x + width, y1: y, x2: x + width, y2: y + height, bounce });
  hit += collideSegment(ball, { x1: x + width, y1: y + height, x2: x, y2: y + height, bounce });
  hit += collideSegment(ball, { x1: x, y1: y + height, x2: x, y2: y, bounce });
  return hit;
}

function distanceTo(ball, point) {
  return Math.hypot(ball.x - point.x, ball.y - point.y);
}

/**
 * The world: the table, the balls in play, the score, the missions and the
 * particles. One world is one game; reset() starts a fresh game.
 */
export function createWorld(random) {
  const walls = buildWalls();
  const posts = buildPosts();
  const particles = createParticles(44);
  const flippers = {
    left: createFlipper(FLIPPER_DEFS.left.pivotX, FLIPPER_DEFS.left.pivotY, FLIPPER_DEFS.left.length, FLIPPER_DEFS.left.rest, FLIPPER_DEFS.left.active),
    right: createFlipper(FLIPPER_DEFS.right.pivotX, FLIPPER_DEFS.right.pivotY, FLIPPER_DEFS.right.length, FLIPPER_DEFS.right.rest, FLIPPER_DEFS.right.active),
  };
  const state = {
    screen: SCREEN_TITLE,
    phase: PHASE_LAUNCH,
    score: 0,
    ballsLeft: BALLS_PER_GAME,
    balls: [],
    plungerPower: 0,
    plungerCharging: false,
    ballSaveUntil: 0,
    ballSaveAvailable: true,
    elapsed: 0,
    playTime: 0,
    nudgeCount: 0,
    nudgeWindow: 0,
    tiltUntil: 0,
    shake: 0,
    banner: null,
    bannerUntil: 0,
    inlaneLeft: false,
    inlaneRight: false,
    extraBallGiven: false,
    stats: {
      hits: 0, ramps: 0, bumpers: 0, orbits: 0, slingshots: 0,
      targets: 0, lanes: 0, skillShots: 0, inlaneLeft: 0, inlaneRight: 0,
    },
    missions: createMissions(),
    lanterns: buildLanterns(),
    best: 0,
    newBest: false,
  };
  // The mission state's lantern list and the table's lantern list are one list.
  state.missions.lanterns = state.lanterns;

  let audio = null;
  function setAudio(sound) { audio = sound; }

  function showBanner(text, seconds, color) {
    state.banner = { text, color: color ?? '#ffc107' };
    state.bannerUntil = state.elapsed + seconds;
  }

  function addScore(base, x, y, label) {
    const multiplier = activeMultiplier(state.missions);
    const value = base * multiplier;
    state.score += value;
    registerHit(state.missions, 0);
    state.stats.hits += 1;
    if (label) spawnFloatingText(particles, x, y, `+${value.toLocaleString('en-US')}`, '#ffe082');
    return value;
  }

  function launchBallFromPlunger(power) {
    const ball = state.balls[0];
    if (!ball) return;
    ball.vy = -(950 + 1250 * power);
    ball.vx = 0;
    ball.justLaunched = true;
    state.phase = PHASE_PLAY;
    state.plungerPower = 0;
    state.plungerCharging = false;
    // Ball save covers one launch per ball: once it has saved a ball, the
    // next launch of that ball has no save window left.
    if (state.ballSaveAvailable) {
      state.ballSaveUntil = state.elapsed + BALL_SAVE_SECONDS;
      state.ballSaveAvailable = false;
    }
    if (power >= SKILL_SHOT.min && power <= SKILL_SHOT.max) {
      state.stats.skillShots += 1;
      addScore(SCORE.skillShot, 640, 130, true);
      showBanner('SKILL SHOT! +2.500', 1.6);
      if (audio) audio.playSkillShot();
      // The perfect launch drops the ball straight into the golden top lane.
      ball.x = 640;
      ball.y = PLUNGER.skillLane.y;
      ball.vx = 120;
      ball.vy = 40;
    }
  }

  function serveBall(withSave) {
    const rest = plungerRest();
    const ball = createBall(rest.x, rest.y);
    state.balls = [ball];
    state.phase = PHASE_LAUNCH;
    state.plungerPower = 0;
    state.plungerCharging = false;
    state.ballSaveAvailable = withSave !== false;
    state.ballSaveUntil = 0;
    state.inlaneLeft = false;
    state.inlaneRight = false;
    // One extra-ball reward per ball served: the lamps may light again, but
    // the reward itself is once per ball, so it cannot be farmed by cycling.
    state.extraBallGiven = false;
    return ball;
  }

  function reset() {
    state.score = 0;
    state.ballsLeft = BALLS_PER_GAME;
    state.elapsed = 0;
    state.playTime = 0;
    state.nudgeCount = 0;
    state.nudgeWindow = 0;
    state.tiltUntil = 0;
    state.shake = 0;
    state.banner = null;
    state.bannerUntil = 0;
    state.inlaneLeft = false;
    state.inlaneRight = false;
    state.extraBallGiven = false;
    state.stats = { hits: 0, ramps: 0, bumpers: 0, orbits: 0, slingshots: 0, targets: 0, lanes: 0, skillShots: 0, inlaneLeft: 0, inlaneRight: 0 };
    state.missions = createMissions();
    state.lanterns = buildLanterns();
    state.missions.lanterns = state.lanterns;
    state.newBest = false;
    for (const bumper of BUMPERS) bumper.flash = 0;
    for (const target of TARGETS) target.flash = 0;
    for (const ramp of RAMPS) ramp.cooldown = 0;
    for (const sling of SLINGSHOTS) sling.flash = 0;
    serveBall();
  }

  function startMultiballBalls() {
    const rest = plungerRest();
    while (state.balls.length < 3) {
      const ball = createBall(rest.x, rest.y);
      // Fast enough to clear the top of the plunger lane on the first try.
      ball.vy = -(1300 + random() * 250);
      ball.vx = (random() - 0.5) * 200;
      ball.justLaunched = true;
      state.balls.push(ball);
    }
    state.ballSaveUntil = state.elapsed + BALL_SAVE_SECONDS;
  }

  function endOfBallBonus() {
    const lit = lanternsLit(state.missions);
    if (lit === 0) return 0;
    const value = lit * SCORE.endOfBallPerLantern * activeMultiplier(state.missions);
    state.score += value;
    if (audio) audio.playEndOfBallBonus(Math.min(lit, 8));
    return value;
  }

  function loseBall(ball) {
    const index = state.balls.indexOf(ball);
    if (index !== -1) state.balls.splice(index, 1);
    if (state.balls.length > 0) return EVENT_DRAIN;
    const bonus = endOfBallBonus();
    if (bonus > 0) showBanner(`BONUS AKHIR BOLA +${bonus.toLocaleString('en-US')}`, 1.6);
    resetCombo(state.missions);
    state.ballsLeft -= 1;
    if (state.ballsLeft > 0) {
      serveBall();
      return EVENT_DRAIN;
    }
    return EVENT_DRAIN | EVENT_OVER;
  }

  function drainBall(ball) {
    if (state.elapsed < state.ballSaveUntil) {
      showBanner('BALL SAVE!', 1.6, '#69f0ae');
      if (audio) audio.playBallSave();
      // A saved ball is served with no save window left: one save per ball.
      serveBall(false);
      return EVENT_BALL_SAVE;
    }
    if (audio) audio.playDrain();
    return loseBall(ball);
  }

  function nudge() {
    if (state.elapsed < state.tiltUntil) return EVENT_NONE;
    state.shake = 0.12;
    if (state.nudgeWindow <= 0) state.nudgeCount = 0;
    state.nudgeCount += 1;
    state.nudgeWindow = TILT_WINDOW_SECONDS;
    for (const ball of state.balls) {
      ball.vx += (random() - 0.5) * 260;
      ball.vy -= 60;
    }
    if (audio) audio.playNudgeThud();
    if (state.nudgeCount >= TILT_NUDGES) {
      state.tiltUntil = state.elapsed + TILT_SECONDS;
      state.nudgeCount = 0;
      showBanner('TILT!', 2, '#ff5252');
      if (audio) audio.playTiltAlarm();
      return EVENT_TILT;
    }
    return EVENT_NONE;
  }

  function checkRampEntry(ball, ramp, dt) {
    if (ramp.cooldown > 0) return EVENT_NONE;
    // A ramp is entered by a shot rising into its mouth, not by a ball
    // falling past it: a falling ball keeps falling to the inlane below.
    if (ball.vy >= 150) return EVENT_NONE;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < ramp.minSpeed) return EVENT_NONE;
    if (distanceTo(ball, ramp.mouth) > ramp.mouth.radius + ball.radius) return EVENT_NONE;
    ball.onRamp = { ramp, t: 0, duration: 0.65 };
    ball.vx = 0;
    ball.vy = 0;
    ramp.cooldown = 2;
    if (audio) audio.playRampWhoosh();
    return EVENT_NONE;
  }

  function updateRampRide(ball, dt) {
    const ride = ball.onRamp;
    ride.t += dt / ride.duration;
    if (ride.t >= 1) {
      const exit = ride.ramp.exit;
      ball.x = exit.x;
      ball.y = exit.y;
      // The Sungai orbit leaves the ball rolling along the top deck at a
      // speed that varies per ride, so it drops through a different K-O-T-A
      // lane each time instead of the first one every time. The range spans
      // the speeds that skip the first gap (over ~454) and the speeds that
      // still fall through a gap (under ~620), so the T lane is reachable.
      ball.vx = ride.ramp.id === 'ramp-sungai' ? 300 + random() * 400 : exit.vx;
      ball.vy = exit.vy;
      ball.onRamp = null;
      state.stats.ramps += 1;
      let events = EVENT_RAMP;
      addScore(ride.ramp.lantern ? SCORE.ramp : SCORE.orbit, exit.x, exit.y - 30, true);
      if (ride.ramp.lantern) {
        events |= handleMissionEvents(lightLantern(state.missions, ride.ramp.id), exit.x, exit.y - 50);
      } else {
        state.stats.orbits += 1;
      }
      return events;
    }
    const point = bezierPoint(ride.ramp.curve, Math.min(ride.t, 1));
    ball.x = point.x;
    ball.y = point.y;
    return EVENT_NONE;
  }

  /**
   * Translate a missions result into world flags: the missions flags are
   * read here and never leak into what step() returns.
   */
  function handleMissionEvents(events, x, y) {
    let out = EVENT_NONE;
    if (events & MISSION_JACKPOT) {
      const jackpot = state.missions.jackpotValue;
      state.score += jackpot;
      showBanner(`FESTIVAL AGUNG — JACKPOT ${jackpot.toLocaleString('en-US')}!`, 2.4);
      spawnConfetti(particles, 90);
      if (audio) audio.playJackpotFanfare();
      startMultiballBalls();
      out |= EVENT_JACKPOT | EVENT_MULTIBALL;
    } else if (events & MISSION_MISSION) {
      const mission = state.missions.missionIndex === 1 ? 1 : 2;
      const bonus = mission === 1 ? SCORE.missionOne : SCORE.missionTwo;
      state.score += bonus;
      showBanner(`MISI ${mission} SELESAI! +${bonus.toLocaleString('en-US')} — MULTIPLIER ×${mission + 1}`, 2);
      spawnBurst(particles, x, y, '#ffd54f', 18, 220);
      if (audio) audio.playLaneChime(784);
      out |= EVENT_BONUS;
    }
    if (events & MISSION_LANTERN) {
      spawnBurst(particles, x, y, '#ffd54f', 10, 160);
    }
    return out;
  }

  function checkSensors(ball) {
    let events = EVENT_NONE;
    // The three bumpers: a kick, a flash, a lantern.
    for (let index = 0; index < BUMPERS.length; index += 1) {
      const bumper = BUMPERS[index];
      if (collideCircle(ball, { x: bumper.x, y: bumper.y, radius: bumper.radius, bounce: 1.15 })) {
        const speed = Math.hypot(ball.vx, ball.vy);
        if (speed < 320) {
          const away = Math.atan2(ball.y - bumper.y, ball.x - bumper.x);
          ball.vx = Math.cos(away) * 340;
          ball.vy = Math.sin(away) * 340 - 120;
        }
        bumper.flash = 0.14;
        state.stats.bumpers += 1;
        const multiballBoost = state.missions.multiball ? 2 : 1;
        addScore(SCORE.bumper * multiballBoost, bumper.x, bumper.y - 40, true);
        spawnRing(particles, bumper.x, bumper.y, bumper.color);
        events |= handleMissionEvents(lightLantern(state.missions, bumper.id), bumper.x, bumper.y - 50);
        if (audio) audio.playBumperThunk(index);
        events |= EVENT_BUMPER;
      }
      if (bumper.flash > 0) bumper.flash -= 1 / 60;
    }
    // The L-E-N standup targets: a bar the ball can hit from any side.
    // Only a real impact counts: a ball resting on top of a target must not
    // farm points by tapping it every substep.
    for (const target of TARGETS) {
      const hit = collideRect(ball, target.x - target.width / 2, target.y - target.height / 2, target.width, target.height, 0.7);
      if (hit >= 120) {
        target.flash = 0.25;
        state.stats.targets += 1;
        addScore(SCORE.target, target.x, target.y - 50, true);
        events |= handleMissionEvents(lightLantern(state.missions, target.id), target.x, target.y - 60);
        if (audio) audio.playTargetDing();
        events |= EVENT_TARGET;
      }
      if (target.flash > 0) target.flash -= 1 / 60;
    }
    // The K-O-T-A rollover lanes: the ball falls through the gap, the lane lights.
    for (const lane of LANES) {
      const zone = { x1: lane.x1, y1: 168, x2: lane.x2, y2: 210 };
      if (ball.vy > 0 && inZone(ball, zone) && !ball.onRamp) {
        state.stats.lanes += 1;
        addScore(SCORE.lane, (lane.x1 + lane.x2) / 2, 210, true);
        events |= handleMissionEvents(lightLantern(state.missions, lane.id), (lane.x1 + lane.x2) / 2, 220);
        if (checkKota(state.missions)) {
          showBanner('KOTA LENGKAP! FESTIVAL MULTIBALL — 2 BOLA!', 2);
          spawnConfetti(particles, 60);
          if (audio) audio.playJackpotFanfare();
          const rest = plungerRest();
          const extra = createBall(rest.x, rest.y);
          extra.vy = -1200;
          extra.justLaunched = true;
          state.balls.push(extra);
          events |= EVENT_KOTA;
        }
        if (audio) audio.playLaneChime(lane.chime);
        events |= EVENT_LANE;
        // A lit lane is crossed once per pass: push the ball clear of the zone.
        ball.y = 212;
      }
    }
    // The slingshots above the flippers.
    for (const sling of SLINGSHOTS) {
      const face = { x1: sling.face.x1, y1: sling.face.y1, x2: sling.face.x2, y2: sling.face.y2, bounce: 0.9 };
      const hit = collideSegment(ball, face);
      if (hit > 0) {
        sling.flash = 0.12;
        state.stats.slingshots += 1;
        const outward = sling.id === 'sling-left' ? 1 : -1;
        ball.vx += outward * 180;
        ball.vy -= 260;
        addScore(SCORE.slingshot, (sling.face.x1 + sling.face.x2) / 2, sling.face.y1 - 20, true);
        if (audio) audio.playSlingshotCrack();
        events |= EVENT_SLINGSHOT;
      }
      if (sling.flash > 0) sling.flash -= 1 / 60;
    }
    // The inlanes and outlanes above the slingshots.
    if (ball.vy > 0 && inZone(ball, LANES_RETURN.inlaneLeft) && !state.inlaneLeft) {
      state.inlaneLeft = true;
      state.stats.inlaneLeft += 1;
      addScore(100, 320, 600, true);
    }
    if (ball.vy > 0 && inZone(ball, LANES_RETURN.inlaneRight) && !state.inlaneRight) {
      state.inlaneRight = true;
      state.stats.inlaneRight += 1;
      addScore(100, 960, 600, true);
    }
    if (state.inlaneLeft && state.inlaneRight && !state.extraBallGiven) {
      state.inlaneLeft = false;
      state.inlaneRight = false;
      state.extraBallGiven = true;
      if (state.ballsLeft < MAX_BALLS) {
        state.ballsLeft += 1;
        awardExtraBall(state.missions);
        showBanner('EXTRA BALL!', 2, '#69f0ae');
        if (audio) audio.playKnocker();
        events |= EVENT_EXTRA_BALL;
      } else {
        // Already at the ball cap: the lamps still clear, but the reward is
        // a flat 5.000 points (not run through the score multiplier) instead
        // of a phantom extra ball that could never be added.
        state.score += 5000;
        spawnFloatingText(particles, 640, 600, '+5.000', '#ffe082');
      }
    }
    if (ball.vy > 0 && (inZone(ball, LANES_RETURN.outlaneLeft) || inZone(ball, LANES_RETURN.outlaneRight))) {
      // The outlane is the risky way down: no points, no lamp, just the drain waiting.
    }
    // The ramp mouths.
    for (const ramp of RAMPS) {
      if (ball.onRamp) break;
      checkRampEntry(ball, ramp, 1 / 60);
    }
    return events;
  }

  function stepBallPhysics(ball, dt, flipperInput) {
    if (ball.onRamp) return updateRampRide(ball, dt);
    stepBall(ball, dt);
    let events = EVENT_NONE;
    for (const wall of walls) collideSegment(ball, wall);
    for (const post of posts) collideCircle(ball, post);
    const tilted = state.elapsed < state.tiltUntil;
    flippers.left.pressed = flipperInput.left && !tilted;
    flippers.right.pressed = flipperInput.right && !tilted;
    updateFlipper(flippers.left, dt);
    updateFlipper(flippers.right, dt);
    collideFlipper(ball, flippers.left);
    collideFlipper(ball, flippers.right);
    events |= checkSensors(ball);
    // The drain: between the flipper tips, or past the bottom anywhere.
    if (ball.y > DRAIN.y && ball.x >= DRAIN.x1 && ball.x <= DRAIN.x2) {
      events |= drainBall(ball);
    } else if (ball.y > 712) {
      // A ball that slips past a flipper's outer end is lost the same way.
      if (ball.x < DRAIN.x1 || ball.x > DRAIN.x2) {
        ball.y = 700;
        ball.vy = -Math.abs(ball.vy) * 0.4;
        ball.vx *= 0.6;
      }
    }
    return events;
  }

  /**
   * One fixed step. `input` carries the flipper states, the plunger state and
   * one-shot actions. Returns what happened, as EVENT_* flags.
   */
  function step(dt, input) {
    let events = EVENT_NONE;
    state.elapsed += dt;
    if (state.screen === SCREEN_PLAY) state.playTime += dt;
    if (state.banner && state.elapsed >= state.bannerUntil) state.banner = null;
    if (state.nudgeWindow > 0) state.nudgeWindow -= dt;
    if (state.shake > 0) state.shake -= dt;
    for (const ramp of RAMPS) if (ramp.cooldown > 0) ramp.cooldown -= dt;
    tickCombo(state.missions, dt);
    updateParticles(particles, dt);

    if (input.nudge) events |= nudge();
    if (state.screen !== SCREEN_PLAY) return events;

    // The plunger: hold to charge, release to launch.
    if (state.phase === PHASE_LAUNCH && state.balls.length === 1) {
      const ball = state.balls[0];
      ball.x = PLUNGER.laneX;
      ball.y = PLUNGER.restY;
      ball.vx = 0;
      ball.vy = 0;
      if (input.plungerHeld) {
        if (!state.plungerCharging) state.plungerCharging = true;
        state.plungerPower = Math.min(1, state.plungerPower + dt * 0.9);
        if (audio && Math.floor(state.plungerPower * 20) !== Math.floor((state.plungerPower - dt * 0.9) * 20)) {
          audio.playChargeTick(state.plungerPower);
        }
      } else if (state.plungerCharging && state.plungerPower > 0.03) {
        const power = state.plungerPower;
        launchBallFromPlunger(power);
        events |= EVENT_NONE;
      } else {
        state.plungerCharging = false;
      }
      return events;
    }

    // The launched ball climbs the plunger lane; at the top it joins the orbit.
    for (let index = state.balls.length - 1; index >= 0; index -= 1) {
      const ball = state.balls[index];
      if (ball.justLaunched && ball.y <= PLUNGER.topY && ball.vy < 0) {
        ball.justLaunched = false;
        const sungai = RAMPS[2];
        ball.onRamp = { ramp: sungai, t: 0, duration: 0.55 };
        ball.vx = 0;
        ball.vy = 0;
        sungai.cooldown = 2;
        state.stats.orbits += 1;
        addScore(SCORE.orbit, 1220, 150, true);
        if (audio) audio.playRampWhoosh();
        events |= EVENT_ORBIT;
      } else if (ball.justLaunched && ball.vy > 0 && ball.y > 600 && ball.x > 1200) {
        // The launch fell short and the ball is dropping back down the lane:
        // one ball goes back to the plunger, a multiball ball is re-launched.
        if (state.balls.length === 1) {
          const rest = plungerRest();
          ball.x = rest.x;
          ball.y = rest.y;
          ball.vx = 0;
          ball.vy = 0;
          ball.justLaunched = false;
          state.phase = PHASE_LAUNCH;
          state.plungerPower = 0;
          state.plungerCharging = false;
        } else {
          ball.vy = -(1300 + random() * 200);
          ball.y = 640;
        }
      }
    }

    for (let index = state.balls.length - 1; index >= 0; index -= 1) {
      const ball = state.balls[index];
      if (!ball) continue;
      if (state.phase === PHASE_LAUNCH) break;
      events |= stepBallPhysics(ball, dt, input);
      if (events & EVENT_OVER) break;
    }

    // Multiball ends when only one ball is left: the lanterns reset for the
    // next cycle, and the jackpot grows.
    if (state.missions.multiball && state.balls.length <= 1 && state.screen === SCREEN_PLAY) {
      const stillRiding = state.balls.some((ball) => ball.onRamp);
      if (!stillRiding) resetForNextCycle(state.missions);
    }

    // Ball search, like a real table: a ball that has barely moved in three
    // seconds gets a small kick, so no ball can ever sit still on the table.
    for (const ball of state.balls) {
      if (ball.onRamp || state.phase !== PHASE_PLAY) continue;
      if (ball.anchorTime === undefined) {
        ball.anchorX = ball.x;
        ball.anchorY = ball.y;
        ball.anchorTime = state.elapsed;
      }
      if (state.elapsed - ball.anchorTime > 3) {
        const moved = Math.hypot(ball.x - ball.anchorX, ball.y - ball.anchorY);
        if (moved < 40) {
          ball.vx += (random() - 0.5) * 320;
          ball.vy -= 180;
        }
        ball.anchorX = ball.x;
        ball.anchorY = ball.y;
        ball.anchorTime = state.elapsed;
      }
    }
    return events;
  }

  function finishGame() {
    state.screen = SCREEN_OVER;
    if (state.score > state.best) {
      state.best = state.score;
      state.newBest = true;
    }
  }

  reset();
  return {
    state, reset, step, nudge, setAudio, finishGame, serveBall,
    flippers, particles, walls, posts,
    nextLantern() { return nextLantern(state.missions); },
    lanternsLit() { return lanternsLit(state.missions); },
    multiplier() { return activeMultiplier(state.missions); },
    comboMultiplier() { return comboMultiplier(state.missions); },
  };
}
