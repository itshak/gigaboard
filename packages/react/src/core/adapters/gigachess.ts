/**
 * Synchronous engine adapter wrapping `gigachess`.
 *
 * Provides a zero-WASM, pure JavaScript chess engine adapter with instant
 * synchronous initialization (<0.5 ms), incremental { lo, hi } Zobrist hashing,
 * and canonical King-captures-Rook castling representation (Move2).
 */

import {
  Board,
  ensureMagicTablesLoaded,
  ensureZobristLoaded,
  isCheckmate,
  isFiftyMoveDraw,
  isInsufficientMaterial,
  isLegal,
  isStalemate,
  isThreefoldRepetition,
  makeSan,
  type Position,
  type Role,
} from "gigachess";
import type { EngineAdapter } from "../engine-adapter.js";
import type { PackedMove, PieceType, SquareIndex, ZobristKey } from "../types.js";
import { Color, NULL_MOVE_WORD, unpackMove } from "../types.js";

// Eagerly trigger background loading of magic and zobrist tables
void ensureMagicTablesLoaded().catch(() => {});
void ensureZobristLoaded().catch(() => {});

/**
 * Preload gigachess sliding-attack magic tables and Polyglot Zobrist tables ahead of time.
 */
export function preloadGigachessAdapter(): Promise<void> {
  return Promise.all([ensureMagicTablesLoaded(), ensureZobristLoaded()]).then(() => undefined);
}

function promoRole(code: number): Role | undefined {
  switch (code) {
    case 1:
      return 1 as Role; // Knight
    case 2:
      return 2 as Role; // Bishop
    case 3:
      return 3 as Role; // Rook
    case 4:
      return 4 as Role; // Queen
    default:
      return undefined;
  }
}

/** Write one role from its 64-bit (two 32-bit halves) occupancy. */
function writeRole(
  out: Uint8Array,
  role: { readonly lo: number; readonly hi: number },
  whiteCell: number,
  whiteLo: number,
  whiteHi: number,
): void {
  let lo = role.lo;
  let hi = role.hi;
  while (lo !== 0) {
    const bit = lo & -lo;
    out[31 - Math.clz32(bit)] = (whiteLo & bit) !== 0 ? whiteCell : whiteCell + 6;
    lo &= lo - 1;
  }
  while (hi !== 0) {
    const bit = hi & -hi;
    out[63 - Math.clz32(bit)] = (whiteHi & bit) !== 0 ? whiteCell : whiteCell + 6;
    hi &= hi - 1;
  }
}

/**
 * Own a native mutable board. The public Chess façade eagerly constructs
 * SAN, two position snapshots and a verbose object (including two FENs)
 * on every move and undo. GigaBoard only needs the packed word and undo.
 */
export function createGigachessAdapter(fen?: string): EngineAdapter {
  let board = new Board(fen);
  let cachedFen: string | undefined;
  const legalMoveScratch = new Uint16Array(256);
  const plyStack: { word: PackedMove; undo: ReturnType<Board["makeMove"]> }[] = [];

  // Keep exact position equality for repetition (not a hash-only guess).
  // Match the former Chess history: only ordinary moves are recorded,
  // with the position before the first ordinary move as the initial entry.
  const repetitionHistory: Position[] = [];

  const currentFen = (): string => {
    if (cachedFen !== undefined) return cachedFen;
    let value = board.toFen();
    const ep = board.epSquare;
    if (ep !== null) {
      // Only two adjacent pawn origins can capture en passant.
      // Same legality predicate as GigaChess's exact repetition EP check;
      // avoid generating the complete move list for a FEN read.
      const base = ep + (board.turn === 0 ? -8 : 8);
      let legalEp = false;
      for (let from = base - 1; from <= base + 1; from += 2) {
        if (
          from >= 0 &&
          from < 64 &&
          Math.abs((from & 7) - (ep & 7)) === 1 &&
          board.roleAt(from) === 0 &&
          board.colorAt(from) === board.turn &&
          isLegal(board.pos, { from, to: ep })
        ) {
          legalEp = true;
          break;
        }
      }
      if (!legalEp) {
        const fields = value.split(" ");
        fields[3] = "-";
        value = fields.join(" ");
      }
    }
    cachedFen = value;
    return value;
  };

  const clearHistory = (): void => {
    plyStack.length = 0;
    repetitionHistory.length = 0;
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
      from > 63 ||
      to < 0 ||
      to > 63
    )
      return null;
    const role = board.roleAt(from);
    if (role === undefined || board.colorAt(from) !== board.turn || from === to) return null;
    const requestedPromotion =
      promotion !== undefined && promotion >= 1 && promotion <= 4 ? promotion : 4;
    let selected: PackedMove | null = null;
    if (role !== 5) {
      // The pinned GigaChess version checks a single non-king origin with
      // its singlePieceContext. Keep the full generator for king moves
      // and castling, whose canonical rook targets need extra handling.
      const promo =
        role === 0 && to >> 3 === (board.turn === 0 ? 7 : 0) ? requestedPromotion : 0;
      const promotedRole = promoRole(promo);
      if (promo !== 0 && promotedRole === undefined) return null;
      if (
        !isLegal(board.pos, {
          from,
          to,
          ...(promotedRole !== undefined ? { promotion: promotedRole } : {}),
        })
      )
        return null;
      selected = (from | (to << 6) | (promo << 12)) as PackedMove;
    } else {
      // Native king moves use the king-to-rook encoding for castling.
      let target: number = to;
      if (from === 4 || from === 60) {
        if (to === from + 2) target = from + 3;
        if (to === from - 2) target = from - 4;
      }
      for (const word of board.legalMoves(legalMoveScratch)) {
        if ((word & 63) === from && ((word >>> 6) & 63) === target) {
          selected = word as PackedMove;
          break;
        }
      }
      if (selected === null) return null;
    }
    if (repetitionHistory.length === 0) repetitionHistory.push(board.toPosition());
    const undo = board.makeMove(selected);
    plyStack.push({ word: selected, undo });
    repetitionHistory.push(board.toPosition());
    cachedFen = undefined;
    return selected;
  };

  const undo = (): PackedMove | null => {
    const top = plyStack.pop();
    if (top === undefined) return null;
    board.unmakeMove(top.undo);
    if (top.word !== NULL_MOVE_WORD) {
      repetitionHistory.pop();
      if (repetitionHistory.length === 1) repetitionHistory.length = 0;
    }
    cachedFen = undefined;
    return top.word;
  };

  // The native Move2 generator already uses canonical castling targets and
  // promotion codes. Do not construct SAN, FEN or verbose chess.js objects
  // just to paint legal-target rings. The scratch buffer never escapes.
  const legalMoves = (from?: SquareIndex): readonly PackedMove[] => {
    const moves = board.legalMoves(legalMoveScratch);
    const out: PackedMove[] = [];
    for (let i = 0; i < moves.length; i++) {
      const word = moves[i]!;
      if (from === undefined || (word & 0x3f) === from) {
        out.push(word as PackedMove);
      }
    }
    return out;
  };

  const readBoard = (out: Uint8Array): void => {
    if (typeof process !== "undefined" && process.env?.["NODE_ENV"] !== "production") {
      if (out.length !== 64) {
        throw new RangeError("readBoard: out.length must be 64");
      }
    }
    out.fill(0);
    const b = board;
    const whiteLo = b.white.lo;
    const whiteHi = b.white.hi;

    // Walk only occupied bits, once per role. Avoid 64 pieceAt() calls,
    // role searches and temporary piece/square-set objects per snapshot.
    writeRole(out, b.pawn, 1, whiteLo, whiteHi);
    writeRole(out, b.knight, 2, whiteLo, whiteHi);
    writeRole(out, b.bishop, 3, whiteLo, whiteHi);
    writeRole(out, b.rook, 4, whiteLo, whiteHi);
    writeRole(out, b.queen, 5, whiteLo, whiteHi);
    writeRole(out, b.king, 6, whiteLo, whiteHi);
  };

  const makeNullMove = (): PackedMove | null => {
    try {
      const undo = board.makeNullMove();
      plyStack.push({ word: NULL_MOVE_WORD, undo });
      cachedFen = undefined;
      return NULL_MOVE_WORD;
    } catch {
      return null;
    }
  };

  const san = (move: PackedMove): string => {
    const { from, to, promo } = unpackMove(move);
    const role = promoRole(promo);
    return makeSan(
      {
        from,
        to,
        ...(role !== undefined ? { promotion: role } : {}),
      },
      board.pos,
    );
  };

  return {
    makeMove,
    undo,
    makeNullMove,
    legalMoves,
    readBoard,
    fen: currentFen,
    turn: () => (board.turn === 0 ? Color.White : Color.Black),
    hash: (): ZobristKey => board.zobrist(),
    inCheck: () => board.inCheck(),
    san,
    isGameOver: () => {
      const pos = board.pos;
      return (
        isCheckmate(pos) ||
        isStalemate(pos) ||
        // With any pawn, rook or queen on the board, the upstream
        // insufficient-material predicate always returns false.
        ((board.pawn.lo |
          board.pawn.hi |
          board.rook.lo |
          board.rook.hi |
          board.queen.lo |
          board.queen.hi) ===
          0 &&
          isInsufficientMaterial(pos)) ||
        isFiftyMoveDraw(pos) ||
        isThreefoldRepetition(repetitionHistory)
      );
    },
    load: (f: string): void => {
      // Construct first so a rejected FEN does not discard the old game.
      board = new Board(f);
      cachedFen = undefined;
      clearHistory();
    },
    reset: (): void => {
      board = new Board();
      cachedFen = undefined;
      clearHistory();
    },
    dispose: clearHistory,
  };
}
