// Striker's Cup — the hand-in program.
//
// Running this file assembles the entry in the output directory: it copies
// the playable game and its screenshots out of this repository, then asks
// the kit's vendored dossier library to describe them in dossier.json.
// The output directory is /output inside the grader, or wherever the
// MAKEFUN_OUTPUT_DIR environment variable points when set.
//
// Node 22, standard library only, plus the repository's own vendor module.
// Nothing here reaches the network, and the same input always writes the
// same bytes, so the grader's two runs agree byte for byte.

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

/** The repository root: the directory this file lives in. */
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));

/** Where the entry is assembled: the grader's /output, or MAKEFUN_OUTPUT_DIR. */
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

/** The two trees the entry hands in, copied whole from the repository. */
const HANDED_IN = ['game', 'screenshots'] as const;

/** The dossier caps this bounty grades against (see the kit's gate). */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

/** The largest dossier the gate accepts, in bytes. */
const DOSSIER_LIMIT = 1572864;

/** Make a copied tree writable, so it can be removed again: files the
 * program copied out of the read-only repository are read-only, and a
 * directory copied from it is read-only too. */
function makeWritable(path: string): void {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink()) return;
  if (stat.isDirectory()) {
    for (const entry of readdirSync(path)) makeWritable(join(path, entry));
    chmodSync(path, 0o755);
  } else {
    chmodSync(path, 0o644);
  }
}

/** Copy one handed-in tree from the repository into the output directory. */
function copyTree(name: string): void {
  const source = join(REPO_ROOT, name);
  if (!existsSync(source)) {
    throw new Error(`cannot hand in ${name}/: no such directory under ${REPO_ROOT}`);
  }
  cpSync(source, join(OUTPUT_DIR, name), { recursive: true });
}

/** Assemble the entry and write its dossier. */
function handIn(): void {
  // Start clean: a stale file from an earlier run must never survive into
  // the entry, and rebuilding from scratch keeps the two grader runs equal.
  // The output directory itself is a mount point the grader owns: this
  // program can never remove, rename or chmod it, so clear only the
  // entries inside it, never the directory itself.
  mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const entry of readdirSync(OUTPUT_DIR)) {
    const target = join(OUTPUT_DIR, entry);
    makeWritable(target);
    rmSync(target, { recursive: true, force: true });
  }
  for (const name of HANDED_IN) copyTree(name);

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  if (dossier.length > DOSSIER_LIMIT) {
    throw new Error(`dossier is ${dossier.length} bytes, over the ${DOSSIER_LIMIT} the gate allows`);
  }
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
  // The grader reads the output as another user: the dossier must be
  // readable by anyone, whatever umask this process runs under.
  chmodSync(join(OUTPUT_DIR, 'dossier.json'), 0o644);
  console.log(`handed in Striker's Cup to ${OUTPUT_DIR} (dossier.json: ${dossier.length} bytes)`);
}

try {
  handIn();
} catch (error) {
  console.error(`main.ts: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
