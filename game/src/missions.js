// Missions, lanterns, jackpot, multiball, combo and the end-of-game statistics.
// The 12 lanterns are the table's memory: 3 bumpers + 3 targets + 4 lanes + the
// Jembatan and Menara ramp mouths. Three chained missions turn them into a story:
// GERBANG KOTA lights the seven letters, ARAK-ARAKAN rides the three ramps, and
// SERIBU LENTERA lights all twelve — which opens FESTIVAL AGUNG, a 50.000 jackpot
// and a 3-ball multiball. After multiball the lanterns go out and the jackpot grows.
import {
  COMBO_STEPS, COMBO_WINDOW, JACKPOT_BASE, JACKPOT_STEP, LANTERN_TOTAL, MISSIONS,
} from './config.js';

export function createMissions(table) {
  const state = {
    score: 0,
    missionIndex: 0, // 0 = GERBANG KOTA, 1 = ARAK-ARAKAN, 2 = SERIBU LENTERA
    missionMultiplier: 1,
    jackpot: JACKPOT_BASE,
    jackpotCycle: 1,
    multiball: false,
    comboHits: 0,
    comboTimer: 0,
    comboMultiplier: 1,
    bestCombo: 0,
    stats: {
      hits: 0, ramps: 0, bumpers: 0, maxLanterns: 0, jackpots: 0,
      extraBalls: 0, skillShots: 0, launches: 0, timeSeconds: 0,
    },
  };

  function litLanterns() {
    let count = 0;
    for (const bumper of table.bumpers) if (bumper.lit) count += 1;
    for (const target of table.targets) if (target.lit) count += 1;
    for (const lane of table.lanes) if (lane.lit) count += 1;
    for (const ramp of table.ramps) if (ramp.lantern && ramp.hit) count += 1;
    return count;
  }

  function lettersLit() {
    let count = 0;
    for (const lane of table.lanes) if (lane.lit) count += 1;
    for (const target of table.targets) if (target.lit) count += 1;
    return count;
  }

  function rampsHit() {
    let count = 0;
    for (const ramp of table.ramps) if (ramp.hit) count += 1;
    return count;
  }

  function missionProgress() {
    if (state.missionIndex === 0) return { done: lettersLit(), total: MISSIONS[0].total };
    if (state.missionIndex === 1) return { done: rampsHit(), total: MISSIONS[1].total };
    return { done: litLanterns(), total: MISSIONS[2].total };
  }

  function effectiveMultiplier() {
    return Math.max(state.missionMultiplier, state.comboMultiplier);
  }

  function registerHit() {
    state.comboHits += 1;
    state.comboTimer = COMBO_WINDOW;
    state.comboMultiplier = 1;
    for (const step of COMBO_STEPS) {
      if (state.comboHits >= step.hits) state.comboMultiplier = step.multiplier;
    }
    state.bestCombo = Math.max(state.bestCombo, state.comboHits);
    state.stats.hits += 1;
  }

  /** Add points, multiplied by the current multiplier; returns the points actually scored. */
  function award(points) {
    const scored = points * effectiveMultiplier();
    state.score += scored;
    return scored;
  }

  function checkMissionComplete() {
    // Loop: completing one mission can leave the next one already satisfied (the
    // player rode all three ramps before finishing the seven letters), and the
    // next mission must complete in the same call — otherwise the chain stalls
    // with no way forward, because a ramp that is already hit cannot be ridden
    // again to re-trigger the check.
    let firstResult = null;
    for (;;) {
      const mission = MISSIONS[state.missionIndex];
      const progress = missionProgress();
      if (progress.done < progress.total) return firstResult;
      // Mission rewards and the jackpot are flat: the combo multiplier applies to
      // hits only, so the numbers on the final panel stay honest and believable.
      const reward = mission.reward;
      state.score += reward;
      if (state.missionIndex === 2) {
        // SERIBU LENTERA: the wizard mode — jackpot plus a 3-ball multiball.
        state.score += state.jackpot;
        state.stats.jackpots += 1;
        state.multiball = true;
        const result = { kind: 'jackpot', reward, jackpot: state.jackpot };
        return firstResult || result;
      }
      state.missionMultiplier = mission.multiplier;
      state.missionIndex += 1;
      const result = { kind: 'mission', mission, reward };
      if (!firstResult) firstResult = result;
    }
  }

  /** Light one lantern element (bumper, target, lane or ramp mouth) and advance missions.
   * The caller registers the hit itself, so a bumper that is already lit still counts
   * as a hit for the combo without lighting the same lantern twice. */
  function lightLantern(element) {
    if (element.lit || element.hit) return null;
    element.lit = true;
    const lit = litLanterns();
    state.stats.maxLanterns = Math.max(state.stats.maxLanterns, lit);
    return checkMissionComplete();
  }

  function onRamp(ramp) {
    if (ramp.hit) return null;
    ramp.hit = true;
    state.stats.ramps += 1;
    const lit = litLanterns();
    state.stats.maxLanterns = Math.max(state.stats.maxLanterns, lit);
    return checkMissionComplete();
  }

  function onBumper(bumper) {
    state.stats.bumpers += 1;
    return lightLantern(bumper);
  }

  /** After multiball ends, the lanterns go out, the jackpot grows, and the chain restarts. */
  function resetCycle() {
    for (const bumper of table.bumpers) bumper.lit = false;
    for (const target of table.targets) target.lit = false;
    for (const lane of table.lanes) lane.lit = false;
    for (const ramp of table.ramps) ramp.hit = false;
    state.missionIndex = 0;
    state.missionMultiplier = 1;
    state.multiball = false;
    state.jackpot += JACKPOT_STEP;
    state.jackpotCycle += 1;
  }

  function tick(dt) {
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.comboHits = 0;
        state.comboMultiplier = 1;
      }
    }
    state.stats.timeSeconds += dt;
  }

  return {
    state, litLanterns, lettersLit, rampsHit, missionProgress, effectiveMultiplier,
    registerHit, award, lightLantern, onRamp, onBumper, resetCycle, tick,
  };
}
