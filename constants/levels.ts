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

export const SESSION_LENGTH = 5;

export function isLevelId(v: unknown): v is LevelId {
  return typeof v === 'string' && v in LEVELS;
}

/** A random session of puzzles from one level, easiest first. */
export function pickSession(level: LevelId, count = SESSION_LENGTH): Puzzle[] {
  const pool = [...(puzzleData.levels[level] as Puzzle[])];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).sort((a, b) => a.rating - b.rating);
}

/** Today's mate-in-3: the same puzzle for everyone on a given day. */
export function dailyPuzzle(date = new Date()): Puzzle {
  const list = puzzleData.daily as Puzzle[];
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return list[day % list.length];
}
