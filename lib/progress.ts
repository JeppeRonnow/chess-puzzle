import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LEVEL_IDS, levelSize, type LevelId } from '@/constants/levels';

/**
 * Everything the app remembers between launches: streak, XP, the daily puzzle,
 * and per-level stats. Saved on the device with AsyncStorage.
 */

const STORAGE_KEY = 'puzzly.progress.v1';

/** How the user finished a puzzle. */
export type Outcome =
  | 'clean' // solved without a wrong move
  | 'solved' // solved after one or more wrong moves
  | 'failed' // gave up and looked at the solution
  | 'skipped';

export const DAILY_GOAL = 3;

const XP: Record<Outcome, number> = { clean: 10, solved: 5, failed: 0, skipped: 0 };
const DAILY_XP: Record<Outcome, number> = { clean: 50, solved: 25, failed: 0, skipped: 0 };

export type LevelStats = { solved: number; failed: number; skipped: number; played: string[] };

export type Progress = {
  xp: number;
  /** Days in a row with at least one solved puzzle. */
  streak: number;
  bestStreak: number;
  /** Last day (YYYY-MM-DD, local time) with a solved puzzle. */
  lastSolvedDay: string | null;
  /** Puzzles solved on `today.day`, for the daily goal. */
  today: { day: string; solved: number };
  /** The daily puzzle's outcome, by day. */
  daily: Record<string, Outcome>;
  levels: Record<LevelId, LevelStats>;
};

const emptyLevel = (): LevelStats => ({ solved: 0, failed: 0, skipped: 0, played: [] });

function emptyProgress(): Progress {
  return {
    xp: 0,
    streak: 0,
    bestStreak: 0,
    lastSolvedDay: null,
    today: { day: '', solved: 0 },
    daily: {},
    levels: Object.fromEntries(LEVEL_IDS.map(l => [l, emptyLevel()])) as Record<LevelId, LevelStats>,
  };
}

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}

// ---- store ----

let state: Progress = emptyProgress();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach(l => l());
}

function save() {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
}

/** Read saved progress. Call once at startup, before showing any screen. */
export async function loadProgress(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Progress>;
      const base = emptyProgress();
      // Merge over defaults so older saves pick up fields added later.
      state = { ...base, ...saved, levels: { ...base.levels, ...saved.levels } };
    }
  } catch {
    // Corrupt or unreadable save: start fresh rather than crash.
  }
  emit();
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}

/** Streak as it stands today: it lapses if yesterday had no solve. */
export function currentStreak(p: Progress, today = dayKey()): number {
  if (p.lastSolvedDay === today || p.lastSolvedDay === previousDay(today)) return p.streak;
  return 0;
}

export function solvedToday(p: Progress, today = dayKey()): number {
  return p.today.day === today ? p.today.solved : 0;
}

/**
 * Record a finished puzzle. `source` is a level, or 'daily' for the daily puzzle
 * (which only counts once per day). Returns the XP earned.
 */
export function recordPuzzle(source: LevelId | 'daily', puzzleId: string, outcome: Outcome): number {
  const today = dayKey();
  const p = state;
  if (source === 'daily' && p.daily[today]) return 0; // replaying today's daily

  const isSolve = outcome === 'clean' || outcome === 'solved';
  const xp = (source === 'daily' ? DAILY_XP : XP)[outcome];
  const next: Progress = { ...p, xp: p.xp + xp };

  if (isSolve) {
    if (p.lastSolvedDay !== today) {
      next.streak = p.lastSolvedDay === previousDay(today) ? p.streak + 1 : 1;
      next.lastSolvedDay = today;
      next.bestStreak = Math.max(p.bestStreak, next.streak);
    }
    next.today = { day: today, solved: solvedToday(p, today) + 1 };
  }

  if (source === 'daily') {
    next.daily = { ...p.daily, [today]: outcome };
  } else {
    const old = p.levels[source];
    // Once every puzzle in the level has been played, start the cycle over.
    const played = old.played.length + 1 >= levelSize(source) ? [] : [...old.played];
    if (!played.includes(puzzleId)) played.push(puzzleId);
    next.levels = {
      ...p.levels,
      [source]: {
        played,
        solved: old.solved + (isSolve ? 1 : 0),
        failed: old.failed + (outcome === 'failed' ? 1 : 0),
        skipped: old.skipped + (outcome === 'skipped' ? 1 : 0),
      },
    };
  }

  state = next;
  emit();
  save();
  return xp;
}

/** Ids already played in a level, so a new session starts with fresh puzzles. */
export function playedIds(level: LevelId): string[] {
  return state.levels[level].played;
}
