// enemies.js — the storm's four drone types plus the mothership boss:
// spawning, readable movement patterns and escalating bullet fans. The
// Sleet Skimmer stalks, telegraphs a locked lunge line, then dashes.

import { ENEMIES, ARENA, COMBO, SKIMMER } from './config.js';
import { clamp, randRange, dist2 } from './random.js';
import { spawnEnemyBullet } from './bullets.js';
import { damageKite } from './player.js';
import { stormDef } from './campaign.js';
import { logEvent } from './events.js';

export function spawnEnemy(G, type, x, y) {
  const def = ENEMIES[type];
  const hpScale = 1 + (G.stormN - 1) * 0.06;
  const e = {
    type, x: x ?? ARENA.x + 60 + G.rng() * (ARENA.w - 120),
    y: y ?? ARENA.y + 40 + G.rng() * 120,
    vx: 0, vy: 0, hp: Math.round(def.hp * (type === 'mothership' ? 1 + (G.stormN / 4 - 1) * 0.5 : hpScale)),
    radius: def.radius, fireTimer: randRange(G.rng, 0.8, def.fireEvery),
    phase: G.rng() * Math.PI * 2, age: 0, hitFlash: 0, burstStep: 0, spawnTimer: 3,
    strafeDir: G.rng() < 0.5 ? -1 : 1,
    state: 'stalk', stateT: 0, lungeAngle: 0,
  };
  e.maxHp = e.hp;
  G.enemies.push(e);
  return e;
}

export function tickSpawner(G, dt) {
  const def = stormDef(G.stormN);
  const run = G.stormRun;
  if (run.spawned >= def.quota) return;
  run.spawnTimer -= dt;
  if (run.spawnTimer > 0 || G.enemies.length >= def.maxOnScreen) return;
  run.spawnTimer = def.spawnEvery;
  const roll = G.rng();
  let type = 'drone';
  if (def.boss && !run.bossSpawned && run.spawned >= 4) type = 'mothership';
  else if (roll < def.carrierShare) type = 'carrier';
  else if (roll < def.carrierShare + def.weaverShare) type = 'weaver';
  else if (roll < def.carrierShare + def.weaverShare + def.skimmerShare) type = 'skimmer';
  if (type === 'mothership') {
    run.bossSpawned = true;
    const boss = spawnEnemy(G, 'mothership', ARENA.x + ARENA.w / 2, ARENA.y + 122);
    G.showToast('STORM MOTHERSHIP — sink it!');
    G.audio.explosion();
    logEvent(G.events, G.runTime, 'boss', 'Storm Mothership arrived');
    return boss;
  }
  run.spawned += 1;
  return spawnEnemy(G, type);
}

function fireDrone(G, e) {
  const p = G.player;
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  spawnEnemyBullet(G, e.x, e.y, a, ENEMIES.drone.bulletSpeed, 'drone');
}

function fireWeaver(G, e) {
  const p = G.player;
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  for (const off of [-0.24, 0, 0.24]) spawnEnemyBullet(G, e.x, e.y, a + off, ENEMIES.weaver.bulletSpeed, 'weaver');
}

function fireCarrierBurst(G, e) {
  const n = 10;
  const base = e.phase + e.burstStep * 0.31;
  for (let i = 0; i < n; i++) spawnEnemyBullet(G, e.x, e.y, base + i / n * Math.PI * 2, ENEMIES.carrier.bulletSpeed, 'carrier');
  e.burstStep += 1;
}

function tickSkimmer(G, e, dt) {
  const p = G.player;
  e.stateT += dt;
  const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
  if (e.state === 'stalk') {
    const wob = Math.sin(e.age * 4 + e.phase) * 0.45;
    e.vx = Math.cos(toPlayer + wob * 0.4) * ENEMIES.skimmer.speed;
    e.vy = Math.sin(toPlayer + wob * 0.4) * ENEMIES.skimmer.speed;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (p.alive && (dist2(e.x, e.y, p.x, p.y) < SKIMMER.stalkRange ** 2 || e.stateT > 2.4)) {
      e.state = 'windup'; e.stateT = 0;
      e.lungeAngle = toPlayer; // locked now: sidestepping beats it
      e.vx = 0; e.vy = 0;
    }
  } else if (e.state === 'windup') {
    e.x += Math.cos(e.lungeAngle) * -22 * dt;
    e.y += Math.sin(e.lungeAngle) * -22 * dt;
    if (e.stateT >= SKIMMER.windupTime) {
      e.state = 'lunge'; e.stateT = 0;
      spawnEnemyBullet(G, e.x, e.y, e.lungeAngle, ENEMIES.skimmer.bulletSpeed, 'skimmer');
      G.audio.fire();
    }
  } else if (e.state === 'lunge') {
    e.vx = Math.cos(e.lungeAngle) * SKIMMER.lungeSpeed;
    e.vy = Math.sin(e.lungeAngle) * SKIMMER.lungeSpeed;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.stateT >= SKIMMER.lungeTime) { e.state = 'rest'; e.stateT = 0; }
  } else {
    e.vx *= Math.exp(-3 * dt); e.vy *= Math.exp(-3 * dt);
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.stateT >= SKIMMER.restTime) { e.state = 'stalk'; e.stateT = 0; }
  }
}

function fireMothership(G, e) {
  const p = G.player;
  e.burstStep += 1;
  if (e.burstStep % 2 === 1) {
    const n = 14;
    const base = e.phase + e.burstStep * 0.22;
    for (let i = 0; i < n; i++) spawnEnemyBullet(G, e.x, e.y + 20, base + i / n * Math.PI * 2, ENEMIES.mothership.bulletSpeed, 'mothership');
  } else {
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    for (const off of [-0.3, -0.15, 0, 0.15, 0.3]) spawnEnemyBullet(G, e.x, e.y + 24, a + off, ENEMIES.mothership.bulletSpeed + 30, 'mothership');
  }
}

export function tickEnemies(G, dt) {
  const p = G.player;
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    e.age += dt;
    e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
    const def = ENEMIES[e.type];
    const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
    if (e.type === 'drone') {
      const wob = Math.sin(e.age * 3 + e.phase) * 0.5;
      e.vx = Math.cos(toPlayer + wob * 0.3) * def.speed;
      e.vy = Math.sin(toPlayer + wob * 0.3) * def.speed;
      e.x += e.vx * dt; e.y += e.vy * dt;
    } else if (e.type === 'weaver') {
      const strafe = Math.sin(e.age * 1.7 + e.phase) * e.strafeDir;
      const hold = dist2(e.x, e.y, p.x, p.y) > 300 ** 2 ? 1 : -0.35;
      e.vx = (Math.cos(toPlayer) * hold + Math.cos(toPlayer + Math.PI / 2) * strafe * 1.2) * def.speed;
      e.vy = (Math.sin(toPlayer) * hold + Math.sin(toPlayer + Math.PI / 2) * strafe * 1.2) * def.speed;
      e.x += e.vx * dt; e.y += e.vy * dt;
    } else if (e.type === 'skimmer') {
      tickSkimmer(G, e, dt);
    } else if (e.type === 'carrier') {
      e.x += Math.cos(e.phase + e.age * 0.12) * def.speed * dt;
      e.y += Math.sin(e.age * 0.4 + e.phase) * 16 * dt;
      e.spawnTimer -= dt;
      if (e.spawnTimer <= 0 && G.enemies.length < 14) {
        e.spawnTimer = 4.2;
        spawnEnemy(G, 'drone', e.x - 30, e.y + 30);
        spawnEnemy(G, 'drone', e.x + 30, e.y + 30);
      }
    } else if (e.type === 'mothership') {
      const targetX = ARENA.x + ARENA.w / 2 + Math.sin(e.age * 0.22) * 320;
      e.x += clamp(targetX - e.x, -def.speed * dt, def.speed * dt);
      e.y = ARENA.y + 124 + Math.sin(e.age * 0.5) * 18;
      e.spawnTimer -= dt;
      if (e.spawnTimer <= 0 && G.enemies.length < 12) {
        e.spawnTimer = 5;
        spawnEnemy(G, 'drone', e.x - 70, e.y + 40);
        spawnEnemy(G, 'drone', e.x + 70, e.y + 40);
      }
    }
    e.x = clamp(e.x, ARENA.x + e.radius, ARENA.x + ARENA.w - e.radius);
    e.y = clamp(e.y, ARENA.y + e.radius * 0.6, ARENA.y + ARENA.h - e.radius);

    // Engine trail: a fading wake behind every moving hull.
    if ((e.vx || e.vy) && G.rng() < dt * 22) {
      G.spawnTrail(e.x - e.vx * 0.06, e.y - e.vy * 0.06, e.type === 'skimmer' ? '#bfe9ff' : e.type === 'weaver' ? '#c9a7ff' : '#9fe8ff');
    }

    e.fireTimer -= dt;
    if (e.fireTimer <= 0 && p.alive) {
      e.fireTimer = def.fireEvery * randRange(G.rng, 0.85, 1.15);
      if (e.type === 'drone') fireDrone(G, e);
      else if (e.type === 'weaver') fireWeaver(G, e);
      else if (e.type === 'carrier') fireCarrierBurst(G, e);
      else fireMothership(G, e);
    }

    if (p.alive && dist2(e.x, e.y, p.x, p.y) < (e.radius + 12) ** 2) {
      const lunging = e.type === 'skimmer' && e.state === 'lunge';
      if (damageKite(G, lunging ? 'skimmer' : 'collision', e.type, e.x, e.y)) {
        e.hp -= 2;
        if (e.hp <= 0) { killEnemy(G, e); G.enemies.splice(i, 1); }
      }
    }
  }
}

export function hitEnemy(G, e, damage) {
  e.hp -= damage;
  e.hitFlash = 1;
  G.audio.hit();
  if (e.hp > 0) G.spawnParticles(e.x, e.y, 3, '#fff3d6', 170);
  if (e.hp <= 0) {
    const idx = G.enemies.indexOf(e);
    if (idx >= 0) G.enemies.splice(idx, 1);
    killEnemy(G, e);
  }
}

function killEnemy(G, e) {
  const def = ENEMIES[e.type];
  G.stats.kills += 1;
  G.stormRun.kills += 1;
  if (e.type === 'mothership') {
    G.stormRun.bossKilled = true;
    G.shake = Math.max(G.shake, 14);
    G.showToast('MOTHERSHIP DOWN!');
  }
  G.addCombo(COMBO.killGain);
  G.addScore(def.score, e.x, e.y - e.radius - 6, `+${def.score * G.comboMult}`);
  G.audio.explosion();
  const burstColor = e.type === 'drone' ? '#eaf7ff' : e.type === 'skimmer' ? '#bfe9ff' : '#ffd23e';
  G.spawnParticles(e.x, e.y, e.type === 'mothership' ? 72 : e.type === 'carrier' ? 34 : 24, burstColor, 300);
  G.spawnRing(e.x, e.y, burstColor, e.type === 'mothership' ? 320 : 190);
  if (e.type === 'mothership') G.spawnRing(e.x, e.y, '#ff9a9a', 210);
  logEvent(G.events, G.runTime, 'kill', `${def.name} down (+${def.score * G.comboMult})`);
  for (let c = 0; c < def.coins; c++) {
    if (G.rng() < 0.55) G.spawnPickup(e.x + randRange(G.rng, -26, 26), e.y + randRange(G.rng, -16, 16), 'coin');
  }
  if ((e.type === 'carrier' || e.type === 'mothership') && G.player.lives < 3) {
    G.spawnPickup(e.x, e.y + 10, 'repair');
  } else if (G.rng() < 0.06) {
    G.spawnPickup(e.x, e.y, 'repair');
  }
}

export function enemiesLeft(G) {
  const def = stormDef(G.stormN);
  const bossLeft = def.boss && !G.stormRun.bossKilled ? 1 : 0;
  return Math.max(0, def.quota - G.stormRun.kills) + bossLeft;
}
