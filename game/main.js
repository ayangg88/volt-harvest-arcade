// main.js — Volt Harvest: game loop and state machine. Owns score, lives,
// waves, combos and collisions; entities, waves and drawing live elsewhere.
import { SoundBank } from './audio.js';
import {
  ARENA, makePlayer, makeOrb, makeMine, makeDrone, makePowerUp,
  updateOrbs, updateMines, updateDrones, updatePowerUps, circlesHit,
  mulberry32, randRange,
} from './entities.js';
import { buildWave, startSurge, updateSurge, waveClearBonus } from './waves.js';
import {
  drawBackground, drawOrb, drawMine, drawDrone, drawPowerUp, drawPlayer,
  drawParticles, drawSurge, drawHUD, drawTitle, drawGameOver,
} from './render.js';
import { Input } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sounds = new SoundBank();
const input = new Input(canvas);

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // start | play | surge | over (screenshots only)
const seed = Number(params.get('seed') || 7);

function loadBest() {
  try { return Number(localStorage.getItem('volt-harvest-best') || 0) || 0; }
  catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('volt-harvest-best', String(v)); } catch { /* private mode */ }
}

const state = {
  screen: 'title', // title | playing | over
  score: 0, lives: 3, wave: 1,
  combo: 0, comboTimer: 0,
  orbs: [], mines: [], drones: [], powerUps: [],
  particles: [],
  player: makePlayer(),
  surge: null, surgeTimer: 14,
  banner: '', bannerTime: 0,
  time: 0, best: loadBest(),
  rng: mulberry32(seed),
  wallHitDone: false,
  shot: !!shotMode,
};

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * (speed - 40);
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: 2 + Math.random() * 3, color, life: 0.6, max: 0.6,
    });
  }
}

function addScore(base) {
  const mult = state.player.overTime > 0 ? 2 : 1;
  const gained = base * Math.max(1, state.combo) * mult;
  state.score += gained;
  return gained;
}

function startGame() {
  state.screen = 'playing';
  state.score = 0; state.lives = 3; state.wave = 1;
  state.combo = 0; state.comboTimer = 0;
  state.particles = [];
  state.player = makePlayer();
  state.rng = mulberry32((Date.now() % 100000) | 0);
  state.wallHitDone = false;
  buildWave(state, state.rng);
  sounds.start();
  announce('Game started. Wave 1. Collect volt orbs, dodge mines and drones.');
}

function endGame() {
  state.screen = 'over';
  if (state.score > state.best) { state.best = state.score; saveBest(state.best); }
  sounds.gameOver();
  announce(`Game over. Final score ${state.score}, wave ${state.wave}. Press R to play again.`);
}

function hurtPlayer(srcX, srcY) {
  const p = state.player;
  if (p.invulnTime > 0 || state.screen !== 'playing') return;
  if (p.shield) {
    p.shield = false;
    p.invulnTime = 1.2;
    sounds.shieldPop();
    burst(p.x, p.y, '#37e0ff', 18, 260);
    state.banner = 'SHIELD BLOCKED IT!';
    state.bannerTime = 1.1;
    return;
  }
  state.lives -= 1;
  state.combo = 0; state.comboTimer = 0;
  p.invulnTime = 2;
  sounds.hit();
  burst(p.x, p.y, '#ff3c5e', 26, 340);
  // Knock the player away from whatever hit them, so the cause is readable.
  const dx = p.x - srcX, dy = p.y - srcY;
  const d = Math.hypot(dx, dy) || 1;
  p.vx = (dx / d) * 420; p.vy = (dy / d) * 420;
  if (state.lives <= 0) endGame();
}

function collectOrb(o, i) {
  state.orbs.splice(i, 1);
  state.combo = Math.min(state.combo + 1, 5);
  state.comboTimer = 2.2;
  const gained = addScore(10);
  sounds.collect(state.combo);
  burst(o.x, o.y, '#ffd640', 10, 200);
  state.particles.push({
    x: o.x, y: o.y - 18, vx: 0, vy: -46, r: 1, color: '#ffd640',
    life: 0.7, max: 0.7, text: `+${gained}`,
  });
}

function tryDash() {
  const p = state.player;
  if (p.dashCooldown > 0 || state.screen !== 'playing') return;
  const steer = input.steerVector();
  let dx = steer.x, dy = steer.y;
  if (steer.mode === 'pointer') {
    dx = input.pointer.x - p.x; dy = input.pointer.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); }
    else { dx /= d; dy /= d; }
  }
  p.dashDirX = dx; p.dashDirY = dy;
  p.dashTime = 0.16;
  p.dashCooldown = 1.1;
  p.angle = Math.atan2(dy, dx);
  sounds.dash();
}

function update(dt) {
  const p = state.player;
  state.time += dt;
  if (state.bannerTime > 0) state.bannerTime -= dt;

  // --- player movement ---
  const steer = input.steerVector();
  const SPEED = 330;
  if (p.dashTime > 0) {
    p.dashTime -= dt;
    p.vx = p.dashDirX * 640; p.vy = p.dashDirY * 640;
  } else if (steer.mode === 'keys') {
    p.vx += (steer.x * SPEED - p.vx) * Math.min(1, dt * 12);
    p.vy += (steer.y * SPEED - p.vy) * Math.min(1, dt * 12);
  } else if (input.pointer.active) {
    const dx = input.pointer.x - p.x, dy = input.pointer.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      const sp = Math.min(SPEED, d * 6);
      p.vx += ((dx / d) * sp - p.vx) * Math.min(1, dt * 10);
      p.vy += ((dy / d) * sp - p.vy) * Math.min(1, dt * 10);
    } else { p.vx *= 0.85; p.vy *= 0.85; }
  }
  p.x = Math.max(ARENA.left + p.r, Math.min(ARENA.right - p.r, p.x + p.vx * dt));
  p.y = Math.max(ARENA.top + p.r, Math.min(ARENA.bottom - p.r, p.y + p.vy * dt));
  if (Math.hypot(p.vx, p.vy) > 30) p.angle = Math.atan2(p.vy, p.vx);
  p.trail.unshift({ x: p.x, y: p.y, a: 1 });
  if (p.trail.length > 7) p.trail.pop();
  for (const t of p.trail) t.a -= dt * 4;
  p.trail = p.trail.filter((t) => t.a > 0);

  if (p.dashCooldown > 0) p.dashCooldown -= dt;
  if (p.invulnTime > 0) p.invulnTime -= dt;
  if (p.magnetTime > 0) p.magnetTime -= dt;
  if (p.overTime > 0) p.overTime -= dt;
  if (input.consumeDash()) tryDash();

  // --- combo decay ---
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  // --- entities ---
  updateOrbs(state.orbs, dt, p, p.magnetTime > 0);
  updateMines(state.mines, dt);
  updateDrones(state.drones, dt, p, state.time);
  state.powerUps = updatePowerUps(state.powerUps, dt);

  // --- orb collection (dashing through an orb pays a +5 bonus) ---
  for (let i = state.orbs.length - 1; i >= 0; i--) {
    const o = state.orbs[i];
    if (circlesHit(p, o)) {
      if (p.dashTime > 0) {
        state.score += 5 * (p.overTime > 0 ? 2 : 1);
        state.particles.push({
          x: o.x, y: o.y - 18, vx: 0, vy: -46, r: 1, color: '#2ee6ff',
          life: 0.7, max: 0.7, text: 'DASH +5',
        });
      }
      collectOrb(o, i);
    }
  }

  // --- near-miss: a drone that sweeps close without touching pays +25 ---
  for (const d of state.drones) {
    const dist = Math.hypot(p.x - d.x, p.y - d.y);
    if (d.nearMissArmed && dist < p.r + d.r + 26 && dist > p.r + d.r) {
      d.nearMissArmed = false;
      d.nearMissCooldown = 2;
      state.score += 25 * (p.overTime > 0 ? 2 : 1);
      sounds.nearMiss();
      state.particles.push({
        x: p.x, y: p.y - 30, vx: 0, vy: -50, r: 1, color: '#c98aff',
        life: 0.8, max: 0.8, text: 'NEAR MISS +25',
      });
    }
    if (!d.nearMissArmed && d.nearMissCooldown <= 0 && dist > p.r + d.r + 90) {
      d.nearMissArmed = true;
    }
  }

  // --- hazards ---
  for (const m of state.mines) {
    if (circlesHit(p, m)) { hurtPlayer(m.x, m.y); break; }
  }
  if (state.screen === 'playing') {
    for (const d of state.drones) {
      if (circlesHit(p, d)) { hurtPlayer(d.x, d.y); break; }
    }
  }

  // --- power-ups ---
  for (let i = state.powerUps.length - 1; i >= 0; i--) {
    const pu = state.powerUps[i];
    if (circlesHit(p, pu)) {
      state.powerUps.splice(i, 1);
      sounds.powerup();
      if (pu.kind === 'magnet') { p.magnetTime = 8; state.banner = 'MAGNET! ORBS FLY TO YOU'; }
      if (pu.kind === 'shield') { p.shield = true; state.banner = 'SHIELD! ONE FREE HIT'; }
      if (pu.kind === 'overcharge') { p.overTime = 8; state.banner = 'OVERCHARGE! DOUBLE POINTS'; }
      state.bannerTime = 1.4;
      burst(pu.x, pu.y, '#ffffff', 14, 240);
    }
  }

  // --- storm surge ---
  state.surgeTimer -= dt;
  if (state.surgeTimer <= 0 && !state.surge) {
    startSurge(state, state.rng);
    sounds.surge();
    state.surgeTimer = 16;
  }
  updateSurge(state, dt, state.rng);
  const s = state.surge;
  if (s && s.kind === 'wall' && s.t >= s.warn && !state.wallHitDone) {
    if (Math.abs(p.x - s.x) < 46 + p.r) {
      state.wallHitDone = true;
      hurtPlayer(s.x, p.y);
    }
  }
  if (!s) state.wallHitDone = false;

  // --- wave clear: every orb gone pays a bonus and opens the next wave ---
  if (state.screen === 'playing' && state.orbs.length === 0) {
    const bonus = waveClearBonus(state.wave);
    state.score += bonus;
    state.banner = `WAVE ${state.wave} CLEAR!  +${bonus}`;
    state.bannerTime = 1.8;
    sounds.waveClear();
    burst(p.x, p.y, '#ffd640', 30, 380);
    state.wave += 1;
    buildWave(state, state.rng);
    announce(`Wave ${state.wave}. ${state.orbs.length} orbs, ${state.mines.length} mines, ${state.drones.length} drones.`);
  }

  // --- particles ---
  for (const pt of state.particles) {
    pt.x += (pt.vx || 0) * dt; pt.y += (pt.vy || 0) * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function render() {
  const t = state.shot ? 0.4 : state.time; // frozen frame: pulse at full brightness
  const p = state.player;
  drawBackground(ctx, t, p.overTime > 0);
  drawSurge(ctx, state.surge);
  for (const o of state.orbs) drawOrb(ctx, o);
  for (const pu of state.powerUps) drawPowerUp(ctx, pu);
  for (const m of state.mines) drawMine(ctx, m);
  for (const d of state.drones) drawDrone(ctx, d, t);
  drawParticles(ctx, state.particles);
  if (state.screen !== 'over') drawPlayer(ctx, p, t);
  if (state.screen === 'title') drawTitle(ctx, state, t);
  if (state.screen === 'over') drawGameOver(ctx, state, t);
  drawHUD(ctx, state); // HUD last so it stays crisp over the overlays

  // Floating score popups (+10, NEAR MISS +25...) drawn last, on top.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const pt of state.particles) {
    if (!pt.text) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillStyle = pt.color;
    ctx.fillText(pt.text, pt.x, pt.y);
  }
  ctx.globalAlpha = 1;
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

// --- screenshot scenes: fixed, deterministic, dense -----------------------
function setupShot(mode) {
  const rng = mulberry32(seed * 31 + mode.length * 7);
  state.rng = rng;
  state.screen = 'playing';
  state.player = makePlayer();
  state.particles = [];
  if (mode === 'start') {
    state.screen = 'title';
    state.score = 0; state.lives = 3; state.wave = 1; state.combo = 0;
    buildWave(state, rng);
    state.banner = ''; state.bannerTime = 0;
    state.player.x = 640; state.player.y = 430;
  } else if (mode === 'play') {
    state.wave = 2; state.score = 1240; state.lives = 3;
    state.combo = 3; state.comboTimer = 1.6;
    buildWave(state, rng);
    state.drones.push(makeDrone(rng, 2));
    state.drones.push(makeDrone(rng, 2));
    state.powerUps = [makePowerUp(rng, 'magnet')];
    state.player.x = 640; state.player.y = 400; state.player.angle = -0.6;
    state.player.dashCooldown = 0;
    state.banner = ''; state.bannerTime = 0;
    // A few orbs clustered near the player so the chain reads at a glance.
    for (let i = 0; i < 4; i++) {
      const o = makeOrb(rng, 2);
      o.x = 560 + i * 46; o.y = 330 + (i % 2) * 44;
      state.orbs[i] = o;
    }
  } else if (mode === 'surge') {
    state.wave = 5; state.score = 4860; state.lives = 2;
    state.combo = 4; state.comboTimer = 1.8;
    state.player.overTime = 5.5;
    state.player.magnetTime = 0;
    buildWave(state, rng);
    state.powerUps = [makePowerUp(rng, 'shield')];
    state.player.x = 620; state.player.y = 420; state.player.angle = -1.2;
    state.surge = { kind: 'wall', t: 1.6, warn: 1.2, x: 700, dir: 1, speed: 370 };
    state.banner = '⚡ STORM WALL INCOMING ⚡'; state.bannerTime = 1.2;
  } else if (mode === 'over') {
    state.screen = 'over';
    state.score = 5320; state.wave = 5; state.lives = 0; state.best = 5320;
    buildWave(state, rng);
    state.banner = ''; state.bannerTime = 0;
  }
}

if (shotMode) {
  setupShot(shotMode);
  document.title = `Volt Harvest — ${shotMode}`;
} else {
  buildWave(state, mulberry32(20261202));
  state.banner = ''; state.bannerTime = 0;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shot) {
    if (state.screen === 'title' && input.consumeEnter()) { sounds.unlock(); startGame(); }
    else if (state.screen === 'over' && (input.consumeRestart() || input.consumeEnter())) { sounds.unlock(); startGame(); }
    else if (state.screen === 'playing') update(dt);
    else state.time += dt; // title screen still animates
    if (state.screen === 'title' || state.screen === 'over') input.consumeDash();
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Expose a hook for automated play-testing.
window.__voltHarvest = { state, startGame, input, sounds };
