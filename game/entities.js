// entities.js — the things that live in the arena: orbs, mines, drones,
// power-ups and the player. Pure data + movement + collision; no drawing here.
export const ARENA = { w: 1280, h: 720, top: 100, bottom: 700, left: 16, right: 1264 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

export function makePlayer() {
  return {
    x: ARENA.w / 2, y: ARENA.h / 2 + 60, r: 17,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    dashTime: 0, dashCooldown: 0, dashDirX: 0, dashDirY: -1,
    shield: false, magnetTime: 0, overTime: 0, invulnTime: 0,
    trail: [],
  };
}

export function makeOrb(rng, wave, px, py) {
  let x, y, tries = 0;
  do {
    x = randRange(rng, ARENA.left + 40, ARENA.right - 40);
    y = randRange(rng, ARENA.top + 40, ARENA.bottom - 40);
    tries++;
  } while (tries < 12 && px !== undefined && Math.hypot(x - px, y - py) < 110);
  return {
    x, y, r: 13,
    vx: randRange(rng, -1, 1) * (8 + wave * 2),
    vy: randRange(rng, -1, 1) * (8 + wave * 2),
    phase: rng() * Math.PI * 2,
    kind: 'volt',
  };
}

export function makeMine(rng, wave, px, py) {
  let x, y, tries = 0;
  do {
    x = randRange(rng, ARENA.left + 50, ARENA.right - 50);
    y = randRange(rng, ARENA.top + 50, ARENA.bottom - 50);
    tries++;
  } while (tries < 14 && px !== undefined && Math.hypot(x - px, y - py) < 170);
  const a = rng() * Math.PI * 2;
  const sp = 26 + wave * 5 + rng() * 18;
  return {
    x, y, r: 19, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
    rot: rng() * Math.PI * 2, spin: randRange(rng, -1.6, 1.6),
  };
}

export function makeDrone(rng, wave, px, py) {
  const edge = Math.floor(rng() * 4);
  let x, y;
  if (edge === 0) { x = randRange(rng, 100, ARENA.w - 100); y = ARENA.top + 30; }
  else if (edge === 1) { x = randRange(rng, 100, ARENA.w - 100); y = ARENA.bottom - 30; }
  else if (edge === 2) { x = ARENA.left + 30; y = randRange(rng, 150, ARENA.h - 100); }
  else { x = ARENA.right - 30; y = randRange(rng, 150, ARENA.h - 100); }
  return {
    x, y, r: 18, vx: 0, vy: 0,
    speed: 62 + wave * 9 + rng() * 22,
    nearMissArmed: true, nearMissCooldown: 0, wobble: rng() * Math.PI * 2,
  };
}

export const POWER_KINDS = ['magnet', 'shield', 'overcharge'];

export function makePowerUp(rng, kind, px, py) {
  let x, y, tries = 0;
  do {
    x = randRange(rng, ARENA.left + 60, ARENA.right - 60);
    y = randRange(rng, ARENA.top + 60, ARENA.bottom - 60);
    tries++;
  } while (tries < 12 && px !== undefined && Math.hypot(x - px, y - py) < 200);
  return { x, y, r: 17, kind: kind || pick(rng, POWER_KINDS), life: 9, phase: rng() * Math.PI * 2 };
}

function bounce(e) {
  if (e.x < ARENA.left + e.r) { e.x = ARENA.left + e.r; e.vx = Math.abs(e.vx); }
  if (e.x > ARENA.right - e.r) { e.x = ARENA.right - e.r; e.vx = -Math.abs(e.vx); }
  if (e.y < ARENA.top + e.r) { e.y = ARENA.top + e.r; e.vy = Math.abs(e.vy); }
  if (e.y > ARENA.bottom - e.r) { e.y = ARENA.bottom - e.r; e.vy = -Math.abs(e.vy); }
}

export function updateOrbs(orbs, dt, player, magnetOn) {
  for (const o of orbs) {
    o.x += o.vx * dt; o.y += o.vy * dt;
    o.phase += dt * 3;
    if (magnetOn && player) {
      const dx = player.x - o.x, dy = player.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      const pull = d < 260 ? 620 * (1 - d / 320) : 0;
      o.x += (dx / d) * pull * dt;
      o.y += (dy / d) * pull * dt;
    }
    bounce(o);
  }
}

export function updateMines(mines, dt) {
  for (const m of mines) {
    m.x += m.vx * dt; m.y += m.vy * dt;
    m.rot += m.spin * dt;
    bounce(m);
  }
}

export function updateDrones(drones, dt, player, time) {
  for (const d of drones) {
    const dx = player.x - d.x, dy = player.y - d.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Hunters steer toward the player with a sinusoidal wobble so their
    // path stays readable instead of a perfect homing line.
    const wob = Math.sin(time * 2.2 + d.wobble) * 0.55;
    const ax = dx / dist, ay = dy / dist;
    const px = ax * Math.cos(wob) - ay * Math.sin(wob);
    const py = ax * Math.sin(wob) + ay * Math.cos(wob);
    d.vx += (px * d.speed - d.vx) * Math.min(1, dt * 2.4);
    d.vy += (py * d.speed - d.vy) * Math.min(1, dt * 2.4);
    d.x += d.vx * dt; d.y += d.vy * dt;
    d.x = Math.max(ARENA.left + d.r, Math.min(ARENA.right - d.r, d.x));
    d.y = Math.max(ARENA.top + d.r, Math.min(ARENA.bottom - d.r, d.y));
    if (d.nearMissCooldown > 0) d.nearMissCooldown -= dt;
  }
}

export function updatePowerUps(powerUps, dt) {
  for (const p of powerUps) {
    p.life -= dt;
    p.phase += dt * 4;
  }
  return powerUps.filter((p) => p.life > 0);
}

export function circlesHit(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  const rr = a.r + b.r;
  return dx * dx + dy * dy < rr * rr;
}
