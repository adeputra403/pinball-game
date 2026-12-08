// Lentera Kota — the juice: floating score numbers, bumper flash rings, ramp
// light trails, confetti for the jackpot, fireworks for a big final score.
// Everything here is visual only; the game rules never read it.
import { createRandom } from './random.js';

const MAX_PARTICLES = 200;

export function createParticles(seed) {
  const random = createRandom(seed ^ 0x5f3759df);
  return { list: [], texts: [], random };
}

export function spawnBurst(particles, x, y, color, count, speed) {
  for (let index = 0; index < count; index += 1) {
    if (particles.list.length >= MAX_PARTICLES) return;
    const angle = particles.random() * Math.PI * 2;
    const velocity = speed * (0.4 + particles.random() * 0.8);
    particles.list.push({
      kind: 'spark', x, y,
      vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - speed * 0.3,
      life: 0.5 + particles.random() * 0.4, age: 0, color, size: 2 + particles.random() * 3,
    });
  }
}

export function spawnRing(particles, x, y, color) {
  if (particles.list.length >= MAX_PARTICLES) return;
  particles.list.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.35, age: 0, color, size: 10 });
}

export function spawnConfetti(particles, count) {
  const colors = ['#ffc107', '#e53935', '#26c6da', '#69f0ae', '#ff6d00', '#f5f0ff'];
  for (let index = 0; index < count; index += 1) {
    if (particles.list.length >= MAX_PARTICLES) return;
    particles.list.push({
      kind: 'confetti', x: 60 + particles.random() * 1160, y: -10 - particles.random() * 80,
      vx: (particles.random() - 0.5) * 60, vy: 90 + particles.random() * 120,
      life: 2.5 + particles.random(), age: 0,
      color: colors[Math.floor(particles.random() * colors.length)],
      size: 5 + particles.random() * 5, spin: (particles.random() - 0.5) * 8,
    });
  }
}

export function spawnFireworkRocket(particles) {
  if (particles.list.length >= MAX_PARTICLES) return;
  particles.list.push({
    kind: 'rocket', x: 200 + particles.random() * 880, y: 700,
    vx: (particles.random() - 0.5) * 40, vy: -(420 + particles.random() * 160),
    life: 1.4, age: 0, color: '#ffd54f', size: 4,
  });
}

function explodeRocket(particles, rocket) {
  const colors = ['#ffc107', '#e53935', '#26c6da', '#69f0ae', '#ff6d00'];
  const color = colors[Math.floor(particles.random() * colors.length)];
  spawnBurst(particles, rocket.x, rocket.y, color, 26, 260);
  spawnRing(particles, rocket.x, rocket.y, color);
}

export function spawnFloatingText(particles, x, y, value, color) {
  particles.texts.push({ x, y, value, color: color ?? '#ffe082', life: 1.1, age: 0 });
  if (particles.texts.length > 24) particles.texts.shift();
}

export function updateParticles(particles, dt) {
  for (let index = particles.list.length - 1; index >= 0; index -= 1) {
    const particle = particles.list[index];
    particle.age += dt;
    if (particle.age >= particle.life) {
      if (particle.kind === 'rocket') explodeRocket(particles, particle);
      particles.list.splice(index, 1);
      continue;
    }
    if (particle.kind === 'spark') particle.vy += 500 * dt;
    if (particle.kind === 'confetti') {
      particle.vy += 40 * dt;
      particle.x += Math.sin(particle.age * 6 + particle.size) * 30 * dt;
    }
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  }
  for (let index = particles.texts.length - 1; index >= 0; index -= 1) {
    const text = particles.texts[index];
    text.age += dt;
    text.y -= 42 * dt;
    if (text.age >= text.life) particles.texts.splice(index, 1);
  }
}

export function clearParticles(particles) {
  particles.list.length = 0;
  particles.texts.length = 0;
}
