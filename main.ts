// main.ts — Midnight Sheet hand-in program (Node 22).
//
// The grader runs this file from the repository root with a read-only /bot
// and an empty writable /output. It copies the playable game and its
// screenshots across, then writes dossier.json through the kit library in
// vendor/makefun-game.ts so the judge's dossier matches byte for byte.
// Locally, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy a whole directory tree, creating the destination first. Copies keep
// the source mode in Node, and /bot files are read-only, so nothing here
// ever writes into a copied file afterwards — dossier.json is fresh.
function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  }
}

function handIn(): void {
  // Fail loudly rather than hand in an empty dossier if the game is missing.
  if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
    throw new Error('game/index.html is missing — nothing to hand in');
  }
  mkdirSync(outputDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');

  // The scorer's caps for this bounty: 160 KiB of source text in the
  // dossier, at most 4 screenshots of at most 256 KiB each. Only the text
  // cap shapes the dossier bytes; the rest refuse an entry the gate would.
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
  };
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Midnight Sheet handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
}

handIn();
