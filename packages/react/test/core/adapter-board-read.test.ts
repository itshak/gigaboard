import { expect, it } from "vitest";
import {
  createGigachessAdapter,
  type PieceType,
  type SquareIndex,
  unpackMove,
} from "../../src/core/index.js";
import { parseFenPlacement } from "../../src/fen.js";

it("reads identical board bytes to the FEN parser across legal walks, loads and undo", () => {
  const adapter = createGigachessAdapter();
  const out = new Uint8Array(64);
  let seed = 0x35cf3e19;
  const fens = [
    adapter.fen(),
    "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
    "4k3/P6P/8/3pP3/8/8/p6p/4K3 w - d6 0 1",
    "7k/8/8/8/8/8/8/K7 w - - 0 1",
  ];
  try {
    for (const fen of fens) {
      adapter.load(fen);
      for (let i = 0; i < 120; i++) {
        out.fill(255);
        adapter.readBoard(out);
        expect(out).toEqual(parseFenPlacement(adapter.fen()));
        const moves = adapter.legalMoves();
        if (moves.length === 0) break;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const move = unpackMove(moves[seed % moves.length]!);
        const played = adapter.makeMove(
          move.from as SquareIndex,
          move.to as SquareIndex,
          move.promo === 0 ? undefined : (move.promo as PieceType),
        );
        expect(played).not.toBeNull();
        if (i % 7 === 0) {
          expect(adapter.undo()).not.toBeNull();
          adapter.readBoard(out);
          expect(out).toEqual(parseFenPlacement(adapter.fen()));
        }
      }
    }
  } finally {
    adapter.dispose();
  }
});
