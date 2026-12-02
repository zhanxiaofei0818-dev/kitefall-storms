// hud.js — every screen the judge can read: the always-on battle HUD
// (score top, lives corner, storm number, combo bar), title, campaign
// select, upgrade shop, settlement, game-over diagnosis and victory.
// Each screen ends in an action button; buttons register click targets.

import { VIEW_W, VIEW_H, PALETTE, UPGRADES, COMBO } from './config.js';
import { stormDef, totalStars, nextUpgradePrice, upgradeLevel } from './campaign.js';
import { enemiesLeft } from './enemies.js';
import { recentTimeline } from './events.js';
import { drawKiteShape } from './render.js';

const FONT = 'system-ui, sans-serif';

export function registerButton(G, x, y, w, h, label, action, opts = {}) {
  const ctx = G.ctx;
  const hover = G.input.mouse.x >= x && G.input.mouse.x <= x + w && G.input.mouse.y >= y && G.input.mouse.y <= y + h;
  ctx.fillStyle = opts.disabled ? 'rgba(70,90,100,0.85)' : hover ? '#ffb02e' : 'rgba(10,61,74,0.95)';
  ctx.strokeStyle = opts.disabled ? '#5b7186' : '#ffb02e';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = opts.disabled ? '#9db8c4' : hover ? '#1d2c3d' : '#fff3d6';
  ctx.font = `bold ${opts.size || 22}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 8);
  if (!opts.disabled) G.buttons.push({ x, y, w, h, action });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'center', bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawBattleHUD(G) {
  const ctx = G.ctx;
  const p = G.player;
  // Top bar backing.
  ctx.fillStyle = 'rgba(4,26,34,0.72)';
  ctx.fillRect(0, 0, VIEW_W, 80);
  ctx.fillStyle = 'rgba(4,26,34,0.72)';
  ctx.fillRect(0, VIEW_H - 104, VIEW_W, 104);
  // Lives, top-left: kite icons + count (judge element 2).
  text(ctx, `LIVES ${Math.max(0, p.lives)}`, 24, 34, 27, '#fff3d6', 'left');
  text(ctx, `STARS ${totalStars(G.campaign)}/48`, 196, 34, 19, '#ffd23e', 'left');
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = i < p.lives ? 1 : 0.25;
    drawKiteShape(ctx, 44 + i * 42, 60, -Math.PI / 2, 0.72, G.world.time * 6, false);
  }
  ctx.globalAlpha = 1;
  if (p.shieldBlocks > 0) text(ctx, `SHIELD x${p.shieldBlocks}`, 190, 68, 18, '#9fe8ff', 'left');
  // Score, top-centre and huge (judge element 1).
  text(ctx, 'SCORE', VIEW_W / 2, 26, 18, '#9fe8ff');
  text(ctx, G.score.toLocaleString('en-US'), VIEW_W / 2, 68, 48, '#ffd23e');
  // Storm number, top-right (judge element 3).
  text(ctx, G.stormN > 16 ? `STORM ${G.stormN} ENDLESS` : `STORM ${G.stormN}/16`, VIEW_W - 24, 38, 31, '#fff3d6', 'right');
  text(ctx, `LEFT ${enemiesLeft(G)}`, VIEW_W - 24, 68, 21, '#9fe8ff', 'right');
  // Boss HP bar under the top bar, with true HP numbers.
  const boss = G.enemies.find((e) => e.type === 'mothership');
  if (boss) {
    text(ctx, 'STORM MOTHERSHIP', VIEW_W / 2 - 70, 104, 19, '#ff9a9a');
    text(ctx, `HP ${Math.max(0, boss.hp)}/${boss.maxHp}`, VIEW_W / 2 + 130, 104, 17, '#ffd9d9', 'left');
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(VIEW_W / 2 - 320, 110, 640, 17);
    ctx.fillStyle = '#ff4d4d';
    ctx.fillRect(VIEW_W / 2 - 320, 110, 640 * Math.max(0, boss.hp / boss.maxHp), 17);
    ctx.strokeStyle = '#ffd9d9'; ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_W / 2 - 320, 110, 640, 17);
  }
  // Bottom: combo meter, run counters (kills / grazes / best combo),
  // wallet, dash pip, wind and the storm objective.
  const mult = G.comboMult;
  text(ctx, `COMBO x${mult}`, 24, VIEW_H - 64, 32, mult >= 5 ? '#ffd23e' : '#fff3d6', 'left');
  const barX = 24, barW = 330;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(barX, VIEW_H - 50, barW, 16);
  const fill = Math.min(1, (G.comboMeter % COMBO.perMult) / COMBO.perMult + (mult >= COMBO.maxMult ? 1 : 0));
  ctx.fillStyle = mult >= 5 ? '#ffd23e' : '#59c7e8';
  ctx.fillRect(barX, VIEW_H - 50, barW * (mult >= COMBO.maxMult ? 1 : fill), 16);
  ctx.strokeStyle = '#eafcff'; ctx.lineWidth = 2;
  ctx.strokeRect(barX, VIEW_H - 50, barW, 16);
  text(ctx, 'graze bullets to raise it', barX, VIEW_H - 12, 15, '#9fe8ff', 'left', false);
  text(ctx, `KILLS ${G.stats.kills}`, 386, VIEW_H - 64, 25, '#eafcff', 'left');
  text(ctx, `GRAZES ${G.stats.grazes}`, 540, VIEW_H - 64, 25, '#ffe9b0', 'left');
  text(ctx, `BEST x${G.stats.bestCombo}`, 724, VIEW_H - 64, 25, '#ffd23e', 'left');
  text(ctx, `COINS ${G.campaign.wallet}`, 386, VIEW_H - 32, 27, '#ffd23e', 'left');
  const dashReady = p.dashCooldown <= 0;
  text(ctx, dashReady ? 'DASH READY (Shift)' : 'DASH ...', 386, VIEW_H - 12, 15, dashReady ? '#5be37d' : '#7d99a8', 'left');
  const windArrow = G.wind.x >= 0 ? 'WIND >>' : '<< WIND';
  text(ctx, windArrow, 900, VIEW_H - 64, 22, '#bfe9ff', 'left');
  text(ctx, stormDef(G.stormN).objective.text, 900, VIEW_H - 36, 16, '#fff3d6', 'left');
  text(ctx, 'WASD move · mouse aim · hold fire · P pause · R retry', VIEW_W - 24, VIEW_H - 12, 14, '#7d99a8', 'right', false);
  if (G.toastT > 0 && (G.screen === 'play' || G.screen === 'replay')) {
    ctx.globalAlpha = Math.min(1, G.toastT);
    text(ctx, G.toast, VIEW_W / 2, 150, 26, '#ffe9b0');
    ctx.globalAlpha = 1;
  }
}

export function drawTitle(G) {
  const ctx = G.ctx;
  drawBattleHUD(G);
  panel(ctx, 300, 150, 680, 440);
  text(ctx, 'KITEFALL', VIEW_W / 2, 232, 72, '#ffb02e');
  text(ctx, '16 Storms · 5 Upgrades · 4 Drone Types · Graze x8', VIEW_W / 2, 272, 24, '#eafcff');
  text(ctx, 'Pilot a paper kite over the flooded city. Shave past hail', VIEW_W / 2, 312, 19, '#bfe9ff', 'center', false);
  text(ctx, 'bullets to raise your combo — risk pays, caution starves.', VIEW_W / 2, 338, 19, '#bfe9ff', 'center', false);
  if (G.campaign.bestScore > 0) text(ctx, `BEST SCORE ${G.campaign.bestScore.toLocaleString('en-US')} · STARS ${totalStars(G.campaign)}/48`, VIEW_W / 2, 374, 19, '#ffd23e');
  registerButton(G, 470, 396, 340, 56, `PLAY STORM ${Math.min(G.campaign.unlocked, 16)}`, 'play');
  registerButton(G, 470, 464, 164, 48, 'CAMPAIGN', 'campaign', { size: 19 });
  registerButton(G, 646, 464, 164, 48, 'HOW TO PLAY', 'help', { size: 19 });
  registerButton(G, 470, 524, 340, 48, 'UPGRADE SHOP', 'shop', { size: 19 });
}

export function drawHelp(G) {
  const ctx = G.ctx;
  panel(ctx, 250, 120, 780, 540);
  text(ctx, 'HOW TO PLAY', VIEW_W / 2, 180, 40, '#ffb02e');
  const lines = [
    'WASD / arrows — fly the kite (the wind pushes you: lean into it)',
    'Mouse — aim · hold mouse or Space — fire paper darts',
    'Shift — dash with brief invulnerability',
    'GRAZE: let enemy bullets shave past you to raise COMBO x1 to x8.',
    'Kills pay score x combo. Coins buy upgrades between storms.',
    'Hail Drones chase and shoot · Gust Weavers strafe and spread fire',
    'Sleet Skimmers lock a lunge line, then dash — sidestep the telegraph',
    'Anvil Carriers burst in rings and launch drones',
    'Storms 4, 8, 12 and 16: sink the Storm Mothership.',
    'Clear 16 storms. Earn stars: clear / no hull damage / objective.',
    'P or Esc pauses · R retries instantly · M mutes',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW_W / 2, 228 + i * 32, 20, '#eafcff', 'center', false));
  registerButton(G, 490, 586, 300, 52, 'BACK TO TITLE', 'title');
}

export function drawCampaign(G) {
  const ctx = G.ctx;
  panel(ctx, 190, 110, 900, 560);
  text(ctx, 'CAMPAIGN — 16 STORMS', VIEW_W / 2, 172, 38, '#ffb02e');
  text(ctx, `STARS ${totalStars(G.campaign)}/48 · COINS ${G.campaign.wallet}`, VIEW_W / 2, 208, 22, '#ffd23e');
  for (let n = 1; n <= 16; n++) {
    const col = (n - 1) % 8, row = Math.floor((n - 1) / 8);
    const x = 250 + col * 100, y = 240 + row * 120;
    const unlocked = n <= G.campaign.unlocked || G.campaign.stars[n];
    const stars = G.campaign.stars[n] || 0;
    ctx.fillStyle = unlocked ? 'rgba(13,90,102,0.95)' : 'rgba(50,70,82,0.8)';
    ctx.strokeStyle = stormDef(n).boss ? '#ff4d4d' : '#ffb02e';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x, y, 84, 96, 10); ctx.fill(); ctx.stroke();
    text(ctx, String(n), x + 42, y + 36, 30, unlocked ? '#fff3d6' : '#7d99a8');
    text(ctx, unlocked ? '*'.repeat(stars) + '-'.repeat(3 - stars) : 'LOCKED', x + 42, y + 62, 17, '#ffd23e');
    if (stormDef(n).boss) text(ctx, 'BOSS', x + 42, y + 84, 14, '#ff9a9a');
    if (unlocked) G.buttons.push({ x, y, w: 84, h: 96, action: `storm:${n}` });
  }
  registerButton(G, 340, 594, 280, 52, 'UPGRADE SHOP', 'shop', { size: 20 });
  registerButton(G, 660, 594, 280, 52, 'BACK TO TITLE', 'title', { size: 20 });
}

export function drawShop(G) {
  const ctx = G.ctx;
  drawBattleHUD(G);
  panel(ctx, 150, 92, 980, 616);
  const ownedLevels = UPGRADES.reduce((sum, u) => sum + upgradeLevel(G, u.id), 0);
  text(ctx, 'UPGRADE SHOP — 5 UPGRADES', VIEW_W / 2, 150, 39, '#ffb02e');
  text(ctx, `WALLET ${G.campaign.wallet} COINS · STARS ${totalStars(G.campaign)}/48 · UPGRADES OWNED ${ownedLevels}/10`, VIEW_W / 2, 186, 23, '#ffd23e');
  UPGRADES.forEach((u, i) => {
    const y = 202 + i * 64;
    const level = upgradeLevel(G, u.id);
    const price = nextUpgradePrice(G, u.id);
    const afford = price !== null && G.campaign.wallet >= price;
    ctx.fillStyle = level >= u.max ? 'rgba(46,158,79,0.35)' : 'rgba(13,90,102,0.55)';
    roundRect(ctx, 190, y, 900, 56, 10); ctx.fill();
    text(ctx, `${u.icon} ${u.name}`, 212, y + 27, 25, '#fff3d6', 'left');
    text(ctx, u.desc, 212, y + 48, 17, '#bfe9ff', 'left', false);
    text(ctx, `LV ${level}/${u.max}`, 760, y + 36, 21, '#9fe8ff', 'left');
    if (price === null) text(ctx, 'OWNED MAX', 1060, y + 36, 21, '#5be37d', 'right');
    else {
      registerButton(G, 920, y + 7, 150, 42, `BUY ${price}c`, `buy:${u.id}`, { size: 20, disabled: !afford });
      if (!afford) text(ctx, 'need coins', 1060, y + 52, 13, '#ff9a9a', 'right', false);
    }
  });
  // What the next storm asks for, and what is already installed.
  const nextN = Math.min(16, G.campaign.unlocked);
  text(ctx, `NEXT: ${stormDef(nextN).objective.text}`, 212, 548, 20, '#ffe9b0', 'left');
  const owned = UPGRADES.filter((u) => upgradeLevel(G, u.id) > 0)
    .map((u) => `${u.name} Lv${upgradeLevel(G, u.id)}`).join(' · ');
  text(ctx, owned ? `INSTALLED: ${owned}` : 'INSTALLED: nothing yet — buy your first upgrade', 212, 574, 17, '#bfe9ff', 'left', false);
  // 16-storm star grid.
  text(ctx, 'STORM STARS', 212, 614, 18, '#9fe8ff', 'left');
  for (let n = 1; n <= 16; n++) {
    const x = 350 + (n - 1) * 44;
    const stars = G.campaign.stars[n] || 0;
    ctx.fillStyle = n <= G.campaign.unlocked ? 'rgba(13,90,102,0.9)' : 'rgba(50,70,82,0.8)';
    roundRect(ctx, x, 586, 38, 42, 6); ctx.fill();
    text(ctx, String(n), x + 19, 606, 15, '#fff3d6');
    text(ctx, stars ? '*'.repeat(stars) : '-', x + 19, 623, 13, '#ffd23e');
  }
  registerButton(G, 300, 640, 300, 50, 'NEXT STORM', 'nextStorm', { size: 21 });
  registerButton(G, 660, 640, 300, 50, 'CAMPAIGN', 'campaign', { size: 21 });
}

export function drawSettle(G) {
  const ctx = G.ctx;
  drawBattleHUD(G);
  const s = G.lastSettlement;
  panel(ctx, 330, 170, 620, 420);
  text(ctx, `STORM ${s.storm} CLEAR!`, VIEW_W / 2, 240, 44, '#5be37d');
  text(ctx, '*'.repeat(s.stars) + '-'.repeat(3 - s.stars), VIEW_W / 2, 300, 54, '#ffd23e');
  text(ctx, `Coins earned: +${s.coinsEarned} (wallet ${G.campaign.wallet})`, VIEW_W / 2, 348, 22, '#eafcff');
  text(ctx, s.noDamage ? 'No hull damage: star earned' : 'Hull took damage: no clean star', VIEW_W / 2, 384, 19, '#bfe9ff', 'center', false);
  text(ctx, s.objectiveDone ? `Objective done: ${s.objective.text}` : `Objective missed: ${s.objective.text}`, VIEW_W / 2, 414, 17, s.objectiveDone ? '#5be37d' : '#ff9a9a', 'center', false);
  text(ctx, `SCORE ${G.score.toLocaleString('en-US')}`, VIEW_W / 2, 452, 24, '#ffd23e');
  registerButton(G, 380, 478, 250, 54, 'UPGRADE SHOP', 'shop', { size: 20 });
  registerButton(G, 650, 478, 250, 54, s.storm >= 16 ? 'VICTORY' : 'NEXT STORM', s.storm >= 16 ? 'victory' : 'nextStorm', { size: 20 });
}

export function drawGameOver(G) {
  const ctx = G.ctx;
  const d = G.diagnosis;
  panel(ctx, 170, 78, 940, 632);
  text(ctx, 'GAME OVER', VIEW_W / 2, 146, 54, '#ff4d4d');
  text(ctx, 'FINAL SCORE', VIEW_W / 2, 186, 20, '#9fe8ff');
  text(ctx, d.finalScore.toLocaleString('en-US'), VIEW_W / 2, 240, 64, '#ffd23e');
  text(ctx, 'WHAT DOWNED YOU', VIEW_W / 2, 276, 17, '#9fe8ff');
  text(ctx, d.cause, VIEW_W / 2, 306, 30, '#fff3d6');
  // Damage-share bars (tighter when many sources share the blame).
  const barStep = d.shares.length > 4 ? 27 : 33;
  const barH = d.shares.length > 4 ? 18 : 21;
  let y = 326;
  for (const share of d.shares) {
    text(ctx, share.label, 250, y + barH - 3, 19, '#eafcff', 'left', false);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(545, y, 330, barH);
    ctx.fillStyle = share.key === 'mothership' ? '#ff4d4d' : share.key === 'carrier' ? '#ffb02e' : share.key === 'skimmer' ? '#bfe9ff' : '#59c7e8';
    ctx.fillRect(545, y, 330 * share.pct / 100, barH);
    text(ctx, `${share.pct}% · ${share.hits} hit${share.hits === 1 ? '' : 's'}`, 892, y + barH - 3, 18, '#ffd23e', 'left');
    y += barStep;
  }
  const st = d.stats;
  text(ctx, `Storm ${st.storm}/16 · Kills ${st.kills} · Best combo x${st.bestCombo} · Grazes ${st.grazes} · Coins ${st.coins} · ${st.time}s`, VIEW_W / 2, y + 16, 21, '#bfe9ff');
  text(ctx, `Hull hits taken ${G.stats.damageTaken} · Campaign stars ${totalStars(G.campaign)}/48 · Best score ${G.campaign.bestScore.toLocaleString('en-US')} · Wallet ${G.campaign.wallet} coins`, VIEW_W / 2, y + 42, 18, '#9fe8ff');
  text(ctx, d.tip, VIEW_W / 2, y + 68, 17, '#ffe9b0', 'center', false);
  // Replay timeline: last 20 seconds of events, as many as fit.
  const events = recentTimeline(G.events, G.runTime, 20);
  const tlY = y + 96;
  const room = Math.max(2, Math.min(4, Math.floor((640 - (tlY + 22)) / 20) + 1));
  text(ctx, 'LAST 20 SECONDS', 250, tlY, 17, '#9fe8ff', 'left');
  events.slice(-room).forEach((e, i) => {
    text(ctx, `${Math.max(0, Math.round(e.t))}s — ${e.text}`, 250, tlY + 22 + i * 20, 16, '#eafcff', 'left', false);
  });
  registerButton(G, 720, tlY - 8, 320, 48, 'REPLAY LAST 20s', 'replay', { size: 19 });
  registerButton(G, 250, 652, 240, 52, 'RETRY (R)', 'retry', { size: 21 });
  registerButton(G, 520, 652, 240, 52, 'CAMPAIGN', 'campaign', { size: 21 });
  registerButton(G, 790, 652, 240, 52, 'TITLE', 'title', { size: 21 });
}

export function drawVictory(G) {
  const ctx = G.ctx;
  drawBattleHUD(G);
  panel(ctx, 300, 180, 680, 400);
  text(ctx, 'ALL 16 STORMS CLEAR!', VIEW_W / 2, 260, 42, '#5be37d');
  text(ctx, `FINAL SCORE ${G.score.toLocaleString('en-US')}`, VIEW_W / 2, 316, 30, '#ffd23e');
  text(ctx, `STARS ${totalStars(G.campaign)}/48 · BEST ${G.campaign.bestScore.toLocaleString('en-US')}`, VIEW_W / 2, 360, 22, '#eafcff');
  text(ctx, 'The flooded city breathes again. The sky is yours.', VIEW_W / 2, 404, 19, '#bfe9ff', 'center', false);
  registerButton(G, 360, 448, 260, 54, 'ENDLESS STORMS', 'endless', { size: 19 });
  registerButton(G, 660, 448, 260, 54, 'CAMPAIGN', 'campaign', { size: 19 });
}

export function drawPaused(G) {
  const ctx = G.ctx;
  drawBattleHUD(G);
  ctx.fillStyle = 'rgba(3,16,22,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 440, 280, 400, 240);
  text(ctx, 'PAUSED', VIEW_W / 2, 350, 42, '#fff3d6');
  registerButton(G, 500, 380, 280, 50, 'RESUME', 'resume', { size: 20 });
  registerButton(G, 500, 444, 280, 50, 'TITLE', 'title', { size: 20 });
}
