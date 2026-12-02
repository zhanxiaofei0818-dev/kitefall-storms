// player.js — the paper kite: wind-blown movement, dash with i-frames,
// hull lives, shield blocks and the damage reaction (knockback + vignette).

import { PLAYER, ARENA } from './config.js';
import { clamp } from './random.js';
import { upgradeLevel } from './campaign.js';
import { recordDamage } from './events.js';

export function createPlayer() {
  return {
    x: 640, y: 470, vx: 0, vy: 0, angle: -Math.PI / 2,
    lives: PLAYER.maxLives, invuln: 0, hurtFlash: 0, knockX: 0, knockY: 0,
    fireTimer: 0, dashTimer: 0, dashCooldown: 0, dashDirX: 0, dashDirY: -1,
    shieldBlocks: 0, wingTimer: 0, tailPhase: 0, alive: true,
  };
}

export function resetPlayerForStorm(G) {
  const p = G.player;
  p.x = 640; p.y = 470; p.vx = 0; p.vy = 0;
  p.lives = PLAYER.maxLives; p.invuln = 1; p.hurtFlash = 0;
  p.fireTimer = 0; p.dashTimer = 0; p.dashCooldown = 0;
  p.shieldBlocks = upgradeLevel(G, 'shield');
  p.alive = true;
}

export function moveKite(G, dt) {
  const p = G.player;
  const inp = G.input;
  p.tailPhase += dt * 6;
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt * 2.2);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.fireTimer = Math.max(0, p.fireTimer - dt);

  const wantDash = inp.dashHeld && p.dashCooldown <= 0 && p.dashTimer <= 0;
  if (wantDash) {
    let dx = inp.moveX, dy = inp.moveY;
    if (dx === 0 && dy === 0) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); }
    const len = Math.hypot(dx, dy) || 1;
    p.dashDirX = dx / len; p.dashDirY = dy / len;
    p.dashTimer = PLAYER.dashTime;
    p.dashCooldown = PLAYER.dashCooldown;
    p.invuln = Math.max(p.invuln, PLAYER.dashIframes);
    G.audio.dash();
    G.spawnParticles(p.x, p.y, 10, '#ffe9b0', 160);
  }

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.dashDirX * PLAYER.dashSpeed;
    p.vy = p.dashDirY * PLAYER.dashSpeed;
  } else {
    p.vx += inp.moveX * PLAYER.accel * dt;
    p.vy += inp.moveY * PLAYER.accel * dt;
    // The storm pushes: wind drift you must lean against.
    p.vx += G.wind.x * dt * 2.1;
    p.vy += G.wind.y * dt * 2.1;
    const damp = Math.exp(-PLAYER.friction * dt);
    p.vx *= damp; p.vy *= damp;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > PLAYER.speed * 1.25) {
      p.vx = p.vx / speed * PLAYER.speed * 1.25;
      p.vy = p.vy / speed * PLAYER.speed * 1.25;
    }
  }
  p.x += (p.vx + p.knockX) * dt;
  p.y += (p.vy + p.knockY) * dt;
  p.knockX *= Math.exp(-8 * dt);
  p.knockY *= Math.exp(-8 * dt);
  p.x = clamp(p.x, ARENA.x + 18, ARENA.x + ARENA.w - 18);
  p.y = clamp(p.y, ARENA.y + 18, ARENA.y + ARENA.h - 18);

  // Aim at the mouse; the kite banks toward its aim.
  p.angle = Math.atan2(inp.mouse.y - p.y, inp.mouse.x - p.x);
}

export function damageKite(G, source, killerType, fromX, fromY) {
  const p = G.player;
  if (!p.alive || p.invuln > 0 || G.screen !== 'play') return false;
  if (p.shieldBlocks > 0) {
    p.shieldBlocks -= 1;
    p.invuln = PLAYER.hitIframes;
    G.audio.hit();
    G.spawnFloater(p.x, p.y - 34, 'SHIELD BLOCK!', '#9fe8ff');
    G.spawnParticles(p.x, p.y, 14, '#9fe8ff', 220);
    return true;
  }
  p.lives -= 1;
  p.invuln = PLAYER.hitIframes;
  p.hurtFlash = 1;
  G.shake = Math.max(G.shake, 9);
  const dx = p.x - fromX, dy = p.y - fromY;
  const len = Math.hypot(dx, dy) || 1;
  p.knockX = dx / len * 340;
  p.knockY = dy / len * 340;
  G.comboMeter = Math.max(0, G.comboMeter - 30);
  G.stormRun.hullHits += 1;
  G.stats.damageTaken += 1;
  recordDamage(G.events, G.runTime, source, killerType);
  G.audio.hurt();
  G.spawnFloater(p.x, p.y - 36, 'HULL HIT!', '#ff6b6b');
  G.spawnParticles(p.x, p.y, 16, '#ffb02e', 240);
  if (p.lives <= 0) {
    p.alive = false;
    G.onGameOver();
  }
  return true;
}

export function repairKite(G) {
  const p = G.player;
  if (p.lives < PLAYER.maxLives) {
    p.lives += 1;
    G.spawnFloater(p.x, p.y - 36, '+1 HULL', '#5be37d');
    return true;
  }
  G.addScore(150, p.x, p.y - 30, '+150 REPAIR');
  return false;
}
