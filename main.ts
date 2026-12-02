import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// This program only packages the original static game beside it. No build step.
const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  for (const directory of ['game', 'screenshots']) {
    const source = join(entryDir, directory);
    if (outputDir === entryDir || outputDir === source || outputDir.startsWith(source + sep)) {
      throw new Error('Choose an output directory separate from the source game and screenshots.');
    }
  }
  mkdirSync(outputDir, { recursive: true });
  // Remove only an old generated dossier, so a refusal cannot leave stale success.
  rmSync(join(outputDir, 'dossier.json'), { force: true });
  for (const directory of ['game', 'screenshots']) {
    cpSync(join(entryDir, directory), join(outputDir, directory), {
      recursive: true,
      force: true,
    });
  }
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log(`Sunpatch Garden packaged in ${outputDir}`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`Submission refused: ${error.message}`);
  } else {
    console.error(`Unable to package Sunpatch Garden: ${error instanceof Error ? error.message : String(error)}`);
  }
  process.exitCode = 1;
}
