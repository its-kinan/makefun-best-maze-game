// Lanterndeep entry point (Node 22, standard library only).
//
// The game itself is the static site under game/ — plain HTML, CSS and ES
// modules that run offline in a browser with no build step and no network.
// This program hands the entry in: it copies game/ and screenshots/ into the
// output directory and writes dossier.json there with the vendored make.fun
// library, so the judge receives the game, its screenshots and the summary.
//
// Output directory: MAKEFUN_OUTPUT_DIR, else OUTPUT_DIR, else /output.
// Empty or whitespace-only values fall through to the next candidate, which
// keeps local runs (MAKEFUN_OUTPUT_DIR=out node main.ts) and the grader's
// container (/output) on the same code path. The output is deterministic:
// the same entry tree always produces byte-identical output — nothing here
// reads the clock, the network, or anything outside this directory.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

/** First candidate that is set and not blank, trimmed; /output if none qualify. */
function pickOutputDir(candidates: Array<string | undefined>): string {
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate.trim() !== '') return candidate.trim();
  }
  return '/output';
}

const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = pickOutputDir([process.env.MAKEFUN_OUTPUT_DIR, process.env.OUTPUT_DIR]);

// Caps the scorer applies, mirrored here so a local run refuses exactly what
// the grader would refuse instead of failing later and silently.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(entryDir, 'screenshots'))) {
  cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
