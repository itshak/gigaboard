/** Direct native Board96 engine; no legacy Position copies or FEN conversion on moves. */
import {
  Board,
  ensureMagicTablesLoaded,
  ensureZobristLoaded,
  Color as NativeColor,
  zobristTablesLoaded,
} from "gigachess";
import type { EngineAdapter } from "../engine-adapter.js";
import type { PackedMove, PieceType, SquareIndex, ZobristKey } from "../types.js";
import { Color, NULL_MOVE_WORD } from "../types.js";

void ensureMagicTablesLoaded().catch(() => {});
void ensureZobristLoaded().catch(() => {});

export function preloadGigachessAdapter(): Promise<void> {
  return Promise.all([ensureMagicTablesLoaded(), ensureZobristLoaded()]).then(() => undefined);
}

export function createGigachessAdapter(fen?: string): EngineAdapter {
  let board = Board.fromFen(fen);
  let cachedFen: string | undefined;
  const legalMoveScratch = new Uint16Array(256);
  // Immutable ownership across the history: only the newly cloned board
  // is mutated. Undo and repetition share the prior snapshot, so each
  // transition needs one Board96 allocation, not two.
  const stack: { word: PackedMove; prior: Board }[] = [];
  const repetition: Board[] = [];
  const clearHistory = () => {
    stack.length = 0;
    repetition.length = 0;
  };

  const canonicalWord = (from: number, to: number, promo = 0): number => {
    if (
      (from === 4 || from === 60) &&
      (to === from + 2 || to === from - 2) &&
      board.roleAt(from) === 5 &&
      board.colorAt(from) === board.turn &&
      !board.isChess960
    ) {
      to = to > from ? from + 3 : from - 4;
    }
    return from | (to << 6) | (promo << 12);
  };
  const apply = (word: PackedMove): PackedMove => {
    const prior = board;
    if (word !== NULL_MOVE_WORD && repetition.length === 0) repetition.push(prior);
    board = prior.clone();
    board.playTrusted(word);
    stack.push({ word, prior });
    if (word !== NULL_MOVE_WORD) repetition.push(board);
    cachedFen = undefined;
    return word;
  };
  const makeMove = (
    from: SquareIndex,
    to: SquareIndex,
    promotion?: PieceType,
  ): PackedMove | null => {
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      to < 0 ||
      from > 63 ||
      to > 63 ||
      from === to
    )
      return null;
    const role = board.roleAt(from);
    if (role < 0 || board.colorAt(from) !== board.turn) return null;
    const requested = promotion !== undefined && promotion >= 1 && promotion <= 4 ? promotion : 4;
    const promo =
      role === 0 && to >>> 3 === (board.turn === NativeColor.White ? 7 : 0) ? requested : 0;
    if (!Number.isInteger(promo)) return null;
    const word = canonicalWord(from, to, promo);
    return board.isLegal(word) ? apply(word as PackedMove) : null;
  };
  const undo = (): PackedMove | null => {
    const top = stack.pop();
    if (!top) return null;
    board = top.prior;
    if (top.word !== NULL_MOVE_WORD) {
      repetition.pop();
      if (repetition.length === 1) repetition.length = 0;
    }
    cachedFen = undefined;
    return top.word;
  };
  const currentFen = (): string => {
    if (cachedFen !== undefined) return cachedFen;
    let value = board.toFen();
    if (board.epSquare !== null && !board.hasLegalEp()) {
      // The native FEN is canonical: the only space-delimited square
      // field is en passant. Avoid allocating a six-element field array.
      value = value.replace(/ [a-h][36] /, " - ");
    }
    cachedFen = value;
    return value;
  };
  return {
    makeMove,
    undo,
    makeNullMove: () => (board.isLegal(NULL_MOVE_WORD) ? apply(NULL_MOVE_WORD) : null),
    legalMoves: (from?: SquareIndex) => {
      const n = board.legalMovesInto(legalMoveScratch),
        result: PackedMove[] = [];
      for (let i = 0; i < n; i++) {
        const word = legalMoveScratch[i]!;
        if (from === undefined || (word & 63) === from) result.push(word as PackedMove);
      }
      return result;
    },
    readBoard: (out) => board.readPieces(out),
    fen: currentFen,
    turn: () => (board.turn === NativeColor.White ? Color.White : Color.Black),
    hash: (): ZobristKey => (zobristTablesLoaded() ? board.zobrist() : { lo: 0, hi: 0 }),
    inCheck: () => board.inCheck(),
    san: (word) =>
      word === NULL_MOVE_WORD
        ? "--"
        : board.toSan(canonicalWord(word & 63, (word >>> 6) & 63, word >>> 12)),
    isGameOver: () => {
      if (
        board.isFiftyMoveDraw() ||
        board.isInsufficientMaterial() ||
        board.countLegalMoves() === 0
      )
        return true;
      if (repetition.length < 3) return false;
      const last = repetition[repetition.length - 1]!;
      let count = 0;
      for (const prior of repetition)
        if (prior.equalsForRepetition(last) && ++count >= 3) return true;
      return false;
    },
    load: (f) => {
      board = Board.fromFen(f);
      cachedFen = undefined;
      clearHistory();
    },
    reset: () => {
      board = Board.fromFen();
      cachedFen = undefined;
      clearHistory();
    },
    dispose: clearHistory,
  };
}
