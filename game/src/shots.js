// shots.js — deterministic screenshot scenes: real game states posed
// through the game's own systems (spawners, combo, wallet, damage log),
// frozen for capture. Nothing is composited; the renderer draws it all.
// Every posed state is one the game can reach: enemy counts respect the
// storm table (spawner cap plus carrier launches), bullet patterns are
// the patterns the enemies really fire, and every floater value equals
// score x combo at the posed multiplier.

import { spawnEnemy } from './enemies.js';
import { spawnEnemyBullet } from './bullets.js';
import { recordDamage, logEvent } from './events.js';
import { tickWorld, windAt } from './world.js';
import { stormDef } from './campaign.js';

function seedWeather(G, stormN) {
  G.wind = windAt(G.world, stormDef(stormN), 12);
  // Tick the real weather until the lightning cycle peaks (t ~ 4.24s).
  while (G.world.time < 4.24) tickWorld(G.world, 0.04, G.wind, G.rng);
}

function bulletFan(G, x, y, baseAngle, count, spread, source) {
  for (let i = 0; i < count; i++) {
    const a = baseAngle + (i - (count - 1) / 2) * spread;
    spawnEnemyBullet(G, x, y, a, 215, source);
  }
}

// A ring burst caught mid-flight: pellets on a circle, flying outward.
function bulletRing(G, x, y, radius, count, baseAngle, speed, source) {
  for (let i = 0; i < count; i++) {
    const a = baseAngle + i / count * Math.PI * 2;
    spawnEnemyBullet(G, x + Math.cos(a) * radius, y + Math.sin(a) * radius, a, speed, source);
  }
}

function aimedBullet(G, e, distAlong, speed) {
  const p = G.player;
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  spawnEnemyBullet(G, e.x + Math.cos(a) * distAlong, e.y + Math.sin(a) * distAlong, a, speed, e.type);
}

function poseEnemy(G, type, x, y, vx, vy) {
  const e = spawnEnemy(G, type, x, y);
  e.vx = vx; e.vy = vy;
  // Engine wake behind the hull, as tickEnemies leaves in live play.
  const color = type === 'skimmer' ? '#bfe9ff' : type === 'weaver' ? '#c9a7ff' : '#9fe8ff';
  for (let i = 1; i <= 3; i++) G.spawnTrail(x - vx * 0.05 * i, y - vy * 0.05 * i, color);
  return e;
}

function explosion(G, x, y, color, ringRadius) {
  // Pose the burst a quarter-second into its life: particles scattered
  // along their own velocities, exactly as live play would show them.
  const before = G.particles.length;
  G.spawnParticles(x, y, 26, color, 300);
  for (let i = before; i < G.particles.length; i++) {
    const pt = G.particles[i];
    pt.x += pt.vx * 0.24; pt.y += pt.vy * 0.24;
    pt.life = Math.max(0.16, pt.life - 0.24);
  }
  G.spawnRing(x, y, color, 190);
  G.particles[G.particles.length - 1].r = ringRadius;
}

function dartStream(G, x, y, angle, count, step, speed) {
  for (let i = 1; i <= count; i++) {
    G.darts.push({
      x: x + Math.cos(angle) * step * i, y: y + Math.sin(angle) * step * i,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1,
    });
  }
}

export function applyShot(G, name) {
  G.freeze = true;
  const p = G.player;
  if (name === 'storm7') {
    // Cover: Storm 7 at its fullest — 13 hulls on screen (9 by the
    // spawner cap, the rest launched by the carrier), every bullet
    // pattern the storm owns, twin darts and the wing kite firing.
    G.startStorm(7);
    seedWeather(G, 7);
    G.score = 47850;
    G.campaign.wallet = 63;
    G.campaign.stars = { 1: 3, 2: 3, 3: 2, 4: 2, 5: 3, 6: 2 };
    G.campaign.unlocked = 7;
    G.campaign.upgrades = { twin: 1, magnet: 1, wing: 1, shield: 1, sails: 0 };
    p.x = 560; p.y = 470; p.angle = -0.62; p.lives = 3; p.invuln = 0;
    p.shieldBlocks = 1;
    G.setComboMult(6); G.addCombo(6);
    G.stormRun.kills = 14; G.stormRun.spawned = 21; G.stormRun.grazes = 11; G.stormRun.coins = 9;
    G.stats = { kills: 41, grazes: 38, coinsCollected: 52, bestCombo: 6, damageTaken: 2 };
    const d1 = poseEnemy(G, 'drone', 880, 240, -90, 60);
    const d2 = poseEnemy(G, 'drone', 990, 330, -110, 40);
    const d3 = poseEnemy(G, 'drone', 760, 180, -70, 90);
    const d4 = poseEnemy(G, 'drone', 1080, 180, -120, 70);
    const d5 = poseEnemy(G, 'drone', 240, 300, 100, 50);
    const d6 = poseEnemy(G, 'drone', 330, 150, 60, 80);
    d3.hitFlash = 1;
    G.spawnParticles(760, 180, 3, '#fff3d6', 170);
    const w1 = poseEnemy(G, 'weaver', 1040, 470, -60, -30);
    const w2 = poseEnemy(G, 'weaver', 320, 180, 70, 40);
    const w3 = poseEnemy(G, 'weaver', 1180, 560, -90, -20);
    const carrier = poseEnemy(G, 'carrier', 180, 520, 20, 5);
    carrier.hp = 19;
    const skimWind = poseEnemy(G, 'skimmer', 700, 300, 0, 0);
    skimWind.state = 'windup';
    skimWind.lungeAngle = Math.atan2(p.y - 300, p.x - 700);
    const skimLunge = poseEnemy(G, 'skimmer', 400, 215, 337, 427);
    skimLunge.state = 'lunge'; skimLunge.lungeAngle = 0.9;
    poseEnemy(G, 'skimmer', 1150, 300, -130, 60);
    // Bullet patterns in flight: carrier ring, weaver fans, aimed hail,
    // the lunging skimmer's fast shot, and two grazers by the kite.
    bulletRing(G, 180, 520, 130, 10, 0.3, 185, 'carrier');
    bulletFan(G, 1040, 470, Math.atan2(p.y - 470, p.x - 1040), 3, 0.24, 'weaver');
    bulletFan(G, 320, 180, Math.atan2(p.y - 180, p.x - 320), 3, 0.24, 'weaver');
    bulletFan(G, 1180, 560, Math.atan2(p.y - 560, p.x - 1180), 3, 0.24, 'weaver');
    aimedBullet(G, d1, 110, 235); aimedBullet(G, d2, 150, 235);
    aimedBullet(G, d4, 90, 235); aimedBullet(G, d5, 130, 235);
    aimedBullet(G, d6, 100, 235);
    aimedBullet(G, w1, 170, 215);
    spawnEnemyBullet(G, 475, 309, 0.9, 330, 'skimmer');
    spawnEnemyBullet(G, 518, 428, 2.9, 220, 'drone');
    spawnEnemyBullet(G, 612, 522, -2.2, 220, 'weaver');
    spawnEnemyBullet(G, 830, 430, 2.4, 225, 'drone');
    spawnEnemyBullet(G, 380, 380, 0.6, 215, 'weaver');
    spawnEnemyBullet(G, 420, 470, 0.4, 220, 'drone');
    spawnEnemyBullet(G, 350, 545, -0.3, 215, 'weaver');
    // Twin darts toward the pack, wing kite firing at the top drone.
    dartStream(G, p.x, p.y, -0.69, 4, 62, 720);
    dartStream(G, p.x, p.y, -0.55, 4, 62, 720);
    dartStream(G, 512, 504, -0.92, 2, 74, 640);
    // Two kills a heartbeat ago: bursts, rings and true score floaters
    // (drone 100x6, weaver 150x6, graze 25x6, coin 50).
    explosion(G, 940, 268, '#eaf7ff', 46);
    explosion(G, 300, 432, '#ffd23e', 32);
    G.spawnFloater(940, 232, '+600', '#ffd23e', 26);
    G.spawnFloater(545, 424, 'GRAZE +150', '#ffe9b0', 21);
    G.spawnFloater(1012, 434, '+900', '#ffd23e', 26);
    G.spawnFloater(565, 302, '+50', '#eafcff', 20);
    // Coin trail arcing over the kite, one repair patch low right.
    G.spawnPickup(480, 382, 'coin'); G.spawnPickup(520, 350, 'coin');
    G.spawnPickup(565, 330, 'coin'); G.spawnPickup(615, 320, 'coin');
    G.spawnPickup(665, 320, 'coin'); G.spawnPickup(700, 560, 'coin');
    G.spawnPickup(1020, 600, 'repair');
    G.toast = stormDef(7).objective.text; G.toastT = 99;
    G.screen = 'play';
  } else if (name === 'shop') {
    // Just settled Storm 4 (boss down, quota met): shopping before Storm 5.
    G.startStorm(4);
    seedWeather(G, 4);
    G.stormRun.kills = 14; G.stormRun.spawned = 14;
    G.stormRun.bossSpawned = true; G.stormRun.bossKilled = true;
    G.score = 42300;
    G.campaign.wallet = 58;
    G.campaign.stars = { 1: 3, 2: 3, 3: 2, 4: 2 };
    G.campaign.unlocked = 5;
    G.campaign.upgrades = { twin: 1, magnet: 1, wing: 0, shield: 1, sails: 0 };
    G.stats = { kills: 33, grazes: 29, coinsCollected: 44, bestCombo: 5, damageTaken: 2 };
    G.setComboMult(5); G.addCombo(8);
    p.x = 640; p.y = 470; p.lives = 3; p.invuln = 0;
    poseEnemy(G, 'drone', 92, 300, 60, 30);
    poseEnemy(G, 'weaver', 1192, 320, -70, 20);
    G.spawnPickup(96, 520, 'coin');
    G.spawnPickup(1188, 540, 'coin');
    G.screen = 'shop';
  } else if (name === 'storm8') {
    G.startStorm(8);
    seedWeather(G, 8);
    G.score = 96400;
    G.campaign.wallet = 132;
    G.campaign.stars = { 1: 3, 2: 3, 3: 3, 4: 2, 5: 3, 6: 2, 7: 3 };
    G.campaign.unlocked = 8;
    G.campaign.upgrades = { twin: 2, magnet: 1, wing: 1, shield: 1, sails: 1 };
    p.x = 640; p.y = 500; p.angle = -Math.PI / 2; p.lives = 2; p.invuln = 0;
    p.shieldBlocks = 1;
    G.setComboMult(7); G.addCombo(9);
    G.stormRun.kills = 13; G.stormRun.spawned = 16; G.stormRun.bossSpawned = true; G.stormRun.grazes = 12;
    G.stats = { kills: 58, grazes: 61, coinsCollected: 74, bestCombo: 7, damageTaken: 4 };
    const boss = spawnEnemy(G, 'mothership', 640, 232);
    boss.hp = Math.round(boss.maxHp * 0.58);
    const d1 = poseEnemy(G, 'drone', 400, 330, 40, 70);
    d1.hitFlash = 1;
    G.spawnParticles(400, 330, 3, '#fff3d6', 170);
    const d2 = poseEnemy(G, 'drone', 880, 340, -50, 60);
    poseEnemy(G, 'drone', 250, 470, 80, 30);
    const w1 = poseEnemy(G, 'weaver', 1020, 470, -70, -20);
    poseEnemy(G, 'weaver', 180, 300, 60, 40);
    const carrier = poseEnemy(G, 'carrier', 1060, 250, -15, 8);
    carrier.hp = 20;
    const skimWind = poseEnemy(G, 'skimmer', 480, 380, 0, 0);
    skimWind.state = 'windup';
    skimWind.lungeAngle = Math.atan2(p.y - 380, p.x - 480);
    const skimLunge = poseEnemy(G, 'skimmer', 820, 180, -321, 440);
    skimLunge.state = 'lunge'; skimLunge.lungeAngle = 2.2;
    // The mothership's two patterns at once: ring out, fan down; the
    // carrier's ring, weaver fans, aimed hail and the skimmer's shot.
    bulletRing(G, 640, 252, 185, 14, 0.2, 205, 'mothership');
    bulletFan(G, 640, 282, Math.PI / 2, 5, 0.15, 'mothership');
    bulletRing(G, 1060, 250, 110, 10, 0.5, 185, 'carrier');
    bulletFan(G, 1020, 470, Math.atan2(p.y - 470, p.x - 1020), 3, 0.24, 'weaver');
    bulletFan(G, 180, 300, Math.atan2(p.y - 300, p.x - 180), 3, 0.24, 'weaver');
    aimedBullet(G, d2, 120, 235); aimedBullet(G, w1, 160, 215);
    spawnEnemyBullet(G, 742, 286, 2.2, 330, 'skimmer');
    spawnEnemyBullet(G, 588, 452, 1.9, 230, 'mothership');
    spawnEnemyBullet(G, 700, 458, 1.2, 230, 'mothership');
    // Twin darts (Lv2 speed) climbing into the hull, wing kite firing.
    dartStream(G, 632, 500, -Math.PI / 2, 4, 52, 828);
    dartStream(G, 648, 500, -Math.PI / 2, 4, 52, 828);
    dartStream(G, 592, 534, -1.35, 2, 70, 640);
    // A burst on the mothership's hull and a drone kill to the right.
    explosion(G, 712, 268, '#ffd23e', 40);
    explosion(G, 880, 298, '#eaf7ff', 40);
    G.spawnFloater(640, 452, 'GRAZE +175', '#ffe9b0', 21);
    G.spawnFloater(880, 262, '+700', '#ffd23e', 26);
    G.spawnFloater(1020, 432, '+1050', '#ffd23e', 26);
    G.spawnPickup(560, 600, 'coin'); G.spawnPickup(720, 620, 'coin');
    G.spawnPickup(480, 560, 'coin'); G.spawnPickup(820, 590, 'repair');
    G.toast = 'STORM MOTHERSHIP — sink it!'; G.toastT = 99;
    G.screen = 'play';
  } else if (name === 'gameover') {
    G.startStorm(6);
    G.score = 57850;
    G.campaign.wallet = 64;
    G.campaign.stars = { 1: 3, 2: 3, 3: 2, 4: 2, 5: 3 };
    G.campaign.unlocked = 6;
    G.campaign.bestScore = 51200;
    G.runTime = 96;
    G.stats = { kills: 23, grazes: 14, coinsCollected: 31, bestCombo: 6, damageTaken: 8 };
    G.stormRun.kills = 9;
    // Damage history in time order: six hull hits this storm (three
    // repair patches kept the kite flying), the weaver lands the kill.
    recordDamage(G.events, 40, 'drone', 'drone');
    logEvent(G.events, 52, 'pickup', 'Repair patch used');
    recordDamage(G.events, 58, 'weaver', 'weaver');
    recordDamage(G.events, 66, 'collision', null);
    recordDamage(G.events, 74, 'carrier', 'carrier');
    logEvent(G.events, 80, 'pickup', 'Repair patch used');
    logEvent(G.events, 82, 'kill', 'Hail Drone down (+300)');
    logEvent(G.events, 87, 'pickup', 'Coin collected');
    recordDamage(G.events, 88, 'weaver', 'weaver');
    logEvent(G.events, 90, 'pickup', 'Repair patch used');
    logEvent(G.events, 91, 'kill', 'Gust Weaver down (+600)');
    logEvent(G.events, 94, 'kill', 'Hail Drone down (+400)');
    recordDamage(G.events, 96, 'weaver', 'weaver');
    // Replay snapshots so the replay button has a past to play.
    for (let i = 0; i < 12; i++) {
      G.events.snapshots.push({
        t: 76 + i * 1.6, px: 640 + Math.sin(i) * 90, py: 470 - i * 6, lives: i < 9 ? 1 : 0,
        score: 54000 + i * 300, mult: 5,
        foes: [
          { type: 'weaver', x: 900 - i * 12, y: 300 },
          { type: 'drone', x: 400 + i * 9, y: 260 },
          { type: 'skimmer', x: 300 + i * 22, y: 380 - i * 5 },
        ],
        shots: [{ x: 700 - i * 4, y: 380 }, { x: 760 - i * 6, y: 410 }, { x: 520 + i * 7, y: 330 }],
      });
    }
    p.lives = 0; p.alive = false;
    G.onGameOver();
    G.screen = 'gameover';
  }
}
