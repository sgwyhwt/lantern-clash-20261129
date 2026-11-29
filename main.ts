// Lantern Clash handover: copies the finished game in game/ and the
// screenshots in screenshots/ into the grader's output folder, then writes
// dossier.json there with the vendored make.fun library
// (vendor/makefun-game.ts, unchanged). The scorer rebuilds the dossier
// from the same library and requires a byte-for-byte match, so this file
// does nothing clever: copy, check the caps, write the dossier.
//
// Run locally with: MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game with: node serve.ts  ->  http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces on what main.ts hands in.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listImages(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /\.(png|jpe?g)$/i.test(name))
    .filter((name) => statSync(join(dir, name)).size > 0)
    .sort();
}

const shotsDir = join(repoRoot, 'screenshots');
const shots = listImages(shotsDir);
if (shots.length < 3) {
  throw new Error(`Lantern Clash needs 3 or 4 screenshots, found ${shots.length} in ${shotsDir}`);
}
if (shots.length > dossierCaps.screenshots.max) {
  throw new Error(`too many screenshots: ${shots.length}, at most ${dossierCaps.screenshots.max}`);
}
for (const shot of shots) {
  const bytes = statSync(join(shotsDir, shot)).size;
  if (bytes > dossierCaps.screenshots.max_bytes) {
    throw new Error(`screenshot ${shot} is ${bytes} bytes, over the ${dossierCaps.screenshots.max_bytes} limit`);
  }
  // A screenshot must be a real JPEG, not a renamed file: check the magic bytes.
  const header = readFileSync(join(shotsDir, shot)).subarray(0, 3);
  if (header[0] !== 0xff || header[1] !== 0xd8 || header[2] !== 0xff) {
    throw new Error(`screenshot ${shot} is not a JPEG (bad magic bytes)`);
  }
}

mkdirSync(outputDir, { recursive: true });

// Pre-flight: the game must be self-contained — no network requests of
// any kind. A stray URL, fetch() or WebSocket in the game files would
// break the "static files, no network request" rule, so refuse to hand
// in instead of shipping it. Required entry files must exist too.
const requiredGameFiles = [
  'index.html',
  'src/main.js',
  'src/ai.js',
  'src/stages.js',
  'src/combo.js',
  'src/world.js',
  'src/render.js',
  'src/shots.js',
];
// The feature modules must carry the exports the game imports: a missing
// CpuController, stage list or ComboTracker would fail at load time in
// the grader's browser, so check for them here instead of shipping.
const featureMarkers = [
  ['src/ai.js', 'export class CpuController'],
  ['src/ai.js', 'export const DIFFICULTIES'],
  ['src/stages.js', 'export const STAGES'],
  ['src/stages.js', 'export function ambientParticle'],
  ['src/combo.js', 'export class ComboTracker'],
  ['src/combo.js', 'export function comboScaleFor'],
  ['src/world.js', 'enterSuddenDeath'],
  ['src/world.js', 'recordMatchResult'],
  ['src/world.js', 'matchHistory'],
  ['src/audio.js', 'toggleEnabled'],
  ['src/render.js', 'SOUND_BUTTON'],
  ['src/render.js', 'TITLE_RETURN_BUTTON'],
];
for (const [file, marker] of featureMarkers) {
  const text = readFileSync(join(repoRoot, 'game', file), 'utf8');
  if (!text.includes(marker)) {
    throw new Error(`feature module game/${file} is missing ${marker}`);
  }
}
for (const file of requiredGameFiles) {
  if (!existsSync(join(repoRoot, 'game', file))) {
    throw new Error(`missing required game file: game/${file}`);
  }
}
const networkPatterns = [/https?:\/\//, /\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /import\s*\(/];
function checkNoNetwork(dir) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) {
      checkNoNetwork(path);
    } else if (/\.(html|js|css|json)$/i.test(name.name)) {
      const text = readFileSync(path, 'utf8');
      for (const pattern of networkPatterns) {
        if (pattern.test(text)) {
          throw new Error(`game file ${path} matches network pattern ${pattern}: no network requests allowed`);
        }
      }
    }
  }
}
checkNoNetwork(join(repoRoot, 'game'));

// The sound toggle is session-only by design: the setting lives on the
// SoundBank instance and must never be written to storage, so a reload
// always starts loud. Refuse to hand in if any game file reaches for
// localStorage or sessionStorage.
const storagePatterns = [/\blocalStorage\b/, /\bsessionStorage\b/];
function checkNoStorage(dir) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) {
      checkNoStorage(path);
    } else if (/\.(html|js|css|json)$/i.test(name.name)) {
      const text = readFileSync(path, 'utf8');
      for (const pattern of storagePatterns) {
        if (pattern.test(text)) {
          throw new Error(`game file ${path} matches storage pattern ${pattern}: sound state is session-only`);
        }
      }
    }
  }
}
checkNoStorage(join(repoRoot, 'game'));

cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, dossierCaps);
// Determinism: the dossier is rebuilt from the same library and inputs,
// so building it twice must give byte-identical output. A mismatch would
// mean some part of the hand-in depends on run order or wall-clock time,
// and the scorer's rebuild would not match this file. (Compare bytes,
// not object identity: two Uint8Arrays are never === to each other.)
const dossierAgain = buildDossier(outputDir, dossierCaps);
if (!Buffer.from(dossier).equals(Buffer.from(dossierAgain))) {
  throw new Error('dossier.json is not deterministic: two builds differ');
}
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(`Lantern Clash handed in: ${shots.length} screenshot(s) (${shots.join(', ')}), dossier.json written to ${outputDir}`);
