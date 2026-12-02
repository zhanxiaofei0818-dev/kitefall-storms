// world.js — the flooded city under the storm: skyline silhouettes, rain
// streaks, drifting clouds and the wind field that pushes the kite.

import { VIEW_W, VIEW_H } from './config.js';
import { mulberry32, randRange } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed ^ 0x51ab3);
  const far = [];
  const near = [];
  let x = -20;
  while (x < VIEW_W + 40) {
    const w = randRange(rng, 46, 110);
    far.push({ x, w, h: randRange(rng, 120, 250), lit: rng() });
    x += w + randRange(rng, 2, 14);
  }
  x = -30;
  while (x < VIEW_W + 60) {
    const w = randRange(rng, 70, 150);
    near.push({ x, w, h: randRange(rng, 62, 158), lit: rng() });
    x += w + randRange(rng, 4, 22);
  }
  const clouds = [];
  for (let i = 0; i < 13; i++) {
    clouds.push({ x: rng() * VIEW_W, y: randRange(rng, 56, 330), w: randRange(rng, 180, 460), speed: randRange(rng, 6, 22), alpha: randRange(rng, 0.12, 0.3) });
  }
  return { far, near, clouds, rain: [], streaks: [], time: 0 };
}

export function windAt(world, storm, t) {
  const gust = Math.sin(t * 0.7) * storm.gust + Math.sin(t * 1.9 + 1.3) * storm.gust * 0.4;
  return { x: storm.windDir * (storm.wind + gust), y: Math.sin(t * 0.5) * 8 };
}

export function tickWorld(world, dt, wind, rng) {
  world.time += dt;
  for (const c of world.clouds) {
    c.x += (c.speed + wind.x * 0.25) * dt;
    if (c.x - c.w > VIEW_W) c.x = -c.w;
    if (c.x + c.w < 0) c.x = VIEW_W + c.w * 0.4;
  }
  // Rain: fast slanted drops in two depths, recycled.
  while (world.rain.length < 150) {
    world.rain.push({ x: rng() * (VIEW_W + 200) - 100, y: rng() * VIEW_H, len: randRange(rng, 10, 26), speed: randRange(rng, 620, 920) });
  }
  for (const r of world.rain) {
    r.y += r.speed * dt;
    r.x += wind.x * 1.6 * dt;
    if (r.y > VIEW_H + 20) { r.y = -20; r.x = rng() * (VIEW_W + 200) - 100; }
    if (r.x > VIEW_W + 120) r.x -= VIEW_W + 240;
    if (r.x < -120) r.x += VIEW_W + 240;
  }
  // Wind streaks: longer, brighter gusts the player can read.
  if (rng() < dt * 14) {
    world.streaks.push({ x: wind.x >= 0 ? -80 : VIEW_W + 80, y: randRange(rng, 110, 640), len: randRange(rng, 60, 150), life: 0, max: randRange(rng, 0.9, 1.6) });
  }
  for (let i = world.streaks.length - 1; i >= 0; i--) {
    const s = world.streaks[i];
    s.life += dt;
    s.x += (wind.x * 6 + (wind.x >= 0 ? 260 : -260)) * dt;
    if (s.life > s.max || s.x < -220 || s.x > VIEW_W + 220) world.streaks.splice(i, 1);
  }
}
