// ROAR LEAGUE — handover program for the make.fun best-soccer-game bounty.
//
// This program hands the entry in: it copies this repository's game/ and
// screenshots/ beside it into /output (or $MAKEFUN_OUTPUT_DIR outside the
// grader) and writes /output/dossier.json with buildDossier from the vendored
// make.fun library in vendor/makefun-game.ts (that file is the kit's copy,
// unchanged). The game itself is plain static files: game/index.html opens in
// desktop Chrome and plays offline, no build step, no network request.
//
// Run it locally to check the entry before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts` (http://localhost:8080).

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

// ---- ROAR LEAGUE entry plan: what this program hands in, and how it checks it ----
//
// The four screenshots are real renders of the game's own code, staged by the
// game's photo mode (game/src/shots.js) through ?shot= and taken in headless
// Chrome at 1280x720, then converted to JPEG. The plan below is the contract
// between the screenshots on disk and the scenes the game stages; the program
// refuses to hand in a set that does not match it, so a stale or misnamed
// screenshot can never be submitted by accident.
const ENTRY_PLAN = {
  title: 'ROAR LEAGUE: long-range goals fill the Roar Meter — 16 clubs, 8 stadiums, 5 weathers, 3 modes, 60 feats',
  game: 'ROAR LEAGUE',
  mechanic: 'THE ROAR METER — goals from outside the box fill the crowd meter; a full meter starts ROAR TIME, when the next goal counts double',
  shotSeed: 7,
  scenes: [
    { file: '1-cover.jpg', shot: 'cover', what: 'goal moment, 67th minute, 2-1, Roar Meter at 96, full HUD' },
    { file: '2-kickoff.jpg', shot: 'kickoff', what: 'kickoff formations, full pitch, scoreboard and clock at 00:00' },
    { file: '3-cup.jpg', shot: 'cup', what: 'cup bracket screen, quarter-finals, one tie played' },
    { file: '4-trophy.jpg', shot: 'trophy', what: 'trophy celebration with match statistics' },
  ],
} as const;

/** The screenshot files this plan expects, in dossier order (first is the cover). */
function plannedScreenshotFiles(): string[] {
  return ENTRY_PLAN.scenes.map((scene) => scene.file);
}

/**
 * Refuse a handover whose screenshots do not follow the plan: wrong count,
 * wrong names, or a file that is not a JPEG/PNG. Returns the problems found.
 */
function checkScenePlan(shotsDir: string): string[] {
  const problems: string[] = [];
  const expected = plannedScreenshotFiles();
  if (!existsSync(shotsDir)) return [`screenshots/ is missing (expected ${expected.join(', ')})`];
  const found = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.') && lstatSync(join(shotsDir, name)).isFile())
    .sort();
  if (found.length !== expected.length) {
    problems.push(`screenshots/ holds ${found.length} files, the plan has ${expected.length}: ${found.join(', ')}`);
  }
  for (const name of expected) {
    if (!found.includes(name)) problems.push(`screenshots/ is missing the planned shot ${name}`);
  }
  for (const name of found) {
    if (!expected.includes(name as never)) problems.push(`screenshots/${name} is not in the entry plan`);
    const head = readFileSync(join(shotsDir, name)).subarray(0, 3);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
    if (!isJpeg && !isPng) problems.push(`screenshots/${name} is neither a JPEG nor a PNG`);
    // The sealed scorer refuses a screenshot over 256 KiB; refuse it here.
    const bytes = lstatSync(join(shotsDir, name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
  }
  return problems;
}

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The plan check runs before the dossier is written: a handover with the wrong
// screenshots is refused here, not by the sealed scorer.
const planProblems = checkScenePlan(join(out, 'screenshots'));
if (planProblems.length > 0) {
  console.error(`main.ts: the screenshots do not follow the ROAR LEAGUE entry plan (${planProblems.length}):`);
  for (const problem of planProblems) console.error(`  ${problem}`);
  process.exitCode = 1;
  process.exit(1);
}

// The scorer's own caps (from the kit's gate): the dossier text cap shapes the
// bytes; the rest refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: Math.min(ENTRY_PLAN.scenes.length, DOSSIER_MAX_IMAGES), max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(`  (game/index.html must be at most ${INDEX_HTML_MAX_BYTES} bytes; the dossier at most ${DOSSIER_MAX_BYTES} bytes and ${DOSSIER_MAX_IMAGES} images)`);
  process.exitCode = 1;
  process.exit(1);
}

for (const scene of ENTRY_PLAN.scenes) {
  console.log(`shot ${scene.file}: ?shot=${scene.shot}&seed=${ENTRY_PLAN.shotSeed} — ${scene.what}`);
}
console.log(`ROAR LEAGUE handed in: ${ENTRY_PLAN.game} — ${ENTRY_PLAN.mechanic}`);
