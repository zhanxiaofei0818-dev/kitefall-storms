// events.js — the run's memory: damage log for the "What downed you"
// diagnosis, the last-20-seconds event timeline, and ghost snapshots the
// replay button plays back on the arena.

import { DAMAGE_SOURCES, ENEMIES } from './config.js';

export function createEventLog() {
  return {
    damage: { drone: 0, weaver: 0, skimmer: 0, carrier: 0, mothership: 0, collision: 0 },
    lastSource: null, lastKiller: null,
    timeline: [], snapshots: [], snapTimer: 0,
  };
}

export function logEvent(log, t, kind, text) {
  log.timeline.push({ t, kind, text });
  while (log.timeline.length > 40) log.timeline.shift();
}

export function recordDamage(log, t, source, killerType) {
  if (log.damage[source] !== undefined) log.damage[source] += 1;
  log.lastSource = source;
  if (killerType) log.lastKiller = killerType;
  logEvent(log, t, 'hit', `Hull hit — ${DAMAGE_SOURCES[source] || source}`);
}

export function recentTimeline(log, now, windowSeconds) {
  return log.timeline.filter((e) => now - e.t <= windowSeconds).slice(-8);
}

export function takeSnapshot(log, G) {
  log.snapshots.push({
    t: G.runTime, px: G.player.x, py: G.player.y, lives: G.player.lives,
    score: G.score, mult: G.comboMult,
    foes: G.enemies.slice(0, 14).map((e) => ({ type: e.type, x: Math.round(e.x), y: Math.round(e.y) })),
    shots: G.enemyBullets.slice(0, 40).map((b) => ({ x: Math.round(b.x), y: Math.round(b.y) })),
  });
  const cutoff = G.runTime - 20;
  while (log.snapshots.length && log.snapshots[0].t < cutoff) log.snapshots.shift();
}

export function buildDiagnosis(G) {
  const log = G.events;
  const total = Object.values(log.damage).reduce((a, b) => a + b, 0) || 1;
  const shares = Object.keys(DAMAGE_SOURCES).map((key) => ({
    key, label: DAMAGE_SOURCES[key], hits: log.damage[key], pct: Math.round(log.damage[key] / total * 100),
  })).filter((s) => s.hits > 0).sort((a, b) => b.hits - a.hits);
  const killerName = log.lastKiller ? ENEMIES[log.lastKiller].name : 'the storm';
  const tips = {
    drone: 'Tip: hail drones aim where you are — keep drifting sideways and dash through their volley.',
    weaver: 'Tip: weaver spread fans wide — slip between the outer shots to graze, never sit in the centre.',
    skimmer: 'Tip: skimmers lock their lunge line before they dash — sidestep the telegraph, then punish the rest.',
    carrier: 'Tip: carriers burst in rings — stay mid-range, kill the drones they spawn first.',
    mothership: 'Tip: the mothership alternates rings and aimed fans — dash on the ring, weave on the fan.',
    collision: 'Tip: most collisions happen while chasing coins — let Magnet Coins do the fetching.',
  };
  return {
    cause: `Downed by a ${killerName}`,
    killerType: log.lastKiller,
    shares,
    tip: tips[log.lastSource] || tips.drone,
    finalScore: G.score,
    stats: {
      storm: G.stormN, kills: G.stats.kills, bestCombo: G.stats.bestCombo,
      grazes: G.stats.grazes, coins: G.stats.coinsCollected, time: Math.round(G.runTime),
    },
  };
}
