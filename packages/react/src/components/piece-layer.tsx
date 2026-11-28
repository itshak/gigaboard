"use client";

/**
 * Piece overlay: one immutable board subscription, eight memoized ranks
 * and memoized square slots. Packing eight cells into a 32-bit word
 * makes rank comparison cheap; only changed ranks are reconciled and
 * only changed occupied slots invoke the consumer's piece renderer.
 *
 * Layout is an 8×8 CSS grid. A slot's position is expressed with
 * `gridColumnStart` / `gridRowStart` — two integer CSS properties —
 * instead of the `left: "${x}%"; top: "${y}%"` percentage math we used
 * to do. That removes per-render string interpolation and lets the
 * browser's grid layout path short-circuit: only slots whose integer
 * coordinates changed get a layout update. Paint cost drops too —
 * composited grid cells are cheaper than absolute-positioned ones
 * because the layout root stays the grid container, not each sibling.
 *
 * The layer itself (`pointer-events: none`) never intercepts clicks; the
 * board grid beneath owns pointer events.
 */

import { memo } from "react";
import type { BoardCell, BoardModel, SquareIndex } from "../core/index.js";
import { CSS_VARS } from "../default-theme.js";
import { useBoardSlice } from "../hooks/use-board-subscription.js";
import type { Orientation, PieceRenderer } from "../types.js";

/**
 * Compute the 1-based CSS grid column + row for a square. The grid has
 * 8 columns and 8 rows; white orientation puts rank 1 at row 8 (the
 * bottom) and rank 8 at row 1 (the top).
 *
 * Exported so the subscription-free `<StaticPieceLayer/>` can share the
 * same geometry and produce DOM identical to what this layer emits —
 * keeps the "null game → fallback FEN" transition free of layout shift.
 */
export function gridCoord(
  index: SquareIndex,
  orientation: Orientation,
): { col: number; row: number } {
  const file = index & 7;
  const rank = index >> 3;
  const col = orientation === "white" ? file + 1 : 8 - file;
  const row = orientation === "white" ? 8 - rank : rank + 1;
  return { col, row };
}

/** Props for each individual piece slot. */
interface PieceSlotProps {
  readonly index: SquareIndex;
  readonly cell: BoardCell;
  readonly orientation: Orientation;
  readonly pieces: PieceRenderer;
}

/** Algebraic name for a square index — used as a debug/test attribute. */
export function algebraicOf(index: SquareIndex): string {
  const file = index & 7;
  const rank = index >> 3;
  return `${String.fromCharCode(0x61 + file)}${rank + 1}`;
}

/**
 * Shared base style object for every slot. Pre-frozen so React's
 * shallow prop-diff short-circuits; the per-square placement is added
 * on top of this as an `inline-style` spread. Exported for
 * `<StaticPieceLayer/>` so both layers emit bit-identical DOM.
 */
export const SLOT_BASE_STYLE = Object.freeze({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  pointerEvents: "none",
  containerType: "size" as const,
});

function PieceSlotImpl({ index, cell, orientation, pieces }: PieceSlotProps) {
  if (cell === 0) return null;
  const { col, row } = gridCoord(index, orientation);
  // Return-null on empty squares keeps the mutation count at 1 childList
  // per square per move. An earlier attempt to keep all 64 slots
  // persistently mounted (swap only the inner <img>) pushed per-move
  // mutations UP — childList on the slot *plus* a data-piece-cell
  // attribute write per slot = 2 mutations where the mount/unmount was
  // 1. See `bench/playwright/mutation-audit.spec.ts` — the assertion
  // guards this.
  return (
    <div
      data-piece-square={algebraicOf(index)}
      data-piece-cell={cell}
      style={{
        ...SLOT_BASE_STYLE,
        gridColumnStart: col,
        gridRowStart: row,
        filter: `var(${cell <= 6 ? CSS_VARS.PIECE_FILTER_WHITE : CSS_VARS.PIECE_FILTER_BLACK}, none)`,
      }}
    >
      {pieces({ cell, square: index })}
    </div>
  );
}
const PieceSlot = memo(PieceSlotImpl);
PieceSlot.displayName = "PieceSlot";

/** Props for {@link PieceLayer}. */
export interface PieceLayerProps {
  readonly model: BoardModel;
  readonly orientation: Orientation;
  readonly pieces: PieceRenderer;
}

/**
 * CSS-grid container style. 8×8, stretches to fill the board; each
 * occupied slot drops in at its `gridColumnStart` / `gridRowStart`.
 * Frozen so the outer `<div>`'s prop identity is stable across
 * renders. Exported so `<StaticPieceLayer/>` can reuse it.
 */
export const CONTAINER_STYLE = Object.freeze({
  position: "absolute" as const,
  inset: 0,
  display: "grid" as const,
  gridTemplateColumns: "repeat(8, 1fr)",
  gridTemplateRows: "repeat(8, 1fr)",
  pointerEvents: "none" as const,
});

/** Memo boundary with no extra DOM; preserve square keys and paint order. */
const PieceRank = memo(function PieceRank({
  rank,
  word,
  orientation,
  pieces,
}: {
  readonly rank: number;
  readonly word: number;
  readonly orientation: Orientation;
  readonly pieces: PieceRenderer;
}) {
  const slots: React.ReactNode[] = [];
  for (let file = 0; file < 8; file++) {
    const cell = ((word >>> (file * 4)) & 15) as BoardCell;
    if (cell === 0) continue;
    const index = (rank * 8 + file) as SquareIndex;
    slots.push(
      <PieceSlot key={index} index={index} cell={cell} orientation={orientation} pieces={pieces} />,
    );
  }
  return <>{slots}</>;
});

const selectBoard = (snapshot: ReturnType<BoardModel["getSnapshot"]>) => snapshot.board;

/**
 * A single store subscription replaces 64 individual subscriptions.
 * Metadata-only commits reuse the board reference and do not render this
 * layer. A move changes at most four square glyphs, with rank-level
 * memoization skipping unchanged ranks.
 */
export const PieceLayer = memo(function PieceLayer({
  model,
  orientation,
  pieces,
}: PieceLayerProps) {
  const board = useBoardSlice(model, selectBoard);
  const ranks: React.ReactNode[] = [];
  for (let rank = 0; rank < 8; rank++) {
    let word = 0;
    const start = rank * 8;
    for (let file = 0; file < 8; file++) word |= (board[start + file] ?? 0) << (file * 4);
    ranks.push(
      <PieceRank key={rank} rank={rank} word={word} orientation={orientation} pieces={pieces} />,
    );
  }
  return (
    <div aria-hidden="true" style={CONTAINER_STYLE}>
      {ranks}
    </div>
  );
});
