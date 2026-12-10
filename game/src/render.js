// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The portrait table stands in the middle; the left panel holds score, mission
// and the 12 lanterns; the right panel holds the controls. Brightness hierarchy, by
// design: the ball and the flippers are the brightest things on screen, then the ramps,
// then the decoration — the background stays simple so the table reads at 768 px.
import {
  BALLS_PER_GAME, DRAIN, FIELD, FONT, FONT_DISPLAY, LANES, MISSIONS, PALETTE, PANEL_LEFT,
  PANEL_RIGHT, PLUNGER, TABLE, TABLE_CENTRE_X,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function formatNumber(value) {
  return Math.floor(value).toLocaleString('en-US');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const cssView = { scale: 1, ox: 0, oy: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    cssView.scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    cssView.ox = (window.innerWidth - FIELD.width * cssView.scale) / 2;
    cssView.oy = (window.innerHeight - FIELD.height * cssView.scale) / 2;
  }

  const fonts = new Map();
  function font(size, display) {
    const key = (display ? 'd' : '') + size;
    if (!fonts.has(key)) fonts.set(key, `${display ? '900 ' : ''}${size}px ${display ? FONT_DISPLAY : FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, display) {
    context.font = font(size, display);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  // ---- background and table ----

  function drawBackground(state) {
    const dusk = state.lighting === 'dusk';
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, dusk ? PALETTE.duskSky : '#141736');
    gradient.addColorStop(1, PALETTE.backdrop);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTableBase(state) {
    const dusk = state.lighting === 'dusk';
    const gradient = context.createLinearGradient(0, TABLE.y, 0, TABLE.y + TABLE.height);
    gradient.addColorStop(0, dusk ? '#5a3358' : PALETTE.tableTop);
    gradient.addColorStop(0.55, dusk ? PALETTE.duskTable : '#1e2156');
    gradient.addColorStop(1, PALETTE.tableBottom);
    context.fillStyle = gradient;
    context.fillRect(TABLE.x, TABLE.y, TABLE.width, TABLE.height);
    // A faint batik kawung pattern, only at the edges and at very low opacity, so the
    // middle of the table stays clean and the ball stays the brightest thing there.
    context.save();
    context.globalAlpha = 0.05;
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 1.5;
    for (let row = 0; row < 9; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        const x = TABLE.x + 22 + col * (TABLE.width - 44);
        const y = 60 + row * 78;
        context.beginPath();
        context.arc(x, y, 13, 0, Math.PI * 2);
        context.stroke();
        context.beginPath();
        context.arc(x, y, 6, 0, Math.PI * 2);
        context.stroke();
      }
    }
    context.restore();
    // Hanging lanterns along both edges of the table: the cluster that fills the middle
    // without competing with the targets — dim red and gold paper lanterns on strings.
    drawHangingLanterns(state);
    // Gold table edge.
    context.strokeStyle = PALETTE.tableEdge;
    context.lineWidth = 3;
    context.strokeRect(TABLE.x, TABLE.y, TABLE.width, TABLE.height);
  }

  function drawHangingLanterns(state) {
    const pulse = 0.55 + 0.15 * Math.sin(state.elapsed * 1.4);
    const spots = [
      { x: 342, y: 250, r: 12, colour: '#e53935' }, { x: 342, y: 330, r: 9, colour: '#ffb300' },
      { x: 342, y: 430, r: 11, colour: '#e53935' }, { x: 938, y: 250, r: 12, colour: '#ffb300' },
      { x: 938, y: 330, r: 9, colour: '#e53935' }, { x: 938, y: 430, r: 11, colour: '#ffb300' },
    ];
    for (const spot of spots) {
      context.save();
      context.globalAlpha = pulse;
      context.strokeStyle = '#8d6e63';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(spot.x, spot.y - 46);
      context.lineTo(spot.x, spot.y - spot.r);
      context.stroke();
      context.fillStyle = spot.colour;
      context.beginPath();
      context.ellipse(spot.x, spot.y, spot.r, spot.r * 1.25, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255, 213, 79, 0.85)';
      context.fillRect(spot.x - 1.5, spot.y - spot.r * 1.25, 3, spot.r * 2.5);
      context.restore();
    }
  }

  function drawWalls(state) {
    context.strokeStyle = PALETTE.wall;
    context.lineWidth = 4;
    context.lineCap = 'round';
    for (const wall of state.table.walls) {
      // The plunger divider is drawn as a warm rail, not a plain wall.
      if (wall.ax === PLUNGER.laneLeft && wall.bx === PLUNGER.laneLeft) {
        context.strokeStyle = '#8d6e63';
        context.lineWidth = 5;
      } else {
        context.strokeStyle = PALETTE.wall;
        context.lineWidth = 4;
      }
      context.beginPath();
      context.moveTo(wall.ax, wall.ay);
      context.lineTo(wall.bx, wall.by);
      context.stroke();
    }
  }

  // ---- table elements ----

  function drawLanes(state) {
    const table = state.table;
    context.textBaseline = 'middle';
    for (const lane of table.lanes) {
      const cx = (lane.x0 + lane.x1) / 2;
      const lit = lane.lit;
      context.fillStyle = lit ? 'rgba(255, 193, 7, 0.35)' : 'rgba(255, 255, 255, 0.04)';
      context.fillRect(lane.x0 + 2, 152, lane.x1 - lane.x0 - 4, 66);
      // The next unlit lane pulses gently: the player can always see what to aim at.
      const nextUnlit = !lit && table.lanes.find((item) => !item.lit) === lane;
      if (nextUnlit) {
        const pulse = 0.5 + 0.3 * Math.sin(state.elapsed * 4);
        context.strokeStyle = `rgba(255, 213, 79, ${pulse})`;
        context.lineWidth = 3;
        context.strokeRect(lane.x0 + 2, 152, lane.x1 - lane.x0 - 4, 66);
      }
      text(lane.letter, cx, 186, 34, lit ? PALETTE.goldBright : '#8a84a8', 'center', true);
    }
  }

  function drawBumpers(state) {
    for (const bumper of state.table.bumpers) {
      const flash = bumper.flash;
      context.save();
      if (flash > 0) {
        context.shadowColor = bumper.colour;
        context.shadowBlur = 30 * flash;
      } else if (bumper.lit) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 14;
      }
      context.fillStyle = bumper.lit ? bumper.colour : '#3a3f6e';
      context.beginPath();
      context.arc(bumper.x, bumper.y, bumper.r, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.strokeStyle = bumper.lit ? PALETTE.goldBright : '#565b8f';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(bumper.x, bumper.y, bumper.r - 2, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = bumper.lit ? '#fff8e1' : '#8a84a8';
      context.beginPath();
      context.arc(bumper.x, bumper.y, bumper.r * 0.38, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawRamps(state) {
    for (const ramp of state.table.ramps) {
      const path = ramp.path;
      const flash = ramp.flash;
      // Two warm rails with a glow, so a ramp reads as an object, not a line.
      for (const offset of [-14, 14]) {
        context.save();
        context.strokeStyle = flash > 0 ? PALETTE.goldBright : '#b5893c';
        context.lineWidth = 6;
        context.shadowColor = '#ffc107';
        context.shadowBlur = flash > 0 ? 18 : 6;
        context.beginPath();
        context.moveTo(path[0].x + offset, path[0].y);
        context.bezierCurveTo(path[1].x + offset, path[1].y, path[2].x + offset, path[2].y, path[3].x + offset, path[3].y);
        context.stroke();
        context.restore();
      }
      // Direction chevrons along the rails.
      context.fillStyle = flash > 0 ? PALETTE.goldBright : 'rgba(255, 213, 79, 0.6)';
      for (const t of [0.35, 0.65]) {
        const u = 1 - t;
        const x = u * u * u * path[0].x + 3 * u * u * t * path[1].x + 3 * u * t * t * path[2].x + t * t * t * path[3].x;
        const y = u * u * u * path[0].y + 3 * u * u * t * path[1].y + 3 * u * t * t * path[2].y + t * t * t * path[3].y;
        context.beginPath();
        context.moveTo(x, y - 7);
        context.lineTo(x + 8, y);
        context.lineTo(x, y + 7);
        context.closePath();
        context.fill();
      }
      // The mouth: a glowing gate with its label and its icon.
      const mouth = ramp.mouth;
      context.save();
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = ramp.hit ? 16 : 8;
      context.fillStyle = ramp.hit ? PALETTE.gold : '#5d4a1f';
      context.beginPath();
      context.arc(mouth.x, mouth.y, mouth.r, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.fillStyle = '#1a1d4b';
      context.beginPath();
      context.arc(mouth.x, mouth.y, mouth.r - 9, 0, Math.PI * 2);
      context.fill();
      text(ramp.name, mouth.x, mouth.y + 52, 15, ramp.hit ? PALETTE.goldBright : '#c9b98a', 'center', true);
      if (ramp.id === 'ramp-jembatan') drawBridgeIcon(mouth.x, mouth.y - 2);
      else if (ramp.id === 'ramp-menara') drawPagodaIcon(mouth.x, mouth.y - 2);
      else drawTwinRailIcon(mouth.x, mouth.y - 2);
    }
  }

  function drawBridgeIcon(x, y) {
    context.strokeStyle = '#ff8a65';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(x, y + 12, 14, Math.PI, 0);
    context.stroke();
    context.fillStyle = '#e53935';
    context.beginPath();
    context.arc(x, y - 4, 5, 0, Math.PI * 2);
    context.fill();
  }

  function drawPagodaIcon(x, y) {
    context.fillStyle = '#e53935';
    context.fillRect(x - 9, y - 8, 18, 5);
    context.fillRect(x - 12, y - 1, 24, 5);
    context.fillRect(x - 7, y + 6, 14, 6);
    context.fillStyle = '#ffc107';
    context.beginPath();
    context.moveTo(x, y - 16);
    context.lineTo(x + 5, y - 8);
    context.lineTo(x - 5, y - 8);
    context.closePath();
    context.fill();
  }

  function drawTwinRailIcon(x, y) {
    context.strokeStyle = '#4dd0e1';
    context.lineWidth = 3;
    for (const offset of [-6, 6]) {
      context.beginPath();
      context.moveTo(x + offset - 8, y + 10);
      context.quadraticCurveTo(x + offset, y - 12, x + offset + 8, y + 10);
      context.stroke();
    }
  }

  function drawTargets(state) {
    for (const target of state.table.targets) {
      const lit = target.lit;
      context.save();
      if (lit) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 14;
      }
      context.fillStyle = lit ? '#ffb300' : '#2c3060';
      roundRect(target.x - target.w / 2, target.y - target.h / 2, target.w, target.h, 6);
      context.fill();
      context.restore();
      context.strokeStyle = lit ? PALETTE.goldBright : '#565b8f';
      context.lineWidth = 2;
      roundRect(target.x - target.w / 2, target.y - target.h / 2, target.w, target.h, 6);
      context.stroke();
      text(target.letter, target.x, target.y + 11, 26, lit ? '#1a1d4b' : '#c9c4de', 'center', true);
    }
  }

  function drawSlingshots(state) {
    const faces = [
      { points: [[455, 540], [560, 580], [455, 610]], flash: state.table.slingshots[0].flash },
      { points: [[825, 540], [720, 580], [825, 610]], flash: state.table.slingshots[1].flash },
    ];
    for (const sling of faces) {
      context.save();
      if (sling.flash > 0) {
        context.shadowColor = '#ff8a65';
        context.shadowBlur = 18 * sling.flash;
      }
      context.fillStyle = '#3d4278';
      context.beginPath();
      context.moveTo(sling.points[0][0], sling.points[0][1]);
      context.lineTo(sling.points[1][0], sling.points[1][1]);
      context.lineTo(sling.points[2][0], sling.points[2][1]);
      context.closePath();
      context.fill();
      context.restore();
      context.strokeStyle = '#ff8a65';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(sling.points[0][0], sling.points[0][1]);
      context.lineTo(sling.points[1][0], sling.points[1][1]);
      context.stroke();
    }
  }

  function drawSideLanes(state) {
    for (const lane of state.table.inlanes) {
      const cx = (lane.x0 + lane.x1) / 2;
      context.fillStyle = lane.lit ? 'rgba(102, 187, 106, 0.55)' : 'rgba(255, 255, 255, 0.05)';
      context.fillRect(lane.x0, lane.y0, lane.x1 - lane.x0, lane.y1 - lane.y0);
      text('IN', cx, lane.y0 + 34, 13, lane.lit ? PALETTE.green : '#8a84a8', 'center', true);
    }
    for (const lane of state.table.outlanes) {
      const cx = (lane.x0 + lane.x1) / 2;
      context.fillStyle = 'rgba(229, 57, 53, 0.12)';
      context.fillRect(lane.x0, lane.y0, lane.x1 - lane.x0, lane.y1 - lane.y0);
      text('OUT', cx, lane.y0 + 34, 13, '#b06a68', 'center', true);
    }
  }

  function drawFlippers(state) {
    for (const side of ['left', 'right']) {
      const flipper = state.flippers[side];
      const pivot = flipper.pivot;
      const direction = flipper.outward < 0 ? Math.PI - flipper.angle : flipper.angle;
      const tipX = pivot.x + Math.cos(direction) * 95;
      const tipY = pivot.y + Math.sin(direction) * 95;
      context.save();
      context.shadowColor = '#ff6d00';
      context.shadowBlur = 16;
      context.strokeStyle = PALETTE.flipper;
      context.lineWidth = 15;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(pivot.x, pivot.y);
      context.lineTo(tipX, tipY);
      context.stroke();
      context.restore();
      context.strokeStyle = PALETTE.flipperTip;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(tipX - Math.cos(direction) * 12, tipY - Math.sin(direction) * 12);
      context.lineTo(tipX, tipY);
      context.stroke();
      context.fillStyle = '#37474f';
      context.beginPath();
      context.arc(pivot.x, pivot.y, 8, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawDrain(state) {
    // The drain is a labelled gap between the flippers, fully inside the canvas.
    context.fillStyle = '#05060f';
    context.fillRect(DRAIN.x0, DRAIN.y - 6, DRAIN.x1 - DRAIN.x0, 18);
    text('DRAIN', TABLE_CENTRE_X, DRAIN.y + 8, 15, '#ff8a80', 'center', true);
    if (state.ballSaveTimer > 0) {
      const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 6);
      text('BALL SAVE ' + Math.ceil(state.ballSaveTimer) + 's', TABLE_CENTRE_X, DRAIN.y - 16, 14, `rgba(102, 187, 106, ${pulse})`, 'center', true);
    }
  }

  function drawPlunger(state) {
    // The launch lane, its power meter and the skill-shot window.
    context.fillStyle = 'rgba(255, 255, 255, 0.05)';
    context.fillRect(PLUNGER.laneLeft, 60, PLUNGER.laneRight - PLUNGER.laneLeft, 640);
    context.strokeStyle = '#8d6e63';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(PLUNGER.laneLeft, 60);
    context.lineTo(PLUNGER.laneLeft, 700);
    context.stroke();
    text('SKILL', 942, 120, 12, '#c9b98a', 'center', true);
    text('SHOT', 942, 136, 12, '#c9b98a', 'center', true);
    const power = state.plungerPower;
    if (state.phase === 'launch' || power > 0) {
      const barX = 926;
      const barTop = 640;
      const barHeight = 220;
      context.fillStyle = '#22254a';
      context.fillRect(barX, barTop - barHeight, 32, barHeight);
      const fillHeight = barHeight * power;
      const gradient = context.createLinearGradient(0, barTop, 0, barTop - barHeight);
      gradient.addColorStop(0, '#66bb6a');
      gradient.addColorStop(0.6, '#ffc107');
      gradient.addColorStop(1, '#e53935');
      context.fillStyle = gradient;
      context.fillRect(barX, barTop - fillHeight, 32, fillHeight);
      // The gold skill window on the meter.
      context.fillStyle = 'rgba(255, 213, 79, 0.9)';
      context.fillRect(barX - 3, barTop - barHeight * 0.78, 38, 4);
      context.fillRect(barX - 3, barTop - barHeight * 0.6, 38, 4);
    }
  }

  function drawBalls(state) {
    for (const ball of state.balls) {
      if (!ball.active) continue;
      // The trail: fading gold dots behind the ball.
      for (let index = 0; index < ball.trail.length; index += 1) {
        const point = ball.trail[index];
        const alpha = (index / ball.trail.length) * 0.35;
        context.fillStyle = `rgba(255, 202, 40, ${alpha})`;
        context.beginPath();
        context.arc(point.x, point.y, 5 + index, 0, Math.PI * 2);
        context.fill();
      }
      context.save();
      context.shadowColor = PALETTE.ballGlow;
      context.shadowBlur = 22;
      context.fillStyle = PALETTE.ball;
      context.beginPath();
      context.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.fillStyle = 'rgba(255, 255, 255, 0.9)';
      context.beginPath();
      context.arc(ball.x - 4, ball.y - 4, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(state) {
    const particles = state.particles;
    for (const spark of particles.sparks) {
      if (!spark.active) continue;
      context.globalAlpha = Math.max(0, spark.life / spark.maxLife);
      context.fillStyle = spark.colour;
      context.beginPath();
      context.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const piece of particles.confetti) {
      if (!piece.active) continue;
      context.globalAlpha = Math.min(1, piece.life);
      context.fillStyle = piece.colour;
      context.fillRect(piece.x - piece.size / 2, piece.y - piece.size / 2, piece.size, piece.size * 0.6);
    }
    context.globalAlpha = 1;
    for (const item of particles.texts) {
      if (!item.active) continue;
      context.globalAlpha = Math.min(1, item.life);
      context.font = font(item.size, true);
      context.fillStyle = item.colour;
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      context.fillText(item.value, item.x, item.y);
    }
    context.globalAlpha = 1;
  }

  function drawBanner(state) {
    const banner = state.banner;
    if (!banner) return;
    const alpha = Math.min(1, banner.timer);
    context.save();
    context.globalAlpha = alpha;
    const width = 520;
    const x = TABLE_CENTRE_X - width / 2;
    const y = 52;
    context.fillStyle = 'rgba(26, 20, 8, 0.92)';
    roundRect(x, y, width, 58, 10);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    roundRect(x, y, width, 58, 10);
    context.stroke();
    text(banner.text, TABLE_CENTRE_X, y + 27, 26, PALETTE.goldBright, 'center', true);
    if (banner.sub) text(banner.sub, TABLE_CENTRE_X, y + 48, 16, '#e8e4d8', 'center');
    context.restore();
  }

  // ---- side panels ----

  function drawLanternRow(state, x, y) {
    const missions = state.missions;
    const lit = missions.litLanterns();
    for (let index = 0; index < 12; index += 1) {
      const lx = x + (index % 6) * 44;
      const ly = y + Math.floor(index / 6) * 40;
      const isLit = index < lit;
      context.save();
      if (isLit) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 12;
      }
      context.fillStyle = isLit ? '#ffb300' : '#3a3f6e';
      context.beginPath();
      context.ellipse(lx, ly, 13, 16, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.fillStyle = isLit ? '#fff8e1' : '#565b8f';
      context.fillRect(lx - 1.5, ly - 16, 3, 32);
    }
  }

  function drawLeftPanel(state, best) {
    const missions = state.missions;
    const progress = missions.missionProgress();
    const mission = MISSIONS[missions.state.missionIndex];
    context.fillStyle = PALETTE.panel;
    context.fillRect(PANEL_LEFT.x, 0, PANEL_LEFT.width, FIELD.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(PANEL_LEFT.width - 2, 0, 2, FIELD.height);

    text('LENTERA KOTA', 24, 44, 26, PALETTE.goldBright, 'left', true);
    text('Festival lentera malam', 24, 68, 14, PALETTE.muted, 'left');

    text('SKOR', 24, 116, 15, PALETTE.muted, 'left', true);
    text(formatNumber(missions.state.score), 24, 158, 44, PALETTE.text, 'left', true);
    text('TERBAIK  ' + formatNumber(best), 24, 184, 15, PALETTE.muted, 'left');

    // Mission box.
    context.fillStyle = '#10122e';
    roundRect(16, 204, 264, 108, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(16, 204, 264, 108, 10);
    context.stroke();
    text('MISI ' + mission.id + ' — ' + mission.name, 28, 232, 16, PALETTE.goldBright, 'left', true);
    text(mission.goal, 28, 256, 14, PALETTE.panelText, 'left');
    text(progress.done + ' / ' + progress.total, 28, 286, 26, PALETTE.text, 'left', true);
    context.fillStyle = '#2c3060';
    context.fillRect(28, 296, 240, 8);
    context.fillStyle = PALETTE.gold;
    context.fillRect(28, 296, 240 * (progress.done / progress.total), 8);

    text('LENTERA  ' + missions.litLanterns() + ' / 12', 24, 352, 15, PALETTE.muted, 'left', true);
    drawLanternRow(state, 40, 376);

    text('JACKPOT', 24, 452, 15, PALETTE.muted, 'left', true);
    text(formatNumber(missions.state.jackpot), 24, 490, 32, PALETTE.goldBright, 'left', true);
    text('siklus ' + missions.state.jackpotCycle + '  ·  +25.000 tiap siklus', 24, 514, 13, PALETTE.muted, 'left');

    const multiplier = missions.effectiveMultiplier();
    text('PENGALI', 24, 556, 15, PALETTE.muted, 'left', true);
    text('×' + multiplier, 24, 594, 32, multiplier > 1 ? PALETTE.goldBright : PALETTE.panelText, 'left', true);

    text('BOLA', 24, 636, 15, PALETTE.muted, 'left', true);
    for (let index = 0; index < BALLS_PER_GAME; index += 1) {
      context.fillStyle = index < state.ballsLeft ? PALETTE.ball : '#3a3f6e';
      context.beginPath();
      context.arc(36 + index * 34, 656, 11, 0, Math.PI * 2);
      context.fill();
    }
    if (state.ballSaveTimer > 0) {
      text('BALL SAVE AKTIF', 150, 662, 14, PALETTE.green, 'left', true);
    }

    // The DMD line: the last thing that happened, in plain words.
    text('—', 24, 700, 14, PALETTE.muted, 'left');
    const dmd = state.dmd.length > 34 ? state.dmd.slice(0, 34) + '…' : state.dmd;
    text(dmd, 24, 700, 14, PALETTE.panelText, 'left');
  }

  function drawRightPanel(state) {
    const missions = state.missions;
    context.fillStyle = PALETTE.panel;
    context.fillRect(PANEL_RIGHT.x, 0, PANEL_RIGHT.width, FIELD.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(PANEL_RIGHT.x, 0, 2, FIELD.height);

    text('KONTROL', 1008, 44, 22, PALETTE.goldBright, 'left', true);
    const controls = [
      ['Z / ←', 'flipper kiri'],
      ['/ / →', 'flipper kanan'],
      ['Spasi tahan', 'lalu lepas: luncurkan'],
      ['N', 'goyang meja (3× = TILT)'],
      ['Enter', 'mulai / main lagi'],
      ['M', 'suara nyala / mati'],
      ['P', 'jeda'],
    ];
    let y = 84;
    for (const [key, label] of controls) {
      text(key, 1008, y, 16, PALETTE.text, 'left', true);
      text(label, 1120, y, 14, PALETTE.muted, 'left');
      y += 30;
    }

    text('MISI BERANTAI', 1008, 320, 16, PALETTE.goldBright, 'left', true);
    let missionY = 350;
    for (let index = 0; index < MISSIONS.length; index += 1) {
      const item = MISSIONS[index];
      const done = index < missions.state.missionIndex;
      const current = index === missions.state.missionIndex;
      text(done ? '✓' : (current ? '›' : '·'), 1008, missionY, 18, done ? PALETTE.green : PALETTE.panelText, 'left', true);
      text('M' + item.id + ' ' + item.name, 1032, missionY, 15, current ? PALETTE.text : PALETTE.muted, 'left', true);
      text(item.goal + '  (+' + formatNumber(item.reward) + ')', 1032, missionY + 18, 12, PALETTE.muted, 'left');
      missionY += 48;
    }
    text('M3 membuka FESTIVAL AGUNG:', 1008, missionY + 6, 13, PALETTE.muted, 'left');
    text('jackpot + multiball 3 bola.', 1008, missionY + 24, 13, PALETTE.muted, 'left');

    text('CARA MAIN', 1008, 560, 16, PALETTE.goldBright, 'left', true);
    const tips = [
      'Nyalakan 12 lentera sebelum',
      'bola terakhir jatuh ke drain.',
      'Ramp Jembatan, Menara dan',
      'Sungai masing-masing +1.000.',
      'Dua inlane menyala = extra ball.',
    ];
    let tipY = 588;
    for (const tip of tips) {
      text(tip, 1008, tipY, 13, PALETTE.muted, 'left');
      tipY += 20;
    }
  }

  // ---- screens ----

  function drawTitlePanel(state, best) {
    context.fillStyle = 'rgba(5, 6, 15, 0.72)';
    context.fillRect(TABLE.x, TABLE.y, TABLE.width, TABLE.height);
    const panelX = TABLE.x + 66;
    const panelY = 150;
    context.fillStyle = 'rgba(23, 26, 56, 0.96)';
    roundRect(panelX, panelY, 540, 400, 14);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    roundRect(panelX, panelY, 540, 400, 14);
    context.stroke();
    text('LENTERA KOTA', TABLE_CENTRE_X, panelY + 74, 52, PALETTE.goldBright, 'center', true);
    text('Lentera kota padam satu per satu — nyalakan kembali', TABLE_CENTRE_X, panelY + 116, 17, PALETTE.panelText, 'center');
    text('12 lentera sebelum bola terakhir jatuh ke drain,', TABLE_CENTRE_X, panelY + 140, 17, PALETTE.panelText, 'center');
    text('dan menangkan jackpot festival.', TABLE_CENTRE_X, panelY + 164, 17, PALETTE.panelText, 'center');
    const lines = [
      'MISI 1 — GERBANG KOTA: nyalakan KOTA + LEN  (+5.000, ×2)',
      'MISI 2 — ARAK-ARAKAN: lewati 3 ramp  (+15.000, ×3)',
      'MISI 3 — SERIBU LENTERA: 12 lentera  (JACKPOT + MULTIBALL)',
    ];
    let lineY = panelY + 208;
    for (const line of lines) {
      text(line, TABLE_CENTRE_X, lineY, 15, PALETTE.muted, 'center');
      lineY += 26;
    }
    const blink = 0.6 + 0.4 * Math.sin(state.elapsed * 3);
    context.globalAlpha = blink;
    text('▶  TEKAN ENTER UNTUK MULAI', TABLE_CENTRE_X, panelY + 330, 22, PALETTE.goldBright, 'center', true);
    context.globalAlpha = 1;
    text('Z / : flipper   ·   Spasi: luncurkan   ·   N: goyang meja', TABLE_CENTRE_X, panelY + 366, 14, PALETTE.muted, 'center');
    if (best > 0) text('TERBAIK  ' + formatNumber(best), TABLE_CENTRE_X, panelY + 392, 14, PALETTE.muted, 'center');
  }

  function drawPausedPanel() {
    context.fillStyle = 'rgba(5, 6, 15, 0.7)';
    context.fillRect(TABLE.x, TABLE.y, TABLE.width, TABLE.height);
    text('JEDA', TABLE_CENTRE_X, 340, 52, PALETTE.text, 'center', true);
    text('Tekan P untuk lanjut', TABLE_CENTRE_X, 384, 18, PALETTE.muted, 'center');
  }

  function drawOverPanel(state, best) {
    const stats = state.missions.state.stats;
    context.fillStyle = 'rgba(5, 6, 15, 0.78)';
    context.fillRect(TABLE.x, TABLE.y, TABLE.width, TABLE.height);
    const panelX = TABLE.x + 96;
    const panelY = 140;
    context.fillStyle = 'rgba(23, 26, 56, 0.96)';
    roundRect(panelX, panelY, 480, 420, 14);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    roundRect(panelX, panelY, 480, 420, 14);
    context.stroke();
    text('FESTIVAL SELESAI', TABLE_CENTRE_X, panelY + 66, 40, PALETTE.goldBright, 'center', true);
    text('SKOR AKHIR', TABLE_CENTRE_X, panelY + 106, 15, PALETTE.muted, 'center', true);
    text(formatNumber(state.missions.state.score), TABLE_CENTRE_X, panelY + 158, 52, PALETTE.text, 'center', true);
    if (state.missions.state.score >= best && best > 0) {
      text('★ REKOR BARU ★', TABLE_CENTRE_X, panelY + 192, 18, PALETTE.goldBright, 'center', true);
    }
    // Only statistics that actually happened are shown — no zero rows.
    const rows = [];
    if (stats.hits > 0) rows.push('Pukulan: ' + stats.hits);
    if (stats.ramps > 0) rows.push('Ramp dilewati: ' + stats.ramps);
    if (stats.bumpers > 0) rows.push('Bumper kena: ' + stats.bumpers);
    if (stats.maxLanterns > 0) rows.push('Lentera terbanyak: ' + stats.maxLanterns + '/12');
    if (stats.bestCombo >= 5) rows.push('Combo terbaik: ×' + (stats.bestCombo >= 20 ? 5 : stats.bestCombo >= 10 ? 3 : 2));
    if (stats.jackpots > 0) rows.push('Jackpot dimenangkan: ' + stats.jackpots + '×');
    if (stats.extraBalls > 0) rows.push('Extra ball: ' + stats.extraBalls + '×');
    if (stats.skillShots > 0) rows.push('Skill shot: ' + stats.skillShots + '× dari ' + stats.launches + ' luncuran');
    const minutes = Math.floor(stats.timeSeconds / 60);
    const seconds = Math.floor(stats.timeSeconds % 60);
    rows.push('Waktu: ' + minutes + ':' + String(seconds).padStart(2, '0'));
    let rowY = panelY + 226;
    for (const row of rows) {
      text(row, TABLE_CENTRE_X, rowY, 17, PALETTE.panelText, 'center');
      rowY += 26;
    }
    const blink = 0.6 + 0.4 * Math.sin(state.elapsed * 3);
    context.globalAlpha = blink;
    text('↻  TEKAN ENTER UNTUK MAIN LAGI', TABLE_CENTRE_X, panelY + 388, 20, PALETTE.goldBright, 'center', true);
    context.globalAlpha = 1;
  }

  /** Paint one frame: background, panels, table, balls, then the screen's panel. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.sin(state.elapsed * 90) * 3 * state.shake) : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y);
    drawBackground(state);
    drawTableBase(state);
    drawWalls(state);
    drawLanes(state);
    drawRamps(state);
    drawBumpers(state);
    drawTargets(state);
    drawSlingshots(state);
    drawSideLanes(state);
    drawFlippers(state);
    drawDrain(state);
    drawPlunger(state);
    drawBalls(state);
    drawParticles(state);
    drawBanner(state);
    drawLeftPanel(state, best);
    drawRightPanel(state);
    if (screen === SCREEN_TITLE) drawTitlePanel(state, best);
    else if (screen === SCREEN_PAUSED) drawPausedPanel();
    else if (screen === SCREEN_OVER) drawOverPanel(state, best);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, cssView };
}
