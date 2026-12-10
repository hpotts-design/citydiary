import { useCallback, useMemo, useState } from 'react';

/*
 * Pairwise ranker: place a new item into an already ordered list by asking
 * "which do you prefer?" against one existing item at a time.
 *
 * It is a binary search over the n + 1 gaps in the list (above the best,
 * between each pair, below the worst), so it needs at most
 * Math.ceil(Math.log2(n + 1)) comparisons. Some answers finish early.
 *
 * The chosen gap becomes a float8 fractional-index score (higher = better):
 *   empty list      INITIAL_SCORE
 *   above the best  best + SCORE_STEP
 *   below the worst worst - SCORE_STEP
 *   between a and b (a + b) / 2
 * If two neighbors are too close to split (float precision runs out after
 * roughly 50 insertions into the same gap), the result includes evenly spaced
 * scores for the whole list so the caller can save them all.
 *
 * Everything except usePairwiseRanker is a pure function with no React,
 * so it can be tested or reused on its own.
 */

export type Preference = 'candidate' | 'existing';

export interface Scored {
  score: number;
}

/** The candidate belongs somewhere in gaps lo..hi (gap i = just above list[i]). */
export interface SearchBounds {
  lo: number;
  hi: number;
}

export interface Placement {
  /** Index the candidate takes in the best-first list. */
  position: number;
  /** Score for the candidate. */
  score: number;
  /**
   * Set only when the neighbors were too close to split: new scores for the
   * whole list with the candidate inserted, best first. Save all of them.
   */
  rebalanced: number[] | null;
}

export const INITIAL_SCORE = 0;
export const SCORE_STEP = 1;
/** Neighbors closer than this are rebalanced instead of split. */
export const MIN_SCORE_GAP = 1e-9;

export function maxComparisons(listLength: number): number {
  return listLength <= 0 ? 0 : Math.ceil(Math.log2(listLength + 1));
}

export function sortByScoreDesc<T extends Scored>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => b.score - a.score);
}

export function initialBounds(listLength: number): SearchBounds {
  return { lo: 0, hi: Math.max(0, listLength) };
}

/** Index of the existing item to compare against next, or null when placed. */
export function nextComparisonIndex(bounds: SearchBounds): number | null {
  return bounds.lo < bounds.hi ? Math.floor((bounds.lo + bounds.hi) / 2) : null;
}

export function narrowBounds(bounds: SearchBounds, preference: Preference): SearchBounds {
  const mid = nextComparisonIndex(bounds);
  if (mid === null) return bounds;
  return preference === 'candidate' ? { lo: bounds.lo, hi: mid } : { lo: mid + 1, hi: bounds.hi };
}

/** Evenly spaced best-first scores: (count - 1) * step down to 0. */
export function rebalanceScores(count: number, step: number = SCORE_STEP): number[] {
  return Array.from({ length: count }, (_, i) => (count - 1 - i) * step);
}

function canSplit(above: number, below: number): boolean {
  const mid = (above + below) / 2;
  return above - below > MIN_SCORE_GAP && mid < above && mid > below;
}

/** Score for inserting at `position` into a best-first list of scores. */
export function placeAt(scoresBestFirst: readonly number[], position: number): Placement {
  const n = scoresBestFirst.length;
  const pos = Math.min(Math.max(0, Math.trunc(position)), n);

  if (n === 0) return { position: 0, score: INITIAL_SCORE, rebalanced: null };
  if (pos === 0) return { position: pos, score: scoresBestFirst[0] + SCORE_STEP, rebalanced: null };
  if (pos === n) return { position: pos, score: scoresBestFirst[n - 1] - SCORE_STEP, rebalanced: null };

  const above = scoresBestFirst[pos - 1];
  const below = scoresBestFirst[pos];
  if (canSplit(above, below)) return { position: pos, score: (above + below) / 2, rebalanced: null };

  const rebalanced = rebalanceScores(n + 1);
  return { position: pos, score: rebalanced[pos], rebalanced };
}

/**
 * Run the whole search with a comparison function, without any UI.
 * `prefers(candidate, existing)` returns true if the candidate is better.
 */
export function rankWith<T extends Scored, C>(
  listBestFirst: readonly T[],
  candidate: C,
  prefers: (candidate: C, existing: T) => boolean,
): Placement & { comparisons: number } {
  let bounds = initialBounds(listBestFirst.length);
  let comparisons = 0;
  for (let mid = nextComparisonIndex(bounds); mid !== null; mid = nextComparisonIndex(bounds)) {
    bounds = narrowBounds(bounds, prefers(candidate, listBestFirst[mid]) ? 'candidate' : 'existing');
    comparisons += 1;
  }
  return { ...placeAt(listBestFirst.map((item) => item.score), bounds.lo), comparisons };
}

// ---------------------------------------------------------------------------
// React hook
// ---------------------------------------------------------------------------

export interface PairwiseRanker<T extends Scored> {
  /** The ranked list, best first. */
  sorted: T[];
  /** Item to compare the candidate against now, or null when done or idle. */
  opponent: T | null;
  /** 1-based number of the current comparison (or the last one, when done). */
  step: number;
  /** Comparisons answered so far. */
  answered: number;
  /** Upper bound on comparisons: Math.ceil(Math.log2(n + 1)). */
  maxSteps: number;
  done: boolean;
  /** Where the candidate goes and its score; null until done. */
  result: Placement | null;
  choose: (preference: Preference) => void;
  undo: () => void;
  reset: () => void;
  canUndo: boolean;
}

/**
 * @param ranked     the user's current list (any order; sorted best first here)
 * @param candidate  the new item to place, or null for idle.
 *                   Changing it, or the list, starts a fresh search.
 */
export function usePairwiseRanker<T extends Scored, C>(
  ranked: readonly T[],
  candidate: C | null,
): PairwiseRanker<T> {
  const sorted = useMemo(() => sortByScoreDesc(ranked), [ranked]);
  const n = sorted.length;

  const [session, setSession] = useState(() => ({ sorted, candidate, history: [initialBounds(n)] }));

  // Start over when the inputs change (React's "adjust state on prop change" pattern).
  let active = session;
  if (session.sorted !== sorted || session.candidate !== candidate) {
    active = { sorted, candidate, history: [initialBounds(n)] };
    setSession(active);
  }

  const bounds = active.history[active.history.length - 1];
  const mid = candidate === null ? null : nextComparisonIndex(bounds);
  const done = candidate !== null && mid === null;
  const answered = active.history.length - 1;

  const result = useMemo(
    () => (done ? placeAt(sorted.map((item) => item.score), bounds.lo) : null),
    [done, sorted, bounds.lo],
  );

  const choose = useCallback(
    (preference: Preference) =>
      setSession((s) => {
        const last = s.history[s.history.length - 1];
        if (s.candidate === null || nextComparisonIndex(last) === null) return s;
        return { ...s, history: [...s.history, narrowBounds(last, preference)] };
      }),
    [],
  );

  const undo = useCallback(
    () => setSession((s) => (s.history.length > 1 ? { ...s, history: s.history.slice(0, -1) } : s)),
    [],
  );

  const reset = useCallback(() => setSession((s) => ({ ...s, history: [initialBounds(s.sorted.length)] })), []);

  return {
    sorted,
    opponent: mid === null ? null : sorted[mid],
    step: done ? answered : answered + 1,
    answered,
    maxSteps: maxComparisons(n),
    done,
    result,
    choose,
    undo,
    reset,
    canUndo: answered > 0,
  };
}
