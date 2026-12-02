// bullets.js — paper darts, hail bullets, pickups, particles and floaters:
// everything that flies, plus the graze test that pays for risk.

import { PLAYER, COMBO, ARENA } from './config.js';
import { dist2, randRange } from './random.js';
import { upgradeLevel } from './campaign.js';
import { damageKite, repairKite } from './player.js';
import { logEvent } from './events.js';

export function fireDarts(G) {
  const p = G.player;
  if (p.fireTimer > 0 || !p.alive) return;
  const twin = upgradeLevel(G, 'twin');
  p.fireTimer = PLAYER.fireRate * (twin >= 2 ? 0.82 : 1);
  const speed = PLAYER.dartSpeed * (twin >= 2 ? 1.15 : 1);
  const shots = twin >= 1 ? [-0.07, 0.07] : [0];
  for (const off of shots) {
    const a = p.angle + off;
    G.darts.push({ x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 1.1 });
  }
  G.audio.fire();
}

export function tickWingKite(G, dt) {
  const level = upgradeLevel(G, 'wing');
  if (level <= 0 || !G.player.alive) return;
  const p = G.player;
  p.wingTimer -= dt;
  if (p.wingTimer > 0) return;
  p.wingTimer = level >= 2 ? 0.34 : 0.5;
  let best = null, bestD = Infinity;
  for (const e of G.enemies) {
    const d = dist2(p.x, p.y, e.x, e.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  if (!best) return;
  const wx = p.x - 44, wy = p.y + 30;
  const a = Math.atan2(best.y - wy, best.x - wx);
  G.darts.push({ x: wx, y: wy, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, life: 1.1, wing: true });
}

export function spawnEnemyBullet(G, x, y, angle, speed, source) {
  G.enemyBullets.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, source, grazed: false, life: 6 });
}

export function tickDarts(G, dt) {
  for (let i = G.darts.length - 1; i >= 0; i--) {
    const d = G.darts[i];
    d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
    let dead = d.life <= 0 || d.x < ARENA.x - 30 || d.x > ARENA.x + ARENA.w + 30 || d.y < ARENA.y - 30 || d.y > ARENA.y + ARENA.h + 30;
    if (!dead) {
      for (const e of G.enemies) {
        if (dist2(d.x, d.y, e.x, e.y) < (e.radius + 5) ** 2) {
          G.hitEnemy(e, PLAYER.dartDamage);
          dead = true;
          break;
        }
      }
    }
    if (dead) G.darts.splice(i, 1);
  }
}

export function tickEnemyBullets(G, dt) {
  const p = G.player;
  const sails = upgradeLevel(G, 'sails');
  for (let i = G.enemyBullets.length - 1; i >= 0; i--) {
    const b = G.enemyBullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    let dead = b.life <= 0 || b.x < ARENA.x - 40 || b.x > ARENA.x + ARENA.w + 40 || b.y < ARENA.y - 40 || b.y > ARENA.y + ARENA.h + 40;
    if (!dead && p.alive) {
      const d2 = dist2(b.x, b.y, p.x, p.y);
      if (d2 < (PLAYER.hitRadius + 5) ** 2) {
        if (damageKite(G, b.source, b.source === 'collision' ? null : b.source, b.x - b.vx * 0.05, b.y - b.vy * 0.05)) dead = true;
        else if (p.invuln > 0) dead = true;
      } else if (!b.grazed && d2 < PLAYER.grazeRadius ** 2) {
        // Graze: the bullet shaved past the kite. Risk pays.
        b.grazed = true;
        G.stats.grazes += 1;
        G.stormRun.grazes += 1;
        G.addCombo(COMBO.grazeGain * (sails >= 2 ? 2 : 1));
        G.addScore(COMBO.grazeScore, p.x + randRange(G.rng, -14, 14), p.y - 26, `GRAZE +${COMBO.grazeScore * G.comboMult}`);
        G.audio.graze();
        G.spawnParticles(p.x, p.y, 4, '#ffe9b0', 120);
        if (G.stats.grazes % 6 === 0) G.spawnPickup(p.x + randRange(G.rng, -30, 30), p.y - 40, 'coin');
      }
    }
    if (dead) G.enemyBullets.splice(i, 1);
  }
}

export function tickPickups(G, dt) {
  const p = G.player;
  const magnet = upgradeLevel(G, 'magnet');
  const pullR = magnet >= 2 ? 210 : magnet >= 1 ? 130 : 0;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const pk = G.pickups[i];
    pk.life -= dt;
    pk.bob += dt * 4;
    if (pullR > 0 && p.alive && dist2(pk.x, pk.y, p.x, p.y) < pullR ** 2) {
      const a = Math.atan2(p.y - pk.y, p.x - pk.x);
      pk.x += Math.cos(a) * 330 * dt;
      pk.y += Math.sin(a) * 330 * dt;
    } else {
      pk.y += 26 * dt;
      pk.x += G.wind.x * 0.4 * dt;
    }
    let taken = false;
    if (p.alive && dist2(pk.x, pk.y, p.x, p.y) < 30 ** 2) {
      taken = true;
      if (pk.kind === 'coin') {
        G.campaign.wallet += 1;
        G.stats.coinsCollected += 1;
        G.stormRun.coins += 1;
        G.addScore(50, pk.x, pk.y - 12, '+50');
        G.audio.coin();
        logEvent(G.events, G.runTime, 'pickup', 'Coin collected');
      } else {
        repairKite(G);
        G.audio.pickup();
        logEvent(G.events, G.runTime, 'pickup', 'Repair patch used');
      }
    }
    if (taken || pk.life <= 0 || pk.y > ARENA.y + ARENA.h + 24) G.pickups.splice(i, 1);
  }
}

export function tickParticles(G, dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= Math.exp(-2.4 * dt); pt.vy *= Math.exp(-2.4 * dt);
    if (pt.ring) pt.r += pt.vr * dt;
    pt.life -= dt;
    if (pt.life <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i];
    f.y -= 42 * dt; f.life -= dt;
    if (f.life <= 0) G.floaters.splice(i, 1);
  }
}
