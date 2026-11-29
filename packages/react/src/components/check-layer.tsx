"use client";

/**
 * Red-glow highlight under the king when the side-to-move is in check.
 *
 * Subscribe to the checked king's square, or -1 when no highlight is
 * needed. Only scan the board while in check. Unchanged king squares
 * do not cause React commits. Pointer events remain disabled.
 */

import { memo } from "react";
import {
  BOARD_CELL_BK,
  BOARD_CELL_WK,
  type BoardModel,
  type BoardSnapshot,
  type SquareIndex,
} from "../core/index.js";
import { CSS_VARS } from "../default-theme.js";
import { useBoardSlice } from "../hooks/use-board-subscription.js";
import { positionOf } from "../lib/geometry.js";
import type { Orientation } from "../types.js";

function checkedKing(snapshot: BoardSnapshot): number {
  return snapshot.inCheck
    ? snapshot.board.indexOf(snapshot.turn === 0 ? BOARD_CELL_WK : BOARD_CELL_BK)
    : -1;
}

/** Props for {@link CheckLayer}. */
export interface CheckLayerProps {
  readonly model: BoardModel;
  readonly orientation: Orientation;
}

/**
 * Renders nothing when the side-to-move is not in check. When it is, draws
 * a single absolute-positioned div with a radial-gradient background over
 * the king's square.
 *
 * The scalar selector also avoids remounting a separate inner component
 * when a controlled position gives or resolves check.
 */
export const CheckLayer = memo(function CheckLayer({ model, orientation }: CheckLayerProps) {
  const kingSquare = useBoardSlice(model, checkedKing);
  if (kingSquare < 0) return null;
  const { x, y } = positionOf(kingSquare as SquareIndex, orientation);

  return (
    <div
      data-layer="check"
      aria-hidden="true"
      style={{
        position: "absolute",
        left: `${x}%`,
        top: `${y}%`,
        width: "12.5%",
        height: "12.5%",
        background: `var(${CSS_VARS.CHECK})`,
        pointerEvents: "none",
        zIndex: 2,
      }}
    />
  );
});
