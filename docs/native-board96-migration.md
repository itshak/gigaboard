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

### Final refinement candidate (464a130)

Same counterbalanced reference, geometric mean speedup (higher is better).
[Raw CI evidence](https://github.com/itshak/gigaboard/actions/runs/46301819822).

| Workload | Linux | Windows | macOS |
| --- | ---: | ---: | ---: |
| Read board | 4.374 | 6.626 | 4.266 |
| Legal moves all | 2.135 | 2.085 | 1.740 |
| Legal moves e2 | 2.192 | 2.227 | 1.936 |
| Model move + undo | 1.270 | 1.260 | 1.280 |
| Rejected illegal own-piece move | 2.801 | 2.714 | 3.055 |
| Subscribed move + undo | 1.208 | 1.252 | 1.015 |
| Controlled position task, 1x | 1.069 | 1.097 | 1.025 |
| Controlled position task, 4x | 1.111 | 1.152 | 1.170 |
| Isolated 8-board update, 1x | 1.055 | 1.020 | 1.026 |
| Isolated 8-board update, 4x | 1.050 | 0.992 | 1.288 |
| Mount | 0.967 | 0.982 | 0.885 |
| Trusted drag, 1x | 1.024 | 0.979 | 0.420 |
| Trusted drag, 4x | 1.010 | 1.034 | 1.509 |
| Impossible EP load | 0.827 | 0.833 | 0.882 |
| Game-over query | 0.929 | 0.986 | 0.892 |
| Cached FEN read | 0.397 | 0.858 | 0.865 |

The macOS drag and resize numbers vary substantially between runs.
The 1x drag regression in this paired comparison is not a universal
improvement; the independent competitive run ranks GigaBoard first
on all six drag configurations. Further native host testing is needed.
All correctness workflows and size checks passed; all three paired
and all three competitive jobs passed. The original budget is retained.
