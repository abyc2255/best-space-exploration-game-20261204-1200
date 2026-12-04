// main.ts — Starlight Salvage entrypoint (Node 22, standard library only).
// Hands the game in: copies game/ and screenshots/ from beside this file
// into the output directory and writes /output/dossier.json with the kit's
// vendored buildDossier. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program runs twice in the grader and both runs must write the same
// bytes; everything here is deterministic given the repository files.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the kit's RULES.txt): the text cap shapes the
// dossier's bytes; the others refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry() {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier() {
  let dossier: string;
  try {
    dossier = buildDossier(out, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
}

copyEntry();
writeDossier();

// Local sanity check: confirm the dossier landed, names this schema, stays
// under the scorer's 1.5 MiB cap, and the output holds the game and its
// screenshots. This only reads and logs; it never changes /output, so the
// grader's two runs still write identical bytes.
if (process.exitCode !== 1) {
  const dossierPath = join(out, 'dossier.json');
  const bytes = statSync(dossierPath).size;
  // The schema marker sits after the base64 images, so read the whole file.
  const text = readFileSync(dossierPath, 'utf8');
  const problems = [];
  if (!text.includes('makefun/dossier/v1')) problems.push('dossier.json does not carry the makefun/dossier/v1 schema');
  if (bytes > 1572864) problems.push(`dossier.json is ${bytes.toLocaleString('en-US')} bytes (max 1,572,864)`);
  if (!existsSync(join(out, 'game', 'index.html'))) problems.push('game/index.html missing from output');
  const shotCount = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).length
    : 0;
  if (shotCount < 3 || shotCount > 4) problems.push(`screenshots/ holds ${shotCount} images (need 3 or 4)`);
  if (problems.length > 0) {
    for (const p of problems) console.error(`main.ts: ${p}`);
    process.exitCode = 1;
  } else {
    console.log(`main.ts: wrote dossier.json (${bytes.toLocaleString('en-US')} bytes) with ${shotCount} screenshots`);
  }
}
