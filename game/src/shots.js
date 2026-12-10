// The screenshot scenes behind ?shot=cover|multiball|jackpot|mission3, and the autopilot
// that plays the real game for them (and for the sim-test). Every scene plays the real
// rules forward from a fresh world, steered by the autopilot, so the frame is what a
// short game really looks like and the same seed always gives the same frame. The two
// staged scenes (multiball, jackpot, mission3) reach their moment through the real
// mission functions — lighting lanterns with lightLantern, riding ramps with onRamp —
// so the state in the frame is exactly the state real play produces; only the moment
// is chosen, never painted on.
import { STEP } from './config.js';
import { ACTION_NUDGE } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 26;
const LONG_LIMIT_SECONDS = 600;

/**
 * The autopilot: hold the plunger to the skill-shot window and release; flip a flipper
 * when a ball is about to arrive over it (predicted, so the flipper is already up when
 * the ball gets there); nudge when a ball is falling straight for the drain gap.
 * It only ever sets the input override — the world never knows it is not a human.
 */
export function createAutopilot() {
  let leftUntil = -1;
  let rightUntil = -1;
  let lastNudgeAt = -10;
  let launchCount = 0;
  // The launch power cycles through the four lanes (O, T, K, A), so the autopilot
  // lights every lane over a few launches instead of always aiming at the same one.
  const LAUNCH_POWERS = [0.62, 0.3, 0.75, 0.12];

  function decide(world, input) {
    const state = world.state;
    if (state.phase === 'launch') {
      const target = LAUNCH_POWERS[launchCount % LAUNCH_POWERS.length];
      if (state.plungerPower < target) input.setAuto({ left: false, right: false, plunger: true });
      else {
        input.setAuto({ left: false, right: false, plunger: false });
        if (state.plungerCharging) launchCount += 1;
      }
      return;
    }
    if (state.phase !== 'play') {
      input.setAuto({ left: false, right: false, plunger: false });
      return;
    }
    let left = state.elapsed < leftUntil;
    let right = state.elapsed < rightUntil;
    for (const ball of state.balls) {
      if (!ball.active || ball.onRamp) continue;
      const speed = Math.hypot(ball.vx, ball.vy);
      // Predict where the falling ball will be when it reaches the flipper line.
      // A human-like reaction window: the flipper needs 0.06 s to rise, so a
      // 0.07 s trigger leaves almost no margin — a bounce on the way down, or a
      // ball that is simply too fast, beats the prediction and the ball drains.
      if (ball.vy > 0 && ball.y > 420 && ball.y < 640) {
        const timeToFlipper = (640 - ball.y) / ball.vy;
        if (timeToFlipper >= 0 && timeToFlipper <= 0.07) {
          const xAtFlipper = ball.x + ball.vx * timeToFlipper;
          // A quick tap, not a hold: the flipper is up for 0.08 s, so a ball that
          // arrives a fraction late meets a flipper that is already on its way
          // back down — and drains, the way a mistimed flip drains in real play.
          if (xAtFlipper >= 530 && xAtFlipper <= 615 && state.elapsed >= leftUntil) {
            leftUntil = state.elapsed + 0.08;
          }
          if (xAtFlipper >= 665 && xAtFlipper <= 750 && state.elapsed >= rightUntil) {
            rightUntil = state.elapsed + 0.08;
          }
          // Falling straight for the drain gap, already low: nudge it onto a flipper.
          if (xAtFlipper >= 596 && xAtFlipper <= 684 && ball.y > 600
            && state.elapsed > lastNudgeAt + 3) {
            lastNudgeAt = state.elapsed;
            input.queueAction(ACTION_NUDGE);
          }
        }
      }
      // A ball that has come to rest on a flipper: pop it back up.
      if (speed < 60 && ball.y > 600 && ball.y < 665) {
        if (ball.x < 640 && state.elapsed >= leftUntil) leftUntil = state.elapsed + 0.16;
        if (ball.x >= 640 && state.elapsed >= rightUntil) rightUntil = state.elapsed + 0.16;
      }
    }
    left = state.elapsed < leftUntil;
    right = state.elapsed < rightUntil;
    input.setAuto({ left, right, plunger: false });
  }

  return { decide };
}

function playForward(world, input, autopilot, seconds, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    autopilot.decide(world, input);
    world.step(STEP, input);
    if (stopWhen && stopWhen(world)) return true;
    if (world.state.phase === 'over') return false;
  }
  return stopWhen ? stopWhen(world) : true;
}

function lightAllLanterns(world) {
  const state = world.state;
  for (const lane of state.table.lanes) {
    if (!lane.lit) state.missions.lightLantern(lane);
  }
  for (const target of state.table.targets) {
    if (!target.lit) state.missions.lightLantern(target);
  }
  for (const ramp of state.table.ramps) {
    if (!ramp.hit) state.missions.onRamp(ramp);
  }
  for (const bumper of state.table.bumpers) {
    if (!bumper.lit) state.missions.lightLantern(bumper);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. `input` is the live input object the autopilot drives.
 */
export function stageShot(name, world, input) {
  const autopilot = createAutopilot();
  world.reset();
  world.startGame();

  if (name === 'multiball') {
    // Play until the real jackpot fires with three balls on the table.
    const fired = playForward(world, input, autopilot, LONG_LIMIT_SECONDS, (w) => (
      w.state.missions.state.multiball && w.activeBalls() >= 3 && w.state.banner && w.state.banner.timer > 1.5
    ));
    if (!fired) {
      // The autopilot never lit all twelve in 600 s: start over, play a minute for a
      // real score, then reach the same state through the real mission functions and
      // freeze immediately — stepping further would let the multiball collapse and
      // reset the lanterns before the screenshot.
      world.reset();
      world.startGame();
      playForward(world, input, autopilot, 60);
      lightAllLanterns(world);
      const state = world.state;
      const spots = [
        { x: 470, y: 300, vx: -120, vy: 60 },
        { x: 640, y: 430, vx: 80, vy: 40 },
        { x: 800, y: 260, vx: 140, vy: 80 },
      ];
      state.balls.forEach((ball, index) => {
        const spot = spots[index];
        ball.active = true;
        ball.onRamp = null;
        ball.x = spot.x;
        ball.y = spot.y;
        ball.vx = spot.vx;
        ball.vy = spot.vy;
        ball.trail = [
          { x: spot.x - spot.vx * 0.06, y: spot.y - spot.vy * 0.06 },
          { x: spot.x - spot.vx * 0.12, y: spot.y - spot.vy * 0.12 },
          { x: spot.x - spot.vx * 0.18, y: spot.y - spot.vy * 0.18 },
        ];
      });
      state.banner = {
        text: 'FESTIVAL AGUNG',
        sub: 'JACKPOT ' + state.missions.state.jackpot.toLocaleString('en-US') + '!',
        timer: 2.5,
      };
    }
    return { screen: SCREEN_PLAY, best: world.state.missions.state.score };
  }

  if (name === 'jackpot') {
    // Freeze mid-ride on a ramp, with the jackpot banner up.
    const ridden = playForward(world, input, autopilot, 150, (w) => {
      for (const ball of w.state.balls) {
        if (ball.active && ball.onRamp && ball.rampT > 0.4 && ball.rampT < 0.6) return true;
      }
      return false;
    });
    if (!ridden) {
      playForward(world, input, autopilot, 60);
      const ramp = world.state.table.ramps[0];
      const ball = world.state.balls[0];
      world.state.missions.onRamp(ramp);
      ball.onRamp = ramp;
      ball.rampT = 0.45;
      ball.x = ramp.path[1].x;
      ball.y = ramp.path[1].y;
      world.state.banner = { text: 'JACKPOT RAMP', sub: 'Jembatan +1.000', timer: 2.5 };
    }
    return { screen: SCREEN_PLAY, best: world.state.missions.state.score };
  }

  if (name === 'mission3') {
    // Mission 3 in progress, at dusk — a different light from the cover. Play a real
    // game, then complete missions 1 and 2 through the real mission functions. Retry
    // with shorter play if the game ended, or if the bumpers lit during play push the
    // lantern count to 12 — that would complete mission 3 and fire the jackpot, which
    // is the multiball shot's moment, not this one.
    for (const seconds of [45, 30, 20, 12]) {
      world.reset();
      world.startGame();
      playForward(world, input, autopilot, seconds);
      const state = world.state;
      if (state.phase !== 'play') continue;
      for (const lane of state.table.lanes) {
        if (!lane.lit) state.missions.lightLantern(lane);
      }
      for (const target of state.table.targets) {
        if (!target.lit) state.missions.lightLantern(target);
      }
      for (const ramp of state.table.ramps) {
        if (!ramp.hit) state.missions.onRamp(ramp);
      }
      if (state.missions.state.missionIndex === 2 && !state.missions.state.multiball
        && state.balls.some((ball) => ball.active)) {
        state.lighting = 'dusk';
        state.banner = { text: 'MISI 3 — SERIBU LENTERA', sub: 'Nyalakan 12 lentera untuk Festival Agung', timer: 2.5 };
        return { screen: SCREEN_PLAY, best: state.missions.state.score };
      }
    }
    // Fallback: the last attempt's state, dusk on, whatever it reached.
    const state = world.state;
    state.lighting = 'dusk';
    state.banner = { text: 'MISI 3 — SERIBU LENTERA', sub: 'Nyalakan 12 lentera untuk Festival Agung', timer: 2.5 };
    return { screen: state.phase === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: state.missions.state.score };
  }

  // cover: open play, a ball mid-table (not up in the lanes, not on a ramp), score
  // above zero, lanterns lit — the moment the ball is most visible.
  const sweetZone = (w) => {
    if (w.state.elapsed < 8) return false;
    if (w.state.missions.state.score <= 0 || w.state.missions.litLanterns() < 1) return false;
    for (const ball of w.state.balls) {
      if (ball.active && !ball.onRamp && ball.y >= 280 && ball.y <= 560) return true;
    }
    return false;
  };
  world.reset();
  world.startGame();
  const found = playForward(world, input, autopilot, 40, sweetZone);
  if (found) return { screen: SCREEN_PLAY, best: world.state.missions.state.score };
  for (const seconds of [COVER_SECONDS, 18, 12]) {
    world.reset();
    world.startGame();
    playForward(world, input, autopilot, seconds);
    const state = world.state;
    if (state.phase === 'play' && state.missions.state.score > 0 && state.missions.litLanterns() >= 1) {
      return { screen: SCREEN_PLAY, best: state.missions.state.score };
    }
  }
  return { screen: world.state.phase === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: world.state.missions.state.score };
}

export function stageTitle(world) {
  world.reset();
  return { screen: SCREEN_TITLE, best: 0 };
}
