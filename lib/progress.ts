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

// Hints: a few free each day; watching a rewarded ad adds more (kept until used).
export const FREE_HINTS_PER_DAY = 3;
export const AD_HINTS = 2;
// Lives: every wrong move costs one; they refill over time or by watching an ad.
export const MAX_LIVES = 5;
export const LIFE_REGEN_MS = 30 * 60 * 1000;
export const AD_LIVES = 2;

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
  /** Free hints used on `hints.day`. */
  hints: { day: string; freeUsed: number };
  /** Hints earned from ads; they don't expire. */
  bonusHints: number;
  /** Lives as of `since` (ms timestamp); one regenerates every LIFE_REGEN_MS after that. */
  lives: { count: number; since: number };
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
    hints: { day: '', freeUsed: 0 },
    bonusHints: 0,
    lives: { count: MAX_LIVES, since: 0 },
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

function commit(next: Progress) {
  state = next;
  emit();
  save();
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

  commit(next);
  return xp;
}

/** Ids already played in a level, so a new session starts with fresh puzzles. */
export function playedIds(level: LevelId): string[] {
  return state.levels[level].played;
}

// ---- hints ----

export function hintsLeft(p: Progress, today = dayKey()): number {
  const freeUsed = p.hints.day === today ? p.hints.freeUsed : 0;
  return Math.max(0, FREE_HINTS_PER_DAY - freeUsed) + p.bonusHints;
}

/** Spend one hint (today's free ones first). Returns false if none are left. */
export function spendHint(): boolean {
  const today = dayKey();
  const freeUsed = state.hints.day === today ? state.hints.freeUsed : 0;
  if (freeUsed < FREE_HINTS_PER_DAY) {
    commit({ ...state, hints: { day: today, freeUsed: freeUsed + 1 } });
    return true;
  }
  if (state.bonusHints > 0) {
    commit({ ...state, bonusHints: state.bonusHints - 1 });
    return true;
  }
  return false;
}

export function addHints(n: number) {
  commit({ ...state, bonusHints: state.bonusHints + n });
}

// ---- lives ----

/** Lives right now, and ms until the next one comes back (null when full). */
export function livesNow(p: Progress, now: number): { lives: number; nextInMs: number | null } {
  const { count, since } = p.lives;
  if (count >= MAX_LIVES) return { lives: count, nextInMs: null };
  const elapsed = Math.max(0, now - since);
  const lives = Math.min(MAX_LIVES, count + Math.floor(elapsed / LIFE_REGEN_MS));
  if (lives >= MAX_LIVES) return { lives, nextInMs: null };
  return { lives, nextInMs: LIFE_REGEN_MS - (elapsed % LIFE_REGEN_MS) };
}

/** Bank regenerated lives, keeping the partial progress toward the next one. */
function settledLives(now: number): { count: number; since: number } {
  const { lives } = livesNow(state, now);
  if (lives >= MAX_LIVES) return { count: lives, since: now };
  const gained = lives - state.lives.count;
  return { count: lives, since: state.lives.since + gained * LIFE_REGEN_MS };
}

export function loseLife() {
  const now = Date.now();
  const s = settledLives(now);
  // Coming down from full starts the refill clock now.
  const since = s.count >= MAX_LIVES ? now : s.since;
  commit({ ...state, lives: { count: Math.max(0, s.count - 1), since } });
}

export function addLives(n: number) {
  const now = Date.now();
  const s = settledLives(now);
  const count = Math.min(MAX_LIVES, s.count + n);
  commit({ ...state, lives: { count, since: count >= MAX_LIVES ? now : s.since } });
}
