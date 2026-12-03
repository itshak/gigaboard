import { readFileSync } from "node:fs";
import { isValidElement } from "react";
import { describe, expect, it } from "vitest";
import { defaultPieces } from "../src/pieces/default-pieces.js";
import {
  alpha,
  BOARD_CELL_KEY,
  cburnett,
  chesscom,
  chesscomPieceUrls,
  createImagePieceSet,
  gigaDiagram,
  merida,
  neo,
  PACKAGE_VERSION,
  pieceSets,
} from "../src/pieces/index.js";
import { gigaDiagramSvg } from "../src/pieces/sets/giga-diagram.js";

/** Pull the `src` and `alt` from the renderer's output without needing react-dom. */
function inspect(set: ReturnType<typeof createImagePieceSet>, cell: number) {
  const node = set({ cell, square: 0 });
  if (node === null) return null;
  if (!isValidElement<{ src: string; alt: string }>(node)) {
    throw new Error("renderer did not return a React element");
  }
  return { src: node.props.src, alt: node.props.alt };
}

describe("@gigaboard/pieces", () => {
  it("exports a semver-looking version string", () => {
    expect(PACKAGE_VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("every built-in set renders a white pawn and a black king with readable alt text", () => {
    for (const [name, set] of Object.entries(pieceSets)) {
      const wp = inspect(set, BOARD_CELL_KEY.wP);
      const bk = inspect(set, BOARD_CELL_KEY.bK);
      expect(wp, `${name}:wP`).not.toBeNull();
      expect(bk, `${name}:bK`).not.toBeNull();
      expect(wp?.alt).toBe("white pawn");
      expect(bk?.alt).toBe("black king");
    }
  });

  it("renders null for the empty cell (0) and out-of-range cells", () => {
    expect(neo({ cell: 0, square: 0 })).toBeNull();
    expect(neo({ cell: 99, square: 0 })).toBeNull();
  });

  it("chesscom is an alias for neo", () => {
    expect(chesscom).toBe(neo);
  });

  it("chesscomPieceUrls returns frozen URLs pointing at chess.com's CDN", () => {
    const urls = chesscomPieceUrls("neo");
    expect(Object.isFrozen(urls)).toBe(true);
    for (let cell = 1; cell <= 12; cell++) {
      const url = (urls as Record<number, string>)[cell];
      expect(url.startsWith("https://images.chesscomfiles.com/chess-themes/pieces/")).toBe(true);
      expect(url).toMatch(/\.png$/);
    }
  });

  it("cburnett/alpha/merida/neo each point at a distinct chess.com style", () => {
    expect(inspect(cburnett, BOARD_CELL_KEY.wP)?.src).toContain("/classic/");
    expect(inspect(alpha, BOARD_CELL_KEY.wP)?.src).toContain("/alpha/");
    expect(inspect(merida, BOARD_CELL_KEY.wP)?.src).toContain("/neo_wood/");
    expect(inspect(neo, BOARD_CELL_KEY.wP)?.src).toContain("/neo/");
  });

  it("gigaDiagram ships 12 distinct, self-contained SVG images", () => {
    const urls = Array.from({ length: 12 }, (_, n) => inspect(gigaDiagram, n + 1)?.src ?? "");
    expect(new Set(urls).size).toBe(12);
    for (const url of urls) {
      expect(url.startsWith("data:image/svg+xml,")).toBe(true);
      const svg = decodeURIComponent(url.split(",")[1]);
      expect(svg).toContain('viewBox="0 0 100 100"');
      expect(svg).toContain("<path");
      expect(svg).not.toContain("<image ");
    }
    expect(gigaDiagram({ cell: 0, square: 0 })).toBeNull();
  });

  it("gigaDiagram white and black pieces have identical geometry for every role", () => {
    for (const role of ["P", "N", "B", "R", "Q", "K"] as const) {
      const stripPalette = (svg: string) =>
        svg
          .replace(/aria-label="[^"]*"/, "")
          .replace(/<title>[^<]*<\/title>/, "")
          .replace(/<style>[\s\S]*?<\/style>/, "");
      expect(stripPalette(gigaDiagramSvg(role, "w"))).toBe(stripPalette(gigaDiagramSvg(role, "b")));
    }
    const king = gigaDiagramSvg("K", "w");
    expect(defaultPieces).toBe(gigaDiagram);
    expect(king).toContain("scale(1 1.03)");
    expect(gigaDiagramSvg("Q", "w").match(/<circle[^>]*class="main"/g)?.length).toBe(3);
    expect(gigaDiagramSvg("B", "w")).toContain("M60 35 L51 47");
    expect(gigaDiagramSvg("K", "b")).toContain("#323437");
    expect(king).not.toContain('stroke-width="6"');
  });

  it("raw SVG assets exactly match the runtime renderer", () => {
    for (const side of ["w", "b"] as const) {
      for (const role of ["K", "Q", "R", "B", "N", "P"] as const) {
        const url = `src/pieces/svg/giga-diagram/${side}${role}.svg`;
        expect(readFileSync(url, "utf8").trim()).toBe(gigaDiagramSvg(role, side).trim());
      }
    }
  });

  it("createImagePieceSet builds a custom set from a URL table", () => {
    const urls = chesscomPieceUrls("marble");
    const custom = createImagePieceSet(urls);
    const out = inspect(custom, BOARD_CELL_KEY.bQ);
    expect(out?.src).toContain("/marble/");
    expect(out?.src).toContain("bq.png");
  });
});
