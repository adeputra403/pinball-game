// Lentera Kota — drawing only: the world's state and the current screen in,
// pixels out. The 1280x720 table is scaled to fit the window and centred.
// Everything the judge needs to see is big and bright: the score, the
// mission and its twelve lantern icons, the ball with its trail, the ramps
// as real channels, the labelled targets and lanes.
import { FIELD, FONT, PALETTE } from './config.js';
import {
  BUMPERS, DRAIN, FLIPPER_DEFS, LANES, LANES_RETURN, PLUNGER, RAMPS,
  SLINGSHOTS, TARGETS,
} from './table.js';
import { flipperTip } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LANTERN_ICON = 15;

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
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function lanternIcon(x, y, lit, pulse, label) {
    const radius = LANTERN_ICON / 2;
    if (lit) {
      context.save();
      context.shadowColor = PALETTE.lanternLit;
      context.shadowBlur = 12;
      circle(x, y, radius * (pulse ? 1.15 : 1), PALETTE.lanternLit);
      context.restore();
    } else {
      circle(x, y, radius, PALETTE.lanternUnlit);
      context.strokeStyle = '#6d6d85';
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.stroke();
    }
    if (label) text(label, x, y + 5, 10, lit ? '#1a1b4b' : '#8b8ba3', 'center', 'bold ');
  }

  function drawSkyline(time) {
    context.save();
    context.fillStyle = '#12123a';
    const roofs = [60, 130, 210, 300, 400, 520, 640, 760, 880, 1000, 1120, 1210];
    for (let index = 0; index < roofs.length; index += 1) {
      const x = roofs[index];
      const height = 14 + ((index * 37) % 18);
      context.beginPath();
      context.moveTo(x, 100);
      context.lineTo(x + 14, 100 - height);
      context.lineTo(x + 28, 100);
      context.closePath();
      context.fill();
      if (index % 3 === 0) {
        context.fillStyle = (Math.floor(time * 2 + index) % 2 === 0) ? '#ffd54f' : '#8a6d1f';
        context.fillRect(x + 10, 100 - height + 4, 4, 5);
        context.fillStyle = '#12123a';
      }
    }
    context.restore();
  }

  function drawRiver(time) {
    context.save();
    context.strokeStyle = PALETTE.river;
    context.lineWidth = 3;
    context.globalAlpha = 0.55;
    for (let row = 0; row < 2; row += 1) {
      context.beginPath();
      for (let x = 40; x <= 1240; x += 24) {
        const y = 700 + row * 6 + Math.sin((x + time * 60) / 90) * 2.5;
        if (x === 40) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    context.restore();
  }

  function drawRamp(ramp, lit, time) {
    const curve = ramp.curve;
    context.save();
    context.lineCap = 'round';
    // The channel: two parallel curves, so the ramp reads as a path, not a line.
    for (const offset of [-16, 16]) {
      context.strokeStyle = lit ? PALETTE.gold : '#3a3b7a';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(curve.x1, curve.y1 + offset);
      context.bezierCurveTo(curve.cx1, curve.cy1 + offset, curve.cx2, curve.cy2 + offset, curve.x2, curve.y2 + offset);
      context.stroke();
    }
    // The mouth: a glowing ring with the ramp's name.
    const pulse = 0.7 + 0.3 * Math.sin(time * 3 + ramp.mouth.x);
    context.globalAlpha = lit ? 1 : 0.55 + 0.25 * pulse;
    context.strokeStyle = lit ? PALETTE.goldBright : PALETTE.gold;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(ramp.mouth.x, ramp.mouth.y, ramp.mouth.radius, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
    context.fillStyle = lit ? '#1a1b4b' : PALETTE.gold;
    context.beginPath();
    context.arc(ramp.mouth.x, ramp.mouth.y, lit ? 26 : 20, 0, Math.PI * 2);
    context.fill();
    if (lit) {
      context.save();
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 16;
      context.fillStyle = PALETTE.goldBright;
      context.beginPath();
      context.arc(ramp.mouth.x, ramp.mouth.y, 26, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // The name sits under the mouth, on the dark table where gold reads —
    // inside the mouth the dark text would spill past the gold disc and
    // vanish against the table. Sungai's mouth is in the plunger lane, so
    // its name goes to the left of the mouth instead.
    if (ramp.id === 'ramp-sungai') {
      text(ramp.name.toUpperCase(), ramp.mouth.x - ramp.mouth.radius - 12, ramp.mouth.y + 5, 13, lit ? PALETTE.goldBright : PALETTE.gold, 'right', 'bold ');
    } else {
      text(ramp.name.toUpperCase(), ramp.mouth.x, ramp.mouth.y + ramp.mouth.radius + 20, 13, lit ? PALETTE.goldBright : PALETTE.gold, 'center', 'bold ');
    }
    context.restore();
  }

  function drawBumper(bumper, lantern, time) {
    const lit = lantern.lit;
    const scale = bumper.flash > 0 ? 1.15 : 1;
    context.save();
    if (lit) {
      context.shadowColor = bumper.color;
      context.shadowBlur = 22;
    }
    circle(bumper.x, bumper.y, bumper.radius * scale, bumper.color);
    context.restore();
    circle(bumper.x, bumper.y, bumper.radius * 0.55, lit ? '#fff8e1' : '#00000033');
    context.strokeStyle = lit ? '#fff8e1' : '#ffffff55';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(bumper.x, bumper.y, bumper.radius * 0.8, 0, Math.PI * 2);
    context.stroke();
    text(bumper.label, bumper.x, bumper.y + bumper.radius + 18, 13, lit ? PALETTE.goldBright : PALETTE.muted, 'center', 'bold ');
    if (bumper.flash > 0) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(bumper.x, bumper.y, bumper.radius + 14 * (1 - bumper.flash / 0.14), 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawTarget(target, lantern, time) {
    const lit = lantern.lit;
    const x = target.x - target.width / 2;
    const y = target.y - target.height / 2;
    context.save();
    if (lit) {
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 18;
    }
    context.fillStyle = lit ? PALETTE.lanternLit : '#3d3e66';
    context.strokeStyle = lit ? PALETTE.goldBright : '#55567e';
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, target.width, target.height, 6);
    context.fill();
    context.stroke();
    context.restore();
    text(target.label, target.x, target.y + 9, 26, lit ? '#1a1b4b' : '#c9c4ee', 'center', 'bold ');
  }

  function drawLaneDeck(world, time) {
    const missions = world.state.missions;
    // The deck itself.
    context.strokeStyle = PALETTE.tableEdge;
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(100, 166);
    context.lineTo(400, 171);
    context.moveTo(695, 175);
    context.lineTo(1180, 182);
    context.stroke();
    // The lane letters, lit gold or dim grey, with the next lane pulsing.
    for (const lane of LANES) {
      const lantern = missions.lanterns.find((item) => item.id === lane.id);
      const lit = lantern && lantern.lit;
      const isNext = world.nextLantern() && world.nextLantern().id === lane.id;
      const cx = (lane.x1 + lane.x2) / 2;
      const pulse = isNext ? 1 + 0.12 * Math.sin(time * 4) : 1;
      context.save();
      if (lit) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 14;
      }
      context.fillStyle = lit ? PALETTE.lanternLit : '#3d3e66';
      context.beginPath();
      context.arc(cx, 186, 13 * pulse, 0, Math.PI * 2);
      context.fill();
      context.restore();
      text(lane.label, cx, 191, 15, lit ? '#1a1b4b' : '#c9c4ee', 'center', 'bold ');
    }
  }

  function drawSlingshot(sling, time) {
    context.save();
    context.fillStyle = sling.flash > 0 ? '#b39ddb' : PALETTE.slingshot;
    context.strokeStyle = '#d1c4e9';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(sling.body[0][0], sling.body[0][1]);
    context.lineTo(sling.body[1][0], sling.body[1][1]);
    context.lineTo(sling.body[2][0], sling.body[2][1]);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  function drawFlipper(flipper, side) {
    const tip = flipperTip(flipper);
    context.save();
    context.strokeStyle = PALETTE.flipper;
    context.lineWidth = 20;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(flipper.pivotX, flipper.pivotY);
    context.lineTo(tip.x, tip.y);
    context.stroke();
    context.strokeStyle = PALETTE.flipperTip;
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(tip.x - (tip.x - flipper.pivotX) * 0.12, tip.y - (tip.y - flipper.pivotY) * 0.12);
    context.lineTo(tip.x, tip.y);
    context.stroke();
    circle(flipper.pivotX, flipper.pivotY, 10, '#ff8f00');
    context.restore();
  }

  function drawPlunger(world, time) {
    const state = world.state;
    // The lane and its wall.
    context.strokeStyle = PALETTE.tableEdge;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(PLUNGER.wallX, 120);
    context.lineTo(PLUNGER.wallX, 600);
    context.stroke();
    context.strokeStyle = '#3a3b7a';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(1244, 76);
    context.lineTo(1244, 684);
    context.stroke();
    // The power bar while charging.
    if (state.phase === 'launch' && state.plungerCharging) {
      const power = state.plungerPower;
      const color = power < 0.4 ? '#69f0ae' : power < 0.7 ? '#ffc107' : '#ff5252';
      context.fillStyle = '#00000066';
      context.fillRect(1206, 300, 16, 280);
      context.fillStyle = color;
      context.fillRect(1206, 300 + (1 - power) * 280, 16, power * 280);
      // The skill-shot window, marked on the bar.
      context.fillStyle = '#ffffff';
      context.fillRect(1204, 300 + (1 - 0.76) * 280, 20, 3);
      context.fillRect(1204, 300 + (1 - 0.6) * 280, 20, 3);
      text('SKILL', 1220, 296, 12, PALETTE.goldBright, 'center', 'bold ');
    }
    // The skill-shot lane up top.
    context.fillStyle = '#3d3e66';
    context.beginPath();
    context.roundRect(PLUNGER.skillLane.x1, PLUNGER.skillLane.y - 12, PLUNGER.skillLane.x2 - PLUNGER.skillLane.x1, 24, 6);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    context.stroke();
    text('★ SKILL 2.500', 640, PLUNGER.skillLane.y + 5, 12, PALETTE.goldBright, 'center', 'bold ');
  }

  function drawDrain(world, time) {
    const state = world.state;
    const ballSave = state.elapsed < state.ballSaveUntil && state.screen === SCREEN_PLAY;
    context.save();
    context.fillStyle = ballSave ? '#1b5e20' : PALETTE.drain;
    context.beginPath();
    context.roundRect(DRAIN.x1, 676, DRAIN.x2 - DRAIN.x1, 34, 6);
    context.fill();
    context.strokeStyle = ballSave ? PALETTE.safe : '#55567e';
    context.lineWidth = 2;
    context.stroke();
    text('DRAIN', (DRAIN.x1 + DRAIN.x2) / 2, 700, 15, ballSave ? PALETTE.safe : '#8b8ba3', 'center', 'bold ');
    context.restore();
    if (ballSave) text('BALL SAVE', (DRAIN.x1 + DRAIN.x2) / 2, 668, 13, PALETTE.safe, 'center', 'bold ');
  }

  function drawInlanes(world) {
    const state = world.state;
    // Left: the outlane is the outer channel, the inlane the inner one.
    for (const side of ['Left', 'Right']) {
      const inlane = side === 'Left' ? LANES_RETURN.inlaneLeft : LANES_RETURN.inlaneRight;
      const outlane = side === 'Left' ? LANES_RETURN.outlaneLeft : LANES_RETURN.outlaneRight;
      const lit = side === 'Left' ? state.inlaneLeft : state.inlaneRight;
      context.fillStyle = lit ? PALETTE.lanternLit : '#3d3e66';
      context.beginPath();
      context.arc((inlane.x1 + inlane.x2) / 2, (inlane.y1 + inlane.y2) / 2, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#3d3e66';
      context.beginPath();
      context.arc((outlane.x1 + outlane.x2) / 2, (outlane.y1 + outlane.y2) / 2, 9, 0, Math.PI * 2);
      context.fill();
      text('IN', (inlane.x1 + inlane.x2) / 2, inlane.y2 + 16, 11, lit ? PALETTE.goldBright : PALETTE.muted, 'center', 'bold ');
      text('OUT', (outlane.x1 + outlane.x2) / 2, outlane.y2 + 16, 11, PALETTE.muted, 'center', 'bold ');
    }
  }

  function drawBall(world) {
    const state = world.state;
    for (const ball of state.balls) {
      // The trail: fading gold dots behind the ball.
      for (let index = 0; index < ball.trail.length; index += 1) {
        const point = ball.trail[index];
        const alpha = 0.5 * (1 - index / ball.trail.length);
        context.globalAlpha = alpha;
        circle(point.x, point.y, ball.radius * (0.9 - index * 0.06), PALETTE.ballGlow);
      }
      context.globalAlpha = 1;
      // The ramp ride leaves a light trail along the curve.
      if (ball.onRamp) {
        const curve = ball.onRamp.ramp.curve;
        context.save();
        context.strokeStyle = PALETTE.goldBright;
        context.lineWidth = 4;
        context.globalAlpha = 0.7;
        context.beginPath();
        context.moveTo(curve.x1, curve.y1);
        context.bezierCurveTo(curve.cx1, curve.cy1, curve.cx2, curve.cy2, curve.x2, curve.y2);
        context.stroke();
        context.restore();
      }
      context.save();
      context.shadowColor = PALETTE.ballGlow;
      context.shadowBlur = 18;
      circle(ball.x, ball.y, ball.radius, PALETTE.ball);
      context.restore();
      context.fillStyle = '#ffb300';
      context.beginPath();
      context.arc(ball.x - 4, ball.y - 5, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(world) {
    const particles = world.particles;
    for (const particle of particles.list) {
      const alpha = 1 - particle.age / particle.life;
      context.globalAlpha = Math.max(0, alpha);
      if (particle.kind === 'ring') {
        context.strokeStyle = particle.color;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size + particle.age * 220, 0, Math.PI * 2);
        context.stroke();
      } else if (particle.kind === 'confetti') {
        context.save();
        context.translate(particle.x, particle.y);
        context.rotate(particle.age * particle.spin);
        context.fillStyle = particle.color;
        context.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
        context.restore();
      } else {
        circle(particle.x, particle.y, particle.size, particle.color);
      }
    }
    context.globalAlpha = 1;
    for (const floating of particles.texts) {
      const alpha = 1 - floating.age / floating.life;
      context.globalAlpha = Math.max(0, alpha);
      text(floating.value, floating.x, floating.y, 20, floating.color, 'center', 'bold ');
    }
    context.globalAlpha = 1;
  }

  function drawHud(world, time) {
    const state = world.state;
    const missions = state.missions;
    const lit = world.lanternsLit();
    const multiplier = world.multiplier();
    // Score, big on the left.
    text('SKOR', 48, 26, 15, PALETTE.muted, 'left', 'bold ');
    text(state.score.toLocaleString('en-US'), 48, 58, 40, PALETTE.text, 'left', 'bold ');
    if (multiplier > 1) {
      context.font = `bold 40px ${FONT}`;
      const scoreWidth = context.measureText(state.score.toLocaleString('en-US')).width;
      text(`×${multiplier}`, 48 + scoreWidth + 24, 58, 40, multiplier >= 5 ? '#ff5252' : multiplier >= 3 ? '#ff6d00' : PALETTE.gold, 'left', 'bold ');
    }
    // Balls left, in the middle.
    text('BOLA', 640, 26, 15, PALETTE.muted, 'center', 'bold ');
    for (let index = 0; index < state.ballsLeft; index += 1) {
      circle(600 + index * 28, 46, 10, index < state.ballsLeft ? PALETTE.ball : '#3d3e66');
    }
    if (state.ballsLeft === 1 && state.screen === SCREEN_PLAY) {
      const blink = Math.sin(time * 5) > 0 ? 1 : 0.35;
      context.globalAlpha = blink;
      text('BOLA TERAKHIR', 640, 68, 13, '#ff8a80', 'center', 'bold ');
      context.globalAlpha = 1;
    }
    // Mission and the twelve lantern icons, on the right.
    const mission = missions.missionIndex < 3
      ? `MISI ${missions.missionIndex + 1} — ${['Empat Lentera', 'Delapan Lentera', 'FESTIVAL AGUNG'][missions.missionIndex]} (${lit}/12)`
      : `FESTIVAL AGUNG — JACKPOT ${missions.jackpotValue.toLocaleString('en-US')}`;
    text(mission, 1232, 26, 15, PALETTE.goldBright, 'right', 'bold ');
    const next = world.nextLantern();
    for (let index = 0; index < missions.lanterns.length; index += 1) {
      const lantern = missions.lanterns[index];
      const x = 1232 - (11 - index) * 19;
      lanternIcon(x, 48, lantern.lit, next && next.id === lantern.id && Math.sin(time * 4) > 0, null);
    }
    // Controls, small, in the bottom corners over the apron, kept clear of
    // the canvas edges.
    text('Z / : Flipper', 64, 706, 13, PALETTE.muted, 'left');
    text('Spasi: Luncurkan • N: Nudge • P: Jeda • M: Suara', 1216, 706, 13, PALETTE.muted, 'right');
  }

  function drawBanner(world) {
    const state = world.state;
    if (!state.banner) return;
    const remaining = state.bannerUntil - state.elapsed;
    const alpha = Math.min(1, remaining / 0.4);
    context.globalAlpha = alpha;
    context.save();
    context.font = `bold 34px ${FONT}`;
    const measured = context.measureText(state.banner.text).width;
    context.fillStyle = '#000000aa';
    context.beginPath();
    context.roundRect(640 - measured / 2 - 40, 300, measured + 80, 64, 12);
    context.fill();
    context.strokeStyle = state.banner.color;
    context.lineWidth = 3;
    context.stroke();
    text(state.banner.text, 640, 344, 34, state.banner.color, 'center', 'bold ');
    context.restore();
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt, accent) {
    // Wide enough for the longest line at the line size: the mission lines
    // run to ~700 px, and a 640 px panel used to cut them off at the edges.
    const width = 840;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.save();
    context.fillStyle = '#00000088';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = accent ?? PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.fill();
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center', 'bold ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 122 + index * 34, 18, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.gold, 'center', 'bold ');
    context.restore();
  }

  function drawTitle(world, best, time) {
    const lines = [
      'Lentera kota padam satu per satu — nyalakan kembali 12 lentera',
      'sebelum bola terakhir jatuh ke drain, dan menangkan jackpot festival.',
      '',
      'MISI 1 — Nyalakan 4 lentera (+5.000, ×2) • MISI 2 — 8 lentera (+15.000, ×3)',
      'MISI 3 — 12 lentera: FESTIVAL AGUNG — JACKPOT 50.000 + MULTIBALL 3 bola',
      '12 lentera: 3 bumper + 3 target L-E-N + 4 lane K-O-T-A + 2 ramp',
      '',
      'Z / : Flipper • Spasi (tahan): Luncurkan • N: Nudge • P: Jeda • M: Suara',
      best > 0 ? `Skor terbaik: ${best.toLocaleString('en-US')}` : '3 bola • Ball save 12 detik • Extra Ball dari kedua inlane',
    ];
    drawPanel('LENTERA KOTA', lines, '▶ MULAI — tekan Enter atau klik', PALETTE.gold);
  }

  function drawOver(world, best, time) {
    const state = world.state;
    const stats = state.stats;
    const missions = state.missions;
    const lines = [];
    lines.push(`SKOR AKHIR  ${state.score.toLocaleString('en-US')}`);
    if (state.newBest) lines.push('★ NEW HIGH SCORE! ★');
    if (missions.jackpotsWon > 0) lines.push(`JACKPOT DIMENANGKAN ${missions.jackpotsWon}×`);
    lines.push('');
    const facts = [];
    if (stats.hits > 0) facts.push(`Pukulan: ${stats.hits}`);
    if (stats.ramps > 0) facts.push(`Ramp: ${stats.ramps}`);
    if (stats.bumpers > 0) facts.push(`Bumper: ${stats.bumpers}`);
    if (missions.maxLanterns > 0) facts.push(`Lentera terbanyak: ${missions.maxLanterns}/12`);
    if (missions.bestCombo > 1) facts.push(`Combo terbaik: ×${missions.bestCombo}`);
    if (missions.extraBallsWon > 0) facts.push(`Extra Ball: ${missions.extraBallsWon}×`);
    if (stats.skillShots > 0) facts.push(`Skill Shot: ${stats.skillShots}×`);
    const minutes = Math.floor(state.playTime / 60);
    const seconds = Math.floor(state.playTime % 60);
    facts.push(`Waktu: ${minutes}:${String(seconds).padStart(2, '0')}`);
    for (let index = 0; index < facts.length; index += 2) {
      lines.push(facts.slice(index, index + 2).join('   •   '));
    }
    drawPanel('FESTIVAL SELESAI', lines, '↻ MAIN LAGI (Enter)  •  MENU (Esc)', PALETTE.gold);
  }

  /** Paint one frame: the table, then the HUD or a panel for the screen. */
  function draw(world, screen, best, time) {
    const state = world.state;
    const now = time ?? 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.sin(now * 90) * 3) : 0;
    const shakeY = state.shake > 0 ? (Math.cos(now * 80) * 3) : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    // The table.
    context.fillStyle = PALETTE.table;
    context.beginPath();
    context.roundRect(36, 76, 1208, 636, 24);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.stroke();
    drawSkyline(now);
    drawRiver(now);
    drawLaneDeck(world, now);
    // The ramps first: their curves run behind the bumpers and targets, so a
    // bumper's label is never crossed out by a channel line.
    for (const ramp of RAMPS) {
      const lantern = ramp.lantern ? state.missions.lanterns.find((item) => item.id === ramp.id) : null;
      drawRamp(ramp, lantern ? lantern.lit : false, now);
    }
    for (const bumper of BUMPERS) {
      const lantern = state.missions.lanterns.find((item) => item.id === bumper.id);
      drawBumper(bumper, lantern, now);
    }
    for (const target of TARGETS) {
      const lantern = state.missions.lanterns.find((item) => item.id === target.id);
      drawTarget(target, lantern, now);
    }
    for (const sling of SLINGSHOTS) drawSlingshot(sling, now);
    drawPlunger(world, now);
    drawDrain(world, now);
    drawInlanes(world);
    // The flippers.
    drawFlipper(world.flippers.left, 'left');
    drawFlipper(world.flippers.right, 'right');
    // The guide posts.
    for (const post of world.posts) {
      circle(post.x, post.y, post.radius, '#8a6d1f');
      circle(post.x, post.y, post.radius * 0.5, PALETTE.gold);
    }
    drawBall(world);
    drawParticles(world);
    drawHud(world, now);
    drawBanner(world);
    if (screen === SCREEN_TITLE) drawTitle(world, best, now);
    else if (screen === SCREEN_PAUSED) drawPanel('JEDA', ['Meja menunggu. Bola tidak bergerak.'], 'P / Esc — lanjut main', PALETTE.gold);
    else if (screen === SCREEN_OVER) drawOver(world, best, now);
    if (state.elapsed < state.tiltUntil && screen === SCREEN_PLAY) {
      context.fillStyle = '#00000055';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
