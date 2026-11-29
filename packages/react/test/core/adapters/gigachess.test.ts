import { Chess } from "gigachess/chessjs";
import { describe, expect, it } from "vitest";
import {
  BOARD_CELL_EMPTY,
  BOARD_CELL_WK,
  BOARD_CELL_WP,
  Color,
  createGigachessAdapter,
  type PieceType,
  packMove,
  preloadGigachessAdapter,
  type SquareIndex,
  unpackMove,
} from "../../../src/core/index.js";

const E2 = 12 as SquareIndex;
const E4 = 28 as SquareIndex;

describe("createGigachessAdapter", () => {
  it("initialises synchronously at the starting position on frame 0", () => {
    // Note: fully synchronous, no await
    const engine = createGigachessAdapter();
    try {
      expect(engine.turn()).toBe(Color.White);
      expect(engine.inCheck()).toBe(false);
      expect(engine.isGameOver()).toBe(false);
      const buf = new Uint8Array(64);
      engine.readBoard(buf);
      expect(buf[E2]).toBe(BOARD_CELL_WP);
      expect(buf[4]).toBe(BOARD_CELL_WK);
      expect(buf[36]).toBe(BOARD_CELL_EMPTY);
    } finally {
      engine.dispose();
    }
  });

  it("makes and undoes moves, tracking turn + Zobrist hash", () => {
    const engine = createGigachessAdapter();
    try {
      const h0 = engine.hash();
      const m = engine.makeMove(E2, E4);
      expect(m).not.toBeNull();
      expect(engine.turn()).toBe(Color.Black);

      const h1 = engine.hash();
      if (typeof h0 === "object" && typeof h1 === "object") {
        expect(h1.lo !== h0.lo || h1.hi !== h0.hi).toBe(true);
      } else {
        expect(h1).not.toBe(h0);
      }

      const undone = engine.undo();
      expect(undone).toBe(m);
      expect(engine.turn()).toBe(Color.White);

      const h2 = engine.hash();
      if (typeof h0 === "object" && typeof h2 === "object") {
        expect(h2.lo).toBe(h0.lo);
        expect(h2.hi).toBe(h0.hi);
      } else {
        expect(h2).toBe(h0);
      }
    } finally {
      engine.dispose();
    }
  });

  it("returns null on an illegal move rather than throwing", () => {
    const engine = createGigachessAdapter();
    try {
      expect(engine.makeMove(E2, 36 as SquareIndex)).toBeNull();
    } finally {
      engine.dispose();
    }
  });

  it("canonicalizes castling output to King-captures-Rook for e1g1 and e1h1", () => {
    const fen = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
    // 1. Moving king to g1 returns canonical e1h1 (4 -> 7)
    const engine1 = createGigachessAdapter(fen);
    expect(engine1.san(packMove(4, 7))).toBe("O-O");
    expect(engine1.san(packMove(4, 6))).toBe("O-O");
    const m1 = engine1.makeMove(4 as SquareIndex, 6 as SquareIndex);
    expect(m1).not.toBeNull();
    const unpacked1 = unpackMove(m1!);
    expect(unpacked1.from).toBe(4);
    expect(unpacked1.to).toBe(7); // Canonical King-captures-Rook

    // Undoing returns canonical King-captures-Rook
    const undone1 = engine1.undo();
    expect(undone1).not.toBeNull();
    expect(unpackMove(undone1!).to).toBe(7);

    // 2. Moving king onto rook h1 returns canonical e1h1 (4 -> 7)
    const engine2 = createGigachessAdapter(fen);
    const m2 = engine2.makeMove(4 as SquareIndex, 7 as SquareIndex);
    expect(m2).not.toBeNull();
    const unpacked2 = unpackMove(m2!);
    expect(unpacked2.from).toBe(4);
    expect(unpacked2.to).toBe(7);

    // 3. Queenside: e1c1 and e1a1 return canonical e1a1 (4 -> 0)
    const engine3 = createGigachessAdapter(fen);
    expect(engine3.san(packMove(4, 0))).toBe("O-O-O");
    expect(engine3.san(packMove(4, 2))).toBe("O-O-O");
    const m3 = engine3.makeMove(4 as SquareIndex, 2 as SquareIndex);
    expect(m3).not.toBeNull();
    expect(unpackMove(m3!).to).toBe(0);
  });

  it("preloadGigachessAdapter resolves cleanly", async () => {
    await expect(preloadGigachessAdapter()).resolves.toBeUndefined();
  });
});

it("native packed legal moves match the previous verbose adapter across positions", () => {
  const engine = createGigachessAdapter();
  const fens = [
    engine.fen(),
    "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
    "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1",
    "4k3/P6P/8/3pP3/8/8/p6p/4K3 w - d6 0 1",
    "4k3/8/8/8/8/8/4R3/4K3 b - - 0 1",
  ];
  const square = (s: string) => (s.charCodeAt(1) - 49) * 8 + s.charCodeAt(0) - 97;
  let seed = 17;
  try {
    for (const fen of fens) {
      engine.load(fen);
      for (let ply = 0; ply < 40; ply++) {
        const verbose = new Chess(engine.fen()).moves({ verbose: true });
        const expected = verbose
          .map((m) => {
            if (m.flags.includes("k"))
              return packMove(m.color === "w" ? 4 : 60, m.color === "w" ? 7 : 63);
            if (m.flags.includes("q"))
              return packMove(m.color === "w" ? 4 : 60, m.color === "w" ? 0 : 56);
            return packMove(
              square(m.from),
              square(m.to),
              m.promotion ? " nbrq".indexOf(m.promotion) : 0,
            );
          })
          .sort((a, b) => a - b);
        const actual = engine.legalMoves();
        expect([...actual].sort((a, b) => a - b)).toEqual(expected);
        for (let from = 0; from < 64; from++) {
          expect([...engine.legalMoves(from as SquareIndex)].sort((a, b) => a - b)).toEqual(
            expected.filter((m) => (m & 63) === from),
          );
        }
        if (!actual.length) break;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const move = unpackMove(actual[seed % actual.length]!);
        expect(
          engine.makeMove(
            move.from as SquareIndex,
            move.to as SquareIndex,
            move.promo === 0 ? undefined : (move.promo as PieceType),
          ),
        ).not.toBeNull();
      }
    }
  } finally {
    engine.dispose();
  }
});

it("cached FEN is canonical and invalidated across all mutation paths", () => {
  const engine = createGigachessAdapter();
  const start = engine.fen();
  expect(engine.fen()).toBe(start);
  expect(engine.makeMove(E2, E4)).not.toBeNull();
  const after = engine.fen();
  expect(after).not.toBe(start);
  expect(after).toBe(new Chess(after).fen());
  expect(engine.makeMove(E2, E4)).toBeNull();
  expect(engine.fen()).toBe(after);
  expect(engine.makeNullMove?.()).not.toBeNull();
  expect(engine.fen()).not.toBe(after);
  expect(engine.undo()).not.toBeNull();
  expect(engine.fen()).toBe(after);
  expect(engine.undo()).not.toBeNull();
  expect(engine.fen()).toBe(start);
  const raw = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
  engine.load(raw);
  expect(engine.fen()).toBe(new Chess(raw).fen());
  expect(() => engine.load("invalid")).toThrow();
  expect(engine.fen()).toBe(new Chess(raw).fen());
  engine.reset();
  expect(engine.fen()).toBe(start);
  engine.dispose();
});

describe("native execution parity with the GigaChess facade", () => {
  const square = (s: string) => ((s.charCodeAt(1) - 49) * 8 + s.charCodeAt(0) - 97) as SquareIndex;
  const starts = [
    new Chess().fen(),
    "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
    "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1",
    "4k3/P6P/8/3pP3/8/8/p6p/4K3 w - d6 0 1",
    "k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1",
    "4k3/8/8/8/8/8/4R3/4K3 b - - 99 80",
  ];
  it("matches position, SAN, check, terminal state, hash and reverse replay", () => {
    let seed = 12345;
    for (const fen of starts) {
      for (let game = 0; game < 8; game++) {
        const reference = new Chess(fen);
        const engine = createGigachessAdapter(fen);
        const words: number[] = [];
        const verify = () => {
          expect(engine.fen()).toBe(reference.fen());
          expect(engine.hash()).toEqual(reference.zobrist());
          expect(engine.inCheck()).toBe(reference.inCheck());
          expect(engine.isGameOver()).toBe(reference.isGameOver());
        };
        try {
          verify();
          for (let ply = 0; ply < 80; ply++) {
            const moves = reference.moves({ verbose: true });
            if (!moves.length || reference.isGameOver()) break;
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const m = moves[seed % moves.length]!;
            const promotion = m.promotion ? (" nbrq".indexOf(m.promotion) as PieceType) : undefined;
            const from = square(m.from);
            const to = square(m.to);
            const expectedWord = m.flags.includes("k")
              ? packMove(m.color === "w" ? 4 : 60, m.color === "w" ? 7 : 63)
              : m.flags.includes("q")
                ? packMove(m.color === "w" ? 4 : 60, m.color === "w" ? 0 : 56)
                : packMove(from, to, promotion ?? 0);
            expect(engine.san(expectedWord)).toBe(m.san);
            const word = engine.makeMove(from, to, promotion);
            expect(word).toBe(expectedWord);
            expect(word).not.toBeNull();
            words.push(word!);
            expect(
              reference.move({
                from: m.from,
                to: m.to,
                ...(m.promotion ? { promotion: m.promotion } : {}),
              }),
            ).not.toBeNull();
            verify();
          }
          while (words.length > 0) {
            expect(engine.undo()).toBe(words.pop());
            expect(reference.undo()).not.toBeNull();
            verify();
          }
          expect(engine.undo()).toBeNull();
        } finally {
          engine.dispose();
        }
      }
    }
  });

  it("matches the full generator for every attempted move in tactical positions", () => {
    const engine = createGigachessAdapter();
    const cases = [
      ...starts,
      "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
      "4k3/8/8/8/1b6/8/4r3/4K3 w - - 0 1",
      "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1",
      "4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1",
    ];
    try {
      for (const fen of cases) {
        engine.load(fen);
        const expectedFen = engine.fen();
        const expectedHash = engine.hash();
        const words = engine.legalMoves();
        const board = new Uint8Array(64);
        engine.readBoard(board);
        for (let from = 0; from < 64; from++) {
          for (let to = 0; to < 64; to++) {
            let target = to;
            if ((from === 4 || from === 60) && (board[from] === 6 || board[from] === 12)) {
              if (to === from + 2) target = from + 3;
              if (to === from - 2) target = from - 4;
            }
            const expected =
              words.find((word) => {
                const move = unpackMove(word);
                return (
                  move.from === from && move.to === target && (move.promo === 0 || move.promo === 4)
                );
              }) ?? null;
            const actual = engine.makeMove(from as SquareIndex, to as SquareIndex);
            if (actual !== expected) {
              throw new Error(`Mismatch for ${fen}: ${from} -> ${to}: ${actual} vs ${expected}`);
            }
            if (actual !== null) expect(engine.undo()).toBe(actual);
          }
        }
        expect(engine.fen()).toBe(expectedFen);
        expect(engine.hash()).toEqual(expectedHash);
      }
    } finally {
      engine.dispose();
    }
  });

  it("normalizes en-passant FEN fields exactly like the facade", () => {
    const cases = [
      // No adjacent pawn, legal capture, pinned capture, two candidates.
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
      "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1",
      "k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1",
      "k3r3/8/8/2PpP3/8/8/8/4K3 w - d6 0 1",
      "4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1",
      "4k3/8/8/8/Pp6/8/8/4K3 b - a3 0 1",
      "4k3/8/8/6Pp/8/8/8/4K3 w - h6 0 1",
      // No wraparound capture from the opposite edge.
      "4k3/8/8/p6P/8/8/8/4K3 w - a6 0 1",
      "4k3/8/8/8/p6P/8/8/4K3 b - h3 0 1",
    ];
    const engine = createGigachessAdapter();
    try {
      for (const fen of cases) {
        engine.load(fen);
        expect(engine.fen(), fen).toBe(new Chess(fen).fen());
        expect(engine.fen(), fen).toBe(new Chess(fen).fen());
      }
    } finally {
      engine.dispose();
    }
  });

  it("keeps terminal-state parity for mate, stalemate, draws and live positions", () => {
    const cases = [
      "7k/6Q1/6K1/8/8/8/8/8 b - - 0 1",
      "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1",
      "4k3/8/8/8/8/8/8/4K3 w - - 0 1",
      "4k3/8/8/8/8/8/8/2B1K3 w - - 0 1",
      "4k3/8/8/8/8/8/8/2N1K3 w - - 0 1",
      "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1",
      "4k3/8/8/8/8/8/8/R3K3 w - - 100 80",
      "4k3/8/8/8/8/8/8/R3K3 w - - 99 80",
    ];
    const engine = createGigachessAdapter();
    try {
      for (const fen of cases) {
        engine.load(fen);
        expect(engine.isGameOver(), fen).toBe(new Chess(fen).isGameOver());
      }
    } finally {
      engine.dispose();
    }
  });

  it("preserves threefold repetition, undo, and history reset", () => {
    const engine = createGigachessAdapter();
    const cycle = [
      ["g1", "f3"],
      ["g8", "f6"],
      ["f3", "g1"],
      ["f6", "g8"],
    ] as const;
    for (let repeat = 0; repeat < 2; repeat++) {
      for (const [from, to] of cycle)
        expect(engine.makeMove(square(from), square(to))).not.toBeNull();
      expect(engine.isGameOver()).toBe(repeat === 1);
    }
    expect(engine.undo()).not.toBeNull();
    expect(engine.isGameOver()).toBe(false);
    expect(engine.makeMove(square("f6"), square("g8"))).not.toBeNull();
    expect(engine.isGameOver()).toBe(true);
    engine.load(engine.fen());
    expect(engine.isGameOver()).toBe(false);
    expect(engine.undo()).toBeNull();
    engine.dispose();
  });

  it("preserves promotion input handling on ordinary moves and promotion ranks", () => {
    const engine = createGigachessAdapter();
    try {
      // The previous full generator ignores promotion requests on normal moves.
      expect(engine.makeMove(E2, E4, 1)).toBe(packMove(12, 28));
      engine.load("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
      expect(engine.makeMove(48 as SquareIndex, 56 as SquareIndex, 1.5 as PieceType)).toBeNull();
      expect(engine.makeMove(48 as SquareIndex, 56 as SquareIndex, 0 as PieceType)).toBe(
        packMove(48, 56, 4),
      );
    } finally {
      engine.dispose();
    }
  });

  it("defaults to queen promotion and accepts every explicit promotion", () => {
    const fen = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1";
    const engine = createGigachessAdapter(fen);
    for (const promotion of [undefined, 1, 2, 3, 4] as const) {
      const word = engine.makeMove(square("a7"), square("a8"), promotion);
      expect(word).toBe(packMove(48, 56, promotion ?? 4));
      expect(engine.undo()).toBe(word);
      expect(engine.fen()).toBe(fen);
    }
    engine.dispose();
  });
});

it("keeps native repetition history independent when undo branches the line", () => {
  const engine = createGigachessAdapter();
  const move = (from: number, to: number) => {
    expect(engine.makeMove(from as SquareIndex, to as SquareIndex)).not.toBeNull();
  };
  for (let i = 0; i < 2; i++) {
    move(6, 21);
    move(62, 45);
    move(21, 6);
    move(45, 62);
  }
  expect(engine.isGameOver()).toBe(true);
  expect(engine.undo()).not.toBeNull();
  expect(engine.isGameOver()).toBe(false);
  move(45, 30);
  expect(engine.isGameOver()).toBe(false);
  expect(engine.undo()).not.toBeNull();
  move(45, 62);
  expect(engine.isGameOver()).toBe(true);
  engine.dispose();
});
