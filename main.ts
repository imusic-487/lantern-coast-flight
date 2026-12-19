// Lantern Coast Flight hand-in program (Node 22, standard library only).
// Copies the static game and its screenshots to the output directory and writes
// dossier.json with the kit's buildDossier, exactly as the gate will rebuild it.
// In the grader the output is /output; locally MAKEFUN_OUTPUT_DIR stands in for it,
// and if that path is not writable we fall back to a repo-relative out/ folder.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));

function pickOutputDirectory(): string {
  const requested = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  try {
    mkdirSync(requested, { recursive: true });
    return requested;
  } catch {
    const fallback = join(repoRoot, "out");
    mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

function copyEntryTree(outputDir: string): void {
  cpSync(join(repoRoot, "game"), join(outputDir, "game"), { recursive: true });
  mkdirSync(join(outputDir, "screenshots"), { recursive: true });
  const shots = join(repoRoot, "screenshots");
  if (existsSync(shots)) cpSync(shots, join(outputDir, "screenshots"), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const outputDir = pickOutputDirectory();
copyEntryTree(outputDir);
writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, caps));
console.log(`Lantern Coast Flight handed in: game, screenshots and dossier.json written to ${outputDir}`);
