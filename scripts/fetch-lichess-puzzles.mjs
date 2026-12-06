// Builds data/puzzles.json from the Lichess open puzzle database (CC0).
//
//   curl -s https://database.lichess.org/lichess_db_puzzle.csv.zst | node scripts/fetch-lichess-puzzles.mjs
//
// Only the start of the ~300 MB file is streamed: reading stops as soon as every
// bucket has enough candidates, which closes the download.
//
// CSV columns: PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
// FEN is the position *before* the opponent's move; Moves[0] is that opponent move,
// then the solution alternates player / opponent. That's exactly what usePuzzleEngine expects.

import { createZstdDecompress } from 'node:zlib';
import { createInterface } from 'node:readline';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep in sync with constants/levels.ts
const LEVELS = {
  beginner: [800, 1200],
  intermediate: [1200, 1600],
  advanced: [1600, 2000],
  expert: [2000, 2800],
};
const PER_LEVEL = 120;
const DAILY = { count: 120, theme: 'mateIn3', rating: [1100, 1900] };
const CANDIDATE_FACTOR = 4; // collect this many times more than we keep, then sample

// Quality bar: well-established ratings, liked by players, played a lot.
const good = (p) => p.ratingDeviation <= 90 && p.popularity >= 80 && p.nbPlays >= 500;

const candidates = Object.fromEntries(Object.keys(LEVELS).map((k) => [k, []]));
const dailyCandidates = [];
const seen = new Set();

const full = () =>
  Object.entries(candidates).every(([, list]) => list.length >= PER_LEVEL * CANDIDATE_FACTOR) &&
  dailyCandidates.length >= DAILY.count * CANDIDATE_FACTOR;

// The file starts with zstd "skippable" metadata frames (magic 0x184D2A5?) that
// Node's decompressor rejects, so drop them before decompressing.
async function* skipSkippableFrames(stream) {
  let buf = Buffer.alloc(0);
  let skipping = true;
  for await (const chunk of stream) {
    if (!skipping) { yield chunk; continue; }
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 8) {
      const magic = buf.readUInt32LE(0);
      if ((magic & 0xfffffff0) !== 0x184d2a50) { skipping = false; break; }
      const size = buf.readUInt32LE(4);
      if (buf.length < 8 + size) break; // need more data
      buf = buf.subarray(8 + size);
    }
    if (!skipping) { yield buf; buf = null; }
  }
}
const zstd = createZstdDecompress();
(async () => {
  try {
    for await (const chunk of skipSkippableFrames(process.stdin)) {
      if (!zstd.write(chunk)) await new Promise((r) => zstd.once('drain', r));
    }
    zstd.end();
  } catch { /* stream closed early on purpose */ }
})();
const rl = createInterface({ input: zstd });
let rows = 0;

for await (const line of rl) {
  if (rows++ === 0 && line.startsWith('PuzzleId')) continue;
  const [id, fen, moves, rating, rd, pop, plays, themes] = line.split(',');
  const p = {
    id,
    fen,
    moves,
    rating: Number(rating),
    ratingDeviation: Number(rd),
    popularity: Number(pop),
    nbPlays: Number(plays),
    themes: themes ? themes.split(' ') : [],
  };
  if (!id || !fen || !moves || !good(p) || seen.has(id)) continue;

  const isDaily = p.themes.includes(DAILY.theme) && p.rating >= DAILY.rating[0] && p.rating < DAILY.rating[1];
  if (isDaily && dailyCandidates.length < DAILY.count * CANDIDATE_FACTOR) {
    dailyCandidates.push(p);
    seen.add(id);
    continue; // keep daily puzzles out of the level pools
  }
  for (const [level, [min, max]] of Object.entries(LEVELS)) {
    if (p.rating >= min && p.rating < max && candidates[level].length < PER_LEVEL * CANDIDATE_FACTOR) {
      candidates[level].push(p);
      seen.add(id);
    }
  }
  if (full()) break;
}
rl.close();
process.stdin.destroy();

// Deterministic sampling so re-running on the same data gives the same set.
function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
function sample(list, n, seed) {
  const r = rng(seed);
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}
const slim = ({ id, fen, moves, rating, themes }) => ({ id, fen, moves, rating, themes });

const out = {
  source: 'https://database.lichess.org/#puzzles',
  license: 'CC0 1.0 — Lichess puzzle database',
  generatedAt: new Date().toISOString().slice(0, 10),
  levels: Object.fromEntries(
    Object.keys(LEVELS).map((level, i) => [
      level,
      sample(candidates[level], PER_LEVEL, 1000 + i).map(slim).sort((a, b) => a.rating - b.rating),
    ]),
  ),
  daily: sample(dailyCandidates, DAILY.count, 42).map(slim),
};

const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'puzzles.json');
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(out) + '\n');

console.error(`scanned ${rows} rows`);
for (const [level, list] of Object.entries(out.levels)) {
  console.error(`${level.padEnd(13)} ${list.length} puzzles, rating ${list[0]?.rating}–${list.at(-1)?.rating}`);
}
console.error(`daily (${DAILY.theme})`.padEnd(14), out.daily.length, 'puzzles');
process.exit(0);
