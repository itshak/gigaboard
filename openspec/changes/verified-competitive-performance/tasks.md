- [x] Inspect existing harness and identify invalid timing/input paths.
- [x] Add position checks, trusted mouse workload and CDP work metrics for existing three boards.
- [x] Confirm all new tests pass in CI (run 46166049175 and companion correctness workflows).
- [ ] Audit historical workloads for no-op moves.
- [x] Add native packed legal-move generation and metadata-only snapshots as next experiments.
- [x] Validate both experiments across CI and compare new microbenchmarks against base (run 46167978822; all nine benchmark jobs passed, import-order lint correction committed separately).
- [x] Upgrade GigaChess to 0.6.0 with a locked dependency and add a same-runner 0.5 vs 0.6 engine-only experiment.
- [x] Evaluate the paired engine experiment (46169739558, all 12 benchmark jobs and correctness checks green); retain 0.6.0. Legal generation 1.59–1.61x, FEN sync 1.35–1.68x, move+undo 1.18–1.29x; browser effects mixed. Replace temporary CI job with a rendering-batch comparison.
- [x] Implement FEN memoization, skip unused square subscriptions, and memoize stable overlay components.
- [x] Evaluate rendering batch against 5c295fb (46185706865): repeated FEN reads 42–67x, controlled 4x throttle 1.06–1.10x, normal macOS mixed; all benchmarks and unit tests passed, benchmark TS index-signature fix in next commit.
- [x] Implement lazy arrow backing stores, stable resize observers, and omit disabled drag ghosts.
- [x] Compare lazy overlays to 686aa9c on identical runners (46187980133 paired jobs all green: warm mount 1.32–1.83x, resize 1.59–2.38x, eight-board update 1.18–1.86x); production correctness passed.
- [x] Implement experimental native Board move execution, undo and null moves; add differential parity tests.
- [x] Native execution validated (46189655604, all 12 benchmarks and correctness workflows green); move+undo 2.53–4.87x, FEN sync 1.40–2.27x.
- [x] Implement one board subscription with memoized rank/square rendering, preserving custom piece DOM and ARIA behavior.
- [x] Rank batching rejected and reverted: 46193150513 paired jobs passed but eight-board task time rose 6–17%, macOS controlled time rose 38%.
- [x] Implement isolated read-only, animation-disabled image-node reuse; retain React renderer for interactive and custom pieces, SSR/hydration.
- [x] Image reuse paired benchmarks (46194765227): controlled 1.12–1.39x, throttled 1.31–2.10x; eight-board throttled 1.23–4.15x, normal Windows regressed. All 42 test files pass on both runtimes; main bundle exceeds 28 KB by 377 B.
- [x] Consolidate duplicate FEN piece mapping, slot markup, geometry, image styles, filters and animation helpers without changing the size budget.
- [x] First consolidation recovered 336 B (46196219330); 41 B remains above the unchanged limit.
- [x] Share controlled/ordinary animation geometry, defaults, WAAPI call and promotion detection.
- [x] PR #13 b04a64e bundle 27.96 KB, original 28 KB limit passed; CI and visual regression green.
- [x] Experiment with plain read-only grid host nodes instead of 64 hook-heavy square components; shared markup and ref rebinding preserve accessible roles and highlights.
- [ ] Compare lightweight grid against b04a64e on three OS and validate toggling read-only/custom labels.
- [x] Extend image-node reuse experimentally to interactive boards with animation explicitly disabled; preserve drag opacity, custom renderers and animated paths.
- [ ] Validate interactive reuse against b2909b4; check existing mutation budget, verified drag DOM, sound and accessibility tests.
- [x] Add independently pinned competitor adapters and controlled-position benchmarks.
- [x] Configure GitHub Actions for Linux, Windows and macOS; all future benchmark runs use CI, not aiserver.
- [x] Add seven-library warm mount, idle, resize, and destroy workloads with raw cleanup node counts.
- [x] Lifecycle workloads passed on all three OS (46185706865); benchmark TypeScript fix applied.
- [x] Add 8-board simultaneous controlled replay for all seven libraries.
- [x] Corrected grid workload validated on all three OS (46188817176).
- [x] Implement 120 ms controlled animation comparison for GigaBoard, Chessground and react-chessboard with final DOM geometry and task/settling measures.
- [ ] Validate animated comparison in CI and investigate remaining gaps.
- [ ] Profile losses, test optimizations, and verify performance and accessibility before merging.

- [x] Diagnose PR #13 WebKit failure: trace points to reset setup before drag, not rejected-move playback; synchronize fixture commit, assert actual rejection and repeat ten times on macOS WebKit.
- [x] Replace animation benchmark reset delay with bounded two-frame geometry settlement; keep exact final placement checks.
- [ ] Confirm corrected fixtures in CI.
- [x] PR #14 size overage 101 B; consolidate grid order, square parsing, piece lookup and color conversion without changing public size budget.
- [ ] Validate recovered bundle size.

- [x] Reject lightweight read-only grid after two paired runs (46198639932, 46199990757): mount gains on Linux/Windows, macOS and grid regressions; restore standard square renderer.
- [x] Sound fixture fix validated (46199990760), including 10 repeated rejected drags; 474 Bun tests passed; remaining size excess 30 B before grid rollback.
- [x] RCB geometry validation now uses actual cell containment and identity transform instead of assuming an intrinsically centered SVG; capture last observed failure diagnostics.
- [x] Experiment with absolute-sized persistent image nodes moved by a single percentage transform instead of two CSS grid placement writes. Animation-enabled/custom rendering stays unchanged.
- [ ] Compare absolute positioning against b04a64e and verify final DOM/resize, accessibility, sound and bundle size.

- [x] Transform positioning e39fa55: all companion checks passed; 27.92 KB. Paired eight-board gains 1.34/1.13/1.68x Linux/Windows/macOS and 1.49/1.18/1.59x throttled; controlled position gains 1.18/1.17/1.37x. Mac API unthrottled 0.58x requires repeat. Retain as provisional baseline.
- [x] Experiment with persistent nodes for animated read-only images using independent CSS translate and existing WAAPI transforms; cancel prior glide when a node moves, and discard stale scheduled controlled glides.
- [ ] Paired animation benchmark against e39fa55, repeat normal and throttled workloads; verify cancellation, geometry and 28 KB budget.

- [x] d97de69: all 473 Bun/Node tests, visual and FeelLab pass; 26 B gzip overage. Paired animation processing 1.25/1.06/0.97x and throttled 1.29/0.97/1.30x; interactive negative outliers despite unchanged animated interaction path. Do not accept yet.
- [x] Simplify signed FLIP displacement, avoid coordinate object allocation, skip empty unchanged squares and reuse per-subscription scratch arrays. Repeat paired workloads with reversed order to check order effects.
- [ ] Recheck size limit, regression tests and paired results; retain only reproducible gains.

- [x] ea0d302 repeated paired results (46206528321) confirm animation CPU task gains 1.23/1.20/1.25x Linux/Windows/macOS, throttled 1.25/1.23/2.01x. Earlier drag outliers do not reproduce. Visual and FeelLab pass; 20 B gzip overage remains.
- [x] Lean snapshot/store experiment: fill newly owned snapshot bytes directly, consolidate unsubscribe implementation, skip square diffs when no square listeners have been installed. Preserve per-square order and snapshot-of-listeners semantics.
- [x] Add regression tests for retained snapshot bytes, late subscription and subscribe/unsubscribe inside notifications.
- [ ] Compare to ea0d302 and confirm 28 KB compressed limit in CI.

- [x] 8d1dc74: 476 tests pass on Bun and Node; all 12 benchmark jobs pass, visual/FeelLab pass. Size 28,002 B. Paired make+undo 1.06/1.02/1.02x, controlled FEN 1.08/1.00/1.07x, eight-board 1.11/0.86/0.78x. Retain provisionally.
- [x] Experiment: omit empty selection/last-move pseudo-elements only on read-only grids, retain eager interactive highlights, preserve programmatic selection and last move. Share overlay coordinate geometry and reduced-motion helper.
- [ ] Verify pseudo-element materialization in Chromium/WebKit, measure against 8d1dc74, keep 28 KB limit.

- [x] cfa5798 size, visual and FeelLab pass; performance and CI queued. d09e9b3 visual passes but size over by 38 B; do not stack unvalidated renderer changes.
- [x] Add independent eight-board benchmark separating two-frame update TaskDuration from explicit placement validation TaskDuration, preserving the existing aggregate benchmark. Run every position through all-eight-board verification; report first-check completion and omit timing ranks for incomplete workloads.
- [ ] Compare separated diagnostics across seven libraries on three operating systems; quantify validation overhead before interpreting multi-board rankings. Geometry verification methods remain heterogeneous; do not claim equivalent validation costs or native display latency.

- [x] PR20 all workflows green; PR21 size passes, correctness and timing still pending. Keep engine query experiment independent on 40ff3d9.
- [x] Review GigaChess v0.6.0 source: legalRepetitionEp checks at most two adjacent pawn origins and calls isLegal; insufficient-material predicate rejects any pawn, rook or queen. Reuse these exact guards in adapter instead of full EP move generation and material analysis on ordinary positions.
- [x] Add differential EP edge/pin/two-candidate tests and terminal state fixtures; benchmark canonical FEN reads after load and repeated opening terminal-state queries.
- [ ] Verify identical adapter semantics and measure paired core/browser workloads; retain original size limit.

- [x] PR21 all checks pass. Subscribed global+square move/undo paired 1.09/1.00/1.37x; isolated grid 1.04/1.21/0.68x normal, 1.15/1.18/0.83x throttled. Keep independent pending repeat; no blanket win claim.
- [x] PR22 479 tests pass on both runtimes; visual/FeelLab pass. EP normalization 1.65/1.58/1.67x impossible, 1.19/1.19/1.25x legal; opening terminal-state query 1.29/1.23/1.30x. Size exceeds 28 KB by 70 B.
- [x] Simplify cursor setup: no subscription when drag disabled; set invariant premove attribute once per effect, clean captured DOM node on cleanup. Reuse cursor transition test from PR19. Remove redundant pass UCI normalization from controlled transition parser (regex already rejects pass and invalid inputs).
- [ ] Repeat paired engine/browser benchmarks and require size gate without raising limit.

- [x] b99e981: 480 tests pass, visual and FeelLab pass; 13 B over budget. Reversed A/B confirms impossible EP 1.64/1.52/1.56x, legal EP 1.15/1.30/1.09x, game-over 1.33/1.26/2.56x. Browser results mixed; no universal win claim.
- [x] Consolidate engine load/reset, use cached Board.inCheck to select mate or stalemate predicate. Preserve failure atomicity, starting-position reset and exact repetition checks.
- [ ] Verify latest revision against original size budget and differential tests.

- [x] b5bef08 size 28,047 B (+34 B relative to b99e981); reject the latest engine load/terminal consolidation, restore verified b99e981 adapter.
- [x] Reduce check highlight to one checked-king-square selector and one component; retain no board scan outside check, preserve position/turn/orientation and check removal. Test consecutive checked FENs, same placement and reset.
- [ ] Verify size and benchmark paired revision. PR23 image-only experiment remains separately queued.

- [x] PR22 217e42c and PR23 9fabac3: all workflows green. Engine fast-path gains reproduced (impossible EP 1.55/1.54/1.53x; legal EP 1.29/1.22/1.52x; game-over 1.39/1.28/1.59x). Browser timing remains noisy. PR23 animation task 1.10/1.04/1.04x normal, 1.06/1.01/1.07x throttled; mount 1.07/1.06/1.17x; isolated grid 0.94/1.20/1.05x normal and 0.93/1.12/1.11x throttled.
- [x] Combine green PR22 with PR21 copy-on-write dispatch and PR23 image renderer (production and regression tests only). Combined candidate is an experiment, not a release selection.
- [x] Counterbalanced ABBA/BAAB paired workflow on each OS, identical benchmark source, both individual speedup ratios and geometric mean, fail on missing workload or incomplete isolated grid validation. Preserve raw artifacts and 28 KB gate.
- [ ] Evaluate combined results versus 40ff3d9; reject or isolate regressions before release.

- [x] PR24 bfa0ad7 all checks green. Counterbalanced geometric means (Linux/Windows/macOS): impossible EP 1.62/1.57/1.61x, opening game-over 1.26/1.37/1.51x, subscribed move+undo 1.13/1.12/1.12x, subscribed FEN 1.10/1.10/1.07x; isolated grid normal 1.00/0.91/0.95x, throttled 1.01/1.03/0.96x; trusted drag normal 1.00/0.91/0.97x. No general browser win.
- [x] PR25 all workflows green. Lazy diff core FEN without descriptor reads 1.21/1.22/1.00x, move+undo 1.15/1.12/1.07x; with descriptor reads 1.04/0.98/0.79x and 1.00/0.99/0.50x (macOS unrelated core metrics also varied). Browser gains inconclusive. Include as provisional candidate with read-cost benchmarks retained.
- [x] PR26 def9ba4 unit tests both runtimes, typecheck, size, visual, FeelLab, 12 performance jobs green; CI lint fails only formatting in exhaustive test. Pawn move+undo 2.22/2.56/2.39x, knight 2.16/2.93/2.40x, illegal e2e5 9.44/10.97/7.65x, wrong-turn 22.27/14.27/63.16x. Model make+undo 1.15/1.19/1.31x. Fix exact formatter mismatch in consolidation.
- [x] New candidate: retain PR24 core/listeners and PR22 highlights/cursor, include PR25 lazy diff and PR26 targeted validation. Restore PR22 image renderer (PR23 gains did not translate into reliable combined browser win). This is a selection experiment, not a claim that renderer caused all regressions.
- [ ] Counterbalanced validation against 40ff3d9, full competitor results, all gates including original 28 KB budget. Reject regressions or isolate before release.

- [x] Reuse preliminary native Board96 migration (5d48aa4) from the other development branch; verify published 0.7.0 tarball declarations and registry integrity. Pin exact released package in dependency and lock. Remove unpublished package override.
- [x] Counterbalanced comparison of published 0.7.0 integration against exact 0.6.0 consolidation ee5b095 on Linux/Windows/macOS, identical workloads and full competitor suite. Baseline is performance reference, not green release.
- [ ] Verify full released-package tests, original size budget and paired performance; resolve any strict FEN migration or API regressions before selecting release.

- [x] Released 0.7.0 PR28: 488 tests pass on both runtimes, typecheck, visual, FeelLab and 27.77 kB size pass. ABBA results documented in docs/native-board96-migration.md. Lint import ordering only failure.
- [x] Fix import ordering and refine native castling normalization (avoid role/color checks on ordinary moves), terminal draw short-circuit, EP FEN normalization without split/join. Avoid materializing lazy descriptors for silent confirmations and disabled animations while preserving drag-skip and capture-feedback semantics.
- [ ] Re-run CI and paired 0.6.0 comparison; verify descriptor-read avoidance test and existing sound/castling fixtures. Do not claim gains for latest changes until measured.

- [x] Final candidate 464a130: full CI incl. lint/typecheck/unit/package inspection, size, visual and FeelLab green. All three ABBA and competitive jobs green. Record final ratios and limitations in migration docs; update README without unsupported fastest/120 Hz claims.
- [x] Select cumulative native Board96 implementation for release; retain validated renderer reuse, snapshot/store, input and audio correctness changes. Exclude rejected rank batching, lightweight grid and mixed image-wrapper experiment. Native host acceptance and broader competitive superiority remain follow-up goals, not release claims.
