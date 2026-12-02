// config.js — every tuning number for KITEFALL in one place: arena size,
// kite handling, enemy stats, storm table shape, shop prices and colours.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const ARENA = { x: 28, y: 86, w: 1224, h: 596 };

export const PALETTE = {
  skyTop: '#0a3d4a', skyMid: '#0d5a66', skyLow: '#12707a',
  cityFar: '#0a2e3d', cityNear: '#06222e', flood: '#0e4d5c',
  kiteAmber: '#ffb02e', kiteRed: '#e8442e', kitePaper: '#fff3d6',
  hail: '#eaf7ff', hailCore: '#59c7e8', weaver: '#c9a7ff', weaverDark: '#7a4fd0',
  skimmer: '#bfe9ff', skimmerDark: '#2e7fb8',
  carrier: '#5b7186', carrierDark: '#33475c', mothership: '#42566b',
  gold: '#ffd23e', danger: '#ff4d4d', good: '#5be37d', ink: '#eafcff',
  panel: 'rgba(4,26,34,0.88)', panelEdge: '#ffb02e',
};

export const PLAYER = {
  radius: 15, speed: 330, accel: 2400, friction: 6.5,
  fireRate: 0.16, dartSpeed: 720, dartDamage: 1,
  dashSpeed: 980, dashTime: 0.16, dashCooldown: 1.4, dashIframes: 0.22,
  hitIframes: 1.4, maxLives: 3, grazeRadius: 46, hitRadius: 13,
};

export const COMBO = {
  maxMult: 8, perMult: 14, grazeGain: 13, killGain: 5,
  decayDelay: 1.1, decayRate: 11, grazeScore: 25,
};

export const ENEMIES = {
  drone: { hp: 3, radius: 19, speed: 128, score: 100, coins: 2, fireEvery: 2.1, bulletSpeed: 235, name: 'Hail Drone' },
  weaver: { hp: 5, radius: 21, speed: 96, score: 150, coins: 3, fireEvery: 2.6, bulletSpeed: 215, name: 'Gust Weaver' },
  skimmer: { hp: 4, radius: 17, speed: 152, score: 200, coins: 3, fireEvery: 999, bulletSpeed: 330, name: 'Sleet Skimmer' },
  carrier: { hp: 26, radius: 46, speed: 42, score: 400, coins: 8, fireEvery: 3.1, bulletSpeed: 185, name: 'Anvil Carrier' },
  mothership: { hp: 220, radius: 118, speed: 30, score: 2500, coins: 40, fireEvery: 1.7, bulletSpeed: 205, name: 'Storm Mothership' },
};

export const SKIMMER = {
  stalkRange: 350, windupTime: 0.55, lungeSpeed: 545, lungeTime: 0.62, restTime: 1.5,
};

export const DAMAGE_SOURCES = {
  drone: 'Hail drone shots', weaver: 'Gust weaver spread',
  skimmer: 'Sleet skimmer lunges',
  carrier: 'Anvil carrier bursts', mothership: 'Mothership barrage',
  collision: 'Mid-air collision',
};

export const UPGRADES = [
  { id: 'twin', name: 'Twin Darts', icon: '>>', max: 2, prices: [30, 70], desc: 'Fire a second paper dart. Lv2: faster darts.' },
  { id: 'magnet', name: 'Magnet Coins', icon: 'U', max: 2, prices: [25, 60], desc: 'Coins drift to your kite. Lv2: wider pull.' },
  { id: 'wing', name: 'Wing Kite', icon: 'W', max: 2, prices: [45, 90], desc: 'A small wing kite shoots beside you. Lv2: faster wing fire.' },
  { id: 'shield', name: 'Storm Shield', icon: 'O', max: 2, prices: [40, 85], desc: 'Blocks one hit per storm. Lv2: two blocks.' },
  { id: 'sails', name: 'Combo Sails', icon: 'x8', max: 2, prices: [35, 75], desc: 'Combo decays slower. Lv2: grazes pay double combo.' },
];

export function buildStormTable() {
  const storms = [];
  for (let n = 1; n <= 16; n++) {
    const boss = n % 4 === 0;
    const quota = boss ? 10 + n : 8 + n * 2;
    storms.push({
      n, boss, quota,
      maxOnScreen: Math.min(5 + Math.ceil(n / 2), 12),
      spawnEvery: Math.max(0.55, 1.5 - n * 0.05),
      weaverShare: n < 3 ? 0 : Math.min(0.12 + n * 0.02, 0.38),
      skimmerShare: n < 2 ? 0 : Math.min(0.08 + n * 0.012, 0.24),
      carrierShare: n < 5 ? 0 : Math.min(0.05 + n * 0.008, 0.16),
      wind: 14 + n * 4, windDir: (n % 2 === 0 ? -1 : 1),
      gust: 18 + n * 5,
      objective: objectiveFor(n, boss),
    });
  }
  return storms;
}

function objectiveFor(n, boss) {
  if (boss) return { kind: 'boss', text: `Storm ${n}: Sink the Storm Mothership` };
  const kinds = [
    { kind: 'nodamage', text: `Storm ${n}: Clear it with no hull damage` },
    { kind: 'combo', text: `Storm ${n}: Reach combo x5` },
    { kind: 'grazes', text: `Storm ${n}: Graze 10 bullets and survive` },
    { kind: 'coins', text: `Storm ${n}: Collect 8 coins` },
  ];
  return kinds[(n - 1) % kinds.length];
}

export const STORMS = buildStormTable();
export const SAVE_KEY = 'kitefall-save-v1';
