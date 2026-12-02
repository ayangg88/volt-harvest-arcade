// waves.js — wave layout, escalation and storm surges. One wave = one clear
// set of orbs; clearing them all pays a bonus and opens the next, harder wave.
import { makeOrb, makeMine, makeDrone, makePowerUp, randRange } from './entities.js';

export function waveConfig(wave) {
  return {
    orbs: Math.min(10 + wave * 3, 26),
    mines: Math.min(2 + wave, 10),
    drones: Math.min(Math.floor((wave + 1) / 2), 5),
    speed: 1 + (wave - 1) * 0.07,
    surgeAfter: 14, // seconds into a wave before the first surge warning
  };
}

export function buildWave(state, rng) {
  const cfg = waveConfig(state.wave);
  const px = state.player.x, py = state.player.y;
  state.orbs = [];
  for (let i = 0; i < cfg.orbs; i++) state.orbs.push(makeOrb(rng, state.wave, px, py));
  state.mines = [];
  for (let i = 0; i < cfg.mines; i++) state.mines.push(makeMine(rng, state.wave, px, py));
  state.drones = [];
  for (let i = 0; i < cfg.drones; i++) state.drones.push(makeDrone(rng, state.wave, px, py));
  state.powerUps = [];
  // A power-up is waiting from wave 2 onward, so every wave has a decision.
  if (state.wave >= 2) state.powerUps.push(makePowerUp(rng, null, px, py));
  state.surgeTimer = cfg.surgeAfter;
  state.surge = null;
  state.banner = `WAVE ${state.wave}`;
  state.bannerTime = 1.6;
}

// A storm surge is a readable escalating pattern, telegraphed first:
// a lightning wall sweeps across the arena, or an orb shower rains fresh orbs.
export function startSurge(state, rng) {
  const kind = rng() < 0.55 ? 'wall' : 'shower';
  if (kind === 'wall') {
    const fromLeft = rng() < 0.5;
    state.surge = {
      kind: 'wall', t: 0, warn: 1.2,
      x: fromLeft ? -60 : 1340, dir: fromLeft ? 1 : -1,
      speed: 300 + state.wave * 14,
    };
    state.banner = '⚡ STORM WALL INCOMING ⚡';
  } else {
    state.surge = { kind: 'shower', t: 0, warn: 1.2, spawned: 0 };
    state.banner = '⚡ ORB SHOWER ⚡';
  }
  state.bannerTime = 1.4;
}

export function updateSurge(state, dt, rng) {
  const s = state.surge;
  if (!s) return;
  s.t += dt;
  if (s.t < s.warn) return; // telegraph window: the player sees it coming
  if (s.kind === 'wall') {
    s.x += s.dir * s.speed * dt;
    if (s.x < -120 || s.x > 1400) state.surge = null;
  } else {
    // Shower: one fresh orb every 0.12s, up to 8, falling from the top.
    const want = Math.min(8, Math.floor((s.t - s.warn) / 0.12));
    while (s.spawned < want) {
      const o = makeOrb(rng, state.wave);
      o.y = 110; o.x = randRange(rng, 60, 1220); o.vy = 90 + rng() * 60; o.vx = randRange(rng, -30, 30);
      state.orbs.push(o);
      s.spawned++;
    }
    if (s.spawned >= 8 && s.t - s.warn > 2.2) state.surge = null;
  }
}

export function waveClearBonus(wave) { return 50 * wave; }
