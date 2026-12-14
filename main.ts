// Last Light Pier — entry program for the make.fun best-fishing-game
// bounty (Node 22+, standard library only).
//
// The game itself is the static site in game/ (index.html plus one ES
// module, no build step, no network). This program hands the entry in
// exactly the way the grader runs it: copy game/ and screenshots/ to the
// output directory, then write dossier.json with the vendored make.fun
// library so the judge reads the same summary the scorer will.
//
// Local rehearsal, outside the grader container:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with:  node serve.ts   (then open the printed address)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: at most 4 screenshots of 256 KiB,
// a bounded game/ tree, and a text budget for the dossier itself. They
// are declared here so a local run refuses exactly what the scorer
// would refuse, before anything is submitted.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  // Fail loudly and locally if the page the browser opens is missing,
  // rather than handing the grader an entry with no front door.
  if (!existsSync(join(here, 'game', 'index.html'))) {
    throw new DossierError('game/index.html is missing (the page a browser opens, at game/ root)');
  }
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
}

try {
  handIn();
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from us, so this local message is
  // where a refusal gets read and fixed before submitting.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('Check screenshots/ (max 4, each under 256 KiB) and the game/ tree size.');
  process.exitCode = 1;
}
