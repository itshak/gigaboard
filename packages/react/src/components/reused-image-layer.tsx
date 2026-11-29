"use client";

import { memo, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import type { BoardModel, SquareIndex } from "../core/index.js";
import { cancelAnimations } from "../hooks/use-animation.js";
import {
  PIECE_IMG_STYLE,
  type PieceUrlTable,
  pieceLabel,
} from "../pieces/create-image-piece-set.js";
import type { Orientation, PieceRenderer } from "../types.js";
import { algebraicOf, PieceLayer, pieceFilter } from "./piece-layer.js";

interface Props {
  readonly model: BoardModel;
  readonly orientation: Orientation;
  readonly pieces: PieceRenderer;
  readonly urls: PieceUrlTable;
  readonly animated: boolean;
}

const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/**
 * Used for a known pure image renderer, including animated read-only
 * boards on browsers supporting independent CSS translation. React owns the container; the subscription owns
 * its children. SSR and initial hydration keep the usual React path.
 */
export const ReusedImageLayer = memo(function ReusedImageLayer(props: Props) {
  const client = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot);
  return client &&
    (!props.animated || (typeof CSS !== "undefined" && CSS.supports("translate", "0px"))) ? (
    <ImageNodes {...props} />
  ) : (
    <PieceLayer {...props} />
  );
});

interface Slot {
  readonly cell: number;
  readonly node: HTMLDivElement;
}

function ImageNodes({ model, orientation, urls, animated }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (root === null) return;
    const slots = new Array<Slot | undefined>(64);
    let previous: Uint8Array | undefined;
    const mask = orientation === "white" ? 56 : 7;
    // Scratch arrays belong to this subscription; no allocation on ordinary
    // commits. sync never calls back into the model.
    const spare: Slot[] = [];
    const missing: number[] = [];

    const allocate = (cell: number): Slot => {
      const node = root.ownerDocument.createElement("div");
      // This path only renders a block image filling the wrapper, so
      // flex alignment and a container-query sizing context do no work.
      Object.assign(node.style, {
        pointerEvents: "none",
        position: "absolute",
        top: "0",
        left: "0",
        width: "12.5%",
        height: "12.5%",
      });
      node.style.filter = pieceFilter(cell);
      node.dataset["pieceCell"] = String(cell);
      const src = (urls as Record<number, string | undefined>)[cell];
      if (src !== undefined) {
        const img = root.ownerDocument.createElement("img");
        img.src = src;
        img.alt = pieceLabel(cell);
        img.draggable = false;
        Object.assign(img.style, PIECE_IMG_STYLE);
        node.appendChild(img);
      }
      return { cell, node };
    };

    const sync = (): void => {
      const board = model.getSnapshot().board;
      const before = previous;
      if (board === before) return;
      previous = board;
      // First reserve unchanged pieces, then match removed nodes by role.
      // Matching is by visual piece identity. Cancel stale glides before
      // moving a reused node; the existing runner animates exact descriptors.
      spare.length = missing.length = 0;
      for (let i = 0; i < 64; i++) {
        const cell = board[i] ?? 0;
        if ((before?.[i] ?? 0) === cell) continue;
        const old = slots[i];
        if (old !== undefined) {
          spare.push(old);
          slots[i] = undefined;
        }
        if (cell !== 0) missing.push(i);
      }
      for (const i of missing) {
        const cell = board[i]!;
        const found = spare.findIndex((slot) => slot.cell === cell);
        const slot = found === -1 ? allocate(cell) : spare.splice(found, 1)[0]!;
        const index = i as SquareIndex;
        const display = i ^ mask;
        const x = (display & 7) * 100;
        const y = (display >> 3) * 100;
        // A drag may have dimmed the source; the new destination must
        // be fully visible even during an external position update.
        if (slot.node.style.opacity) slot.node.style.opacity = "";
        slot.node.dataset["pieceSquare"] = algebraicOf(index);
        if (animated) {
          cancelAnimations(slot.node);
          // Independent translate establishes the final position; WAAPI
          // transform keyframes add the existing source-to-target glide.
          slot.node.style.translate = `${x}% ${y}%`;
        } else {
          slot.node.style.transform = `translate(${x}%, ${y}%)`;
        }
        slots[i] = slot;
        if (slot.node.parentNode !== root) root.appendChild(slot.node);
      }
      for (const slot of spare) slot.node.remove();
      spare.length = 0;
    };
    const unsubscribe = model.subscribe(sync);
    sync();
    return () => {
      unsubscribe();
      root.replaceChildren();
    };
  }, [model, orientation, urls, animated]);
  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
}
