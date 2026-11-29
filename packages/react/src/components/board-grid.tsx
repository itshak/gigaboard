"use client";

/**
 * The 8×8 grid of {@link Square} cells. Laid out with CSS Grid so browser
 * layout does all the work; we just emit the squares in the right order
 * based on orientation.
 *
 * The grid is static and never re-renders after mount. Dynamic content
 * (highlights, pieces, coordinates) lives on absolutely-positioned sibling
 * layers inside the board container.
 */

import { memo, type ReactNode, useEffect, useMemo } from "react";
import type { BoardCell, BoardModel, SquareIndex } from "../core/index.js";
import { buildSquareOrder } from "../lib/geometry.js";
import type { Orientation, SquareContext } from "../types.js";
import { Square } from "./square.js";

/** Singleton id used to dedupe the injected focus-ring style element. */
const FOCUS_STYLE_ID = "gb-focus-ring-styles";

/**
 * Inject the keyboard-focus ring CSS once per document. SSR-safe
 * (early-returns when there's no `document`). The rule uses
 * `:focus-visible` so the ring only appears for genuine keyboard
 * navigation — page-load hydration, programmatic focus without prior
 * keyboard activity, and pointer clicks all keep it hidden.
 */
function injectFocusRingStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(FOCUS_STYLE_ID) !== null) return;
  const style = document.createElement("style");
  style.id = FOCUS_STYLE_ID;
  style.textContent = `
[data-gb-square]:focus-visible {
  box-shadow: inset 0 0 0 3px rgba(255, 206, 76, 0.95);
}
`;
  document.head.appendChild(style);
}

/** Props for {@link BoardGrid}. */
export interface BoardGridProps {
  readonly orientation: Orientation;
  readonly onSquareClick: (index: SquareIndex) => void;
  readonly renderSquare?: ((ctx: SquareContext) => ReactNode) | undefined;
  readonly ariaLabel?: string | undefined;
  /**
   * Index of the square that currently owns the roving `tabindex=0`.
   * `null` means no cell in the grid is focused — the user hasn't Tabbed
   * into the board yet.
   */
  readonly focusedSquare: SquareIndex | null;
  /**
   * Stable setter that receives each square's DOM node on mount /
   * unmount. The selection controller uses the resulting refs array to
   * paint highlights imperatively — no React state, no reconciliation.
   */
  readonly setSquareRef?: ((index: SquareIndex, el: HTMLElement | null) => void) | undefined;
  /**
   * Flip the grid into a declarative, non-interactive mode. Emits
   * `aria-readonly="true"` for assistive tech and mirrors the shape of
   * the server-rendered `StaticChessboard` so a `viewOnly` client board
   * reads the same as an SSR'd one.
   */
  readonly readOnly?: boolean | undefined;
  readonly model?: BoardModel | null | undefined;
  readonly getSquareAriaLabel?: ((square: SquareIndex, cell: BoardCell) => string) | undefined;
  readonly onSquareFocus?: ((square: SquareIndex, cell: BoardCell) => void) | undefined;
}

/**
 * The static 8×8 grid. Re-renders only on orientation / focus changes.
 * When `focusedSquare` flips, only the two affected `Square` children
 * re-render (old + new) thanks to `React.memo` on `Square`.
 */
export const BoardGrid = memo(function BoardGrid({
  orientation,
  onSquareClick,
  renderSquare,
  ariaLabel,
  focusedSquare,
  setSquareRef,
  readOnly,
  model,
  getSquareAriaLabel,
  onSquareFocus,
}: BoardGridProps) {
  useEffect(injectFocusRingStyles, []);
  const squares = useMemo(() => buildSquareOrder(orientation), [orientation]);

  return (
    <div
      role="grid"
      aria-label={ariaLabel ?? "Chess board"}
      aria-rowcount={8}
      aria-colcount={8}
      {...(readOnly === true ? { "aria-readonly": true } : {})}
      style={{
        position: "absolute",
        inset: 0,
        display: "grid",
        gridTemplateColumns: "repeat(8, 1fr)",
        gridTemplateRows: "repeat(8, 1fr)",
      }}
    >
      {squares.map((index) => (
        <Square
          key={index}
          index={index}
          onClick={onSquareClick}
          isFocused={focusedSquare === index}
          model={model}
          getSquareAriaLabel={getSquareAriaLabel}
          onFocus={onSquareFocus}
          {...(renderSquare !== undefined ? { renderSquare } : {})}
          {...(setSquareRef !== undefined ? { setSquareRef } : {})}
        />
      ))}
    </div>
  );
});
