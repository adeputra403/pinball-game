// Particles, floating score text and confetti — the visible feedback for every hit.
// Floating texts never stack: each new text takes the next slot in a small ring, so a
// bumper hit and a lane chime a frame apart land side by side instead of on top of
// each other. Nothing here allocates after the pools are created.
export function createParticles() {
  const sparks = [];
  for (let index = 0; index < 96; index += 1) {
    sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, colour: '#ffd54f', size: 3 });
  }
  const texts = [];
  for (let index = 0; index < 6; index += 1) {
    texts.push({ active: false, x: 0, y: 0, life: 0, value: '', colour: '#ffd54f', size: 22 });
  }
  let textSlot = 0;
  const confetti = [];
  for (let index = 0; index < 80; index += 1) {
    confetti.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, colour: '#e53935', size: 5, spin: 0 });
  }

  function free(pool) {
    for (let index = 0; index < pool.length; index += 1) {
      if (!pool[index].active) return pool[index];
    }
    return pool[0];
  }

  function burst(x, y, colour, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const spark = free(sparks);
      const angle = (index / count) * Math.PI * 2 + 0.3;
      spark.active = true;
      spark.x = x;
      spark.y = y;
      spark.vx = Math.cos(angle) * speed * (0.5 + (index % 3) * 0.25);
      spark.vy = Math.sin(angle) * speed * (0.5 + (index % 3) * 0.25);
      spark.life = 0.5;
      spark.maxLife = 0.5;
      spark.colour = colour;
      spark.size = 3 + (index % 3);
    }
  }

  /** A score popup at (x, y), placed in the next ring slot so texts never overlap. */
  function floatText(x, y, value, colour, size) {
    const text = texts[textSlot];
    textSlot = (textSlot + 1) % texts.length;
    text.active = true;
    // Spread the six slots across the table so two popups never share a column,
    // and downward, so a popup never rises into the element above it.
    text.x = x + (textSlot - 2.5) * 26;
    text.y = y + textSlot * 5;
    text.life = 1.0;
    text.value = value;
    text.colour = colour || '#ffd54f';
    text.size = size || 22;
  }

  function celebrate(x, y) {
    const colours = ['#e53935', '#ffc107', '#00acc1', '#ff6d00', '#66bb6a'];
    for (let index = 0; index < confetti.length; index += 1) {
      const piece = confetti[index];
      piece.active = true;
      piece.x = x + ((index % 9) - 4) * 14;
      piece.y = y - Math.floor(index / 9) * 10;
      piece.vx = ((index % 7) - 3) * 22;
      piece.vy = -60 - (index % 5) * 30;
      piece.life = 2.2;
      piece.colour = colours[index % colours.length];
      piece.size = 4 + (index % 3);
      piece.spin = (index % 5) - 2;
    }
  }

  function update(dt) {
    for (const spark of sparks) {
      if (!spark.active) continue;
      spark.life -= dt;
      if (spark.life <= 0) { spark.active = false; continue; }
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 320 * dt;
    }
    for (const text of texts) {
      if (!text.active) continue;
      text.life -= dt;
      if (text.life <= 0) { text.active = false; continue; }
      text.y -= 14 * dt; // drift up slowly, so a popup stays clear of the row above
    }
    for (const piece of confetti) {
      if (!piece.active) continue;
      piece.life -= dt;
      if (piece.life <= 0) { piece.active = false; continue; }
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vy += 260 * dt;
      piece.vx += piece.spin * 8 * dt;
    }
  }

  return { sparks, texts, confetti, burst, floatText, celebrate, update };
}
