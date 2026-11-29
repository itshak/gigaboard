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
