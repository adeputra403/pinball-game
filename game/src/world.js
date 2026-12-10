// The game's rules and state, with no drawing and no browser in it: the portrait table,
// the balls, the plunger, the flippers, the drain, ball save, nudge and tilt, and the
// wiring between the table's elements and the missions. step() advances one fixed step.
// Nothing here allocates after createWorld returns, and nothing uses Math.random or
// Date.now — the seeded random passed in is the only source of chance.
import {
  BALLS_PER_GAME, BALL_SAVE_SECONDS, DRAIN, FIELD, LANE_BOTTOM, LANE_TOP, MISSIONS,
  NUDGE, PLUNGER, RAMP_MIN_SPEED, SKILL_SHOT_POINTS, STEP, TABLE_CENTRE_X,
} from './config.js';
import { createAudio } from './audio.js';
import { createFlippers, flipperSegment, flipperSurfaceVelocity, updateFlipper } from './flippers.js';
import { createMissions } from './missions.js';
import { createParticles } from './particles.js';
import {
  closestOnSegment, collideCircle, collideSegment, createBall, integrateBall, updateRampRide,
} from './physics.js';
import { createTable, laneUnderBall, rampMouthUnderBall, sideLaneUnderBall } from './table.js';
import { ACTION_MUTE, ACTION_NUDGE } from './input.js';

export const PHASE_TITLE = 'title';
export const PHASE_LAUNCH = 'launch';
export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';

function formatNumber(value) {
  return Math.floor(value).toLocaleString('en-US');
}

function circleHitsRect(ball, target) {
  const cx = Math.max(target.x - target.w / 2, Math.min(ball.x, target.x + target.w / 2));
  const cy = Math.max(target.y - target.h / 2, Math.min(ball.y, target.y + target.h / 2));
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  return dx * dx + dy * dy < ball.r * ball.r;
}

export function createWorld(random) {
  let table = createTable();
  let missions = createMissions(table);
  const flippers = createFlippers();
  const particles = createParticles();
  const audio = createAudio();
  const balls = [createBall(PLUNGER.ballX, PLUNGER.ballY), createBall(PLUNGER.ballX, PLUNGER.ballY), createBall(PLUNGER.ballX, PLUNGER.ballY)];

  const state = {
    phase: PHASE_TITLE,
    table, missions, flippers, particles, audio, balls,
    ballsLeft: BALLS_PER_GAME,
    plungerPower: 0,
    plungerCharging: false,
    ballSaveTimer: 0,
    tiltTimer: 0,
    nudgeTimes: [],
    banner: null,
    dmd: 'Nyalakan 12 lentera sebelum bola terakhir jatuh.',
    shake: 0,
    lighting: 'night',
    elapsed: 0,
    skillCandidate: false,
    skillPower: 0,
  };

  function activeBalls() {
    let count = 0;
    for (const ball of balls) if (ball.active) count += 1;
    return count;
  }

  function setBanner(text, sub) {
    state.banner = { text, sub: sub || '', timer: 2.5 };
  }

  function handleMissionResult(result, x, y) {
    if (!result) return;
    if (result.kind === 'mission') {
      setBanner('MISI ' + result.mission.id + ' SELESAI', result.mission.name + '  +' + formatNumber(result.reward));
      state.dmd = result.mission.name + ' selesai — ' + MISSIONS[missions.state.missionIndex].name + ' berikutnya.';
      audio.playMission();
      particles.celebrate(x, y);
    } else if (result.kind === 'jackpot') {
      setBanner('FESTIVAL AGUNG', 'JACKPOT ' + formatNumber(result.jackpot) + '!');
      state.dmd = 'FESTIVAL AGUNG — multiball 3 bola!';
      audio.playJackpot();
      particles.celebrate(640, 300);
      spawnMultiballBalls();
    }
  }

  function spawnMultiballBalls() {
    const spots = [{ x: 500, y: 200, vx: -90 }, { x: 780, y: 240, vx: 90 }];
    let placed = 0;
    for (const ball of balls) {
      if (ball.active || placed >= spots.length) continue;
      const spot = spots[placed];
      ball.active = true;
      ball.x = spot.x;
      ball.y = spot.y;
      ball.vx = spot.vx;
      ball.vy = 120;
      ball.trail = [];
      placed += 1;
    }
  }

  function placeBallInPlunger(ball) {
    ball.active = true;
    ball.x = PLUNGER.ballX;
    ball.y = PLUNGER.ballY;
    ball.vx = 0;
    ball.vy = 0;
    ball.onRamp = null;
    ball.rampT = 0;
    ball.trail = [];
  }

  function launchCurrentBall() {
    const ball = balls[0];
    const power = state.plungerPower;
    state.skillPower = power;
    state.plungerPower = 0;
    state.plungerCharging = false;
    ball.vy = -(PLUNGER.minSpeed + power * (PLUNGER.maxSpeed - PLUNGER.minSpeed));
    ball.vx = 0;
    missions.state.stats.launches += 1;
    state.ballSaveTimer = BALL_SAVE_SECONDS;
    state.phase = PHASE_PLAY;
    state.dmd = 'Bola meluncur — jaga tetap hidup!';
    audio.playLaunch(power);
  }

  function exitPlunger(ball) {
    const inWindow = state.skillPower >= PLUNGER.skillLow && state.skillPower <= PLUNGER.skillHigh;
    // The launch power aims the ball: a stronger launch lands further left across the
    // lane row (power 0.62 -> lane O, 0.75 -> lane K, 0.3 -> lane T, 0.12 -> lane A),
    // so a player who varies the power can light every lane. A small seeded jitter
    // keeps two seeds from ever playing the same launch.
    ball.vx = -(300 + state.skillPower * 900) + (random() - 0.5) * 80;
    ball.vy = (random() - 0.5) * 40;
    state.skillCandidate = inWindow;
    ball.x = 908;
    ball.y = 58;
  }

  function drainBall(ball) {
    ball.active = false;
    ball.onRamp = null;
    audio.playDrain();
    state.dmd = 'Bola hilang.';
    if (state.ballSaveTimer > 0) {
      state.ballSaveTimer = 0;
      setBanner('BALL SAVE!', 'Bola kembali');
      audio.playBallSave();
      placeBallInPlunger(balls[0]);
      state.phase = PHASE_LAUNCH;
      return;
    }
    if (missions.state.multiball && activeBalls() >= 1) return; // an extra ball drained
    state.ballsLeft -= 1;
    missions.state.comboHits = 0;
    missions.state.comboMultiplier = 1;
    if (state.ballsLeft > 0) {
      placeBallInPlunger(balls[0]);
      state.phase = PHASE_LAUNCH;
      state.dmd = 'Bola ' + state.ballsLeft + ' tersisa — tahan Spasi untuk meluncurkan.';
    } else {
      state.phase = PHASE_OVER;
      audio.playGameOver();
    }
  }

  function nudge() {
    const now = state.elapsed;
    state.nudgeTimes = state.nudgeTimes.filter((time) => now - time < NUDGE.windowSeconds);
    state.nudgeTimes.push(now);
    if (state.nudgeTimes.length >= NUDGE.maxInWindow) {
      state.tiltTimer = NUDGE.tiltSeconds;
      flippers.left.dead = true;
      flippers.right.dead = true;
      setBanner('TILT!', 'Flipper mati 5 detik');
      audio.playTilt();
      state.nudgeTimes = [];
      return;
    }
    for (const ball of balls) {
      if (!ball.active || ball.onRamp) continue;
      if (ball.y < 400) continue; // only low balls can be saved by a nudge
      // Push each low ball away from the centre, towards the flipper on its side.
      const away = ball.x < TABLE_CENTRE_X ? -1 : 1;
      ball.vx += away * NUDGE.impulse;
      ball.vy -= NUDGE.impulse * 0.4;
    }
    state.shake = 1;
    audio.playNudge();
  }

  function onBumperHit(ball, bumper) {
    bumper.flash = 1;
    missions.registerHit();
    const scored = missions.award(bumper.points);
    const result = missions.onBumper(bumper);
    particles.floatText(bumper.x, bumper.y + 44, '+' + formatNumber(scored), bumper.colour, 22);
    particles.burst(bumper.x, bumper.y, bumper.colour, 10, 200);
    audio.playBumper();
    handleMissionResult(result, bumper.x, bumper.y);
    // A bumper is chaotic in real play: the kick is never perfectly straight, so the
    // ball wanders sideways over successive hits instead of bouncing forever in the
    // same spot between the bumpers and the arch. Without this the ball can loop in
    // the upper table for minutes and never reach the flippers or the drain.
    const dx = ball.x - bumper.x;
    const dy = ball.y - bumper.y;
    const dist = Math.hypot(dx, dy) || 1;
    const kick = (random() - 0.5) * 160;
    ball.vx += (-dy / dist) * kick;
    ball.vy += (dx / dist) * kick;
  }

  function collideWorld(ball) {
    for (const wall of table.walls) {
      collideSegment(ball, wall.ax, wall.ay, wall.bx, wall.by, wall.restitution);
    }
    for (const flipper of [flippers.left, flippers.right]) {
      const segment = flipperSegment(flipper);
      const closest = closestOnSegment(ball.x, ball.y, segment.ax, segment.ay, segment.bx, segment.by);
      const surface = flipperSurfaceVelocity(flipper, closest);
      collideSegment(ball, segment.ax, segment.ay, segment.bx, segment.by, 0.2, surface);
    }
    for (const bumper of table.bumpers) {
      if (collideCircle(ball, bumper.x, bumper.y, bumper.r, 1.05, 130)) onBumperHit(ball, bumper);
    }
    for (const sling of table.slingshots) {
      const face = sling.face;
      if (sling.cooldown <= 0 && collideSegment(ball, face[0].x, face[0].y, face[1].x, face[1].y, 0.6)) {
        ball.vx += sling.kick.x * 340;
        ball.vy += sling.kick.y * 340;
        sling.flash = 1;
        sling.cooldown = 0.25;
        missions.registerHit();
        const scored = missions.award(sling.points);
        particles.floatText(ball.x, ball.y - 20, '+' + formatNumber(scored), '#e8e4d8', 18);
        audio.playSlingshot();
      }
    }
    for (const target of table.targets) {
      if (target.cooldown <= 0 && circleHitsRect(ball, target)) {
        target.cooldown = 0.3;
        missions.registerHit();
        const scored = missions.award(target.points);
        const result = missions.lightLantern(target);
        particles.floatText(target.x, target.y - 30, '+' + formatNumber(scored), '#ffd54f', 22);
        particles.burst(target.x, target.y, '#ffd54f', 8, 160);
        audio.playTarget();
        if (ball.vy > 0) ball.vy = -Math.abs(ball.vy) * 0.7;
        else ball.vy = Math.abs(ball.vy) * 0.7;
        handleMissionResult(result, target.x, target.y);
      }
    }
  }

  function checkZones(ball) {
    const lane = laneUnderBall(table, ball);
    if (lane) {
      if (lane.armed) {
        lane.armed = false;
        missions.registerHit();
        const scored = missions.award(lane.points);
        const result = missions.lightLantern(lane);
        particles.floatText((lane.x0 + lane.x1) / 2, 300, '+' + formatNumber(scored), '#ffd54f', 22);
        audio.playLane(table.lanes.indexOf(lane));
        if (state.skillCandidate) {
          if (lane.id === 'lane-o') {
            missions.state.stats.skillShots += 1;
            const skillScored = missions.award(SKILL_SHOT_POINTS);
            setBanner('SKILL SHOT!', '+' + formatNumber(skillScored));
            audio.playSkillShot();
          }
          state.skillCandidate = false;
        }
        handleMissionResult(result, 640, 140);
      }
    } else if (ball.y < LANE_TOP - 20 || ball.y > LANE_BOTTOM + 30) {
      for (const laneItem of table.lanes) laneItem.armed = true;
    }

    const side = sideLaneUnderBall(table, ball);
    if (side && side.kind === 'inlane') {
      const inlane = side.lane;
      if (inlane.armed) {
        inlane.armed = false;
        missions.registerHit();
        const scored = missions.award(inlane.points);
        particles.floatText((inlane.x0 + inlane.x1) / 2, 480, '+' + formatNumber(scored), '#9a94b8', 18);
        audio.playLane(3);
        if (!inlane.lit) {
          inlane.lit = true;
          const other = table.inlanes.find((item) => item !== inlane);
          if (other.lit) {
            state.ballsLeft = Math.min(5, state.ballsLeft + 1);
            missions.state.stats.extraBalls += 1;
            for (const item of table.inlanes) item.lit = false;
            setBanner('EXTRA BALL!', '+1 bola');
            audio.playExtraBall();
            particles.celebrate(640, 300);
          }
        }
      }
    } else if (ball.y < 480 || ball.y > 580) {
      for (const inlane of table.inlanes) inlane.armed = true;
      for (const outlane of table.outlanes) outlane.armed = true;
    }

    const ramp = rampMouthUnderBall(table, ball, RAMP_MIN_SPEED);
    if (ramp) {
      ball.onRamp = ramp;
      ball.rampT = 0;
      missions.registerHit();
      const scored = missions.award(ramp.points);
      const result = missions.onRamp(ramp);
      ramp.flash = 1;
      particles.floatText(ramp.mouth.x, ramp.mouth.y - 30, '+' + formatNumber(scored), '#ffd54f', 22);
      particles.burst(ramp.mouth.x, ramp.mouth.y, '#ffc107', 10, 180);
      audio.playRamp();
      if (!state.banner || !state.banner.text.startsWith('FESTIVAL')) {
        setBanner('RAMP ' + ramp.name, '+' + formatNumber(scored));
      }
      handleMissionResult(result, ramp.mouth.x, ramp.mouth.y - 60);
    }

    if (ball.x > PLUNGER.laneLeft && ball.y < PLUNGER.exitY && ball.vy < 0) exitPlunger(ball);
  }

  function checkDrain(ball) {
    const inOutlaneLeft = ball.x >= 322 && ball.x <= 390;
    const inOutlaneRight = ball.x >= 890 && ball.x <= 918;
    if ((ball.y > DRAIN.y && ball.x > DRAIN.x0 && ball.x < DRAIN.x1)
      || ball.y > FIELD.height - 14
      || ((inOutlaneLeft || inOutlaneRight) && ball.y > 692)) {
      drainBall(ball);
    }
  }

  function reset() {
    table = createTable();
    missions = createMissions(table);
    state.table = table;
    state.missions = missions;
    state.phase = PHASE_TITLE;
    state.ballsLeft = BALLS_PER_GAME;
    state.plungerPower = 0;
    state.plungerCharging = false;
    state.ballSaveTimer = 0;
    state.tiltTimer = 0;
    state.nudgeTimes = [];
    state.banner = null;
    state.dmd = 'Nyalakan 12 lentera sebelum bola terakhir jatuh.';
    state.shake = 0;
    state.lighting = 'night';
    state.elapsed = 0;
    state.skillCandidate = false;
    state.skillPower = 0;
    flippers.left.dead = false;
    flippers.right.dead = false;
    flippers.left.pressed = false;
    flippers.right.pressed = false;
    for (const ball of balls) {
      ball.active = false;
      ball.onRamp = null;
      ball.trail = [];
    }
  }

  function startGame() {
    reset();
    state.phase = PHASE_LAUNCH;
    placeBallInPlunger(balls[0]);
    state.dmd = 'Tahan Spasi lalu lepas untuk meluncurkan.';
  }

  /**
   * One fixed step. `input` is the live input object; in shot staging and the sim-test
   * the autopilot drives the same object instead.
   */
  function step(dt, input) {
    state.elapsed += dt;
    particles.update(dt);
    for (const bumper of table.bumpers) bumper.flash = Math.max(0, bumper.flash - dt * 3);
    for (const ramp of table.ramps) ramp.flash = Math.max(0, ramp.flash - dt * 2);
    for (const sling of table.slingshots) {
      sling.flash = Math.max(0, sling.flash - dt * 3);
      sling.cooldown = Math.max(0, sling.cooldown - dt);
    }
    for (const target of table.targets) target.cooldown = Math.max(0, target.cooldown - dt);
    if (state.banner) {
      state.banner.timer -= dt;
      if (state.banner.timer <= 0) state.banner = null;
    }
    if (state.ballSaveTimer > 0) state.ballSaveTimer -= dt;
    if (state.tiltTimer > 0) {
      state.tiltTimer -= dt;
      if (state.tiltTimer <= 0) {
        flippers.left.dead = false;
        flippers.right.dead = false;
      }
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 8);
    audio.playMusicTick();

    const actions = input.takeActions();
    if (actions & ACTION_NUDGE) nudge();
    if (actions & ACTION_MUTE) audio.setMuted(!audio.isMuted());

    if (state.phase === PHASE_TITLE || state.phase === PHASE_OVER) return;

    flippers.left.pressed = input.flipperLeft() && state.tiltTimer <= 0;
    flippers.right.pressed = input.flipperRight() && state.tiltTimer <= 0;
    updateFlipper(flippers.left, dt);
    updateFlipper(flippers.right, dt);

    if (state.phase === PHASE_LAUNCH) {
      if (input.plungerHeld()) {
        state.plungerCharging = true;
        state.plungerPower = Math.min(1, state.plungerPower + PLUNGER.chargeRate * dt);
      } else if (state.plungerCharging) {
        launchCurrentBall();
      }
      return;
    }

    missions.tick(dt);
    for (const ball of balls) {
      if (!ball.active) continue;
      if (ball.onRamp) {
        updateRampRide(ball, ball.onRamp, dt);
        continue;
      }
      for (let sub = 0; sub < 2; sub += 1) {
        integrateBall(ball, dt / 2);
        collideWorld(ball);
      }
      checkZones(ball);
      if (ball.active) checkDrain(ball);
    }

    if (missions.state.multiball && activeBalls() === 1) {
      missions.resetCycle();
      setBanner('SIKLUS BARU', 'Jackpot naik jadi ' + formatNumber(missions.state.jackpot));
      state.dmd = 'Lentera padam lagi — jackpot berikutnya ' + formatNumber(missions.state.jackpot) + '.';
    }
  }

  reset();
  return { state, reset, startGame, step, activeBalls };
}
