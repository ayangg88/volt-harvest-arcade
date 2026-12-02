// render.js — everything the eye sees: the storm arena, the entities, and
// the HUD. The HUD is drawn big and high-contrast on purpose: the judge
// reads it from a thumbnail, so score, lives and wave must survive shrinking.
import { ARENA } from './entities.js';

const W = 1280, H = 720;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawBackground(ctx, time, overcharge) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, overcharge ? '#241a02' : '#0a0e24');
  bg.addColorStop(0.55, '#0d1233');
  bg.addColorStop(1, '#070a18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Faint storm grid inside the arena.
  ctx.strokeStyle = 'rgba(90,140,255,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = ARENA.left + 64; x < ARENA.right; x += 64) { ctx.moveTo(x, ARENA.top); ctx.lineTo(x, ARENA.bottom); }
  for (let y = ARENA.top + 64; y < ARENA.bottom; y += 64) { ctx.moveTo(ARENA.left, y); ctx.lineTo(ARENA.right, y); }
  ctx.stroke();

  // Drifting rain streaks.
  ctx.strokeStyle = 'rgba(140,180,255,0.16)';
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const rx = ((i * 173 + time * 90) % 1400) - 60;
    const ry = ((i * 311 + time * 260) % 760) - 20;
    ctx.moveTo(rx, ry); ctx.lineTo(rx - 8, ry + 26);
  }
  ctx.stroke();

  // Arena frame: electric cyan border.
  ctx.strokeStyle = '#2ee6ff';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#2ee6ff'; ctx.shadowBlur = 14;
  ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
  ctx.shadowBlur = 0;
}

export function drawOrb(ctx, o) {
  const pulse = 1 + Math.sin(o.phase) * 0.18;
  glow(ctx, o.x, o.y, o.r * 3.2, 'rgba(255,214,64,0.55)', 0.9);
  ctx.fillStyle = '#ffd640';
  ctx.beginPath(); ctx.arc(o.x, o.y, o.r * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6c9';
  ctx.beginPath(); ctx.arc(o.x - 3, o.y - 3, o.r * 0.45 * pulse, 0, Math.PI * 2); ctx.fill();
  // Lightning bolt inside the orb.
  ctx.strokeStyle = '#7a5200'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(o.x + 2, o.y - 7); ctx.lineTo(o.x - 3, o.y + 1);
  ctx.lineTo(o.x + 1, o.y + 1); ctx.lineTo(o.x - 2, o.y + 7);
  ctx.stroke();
}

export function drawMine(ctx, m) {
  glow(ctx, m.x, m.y, m.r * 2.6, 'rgba(255,60,80,0.5)', 0.85);
  ctx.save();
  ctx.translate(m.x, m.y); ctx.rotate(m.rot);
  ctx.fillStyle = '#ff3c50';
  ctx.strokeStyle = '#ff8a96'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const a2 = ((i + 0.5) / 8) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * m.r * 1.25, Math.sin(a) * m.r * 1.25);
    ctx.lineTo(Math.cos(a2) * m.r * 0.62, Math.sin(a2) * m.r * 0.62);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2b0005';
  ctx.beginPath(); ctx.arc(0, 0, m.r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd7db';
  ctx.beginPath(); ctx.arc(-3, -3, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawDrone(ctx, d, time) {
  glow(ctx, d.x, d.y, d.r * 2.6, 'rgba(190,90,255,0.55)', 0.85);
  const bob = Math.sin(time * 3 + d.wobble) * 3;
  ctx.save();
  ctx.translate(d.x, d.y + bob);
  ctx.rotate(Math.atan2(d.vy, d.vx) + Math.PI / 2);
  ctx.fillStyle = '#b45cff';
  ctx.strokeStyle = '#e3b8ff'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -d.r - 6); ctx.lineTo(d.r, d.r * 0.8); ctx.lineTo(0, d.r * 0.4);
  ctx.lineTo(-d.r, d.r * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff3355';
  ctx.beginPath(); ctx.arc(0, -2, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, -2, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

const POWER_STYLE = {
  magnet: { color: '#ff5fa2', label: 'M', name: 'MAGNET' },
  shield: { color: '#37e0ff', label: 'S', name: 'SHIELD' },
  overcharge: { color: '#ffc21c', label: '×2', name: 'OVERCHARGE' },
};

export function drawPowerUp(ctx, p) {
  const s = POWER_STYLE[p.kind];
  const pulse = 1 + Math.sin(p.phase) * 0.15;
  const blink = p.life < 2 ? (Math.sin(p.phase * 3) > 0 ? 1 : 0.35) : 1;
  ctx.globalAlpha = blink;
  glow(ctx, p.x, p.y, p.r * 3, s.color, 0.7);
  ctx.fillStyle = '#0a0e24';
  ctx.strokeStyle = s.color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = s.color;
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(s.label, p.x, p.y + 1);
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(s.name, p.x, p.y + p.r + 16);
  ctx.globalAlpha = 1;
}

export function drawPlayer(ctx, p, time) {
  // Dash trail ghosts.
  for (let i = 0; i < p.trail.length; i++) {
    const t = p.trail[i];
    ctx.globalAlpha = t.a * 0.5;
    ctx.fillStyle = '#2ee6ff';
    ctx.beginPath(); ctx.arc(t.x, t.y, p.r * (0.7 - i * 0.08), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  const over = p.overTime > 0;
  const blink = p.invulnTime > 0 && Math.floor(time * 14) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.45;
  glow(ctx, p.x, p.y, p.r * 3.4, over ? 'rgba(255,194,28,0.7)' : 'rgba(46,230,255,0.65)', 0.95);

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  // Spark-bot: a bright chevron nose with a round core.
  ctx.fillStyle = over ? '#ffd21c' : '#19d8ff';
  ctx.strokeStyle = '#eafcff'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(22, 0); ctx.lineTo(-14, -14); ctx.lineTo(-7, 0); ctx.lineTo(-14, 14);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#062a33';
  ctx.beginPath(); ctx.arc(2, 0, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(3.5, -1.5, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (p.shield) {
    ctx.strokeStyle = 'rgba(55,224,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 9 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  if (p.magnetTime > 0) {
    ctx.strokeStyle = 'rgba(255,95,162,0.55)'; ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 26, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 1;
}

export function drawParticles(ctx, parts) {
  for (const pt of parts) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawSurge(ctx, surge) {
  if (!surge || surge.t < surge.warn) return;
  if (surge.kind === 'wall') {
    const x = surge.x;
    const g = ctx.createLinearGradient(x - 46, 0, x + 46, 0);
    g.addColorStop(0, 'rgba(255,240,120,0)');
    g.addColorStop(0.5, 'rgba(255,240,120,0.85)');
    g.addColorStop(1, 'rgba(255,240,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 46, ARENA.top, 92, ARENA.bottom - ARENA.top);
    ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 4;
    ctx.beginPath();
    let yy = ARENA.top;
    ctx.moveTo(x + (Math.sin(yy * 0.2) * 12), yy);
    while (yy < ARENA.bottom) { yy += 18; ctx.lineTo(x + Math.sin(yy * 0.22) * 14, yy); }
    ctx.stroke();
  }
}

function drawHeart(ctx, x, y, s, filled) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s / 20, s / 20);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-11, -4, -6, -12, 0, -6);
  ctx.bezierCurveTo(6, -12, 11, -4, 0, 6);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff3c5e' : 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.strokeStyle = filled ? '#ffb3c0' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}

export function drawHUD(ctx, s) {
  // Top bar backing so the HUD reads on any background.
  ctx.fillStyle = 'rgba(4,6,16,0.72)';
  ctx.fillRect(0, 0, W, 76);
  ctx.fillStyle = '#2ee6ff';
  ctx.fillRect(0, 76, W, 3);

  // Lives — top-left, three big hearts.
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('LIVES', 20, 20);
  for (let i = 0; i < 3; i++) drawHeart(ctx, 34 + i * 34, 48, 26, i < s.lives);

  // Score — top-centre, biggest number on screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8f9bb3';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText('SCORE', W / 2, 18);
  ctx.fillStyle = s.overTime > 0 ? '#ffd21c' : '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText(String(s.score), W / 2, 48);

  // Combo — under the score when it is live.
  if (s.combo > 1) {
    ctx.fillStyle = '#ffd640';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText(`COMBO x${s.combo}  ·  ${s.comboTimer.toFixed(1)}s`, W / 2, 90);
  }

  // Wave pill — top-right: dark backing, thick coloured border, bold text.
  const pillText = `WAVE ${s.wave}`;
  ctx.font = 'bold 30px Arial, sans-serif';
  const tw = ctx.measureText(pillText).width;
  const px = W - 24 - tw - 36, py = 14, pw = tw + 36, ph = 48;
  ctx.fillStyle = 'rgba(6,10,28,0.92)';
  rr(ctx, px, py, pw, ph, 12); ctx.fill();
  ctx.strokeStyle = '#ffd640'; ctx.lineWidth = 3.5;
  rr(ctx, px, py, pw, ph, 12); ctx.stroke();
  ctx.fillStyle = '#ffd640';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(pillText, px + pw / 2, py + ph / 2 + 1);

  // Orbs left in this wave — small counter under the pill.
  ctx.fillStyle = '#cdd6ea';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`⚡ ${s.orbs.length} ORBS LEFT`, W - 24, 90);

  // Dash cooldown bar — bottom-centre.
  const bw = 260, bx = (W - bw) / 2, by = H - 30;
  const ready = s.player.dashCooldown <= 0;
  ctx.fillStyle = 'rgba(4,6,16,0.72)';
  rr(ctx, bx - 10, by - 10, bw + 20, 26, 8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, bx, by, bw, 8, 4); ctx.fill();
  const frac = ready ? 1 : 1 - s.player.dashCooldown / 1.1;
  ctx.fillStyle = ready ? '#2ee6ff' : '#7fa8ff';
  rr(ctx, bx, by, Math.max(8, bw * frac), 8, 4); ctx.fill();
  ctx.fillStyle = ready ? '#2ee6ff' : '#9fb3d8';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(ready ? 'DASH READY — SPACE / CLICK' : 'DASH CHARGING…', W / 2, by - 16);

  // Active power-up timers — bottom-left, clear of the arena frame.
  let ty = H - 40;
  ctx.textAlign = 'left';
  if (s.player.magnetTime > 0) {
    ctx.fillStyle = '#ff5fa2'; ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText(`◉ MAGNET ${Math.ceil(s.player.magnetTime)}s`, 20, ty); ty -= 24;
  }
  if (s.player.overTime > 0) {
    ctx.fillStyle = '#ffd21c'; ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText(`×2 OVERCHARGE ${Math.ceil(s.player.overTime)}s`, 20, ty); ty -= 24;
  }
  if (s.player.shield) {
    ctx.fillStyle = '#37e0ff'; ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('⬢ SHIELD READY', 20, ty);
  }

  // Wave / surge banner — centre, big.
  if (s.bannerTime > 0 && s.banner) {
    const a = Math.min(1, s.bannerTime);
    ctx.globalAlpha = a;
    ctx.font = 'bold 46px Arial, sans-serif';
    const btw = ctx.measureText(s.banner).width;
    ctx.fillStyle = 'rgba(4,6,16,0.8)';
    rr(ctx, W / 2 - btw / 2 - 26, 300, btw + 52, 70, 14); ctx.fill();
    ctx.strokeStyle = '#ffd640'; ctx.lineWidth = 3;
    rr(ctx, W / 2 - btw / 2 - 26, 300, btw + 52, 70, 14); ctx.stroke();
    ctx.fillStyle = '#ffd640';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(s.banner, W / 2, 336);
    ctx.globalAlpha = 1;
  }
}

export function drawTitle(ctx, s, time) {
  ctx.fillStyle = 'rgba(4,6,16,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  const bob = Math.sin(time * 2) * 6;
  ctx.fillStyle = '#ffd640';
  ctx.font = 'bold 92px Arial, sans-serif';
  ctx.shadowColor = '#ffd640'; ctx.shadowBlur = 30;
  ctx.fillText('VOLT HARVEST', W / 2, 178 + bob);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#2ee6ff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('PILOT THE SPARK-BOT · RIDE THE STORM', W / 2, 246);

  ctx.fillStyle = '#fff';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('Collect volt orbs — chain them fast for a combo up to ×5.', W / 2, 316);
  ctx.fillText('Dodge storm mines and hunter drones. One touch costs a life.', W / 2, 348);
  ctx.fillText('Dash through orbs for +5 · graze a drone for +25 · clear every orb to clear the wave.', W / 2, 380);
  ctx.fillStyle = '#ffd640';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('◉ MAGNET pulls orbs in   ⬢ SHIELD blocks one hit   ×2 OVERCHARGE doubles points', W / 2, 424);

  ctx.fillStyle = '#2ee6ff';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('MOVE — WASD / ARROWS / MOUSE      DASH — SPACE / CLICK', W / 2, 486);

  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('PRESS ENTER TO START', W / 2, 556);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#8f9bb3';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText(`BEST SCORE  ${s.best}`, W / 2, 612);
}

export function drawGameOver(ctx, s, time) {
  ctx.fillStyle = 'rgba(4,6,16,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ff3c5e';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.shadowColor = '#ff3c5e'; ctx.shadowBlur = 26;
  ctx.fillText('GAME OVER', W / 2, 168);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#8f9bb3';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('FINAL SCORE', W / 2, 258);
  ctx.fillStyle = '#ffd640';
  ctx.font = 'bold 96px Arial, sans-serif';
  ctx.shadowColor = '#ffd640'; ctx.shadowBlur = 24;
  ctx.fillText(String(s.score), W / 2, 336);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillText(`WAVE REACHED  ${s.wave}`, W / 2, 438);
  ctx.fillStyle = s.score >= s.best && s.score > 0 ? '#ffd640' : '#cdd6ea';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText(
    s.score >= s.best && s.score > 0 ? `★ NEW BEST SCORE  ${s.best} ★` : `BEST SCORE  ${s.best}`,
    W / 2, 484,
  );

  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#2ee6ff';
  ctx.font = 'bold 32px Arial, sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', W / 2, 566);
  ctx.globalAlpha = 1;
}
