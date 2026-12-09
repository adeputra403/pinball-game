// Lentera Kota — particles, confetti, fireworks and floating score text.
// Everything here is drawn on the canvas; floating texts are clamped into
// the middle of the table so they never cover the SUNGAI label on the left
// edge or the lane letters at the top.

import { randomRange } from './random.js';

/** Floating score text never leaves this box (the SUNGAI label sits at x < 180). */
const TEXT_BOX = { x: 200, y: 150, w: 880, h: 470 };

export function createParticles(random) {
  const sparks = [];
  const confetti = [];
  const rockets = [];
  const texts = [];
  return { random, sparks, confetti, rockets, texts };
}

/** A burst of sparks at (x, y), in the given colour. */
export function burstSparks(particles, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = particles.random() * Math.PI * 2;
    const speed = 60 + particles.random() * 260;
    particles.sparks.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
      life: 0.35 + particles.random() * 0.4, age: 0, color, size: 2 + particles.random() * 3,
    });
  }
}

/** Confetti falling from the top of the screen (jackpot moments). */
export function burstConfetti(particles, count) {
  const colors = ['#ffc107', '#e53935', '#26c6da', '#69f0ae', '#ff6d00', '#ffffff'];
  for (let i = 0; i < count; i += 1) {
    particles.confetti.push({
      x: particles.random() * 1280, y: -20 - particles.random() * 120,
      vx: (particles.random() - 0.5) * 60, vy: 90 + particles.random() * 140,
      life: 3 + particles.random() * 2, age: 0,
      color: colors[Math.floor(particles.random() * colors.length)],
      size: 4 + particles.random() * 5, spin: (particles.random() - 0.5) * 8, angle: particles.random() * Math.PI,
    });
  }
}

/** A firework rocket that climbs, then bursts (only for a big final score). */
export function launchFirework(particles, x, y) {
  particles.rockets.push({
    x, y, vy: -420 - particles.random() * 120, age: 0, life: 1.1,
    color: ['#ffc107', '#e53935', '#26c6da', '#69f0ae'][Math.floor(particles.random() * 4)],
  });
}

function burstFirework(particles, rocket) {
  for (let i = 0; i < 42; i += 1) {
    const angle = (i / 42) * Math.PI * 2 + particles.random() * 0.2;
    const speed = 120 + particles.random() * 220;
    particles.sparks.push({
      x: rocket.x, y: rocket.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.8 + particles.random() * 0.7, age: 0, color: rocket.color,
      size: 2 + particles.random() * 3,
    });
  }
}

/** A floating score text, clamped into the safe middle of the table. */
export function floatScore(particles, x, y, text, color) {
  const cx = Math.max(TEXT_BOX.x, Math.min(TEXT_BOX.x + TEXT_BOX.w, x));
  const cy = Math.max(TEXT_BOX.y, Math.min(TEXT_BOX.y + TEXT_BOX.h, y));
  particles.texts.push({ x: cx, y: cy, text, color: color ?? '#ffd54f', age: 0, life: 1.1 });
}

export function stepParticles(particles, dt) {
  for (const spark of particles.sparks) {
    spark.age += dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.vy += 320 * dt;
  }
  particles.sparks = particles.sparks.filter((s) => s.age < s.life);
  for (const piece of particles.confetti) {
    piece.age += dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.angle += piece.spin * dt;
  }
  particles.confetti = particles.confetti.filter((c) => c.age < c.life && c.y < 760);
  for (const rocket of particles.rockets) {
    rocket.age += dt;
    rocket.y += rocket.vy * dt;
    rocket.vy += 260 * dt;
    if (rocket.age >= rocket.life) burstFirework(particles, rocket);
  }
  particles.rockets = particles.rockets.filter((r) => r.age < r.life);
  for (const text of particles.texts) {
    text.age += dt;
    text.y -= 42 * dt;
  }
  particles.texts = particles.texts.filter((t) => t.age < t.life);
}

/** Draw every live particle and floating text onto the canvas context. */
export function drawParticles(ctx, particles) {
  for (const spark of particles.sparks) {
    const alpha = 1 - spark.age / spark.life;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const piece of particles.confetti) {
    const alpha = Math.max(0, 1 - piece.age / piece.life);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = piece.color;
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.angle);
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  for (const rocket of particles.rockets) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = rocket.color;
    ctx.beginPath();
    ctx.arc(rocket.x, rocket.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const text of particles.texts) {
    const alpha = 1 - text.age / text.life;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(13,14,42,0.9)';
    ctx.strokeText(text.text, text.x, text.y);
    ctx.fillStyle = text.color;
    ctx.fillText(text.text, text.x, text.y);
  }
  ctx.globalAlpha = 1;
}
