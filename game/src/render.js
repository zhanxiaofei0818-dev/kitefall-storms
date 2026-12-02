// render.js — all procedural canvas art: storm sky, flooded city, rain,
// the paper kite, hail drones, carriers, the mothership and every effect.
// No images are loaded; bold shapes stay readable shrunk to 768x480.

import { VIEW_W, VIEW_H, ARENA, PALETTE } from './config.js';
import { upgradeLevel } from './campaign.js';

export function drawScene(G) {
  const ctx = G.ctx;
  drawSky(ctx, G);
  drawCity(ctx, G);
  drawArenaFrame(ctx);
  if (!G.replay.active) {
    drawPickups(ctx, G);
    for (const e of G.enemies) drawEnemy(ctx, e, G);
    drawEnemyBullets(ctx, G);
    drawDarts(ctx, G);
  }
  if (G.replay.active) drawReplayGhost(ctx, G);
  else if (G.player.alive) drawKite(ctx, G);
  drawParticles(ctx, G);
  drawFloaters(ctx, G);
  drawWeather(ctx, G);
  if (G.player.hurtFlash > 0.05) drawHurtVignette(ctx, G.player.hurtFlash);
}

function drawSky(ctx, G) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Storm clouds rolling over the city.
  ctx.fillStyle = '#dff6ff';
  for (const c of G.world.clouds) {
    ctx.globalAlpha = c.alpha;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.w / 2, c.w / 7, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + c.w / 4, c.y + 10, c.w / 3, c.w / 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Lightning: a brief sky flash with a jagged bolt, roughly every 17s.
  const pulse = Math.pow(Math.max(0, Math.sin(G.world.time * 0.37)), 24) * 1.6;
  if (pulse > 0.04) {
    ctx.fillStyle = `rgba(210,240,255,${Math.min(0.3, pulse * 0.2)})`;
    ctx.fillRect(0, 0, VIEW_W, 340);
    const boltX = 180 + ((Math.floor(G.world.time * 2.7) * 331) % 900);
    ctx.strokeStyle = `rgba(240,252,255,${Math.min(0.95, pulse * 0.7)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(boltX, 92);
    for (let i = 1; i <= 6; i++) {
      ctx.lineTo(boltX + Math.sin(i * 2.3 + boltX) * 26, 92 + i * 44);
    }
    ctx.stroke();
  }
}

function windowLit(b, col, row) {
  // Deterministic per-window hash: the same windows stay lit every frame.
  const h = Math.abs(Math.floor(b.x) * 7 + col * 131 + row * 197 + Math.floor(b.lit * 997)) % 9;
  return h < 4;
}

function drawBuildingWindows(ctx, b, baseY, cellW, cellH, winW, winH, alpha) {
  const cols = Math.max(1, Math.floor((b.w - 10) / cellW));
  const rows = Math.max(1, Math.floor((b.h - 14) / cellH));
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (!windowLit(b, c, r)) continue;
      ctx.fillStyle = `rgba(255,210,62,${alpha})`;
      ctx.fillRect(b.x + 6 + c * cellW, baseY - b.h + 8 + r * cellH, winW, winH);
    }
  }
}

function drawCity(ctx, G) {
  const baseY = VIEW_H - 58;
  for (const b of G.world.far) {
    ctx.fillStyle = PALETTE.cityFar;
    ctx.fillRect(b.x, baseY - b.h, b.w, b.h);
    drawBuildingWindows(ctx, b, baseY, 15, 20, 5, 7, 0.45);
    if (b.lit > 0.72) {
      ctx.strokeStyle = PALETTE.cityFar;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w / 2, baseY - b.h);
      ctx.lineTo(b.x + b.w / 2, baseY - b.h - 22);
      ctx.stroke();
      if (Math.sin(G.world.time * 2 + b.x) > 0) {
        ctx.fillStyle = '#ff4d4d';
        ctx.beginPath(); ctx.arc(b.x + b.w / 2, baseY - b.h - 24, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  for (const b of G.world.near) {
    ctx.fillStyle = PALETTE.cityNear;
    ctx.fillRect(b.x, baseY - b.h, b.w, b.h);
    drawBuildingWindows(ctx, b, baseY, 17, 22, 6, 8, 0.7);
  }
  // Flood water at the city's feet, with ripples and window glints.
  ctx.fillStyle = PALETTE.flood;
  ctx.fillRect(0, baseY, VIEW_W, VIEW_H - baseY);
  ctx.fillStyle = 'rgba(255,210,62,0.28)';
  for (const b of G.world.near) {
    if (b.lit > 0.45) ctx.fillRect(b.x + b.w * 0.3, baseY + 8, b.w * 0.22, 3);
  }
  ctx.strokeStyle = 'rgba(190,240,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const rx = (i * 137 + Math.sin(G.world.time * 1.3 + i) * 14) % VIEW_W;
    ctx.beginPath();
    ctx.ellipse(rx, baseY + 16 + (i % 3) * 12, 22 + (i % 4) * 6, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawArenaFrame(ctx) {
  ctx.strokeStyle = 'rgba(234,252,255,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
}

function drawWeather(ctx, G) {
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(205,238,255,0.28)';
  ctx.beginPath();
  G.world.rain.forEach((r, i) => {
    if (i % 2) return;
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x + G.wind.x * 0.02, r.y + r.len);
  });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(225,246,255,0.5)';
  ctx.beginPath();
  G.world.rain.forEach((r, i) => {
    if (!(i % 2)) return;
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x + G.wind.x * 0.02, r.y + r.len);
  });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const s of G.world.streaks) {
    const dir = G.wind.x >= 0 ? 1 : -1;
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + dir * s.len, s.y + 4);
  }
  ctx.stroke();
}

export function drawKiteShape(ctx, x, y, angle, scale, tailPhase, ghost) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.globalAlpha = ghost ? 0.55 : 1;
  // Tail ribbons streaming behind.
  ctx.lineWidth = 3;
  for (let r = 0; r < 3; r++) {
    ctx.strokeStyle = r === 1 ? PALETTE.kiteRed : PALETTE.kiteAmber;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    for (let i = 1; i <= 4; i++) {
      ctx.lineTo(-16 - i * 9, Math.sin(tailPhase + i * 1.2 + r * 0.9) * (3 + i * 1.6) + (r - 1) * 3);
    }
    ctx.stroke();
  }
  // Diamond paper body: nose toward aim.
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(0, 15); ctx.lineTo(-19, 0); ctx.lineTo(0, -15);
  ctx.closePath();
  ctx.fillStyle = PALETTE.kiteAmber;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#7a2d12';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(-19, 0);
  ctx.moveTo(0, 15); ctx.lineTo(0, -15);
  ctx.strokeStyle = PALETTE.kiteRed;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(2, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.kitePaper;
  ctx.fill();
  ctx.restore();
}

function drawKite(ctx, G) {
  const p = G.player;
  const blink = p.invuln > 0 && p.dashTimer <= 0 && Math.floor(G.world.time * 14) % 2 === 0;
  if (!blink) drawKiteShape(ctx, p.x, p.y, p.angle, 1.48, p.tailPhase, false);
  // Wing kite companion.
  if (upgradeLevel(G, 'wing') > 0) {
    drawKiteShape(ctx, p.x - 48, p.y + 34 + Math.sin(p.tailPhase * 1.4) * 4, p.angle, 0.7, p.tailPhase + 2, false);
  }
  // Shield ring.
  if (p.shieldBlocks > 0) {
    ctx.strokeStyle = 'rgba(159,232,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30 + Math.sin(G.world.time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Aim guide: short dotted line toward the mouse.
  ctx.strokeStyle = 'rgba(255,243,214,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.angle) * 30, p.y + Math.sin(p.angle) * 30);
  ctx.lineTo(p.x + Math.cos(p.angle) * 74, p.y + Math.sin(p.angle) * 74);
  ctx.stroke();
  ctx.setLineDash([]);
  // Graze ring hint when combo is hot.
  if (G.comboMult >= 3) {
    ctx.strokeStyle = 'rgba(255,210,62,0.35)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 46, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawEnemy(ctx, e, G) {
  // Skimmer telegraph: the locked lunge line, drawn under the hull.
  if (e.type === 'skimmer' && e.state === 'windup') {
    const blink = Math.floor(G.world.time * 16) % 2 === 0;
    ctx.strokeStyle = blink ? 'rgba(255,77,77,0.85)' : 'rgba(255,77,77,0.4)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(e.x + Math.cos(e.lungeAngle) * 20, e.y + Math.sin(e.lungeAngle) * 20);
    ctx.lineTo(e.x + Math.cos(e.lungeAngle) * 360, e.y + Math.sin(e.lungeAngle) * 360);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.hitFlash > 0.4;
  if (e.type === 'drone') {
    // Spiky hail ball with a cyan core.
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.hail;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = e.phase + e.age * 2 + i / 10 * Math.PI * 2;
      const r = i % 2 === 0 ? e.radius : e.radius * 0.62;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.hailCore;
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#123a4d';
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'weaver') {
    // Violet finned weaver with a spread fan.
    ctx.rotate(Math.atan2(e.vy, e.vx) || 0);
    ctx.scale(e.radius / 19, e.radius / 19);
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.weaver;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-6, 16); ctx.lineTo(-16, 4); ctx.lineTo(-16, -4); ctx.lineTo(-6, -16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.weaverDark;
    ctx.beginPath(); ctx.arc(4, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9ff';
    ctx.beginPath(); ctx.arc(4, 0, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'skimmer') {
    // Sleek sleet dart: ice hull, swept fins, red eye. Points along its
    // velocity — or along the locked lunge line while winding up.
    const facing = e.state === 'windup' || e.state === 'lunge' ? e.lungeAngle : (Math.atan2(e.vy, e.vx) || 0);
    ctx.rotate(facing);
    ctx.scale(e.radius / 17, e.radius / 17);
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.skimmer;
    ctx.beginPath();
    ctx.moveTo(24, 0); ctx.lineTo(2, 7); ctx.lineTo(-14, 14); ctx.lineTo(-9, 3); ctx.lineTo(-16, 0); ctx.lineTo(-9, -3); ctx.lineTo(-14, -14); ctx.lineTo(2, -7);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = PALETTE.skimmerDark; ctx.stroke();
    ctx.fillStyle = PALETTE.skimmerDark;
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-4, 4); ctx.lineTo(-4, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = e.state === 'windup' ? '#ff4d4d' : '#e8442e';
    ctx.beginPath(); ctx.arc(6, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'carrier') {
    // Slate hexagon carrier with hangar lights.
    ctx.scale(e.radius / 42, e.radius / 42);
    ctx.fillStyle = flash ? '#dfeaf2' : PALETTE.carrier;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.PI / 6;
      ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius * 0.78);
    }
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = PALETTE.carrierDark; ctx.stroke();
    ctx.fillStyle = PALETTE.carrierDark;
    ctx.fillRect(-22, -8, 44, 16);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(-16, -3, 8, 6); ctx.fillRect(8, -3, 8, 6);
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    // The mothership: a wide storm hull with a red core, scaled to its
    // radius so the boss fills the top of the arena.
    ctx.scale(e.radius / 86, e.radius / 86);
    ctx.fillStyle = flash ? '#dfeaf2' : PALETTE.mothership;
    ctx.beginPath();
    ctx.moveTo(-96, 6); ctx.lineTo(-58, -30); ctx.lineTo(58, -30); ctx.lineTo(96, 6); ctx.lineTo(60, 34); ctx.lineTo(-60, 34);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#1d2c3d'; ctx.stroke();
    ctx.fillStyle = '#2c4157';
    ctx.fillRect(-70, -12, 140, 20);
    ctx.fillStyle = PALETTE.gold;
    for (let i = -3; i <= 3; i++) ctx.fillRect(i * 18 - 3, -6, 6, 7);
    // Side turrets and hangar stripes.
    ctx.fillStyle = '#2c4157';
    ctx.beginPath(); ctx.arc(-78, 12, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(78, 12, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath(); ctx.arc(-78, 12, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(78, 12, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,210,62,0.55)';
    ctx.fillRect(-58, 26, 116, 4);
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath(); ctx.arc(0, 16, 13 + Math.sin(G.world.time * 4) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd9d9';
    ctx.beginPath(); ctx.arc(0, 16, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Name tag + mini HP for carriers; the mothership gets the big HUD bar.
  if (e.type === 'carrier') {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eafcff';
    ctx.fillText(e.type === 'carrier' ? 'ANVIL CARRIER' : 'STORM MOTHERSHIP', e.x, e.y - e.radius - 16);
    const w = e.type === 'mothership' ? 180 : 84;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 7);
    ctx.fillStyle = '#ff4d4d';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * Math.max(0, e.hp / e.maxHp), 7);
  } else if (e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(e.x - 16, e.y - e.radius - 10, 32, 5);
    ctx.fillStyle = '#5be37d';
    ctx.fillRect(e.x - 16, e.y - e.radius - 10, 32 * Math.max(0, e.hp / e.maxHp), 5);
  }
}

function drawEnemyBullets(ctx, G) {
  for (const b of G.enemyBullets) {
    // Motion streak behind the hail pellet, longer for fast skimmer shots.
    ctx.strokeStyle = 'rgba(255,77,109,0.4)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.055, b.y - b.vy * 0.055);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,77,109,0.35)';
    ctx.beginPath(); ctx.arc(b.x, b.y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0f3';
    ctx.beginPath(); ctx.arc(b.x, b.y, 2.8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawDarts(ctx, G) {
  ctx.strokeStyle = 'rgba(255,243,214,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const d of G.darts) {
    ctx.moveTo(d.x - d.vx * 0.035, d.y - d.vy * 0.035);
    ctx.lineTo(d.x, d.y);
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.kitePaper;
  ctx.strokeStyle = PALETTE.kiteRed;
  ctx.lineWidth = 1.6;
  for (const d of G.darts) {
    const a = Math.atan2(d.vy, d.vx);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(11, 0); ctx.lineTo(-8, 5); ctx.lineTo(-4.5, 0); ctx.lineTo(-8, -5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawPickups(ctx, G) {
  for (const pk of G.pickups) {
    const bobY = Math.sin(pk.bob) * 3;
    if (pk.kind === 'coin') {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(pk.x, pk.y + bobY, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a87b00'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#7a5a00';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('c', pk.x, pk.y + bobY + 4);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pk.x - 11, pk.y + bobY - 11, 22, 22);
      ctx.strokeStyle = '#2e9e4f'; ctx.lineWidth = 2.4;
      ctx.strokeRect(pk.x - 11, pk.y + bobY - 11, 22, 22);
      ctx.fillStyle = '#2e9e4f';
      ctx.fillRect(pk.x - 3, pk.y + bobY - 8, 6, 16);
      ctx.fillRect(pk.x - 8, pk.y + bobY - 3, 16, 6);
    }
  }
}

function drawParticles(ctx, G) {
  for (const pt of G.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 2.4));
    if (pt.ring) {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, G) {
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.8));
    ctx.font = `bold ${f.size}px system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(3,20,28,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHurtVignette(ctx, amount) {
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.32, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
  grad.addColorStop(0, 'rgba(255,40,40,0)');
  grad.addColorStop(1, `rgba(255,40,40,${0.42 * amount})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawReplayGhost(ctx, G) {
  const snap = G.replay.current;
  if (!snap) return;
  for (const foe of snap.foes) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = foe.type === 'mothership' ? '#ff8a8a' : '#bfe9ff';
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.type === 'mothership' ? 60 : foe.type === 'carrier' ? 30 : 15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#ff4d6d';
  for (const s of snap.shots) { ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  drawKiteShape(ctx, snap.px, snap.py, -Math.PI / 2, 1.15, G.world.time * 6, true);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('REPLAY — last 20 seconds', VIEW_W / 2, 130);
}
