import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BOARD_CELL_BR,
  BOARD_CELL_WP,
  BOARD_CELL_WR,
  type BoardModel,
  Color,
  createBoardModel,
  createGigachessAdapter,
  makeArrow,
  makePremove,
  PieceType,
  type SquareIndex,
  unpackMove,
} from "../../src/core/index.js";

const E2 = 12 as SquareIndex;
const E4 = 28 as SquareIndex;
const E7 = 52 as SquareIndex;
const E5 = 36 as SquareIndex;
const G1 = 6 as SquareIndex;
const F3 = 21 as SquareIndex;

describe("createBoardModel — actions", () => {
  let model: BoardModel;

  beforeEach(async () => {
    const engine = createGigachessAdapter();
    model = createBoardModel(engine);
  });
  afterEach(() => model.dispose());

  it("initial snapshot reflects the starting position", () => {
    const s = model.getSnapshot();
    expect(s.turn).toBe(Color.White);
    expect(s.board[E2]).toBe(BOARD_CELL_WP);
    expect(s.selected).toBeNull();
    expect(s.legalTargets.size).toBe(0);
    expect(s.historyPly).toBe(0);
  });

  it("selectSquare(e2) populates legalTargets with e3 and e4", () => {
    model.selectSquare(E2);
    const s = model.getSnapshot();
    expect(s.selected).toBe(E2);
    expect(s.legalTargets.size).toBe(2);
    expect(s.legalTargets.has(20 as SquareIndex)).toBe(true); // e3
    expect(s.legalTargets.has(E4)).toBe(true); // e4
  });

  it("selectSquare with same index is a no-op (no commit, no listener fire)", () => {
    model.selectSquare(E2);
    const fn = vi.fn();
    model.subscribe(fn);
    model.selectSquare(E2);
    expect(fn).not.toHaveBeenCalled();
  });

  it("selectSquare(null) clears legalTargets", () => {
    model.selectSquare(E2);
    model.selectSquare(null);
    expect(model.getSnapshot().legalTargets.size).toBe(0);
  });

  it("metadata commits reuse position and target data without engine reads", () => {
    const before = model.getSnapshot();
    const read = vi.spyOn(model.engine, "readBoard");
    const gameOver = vi.spyOn(model.engine, "isGameOver");
    const square = vi.fn();
    const global = vi.fn();
    model.subscribeSquare(E2, square);
    model.subscribe(global);
    model.selectSquare(E2);
    const selected = model.getSnapshot();
    expect(selected.board).toBe(before.board);
    expect(selected.legalTargets.has(E4)).toBe(true);
    model.addArrow(makeArrow(E2, E4, "green"));
    model.queuePremove(makePremove(E2, E4));
    const metadata = model.getSnapshot();
    expect(metadata.board).toBe(before.board);
    expect(metadata.legalTargets).toBe(selected.legalTargets);
    expect(metadata.arrows).toHaveLength(1);
    expect(metadata.premoves).toHaveLength(1);
    expect(model.lastAnimations).toHaveLength(0);
    expect(read).not.toHaveBeenCalled();
    expect(gameOver).not.toHaveBeenCalled();
    expect(square).not.toHaveBeenCalled();
    expect(global).toHaveBeenCalledTimes(3);
    model.clearPremoves();
    expect(model.tryMove(E2, E4)).not.toBeNull();
    expect(model.getSnapshot().board).not.toBe(before.board);
    expect(model.getSnapshot().board[E4]).toBe(BOARD_CELL_WP);
    expect(read).toHaveBeenCalled();
    expect(gameOver).toHaveBeenCalled();
    expect(square).toHaveBeenCalledTimes(1);
    expect(before.board[E2]).toBe(BOARD_CELL_WP);
  });

  it("keeps previously published board buffers immutable across moves and loads", () => {
    const initial = model.getSnapshot().board;
    const initialBytes = [...initial];
    expect(model.tryMove(E2, E4)).not.toBeNull();
    const after = model.getSnapshot().board;
    const afterBytes = [...after];
    model.undo();
    model.redo();
    model.reset();
    expect(after).not.toBe(initial);
    expect([...initial]).toEqual(initialBytes);
    expect([...after]).toEqual(afterBytes);
    expect(model.getSnapshot().board).not.toBe(initial);
  });

  it("tryMove(e2, e4) advances the game", () => {
    const m = model.tryMove(E2, E4);
    expect(m).not.toBeNull();
    const s = model.getSnapshot();
    expect(s.turn).toBe(Color.Black);
    expect(s.board[E4]).toBe(BOARD_CELL_WP);
    expect(s.board[E2]).toBe(0);
    expect(s.lastMove).toBe(m);
    expect(s.historyPly).toBe(1);
    expect(s.selected).toBeNull();
  });

  it("tryMove returns null on illegal and does not commit", () => {
    const fn = vi.fn();
    model.subscribe(fn);
    expect(model.tryMove(E2, 36 as SquareIndex)).toBeNull(); // e2→e5 illegal
    expect(fn).not.toHaveBeenCalled();
  });

  it("undo reverses the last move and pushes to redo stack", () => {
    const m = model.tryMove(E2, E4);
    model.undo();
    const s = model.getSnapshot();
    expect(s.board[E2]).toBe(BOARD_CELL_WP);
    expect(s.board[E4]).toBe(0);
    expect(s.historyPly).toBe(0);
    expect(s.historyLength).toBe(1); // redo available
    expect(s.lastMove).toBeNull();

    const redone = model.redo();
    expect(redone).toBe(m);
    expect(model.getSnapshot().historyPly).toBe(1);
  });

  it("new move invalidates the redo line", () => {
    model.tryMove(E2, E4);
    model.undo();
    model.tryMove(12 as SquareIndex, 20 as SquareIndex); // e2 → e3
    expect(model.getSnapshot().historyLength).toBe(1); // redo wiped
  });

  it("goto(n) jumps within history", () => {
    model.tryMove(E2, E4);
    model.tryMove(E7, E5);
    model.tryMove(G1, F3);
    expect(model.getSnapshot().historyPly).toBe(3);
    model.goto(1);
    expect(model.getSnapshot().historyPly).toBe(1);
    expect(model.getSnapshot().turn).toBe(Color.Black);
    model.goto(3);
    expect(model.getSnapshot().historyPly).toBe(3);
  });

  it("load(fen) clears history, arrows, premoves", () => {
    model.addArrow(makeArrow(E2, E4, "green"));
    model.queuePremove(makePremove(E2, E4));
    model.load("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1");
    const s = model.getSnapshot();
    expect(s.turn).toBe(Color.Black);
    expect(s.historyPly).toBe(0);
    expect(s.arrows).toHaveLength(0);
    expect(s.premoves).toHaveLength(0);
  });

  it("syncPosition loads FEN and managed arrows in one commit", () => {
    model.addArrow(makeArrow(G1, F3, "blue"));
    model.queuePremove(makePremove(E2, E4));
    const fn = vi.fn();
    model.subscribe(fn);

    model.syncPosition({
      fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      managedArrows: [makeArrow(E7, E5, "red")],
    });

    const s = model.getSnapshot();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(s.turn).toBe(Color.Black);
    expect(s.historyPly).toBe(0);
    expect(s.premoves).toHaveLength(0);
    expect(s.arrows).toHaveLength(1);
    expect(s.arrows[0]).toMatchObject({ from: E7, to: E5, color: "red", managed: true });
  });

  it("syncPosition can preserve user arrows while replacing managed arrows", () => {
    model.addArrow(makeArrow(G1, F3, "blue"));

    model.syncPosition({
      fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      managedArrows: [makeArrow(E7, E5, "red")],
      preserveUserArrows: true,
    });

    const arrows = model.getSnapshot().arrows;
    expect(arrows).toHaveLength(2);
    expect(arrows.some((arrow) => arrow.from === G1 && arrow.managed !== true)).toBe(true);
    expect(arrows.some((arrow) => arrow.from === E7 && arrow.managed === true)).toBe(true);
  });

  it("syncPosition is a no-op when the FEN and managed arrows are unchanged", () => {
    const fen = model.engine.fen();
    const arrows = [makeArrow(E2, E4, "green")];
    model.syncPosition({ fen, managedArrows: arrows });
    const fn = vi.fn();
    model.subscribe(fn);

    model.syncPosition({ fen, managedArrows: arrows });

    expect(fn).not.toHaveBeenCalled();
  });

  it("reset restores startpos", () => {
    model.tryMove(E2, E4);
    model.reset();
    expect(model.getSnapshot().turn).toBe(Color.White);
    expect(model.getSnapshot().historyPly).toBe(0);
  });

  it("isLegal and legalFrom agree with engine", () => {
    expect(model.isLegal(E2, E4)).toBe(true);
    expect(model.isLegal(E2, 36 as SquareIndex)).toBe(false);
    expect(model.legalFrom(E2).has(E4)).toBe(true);
    expect(model.legalFrom(E2).size).toBe(2);
  });

  it("subscribeSquare only fires for squares that changed bytes", async () => {
    const engine = createGigachessAdapter();
    const local = createBoardModel(engine);
    try {
      const e2Fn = vi.fn();
      const e4Fn = vi.fn();
      const a1Fn = vi.fn();
      local.subscribeSquare(E2, e2Fn);
      local.subscribeSquare(E4, e4Fn);
      local.subscribeSquare(0 as SquareIndex, a1Fn);
      local.tryMove(E2, E4);
      expect(e2Fn).toHaveBeenCalledTimes(1);
      expect(e4Fn).toHaveBeenCalledTimes(1);
      expect(a1Fn).not.toHaveBeenCalled();
    } finally {
      local.dispose();
    }
  });
});

describe("createBoardModel — arrows and premoves", () => {
  let model: BoardModel;
  beforeEach(async () => {
    const engine = createGigachessAdapter();
    model = createBoardModel(engine);
  });
  afterEach(() => model.dispose());

  it("addArrow commits and increments arrows", () => {
    const fn = vi.fn();
    model.subscribe(fn);
    model.addArrow(makeArrow(E2, E4, "green"));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(model.getSnapshot().arrows).toHaveLength(1);
  });

  it("duplicate addArrow does not commit a second time", () => {
    model.addArrow(makeArrow(E2, E4, "green"));
    const fn = vi.fn();
    model.subscribe(fn);
    model.addArrow(makeArrow(E2, E4, "green"));
    expect(fn).not.toHaveBeenCalled();
  });

  it("toggleArrow adds then removes", () => {
    model.toggleArrow(makeArrow(E2, E4, "green"));
    expect(model.getSnapshot().arrows).toHaveLength(1);
    model.toggleArrow(makeArrow(E2, E4, "green"));
    expect(model.getSnapshot().arrows).toHaveLength(0);
  });

  it("clearArrows empties the set", () => {
    model.addArrow(makeArrow(E2, E4, "green"));
    model.addArrow(makeArrow(E7, E5, "red"));
    model.clearArrows();
    expect(model.getSnapshot().arrows).toHaveLength(0);
  });

  it("setArrows replaces the whole set with a single commit", () => {
    model.addArrow(makeArrow(E2, E4, "green"));
    const fn = vi.fn();
    model.subscribe(fn);
    model.setArrows([makeArrow(E7, E5, "red"), makeArrow(E2, E4, "green")]);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(model.getSnapshot().arrows).toHaveLength(2);
  });

  it("setArrows with the identical set is a no-op (no commit)", () => {
    model.addArrow(makeArrow(E2, E4, "green"));
    model.addArrow(makeArrow(E7, E5, "red"));
    const fn = vi.fn();
    model.subscribe(fn);
    model.setArrows([makeArrow(E2, E4, "green"), makeArrow(E7, E5, "red")]);
    expect(fn).not.toHaveBeenCalled();
  });

  it("queuePremove attaches to the snapshot premove list", () => {
    model.queuePremove(makePremove(E2, E4));
    expect(model.getSnapshot().premoves).toHaveLength(1);
  });

  it("clearPremoves empties the buffer", () => {
    model.queuePremove(makePremove(E2, E4));
    model.clearPremoves();
    expect(model.getSnapshot().premoves).toHaveLength(0);
  });
});

describe("createBoardModel — legal-move cache", () => {
  let model: BoardModel;
  beforeEach(async () => {
    const engine = createGigachessAdapter();
    model = createBoardModel(engine);
  });
  afterEach(() => model.dispose());

  it("caches legal targets by (hash, from) so re-selection is free", () => {
    const cache = model.legalMoveCache;
    cache.resetStats();
    model.selectSquare(E2);
    const missesAfterFirst = cache.misses;
    model.selectSquare(null);
    model.selectSquare(E2);
    expect(cache.misses).toBe(missesAfterFirst);
    expect(cache.hits).toBeGreaterThanOrEqual(1);
  });
});

describe("createBoardModel — animation descriptors", () => {
  let model: BoardModel;
  beforeEach(async () => {
    const engine = createGigachessAdapter();
    model = createBoardModel(engine);
  });
  afterEach(() => model.dispose());

  it("plays a 1.e4 move and emits a single `move` descriptor", () => {
    model.tryMove(E2, E4);
    expect(model.lastAnimations).toHaveLength(1);
    const d = model.lastAnimations[0]!;
    expect(d.kind).toBe("move");
  });

  it("emits a `capture` descriptor when capturing", () => {
    model.tryMove(E2, E4);
    model.tryMove(51 as SquareIndex, 35 as SquareIndex); // d7 → d5
    model.tryMove(E4, 35 as SquareIndex); // e4xd5
    const d = model.lastAnimations[0]!;
    expect(d.kind).toBe("capture");
  });

  it("emits a `castle` descriptor on kingside castle", () => {
    model.load("r3k2r/pppbqppp/2np1n2/4p3/4P3/2NPBN2/PPPBQPPP/R3K2R w KQkq - 0 1");
    // White O-O — e1 → g1
    const ok = model.tryMove(4 as SquareIndex, 6 as SquareIndex);
    expect(ok).not.toBeNull();
    expect(model.lastAnimations[0]?.kind).toBe("castle");
  });

  it("materializes the most recent fallback diff on demand and keeps its identity", () => {
    const start = model.engine.fen();
    model.tryMove(E2, E4);
    const moved = model.engine.fen();
    model.load(start);
    model.load(moved);
    const diff = model.lastAnimations;
    expect(diff.map((d) => d.kind)).toEqual(["disappear", "appear"]);
    expect(model.lastAnimations).toBe(diff);
    model.selectSquare(E4);
    expect(model.lastAnimations).toEqual([]);
    expect(diff).toHaveLength(2);
  });

  it("exposes the correct fallback diff inside commit notifications", () => {
    const start = model.engine.fen();
    model.tryMove(E2, E4);
    const unsubscribe = model.subscribe(() => {
      expect(model.lastAnimations).toEqual([
        { kind: "appear", at: E2, piece: 1 },
        { kind: "disappear", at: E4, piece: 1 },
      ]);
    });
    model.load(start);
    unsubscribe();
    expect(model.lastAnimations).toHaveLength(2);
    model.tryMove(E2, E4);
    expect(model.lastAnimations[0]?.kind).toBe("move");
  });

  it("uses byte-diff fallback on undo (no packed move supplied)", () => {
    model.tryMove(E2, E4);
    model.undo();
    // Byte diff: e4 disappear + e2 appear = 2 descriptors.
    expect(model.lastAnimations.length).toBeGreaterThanOrEqual(1);
    const kinds = new Set(model.lastAnimations.map((d) => d.kind));
    expect(kinds.has("appear") || kinds.has("disappear")).toBe(true);
  });
});

describe("createBoardModel with createGigachessAdapter — Move2 and castling", () => {
  it("supports dual-input castling and always emits canonical King-captures-Rook moves", () => {
    const fen = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
    // 1. Dual input: King 2-square jump e1g1 (4 -> 6)
    const model1 = createBoardModel(createGigachessAdapter(fen));
    expect(model1.legalFrom(4 as SquareIndex).has(6 as SquareIndex)).toBe(true);
    expect(model1.legalFrom(4 as SquareIndex).has(7 as SquareIndex)).toBe(true);
    expect(model1.isLegal(4 as SquareIndex, 6 as SquareIndex)).toBe(true);
    expect(model1.isLegal(4 as SquareIndex, 7 as SquareIndex)).toBe(true);

    const m1 = model1.tryMove(4 as SquareIndex, 6 as SquareIndex);
    expect(m1).not.toBeNull();
    const unpacked1 = unpackMove(m1!);
    expect(unpacked1.from).toBe(4);
    expect(unpacked1.to).toBe(7); // Canonical King-captures-Rook
    expect(model1.getSnapshot().lastMove).toBe(m1);
    expect(model1.lastAnimations[0]).toEqual({
      kind: "castle",
      kingFrom: 4,
      kingTo: 6,
      rookFrom: 7,
      rookTo: 5,
    });

    // 2. Dual input: King dropped onto Rook e1h1 (4 -> 7)
    const model2 = createBoardModel(createGigachessAdapter(fen));
    const m2 = model2.tryMove(4 as SquareIndex, 7 as SquareIndex);
    expect(m2).not.toBeNull();
    const unpacked2 = unpackMove(m2!);
    expect(unpacked2.from).toBe(4);
    expect(unpacked2.to).toBe(7); // Canonical King-captures-Rook
    expect(model2.lastAnimations[0]).toEqual({
      kind: "castle",
      kingFrom: 4,
      kingTo: 6,
      rookFrom: 7,
      rookTo: 5,
    });

    // 3. Queenside: e1c1 and e1a1 both emit canonical e1a1 (4 -> 0)
    const model3 = createBoardModel(createGigachessAdapter(fen));
    expect(model3.legalFrom(4 as SquareIndex).has(2 as SquareIndex)).toBe(true);
    expect(model3.legalFrom(4 as SquareIndex).has(0 as SquareIndex)).toBe(true);
    const m3 = model3.tryMove(4 as SquareIndex, 2 as SquareIndex);
    expect(m3).not.toBeNull();
    expect(unpackMove(m3!).to).toBe(0);
    expect(model3.lastAnimations[0]).toEqual({
      kind: "castle",
      kingFrom: 4,
      kingTo: 2,
      rookFrom: 0,
      rookTo: 3,
    });

    const model4 = createBoardModel(createGigachessAdapter(fen));
    const m4 = model4.tryMove(4 as SquareIndex, 0 as SquareIndex);
    expect(m4).not.toBeNull();
    expect(unpackMove(m4!).to).toBe(0);
  });
});

describe("click-to-move castling legal-target selection", () => {
  it("exposes normal king landing squares for white and black without losing canonical targets", () => {
    const placement = "r3k2r/8/8/8/8/8/8/R3K2R";
    const white = createBoardModel(createGigachessAdapter(`${placement} w KQkq - 0 1`));
    white.selectSquare(4 as SquareIndex);
    for (const target of [2, 6, 0, 7]) {
      expect(white.getSnapshot().legalTargets.has(target as SquareIndex)).toBe(true);
    }
    white.dispose();

    const black = createBoardModel(createGigachessAdapter(`${placement} b KQkq - 0 1`));
    black.selectSquare(60 as SquareIndex);
    for (const target of [58, 62, 56, 63]) {
      expect(black.getSnapshot().legalTargets.has(target as SquareIndex)).toBe(true);
    }
    black.dispose();
  });
});

describe("createBoardModel — castling remap applies to kings only", () => {
  // Black rook on e8, white king far away: Re8-g8 and Re8-c8 are plain
  // rook slides and must keep their destination (previously they were
  // replayed as e8h8 / e8a8 by the unchecked castling remap).
  const ROOK_E8 = "4r3/k7/8/8/8/8/8/6K1 b - - 0 1";
  // White mirror: king already moved to e2, rook on e1.
  const ROOK_E1 = "4k3/8/8/8/8/8/4K3/4R3 w - - 0 1";

  it("rook e8->g8 keeps g8 (black)", () => {
    const model = createBoardModel(createGigachessAdapter(ROOK_E8));
    try {
      expect(model.isLegal(60 as SquareIndex, 62 as SquareIndex)).toBe(true);
      const m = model.tryMove(60 as SquareIndex, 62 as SquareIndex);
      expect(m).not.toBeNull();
      expect(unpackMove(m!).from).toBe(60);
      expect(unpackMove(m!).to).toBe(62);
      expect(model.getSnapshot().board[62]).toBe(BOARD_CELL_BR);
      expect(model.getSnapshot().board[60]).toBe(0);
      expect(model.lastAnimations[0]?.kind).toBe("move");
    } finally {
      model.dispose();
    }
  });

  it("rook e8->c8 keeps c8 (black)", () => {
    const model = createBoardModel(createGigachessAdapter(ROOK_E8));
    try {
      const m = model.tryMove(60 as SquareIndex, 58 as SquareIndex);
      expect(m).not.toBeNull();
      expect(unpackMove(m!).from).toBe(60);
      expect(unpackMove(m!).to).toBe(58);
      expect(model.getSnapshot().board[58]).toBe(BOARD_CELL_BR);
      expect(model.lastAnimations[0]?.kind).toBe("move");
    } finally {
      model.dispose();
    }
  });

  it("rook e1->g1 and e1->c1 keep their destination (white mirror)", () => {
    const modelG = createBoardModel(createGigachessAdapter(ROOK_E1));
    try {
      const mg = modelG.tryMove(4 as SquareIndex, 6 as SquareIndex);
      expect(mg).not.toBeNull();
      expect(unpackMove(mg!).to).toBe(6);
      expect(modelG.getSnapshot().board[6]).toBe(BOARD_CELL_WR);
    } finally {
      modelG.dispose();
    }
    const modelC = createBoardModel(createGigachessAdapter(ROOK_E1));
    try {
      const mc = modelC.tryMove(4 as SquareIndex, 2 as SquareIndex);
      expect(mc).not.toBeNull();
      expect(unpackMove(mc!).to).toBe(2);
      expect(modelC.getSnapshot().board[2]).toBe(BOARD_CELL_WR);
    } finally {
      modelC.dispose();
    }
  });

  it("legalFrom does not manufacture castling targets for a rook answering check", () => {
    const cases = [
      { fen: "7k/8/8/8/8/8/K7/r3R3 w - - 0 1", from: 4, capture: 0, illegal: 2 },
      { fen: "R3r3/k7/8/8/8/8/8/7K b - - 0 1", from: 60, capture: 56, illegal: 58 },
    ];
    for (const { fen, from, capture, illegal } of cases) {
      const model = createBoardModel(createGigachessAdapter(fen));
      try {
        const targets = model.legalFrom(from as SquareIndex);
        expect(targets.has(capture as SquareIndex)).toBe(true);
        expect(targets.has(illegal as SquareIndex)).toBe(false);
        expect(model.isLegal(from as SquareIndex, illegal as SquareIndex)).toBe(false);
      } finally {
        model.dispose();
      }
    }
  });

  it("king e1->c1 still castles queenside", () => {
    const model = createBoardModel(createGigachessAdapter("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"));
    try {
      const m = model.tryMove(4 as SquareIndex, 2 as SquareIndex);
      expect(m).not.toBeNull();
      expect(unpackMove(m!).to).toBe(0); // canonical King-captures-Rook
      expect(model.lastAnimations[0]?.kind).toBe("castle");
    } finally {
      model.dispose();
    }
  });
});

// Prevent unused-enum warning for callers that only need the type.
void PieceType;
