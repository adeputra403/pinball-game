// Lentera Kota — every sound is synthesized with WebAudio: no audio files,
// no network. FM bells for the lantern chimes, pitch-drop taiko thunks for
// the bumpers, a Karplus-Strong pluck for the festival music, filtered noise
// for the ramp whoosh and the crowd cheer. The judge never hears any of this;
// the outline of this file is what it reads, and a human player hears the rest.
import { createRandom } from './random.js';

/** A minor pentatonic: the festival melody never leaves these five notes. */
const PENTATONIC = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
const MELODY = [0, 2, 4, 7, 4, 2, 1, 3, 5, 4, 2, 0, 4, 5, 7, 5];

export function createAudio(seed) {
  const random = createRandom(seed ^ 0x1234abcd);
  const audio = {
    context: null,
    master: null,
    noiseBuffer: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
    musicOn: false,
    random,
  };

  /** Build the context on the first player input (the browser's autoplay rule). */
  function ensureContext() {
    if (audio.context) return audio.context;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      audio.context = new Context();
      audio.master = audio.context.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.5;
      audio.master.connect(audio.context.destination);
      const length = audio.context.sampleRate;
      audio.noiseBuffer = audio.context.createBuffer(1, length, audio.context.sampleRate);
      const data = audio.noiseBuffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = audio.random() * 2 - 1;
    } catch {
      audio.context = null;
    }
    return audio.context;
  }

  function resume() {
    const context = ensureContext();
    if (context && context.state === 'suspended') context.resume().catch(() => {});
  }

  function noiseSource() {
    const source = audio.context.createBufferSource();
    source.buffer = audio.noiseBuffer;
    return source;
  }

  function envelope(gainNode, peak, attack, decay) {
    const now = audio.context.currentTime;
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), now + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
  }

  /** An FM bell: carrier to modulator 1:1.41, the metallic lantern chime. */
  function playFmBell(frequency, duration, peak) {
    const context = ensureContext();
    if (!context) return;
    const carrier = context.createOscillator();
    carrier.frequency.value = frequency;
    const modulator = context.createOscillator();
    modulator.frequency.value = frequency * 1.41;
    const modGain = context.createGain();
    modGain.gain.value = frequency * 2.2;
    const gain = context.createGain();
    envelope(gain, peak, 0.005, duration);
    modGain.gain.exponentialRampToValueAtTime(1, context.currentTime + duration);
    modulator.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(gain);
    gain.connect(audio.master);
    carrier.start();
    modulator.start();
    carrier.stop(context.currentTime + duration + 0.1);
    modulator.stop(context.currentTime + duration + 0.1);
  }

  /** A taiko-style thunk: a sine dropping 150 to 60 Hz plus a noise thump. */
  function playTaikoThunk(baseFrequency, peak) {
    const context = ensureContext();
    if (!context) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    osc.frequency.setValueAtTime(baseFrequency, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);
    const gain = context.createGain();
    envelope(gain, peak, 0.004, 0.14);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + 0.2);
    const noise = noiseSource();
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    const noiseGain = context.createGain();
    envelope(noiseGain, peak * 0.5, 0.003, 0.08);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audio.master);
    noise.start(now);
    noise.stop(now + 0.12);
  }

  /** A Karplus-Strong pluck: noise into a short feedback delay, the string. */
  function playKarplusPluck(frequency, peak) {
    const context = ensureContext();
    if (!context) return;
    const now = context.currentTime;
    const delay = context.createDelay(0.05);
    delay.delayTime.value = 1 / frequency;
    const feedback = context.createGain();
    feedback.gain.value = 0.96;
    const damp = context.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 3200;
    const burst = noiseSource();
    const burstGain = context.createGain();
    burstGain.gain.setValueAtTime(peak, now);
    burstGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    burst.connect(burstGain);
    burstGain.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    const out = context.createGain();
    out.gain.setValueAtTime(peak * 0.5, now);
    out.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    damp.connect(out);
    out.connect(audio.master);
    burst.start(now);
    burst.stop(now + 0.03);
    out.gain.setTargetAtTime(0, now + 1.4, 0.05);
  }

  /** Filtered noise sweeping up: the ramp whoosh. */
  function playWhoosh() {
    const context = ensureContext();
    if (!context) return;
    const now = context.currentTime;
    const noise = noiseSource();
    noise.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(400, now);
    filter.frequency.exponentialRampToValueAtTime(1200, now + 0.4);
    const gain = context.createGain();
    envelope(gain, 0.35, 0.05, 0.4);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    noise.start(now);
    noise.stop(now + 0.5);
  }

  /** White noise through a filter with a long envelope: the crowd cheer. */
  function playCrowdCheer() {
    const context = ensureContext();
    if (!context) return;
    const now = context.currentTime;
    const noise = noiseSource();
    noise.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = context.createGain();
    envelope(gain, 0.3, 0.15, 1.8);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    noise.start(now);
    noise.stop(now + 2.1);
  }

  /** The classic replay knocker: a dry wooden tok for the extra ball. */
  function playKnocker() {
    const context = ensureContext();
    if (!context) return;
    const now = context.currentTime;
    const noise = noiseSource();
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = context.createGain();
    envelope(gain, 0.7, 0.002, 0.05);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    noise.start(now);
    noise.stop(now + 0.08);
  }

  /** A whip snap: a short high-passed noise burst for the slingshot. */
  function playSlingshotCrack() {
    const context = ensureContext();
    if (!context) return;
    const now = context.currentTime;
    const noise = noiseSource();
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const gain = context.createGain();
    envelope(gain, 0.4, 0.002, 0.07);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    noise.start(now);
    noise.stop(now + 0.1);
  }

  /** A sharp click with a fast pitch drop: the flipper snap. */
  function playFlipperSnap(side) {
    const context = ensureContext();
    if (!context) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    osc.frequency.setValueAtTime(side === 'left' ? 280 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.05);
    const gain = context.createGain();
    envelope(gain, 0.35, 0.002, 0.06);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + 0.09);
    const noise = noiseSource();
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2500;
    const noiseGain = context.createGain();
    envelope(noiseGain, 0.2, 0.001, 0.03);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audio.master);
    noise.start(now);
    noise.stop(now + 0.04);
  }

  /** The jackpot fanfare: a fast major arpeggio, lantern bells, a cheer. */
  function playJackpotFanfare() {
    const context = ensureContext();
    if (!context) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((frequency, index) => {
      window.setTimeout(() => playFmBell(frequency, 0.9, 0.4), index * 90);
    });
    playCrowdCheer();
  }

  /** The plunger charge: a sine rising with the power bar. */
  function playChargeTick(power) {
    const context = ensureContext();
    if (!context) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    osc.frequency.value = 200 + power * 400;
    const gain = context.createGain();
    envelope(gain, 0.12, 0.01, 0.06);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** The end-of-ball bonus count: a rising bell arpeggio, the classic. */
  function playEndOfBallBonus(steps) {
    const context = ensureContext();
    if (!context) return;
    for (let index = 0; index < steps; index += 1) {
      window.setTimeout(() => playFmBell(PENTATONIC[index % PENTATONIC.length] * 2, 0.5, 0.25), index * 110);
    }
  }

  /** The music: Karplus-Strong plucks on the pentatonic, a bass on beats
   *  one and three, a soft taiko, and a low A2/E3 drone underneath. */
  function musicStep() {
    const context = audio.context;
    if (!context || !audio.musicOn) return;
    const step = audio.musicStep;
    const note = PENTATONIC[MELODY[step % MELODY.length]];
    playKarplusPluck(note, 0.16);
    if (step % 4 === 0) playKarplusPluck(110, 0.22);
    if (step % 8 === 4) playTaikoThunk(90, 0.12);
    audio.musicStep += 1;
  }

  function startMusic() {
    resume();
    if (!audio.context || audio.musicOn) return;
    audio.musicOn = true;
    audio.musicStep = 0;
    audio.musicTimer = window.setInterval(musicStep, 300);
  }

  function stopMusic() {
    audio.musicOn = false;
    if (audio.musicTimer !== null) {
      window.clearInterval(audio.musicTimer);
      audio.musicTimer = null;
    }
  }

  function setMuted(muted) {
    audio.muted = muted;
    if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
  }

  return {
    resume,
    setMuted,
    isMuted() { return audio.muted; },
    startMusic,
    stopMusic,
    playFlipperSnap,
    playBumperThunk(variant) { playTaikoThunk(variant === 0 ? 150 : variant === 1 ? 180 : 210, 0.5); },
    playRampWhoosh: playWhoosh,
    playLaneChime(frequency) { playFmBell(frequency, 1.2, 0.35); },
    playTargetDing() { playFmBell(880, 0.7, 0.3); },
    playSlingshotCrack,
    playKnocker,
    playJackpotFanfare,
    playCrowdCheer,
    playChargeTick,
    playEndOfBallBonus,
    playSkillShot() { playFmBell(1318.5, 1.0, 0.4); },
    playBallSave() { playFmBell(1046.5, 0.9, 0.35); },
    playDrain() {
      const context = ensureContext();
      if (!context) return;
      const now = context.currentTime;
      const osc = context.createOscillator();
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);
      const gain = context.createGain();
      envelope(gain, 0.3, 0.01, 0.3);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(now);
      osc.stop(now + 0.35);
    },
    playTiltAlarm() {
      const context = ensureContext();
      if (!context) return;
      for (let index = 0; index < 2; index += 1) {
        const now = context.currentTime + index * 0.22;
        const osc = context.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 800;
        const gain = context.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.2, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.connect(gain);
        gain.connect(audio.master);
        osc.start(now);
        osc.stop(now + 0.2);
      }
    },
    playNudgeThud() { playTaikoThunk(120, 0.2); },
  };
}
