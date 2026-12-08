// Lentera Kota — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the random pattern. ?shot=cover|multiball|title|final (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot. window.advanceTime(ms) steps the
// world deterministically and window.render_game_to_text() reports the state,
// for the sim-test.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_NUDGE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createAutopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 44;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio(seed);
world.setAudio(audio);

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
  function paint() {
    renderer.draw(world, scene.screen, scene.best, scene.time);
  }
  // A resize clears the canvas (setting its width resets the bitmap), so
  // repaint the staged scene whenever one lands — a late resize after the
  // first paint must not leave a blank frame for the screenshot.
  window.addEventListener('resize', paint);
  let painted = 0;
  function paintTwice() {
    paint();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintTwice);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintTwice);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function setScreen(next) {
    screen = next;
    world.state.screen = next;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    setScreen(SCREEN_PLAY);
    audio.resume();
    audio.startMusic();
    announce('Lentera Kota. Nyalakan 12 lentera sebelum bola terakhir drain.');
  }

  function endGame() {
    world.finishGame();
    setScreen(SCREEN_OVER);
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Festival selesai. Skor ${world.state.score}. Terbaik ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      announce(audio.isMuted() ? 'Suara mati.' : 'Suara hidup.');
    }
    if (actions & ACTION_NUDGE) {
      audio.resume();
      world.step(0, { left: false, right: false, plungerHeld: false, nudge: true });
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      setScreen(SCREEN_PLAY);
      announce('Main lagi.');
    }
  }

  function stepWorld() {
    const events = world.step(STEP, {
      left: input.leftFlipper(),
      right: input.rightFlipper(),
      plungerHeld: input.plungerHeld(),
      nudge: false,
    });
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        time += STEP;
        stepWorld();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, time);
  }

  // The flipper sounds follow the key press directly, so the snap is instant.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyZ' || event.code === 'ShiftLeft' || event.code === 'ArrowLeft') audio.playFlipperSnap('left');
    if (event.code === 'Slash' || event.code === 'ShiftRight' || event.code === 'ArrowRight') audio.playFlipperSnap('right');
  });

  // Leaving the tab pauses a running game rather than letting balls drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Jeda.');
    }
  });

  /** Deterministic hooks for the sim-test: step the world by hand. */
  window.advanceTime = function advanceTime(milliseconds) {
    const steps = Math.round(milliseconds / 1000 / STEP);
    for (let index = 0; index < steps; index += 1) {
      time += STEP;
      world.step(STEP, { left: false, right: false, plungerHeld: false, nudge: false });
    }
  };
  window.render_game_to_text = function renderGameToText() {
    const state = world.state;
    return JSON.stringify({
      screen,
      score: state.score,
      ballsLeft: state.ballsLeft,
      ballsInPlay: state.balls.length,
      lanternsLit: world.lanternsLit(),
      mission: state.missions.missionIndex + 1,
      multiplier: world.multiplier(),
      jackpot: state.missions.jackpotValue,
      jackpotsWon: state.missions.jackpotsWon,
      extraBallsWon: state.missions.extraBallsWon,
      stats: state.stats,
    });
  };
  /** The sim-test drives the game through this handle. */
  window.__game = {
    world, input, audio, startGame, endGame, setScreen(value) { screen = value; },
    /** Play `seconds` of game time with the autopilot and report the state. */
    simulate(seconds, skill) {
      if (screen !== SCREEN_PLAY) startGame();
      const pilot = createAutopilot(world, createRandom(seed ^ 0x9e3779b9), skill ?? 'good');
      let events = 0;
      let over = false;
      for (let index = 0; index < seconds / STEP; index += 1) {
        events = world.step(STEP, pilot());
        if (events & EVENT_OVER) {
          over = true;
          endGame();
          break;
        }
      }
      return JSON.parse(window.render_game_to_text());
    },
    /** Call every sound function once, headless: the paths must run clean. */
    testAudio() {
      audio.resume();
      const calls = [
        () => audio.playFlipperSnap('left'),
        () => audio.playFlipperSnap('right'),
        () => audio.playBumperThunk(0),
        () => audio.playBumperThunk(1),
        () => audio.playBumperThunk(2),
        () => audio.playRampWhoosh(),
        () => audio.playLaneChime(523),
        () => audio.playLaneChime(587),
        () => audio.playLaneChime(659),
        () => audio.playLaneChime(784),
        () => audio.playTargetDing(),
        () => audio.playSlingshotCrack(),
        () => audio.playKnocker(),
        () => audio.playJackpotFanfare(),
        () => audio.playCrowdCheer(),
        () => audio.playChargeTick(0.5),
        () => audio.playEndOfBallBonus(4),
        () => audio.playSkillShot(),
        () => audio.playBallSave(),
        () => audio.playDrain(),
        () => audio.playTiltAlarm(),
        () => audio.playNudgeThud(),
      ];
      for (const call of calls) call();
      audio.setMuted(true);
      const muted = audio.isMuted();
      audio.setMuted(false);
      return { calls: calls.length, mutedWorks: muted && !audio.isMuted() };
    },
  };

  announce('Lentera Kota. Tekan Enter atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
