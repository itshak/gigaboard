# GigaBoard native Board96 migration

GigaBoard now targets the published GigaChess 0.7.0 package exactly.
The root Board API is the canonical 96-byte Rust-shaped board, not the
legacy Position/Board facade. Board.fromFen, packed isLegal/playTrusted,
readPieces, clone and equalsForRepetition are used directly. Native
colors (white=1, black=0) are translated at the UI boundary. Moves2
retain king-to-rook castling; FEN output normalizes non-legal EP;
null/history behavior and exact repetition checks are retained. Each
ordinary move owns one clone and shares immutable history states for undo.
The adapter keeps the cold zero-hash convention until tables load.
Playable FEN parsing follows the stricter native engine contract.

The release tarball and integrity are recorded in bun.lock; no source
checkout or temporary dependency override is required. CI installs the
frozen lock and tests the package on Linux, Windows and macOS.

## Performance comparison

The counterbalanced benchmark compares the migrated candidate against
the exact 0.6.0-based consolidation commit
ee5b095b1c98bf60b1ac7990ffa769724c8145d2. The 0.6.0 revision is a
performance reference, not a fully green release (size/CI failed).
Identical workload sources, locked package versions, Node 22,
Chromium, two pairs per OS, raw data and geometric means. This is an
end-to-end adapter migration comparison, not an isolated engine-only
benchmark; no performance claims until measurement.

The GigaChess/chessjs facade is used only as a test reference, not as a
production adapter or fallback. No legacy 0.6.0 implementation is
shipped. The existing 28 KB budget stays unchanged.

### Released 0.7.0 measured results (293cb3b)

Counterbalanced geometric mean speedup relative to ee5b095 / 0.6.0
(Linux / Windows / macOS):

| Workload | Linux | Windows | macOS |
| --- | ---: | ---: | ---: |
| Read board | 4.771 | 7.630 | 4.911 |
| Legal moves all | 1.872 | 2.109 | 3.819 |
| Legal moves e2 | 2.032 | 2.234 | 3.462 |
| Model move + undo | 1.178 | 1.248 | 1.322 |
| Subscribed move + undo | 1.250 | 1.212 | 1.386 |
| Isolated 8-board update 1x | 1.044 | 1.022 | 1.157 |
| Isolated 8-board update 4x | 1.103 | 1.004 | 1.258 |
| Load + normalize impossible EP | 0.773 | 0.764 | 0.915 |
| FEN with descriptor read | 0.937 | 0.933 | 0.836 |
| Mount | 1.016 | 1.006 | 0.736 |

All paired jobs passed (run 46300375899). Both Bun and Node passed
488 tests, visual and FeelLab passed, bundle 27.77 kB. Lint failed
only import ordering, corrected in subsequent revision. Browser
results are workload-specific; do not claim universal improvements.
