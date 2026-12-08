// Lentera Kota — the rules that make the table worth playing: the twelve
// lanterns, the three chained missions, the Festival Agung jackpot with its
// three-ball multiball, the combo multiplier and the extra ball from the
// inlanes. Pure rules, no drawing, no browser.
import { COMBO_STEPS, MISSIONS, SCORE } from './config.js';
import { buildLanterns } from './table.js';

export const EVENT_NONE = 0;
export const EVENT_LANTERN = 1;
export const EVENT_MISSION = 2;
export const EVENT_JACKPOT = 4;
export const EVENT_EXTRA_BALL = 8;
export const EVENT_KOTA = 16;

/** A fresh mission state: no lantern lit, mission one, jackpot at its base. */
export function createMissions() {
  return {
    lanterns: buildLanterns(),
    missionIndex: 0,
    jackpotCycle: 0,
    jackpotValue: SCORE.jackpot,
    comboHits: 0,
    comboTimer: 0,
    missionMultiplier: 1,
    multiball: false,
    multiballBalls: 0,
    jackpotsWon: 0,
    extraBallsWon: 0,
    maxLanterns: 0,
    bestCombo: 1,
    kotaComplete: false,
  };
}

export function lanternsLit(state) {
  let count = 0;
  for (const lantern of state.lanterns) if (lantern.lit) count += 1;
  return count;
}

export function currentMission(state) {
  return MISSIONS[Math.min(state.missionIndex, MISSIONS.length - 1)];
}

export function comboMultiplier(state) {
  let multiplier = 1;
  for (const step of COMBO_STEPS) if (state.comboHits >= step.hits) multiplier = step.multiplier;
  return multiplier;
}

/** The multiplier that actually applies: the mission floor, or the combo. */
export function activeMultiplier(state) {
  return Math.max(state.missionMultiplier, comboMultiplier(state));
}

/** Register a scoring hit for the combo clock; returns the combo's multiplier. */
export function registerHit(state, dt) {
  state.comboHits += 1;
  state.comboTimer = 3;
  if (comboMultiplier(state) > state.bestCombo) state.bestCombo = comboMultiplier(state);
  return comboMultiplier(state);
}

/** Tick the combo clock down; a dry spell ends the combo. */
export function tickCombo(state, dt) {
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.comboHits = 0;
  }
}

/** Reset the combo when the ball drains. */
export function resetCombo(state) {
  state.comboHits = 0;
  state.comboTimer = 0;
}

/**
 * Light a lantern by id. Returns an event mask: a lantern, a mission, the
 * jackpot, or nothing when the lantern was already lit.
 */
export function lightLantern(state, id) {
  const lantern = state.lanterns.find((item) => item.id === id);
  if (!lantern || lantern.lit) return EVENT_NONE;
  lantern.lit = true;
  const lit = lanternsLit(state);
  if (lit > state.maxLanterns) state.maxLanterns = lit;
  let events = EVENT_LANTERN;
  if (state.missionIndex < MISSIONS.length) {
    const mission = MISSIONS[state.missionIndex];
    if (lit >= mission.lanterns) {
      state.missionIndex += 1;
      if (state.missionIndex === 1) {
        state.missionMultiplier = 2;
        events |= EVENT_MISSION;
      } else if (state.missionIndex === 2) {
        state.missionMultiplier = 3;
        events |= EVENT_MISSION;
      } else if (state.missionIndex === 3) {
        state.jackpotsWon += 1;
        state.multiball = true;
        state.multiballBalls = 3;
        events |= EVENT_JACKPOT;
      }
    }
  }
  return events;
}

/** After a multiball ends, the lanterns go dark, the missions restart, and the
 *  next jackpot grows by one step. */
export function resetForNextCycle(state) {
  for (const lantern of state.lanterns) lantern.lit = false;
  state.missionIndex = 0;
  state.missionMultiplier = 1;
  state.multiball = false;
  state.multiballBalls = 0;
  state.jackpotCycle += 1;
  state.jackpotValue = SCORE.jackpot + SCORE.jackpotStep * state.jackpotCycle;
  state.kotaComplete = false;
}

/** The next unlit lantern, for the pulsing guide that shows what to aim at. */
export function nextLantern(state) {
  for (const lantern of state.lanterns) if (!lantern.lit) return lantern;
  return null;
}

/** All four K-O-T-A lanes lit: the festival multiball, two balls at once. */
export function checkKota(state) {
  if (state.kotaComplete) return false;
  for (const lantern of state.lanterns) {
    if (lantern.kind === 'lane' && !lantern.lit) return false;
  }
  state.kotaComplete = true;
  return true;
}

/** Both inlanes lit: an extra ball, and the inlane lamps go dark again. */
export function awardExtraBall(state) {
  state.extraBallsWon += 1;
  return EVENT_EXTRA_BALL;
}
