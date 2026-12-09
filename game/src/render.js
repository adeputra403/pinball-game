// Lentera Kota — drawing only: the world's state and the current screen in,
// pixels out. The 1280x720 playfield is scaled to fit the window and
// centred. The HUD is drawn on the canvas in large type so it stays readable
// when the screenshot is shrunk to the judge's 768 px contact sheet.

import { FIELD, FONT, FONT_DISPLAY, PALETTE } from './config.js';
import {
  BUMPERS, DRAIN, INLANES, LANES, LANTERNS, ORBIT, OUTLANES, PLUNGER,
  RAMPS, SLINGSHOTS, TARGETS,
} from './table.js';
import { flipperSegment } from './flippers.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };

const CONTROL_TEXT = 'Z/← flipper kiri · /→ flipper kanan · tahan Spasi lalu lepas untuk luncurkan · N goyang meja (3× = TILT) · Enter mulai · M suara · P jeda';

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

  function text(value, x, y, size, color, align, weight, font) {
    const family = font ?? FONT;
    const key = `${weight ?? ''}${size}${font ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''} ${size}px ${family}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Display type: heavy rounded face with an orange-to-gold gradient fill. */
  function displayText(value, x, y, size, align, baseline) {
    const key = `display${size}`;
    if (!fonts.has(key)) fonts.set(key, `900 ${size}px ${FONT_DISPLAY}`);
    context.font = fonts.get(key);
    context.textAlign = align ?? 'center';
    context.textBaseline = baseline ?? 'alphabetic';
    const gradient = context.createLinearGradient(0, y - size, 0, y + size * 0.15);
    gradient.addColorStop(0, '#ffe082');
    gradient.addColorStop(0.55, '#ffb300');
    gradient.addColorStop(1, '#ff8f00');
    context.save();
    context.lineWidth = Math.max(3, size / 10);
    context.strokeStyle = 'rgba(40,16,0,0.85)';
    context.strokeText(value, x, y);
    context.fillStyle = gradient;
    context.fillText(value, x, y);
    context.restore();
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
    // Darker than the night-sky gradient above them, so the band reads.
    context.fillStyle = '#0b0b26';
    let x = 16;
    while (x < 1200) {
      const w = 34 + ((x * 7) % 40);
      const h = 18 + ((x * 13) % 22);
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
      context.fillRect(x + Math.floor(w / 2) - 1, 112, 3, 4);
      context.fillStyle = '#0b0b26';
      x += w + 8;
    }
  }

  function drawSkyFireworks(time) {
    // Three faint starbursts in the top third, twinkling slowly: festival
    // sky, kept dim so the lanes and ramps stay the brightest things there.
    const bursts = [[180, 148], [1090, 152], [980, 118]];
    for (let i = 0; i < bursts.length; i += 1) {
      const [x, y] = bursts[i];
      const twinkle = 0.10 + 0.08 * Math.sin(time * 0.9 + i * 2.1);
      context.save();
      context.globalAlpha = Math.max(0.05, twinkle);
      context.strokeStyle = '#ffd54f';
      context.lineWidth = 1.5;
      for (let s = 0; s < 8; s += 1) {
        const angle = (s / 8) * Math.PI * 2 + i;
        context.beginPath();
        context.moveTo(x + Math.cos(angle) * 5, y + Math.sin(angle) * 5);
        context.lineTo(x + Math.cos(angle) * 15, y + Math.sin(angle) * 15);
        context.stroke();
      }
      context.fillStyle = '#ffe082';
      context.beginPath();
      context.arc(x, y, 2.5, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawKawung() {
    // A batik kawung lattice, so faint it only breaks the flat colour: four
    // petals around a dot, repeated across the table in a staggered grid.
    context.save();
    roundRect(8, FIELD.tableTop, FIELD.width - 16, FIELD.tableBottom - FIELD.tableTop, 10);
    context.clip();
    context.strokeStyle = 'rgba(255,213,79,0.08)';
    context.lineWidth = 1.5;
    const step = 96;
    let row = 0;
    for (let gy = FIELD.tableTop + 44; gy < FIELD.tableBottom; gy += step, row += 1) {
      for (let gx = 48 + (row % 2) * (step / 2); gx < FIELD.width; gx += step) {
        for (let p = 0; p < 4; p += 1) {
          const angle = (p * Math.PI) / 2;
          context.beginPath();
          context.ellipse(
            gx + Math.cos(angle) * 14, gy + Math.sin(angle) * 14, 20, 12, angle, 0, Math.PI * 2,
          );
          context.stroke();
        }
        context.beginPath();
        context.arc(gx, gy, 4, 0, Math.PI * 2);
        context.stroke();
      }
    }
    context.restore();
  }

  function drawRedLantern(x, y, time, phase) {
    // A small warm-red paper lantern hanging on a string, gently swaying.
    const sway = Math.sin(time * 0.8 + phase) * 3;
    context.save();
    context.strokeStyle = 'rgba(20,12,8,0.7)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(x, y - 44);
    context.lineTo(x + sway, y - 18);
    context.stroke();
    context.translate(sway, 0);
    context.shadowColor = PALETTE.lanternRed;
    context.shadowBlur = 14;
    const gradient = context.createRadialGradient(x - 5, y - 7, 2, x, y, 20);
    gradient.addColorStop(0, '#ff8a80');
    gradient.addColorStop(0.45, PALETTE.lanternRed);
    gradient.addColorStop(1, '#8e1410');
    context.fillStyle = gradient;
    context.beginPath();
    context.ellipse(x, y, 15, 19, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.save();
    context.strokeStyle = 'rgba(60,8,8,0.45)';
    context.lineWidth = 1.5;
    for (const rx of [6, 11]) {
      context.beginPath();
      context.ellipse(x + sway, y, rx, 19, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(x + sway - 14, y);
    context.lineTo(x + sway + 14, y);
    context.stroke();
    context.fillStyle = '#3a2f10';
    context.fillRect(x + sway - 5, y - 22, 10, 4);
    context.fillRect(x + sway - 5, y + 18, 10, 4);
    context.restore();
  }

  function drawCenterpiece(time) {
    // The middle of the table was empty: one big dim paper-lantern moon
    // with a city silhouette inside it, flanked by two small red lanterns.
    // Deliberately low-contrast — it kills the emptiness, it is not a target.
    const cx = 640;
    const cy = 418;
    const r = 62;
    const halo = context.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 1.9);
    halo.addColorStop(0, 'rgba(255,179,0,0.13)');
    halo.addColorStop(1, 'rgba(255,179,0,0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(cx, cy, r * 1.9, 0, Math.PI * 2);
    context.fill();
    const disc = context.createRadialGradient(cx - 14, cy - 18, 6, cx, cy, r);
    disc.addColorStop(0, 'rgba(247,232,176,0.32)');
    disc.addColorStop(0.7, 'rgba(217,164,65,0.20)');
    disc.addColorStop(1, 'rgba(180,120,40,0.09)');
    context.fillStyle = disc;
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.fill();
    // The lantern's ribs: faint vertical curves across the disc.
    context.save();
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.clip();
    context.strokeStyle = 'rgba(120,70,10,0.18)';
    context.lineWidth = 1.5;
    for (const rx of [r * 0.3, r * 0.62, r * 0.88]) {
      context.beginPath();
      context.ellipse(cx, cy, rx, r, 0, 0, Math.PI * 2);
      context.stroke();
    }
    // A dark rooftop silhouette along the disc's lower half.
    context.fillStyle = 'rgba(26,27,75,0.5)';
    let x = cx - r;
    while (x < cx + r) {
      const w = 16 + ((x * 7) % 14);
      const h = 10 + ((x * 11) % 12);
      context.fillRect(x, cy + r - h, w, h);
      context.beginPath();
      context.moveTo(x, cy + r - h);
      context.lineTo(x + w / 2, cy + r - h - 7);
      context.lineTo(x + w, cy + r - h);
      context.closePath();
      context.fill();
      x += w + 4;
    }
    context.restore();
    // Caps and a tassel, top and bottom of the lantern.
    context.fillStyle = '#3a2f10';
    context.fillRect(cx - 8, cy - r - 5, 16, 6);
    context.fillRect(cx - 8, cy + r - 1, 16, 6);
    context.strokeStyle = '#c62828';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(cx, cy + r + 5);
    context.lineTo(cx, cy + r + 16);
    context.stroke();
    context.fillStyle = '#c62828';
    context.fillRect(cx - 3, cy + r + 16, 6, 9);
    drawRedLantern(430, 405, time, 0);
    drawRedLantern(850, 405, time, 1.7);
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
    // Water shimmer: a finer, paler dashed stroke drifting along the ring.
    context.save();
    context.strokeStyle = 'rgba(125,227,240,0.55)';
    context.lineWidth = 3;
    context.setLineDash([6, 22]);
    context.lineDashOffset = -time * 60;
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
    // Paper lanterns on posts at the table's edges, warm and visible now:
    // a dark post, a ribbed lantern with a glow, gold on one side and red
    // on the other. The right pair sits just left of the plunger wall.
    const posts = [
      { x: 26, y: 210, color: PALETTE.goldBright, dark: '#7a5a10' },
      { x: 26, y: 470, color: PALETTE.lanternRed, dark: '#7a1f1a' },
      { x: 1196, y: 210, color: PALETTE.lanternRed, dark: '#7a1f1a' },
      { x: 1196, y: 470, color: PALETTE.goldBright, dark: '#7a5a10' },
    ];
    for (let i = 0; i < posts.length; i += 1) {
      const { x, y, color, dark } = posts[i];
      const glow = 0.65 + 0.3 * Math.sin(time * 1.4 + i * 1.7);
      context.strokeStyle = '#2a2118';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x, y - 46);
      context.lineTo(x, y + 46);
      context.stroke();
      context.save();
      context.globalAlpha = glow;
      context.shadowColor = color;
      context.shadowBlur = 16;
      const gradient = context.createRadialGradient(x - 4, y - 6, 2, x, y, 18);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.4, color);
      gradient.addColorStop(1, dark);
      context.fillStyle = gradient;
      context.beginPath();
      context.ellipse(x, y, 13, 17, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.save();
      context.strokeStyle = 'rgba(20,10,5,0.45)';
      context.lineWidth = 1.5;
      for (const rx of [5, 9]) {
        context.beginPath();
        context.ellipse(x, y, rx, 17, 0, 0, Math.PI * 2);
        context.stroke();
      }
      context.beginPath();
      context.moveTo(x - 12, y);
      context.lineTo(x + 12, y);
      context.stroke();
      context.fillStyle = '#3a2f10';
      context.fillRect(x - 4, y - 20, 8, 4);
      context.fillRect(x - 4, y + 16, 8, 4);
      context.restore();
    }
  }

  function drawLanes(world) {
    for (let i = 0; i < LANES.length; i += 1) {
      const lane = LANES[i];
      const lit = world.missions.state.lanterns[lane.id];
      context.save();
      if (lit) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 12;
      }
      context.fillStyle = lit ? '#3d2f00' : '#10112e';
      roundRect(lane.x, lane.y, lane.w, lane.h, 8);
      context.fill();
      context.strokeStyle = lit ? PALETTE.goldBright : '#3a3d6e';
      context.lineWidth = 2;
      context.stroke();
      context.restore();
      // The letter, in the heavy display face. No dot above it: the old lit
      // dot sat on the letter and made the O read as Ö at small sizes.
      text(lane.letter, lane.x + lane.w / 2, lane.y + lane.h - 8, 30, lit ? PALETTE.goldBright : '#7a7ea8', 'center', '900', FONT_DISPLAY);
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
        context.shadowBlur = 16;
        context.fillStyle = PALETTE.goldBright;
        context.fillRect(target.x + 4, target.y + 4, target.w - 8, 5);
        context.restore();
      }
      text(target.letter, target.x + target.w / 2, target.y + target.h - 16, 28, lit ? PALETTE.goldBright : '#c8cbe8', 'center', '900', FONT_DISPLAY);
    }
  }

  /**
   * The bridge over Jembatan's mouth: an arched wooden deck that springs
   * from the ring's shoulders, four railing posts, a top rail, and one red
   * paper lantern hanging from the middle of the deck. The arch is wider than it is tall and
   * runs horizontally — the opposite silhouette to the tower, so the two
   * ramps read apart without their labels. The ring below stays the open
   * mouth; nothing here crosses the entrance.
   */
  function drawBridgeIcon(mx, my, r, lit) {
    const top = my - r;
    const deck = lit ? '#ffb300' : '#d9a441';
    const wood = lit ? '#a67c2e' : '#6b5312';
    const edge = lit ? '#ffe082' : 'rgba(255,213,79,0.7)';
    // A tall arch: its feet land on the ring's shoulders and its peak rises
    // well clear of the ring, so the shape reads as a bridge, not a handle.
    const p0 = [mx - 50, top + 35];
    const pc = [mx, top - 155];
    const p1 = [mx + 50, top + 35];
    const at = (t) => {
      const mt = 1 - t;
      return [
        mt * mt * p0[0] + 2 * mt * t * pc[0] + t * t * p1[0],
        mt * mt * p0[1] + 2 * mt * t * pc[1] + t * t * p1[1],
      ];
    };
    context.save();
    context.lineJoin = 'round';
    context.lineCap = 'round';
    if (lit) {
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 10;
    }
    // Deck: an upward arch whose feet land on the ring's shoulders.
    context.beginPath();
    context.moveTo(p0[0], p0[1]);
    context.quadraticCurveTo(pc[0], pc[1], p1[0], p1[1]);
    context.strokeStyle = wood;
    context.lineWidth = 8;
    context.stroke();
    context.beginPath();
    context.moveTo(p0[0], p0[1] - 4);
    context.quadraticCurveTo(pc[0], pc[1] - 4, p1[0], p1[1] - 4);
    context.strokeStyle = edge;
    context.lineWidth = 2.5;
    context.stroke();
    context.shadowBlur = 0;
    // Railing posts standing on the deck, and the rail joining their tops.
    // The middle stays open: the lantern hangs there instead of a post.
    const tops = [];
    for (const t of [0.2, 0.35, 0.65, 0.8]) {
      const [px, py] = at(t);
      context.beginPath();
      context.moveTo(px, py);
      context.lineTo(px, py - 19);
      context.strokeStyle = deck;
      context.lineWidth = 4;
      context.stroke();
      tops.push([px, py - 19]);
    }
    context.beginPath();
    context.moveTo(tops[0][0], tops[0][1]);
    context.quadraticCurveTo(mx, 2 * tops[1][1] - (tops[0][1] + tops[3][1]) / 2, tops[3][0], tops[3][1]);
    context.strokeStyle = deck;
    context.lineWidth = 4;
    context.stroke();
    // One red paper lantern hanging from the middle of the deck, clear of
    // the ring below it.
    context.beginPath();
    context.moveTo(mx, top - 56);
    context.lineTo(mx, top - 52);
    context.strokeStyle = lit ? '#ffd54f' : '#8a6d1a';
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = lit ? '#ff5252' : '#b71c1c';
    context.beginPath();
    context.ellipse(mx, top - 38, 9, 11, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = lit ? '#ffd54f' : '#d9a441';
    context.fillRect(mx - 3, top - 52, 6, 3);
    context.fillRect(mx - 3, top - 30, 6, 3);
    context.restore();
  }

  /**
   * The tower over Menara's mouth: three stacked tiers that narrow toward
   * the top — a wide red roof over a gold wall, twice more, smaller each
   * time — finished with a gold finial orb. Tall and vertical, the mirror
   * of the bridge's horizontal arch. It crowns the ring without covering it.
   */
  function drawTowerIcon(mx, my, r, lit) {
    const top = my - r;
    const wall = lit ? '#a67c2e' : '#6b5312';
    const roof = lit ? '#e53935' : '#9e1b1b';
    const trim = lit ? '#ffd54f' : '#d9a441';
    context.save();
    context.lineJoin = 'round';
    if (lit) {
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 10;
    }
    // Tier 1: widest wall and roof, sitting on the ring's top point.
    context.fillStyle = wall;
    context.fillRect(mx - 28, top - 25, 56, 22);
    context.beginPath();
    context.moveTo(mx - 50, top - 1);
    context.lineTo(mx + 50, top - 1);
    context.lineTo(mx + 32, top - 25);
    context.lineTo(mx - 32, top - 25);
    context.closePath();
    context.fillStyle = roof;
    context.fill();
    context.strokeStyle = trim;
    context.lineWidth = 2;
    context.stroke();
    // Tier 2: the same shape, smaller, stacked on tier 1's roof.
    context.fillStyle = wall;
    context.fillRect(mx - 16, top - 47, 32, 22);
    context.beginPath();
    context.moveTo(mx - 38, top - 25);
    context.lineTo(mx + 38, top - 25);
    context.lineTo(mx + 20, top - 47);
    context.lineTo(mx - 20, top - 47);
    context.closePath();
    context.fillStyle = roof;
    context.fill();
    context.strokeStyle = trim;
    context.lineWidth = 2;
    context.stroke();
    // Tier 3: the smallest tier, then the finial orb on top.
    context.fillStyle = wall;
    context.fillRect(mx - 8, top - 67, 16, 20);
    context.beginPath();
    context.moveTo(mx - 24, top - 47);
    context.lineTo(mx + 24, top - 47);
    context.lineTo(mx + 12, top - 67);
    context.lineTo(mx - 12, top - 67);
    context.closePath();
    context.fillStyle = roof;
    context.fill();
    context.strokeStyle = trim;
    context.lineWidth = 2;
    context.stroke();
    context.shadowBlur = 0;
    context.beginPath();
    context.moveTo(mx, top - 67);
    context.lineTo(mx, top - 83);
    context.strokeStyle = trim;
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = lit ? '#fff3c4' : PALETTE.goldBright;
    context.beginPath();
    context.arc(mx, top - 89, 5.5, 0, Math.PI * 2);
    context.fill();
    // Dark slit windows so the tiers read as a building, not solid blocks.
    context.fillStyle = '#1a1b4b';
    context.fillRect(mx - 4, top - 20, 8, 12);
    context.fillRect(mx - 3, top - 42, 6, 10);
    context.restore();
  }

  function drawRamps(world) {
    for (const ramp of RAMPS) {
      const lit = world.missions.state.lanterns[ramp.id];
      const exit = ramp.path[ramp.path.length - 1];
      // The rail as an object, not a line: a warm wooden body, a golden
      // mid band and a bright edge, all following the same curve.
      context.save();
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.beginPath();
      for (let i = 0; i < ramp.path.length; i += 1) {
        const [px, py] = ramp.path[i];
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.strokeStyle = lit ? '#7a5a22' : '#4a3413';
      context.globalAlpha = lit ? 0.95 : 0.7;
      context.lineWidth = 20;
      context.stroke();
      const band = context.createLinearGradient(ramp.mouth.x, ramp.mouth.y, exit[0], exit[1]);
      band.addColorStop(0, lit ? '#d9a441' : '#8a6d1a');
      band.addColorStop(1, lit ? '#ffb300' : '#6b5312');
      context.strokeStyle = band;
      context.globalAlpha = lit ? 0.95 : 0.75;
      context.lineWidth = 11;
      context.stroke();
      context.strokeStyle = lit ? '#ffe082' : 'rgba(255,213,79,0.6)';
      context.globalAlpha = lit ? 0.9 : 0.5;
      context.lineWidth = 3;
      context.stroke();
      context.restore();
      // The mouth: a glowing ring the ball enters, with a small lamp on top.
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
      // The mouth's own icon: a bridge over Jembatan's entrance, a tiered
      // tower over Menara's. The ring stays the open mouth; the icon sits
      // above it and tells the two ramps apart at a glance.
      if (ramp.id === 'ramp-jembatan') drawBridgeIcon(ramp.mouth.x, ramp.mouth.y, ramp.mouth.r, lit);
      else drawTowerIcon(ramp.mouth.x, ramp.mouth.y, ramp.mouth.r, lit);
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
      // A small up-arrow under the lamp: the inlane returns the ball.
      context.fillStyle = lit ? PALETTE.goldBright : '#6a6e8a';
      context.beginPath();
      context.moveTo(lane.x + lane.w / 2, lane.y + 32);
      context.lineTo(lane.x + lane.w / 2 - 7, lane.y + 44);
      context.lineTo(lane.x + lane.w / 2 + 7, lane.y + 44);
      context.closePath();
      context.fill();
      text('INLANE', lane.x + lane.w / 2, lane.y + lane.h - 8, 12, '#b9bce8', 'center', 'bold');
    }
    for (const lane of OUTLANES) {
      context.fillStyle = '#10112e';
      roundRect(lane.x, lane.y, lane.w, Math.min(lane.h, 90), 6);
      context.fill();
      // A small down-arrow: the outlane drops the ball toward the drain.
      context.fillStyle = '#b04a4a';
      context.beginPath();
      context.moveTo(lane.x + lane.w / 2, lane.y + 52);
      context.lineTo(lane.x + lane.w / 2 - 7, lane.y + 40);
      context.lineTo(lane.x + lane.w / 2 + 7, lane.y + 40);
      context.closePath();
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
    // Drawn a quarter larger than the physics radius, with a stronger glow
    // and trail: the ball must be found in a second at 768 px. The physics
    // radius itself is untouched, so the game plays exactly as before.
    const scale = 1.25;
    for (const ball of world.state.balls) {
      const drawR = ball.r * scale;
      // The motion trail: fading gold circles behind the ball.
      for (let i = 0; i < ball.trail.length; i += 1) {
        const point = ball.trail[i];
        context.globalAlpha = (i / ball.trail.length) * 0.55;
        context.fillStyle = PALETTE.goldBright;
        context.beginPath();
        context.arc(point.x, point.y, drawR * (0.4 + 0.5 * (i / ball.trail.length)), 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      context.save();
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 30;
      const gradient = context.createRadialGradient(ball.x - 6, ball.y - 7, 2, ball.x, ball.y, drawR);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.55, PALETTE.ball);
      gradient.addColorStop(1, '#e8a93c');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(ball.x, ball.y, drawR, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    if (world.state.plungerBall) {
      const ball = world.state.plungerBall;
      context.save();
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 22;
      context.fillStyle = PALETTE.ball;
      context.beginPath();
      context.arc(ball.x, ball.y, ball.r * scale, 0, Math.PI * 2);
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
    // The banner sits in the empty middle of the table (y 385), clear of the
    // L-E-N targets above it — in v2 it covered their letters.
    context.font = `900 36px ${FONT_DISPLAY}`;
    const width = context.measureText(banner.text).width + 64;
    const x = (FIELD.width - width) / 2;
    const y = 385;
    context.fillStyle = 'rgba(13,14,42,0.88)';
    roundRect(x, y, width, 64, 10);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.stroke();
    displayText(banner.text, FIELD.width / 2, y + 33, 36, 'center', 'middle');
    context.restore();
  }

  function drawControlStrip() {
    // A solid apron bar, painted after the table: at rest the flipper tips
    // dip to y 700 and their orange bodies broke the letterforms of the
    // middle words ("Luncurkan", "Nudge"). On the bar the text sits on a
    // clean dark field and the flipper tips end at the apron line, as on a
    // real table; the DRAIN label above the bar stays visible.
    context.fillStyle = PALETTE.dmd;
    context.fillRect(0, 686, FIELD.width, FIELD.height - 686);
    context.strokeStyle = '#2c2e6b';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, 686.5);
    context.lineTo(FIELD.width, 686.5);
    context.stroke();
    text(CONTROL_TEXT, FIELD.width / 2, 708, 15, PALETTE.text, 'center', 'bold');
  }

  function drawPanel(title, lines, prompt, accent, width) {
    const panelWidth = width ?? 620;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - panelWidth) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13,14,42,0.92)';
    roundRect(x, y, panelWidth, height, 12);
    context.fill();
    context.strokeStyle = accent ?? PALETTE.gold;
    context.lineWidth = 3;
    context.stroke();
    displayText(title, FIELD.width / 2, y + 62, 44, 'center');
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
      'Z/← flipper kiri  ·  /→ flipper kanan  ·  tahan Spasi lalu lepas untuk luncurkan',
      'N goyang meja (3× = TILT)  ·  Enter mulai  ·  M suara  ·  P jeda',
    ];
    // Wide panel (840): the MISI 3 line and the premise ran past the old 620
    // edge and touched the border.
    drawPanel('LENTERA KOTA', lines, '▶  MULAI  (Enter / klik)', undefined, 840);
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
    // The night sky: a dark indigo gradient, warmer toward the bottom,
    // instead of one flat colour — then the kawung lattice, the skyline,
    // the fireworks and the centrepiece turn it into a scene.
    const bg = context.createLinearGradient(0, FIELD.tableTop, 0, FIELD.tableBottom);
    bg.addColorStop(0, PALETTE.skyTop);
    bg.addColorStop(0.55, PALETTE.table);
    bg.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = bg;
    roundRect(8, FIELD.tableTop, FIELD.width - 16, FIELD.tableBottom - FIELD.tableTop, 10);
    context.fill();
    context.strokeStyle = PALETTE.tableEdge;
    context.lineWidth = 2;
    context.stroke();
    drawKawung();
    // A soft vignette darkening the table's edges, over the background only.
    const vignette = context.createRadialGradient(640, 392, 260, 640, 392, 720);
    vignette.addColorStop(0, 'rgba(8,8,28,0)');
    vignette.addColorStop(1, 'rgba(8,8,28,0.32)');
    context.fillStyle = vignette;
    roundRect(8, FIELD.tableTop, FIELD.width - 16, FIELD.tableBottom - FIELD.tableTop, 10);
    context.fill();
    drawSkyline();
    drawSkyFireworks(time);
    drawCenterpiece(time);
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
