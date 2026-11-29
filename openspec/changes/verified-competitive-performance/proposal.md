# Verified competitive performance

The current synthetic drag harness and frame-paced API tests can reward rejected moves or timer waits instead of work. Establish correctness-qualified, repeatable comparisons before optimizing.

## Scope
- Verify every measured accepted position against a reference rules engine.
- Separate rules + UI commits, externally controlled positions, real pointer interactions, animation, idle work, multi-board memory and lifecycle.
- Add competitors incrementally (Lightsquare, cm-chessboard, UltraChess React, chessiro-canvas) with pinned versions and explicit feature parity; keep GPL competitors isolated from the MIT production package.
- Run browser comparisons in CI with raw samples, environment metadata and repeatable summaries. No fastest claim from unverified or statistically indistinguishable results.
- Profile losses and preserve existing accessibility, sound and correctness gates.
