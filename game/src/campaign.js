// campaign.js — the 16-storm campaign layer: storm objectives, star
// settlement, the gold wallet, the 5-upgrade shop and the localStorage save.

import { STORMS, UPGRADES, SAVE_KEY } from './config.js';

export function createCampaign() {
  return {
    unlocked: 1, stars: {}, wallet: 0,
    upgrades: { twin: 0, magnet: 0, wing: 0, shield: 0, sails: 0 },
    bestScore: 0, won: false,
  };
}

export function loadCampaign() {
  const fresh = createCampaign();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const data = JSON.parse(raw);
    return {
      unlocked: Math.min(16, Math.max(1, data.unlocked || 1)),
      stars: data.stars || {},
      wallet: Math.max(0, data.wallet || 0),
      upgrades: { ...fresh.upgrades, ...(data.upgrades || {}) },
      bestScore: data.bestScore || 0,
      won: !!data.won,
    };
  } catch { return fresh; }
}

export function saveCampaign(G) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      unlocked: G.campaign.unlocked, stars: G.campaign.stars,
      wallet: G.campaign.wallet, upgrades: G.campaign.upgrades,
      bestScore: G.campaign.bestScore, won: G.campaign.won,
    }));
  } catch { /* storage unavailable: the run still plays */ }
}

export function upgradeLevel(G, id) { return G.campaign.upgrades[id] || 0; }

export function nextUpgradePrice(G, id) {
  const def = UPGRADES.find((u) => u.id === id);
  const level = upgradeLevel(G, id);
  if (!def || level >= def.max) return null;
  return def.prices[level];
}

export function buyUpgrade(G, id) {
  const price = nextUpgradePrice(G, id);
  if (price === null || G.campaign.wallet < price) return false;
  G.campaign.wallet -= price;
  G.campaign.upgrades[id] += 1;
  saveCampaign(G);
  return true;
}

export function stormDef(n) { return STORMS[Math.min(16, Math.max(1, n)) - 1]; }

export function objectiveMet(G) {
  const def = stormDef(G.stormN);
  const run = G.stormRun;
  switch (def.objective.kind) {
    case 'boss': return run.bossKilled;
    case 'nodamage': return run.hullHits === 0;
    case 'combo': return run.bestCombo >= 5;
    case 'grazes': return run.grazes >= 10;
    case 'coins': return run.coins >= 8;
    default: return false;
  }
}

export function settleStorm(G) {
  const n = G.stormN;
  const run = G.stormRun;
  let stars = 1;
  if (run.hullHits === 0) stars += 1;
  if (objectiveMet(G)) stars += 1;
  const coinsEarned = run.coins + stars * 4 + (stormDef(n).boss ? 15 : 0);
  G.campaign.wallet += coinsEarned;
  const prev = G.campaign.stars[n] || 0;
  G.campaign.stars[n] = Math.max(prev, stars);
  if (n >= G.campaign.unlocked && n < 16) G.campaign.unlocked = n + 1;
  if (n === 16) G.campaign.won = true;
  if (G.score > G.campaign.bestScore) G.campaign.bestScore = G.score;
  saveCampaign(G);
  return { storm: n, stars, coinsEarned, objective: stormDef(n).objective, objectiveDone: objectiveMet(G), noDamage: run.hullHits === 0 };
}

export function totalStars(campaign) {
  return Object.values(campaign.stars).reduce((a, b) => a + b, 0);
}
