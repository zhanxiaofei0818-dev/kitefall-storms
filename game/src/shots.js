// shots.js — deterministic screenshot scenes: real game states posed
// through the game's own systems (spawners, combo, wallet, damage log),
// frozen for capture. Nothing is composited; the renderer draws it all.

import { spawnEnemy } from './enemies.js';
import { spawnEnemyBullet } from './bullets.js';
import { recordDamage, logEvent } from './events.js';
import { tickWorld, windAt } from './world.js';
import { stormDef } from './campaign.js';

function seedWeather(G, stormN) {
  G.wind = windAt(G.world, stormDef(stormN), 12);
  for (let i = 0; i < 40; i++) tickWorld(G.world, 0.05, G.wind, G.rng);
}

function bulletFan(G, x, y, baseAngle, count, spread, source) {
  for (let i = 0; i < count; i++) {
    const a = baseAngle + (i - (count - 1) / 2) * spread;
    spawnEnemyBullet(G, x, y, a, 210, source);
  }
}

export function applyShot(G, name) {
  G.freeze = true;
  const p = G.player;
  if (name === 'storm3') {
    G.startStorm(3);
    seedWeather(G, 3);
    G.score = 18450;
    G.campaign.wallet = 47;
    G.campaign.stars = { 1: 3, 2: 2 };
    G.campaign.unlocked = 3;
    p.x = 600; p.y = 440; p.angle = -0.5; p.lives = 3; p.invuln = 0;
    G.setComboMult(5); G.addCombo(8);
    G.stormRun.kills = 6; G.stormRun.spawned = 9; G.stormRun.grazes = 7;
    G.stats.kills = 6; G.stats.grazes = 7;
    spawnEnemy(G, 'drone', 880, 240);
    spawnEnemy(G, 'drone', 980, 330);
    spawnEnemy(G, 'drone', 760, 180);
    spawnEnemy(G, 'weaver', 1040, 470);
    spawnEnemy(G, 'weaver', 300, 220);
    spawnEnemy(G, 'drone', 420, 560);
    bulletFan(G, 880, 240, 2.4, 3, 0.18, 'drone');
    bulletFan(G, 1040, 470, 2.9, 3, 0.24, 'weaver');
    spawnEnemyBullet(G, 690, 380, 2.6, 220, 'drone');
    spawnEnemyBullet(G, 660, 470, 3.1, 220, 'drone');
    spawnEnemyBullet(G, 500, 300, 0.7, 215, 'weaver');
    spawnEnemyBullet(G, 820, 420, 2.2, 225, 'drone');
    // Paper darts in flight toward the drone pack.
    G.darts.push({ x: 660, y: 410, vx: 520, vy: -260, life: 1 });
    G.darts.push({ x: 720, y: 380, vx: 520, vy: -260, life: 1 });
    G.darts.push({ x: 780, y: 350, vx: 520, vy: -260, life: 1 });
    G.spawnPickup(520, 360, 'coin');
    G.spawnPickup(720, 520, 'coin');
    G.spawnPickup(430, 300, 'coin');
    G.spawnFloater(880, 200, '+500', '#ffd23e');
    G.spawnFloater(640, 400, 'GRAZE +125', '#ffe9b0');
    G.spawnFloater(420, 520, '+100', '#eafcff');
    G.toast = 'Storm 3 — Reach combo x5'; G.toastT = 99;
    G.screen = 'play';
  } else if (name === 'shop') {
    G.startStorm(5);
    G.score = 42300;
    G.campaign.wallet = 86;
    G.campaign.stars = { 1: 3, 2: 3, 3: 2, 4: 2 };
    G.campaign.unlocked = 5;
    G.campaign.upgrades = { twin: 1, magnet: 1, wing: 0, shield: 1, sails: 0 };
    p.x = 640; p.y = 470; p.lives = 3;
    spawnEnemy(G, 'drone', 300, 240);
    spawnEnemy(G, 'weaver', 980, 260);
    G.screen = 'shop';
  } else if (name === 'storm8') {
    G.startStorm(8);
    seedWeather(G, 8);
    G.score = 96400;
    G.campaign.wallet = 132;
    G.campaign.stars = { 1: 3, 2: 3, 3: 3, 4: 2, 5: 3, 6: 2, 7: 3 };
    G.campaign.unlocked = 8;
    G.campaign.upgrades = { twin: 2, magnet: 1, wing: 1, shield: 1, sails: 1 };
    p.x = 640; p.y = 478; p.angle = -Math.PI / 2; p.lives = 2; p.invuln = 0;
    p.shieldBlocks = 1;
    G.setComboMult(7); G.addCombo(9);
    G.stormRun.kills = 11; G.stormRun.spawned = 14; G.stormRun.bossSpawned = true;
    G.stats.kills = 11; G.stats.grazes = 19;
    const boss = spawnEnemy(G, 'mothership', 640, 205);
    boss.hp = Math.round(boss.maxHp * 0.58);
    spawnEnemy(G, 'drone', 430, 320);
    spawnEnemy(G, 'drone', 860, 330);
    spawnEnemy(G, 'weaver', 300, 480);
    spawnEnemy(G, 'carrier', 1010, 500);
    bulletFan(G, 640, 230, Math.PI / 2, 5, 0.16, 'mothership');
    bulletFan(G, 430, 320, 1.1, 3, 0.2, 'drone');
    spawnEnemyBullet(G, 590, 420, 1.9, 230, 'mothership');
    spawnEnemyBullet(G, 700, 430, 1.2, 230, 'mothership');
    spawnEnemyBullet(G, 640, 390, 1.57, 200, 'carrier');
    spawnEnemyBullet(G, 520, 300, 1.8, 215, 'mothership');
    spawnEnemyBullet(G, 770, 310, 1.3, 215, 'mothership');
    G.darts.push({ x: 640, y: 420, vx: 0, vy: -640, life: 1 });
    G.darts.push({ x: 632, y: 380, vx: -30, vy: -640, life: 1 });
    G.darts.push({ x: 648, y: 340, vx: 30, vy: -640, life: 1 });
    G.spawnPickup(560, 580, 'coin');
    G.spawnPickup(740, 600, 'repair');
    G.spawnFloater(640, 470, 'GRAZE +175', '#ffe9b0');
    G.spawnFloater(430, 280, '+700', '#ffd23e');
    G.toast = 'STORM MOTHERSHIP — sink it!'; G.toastT = 99;
    G.screen = 'play';
  } else if (name === 'gameover') {
    G.startStorm(6);
    G.score = 57850;
    G.campaign.wallet = 64;
    G.campaign.stars = { 1: 3, 2: 3, 3: 2, 4: 2, 5: 3 };
    G.campaign.unlocked = 6;
    G.runTime = 96;
    G.stats = { kills: 23, grazes: 14, coinsCollected: 31, bestCombo: 6, damageTaken: 3 };
    G.stormRun.kills = 9;
    // Damage history in time order: weaver spread did most of it and
    // the weaver lands the killing blow at 96s.
    recordDamage(G.events, 40, 'drone', 'drone');
    recordDamage(G.events, 58, 'weaver', 'weaver');
    recordDamage(G.events, 74, 'carrier', 'carrier');
    logEvent(G.events, 82, 'kill', 'Hail Drone down (+300)');
    logEvent(G.events, 87, 'pickup', 'Coin collected');
    recordDamage(G.events, 88, 'weaver', 'weaver');
    logEvent(G.events, 91, 'kill', 'Gust Weaver down (+600)');
    logEvent(G.events, 94, 'kill', 'Hail Drone down (+400)');
    recordDamage(G.events, 96, 'weaver', 'weaver');
    // Replay snapshots so the replay button has a past to play.
    for (let i = 0; i < 12; i++) {
      G.events.snapshots.push({
        t: 76 + i * 1.6, px: 640 + Math.sin(i) * 90, py: 470 - i * 6, lives: i < 9 ? 1 : 0,
        score: 54000 + i * 300, mult: 5,
        foes: [{ type: 'weaver', x: 900 - i * 12, y: 300 }, { type: 'drone', x: 400 + i * 9, y: 260 }],
        shots: [{ x: 700 - i * 4, y: 380 }, { x: 760 - i * 6, y: 410 }],
      });
    }
    p.lives = 0; p.alive = false;
    G.onGameOver();
    G.screen = 'gameover';
  }
}
