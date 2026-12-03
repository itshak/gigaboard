/**
 * Giga Diagram V5 — Modern Staunton Ebony, original cross-free symbols.
 *
 * Six shared vector geometries; black/white differ solely by color palette.
 * All 12 URLs are cached via the existing pooled image piece-set factory.
 * The built-in default is self-contained: no CDN or separate asset fetch.
 *
 * Authoring reference: docs/pieces/giga-diagram.md
 * SVG source files: src/pieces/svg/giga-diagram/
 * With strict CSP, allow "img-src data:" for SVG data URLs.
 */
import { createImagePieceSet, type PieceUrlTable } from "../create-image-piece-set.js";

export type GigaDiagramRole = "P" | "N" | "B" | "R" | "Q" | "K";
export type GigaDiagramSide = "w" | "b";

/** Geometry is always shared between white and black versions. */
const GEOMETRY: Readonly<Record<GigaDiagramRole, string>> = Object.freeze({
  K: '<g transform="translate(50 94) scale(1 1.03) translate(-50 -94)"><path d="M25 76 C18 67 9 57 10 44 C11 30 23 25 35 28 Q44 29 50 35 Q56 28 65 28 C77 25 89 31 90 44 C91 57 82 68 75 76Z" class="main"/><path d="M50 35 C62 26 78 29 83 40 C90 54 77 69 72 77 H51 C63 57 65 43 50 35Z" class="shade"/><path d="M50 35 C38 28 33 44 38 55 L50 75 Q63 53 60 44 Q57 35 50 35Z" class="facet"/><path d="M16 46 C17 31 32 29 43 35 L38 40 C26 35 20 41 18 52Z" class="highlight"/><path d="M25 76 C18 67 9 57 10 44 C11 30 23 25 35 28 Q44 29 50 35 Q56 28 65 28 C77 25 89 31 90 44 C91 57 82 68 75 76Z" class="edge"/><circle cx="50" cy="19" r="8.5" class="main"/><path d="M43.46 21.98 Q53.15 24.78 54.93 13.22 A8.5 8.5 0 1 1 43.46 21.98Z" class="shade"/><ellipse cx="48.05" cy="16.37" rx="4.93" ry="2.64" transform="rotate(-35 48.05 16.37)" class="highlight"/><circle cx="50" cy="19" r="8.5" class="edge"/><path d="M25 76 H75 Q83 76 83 84 V86 Q83 91 76 91 H24 Q17 91 17 86 V84 Q17 76 25 76Z" class="main"/><path d="M22 86 H74 Q78 86 78 81 V86 Q78 88 74 88 H24Z" class="shade"/><path d="M22 83 Q22 79 29 79 H72 Q76 79 77 82 H30 Q25 82 22 85Z" class="medium"/><path d="M25 76 H75 Q83 76 83 84 V86 Q83 91 76 91 H24 Q17 91 17 86 V84 Q17 76 25 76Z" class="edge"/></g>',
  Q: '<g transform="translate(50 94) scale(1 1.06) translate(-50 -94)"><path d="M18 38 L39 56 L50 24 L61 56 L82 38 L72 76 H28Z" class="main"/><path d="M50 30 L61 56 L82 38 L72 76 H50 L68 51 L60 65Z" class="shade"/><path d="M24 44 L39 59 L50 32 L44 60 L39 66 L28 56Z" class="highlight"/><path d="M18 38 L39 56 L50 24 L61 56 L82 38 L72 76 H28Z" class="edge"/><circle cx="18" cy="38" r="7.5" class="main"/><path d="M12.23 40.63 Q20.78 43.1 22.35 32.9 A7.5 7.5 0 1 1 12.23 40.63Z" class="shade"/><ellipse cx="16.27" cy="35.67" rx="4.35" ry="2.33" transform="rotate(-35 16.27 35.67)" class="highlight"/><circle cx="18" cy="38" r="7.5" class="edge"/><circle cx="50" cy="24" r="9" class="main"/><path d="M43.07 27.15 Q53.33 30.12 55.22 17.88 A9 9 0 1 1 43.07 27.15Z" class="shade"/><ellipse cx="47.93" cy="21.21" rx="5.22" ry="2.79" transform="rotate(-35 47.93 21.21)" class="highlight"/><circle cx="50" cy="24" r="9" class="edge"/><circle cx="82" cy="38" r="7.5" class="main"/><path d="M76.22 40.63 Q84.78 43.1 86.35 32.9 A7.5 7.5 0 1 1 76.22 40.63Z" class="shade"/><ellipse cx="80.28" cy="35.67" rx="4.35" ry="2.33" transform="rotate(-35 80.28 35.67)" class="highlight"/><circle cx="82" cy="38" r="7.5" class="edge"/><path d="M31 76 H69 Q77 76 77 84 V86 Q77 91 70 91 H30 Q23 91 23 86 V84 Q23 76 31 76Z" class="main"/><path d="M28 86 H68 Q72 86 72 81 V86 Q72 88 68 88 H30Z" class="shade"/><path d="M28 83 Q28 79 35 79 H66 Q70 79 71 82 H36 Q31 82 28 85Z" class="medium"/><path d="M31 76 H69 Q77 76 77 84 V86 Q77 91 70 91 H30 Q23 91 23 86 V84 Q23 76 31 76Z" class="edge"/></g>',
  R: '<g transform="translate(50 94) scale(1.06 1.1) translate(-50 -94)"><path d="M25 24 H36 V35 H44 V24 H56 V35 H64 V24 H75 V44 Q75 47 69 50 L72 76 H28 L31 50 Q25 47 25 44Z" class="main"/><path d="M25 39 H75 V45 L69 50 L72 76 H57 L57 49 H31Z" class="shade"/><path d="M34 51 H43 L40 73 H32Z" class="highlight"/><path d="M31 29 H34 V38 H47 V29 H52 V40 H66 V29 H70 V41 H31Z" class="highlight"/><path d="M25 24 H36 V35 H44 V24 H56 V35 H64 V24 H75 V44 Q75 47 69 50 L72 76 H28 L31 50 Q25 47 25 44Z" class="edge"/><path d="M28 76 H72 Q80 76 80 84 V86 Q80 91 73 91 H27 Q20 91 20 86 V84 Q20 76 28 76Z" class="main"/><path d="M25 86 H71 Q75 86 75 81 V86 Q75 88 71 88 H27Z" class="shade"/><path d="M25 83 Q25 79 32 79 H69 Q73 79 74 82 H33 Q28 82 25 85Z" class="medium"/><path d="M28 76 H72 Q80 76 80 84 V86 Q80 91 73 91 H27 Q20 91 20 86 V84 Q20 76 28 76Z" class="edge"/></g>',
  B: '<g transform="translate(50 94) scale(1 1.01) translate(-50 -94)"><path d="M50 26 C62 32 74 46 74 59 C74 69 68 77 62 79 H38 C31 74 26 67 26 59 C26 46 38 32 50 26Z" class="main"/><path d="M53 29 C67 38 74 49 74 59 C74 70 67 78 61 79 H43 C60 64 66 48 53 29Z" class="shade"/><path d="M49 32 C35 41 30 53 33 62 L38 56 C37 45 45 37 53 34Z" class="highlight"/><path d="M50 26 C62 32 74 46 74 59 C74 69 68 77 62 79 H38 C31 74 26 67 26 59 C26 46 38 32 50 26Z" class="edge"/><circle cx="50" cy="18" r="8" class="main"/><path d="M43.84 20.8 Q52.96 23.44 54.64 12.56 A8 8 0 1 1 43.84 20.8Z" class="shade"/><ellipse cx="48.16" cy="15.52" rx="4.64" ry="2.48" transform="rotate(-35 48.16 15.52)" class="highlight"/><circle cx="50" cy="18" r="8" class="edge"/><path d="M60 35 L51 47" class="slash"/><path d="M28 76 H72 Q80 76 80 84 V86 Q80 91 73 91 H27 Q20 91 20 86 V84 Q20 76 28 76Z" class="main"/><path d="M25 86 H71 Q75 86 75 81 V86 Q75 88 71 88 H27Z" class="shade"/><path d="M25 83 Q25 79 32 79 H69 Q73 79 74 82 H33 Q28 82 25 85Z" class="medium"/><path d="M28 76 H72 Q80 76 80 84 V86 Q80 91 73 91 H27 Q20 91 20 86 V84 Q20 76 28 76Z" class="edge"/></g>',
  N: '<g transform="translate(50 94) scale(1 1.03) translate(-50 -94)"><path d="M24 76 C28 66 40 56 48 48 C40 56 27 59 19 52 Q12 47 17 40 L35 21 L35 16 Q58 19 71 32 C83 44 86 61 82 76Z" class="main"/><path d="M43 19 C65 22 80 39 83 55 L82 76 H51 C65 64 68 50 62 36 C58 27 49 23 43 19Z" class="shade"/><path d="M20 43 L39 23 L39 20 Q34 22 30 28 L18 43 Q16 47 20 43Z" class="highlight"/><path d="M24 76 C28 66 40 56 48 48 C40 56 27 59 19 52 Q12 47 17 40 L35 21 L35 16 Q58 19 71 32 C83 44 86 61 82 76Z" class="edge"/><circle cx="39" cy="36" r="3" class="detail-fill"/><path d="M29 76 H75 Q83 76 83 84 V86 Q83 91 76 91 H28 Q21 91 21 86 V84 Q21 76 29 76Z" class="main"/><path d="M26 86 H74 Q78 86 78 81 V86 Q78 88 74 88 H28Z" class="shade"/><path d="M26 83 Q26 79 33 79 H72 Q76 79 77 82 H34 Q29 82 26 85Z" class="medium"/><path d="M29 76 H75 Q83 76 83 84 V86 Q83 91 76 91 H28 Q21 91 21 86 V84 Q21 76 29 76Z" class="edge"/></g>',
  P: '<g transform="translate(50 94) scale(1 1.02) translate(-50 -94)"><path d="M43 53 H57 C58 63 63 71 74 79 H26 C37 71 42 63 43 53Z" class="main"/><path d="M51 54 H57 C58 65 64 74 74 79 H54 C57 69 55 61 51 54Z" class="shade"/><path d="M43 58 C40 65 35 72 31 76 H40 L48 57Z" class="highlight"/><path d="M43 53 H57 C58 63 63 71 74 79 H26 C37 71 42 63 43 53Z" class="edge"/><circle cx="50" cy="42" r="14" class="main"/><path d="M39.22 46.9 Q55.18 51.52 58.12 32.48 A14 14 0 1 1 39.22 46.9Z" class="shade"/><ellipse cx="46.78" cy="37.66" rx="8.12" ry="4.34" transform="rotate(-35 46.78 37.66)" class="highlight"/><circle cx="50" cy="42" r="14" class="edge"/><path d="M30 79 H70 Q78 79 78 84 V86 Q78 91 71 91 H29 Q22 91 22 86 V84 Q22 79 30 79Z" class="main"/><path d="M27 86 H69 Q73 86 73 81 V86 Q73 88 69 88 H29Z" class="shade"/><path d="M27 83 Q27 79 34 79 H67 Q71 79 72 82 H35 Q30 82 27 85Z" class="medium"/><path d="M30 79 H70 Q78 79 78 84 V86 Q78 91 71 91 H29 Q22 91 22 86 V84 Q22 79 30 79Z" class="edge"/></g>',
});

const PALETTES = {
  w: {
    main: "#e9e9e9",
    highlight: "#ffffff",
    shade: "#b7b7b9",
    medium: "#f9f9f9",
    facet: "#f4f4f4",
    outline: "#111213",
    detail: "#111213",
  },
  b: {
    main: "#323437",
    highlight: "#73787d",
    shade: "#202225",
    medium: "#53585d",
    facet: "#414448",
    outline: "#08090a",
    detail: "#08090a",
  },
} as const;
const NAMES: Record<GigaDiagramRole, string> = {
  K: "King",
  Q: "Queen",
  B: "Bishop",
  N: "Knight",
  R: "Rook",
  P: "Pawn",
};

function style(p: typeof PALETTES.w | typeof PALETTES.b): string {
  return `<style>
.main{fill:${p.main};stroke:none}
.edge{fill:none;stroke:${p.outline};stroke-width:5.2;stroke-linejoin:round;stroke-linecap:round}
.shade{fill:${p.shade}}
.highlight{fill:${p.highlight}}
.medium{fill:${p.medium}}
.facet{fill:${p.facet}}
.detail-fill{fill:${p.detail}}
.detail-line{fill:none;stroke:${p.detail};stroke-width:2.1;stroke-linecap:round}
.slash{fill:none;stroke:${p.detail};stroke-width:5.2;stroke-linecap:round}
</style>`;
}

/** The actual source SVG for a piece. No external artwork dependencies. */
export function gigaDiagramSvg(role: GigaDiagramRole, side: GigaDiagramSide): string {
  const name = `${side === "w" ? "White" : "Black"} ${NAMES[role]}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" aria-label="${name}">
<title>${name} — Giga Diagram</title>
${style(PALETTES[side])}
${GEOMETRY[role]}
</svg>`;
}

function imageUrl(role: GigaDiagramRole, side: GigaDiagramSide): string {
  return `data:image/svg+xml,${encodeURIComponent(gigaDiagramSvg(role, side))}`;
}

const URLS: PieceUrlTable = Object.freeze({
  1: imageUrl("P", "w"),
  2: imageUrl("N", "w"),
  3: imageUrl("B", "w"),
  4: imageUrl("R", "w"),
  5: imageUrl("Q", "w"),
  6: imageUrl("K", "w"),
  7: imageUrl("P", "b"),
  8: imageUrl("N", "b"),
  9: imageUrl("B", "b"),
  10: imageUrl("R", "b"),
  11: imageUrl("Q", "b"),
  12: imageUrl("K", "b"),
});

/** Select with <Chessboard pieces={gigaDiagram} />. */
export const gigaDiagram = createImagePieceSet(URLS);
