// main.js — KITEFALL's loop and conductor: screens, storm flow, combo and
// score accounting, replay playback, buttons, keys and the window.__game
// test hooks. Module jobs: config numbers, world weather, player kite,
// enemies patterns, bullets + graze, campaign stars/shop, events memory.

import { VIEW_W, VIEW_H, COMBO } from './config.js';
import { mulberry32, hashSeed, clamp, randRange } from './random.js';
import { createWorld, tickWorld, windAt } from './world.js';
import { createPlayer, resetPlayerForStorm, moveKite, damageKite } from './player.js';
import { spawnEnemy, tickSpawner, tickEnemies, hitEnemy } from './enemies.js';
import { fireDarts, tickWingKite, tickDarts, tickEnemyBullets, tickPickups, tickParticles, spawnEnemyBullet } from './bullets.js';
import { loadCampaign, saveCampaign, buyUpgrade, settleStorm, stormDef, upgradeLevel } from './campaign.js';
import { createEventLog, buildDiagnosis, takeSnapshot, logEvent } from './events.js';
import { drawScene } from './render.js';
import { drawBattleHUD, drawTitle, drawHelp, drawCampaign, drawShop, drawSettle, drawGameOver, drawVictory, drawPaused } from './hud.js';
import { createAudio } from './audio.js';
import { createInput, readMoveAxes, consumePress, endInputFrame } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = hashSeed(params.get('seed') || 'kitefall-16');

const G = {
  ctx, canvas, W: VIEW_W, H: VIEW_H,
  rng: mulberry32(seed ^ 0x9e3779b9),
  world: createWorld(seed),
  player: createPlayer(),
  campaign: loadCampaign(),
  events: createEventLog(),
  enemies: [], darts: [], enemyBullets: [], pickups: [], particles: [], floaters: [],
  input: createInput(canvas, VIEW_W, VIEW_H),
  audio: createAudio(),
  screen: 'title', prevScreen: 'title',
  stormN: 1, score: 0, scoreAtStormStart: 0,
  comboMeter: 0, comboMult: 1, comboIdle: 0,
  stormRun: freshStormRun(), stats: freshStats(),
  runTime: 0, shake: 0, freeze: false, paused: false,
  toast: '', toastT: 0, lastSettlement: null, diagnosis: null,
  wind: { x: 20, y: 0 }, buttons: [],
  replay: { active: false, index: 0, timer: 0, current: null },
  demoTimer: 0,
};

function freshStormRun() {
  return { spawned: 0, spawnTimer: 0.4, kills: 0, grazes: 0, coins: 0, hullHits: 0, bestCombo: 1, bossSpawned: false, bossKilled: false };
}
function freshStats() {
  return { kills: 0, grazes: 0, coinsCollected: 0, bestCombo: 1, damageTaken: 0 };
}

G.showToast = (text) => { G.toast = text; G.toastT = 3.4; };
G.spawnFloater = (x, y, text, color = '#fff3d6', size = 21) => {
  G.floaters.push({ x, y, text, color, size, life: 1.15 });
};
G.spawnParticles = (x, y, count, color, speed) => {
  for (let i = 0; i < count; i++) {
    const a = G.rng() * Math.PI * 2;
    const v = randRange(G.rng, speed * 0.25, speed);
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: randRange(G.rng, 2, 4.5), life: randRange(G.rng, 0.3, 0.7) });
  }
};
G.spawnRing = (x, y, color, speed = 200) => {
  G.particles.push({ x, y, vx: 0, vy: 0, color, size: 3, life: 0.55, ring: true, r: 8, vr: speed });
};
G.spawnTrail = (x, y, color) => {
  G.particles.push({ x: x + randRange(G.rng, -3, 3), y: y + randRange(G.rng, -3, 3), vx: randRange(G.rng, -14, 14), vy: randRange(G.rng, -14, 14), color, size: randRange(G.rng, 1.8, 3.2), life: randRange(G.rng, 0.25, 0.45) });
};
G.spawnPickup = (x, y, kind) => {
  G.pickups.push({ x, y, kind, life: 9, bob: G.rng() * 6 });
};
G.addScore = (base, x, y, label) => {
  const gained = base * G.comboMult;
  G.score += gained;
  if (label) G.spawnFloater(x, y, label, base >= 100 ? '#ffd23e' : '#eafcff', base >= 400 ? 26 : 20);
  return gained;
};
G.addCombo = (amount) => {
  G.comboMeter = Math.min(COMBO.perMult * (COMBO.maxMult - 1) + COMBO.perMult - 1, G.comboMeter + amount);
  G.comboIdle = 0;
  updateComboMult();
};
G.setComboMult = (mult) => {
  G.comboMeter = (clamp(mult, 1, COMBO.maxMult) - 1) * COMBO.perMult;
  updateComboMult();
};
function updateComboMult() {
  G.comboMult = clamp(1 + Math.floor(G.comboMeter / COMBO.perMult), 1, COMBO.maxMult);
  if (G.comboMult > G.stats.bestCombo) G.stats.bestCombo = G.comboMult;
  if (G.comboMult > G.stormRun.bestCombo) G.stormRun.bestCombo = G.comboMult;
}
G.hitEnemy = (e, damage) => hitEnemy(G, e, damage);

G.startStorm = (n) => {
  G.stormN = n;
  G.scoreAtStormStart = G.score;
  G.stormRun = freshStormRun();
  G.events = createEventLog();
  G.enemies = []; G.darts = []; G.enemyBullets = []; G.pickups = []; G.floaters = [];
  G.comboMeter = 0; G.comboIdle = 0; updateComboMult();
  resetPlayerForStorm(G);
  G.runTime = 0;
  G.replay.active = false;
  G.screen = 'play';
  G.paused = false;
  G.showToast(stormDef(n).objective.text);
  logEvent(G.events, 0, 'storm', `Storm ${n} began`);
};

G.onStormClear = () => {
  const result = settleStorm(G);
  G.lastSettlement = result;
  G.audio.clear();
  G.screen = G.stormN >= 16 && !G.endless ? 'settle' : 'settle';
  G.showToast(`Storm ${result.storm} clear — ${result.stars} stars`);
};

G.onGameOver = () => {
  if (G.screen === 'gameover') return;
  G.diagnosis = buildDiagnosis(G);
  if (G.score > G.campaign.bestScore) { G.campaign.bestScore = G.score; saveCampaign(G); }
  G.screen = 'gameover';
  G.audio.gameOver();
};

function retryStorm() {
  G.score = G.scoreAtStormStart;
  G.stats = freshStats();
  G.startStorm(G.stormN);
}

function startReplay() {
  if (!G.events.snapshots.length) return;
  G.replay = { active: true, index: 0, timer: 0, current: G.events.snapshots[0] };
  G.screen = 'replay';
}

function tickReplay(dt) {
  G.replay.timer += dt;
  const lastIndex = G.events.snapshots.length - 1;
  if (G.replay.index >= lastIndex) {
    // Hold the final frame a beat so even a short run replays readably.
    if (G.replay.timer >= 0.9) {
      G.replay.active = false;
      G.screen = 'gameover';
    }
    return;
  }
  if (G.replay.timer >= 0.22) {
    G.replay.timer = 0;
    G.replay.index += 1;
    G.replay.current = G.events.snapshots[G.replay.index];
  }
}

function tickCombo(dt) {
  G.comboIdle += dt;
  const sails = upgradeLevel(G, 'sails');
  const delay = COMBO.decayDelay * (sails >= 1 ? 1.9 : 1);
  if (G.comboIdle > delay && G.comboMeter > 0) {
    G.comboMeter = Math.max(0, G.comboMeter - COMBO.decayRate * (sails >= 1 ? 0.55 : 1) * dt);
    updateComboMult();
  }
}

function tickPlay(dt) {
  G.runTime += dt;
  G.wind = windAt(G.world, stormDef(G.stormN), G.runTime);
  tickWorld(G.world, dt, G.wind, G.rng);
  readMoveAxes(G.input);
  moveKite(G, dt);
  if (G.input.firing) fireDarts(G);
  tickWingKite(G, dt);
  tickSpawner(G, dt);
  tickEnemies(G, dt);
  tickDarts(G, dt);
  tickEnemyBullets(G, dt);
  tickPickups(G, dt);
  tickParticles(G, dt);
  tickCombo(dt);
  G.events.snapTimer += dt;
  if (G.events.snapTimer >= 0.2) { G.events.snapTimer = 0; takeSnapshot(G.events, G); }
  const def = stormDef(G.stormN);
  if (G.player.alive && G.stormRun.spawned >= def.quota && G.enemies.length === 0 && (!def.boss || G.stormRun.bossKilled)) {
    G.onStormClear();
  }
}

function tickTitleDemo(dt) {
  // A live battle staged behind the title panel: the kite autopilots,
  // drones drift and fire, the HUD stays honest.
  G.runTime += dt;
  G.wind = windAt(G.world, stormDef(3), G.runTime);
  tickWorld(G.world, dt, G.wind, G.rng);
  const p = G.player;
  p.x = 640 + Math.sin(G.runTime * 0.55) * 260;
  p.y = 450 + Math.cos(G.runTime * 0.8) * 90;
  p.tailPhase += dt * 6;
  p.invuln = 1; // demo kite shrugs off hail: bullets die on contact, no damage
  let best = null, bestD = Infinity;
  for (const e of G.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bestD) { bestD = d; best = e; }
  }
  if (best) {
    p.angle = Math.atan2(best.y - p.y, best.x - p.x);
    p.fireTimer = Math.max(0, p.fireTimer - dt);
    fireDarts(G);
  }
  G.demoTimer -= dt;
  if (G.demoTimer <= 0 && G.enemies.length < 7) {
    G.demoTimer = 1.1;
    const roll = G.rng();
    spawnEnemy(G, roll < 0.18 ? 'skimmer' : roll < 0.48 ? 'weaver' : 'drone');
  }
  tickEnemies(G, dt);
  tickDarts(G, dt);
  tickEnemyBullets(G, dt);
  tickPickups(G, dt);
  tickParticles(G, dt);
  if (G.comboMult < 3) G.setComboMult(3);
  G.stormN = 3;
  if (G.score < 12000) G.score = 12450;
}

function handleAction(action) {
  G.audio.unlock();
  G.audio.click();
  if (action === 'play') { G.score = 0; G.stats = freshStats(); G.startStorm(Math.min(G.campaign.unlocked, 16)); }
  else if (action === 'title') { G.screen = 'title'; G.enemies = []; G.enemyBullets = []; G.darts = []; }
  else if (action === 'help') G.screen = 'help';
  else if (action === 'campaign') G.screen = 'campaign';
  else if (action === 'shop') G.screen = 'shop';
  else if (action === 'nextStorm') { const n = G.lastSettlement ? Math.min(16, G.lastSettlement.storm + 1) : Math.min(16, G.stormN + 1); G.startStorm(n); }
  else if (action === 'retry') retryStorm();
  else if (action === 'replay') startReplay();
  else if (action === 'resume') { G.paused = false; G.screen = 'play'; }
  else if (action === 'victory') G.screen = 'victory';
  else if (action === 'endless') { G.endless = true; G.startStorm(17); }
  else if (action.startsWith('buy:')) {
    if (buyUpgrade(G, action.slice(4))) { G.audio.buy(); G.showToast('Upgrade installed'); }
  } else if (action.startsWith('storm:')) {
    G.score = 0; G.stats = freshStats();
    G.startStorm(Number(action.slice(6)));
  }
}

function handleKeys() {
  const inp = G.input;
  if (consumePress(inp, 'KeyM')) G.audio.toggleMute();
  if (consumePress(inp, 'KeyR')) {
    if (G.screen === 'play' || G.screen === 'gameover' || G.screen === 'settle') retryStorm();
  }
  if (consumePress(inp, 'KeyP') || consumePress(inp, 'Escape')) {
    if (G.screen === 'play') { G.paused = true; G.screen = 'paused'; }
    else if (G.screen === 'paused') { G.paused = false; G.screen = 'play'; }
    else if (G.screen === 'replay') { G.replay.active = false; G.screen = 'gameover'; }
    else if (G.screen === 'shop' || G.screen === 'campaign' || G.screen === 'help') G.screen = 'title';
  }
  if (consumePress(inp, 'Enter')) {
    if (G.screen === 'title') handleAction('play');
    else if (G.screen === 'settle') handleAction('nextStorm');
    else if (G.screen === 'gameover') retryStorm();
    else if (G.screen === 'victory') handleAction('endless');
  }
  if (G.screen === 'shop') {
    const ids = ['twin', 'magnet', 'wing', 'shield', 'sails'];
    ids.forEach((id, i) => { if (consumePress(inp, `Digit${i + 1}`)) handleAction(`buy:${id}`); });
  }
}

function handleClicks() {
  if (!G.input.mouse.clicked) return;
  const { x, y } = G.input.mouse;
  for (const b of G.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      handleAction(b.action);
      break;
    }
  }
}

function draw() {
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate(randRange(Math.random, -G.shake, G.shake) * 0.4, randRange(Math.random, -G.shake, G.shake) * 0.4);
  }
  G.buttons = [];
  drawScene(G);
  if (G.screen === 'play' || G.screen === 'replay') drawBattleHUD(G);
  else if (G.screen === 'title') drawTitle(G);
  else if (G.screen === 'help') { drawBattleHUD(G); drawHelp(G); }
  else if (G.screen === 'campaign') { drawBattleHUD(G); drawCampaign(G); }
  else if (G.screen === 'shop') drawShop(G);
  else if (G.screen === 'settle') drawSettle(G);
  else if (G.screen === 'gameover') { drawBattleHUD(G); drawGameOver(G); }
  else if (G.screen === 'victory') drawVictory(G);
  else if (G.screen === 'paused') drawPaused(G);
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.033);
  last = now;
  G.shake = Math.max(0, G.shake - dt * 30);
  G.toastT = Math.max(0, G.toastT - dt);
  if (!G.freeze) {
    handleClicks();
    handleKeys();
    if (G.screen === 'play') tickPlay(dt);
    else if (G.screen === 'title') tickTitleDemo(dt);
    else if (G.screen === 'replay') { tickWorld(G.world, dt, G.wind, G.rng); tickReplay(dt); }
    else { G.wind = windAt(G.world, stormDef(G.stormN), G.runTime); tickWorld(G.world, dt, G.wind, G.rng); tickParticles(G, dt); }
  }
  draw();
  endInputFrame(G.input);
  requestAnimationFrame(frame);
}

// Boot: a shot scene if asked, else the title with its live battle.
const shot = params.get('shot');
if (shot) {
  applyShot(G, shot);
} else {
  G.stormN = 3;
  G.player.lives = 3;
  G.screen = 'title';
}
requestAnimationFrame(frame);

// ---- test hooks (window.__game): real systems, driven by the test ----
window.__game = {
  G,
  state() {
    const boss = G.enemies.find((e) => e.type === 'mothership');
    return {
      screen: G.screen, paused: G.paused, score: G.score, lives: G.player.lives,
      x: Math.round(G.player.x), y: Math.round(G.player.y),
      storm: G.stormN, mult: G.comboMult, comboMeter: Math.round(G.comboMeter),
      wallet: G.campaign.wallet, enemies: G.enemies.length,
      enemyTypes: G.enemies.map((e) => e.type),
      bossHp: boss ? boss.hp : null, bossMaxHp: boss ? boss.maxHp : null,
      kills: G.stats.kills, grazes: G.stats.grazes, bestCombo: G.stats.bestCombo,
      coinsCollected: G.stats.coinsCollected,
      stars: G.campaign.stars, unlocked: G.campaign.unlocked,
      upgrades: G.campaign.upgrades, bestScore: G.campaign.bestScore,
      shieldBlocks: G.player.shieldBlocks, dashCooldown: G.player.dashCooldown,
      diagnosis: G.diagnosis ? G.diagnosis.cause : null,
      settlement: G.lastSettlement ? { stars: G.lastSettlement.stars, coins: G.lastSettlement.coinsEarned } : null,
      replayActive: G.replay.active, snapshots: G.events.snapshots.length,
      darts: G.darts.length, enemyBullets: G.enemyBullets.length, pickups: G.pickups.length,
      particles: G.particles.length, damageTaken: G.stats.damageTaken,
      skimmerState: (G.enemies.find((e) => e.type === 'skimmer') || {}).state || null,
      skimmerBullets: G.enemyBullets.filter((b) => b.source === 'skimmer').length,
      muted: G.audio.muted,
    };
  },
  startStorm: (n) => { G.score = 0; G.stats = freshStats(); G.startStorm(n); },
  teleport: (x, y) => { G.player.x = x; G.player.y = y; },
  aimAt: (x, y) => { G.input.mouse.x = x; G.input.mouse.y = y; },
  spawnEnemy: (type, x, y) => spawnEnemy(G, type || 'drone', x, y),
  fire: () => { G.player.fireTimer = 0; fireDarts(G); },
  damagePlayer: (source) => { G.player.invuln = 0; return damageKite(G, source || 'drone', source || 'drone', G.player.x - 60, G.player.y); },
  damagePlayerRaw: (source) => damageKite(G, source || 'drone', source || 'drone', G.player.x - 60, G.player.y),
  giveCoins: (n) => { G.campaign.wallet += n; saveCampaign(G); },
  buyUpgrade: (id) => buyUpgrade(G, id),
  setCombo: (m) => G.setComboMult(m),
  grazeNow: () => {
    const p = G.player;
    spawnEnemyBullet(G, p.x - 46, p.y - 26, 0, 260, 'drone');
  },
  spawnCoinAt: (x, y) => G.spawnPickup(x ?? G.player.x, y ?? G.player.y, 'coin'),
  clearStorm: () => {
    const def = stormDef(G.stormN);
    G.stormRun.spawned = def.quota;
    G.stormRun.bossKilled = true;
    G.enemies = [];
    G.onStormClear();
  },
  killPlayer: () => {
    G.player.invuln = 0;
    G.player.shieldBlocks = 0;
    G.player.lives = 1;
    damageKite(G, 'weaver', 'weaver', G.player.x - 60, G.player.y);
  },
  retry: () => retryStorm(),
  replay: () => startReplay(),
  openShop: () => { G.screen = 'shop'; },
  nextStorm: () => handleAction('nextStorm'),
  pause: () => { if (G.screen === 'play') { G.paused = true; G.screen = 'paused'; } },
  resume: () => { G.paused = false; G.screen = 'play'; },
  save: () => saveCampaign(G),
};
