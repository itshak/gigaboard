/**
 * `useSyncExternalStore`-compatible store with byte-level per-square diff.
 *
 * Global listeners fire on every commit. Per-square listeners fire **only** when
 * their byte of `snapshot.board` changed — so a move that touches 2–4 squares
 * wakes only 2–4 Square components instead of all 64.
 */

import type { BoardSnapshot, SquareIndex } from "./types.js";

/** Cleanup returned from a subscription. Idempotent. */
export type Unsubscribe = () => void;

/** Internal listener type: a void-returning callback. */
type Listener = () => void;

/**
 * The store API. Surface area is intentionally minimal; everything else lives
 * in `board-model`.
 */
export interface BoardStore {
  /** Return the current frozen snapshot. Same reference between commits. */
  getSnapshot(): BoardSnapshot;
  /** Subscribe to every commit. Returns an unsubscribe function. */
  subscribe(listener: Listener): Unsubscribe;
  /**
   * Subscribe to commits in which `board[index]` changed. Useful from a
   * per-square React component via `useSyncExternalStore`.
   */
  subscribeSquare(index: SquareIndex, listener: Listener): Unsubscribe;
  /**
   * Install a new snapshot. Diffs `board` bytes against the previous snapshot
   * and fires only the per-square listeners whose byte actually changed, plus
   * every global listener.
   *
   * @remarks
   * Callers must build a fresh snapshot object — mutating the previous one in
   * place would make `getSnapshot()` return `=== previous`, which React treats
   * as "no change" and skips the render.
   */
  commit(next: BoardSnapshot): void;
}

/** Create a new board store initialised with `initial`. */
export function createBoardStore(initial: BoardSnapshot): BoardStore {
  let snapshot: BoardSnapshot = initial;
  const globalListeners = new Set<Listener>();
  // Sparse, initially empty: image-only boards have no square subscriptions.
  const squareListeners: Array<Set<Listener> | undefined> = [];

  const notify = (set: Set<Listener>): void => {
    // Snapshot the iteration set before firing. A listener that unsubscribes
    // its neighbour mid-iteration would otherwise skip it.
    for (const l of [...set]) l();
  };

  const getSnapshot = (): BoardSnapshot => snapshot;

  const subscribeTo = (set: Set<Listener>, listener: Listener): Unsubscribe => {
    set.add(listener);
    let alive = true;
    return () => {
      if (!alive) return;
      alive = false;
      set.delete(listener);
    };
  };

  const subscribe = (listener: Listener): Unsubscribe => subscribeTo(globalListeners, listener);

  const subscribeSquare = (index: SquareIndex, listener: Listener): Unsubscribe => {
    const set = squareListeners[index] ?? new Set<Listener>();
    squareListeners[index] = set;
    return subscribeTo(set, listener);
  };

  const commit = (next: BoardSnapshot): void => {
    if (next === snapshot) return;
    const prev = snapshot;
    snapshot = next;

    const prevBoard = prev.board;
    const nextBoard = next.board;
    if (squareListeners.length > 0 && prevBoard !== nextBoard) {
      for (let i = 0; i < 64; i++) {
        const set = squareListeners[i];
        if (set && set.size > 0 && prevBoard[i] !== nextBoard[i]) notify(set);
      }
    }
    if (globalListeners.size > 0) notify(globalListeners);
  };

  return { getSnapshot, subscribe, subscribeSquare, commit };
}
