# GigaBoard native Board96 candidate

The engine adapter on this development branch uses GigaChess's directly
operated Rust-shaped Board96 via the experimental native96 entry. Colors
are converted at the UI boundary, and moves2 remain king-to-rook castling.
Board renderer bytes are emitted directly from role/color planes; no
legacy Board or Position exists in the adapter. Undo and exact repetition
snapshots share independently owned states (one clone per transition).
Legal EP normalization and the existing null/history policy are preserved.
The adapter retains the existing cold zero-hash convention until tables
load. Playable FEN import is stricter than the old setup parser.

CI installs the exact package built from GigaChess 5eeb6429cfcfca2a65f7223301c2da2a97d71aa6 into a temporary
workspace lockfile and runs React package typecheck/build/tests on Linux,
macOS and Windows. The published dependency and lockfile remain unchanged
until GigaChess 0.7.0 is released; do not merge or publish this branch
before the final native entry and dependency lock are accepted.
