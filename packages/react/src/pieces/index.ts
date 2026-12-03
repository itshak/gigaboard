/**
 * `gigaboard/pieces` — piece renderers for `<Chessboard/>`.
 *
 * Every set is a URL-backed `PieceRenderer` built by
 * {@link createImagePieceSet}. Ships **image** pieces (embedded SVG by default, chess.com's public
 * PNG CDN for optional sets) rather than inline SVG so the JS budget stays under
 * 1 KB for CDN sets — the pixels live in the browser's image cache, not in
 * your bundle.
 *
 * ### Tree-shaking
 *
 * Import a specific set from its sub-path to keep your bundle minimal:
 *
 * ```tsx
 * import { neo } from "gigaboard/pieces/neo";        // chess.com Neo
 * import { chesscom } from "gigaboard/pieces/chesscom"; // alias of `neo`
 * import { alpha } from "gigaboard/pieces/alpha";
 * import { cburnett } from "gigaboard/pieces/cburnett";
 * import { merida } from "gigaboard/pieces/merida";
 * import { gigaDiagram } from "gigaboard/pieces/giga-diagram";
 * ```
 *
 * Or bring the whole registry (useful when building a piece-set picker):
 *
 * ```tsx
 * import { pieceSets } from "gigaboard/pieces";
 * ```
 *
 * ### Custom chess.com styles
 *
 * chess.com hosts ~25 piece styles — if one of them isn't exported here
 * you can plug its slug into {@link chesscomPieceUrls} and build the
 * renderer yourself:
 *
 * ```tsx
 * import { chesscomPieceUrls, createImagePieceSet } from "gigaboard/pieces";
 * const marble = createImagePieceSet(chesscomPieceUrls("marble"));
 * ```
 */

import { alpha } from "./sets/alpha.js";
import { cburnett } from "./sets/cburnett.js";
import { chesscom } from "./sets/chesscom.js";
import { gigaDiagram } from "./sets/giga-diagram.js";
import { merida } from "./sets/merida.js";
import { neo } from "./sets/neo.js";

export type {
  PieceRenderer,
  PieceUrlTable,
} from "./create-image-piece-set.js";
export {
  BOARD_CELL_KEY,
  chesscomPieceUrls,
  createImagePieceSet,
} from "./create-image-piece-set.js";
export { alpha, cburnett, chesscom, gigaDiagram, merida, neo };

/** Registry of every built-in set. Handy when building piece-set pickers. */
export const pieceSets = Object.freeze({
  alpha,
  cburnett,
  chesscom,
  merida,
  neo,
  gigaDiagram,
});

/** Union of built-in piece-set names. */
export type PieceSetName = keyof typeof pieceSets;

export const PACKAGE_VERSION = "1.9.0";
