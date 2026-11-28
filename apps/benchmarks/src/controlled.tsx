import type { ReactNode } from "react";

export type ControlledLibrary =
  | "gigaboard"
  | "chessground"
  | "react-chessboard"
  | "lightsquare"
  | "cm-chessboard"
  | "chessiro"
  | "ultrachess";

type Adapter = {
  update(fen: string, uci?: string): void | Promise<void>;
  placement(): string;
  destroy(): void;
};

interface ControlledHarness extends Adapter {
  mountMs: number;
}

declare global {
  interface Window {
    __controlledBench__?: ControlledHarness;
    __controlledError__?: string;
    __controlledRemount__?: () => Promise<void>;
  }
}

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const placement = (fen: string) => fen.split(" ")[0]!;

// These two controlled React libraries do not expose a position getter.
// Read the rendered pieces and their actual screen coordinates instead.
function renderedPlacement(
  host: HTMLElement,
  selector: string,
  pieceAttr: string,
  cellCodes = false,
  settled = false,
): string {
  // RCB wraps the SVG in a draggable div with intrinsic dimensions;
  // its piece center need not equal the cell center even when stationary.
  const rcb = pieceAttr === "data-piece";
  const rect = host.getBoundingClientRect();
  const cells = Array<string>(64).fill("");
  for (const el of host.querySelectorAll<HTMLElement>(selector)) {
    const raw = el.getAttribute(pieceAttr);
    const value =
      cellCodes && raw !== null
        ? ["", "wP", "wN", "wB", "wR", "wQ", "wK", "bP", "bN", "bB", "bR", "bQ", "bK"][Number(raw)]
        : pieceAttr === "class" && raw !== null
          ? (raw.startsWith("white") ? "w" : "b") +
            (
              { pawn: "P", knight: "N", bishop: "B", rook: "R", queen: "Q", king: "K" } as Record<
                string,
                string
              >
            )[raw.split(" ")[1] ?? ""]
          : raw;
    if (!value || !/^[wb][PNBRQK]$/.test(value)) continue;
    const bounds = el.getBoundingClientRect();
    const file = Math.floor(((bounds.x + bounds.width / 2 - rect.x) / rect.width) * 8);
    const row = Math.floor(((bounds.y + bounds.height / 2 - rect.y) / rect.height) * 8);
    if (file < 0 || file > 7 || row < 0 || row > 7) throw new Error("Piece outside board");
    if (settled && rcb) {
      // A non-identity animation transform means the source piece has
      // not yet been committed to its destination cell. Validate the
      // actual piece bounds against that cell rather than assuming a
      // particular SVG aspect ratio or intrinsic height.
      const transform = getComputedStyle(el).transform;
      if (transform !== "none" && !new DOMMatrixReadOnly(transform).isIdentity)
        throw new Error(`RCB piece still transformed: ${transform}`);
      const square = el.closest<HTMLElement>("[data-square]");
      if (!square) throw new Error("RCB piece has no square");
      const label = square.dataset["square"];
      if (label !== String.fromCharCode(97 + file) + (8 - row))
        throw new Error(`RCB piece geometry disagrees with square: ${label}`);
    }
    if (
      settled &&
      !rcb &&
      (Math.abs(bounds.x + bounds.width / 2 - rect.x - ((file + 0.5) * rect.width) / 8) > 1 ||
        Math.abs(bounds.y + bounds.height / 2 - rect.y - ((row + 0.5) * rect.height) / 8) > 1)
    )
      throw new Error("Piece still moving");
    if (cells[row * 8 + file]) throw new Error("Duplicate rendered square");
    cells[row * 8 + file] = value[0] === "w" ? value[1]! : value[1]!.toLowerCase();
  }
  return Array.from({ length: 8 }, (_, row) => {
    let out = "";
    let empty = 0;
    for (const cell of cells.slice(row * 8, row * 8 + 8)) {
      if (!cell) empty++;
      else {
        if (empty) out += empty;
        out += cell;
        empty = 0;
      }
    }
    return out + (empty || "");
  }).join("/");
}

async function prepare(
  library: ControlledLibrary,
  host: HTMLElement,
  boardIndex: number,
  duration: number,
): Promise<() => Adapter | Promise<Adapter>> {
  if (library === "lightsquare") {
    const { lightsquare } = await import("@kibitzo/lightsquare");
    await import("@kibitzo/lightsquare/lightsquare.css");
    await import("@kibitzo/lightsquare/pieces/cburnett.css");
    return () => {
      const board = lightsquare(host, { position: START, movable: "none" });
      return {
        update: (fen) => board.set({ position: fen }, { animate: false }),
        placement: () => placement(board.position()),
        destroy: () => board.destroy(),
      };
    };
  }
  if (library === "cm-chessboard") {
    // cm-chessboard ships plain ES modules without TypeScript declarations.
    // @ts-expect-error no upstream declaration
    const { Chessboard } = await import("cm-chessboard/src/Chessboard.js");
    await import("cm-chessboard/assets/chessboard.css");
    const { default: sprite } = await import("cm-chessboard/assets/pieces/standard.svg?url");
    return () => {
      const board = new Chessboard(host, {
        position: START,
        style: { animationDuration: 0, pieces: { file: new URL(sprite, location.href).href } },
      });
      return {
        update: async (fen) => {
          await board.setPosition(fen, false);
        },
        placement: () => placement(board.getPosition()),
        destroy: () => board.destroy(),
      };
    };
  }
  if (library === "chessground") {
    const { Chessground } = await import("chessground");
    await import("chessground/assets/chessground.base.css");
    await import("chessground/assets/chessground.brown.css");
    await import("chessground/assets/chessground.cburnett.css");
    return () => {
      const board = Chessground(host, {
        fen: START,
        viewOnly: true,
        animation: { enabled: duration > 0, duration },
      });
      return {
        update: (fen) => board.set({ fen }),
        placement: () =>
          duration > 0
            ? renderedPlacement(host, "piece:not(.fading):not(.ghost)", "class", false, true)
            : placement(board.getFen()),
        destroy: () => board.destroy(),
      };
    };
  }
  const { createRoot } = await import("react-dom/client");
  const { flushSync } = await import("react-dom");
  const reactAdapter = (
    render: (fen: string, uci?: string) => ReactNode,
    read: () => string,
    dispose?: () => void,
  ): Adapter => {
    const root = createRoot(host);
    const update = (fen: string, uci?: string) => flushSync(() => root.render(render(fen, uci)));
    update(START);
    return {
      update,
      placement: read,
      destroy: () => {
        root.unmount();
        dispose?.();
      },
    };
  };
  if (library === "gigaboard") {
    const { Chessboard } = await import("gigaboard");
    const { createBoardModel, createGigachessAdapter } = await import("gigaboard/core");
    return () => {
      const model = createBoardModel(createGigachessAdapter(START));
      return reactAdapter(
        (fen, uci) => (
          <Chessboard
            game={model}
            positionFen={fen}
            positionTransition={uci ? { uci, direction: "forward", key: fen } : null}
            animation={{ durationMs: duration }}
            sound={false}
            viewOnly
          />
        ),
        () => {
          const actual = renderedPlacement(
            host,
            "[data-piece-square]",
            "data-piece-cell",
            true,
            duration > 0,
          );
          const expected = placement(model.engine.fen());
          if (actual !== expected)
            throw new Error(`GigaBoard DOM disagrees with model: ${actual} vs ${expected}`);
          return actual;
        },
        () => model.dispose(),
      );
    };
  }
  if (library === "ultrachess") {
    const { Chessboard } = await import("@ultrachess/react");
    const { createBoardModel, createUltrachessAdapter } = await import("@ultrachess/core");
    return async () => {
      const model = createBoardModel(await createUltrachessAdapter(START));
      return reactAdapter(
        (fen) => (
          <Chessboard game={model} positionFen={fen} animation={{ durationMs: 0 }} sound={false} />
        ),
        () => placement(model.engine.fen()),
        () => model.dispose(),
      );
    };
  }
  if (library === "react-chessboard") {
    const { Chessboard } = await import("react-chessboard");
    return () =>
      reactAdapter(
        (fen) => (
          <Chessboard
            options={{
              id: `competitive-board-${boardIndex}`,
              position: fen,
              showAnimations: duration > 0,
              animationDurationInMs: duration,
              allowDragging: false,
            }}
          />
        ),
        () => renderedPlacement(host, "[data-piece]", "data-piece", false, duration > 0),
      );
  }
  if (library === "chessiro") {
    const { ChessiroCanvas } = await import("chessiro-canvas");
    return () =>
      reactAdapter(
        (fen) => (
          <ChessiroCanvas
            position={fen}
            showAnimations={false}
            animationDurationMs={0}
            showMargin={false}
          />
        ),
        () => renderedPlacement(host, "img[alt]", "alt"),
      );
  }
  throw new Error(`Unknown controlled benchmark library: ${library}`);
}

async function main(): Promise<void> {
  const host = document.getElementById("board")!;
  const params = new URLSearchParams(location.search);
  const library = params.get("library") as ControlledLibrary;
  const count = params.get("boards") === "8" ? 8 : 1;
  const duration = params.get("animation") === "120" ? 120 : 0;
  const hosts = [host];
  if (count > 1) {
    host.style.cssText =
      "display:grid;grid-template-columns:repeat(4,200px);width:800px;height:400px";
    hosts.length = 0;
    for (let i = 0; i < count; i++) {
      const child = document.createElement("div");
      child.style.cssText = "width:200px;height:200px;position:relative";
      host.appendChild(child);
      hosts.push(child);
    }
  }
  const mounts = await Promise.all(
    hosts.map((element, index) => prepare(library, element, index, duration)),
  );
  const mount = async (): Promise<Adapter> => {
    const adapters = await Promise.all(mounts.map((factory) => factory()));
    if (adapters.length === 1) return adapters[0]!;
    return {
      update: async (fen) => {
        await Promise.all(adapters.map((board) => board.update(fen)));
      },
      placement: () => {
        const first = adapters[0]!.placement();
        for (let i = 1; i < adapters.length; i++) {
          const actual = adapters[i]!.placement();
          if (actual !== first) {
            throw new Error(`Grid board ${i + 1} differs from board 1: ${actual} vs ${first}`);
          }
        }
        return first;
      },
      destroy: () => {
        for (const board of adapters) board.destroy();
      },
    };
  };
  const remount = async (): Promise<void> => {
    const start = performance.now();
    const adapter = await mount();
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    window.__controlledBench__ = { ...adapter, mountMs: performance.now() - start };
  };
  window.__controlledRemount__ = remount;
  await remount();
}

void main().catch((error: unknown) => {
  window.__controlledError__ = String(error);
});
