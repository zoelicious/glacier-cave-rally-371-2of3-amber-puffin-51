// Glacier Cave Rally — the hand-in program (Node 22, standard library
// only). It copies this repository's game/ and screenshots/ beside it into
// the output directory and writes /output/dossier.json with the vendored
// make.fun library, so the entry can be graded exactly as it was built.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Paths resolve from this file's own URL, never from the working directory,
// so the program writes the same bytes no matter where it is run from. The
// output directory is created if needed and only ever added to, never
// wiped: the grader runs this program twice and both runs must agree.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, openSync, closeSync, readSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, INDEX_HTML_MAX_BYTES, GAME_PATH_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this competition: at most 4 screenshots of 256 KiB,
// game/ at most 993 entries and 48 MiB, paths at most 1000 bytes, and the
// dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalSummary(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal report: every cap the output breaks, one line each ----

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function countTree(dir: string): { entries: number; bytes: number; longPaths: string[]; indexBytes: number | null } {
  let entries = 0;
  let bytes = 0;
  const longPaths: string[] = [];
  let indexBytes: number | null = null;
  const walk = (rel: string) => {
    for (const e of readdirSync(rel === '' ? dir : join(dir, rel), { withFileTypes: true })) {
      const p = rel === '' ? e.name : `${rel}/${e.name}`;
      entries += 1;
      if (Buffer.byteLength(p) > GAME_PATH_MAX_BYTES) longPaths.push(p);
      const st = lstatSync(join(dir, p));
      if (st.isDirectory()) walk(p);
      else if (st.isFile()) {
        bytes += st.size;
        if (p === 'index.html') indexBytes = st.size;
      }
    }
  };
  walk('');
  return { entries, bytes, longPaths, indexBytes };
}

function refusalSummary(outDir: string, caps: DossierCaps, err: Error): string {
  const lines: string[] = [`main.ts: no dossier.json written: ${err.message}`];
  try {
    const tree = countTree(join(outDir, 'game'));
    if (tree.entries > (caps.game_max_files ?? Infinity)) {
      lines.push(`  dossier cap: game/ has ${fmt(tree.entries)} files and directories (max ${fmt(caps.game_max_files ?? 0)})`);
    }
    if (tree.bytes > (caps.game_max_bytes ?? Infinity)) {
      lines.push(`  dossier cap: game/'s files come to ${fmt(tree.bytes)} bytes (max ${fmt(caps.game_max_bytes ?? 0)})`);
    }
    for (const p of tree.longPaths.slice(0, 5)) {
      lines.push(`  dossier cap: game/${p} is over ${fmt(GAME_PATH_MAX_BYTES)} bytes as a path`);
    }
    if (tree.indexBytes == null) lines.push('  dossier: game/index.html is missing');
    else if (tree.indexBytes > INDEX_HTML_MAX_BYTES) lines.push(`  dossier cap: game/index.html is ${fmt(tree.indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  } catch {
    lines.push('  dossier: game/ cannot be read');
  }
  try {
    const shotsDir = join(outDir, 'screenshots');
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (shots.length > maxShots) lines.push(`  dossier cap: screenshots/ has ${shots.length} files (max ${maxShots})`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (size > maxShotBytes) lines.push(`  dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        lines.push(`  dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
    if (shots.length === 0) lines.push('  dossier: screenshots/ holds no image');
  } catch {
    lines.push('  dossier: screenshots/ cannot be read');
  }
  return lines.join('\n');
}

// Note: main.ts never deletes the output directory and never reads the
// working directory — the grader's two runs from different directories
// still produce byte-identical output.
export {};
