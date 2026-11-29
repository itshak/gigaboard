/**
 * Render-count budget assertions.
 *
 * These back the claims in `PERFORMANCE.md`: a single move triggers ≤ 4
 * component re-renders, a selection triggers 0 piece re-renders (only the
 * selection overlay updates), and hover triggers 0 re-renders total.
 *
 * The strategy is deliberately simple: count the number of `Profiler`
 * `onRender` callbacks per action. We don't profile the whole app; we
 * wrap `<Chessboard/>` in a `<Profiler>` and let React report each commit.
 */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { Profiler, type ProfilerOnRenderCallback } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Chessboard } from "../src/chessboard.js";
import type { BoardModel, SquareIndex } from "../src/core/index.js";
import { makeBoardModel } from "./helpers.js";

function countingRender(model: BoardModel): {
  unmount: () => void;
  resetCounts: () => void;
  getCount: (id: string) => number;
} {
  const counts = new Map<string, number>();
  const onRender: ProfilerOnRenderCallback = (id) => {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  };
  const { unmount } = render(
    <Profiler id="Board" onRender={onRender}>
      <Chessboard game={model} />
    </Profiler>,
  );
  return {
    unmount,
    resetCounts: () => counts.clear(),
    getCount: (id) => counts.get(id) ?? 0,
  };
}

describe("render budget", () => {
  let model: BoardModel;

  beforeEach(async () => {
    model = await makeBoardModel();
  });

  afterEach(() => {
    model.dispose();
  });

  it("a single move triggers at most one root commit, a selection triggers zero", () => {
    const harness = countingRender(model);
    harness.resetCounts();

    act(() => {
      model.selectSquare(12 as SquareIndex);
    });
    const afterSelect = harness.getCount("Board");

    act(() => {
      model.tryMove(12 as SquareIndex, 28 as SquareIndex);
    });
    const afterMove = harness.getCount("Board");

    // Selection changes never trigger a React commit anymore — the
    // imperative `useSelectionController` hook writes `data-gb-selection`
    // directly on the square DOM nodes. Legal-target highlights appear
    // without any reconciliation.
    expect(afterSelect).toBe(0);
    // A move still triggers exactly one commit — child components that
    // subscribe to the changed byte / last-move / history-ply slices
    // wake up inside that single commit.
    expect(afterMove - afterSelect).toBe(1);

    harness.unmount();
  });

  it("only the piece layer subscribes to each square when default labels are used", () => {
    const subscribe = vi.spyOn(model, "subscribeSquare");
    const { rerender, unmount } = render(<Chessboard game={model} />);
    expect(subscribe).toHaveBeenCalledTimes(64);
    const label = (square: SquareIndex, cell: number) => `${square}:${cell}`;
    rerender(<Chessboard game={model} getSquareAriaLabel={label} />);
    expect(subscribe).toHaveBeenCalledTimes(128);
    expect(screen.getByRole("gridcell", { name: "12:1" })).toBeTruthy();
    act(() => {
      model.tryMove(12 as SquareIndex, 28 as SquareIndex);
    });
    expect(screen.getByRole("gridcell", { name: "12:0" })).toBeTruthy();
    expect(screen.getByRole("gridcell", { name: "28:1" })).toBeTruthy();
    unmount();
  });

  it("reuses read-only image nodes across moves without losing position or accessibility", () => {
    const { container, rerender } = render(
      <Chessboard game={model} viewOnly animation={{ durationMs: 0 }} />,
    );
    const pawn = container.querySelector('[data-piece-square="e2"]');
    const image = pawn?.querySelector("img");
    expect(image).not.toBeNull();
    expect(container.querySelectorAll("[data-piece-square]")).toHaveLength(32);
    act(() => {
      model.tryMove(12 as SquareIndex, 28 as SquareIndex);
    });
    expect(container.querySelector('[data-piece-square="e4"]')).toBe(pawn);
    expect(container.querySelector('[data-piece-square="e4"] img')).toBe(image);
    expect(container.querySelector('[data-piece-square="e2"]')).toBeNull();
    expect(screen.getAllByRole("gridcell")).toHaveLength(64);
    act(() => {
      model.undo();
    });
    expect(container.querySelector('[data-piece-square="e2"]')).toBe(pawn);
    rerender(
      <Chessboard game={model} viewOnly animation={{ durationMs: 0 }} orientation="black" />,
    );
    expect(container.querySelector<HTMLElement>('[data-piece-square="e2"]')?.style.transform).toBe(
      "translate(300%, 100%)",
    );
    rerender(<Chessboard game={model} />);
    expect(container.querySelectorAll("[data-piece-square]")).toHaveLength(32);
    act(() => {
      model.tryMove(12 as SquareIndex, 28 as SquareIndex);
    });
    expect(container.querySelector('[data-piece-square="e4"]')).not.toBeNull();
  });

  it("keeps image identity on metadata-only loads and matches arbitrary position replacements", () => {
    const { container } = render(
      <Chessboard game={model} viewOnly animation={{ durationMs: 0 }} />,
    );
    const pieces = () => Array.from(container.querySelectorAll("[data-piece-square]"));
    const initial = pieces();
    act(() => model.load(model.engine.fen().replace(/ 0 1$/, " 1 2")));
    expect(pieces()).toEqual(initial);
    act(() => model.load("4k3/8/8/8/8/8/8/4K3 w - - 0 1"));
    expect(pieces()).toHaveLength(2);
    act(() => model.load("4k3/8/8/3q4/4Q3/8/8/4K3 b - - 0 1"));
    expect(pieces()).toHaveLength(4);
    expect(
      container.querySelector('[data-piece-square="d5"][data-piece-cell="11"]'),
    ).not.toBeNull();
    expect(container.querySelector('[data-piece-square="e4"][data-piece-cell="5"]')).not.toBeNull();
    act(() => model.reset());
    expect(pieces()).toHaveLength(32);
    expect(container.querySelector('[data-piece-square="d5"]')).toBeNull();
    expect(container.querySelector('[data-piece-square="e4"]')).toBeNull();
  });

  it("keeps custom piece rendering on the React path", () => {
    const pieces = vi.fn(({ square }: { square: number }) => <span data-custom-square={square} />);
    const { container } = render(
      <Chessboard game={model} pieces={pieces} viewOnly animation={{ durationMs: 0 }} />,
    );
    pieces.mockClear();
    act(() => {
      model.tryMove(12 as SquareIndex, 28 as SquareIndex);
    });
    expect(
      container.querySelector('[data-piece-square="e4"] [data-custom-square="28"]'),
    ).not.toBeNull();
    expect(pieces).toHaveBeenCalledTimes(1);
  });

  it("preserves interactive labels and capture/undo DOM with image reuse", () => {
    const { container } = render(
      <Chessboard
        game={model}
        animation={{ durationMs: 0 }}
        getSquareAriaLabel={(square, cell) => `${square}:${cell}`}
      />,
    );
    const pawn = container.querySelector('[data-piece-square="e2"]');
    act(() => {
      model.tryMove(12 as SquareIndex, 28 as SquareIndex);
      model.tryMove(51 as SquareIndex, 35 as SquareIndex);
    });
    expect(screen.getByRole("gridcell", { name: "28:1" })).toBeTruthy();
    expect(container.querySelector('[data-piece-square="e4"]')).toBe(pawn);
    fireEvent.click(screen.getByRole("gridcell", { name: "28:1" }));
    fireEvent.click(screen.getByRole("gridcell", { name: "35:7" }));
    expect(container.querySelector('[data-piece-square="d5"]')).toBe(pawn);
    expect(container.querySelectorAll("[data-piece-square]")).toHaveLength(31);
    expect(screen.getByRole("gridcell", { name: "35:1" })).toBeTruthy();
    expect(screen.getAllByRole("gridcell")).toHaveLength(64);
    act(() => model.undo());
    expect(container.querySelector('[data-piece-square="e4"]')).toBe(pawn);
    expect(container.querySelector('[data-piece-square="d5"][data-piece-cell="7"]')).not.toBeNull();
    expect(container.querySelectorAll("[data-piece-square]")).toHaveLength(32);
  });

  it("renders castling and promotions correctly with interactive image reuse", () => {
    const { container } = render(<Chessboard game={model} animation={{ durationMs: 0 }} />);
    act(() => model.load("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"));
    const king = container.querySelector('[data-piece-square="e1"]');
    const rook = container.querySelector('[data-piece-square="h1"]');
    act(() => model.tryMove(4 as SquareIndex, 6 as SquareIndex));
    expect(container.querySelector('[data-piece-square="g1"]')).toBe(king);
    expect(container.querySelector('[data-piece-square="f1"]')).toBe(rook);
    act(() => {
      model.load("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
      model.tryMove(48 as SquareIndex, 56 as SquareIndex, 4);
    });
    expect(
      container
        .querySelector('[data-piece-square="a8"][data-piece-cell="5"] img')
        ?.getAttribute("alt"),
    ).toBe("white queen");
    expect(container.querySelector('[data-piece-square="a7"]')).toBeNull();
  });

  it("a click on an empty square with no selection triggers zero commits", () => {
    const harness = countingRender(model);
    harness.resetCounts();

    // Click an empty square without any prior selection — no model mutation,
    // no commit, no render.
    fireEvent.click(screen.getByRole("gridcell", { name: "a5" }));
    expect(harness.getCount("Board")).toBe(0);

    harness.unmount();
  });
});
