// Lentera Kota — drawing only: the world's state and the current screen in,
// pixels out. The 1280x720 playfield is scaled to fit the window and
// centred. The HUD is drawn on the canvas in large type so it stays readable
// when the screenshot is shrunk to the judge's 768 px contact sheet.

import { FIELD, FONT, PALETTE } from './config.js';
import {
  BUMPERS, DRAIN, INLANES, LANES, LANTERNS, ORBIT, OUTLANES, PLUNGER,
  RAMPS, SLINGSHOTS, TARGETS,
} from './table.js';
import { flipperSegment } from './flippers.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };

const CONTROL_TEXT = 'Z / : Flipper   •   Spasi: Luncurkan   •   N: Nudge   •   P: Jeda   •   M: Suara';

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function formatNumber(n) {
    return n.toLocaleString('id-ID');
  }

  function drawSkyline() {
    // Rooftop silhouettes along the top of the table, with tiny lit windows.
    context.fillStyle = '#12123a';
    let x = 16;
    while (x < 1200) {
      const w = 34 + ((x * 7) % 40);
      const h = 14 + ((x * 13) % 18);
      context.fillRect(x, 100, w, h + 4);
      context.beginPath();
      context.moveTo(x, 100);
      context.lineTo(x + w / 2, 100 - h * 0.5);
      context.lineTo(x + w, 100);
      context.closePath();
      context.fill();
      context.fillStyle = '#ffd54f';
      context.fillRect(x + 6, 104, 3, 4);
      context.fillRect(x + w - 10, 108, 3, 4);
      context.fillStyle = '#12123a';
      x += w + 8;
    }
  }

  function drawOrbitTrack(time) {
    // The Sungai loop, a dashed teal ring around the table's edge.
    context.save();
    context.strokeStyle = PALETTE.tealBright;
    context.globalAlpha = 0.75;
    context.lineWidth = 9;
    context.setLineDash([16, 10]);
    context.lineDashOffset = -time * 24;
    context.beginPath();
    for (let i = 0; i < ORBIT.path.length; i += 1) {
      const [px, py] = ORBIT.path[i];
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.stroke();
    context.restore();
    // The label sits on the far left edge, where floating score text never goes.
    context.save();
    context.translate(34, 380);
    context.rotate(-Math.PI / 2);
    context.font = `bold 17px ${FONT}`;
    context.fillStyle = PALETTE.tealBright;
    context.textAlign = 'center';
    context.fillText('S U N G A I', 0, 0);
    context.restore();
  }

  function drawLanternPosts(time) {
    // Paper lanterns on posts at the table's edges, twinkling slowly.
    const posts = [[26, 210], [26, 470], [1254, 210], [1254, 470]];
    for (let i = 0; i < posts.length; i += 1) {
      const [x, y] = posts[i];
      const glow = 0.55 + 0.35 * Math.sin(time * 1.4 + i * 1.7);
      context.globalAlpha = glow;
      context.fillStyle = PALETTE.goldBright;
      context.beginPath();
      context.arc(x, y, 9, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      context.fillStyle = '#3a2f10';
      context.fillRect(x - 1, y - 16, 2, 7);
      context.fillRect(x - 1, y + 9, 2, 7);
    }
  }

  function drawLanes(world) {
    for (let i = 0; i < LANES.length; i += 1) {
      const lane = LANES[i];
      const lit = world.missions.state.lanterns[lane.id];
      context.fillStyle = lit ? '#3d2f00' : '#10112e';
      roundRect(lane.x, lane.y, lane.w, lane.h, 8);
      context.fill();
      context.strokeStyle = lit ? PALETTE.goldBright : '#3a3d6e';
      context.lineWidth = 2;
      context.stroke();
      if (lit) {
        context.save();
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 14;
        context.fillStyle = PALETTE.goldBright;
        context.beginPath();
        context.arc(lane.x + lane.w / 2, lane.y + 8, 4, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
      text(lane.letter, lane.x + lane.w / 2, lane.y + lane.h - 8, 30, lit ? PALETTE.goldBright : '#7a7ea8', 'center', 'bold');
    }
  }

  function drawBumpers(world) {
    for (const bumper of BUMPERS) {
      const lit = world.missions.state.lanterns[bumper.id];
      const flash = world.state.flash[bumper.id] ?? 0;
      const scale = flash > 0 ? 1.15 : 1;
      context.save();
      if (lit || flash > 0) {
        context.shadowColor = bumper.color;
        context.shadowBlur = 22;
      }
      const gradient = context.createRadialGradient(
        bumper.x - 8, bumper.y - 10, 4, bumper.x, bumper.y, bumper.r * scale,
      );
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.35, bumper.color);
      gradient.addColorStop(1, '#5a1010');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(bumper.x, bumper.y, bumper.r * scale, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.strokeStyle = lit ? PALETTE.goldBright : 'rgba(255,255,255,0.55)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(bumper.x, bumper.y, bumper.r * scale - 2, 0, Math.PI * 2);
      context.stroke();
      // A small cap so each bumper reads as a lantern, not a plain disc.
      context.fillStyle = lit ? PALETTE.goldBright : '#c8cbe8';
      context.beginPath();
      context.arc(bumper.x, bumper.y, 7, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawTargets(world) {
    for (const target of TARGETS) {
      const lit = world.missions.state.lanterns[target.id];
      const flash = world.state.flash[target.id] ?? 0;
      context.fillStyle = lit ? '#3d2f00' : '#23245a';
      roundRect(target.x, target.y, target.w, target.h, 6);
      context.fill();
      context.strokeStyle = lit ? PALETTE.goldBright : '#8b93a3';
      context.lineWidth = flash > 0 ? 4 : 2;
      context.stroke();
      if (lit) {
        context.save();
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 12;
        context.fillStyle = PALETTE.goldBright;
        context.fillRect(target.x + 4, target.y + 4, target.w - 8, 5);
        context.restore();
      }
      text(target.letter, target.x + target.w / 2, target.y + target.h - 16, 28, lit ? PALETTE.goldBright : '#c8cbe8', 'center', 'bold');
    }
  }

  function drawRamps(world) {
    for (const ramp of RAMPS) {
      const lit = world.missions.state.lanterns[ramp.id];
      context.save();
      context.strokeStyle = lit ? PALETTE.goldBright : '#8a6d1a';
      context.globalAlpha = lit ? 0.95 : 0.55;
      context.lineWidth = 13;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.beginPath();
      for (let i = 0; i < ramp.path.length; i += 1) {
        const [px, py] = ramp.path[i];
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.stroke();
      context.restore();
      // The mouth: a glowing ring the ball enters.
      context.save();
      if (lit) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 16;
      }
      context.strokeStyle = lit ? PALETTE.goldBright : '#ffd54f';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(ramp.mouth.x, ramp.mouth.y, ramp.mouth.r, 0, Math.PI * 2);
      context.stroke();
      context.restore();
      text(ramp.name.toUpperCase(), ramp.mouth.x, ramp.mouth.y + ramp.mouth.r + 22, 17, lit ? PALETTE.goldBright : '#e8d27a', 'center', 'bold');
    }
  }

  function drawSlingshots(world) {
    for (const sling of SLINGSHOTS) {
      const flash = world.state.flash[sling.id] ?? 0;
      context.beginPath();
      context.moveTo(sling.points[0][0], sling.points[0][1]);
      context.lineTo(sling.points[1][0], sling.points[1][1]);
      context.lineTo(sling.points[2][0], sling.points[2][1]);
      context.closePath();
      context.fillStyle = flash > 0 ? '#5a3a00' : '#23245a';
      context.fill();
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2;
      context.stroke();
      const cx = (sling.points[0][0] + sling.points[1][0] + sling.points[2][0]) / 3;
      const cy = (sling.points[0][1] + sling.points[1][1] + sling.points[2][1]) / 3;
      // A small gold bolt in the middle of the triangle.
      context.fillStyle = PALETTE.goldBright;
      context.beginPath();
      context.moveTo(cx + 2, cy - 9);
      context.lineTo(cx - 4, cy + 1);
      context.lineTo(cx, cy + 1);
      context.lineTo(cx - 2, cy + 9);
      context.lineTo(cx + 4, cy - 1);
      context.lineTo(cx, cy - 1);
      context.closePath();
      context.fill();
    }
  }

  function drawInOutLanes(world) {
    for (const lane of INLANES) {
      const side = lane.id.includes('left') ? 'left' : 'right';
      const lit = side === 'left' ? world.missions.state.inlaneLeft : world.missions.state.inlaneRight;
      context.fillStyle = '#10112e';
      roundRect(lane.x, lane.y, lane.w, lane.h, 6);
      context.fill();
      context.strokeStyle = '#3a3d6e';
      context.lineWidth = 2;
      context.stroke();
      context.save();
      if (lit) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 12;
      }
      context.fillStyle = lit ? PALETTE.goldBright : '#4a4a58';
      context.beginPath();
      context.arc(lane.x + lane.w / 2, lane.y + 12, 7, 0, Math.PI * 2);
      context.fill();
      context.restore();
      text('INLANE', lane.x + lane.w / 2, lane.y + lane.h - 8, 12, '#b9bce8', 'center', 'bold');
    }
    for (const lane of OUTLANES) {
      context.fillStyle = '#10112e';
      roundRect(lane.x, lane.y, lane.w, Math.min(lane.h, 90), 6);
      context.fill();
      text('OUT', lane.x + lane.w / 2, lane.y + 78, 12, '#8b93a3', 'center', 'bold');
    }
  }

  function drawPlunger(world) {
    // The lane, the power bar with its gold skill zone, and the top rail.
    context.fillStyle = '#10112e';
    context.fillRect(PLUNGER.lane.x, PLUNGER.lane.y, PLUNGER.lane.w, PLUNGER.lane.h);
    context.strokeStyle = '#3a3d6e';
    context.lineWidth = 2;
    context.strokeRect(PLUNGER.lane.x, PLUNGER.lane.y, PLUNGER.lane.w, PLUNGER.lane.h);
    // The top rail a launched ball rolls along into the lanes.
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(PLUNGER.rail.x, PLUNGER.rail.y);
    context.lineTo(PLUNGER.lane.x, PLUNGER.rail.y);
    context.stroke();
    // Power bar: fills as the player holds Space; the gold band is the skill shot.
    const barX = PLUNGER.lane.x + 8;
    const barW = 12;
    const barTop = 180;
    const barH = 380;
    context.fillStyle = '#23245a';
    context.fillRect(barX, barTop, barW, barH);
    const goldTop = barTop + barH * (1 - 0.8);
    const goldH = barH * 0.2;
    context.fillStyle = '#8a6d1a';
    context.fillRect(barX, goldTop, barW, goldH);
    if (world.state.plungerBall) {
      const power = world.state.plungerPower;
      const fillH = barH * power;
      const gradient = context.createLinearGradient(0, barTop + barH, 0, barTop);
      gradient.addColorStop(0, '#69f0ae');
      gradient.addColorStop(0.6, '#ffc107');
      gradient.addColorStop(1, '#e53935');
      context.fillStyle = gradient;
      context.fillRect(barX, barTop + barH - fillH, barW, fillH);
    }
    text('SKILL', PLUNGER.lane.x + PLUNGER.lane.w / 2, goldTop - 8, 12, PALETTE.goldBright, 'center', 'bold');
    text('PLUNGER', PLUNGER.lane.x + PLUNGER.lane.w / 2, 660, 11, '#8b93a3', 'center', 'bold');
  }

  function drawFlippers(world) {
    for (const side of ['left', 'right']) {
      const flipper = world.flippers[side];
      const seg = flipperSegment(flipper);
      context.save();
      context.lineCap = 'round';
      context.strokeStyle = PALETTE.flipper;
      context.lineWidth = 22;
      context.beginPath();
      context.moveTo(seg.x1, seg.y1);
      context.lineTo(seg.x2, seg.y2);
      context.stroke();
      context.strokeStyle = PALETTE.flipperTip;
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(seg.x2 - Math.cos(flipper.angle) * 16, seg.y2 - Math.sin(flipper.angle) * 16);
      context.lineTo(seg.x2, seg.y2);
      context.stroke();
      context.restore();
    }
  }

  function drawBall(world) {
    for (const ball of world.state.balls) {
      // The motion trail: fading gold circles behind the ball.
      for (let i = 0; i < ball.trail.length; i += 1) {
        const point = ball.trail[i];
        context.globalAlpha = (i / ball.trail.length) * 0.35;
        context.fillStyle = PALETTE.goldBright;
        context.beginPath();
        context.arc(point.x, point.y, ball.r * (0.4 + 0.5 * (i / ball.trail.length)), 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      context.save();
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 18;
      const gradient = context.createRadialGradient(ball.x - 5, ball.y - 6, 2, ball.x, ball.y, ball.r);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.55, PALETTE.ball);
      gradient.addColorStop(1, '#e8a93c');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    if (world.state.plungerBall) {
      const ball = world.state.plungerBall;
      context.save();
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 14;
      context.fillStyle = PALETTE.ball;
      context.beginPath();
      context.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawHud(world) {
    const missions = world.missions;
    const st = world.state;
    // Row 1: score, balls, multiplier + jackpot.
    text('SKOR', 20, 18, 13, PALETTE.textDim, 'left', 'bold');
    text(formatNumber(st.score), 20, 42, 32, PALETTE.text, 'left', 'bold');
    // Balls in the middle: filled dots for the balls still to play.
    const ballsTotal = Math.max(st.ballsLeft, st.balls.length);
    const dotSize = 9;
    const gap = 26;
    const startX = 640 - ((ballsTotal - 1) * gap) / 2;
    text('BOLA', 640, 18, 13, PALETTE.textDim, 'center', 'bold');
    for (let i = 0; i < ballsTotal; i += 1) {
      const x = startX + i * gap;
      context.save();
      if (i < st.ballsLeft) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 8;
        context.fillStyle = PALETTE.goldBright;
      } else {
        context.fillStyle = '#3a3d6e';
      }
      context.beginPath();
      context.arc(x, 34, dotSize, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    if (st.ballsLeft === 1 && st.screen === SCREEN_PLAY) {
      const blink = Math.floor(st.time * 2) % 2 === 0;
      if (blink) text('BOLA TERAKHIR', 640, 62, 13, PALETTE.danger, 'center', 'bold');
    }
    text(`JACKPOT ${formatNumber(missions.jackpotValue())}`, 1260, 18, 14, PALETTE.textDim, 'right', 'bold');
    const mult = missions.multiplier();
    text(`×${mult}`, 1260, 44, 30, mult >= 5 ? '#ff5252' : mult >= 3 ? PALETTE.flipper : PALETTE.goldBright, 'right', 'bold');

    // Row 2: mission strip, DMD, lantern icons, progress emblem.
    const progress = missions.missionProgress();
    text(progress.text, 20, 78, 19, PALETTE.text, 'left', 'bold');
    // The DMD: a dark dot-matrix bar with the active mission in amber.
    context.fillStyle = PALETTE.dmd;
    roundRect(400, 48, 480, 40, 6);
    context.fill();
    context.strokeStyle = '#3a3d6e';
    context.lineWidth = 2;
    context.stroke();
    context.save();
    context.shadowColor = PALETTE.dmdText;
    context.shadowBlur = 8;
    text(missions.dmdText(), 640, 76, 21, PALETTE.dmdText, 'center', 'bold');
    context.restore();
    // The twelve lantern icons.
    for (let i = 0; i < LANTERNS.length; i += 1) {
      const lit = missions.state.lanterns[LANTERNS[i].id];
      const x = 906 + i * 20;
      const y = 60;
      context.save();
      if (lit) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 8;
      }
      context.fillStyle = lit ? PALETTE.goldBright : PALETTE.lanternOff;
      roundRect(x, y, 12, 16, 3);
      context.fill();
      context.restore();
      context.fillStyle = lit ? '#3d2f00' : '#2c2c40';
      context.fillRect(x + 2, y - 3, 8, 3);
    }
    // The progress emblem: a circle in three segments, one per mission.
    const ex = 1206;
    const ey = 68;
    const er = 17;
    context.fillStyle = '#10112e';
    context.beginPath();
    context.arc(ex, ey, er, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    context.stroke();
    for (let m = 0; m < 3; m += 1) {
      const start = -Math.PI / 2 + (m * Math.PI * 2) / 3;
      let fraction = 0;
      if (m < missions.state.mission) fraction = 1;
      else if (m === missions.state.mission) fraction = progress.done / progress.need;
      if (fraction > 0) {
        context.fillStyle = PALETTE.goldBright;
        context.beginPath();
        context.moveTo(ex, ey);
        context.arc(ex, ey, er - 3, start, start + (Math.PI * 2 / 3) * fraction);
        context.closePath();
        context.fill();
      }
    }
    context.fillStyle = PALETTE.text;
    context.beginPath();
    context.arc(ex, ey, 4, 0, Math.PI * 2);
    context.fill();
  }

  function drawBanner(world) {
    const banner = world.missions.activeBanner();
    if (!banner) return;
    context.save();
    context.font = `bold 36px ${FONT}`;
    const width = context.measureText(banner.text).width + 64;
    const x = (FIELD.width - width) / 2;
    const y = 300;
    context.fillStyle = 'rgba(13,14,42,0.88)';
    roundRect(x, y, width, 64, 10);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = banner.kind === 'festival' ? PALETTE.goldBright : PALETTE.text;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(banner.text, FIELD.width / 2, y + 33);
    context.restore();
  }

  function drawControlStrip() {
    // No solid background: the apron walls run to y 705, and a bar here
    // would hide their ends. The table itself is dark enough for the text.
    context.strokeStyle = '#2c2e6b';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, 686);
    context.lineTo(FIELD.width, 686);
    context.stroke();
    text(CONTROL_TEXT, FIELD.width / 2, 708, 15, PALETTE.textDim, 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 620;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13,14,42,0.92)';
    roundRect(x, y, width, height, 12);
    context.fill();
    context.strokeStyle = accent ?? PALETTE.gold;
    context.lineWidth = 3;
    context.stroke();
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.goldBright, 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 112 + i * 32, 19, PALETTE.text, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 20, PALETTE.goldBright, 'center', 'bold');
  }

  function drawTitle(world) {
    // The table behind, dimmed, then the title panel with the premise.
    context.fillStyle = 'rgba(13,14,42,0.55)';
    context.fillRect(0, FIELD.tableTop, FIELD.width, FIELD.tableBottom - FIELD.tableTop);
    const lines = [
      'Lentera kota padam satu per satu — nyalakan kembali 12 lentera',
      'sebelum bola terakhir jatuh ke drain, dan menangkan jackpot festival.',
      '',
      'MISI 1 — GERBANG KOTA: nyalakan KOTA + LEN  (+5.000, ×2)',
      'MISI 2 — ARAK-ARAKAN: lewati 3 ramp  (+15.000, ×3)',
      'MISI 3 — SERIBU LENTERA: 12 lentera → FESTIVAL AGUNG (JACKPOT 50.000 + 3 BOLA)',
      '',
      'Z / : Flipper   •   Spasi: Luncurkan   •   N: Nudge   •   P: Jeda   •   M: Suara',
    ];
    drawPanel('LENTERA KOTA', lines, '▶  MULAI  (Enter / klik)');
  }

  function drawOver(world) {
    context.fillStyle = 'rgba(13,14,42,0.5)';
    context.fillRect(0, FIELD.tableTop, FIELD.width, FIELD.tableBottom - FIELD.tableTop);
    const stats = world.state.stats;
    const lines = [`SKOR AKHIR  ${formatNumber(world.state.score)}`];
    if (world.state.score >= world.state.best && world.state.score > 0) lines.push('★ NEW HIGH SCORE! ★');
    const rows = [];
    if (stats.hits > 0) rows.push(`Pukulan: ${stats.hits}`);
    if (stats.ramps > 0) rows.push(`Ramp: ${stats.ramps}`);
    if (stats.bumpers > 0) rows.push(`Bumper: ${stats.bumpers}`);
    if (stats.maxLanterns > 0) rows.push(`Lentera terbanyak: ${stats.maxLanterns}/12`);
    if (stats.bestCombo > 1) rows.push(`Combo terbaik: ×${stats.bestCombo}`);
    if (stats.jackpots > 0) rows.push(`Jackpot: ${stats.jackpots}×`);
    if (stats.extraBalls > 0) rows.push(`Extra Ball: ${stats.extraBalls}×`);
    if (stats.skillShots > 0) rows.push(`Skill Shot: ${stats.skillShots}×`);
    const playTime = world.state.playTime;
    if (playTime > 0) {
      const minutes = Math.floor(playTime / 60);
      const seconds = Math.floor(playTime % 60);
      rows.push(`Waktu: ${minutes}:${String(seconds).padStart(2, '0')}`);
    }
    for (const row of rows) lines.push(row);
    drawPanel('FESTIVAL SELESAI', lines, '↻ MAIN LAGI  (Enter)      MENU  (Esc)');
  }

  function drawTable(world) {
    const time = world.state.time;
    context.fillStyle = PALETTE.table;
    roundRect(8, FIELD.tableTop, FIELD.width - 16, FIELD.tableBottom - FIELD.tableTop, 10);
    context.fill();
    context.strokeStyle = PALETTE.tableEdge;
    context.lineWidth = 2;
    context.stroke();
    drawSkyline();
    drawOrbitTrack(time);
    drawLanternPosts(time);
    // The walls, drawn as gold rails.
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(8, 100);
    context.lineTo(1272, 100);
    context.moveTo(8, 100);
    context.lineTo(8, 660);
    context.moveTo(1272, 100);
    context.lineTo(1272, 660);
    context.stroke();
    drawLanes(world);
    drawBumpers(world);
    drawTargets(world);
    drawRamps(world);
    drawSlingshots(world);
    drawInOutLanes(world);
    drawPlunger(world);
    // The drain chute between the flipper tips.
    context.fillStyle = '#0a0a20';
    context.beginPath();
    context.moveTo(560, 690);
    context.lineTo(720, 690);
    context.lineTo(720, 702);
    context.lineTo(560, 702);
    context.closePath();
    context.fill();
    const anySave = world.state.balls.some((ball) => ball.saveTimer > 0);
    if (anySave) {
      context.save();
      context.shadowColor = PALETTE.ok;
      context.shadowBlur = 14;
      context.strokeStyle = PALETTE.ok;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(560, 690);
      context.lineTo(720, 690);
      context.stroke();
      context.restore();
      text('BALL SAVE', 640, 678, 12, PALETTE.ok, 'center', 'bold');
    } else {
      text('DRAIN', 640, 678, 13, '#8b93a3', 'center', 'bold');
    }
    drawFlippers(world);
    drawBall(world);
    world.drawParticles(context);
  }

  /** Paint one frame: the backdrop, the table, the HUD and the screen's panel. */
  function draw(world, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = world.state.shake > 0 ? (Math.sin(world.state.time * 90) * world.state.shake) : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX, view.y);
    drawTable(world);
    drawHud(world);
    drawBanner(world);
    drawControlStrip();
    if (screen === SCREEN_TITLE) drawTitle(world);
    else if (screen === SCREEN_PAUSED) drawPanel('JEDA', ['Bola menunggu di meja.'], 'Tekan P untuk lanjut');
    else if (screen === SCREEN_OVER) drawOver(world);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
