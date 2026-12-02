// KITEFALL — 16 Storms: make.fun arcade-game entry (Node 22, standard
// library only). The game is this directory's game/ folder: plain static
// files (game/index.html plus its ES modules, procedural canvas art, no
// library and no network request) that a desktop browser loads offline.
// This program hands it in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json with buildDossier
// from the vendored make.fun library. KITEFALL is a single-screen arcade
// shooter: pilot a paper kite over a flooded city through 16 storms,
// graze hail bullets to raise a x8 combo, down hail drones, gust weavers,
// anvil carriers and the storm mothership, spend coins on 5 upgrades, and
// read a "What downed you" diagnosis with a 20-second replay when you fall.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text 160 KiB, at most 4 screenshots of 256 KiB each,
// at most 993 game entries totalling 48 MiB, game paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry: ${err.message}`);
  process.exitCode = 1;
}
