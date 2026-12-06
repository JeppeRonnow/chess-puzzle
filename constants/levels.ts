import puzzleData from '@/data/puzzles.json';

export type Puzzle = {
  id: string;
  /** Position before the opponent's first move (Lichess format). */
  fen: string;
  /** UCI moves: opponent's move first, then player / opponent alternating. */
  moves: string;
  rating: number;
  themes: string[];
};

export type LevelId = 'beginner' | 'intermediate' | 'advanced' | 'expert';

// Rating bands must match scripts/fetch-lichess-puzzles.mjs
export const LEVELS: Record<LevelId, { title: string; emoji: string; range: string; min: number; max: number }> = {
  beginner: { title: 'Beginner', emoji: '🐣', range: '800–1200', min: 800, max: 1200 },
  intermediate: { title: 'Intermediate', emoji: '🚀', range: '1200–1600', min: 1200, max: 1600 },
  advanced: { title: 'Advanced', emoji: '🔥', range: '1600–2000', min: 1600, max: 2000 },
  expert: { title: 'Expert', emoji: '💎', range: '2000+', min: 2000, max: Infinity },
};

export const LEVEL_IDS = Object.keys(LEVELS) as LevelId[];

/** Puzzles per round; the progress bar shows one round at a time. */
export const ROUND_LENGTH = 5;

export function isLevelId(v: unknown): v is LevelId {
  return typeof v === 'string' && v in LEVELS;
}

export function levelSize(level: LevelId): number {
  return puzzleData.levels[level].length;
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * An endless supply of puzzles from one level. Every puzzle in the level is
 * played once before any repeats; then the level is reshuffled. `played` are
 * ids already played in earlier sessions, which are dealt last.
 */
export class PuzzleDeck {
  private remaining: Puzzle[] = [];
  private played: Set<string>;

  constructor(private readonly level: LevelId, played: Iterable<string> = []) {
    this.played = new Set(played);
  }

  /** The next `count` puzzles, easiest first. */
  draw(count = ROUND_LENGTH): Puzzle[] {
    while (this.remaining.length < count) {
      const all = puzzleData.levels[this.level] as Puzzle[];
      const unplayed = all.filter(p => !this.played.has(p.id));
      this.played.clear(); // only matters for the first deal
      const fresh = shuffle(unplayed.length > 0 ? unplayed : all);
      const ids = new Set(this.remaining.map(p => p.id));
      this.remaining.push(...fresh.filter(p => !ids.has(p.id)));
    }
    return this.remaining.splice(0, count).sort((a, b) => a.rating - b.rating);
  }
}

/** Today's mate-in-3: the same puzzle for everyone on a given day. */
export function dailyPuzzle(date = new Date()): Puzzle {
  const list = puzzleData.daily as Puzzle[];
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return list[day % list.length];
}
