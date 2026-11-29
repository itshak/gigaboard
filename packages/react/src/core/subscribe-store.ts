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
  // Slot zero holds global listeners, 1..64 hold square listeners.
  // Replace arrays only when subscriptions change; notifications can
  // iterate an immutable snapshot without allocating a copy per commit.
  const listeners: Array<readonly Listener[] | undefined> = [];

  const notify = (list: readonly Listener[] | undefined): void => {
    if (list) for (const listener of list) listener();
  };

  const getSnapshot = (): BoardSnapshot => snapshot;

  const subscribeAt = (index: number, listener: Listener): Unsubscribe => {
    const current = listeners[index] ?? [];
    if (!current.includes(listener)) listeners[index] = [...current, listener];
    let alive = true;
    return () => {
      if (!alive) return;
      alive = false;
      listeners[index] = listeners[index]?.filter((item) => item !== listener);
    };
  };

  const subscribe = (listener: Listener): Unsubscribe => subscribeAt(0, listener);

  const subscribeSquare = (index: SquareIndex, listener: Listener): Unsubscribe =>
    subscribeAt(index + 1, listener);

  const commit = (next: BoardSnapshot): void => {
    if (next === snapshot) return;
    const prev = snapshot;
    snapshot = next;

    const prevBoard = prev.board;
    const nextBoard = next.board;
    if (listeners.length > 1 && prevBoard !== nextBoard) {
      for (let i = 0; i < 64; i++) {
        if (prevBoard[i] !== nextBoard[i]) notify(listeners[i + 1]);
      }
    }
    notify(listeners[0]);
  };

  return { getSnapshot, subscribe, subscribeSquare, commit };
}
