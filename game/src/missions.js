// Lentera Kota — the rules: the twelve lanterns, the three chained
// missions, the combo multiplier, the extra ball, the KOTA stretch and the
// FESTIVAL AGUNG wizard mode with its 3-ball multiball and growing jackpot.
// The missions are chained: M1 GERBANG KOTA (KOTA lanes + LEN targets),
// M2 ARAK-ARAKAN (all 3 ramps), M3 SERIBU LENTERA (all 12 lanterns) which
// pays the jackpot and opens the multiball. After the multiball the lanterns
// go out, the missions start again and the jackpot grows by 25.000.
//
// One hard rule, learned from the v1 screenshot: the KOTA stretch banner
// ("2 BOLA") never appears together with FESTIVAL AGUNG. When the jackpot
// fires in the same step as KOTA completes, or while the multiball is live,
// the stretch is skipped entirely — the jackpot is the hero.

import { COMBO, LANTERN_COUNT, MISSIONS, POINTS } from './config.js';
import { LANTERNS, MISSION_LANTERNS } from './table.js';

/** Banner priority: only the highest-priority banner shows at a time. */
const BANNER_PRIORITY = {
  festival: 100, mission: 80, kota: 60, extraBall: 50,
  ballSave: 40, skillShot: 30, tilt: 70, info: 10,
};

export function createMissions(fx) {
  const lanterns = {};
  for (const lantern of LANTERNS) lanterns[lantern.id] = false;
  const state = {
    lanterns, mission: 0, kotaDone: false, lenDone: false,
    rampsRidden: {}, stretchUsed: false, jackpotCycle: 0,
    inlaneLeft: false, inlaneRight: false,
    comboHits: 0, comboTimer: 0, missionBase: 1,
    multiballActive: false, banners: [], bannerAge: 0,
  };

  function lanternsLit() {
    let count = 0;
    for (const lantern of LANTERNS) if (state.lanterns[lantern.id]) count += 1;
    return count;
  }

  function multiplier() {
    let combo = 1;
    if (state.comboHits >= COMBO.hitsForX5) combo = 5;
    else if (state.comboHits >= COMBO.hitsForX3) combo = 3;
    else if (state.comboHits >= COMBO.hitsForX2) combo = 2;
    return Math.max(state.missionBase, combo);
  }

  function showBanner(text, kind, seconds) {
    const priority = BANNER_PRIORITY[kind] ?? BANNER_PRIORITY.info;
    // The festival banner is the hero: a queued "2 BOLA" banner must never
    // surface after it, so it is dropped outright when the festival arrives.
    if (kind === 'festival') state.banners = state.banners.filter((b) => b.kind !== 'kota');
    const topBefore = state.banners[0];
    state.banners.push({ text, kind, priority, duration: seconds ?? 2 });
    state.banners.sort((a, b) => b.priority - a.priority);
    // A new top banner takes over at once; a lower one waits its turn.
    if (state.banners[0] !== topBefore) state.bannerAge = 0;
  }

  function activeBanner() {
    return state.banners.length > 0 ? state.banners[0] : null;
  }

  function comboHit() {
    state.comboHits += 1;
    state.comboTimer = 0;
  }

  function award(points, x, y, label) {
    fx.addScore(points * multiplier(), x, y, label);
  }

  function kotaComplete() {
    return MISSION_LANTERNS.kota.every((id) => state.lanterns[id]);
  }

  function lenComplete() {
    return MISSION_LANTERNS.len.every((id) => state.lanterns[id]);
  }

  function allLanternsLit() {
    return lanternsLit() === LANTERN_COUNT;
  }

  function startFestivalAgung() {
    const jackpot = POINTS.jackpotBase + state.jackpotCycle * POINTS.jackpotStep;
    state.multiballActive = true;
    fx.addScore(jackpot, 640, 300, `JACKPOT ${jackpot.toLocaleString('id-ID')}`);
    showBanner(`FESTIVAL AGUNG — JACKPOT ${jackpot.toLocaleString('id-ID')}!`, 'festival', 3);
    fx.sound('jackpotFanfare');
    fx.confetti(90);
    fx.jackpotWon(jackpot);
    // The festival plays with exactly three balls: top the table up to three,
    // so a stretch ball already in play does not make it four.
    const need = Math.max(0, 3 - fx.ballsInPlay());
    for (let i = 0; i < need; i += 1) fx.launchExtraBall();
    fx.setMultiball(true);
  }

  function completeMission(index) {
    const mission = MISSIONS[index];
    if (index === 0) {
      state.missionBase = 2;
      fx.addScore(POINTS.mission1, 640, 300, `MISI 1 +${POINTS.mission1.toLocaleString('id-ID')}`);
      showBanner('MISI 1 SELESAI — GERBANG KOTA! Multiplier ×2', 'mission', 2);
      fx.sound('missionFanfare', 1);
      state.mission = 1;
    } else if (index === 1) {
      state.missionBase = 3;
      fx.addScore(POINTS.mission2, 640, 300, `MISI 2 +${POINTS.mission2.toLocaleString('id-ID')}`);
      showBanner('MISI 2 SELESAI — ARAK-ARAKAN! Multiplier ×3', 'mission', 2);
      fx.sound('missionFanfare', 2);
      state.mission = 2;
    }
    fx.missionComplete(index + 1);
  }

  /** The KOTA stretch: a 2-ball multiball when the four lanes are all lit. */
  function maybeKotaStretch(jackpotFiring) {
    if (state.stretchUsed || jackpotFiring) return;
    if (state.multiballActive) return;
    if (!kotaComplete()) return;
    state.stretchUsed = true;
    fx.addScore(POINTS.kotaStretch, 640, 200, `KOTA +${POINTS.kotaStretch.toLocaleString('id-ID')}`);
    if (fx.ballsInPlay() === 1) {
      fx.launchExtraBall();
      showBanner('KOTA LENGKAP! FESTIVAL MULTIBALL — 2 BOLA!', 'kota', 2);
      fx.sound('missionFanfare', 1);
    }
  }

  function checkMissions(jackpotFiring) {
    if (state.mission === 0 && state.kotaDone && state.lenDone) completeMission(0);
    if (state.mission === 2 && allLanternsLit()) {
      startFestivalAgung();
      return true;
    }
    return false;
  }

  return {
    state,
    lanternsLit,
    multiplier,
    activeBanner,
    /** A fresh game: every lantern out, the missions back to the first. */
    reset() {
      for (const lantern of LANTERNS) state.lanterns[lantern.id] = false;
      state.mission = 0;
      state.kotaDone = false;
      state.lenDone = false;
      state.rampsRidden = {};
      state.stretchUsed = false;
      state.jackpotCycle = 0;
      state.inlaneLeft = false;
      state.inlaneRight = false;
      state.comboHits = 0;
      state.comboTimer = 0;
      state.missionBase = 1;
      state.multiballActive = false;
      state.banners = [];
      state.bannerAge = 0;
    },
    missionName() { return MISSIONS[state.mission].name; },
    missionProgress() {
      if (state.mission === 0) {
        const lit = MISSION_LANTERNS.kota.filter((id) => state.lanterns[id]).length
          + MISSION_LANTERNS.len.filter((id) => state.lanterns[id]).length;
        return { text: `MISI 1 — GERBANG KOTA ${lit}/7`, done: lit, need: 7 };
      }
      if (state.mission === 1) {
        const ridden = Object.keys(state.rampsRidden).length;
        return { text: `MISI 2 — ARAK-ARAKAN ${ridden}/3 ramp`, done: ridden, need: 3 };
      }
      return { text: `MISI 3 — SERIBU LENTERA ${lanternsLit()}/12`, done: lanternsLit(), need: 12 };
    },
    dmdText() {
      if (state.multiballActive) return 'MODE: FESTIVAL AGUNG';
      return `MISI ${state.mission + 1} · ${MISSIONS[state.mission].name}`;
    },
    jackpotValue() { return POINTS.jackpotBase + state.jackpotCycle * POINTS.jackpotStep; },

    /** Light one lantern through the same path every hit uses. Returns true when it was new. */
    lightLantern(id, x, y) {
      if (state.lanterns[id]) return false;
      state.lanterns[id] = true;
      fx.lanternLit(id, x, y);
      if (MISSION_LANTERNS.kota.includes(id)) state.kotaDone = kotaComplete();
      if (MISSION_LANTERNS.len.includes(id)) state.lenDone = lenComplete();
      let jackpotFired = false;
      if (state.mission === 0 && state.kotaDone && state.lenDone) {
        completeMission(0);
      }
      if (state.mission === 2 && allLanternsLit()) {
        startFestivalAgung();
        jackpotFired = true;
      }
      if (!jackpotFired) maybeKotaStretch(false);
      return true;
    },

    hitBumper(bumper) {
      comboHit();
      award(POINTS.bumper, bumper.x, bumper.y, `+${POINTS.bumper * multiplier()}`);
      this.lightLantern(bumper.id, bumper.x, bumper.y);
    },
    hitTarget(target) {
      comboHit();
      award(POINTS.target, target.x + target.w / 2, target.y, `+${POINTS.target * multiplier()}`);
      this.lightLantern(target.id, target.x + target.w / 2, target.y);
    },
    passLane(lane, letterIndex) {
      comboHit();
      award(POINTS.lane, lane.x + lane.w / 2, lane.y + lane.h, `+${POINTS.lane * multiplier()}`);
      fx.sound('laneChime', letterIndex);
      this.lightLantern(lane.id, lane.x + lane.w / 2, lane.y);
      if (fx.skillShotArmed()) {
        fx.skillShotAwarded();
        fx.addScore(POINTS.skillShot, 640, 200, `SKILL SHOT +${POINTS.skillShot.toLocaleString('id-ID')}`);
        showBanner('SKILL SHOT! +2.500', 'skillShot', 2);
        fx.sound('skillShotChime');
      }
    },
    hitSlingshot(sling) {
      comboHit();
      const cx = (sling.points[0][0] + sling.points[1][0]) / 2;
      const cy = (sling.points[0][1] + sling.points[1][1]) / 2;
      award(POINTS.slingshot, cx, cy, `+${POINTS.slingshot * multiplier()}`);
    },
    rideRamp(ramp) {
      comboHit();
      const exit = ramp.path[ramp.path.length - 1];
      award(POINTS.ramp, exit[0], exit[1], `+${POINTS.ramp * multiplier()}`);
      fx.sound('rampWhoosh');
      state.rampsRidden[ramp.id] = true;
      if (ramp.lantern) this.lightLantern(ramp.id, exit[0], exit[1]);
      if (state.mission === 1 && Object.keys(state.rampsRidden).length >= 3) {
        completeMission(1);
        checkMissions(false);
      }
    },
    rideOrbit() {
      comboHit();
      award(POINTS.orbit, 1000, 130, `+${POINTS.orbit * multiplier()}`);
      fx.sound('orbitChime');
      state.rampsRidden[ORBIT_ID] = true;
      if (state.mission === 1 && Object.keys(state.rampsRidden).length >= 3) {
        completeMission(1);
        checkMissions(false);
      }
    },
    passInlane(side) {
      if (side === 'left') {
        if (state.inlaneLeft) return;
        state.inlaneLeft = true;
      } else {
        if (state.inlaneRight) return;
        state.inlaneRight = true;
      }
      fx.sound('laneChime', side === 'left' ? 0 : 3);
      if (state.inlaneLeft && state.inlaneRight) {
        state.inlaneLeft = false;
        state.inlaneRight = false;
        fx.extraBallWon();
        showBanner('EXTRA BALL!', 'extraBall', 2);
        fx.sound('extraBallKnocker');
      }
    },
    /** The multiball is over: the lanterns go out and the missions begin again. */
    endMultiball() {
      if (!state.multiballActive) return;
      state.multiballActive = false;
      state.jackpotCycle += 1;
      for (const lantern of LANTERNS) state.lanterns[lantern.id] = false;
      state.mission = 0;
      state.kotaDone = false;
      state.lenDone = false;
      state.rampsRidden = {};
      state.stretchUsed = false;
      state.missionBase = 1;
      fx.setMultiball(false);
    },
    resetCombo() {
      state.comboHits = 0;
      state.comboTimer = 0;
    },
    showBanner,
    step(dt) {
      state.comboTimer += dt;
      if (state.comboTimer > COMBO.window) {
        state.comboHits = 0;
        state.comboTimer = 0;
      }
      if (state.banners.length > 0) {
        state.bannerAge += dt;
        if (state.bannerAge >= state.banners[0].duration) {
          state.banners.shift();
          state.bannerAge = 0;
        }
      }
    },
  };
}

const ORBIT_ID = 'orbit-sungai';
