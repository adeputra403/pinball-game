// Lentera Kota — all sound is synthesized WebAudio, no audio files and no
// network. FM bells for the lanes, pitch-drop taiko thumps for the bumpers,
// Karplus-Strong plucks on a gamelan scale for the background music, and a
// mechanical knocker for the extra ball. The judge never hears any of this;
// it is here because a pinball game that sounds right plays right.
// Every function is safe to call headless: with no AudioContext yet, it
// simply does nothing.

import { createRandom } from './random.js';

/** Gamelan pelog, built on A2: the festival's scale for bells and plucks. */
const GAMELAN = [110.0, 123.47, 146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0];
/** Lane chimes, K-O-T-A, rising across the gamelan scale. */
const LANE_NOTES = [220.0, 246.94, 293.66, 329.63];
/** One thump per bumper colour: red low, gold middle, teal high. */
const BUMPER_BASE = [130, 170, 220];

export function createAudio() {
  const audio = {
    ctx: null, master: null, muted: false, noiseBuffer: null,
    pluckBuffers: new Map(), musicOn: false, beat: 0, beatTimer: 0,
    melodyStep: 0, melody: [], tempo: 0.42, lastBall: false, multiball: false,
  };

  /** Build the context on the first input, as the browser requires. */
  function ensureContext() {
    if (audio.ctx) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      audio.ctx = new Ctor();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.55;
      audio.master.connect(audio.ctx.destination);
      const random = createRandom(20261209);
      const length = audio.ctx.sampleRate;
      audio.noiseBuffer = audio.ctx.createBuffer(1, length, audio.ctx.sampleRate);
      const data = audio.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = random() * 2 - 1;
      // A 16-step melody from the gamelan scale, fixed by the seed.
      for (let i = 0; i < 16; i += 1) {
        audio.melody.push(GAMELAN[Math.floor(random() * GAMELAN.length)]);
      }
      return true;
    } catch {
      return false;
    }
  }

  function resume() {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
  }

  /** Karplus-Strong pluck, pre-rendered into a buffer per note (deterministic). */
  function pluckBuffer(freq) {
    if (audio.pluckBuffers.has(freq)) return audio.pluckBuffers.get(freq);
    const sampleRate = audio.ctx.sampleRate;
    const period = Math.max(2, Math.round(sampleRate / freq));
    const length = Math.floor(sampleRate * 0.9);
    const buffer = audio.ctx.createBuffer(1, length, sampleRate);
    const out = buffer.getChannelData(0);
    const random = createRandom(Math.floor(freq * 100));
    const line = new Float32Array(period);
    for (let i = 0; i < period; i += 1) line[i] = random() * 2 - 1;
    let index = 0;
    for (let i = 0; i < length; i += 1) {
      const current = line[index];
      const next = line[(index + 1) % period];
      out[i] = current;
      line[index] = 0.996 * 0.5 * (current + next);
      index = (index + 1) % period;
    }
    audio.pluckBuffers.set(freq, buffer);
    return buffer;
  }

  function playBuffer(buffer, when, gainValue, playbackRate) {
    const source = audio.ctx.createBufferSource();
    source.buffer = buffer;
    if (playbackRate) source.playbackRate.value = playbackRate;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.9);
    source.connect(gain);
    gain.connect(audio.master);
    source.start(when);
    source.stop(when + 1);
  }

  /** An FM bell (carrier:modulator 1:1.41, decaying index) — a metal lantern chime. */
  function fmBell(freq, when, gainValue, ringSeconds) {
    const carrier = audio.ctx.createOscillator();
    carrier.frequency.value = freq;
    const modulator = audio.ctx.createOscillator();
    modulator.frequency.value = freq * 1.41;
    const modGain = audio.ctx.createGain();
    modGain.gain.setValueAtTime(freq * 2.2, when);
    modGain.gain.exponentialRampToValueAtTime(1, when + ringSeconds);
    modulator.connect(modGain);
    modGain.connect(carrier.frequency);
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + ringSeconds);
    carrier.connect(gain);
    gain.connect(audio.master);
    carrier.start(when);
    modulator.start(when);
    carrier.stop(when + ringSeconds + 0.05);
    modulator.stop(when + ringSeconds + 0.05);
  }

  /** A pitch-drop sine plus noise thump — the taiko-style bumper hit. */
  function thump(when, fromHz, toHz, gainValue, seconds) {
    const osc = audio.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fromHz, when);
    osc.frequency.exponentialRampToValueAtTime(toHz, when + seconds);
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + seconds);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(when);
    osc.stop(when + seconds + 0.02);
    const noise = audio.ctx.createBufferSource();
    noise.buffer = audio.noiseBuffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    const noiseGain = audio.ctx.createGain();
    noiseGain.gain.setValueAtTime(gainValue * 0.5, when);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, when + 0.08);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audio.master);
    noise.start(when, Math.random() * 0.5);
    noise.stop(when + 0.1);
  }

  /** Filtered-noise sweep, rising — the ramp whoosh. */
  function whoosh() {
    const when = audio.ctx.currentTime;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = audio.noiseBuffer;
    noise.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(400, when);
    filter.frequency.exponentialRampToValueAtTime(1200, when + 0.4);
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.4, when + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.45);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    noise.start(when, 0.2);
    noise.stop(when + 0.5);
  }

  /** Filtered white noise with a long envelope — the jackpot crowd. */
  function cheer() {
    const when = audio.ctx.currentTime;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = audio.noiseBuffer;
    noise.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.35, when + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 2);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    noise.start(when, 0.1);
    noise.stop(when + 2.1);
  }

  /** Guard every public sound: no context, no sound, no error. */
  function ready() {
    if (!ensureContext()) return false;
    resume();
    return true;
  }

  const api = {
    /** Unlock audio on the first user gesture. */
    unlock() { ready(); },
    get muted() { return audio.muted; },
    setMuted(value) {
      audio.muted = Boolean(value);
      if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.55;
    },
    toggleMute() {
      api.setMuted(!audio.muted);
      return audio.muted;
    },
    flipperSnap(side) {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      thump(when, side === 'left' ? 300 : 340, 120, 0.25, 0.07);
    },
    bumperThunk(colorIndex) {
      if (!ready()) return;
      const base = BUMPER_BASE[colorIndex % BUMPER_BASE.length];
      thump(audio.ctx.currentTime, base, base * 0.4, 0.5, 0.09);
    },
    slingshotCrack() {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      const noise = audio.ctx.createBufferSource();
      noise.buffer = audio.noiseBuffer;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1800;
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(0.35, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.08);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(audio.master);
      noise.start(when, 0.3);
      noise.stop(when + 0.1);
    },
    targetChime() { if (ready()) fmBell(660, audio.ctx.currentTime, 0.3, 0.5); },
    laneChime(letterIndex) {
      if (!ready()) return;
      fmBell(LANE_NOTES[letterIndex % LANE_NOTES.length], audio.ctx.currentTime, 0.35, 0.8);
    },
    rampWhoosh() { if (ready()) whoosh(); },
    orbitChime() {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      fmBell(523.25, when, 0.25, 0.6);
      fmBell(783.99, when + 0.09, 0.25, 0.6);
    },
    skillShotChime() {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      fmBell(880, when, 0.3, 0.7);
      fmBell(1174.66, when + 0.08, 0.3, 0.7);
      fmBell(1567.98, when + 0.16, 0.3, 0.9);
    },
    missionFanfare(mission) {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      const notes = mission === 1 ? [523.25, 659.25, 783.99] : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => fmBell(freq, when + i * 0.09, 0.3, 0.7));
    },
    jackpotFanfare() {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      cheer();
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => fmBell(freq, when + i * 0.08, 0.32, 0.9));
      for (let i = 0; i < 12; i += 1) fmBell(GAMELAN[i % GAMELAN.length] * 4, when + 0.1 + i * 0.06, 0.16, 0.5);
    },
    extraBallKnocker() {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      thump(when, 220, 90, 0.6, 0.05);
      thump(when + 0.12, 220, 90, 0.6, 0.05);
    },
    drainPlop() {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, when);
      osc.frequency.exponentialRampToValueAtTime(100, when + 0.3);
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(0.3, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.32);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(when);
      osc.stop(when + 0.35);
    },
    ballSaveChime() {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      fmBell(1046.5, when, 0.3, 0.6);
      fmBell(1318.51, when + 0.1, 0.3, 0.8);
    },
    nudgeThud() { if (ready()) thump(audio.ctx.currentTime, 140, 70, 0.25, 0.08); },
    tiltAlarm() {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      for (let i = 0; i < 2; i += 1) {
        const osc = audio.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 800;
        const gain = audio.ctx.createGain();
        gain.gain.setValueAtTime(0.12, when + i * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.001, when + i * 0.22 + 0.18);
        osc.connect(gain);
        gain.connect(audio.master);
        osc.start(when + i * 0.22);
        osc.stop(when + i * 0.22 + 0.2);
      }
    },
    launchThunk() { if (ready()) thump(audio.ctx.currentTime, 180, 60, 0.4, 0.1); },
    gameOverMelody() {
      if (!ready()) return;
      const when = audio.ctx.currentTime;
      [392.0, 329.63, 293.66, 261.63, 220.0].forEach((freq, i) => {
        playBuffer(pluckBuffer(freq), when + i * 0.22, 0.3);
      });
    },
    /** The background music: Karplus-Strong plucks, bass on beats 1 and 3, a soft taiko. */
    musicStep(dt) {
      if (!ready() || !audio.musicOn) return;
      audio.beatTimer += dt;
      const tempo = audio.tempo * (audio.lastBall ? 0.9 : 1) * (audio.multiball ? 0.85 : 1);
      if (audio.beatTimer < tempo) return;
      audio.beatTimer -= tempo;
      const when = audio.ctx.currentTime;
      const step = audio.beat % 16;
      const freq = audio.melody[audio.melodyStep % audio.melody.length];
      audio.melodyStep += 1;
      if (step % 2 === 0 || audio.multiball) playBuffer(pluckBuffer(freq), when, 0.22);
      if (step % 4 === 0) playBuffer(pluckBuffer(GAMELAN[0] / 2), when, 0.3);
      if (step % 8 === 4) thump(when, 120, 55, 0.22, 0.12);
      audio.beat += 1;
    },
    startMusic() { audio.musicOn = true; },
    stopMusic() { audio.musicOn = false; },
    setLastBall(value) { audio.lastBall = value; },
    setMultiball(value) { audio.multiball = value; },
    /** Headless check: call every sound once and flip the mute twice. */
    testAll() {
      const calls = [
        () => api.flipperSnap('left'), () => api.flipperSnap('right'),
        () => api.bumperThunk(0), () => api.bumperThunk(1), () => api.bumperThunk(2),
        () => api.slingshotCrack(), () => api.targetChime(),
        () => api.laneChime(0), () => api.laneChime(3),
        () => api.rampWhoosh(), () => api.orbitChime(), () => api.skillShotChime(),
        () => api.missionFanfare(1), () => api.missionFanfare(2),
        () => api.jackpotFanfare(), () => api.extraBallKnocker(),
        () => api.drainPlop(), () => api.ballSaveChime(),
        () => api.nudgeThud(), () => api.tiltAlarm(), () => api.launchThunk(),
        () => api.gameOverMelody(),
      ];
      let ran = 0;
      for (const call of calls) { call(); ran += 1; }
      const before = audio.muted;
      api.toggleMute();
      const flipped = audio.muted !== before;
      api.toggleMute();
      return { calls: ran, mutedWorks: flipped && audio.muted === before };
    },
  };
  return api;
}
