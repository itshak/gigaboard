"use client";

import { memo, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import type { BoardModel, SquareIndex } from "../core/index.js";
import { CSS_VARS } from "../default-theme.js";
import { type PieceUrlTable, pieceLabel } from "../pieces/create-image-piece-set.js";
import type { Orientation, PieceRenderer } from "../types.js";
import {
  algebraicOf,
  CONTAINER_STYLE,
  gridCoord,
  PieceLayer,
  SLOT_BASE_STYLE,
} from "./piece-layer.js";

interface Props {
  readonly model: BoardModel;
  readonly orientation: Orientation;
  readonly pieces: PieceRenderer;
  readonly urls: PieceUrlTable;
}

const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/**
 * Only used for noninteractive, animation-disabled boards with a known
 * pure image renderer. React owns the container; the subscription owns
 * its children. SSR and initial hydration keep the usual React path.
 */
export const ReusedImageLayer = memo(function ReusedImageLayer(props: Props) {
  const client = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot);
  return client ? <ImageNodes {...props} /> : <PieceLayer {...props} />;
});

interface Slot {
  readonly cell: number;
  readonly node: HTMLDivElement;
}

function ImageNodes({ model, orientation, urls }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (root === null) return;
    const slots = new Array<Slot | undefined>(64);
    let previous: Uint8Array | undefined;

    const allocate = (cell: number): Slot => {
      const node = root.ownerDocument.createElement("div");
      Object.assign(node.style, SLOT_BASE_STYLE);
      node.style.filter = `var(${cell <= 6 ? CSS_VARS.PIECE_FILTER_WHITE : CSS_VARS.PIECE_FILTER_BLACK}, none)`;
      node.dataset["pieceCell"] = String(cell);
      const src = (urls as Record<number, string | undefined>)[cell];
      if (src !== undefined) {
        const img = root.ownerDocument.createElement("img");
        img.src = src;
        img.alt = pieceLabel(cell);
        img.draggable = false;
        Object.assign(img.style, {
          display: "block",
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          userSelect: "none",
        });
        node.appendChild(img);
      }
      return { cell, node };
    };

    const sync = (): void => {
      const board = model.getSnapshot().board;
      if (board === previous) return;
      previous = board;
      // First reserve unchanged pieces, then match removed nodes by role.
      // Matching need not identify the physical piece: images of one cell
      // code are interchangeable and no animation or drag state is active.
      const spare: Array<Slot[] | undefined> = [];
      const missing: number[] = [];
      for (let i = 0; i < 64; i++) {
        const cell = board[i] ?? 0;
        const old = slots[i];
        if (old?.cell === cell) continue;
        if (old !== undefined) {
          const bucket = spare[old.cell] ?? [];
          bucket.push(old);
          spare[old.cell] = bucket;
          slots[i] = undefined;
        }
        if (cell !== 0) missing.push(i);
      }
      for (const i of missing) {
        const cell = board[i]!;
        const slot = spare[cell]?.pop() ?? allocate(cell);
        const index = i as SquareIndex;
        const { col, row } = gridCoord(index, orientation);
        slot.node.dataset["pieceSquare"] = algebraicOf(index);
        slot.node.style.gridColumnStart = String(col);
        slot.node.style.gridRowStart = String(row);
        slots[i] = slot;
        if (slot.node.parentNode !== root) root.appendChild(slot.node);
      }
      for (const bucket of spare) {
        if (bucket !== undefined) for (const slot of bucket) slot.node.remove();
      }
    };
    const unsubscribe = model.subscribe(sync);
    sync();
    return () => {
      unsubscribe();
      root.replaceChildren();
    };
  }, [model, orientation, urls]);
  return <div ref={rootRef} aria-hidden="true" style={CONTAINER_STYLE} />;
}
