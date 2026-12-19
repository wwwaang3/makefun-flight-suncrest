// Entry builder for SUNCREST (Node 22+, stdlib only).
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (default /output)
// and generates canonical dossier.json via the vendored makefun-game.ts helper.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectoryIfPresent(src: string, dst: string, required: boolean): void {
  if (!existsSync(src)) {
    if (required) {
      throw new Error(`SUNCREST build failed: missing required directory ${src}`);
    }
    mkdirSync(dst, { recursive: true });
    return;
  }
  cpSync(src, dst, { recursive: true });
}

function main(): void {
  mkdirSync(OUT_DIR, { recursive: true });
  copyDirectoryIfPresent(join(ROOT, 'game'), join(OUT_DIR, 'game'), true);
  copyDirectoryIfPresent(join(ROOT, 'screenshots'), join(OUT_DIR, 'screenshots'), false);

  try {
    const payload = buildDossier(OUT_DIR, CAPS);
    writeFileSync(join(OUT_DIR, 'dossier.json'), payload);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`SUNCREST dossier rejected (${err.limit ?? 'rule'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
