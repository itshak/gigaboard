# Changelog

## 1.9.0

* Default to the original, offline Giga Diagram V5 (Modern Staunton Ebony) across interactive, editor and static boards.
* Replace all twelve Giga Diagram SVGs with the approved three-point queen, cross-free king, short bishop cut and refined proportions. Neo remains opt-in.
* Budget the embedded default artwork explicitly: 31 kB interactive, 5 kB server, 4 kB standalone artwork (minified/gzipped).

## [1.8.0](https://github.com/itshak/gigaboard/compare/v1.7.3...v1.8.0) (2026-11-29)

### Features

* Migrate to the published GigaChess 0.7.0 native Board96 API, pinned in the dependency and lockfile. No legacy engine fallback.
* Retain GigaBoard's public model, packed move, undo, repetition, controlled-position, and accessibility interfaces. Playable FEN validation follows the stricter Board96 engine contract; editor-only positions remain separate.

### Performance

* Native packed move execution, direct piece extraction, targeted legality checks and efficient repetition snapshots.
* Copy-on-write listener dispatch, immutable position snapshot reuse, lazy fallback animation descriptions, stable overlay subscriptions and reduced cursor work.
* Reuse built-in piece image nodes, transform positioning, animated read-only reuse, lazy read-only highlights and arrow bitmap allocation.
* Avoid unused animation descriptions during silent controlled updates; preserve capture sound and drag animation behavior.

### Verification

* Full correctness, size, visual and FeelLab gates passed on candidate 464a130. Cross-platform ABBA comparisons against 0.6.0 and verified competitive browser suites passed.
* See [migration benchmarks](../../docs/native-board96-migration.md) for speedups, regressions and limitations. No native 120 Hz or universal performance claim.

## [1.7.3](https://github.com/itshak/gigaboard/compare/v1.7.2...v1.7.3) (2026-11-11)


### Bug Fixes

* **audio:** restore capture and mouse sounds in controlled boards ([5168300](https://github.com/itshak/gigaboard/commit/516830008036d092198818cdeccd67bf3157a0c3))

## [1.7.2](https://github.com/itshak/gigaboard/compare/v1.7.1...v1.7.2) (2026-11-10)


### Bug Fixes

* **audio:** preserve capture cues on controlled position updates ([c04337e](https://github.com/itshak/gigaboard/commit/c04337eec370bbc34a290734a9ffa1b761e5680e))

## [1.7.1](https://github.com/itshak/gigaboard/compare/v1.7.0...v1.7.1) (2026-11-08)


### Bug Fixes

* **feellab:** satisfy Biome formatting and preserve ghost on renderer swap ([963a045](https://github.com/itshak/gigaboard/commit/963a045624f98816fefb838c88491eba75be752b))


### Performance

* **gigaboard:** opt-in pointer geometry cache and lean drag ghost slots ([096cbf4](https://github.com/itshak/gigaboard/commit/096cbf4114272ad5c1d91a30ac217df0da9e064d))

## [1.7.0](https://github.com/itshak/gigaboard/compare/v1.6.0...v1.7.0) (2026-11-07)


### Features

* **feellab:** add touch-aware adaptive drag threshold experiment ([7ef3f24](https://github.com/itshak/gigaboard/commit/7ef3f24bbe30fb8bd7d0dcd1cb9d8768c49ddbe1))
* **feellab:** expose opt-in board pickup timing and activation threshold for A/B tests ([14ee8df](https://github.com/itshak/gigaboard/commit/14ee8df1e981bd24b5719663c3009e60f397bedf))
* **sound:** allow SAN-compatible capture-first audio cue priority ([7d450e1](https://github.com/itshak/gigaboard/commit/7d450e1e73205d3e723f8ab7af305808fbeddd39))
* **sound:** expose capability marker for safe cross-version app migration ([6c69ce9](https://github.com/itshak/gigaboard/commit/6c69ce93688ccf0fa40ee37aea94e3b0028a2aa3))
* **sound:** support host Web Audio backends and confirmed controlled-position cues ([5e4786e](https://github.com/itshak/gigaboard/commit/5e4786e90a380cca7254ff0418448071e1c43650))


### Bug Fixes

* **feellab:** restore click-to-move castling targets found by real Playwright CI ([9d69c55](https://github.com/itshak/gigaboard/commit/9d69c5526b715b3291c2541fc34e640b0dfc9360))
* **sound:** keep warmup source dependencies and satisfy Biome formatting ([32e6176](https://github.com/itshak/gigaboard/commit/32e617647c4608981818a6737b8223be09c622ec))
* **test:** format sound priority tests for Biome CI ([7b23803](https://github.com/itshak/gigaboard/commit/7b23803519a7b221b0594783d20edcf393043764))

## [1.6.0](https://github.com/itshak/gigaboard/compare/v1.5.4...v1.6.0) (2026-11-04)

### Features

* **pieces:** add the approved Giga Diagram V4 piece set as the optional `gigaboard/pieces/giga-diagram` export, with all twelve self-contained SVG pieces and matched geometry for both colors. Includes the RTL coordinate isolation from 1.5.4.

## [1.5.4](https://github.com/itshak/gigaboard/compare/v1.5.3...v1.5.4) (2026-11-03)

### Bug Fixes

* **rtl:** isolate interactive, editor and static chess coordinate grids from RTL document direction. Piece squares, backgrounds, pointer geometry and keyboard coordinates retain the orientation selected by the chessboard rather than mirroring in Hebrew/Arabic interfaces.

## [1.5.3](https://github.com/itshak/gigaboard/compare/v1.5.2...v1.5.3) (2026-10-29)

### Bug Fixes

* **deps:** accept gigachess 0.5 (`^0.4.1 || ^0.5.0`), so an app on gigachess 0.5 shares one copy with the board instead of bundling a second 0.4. The board uses no API that 0.5 changed.

## [1.5.2](https://github.com/itshak/gigaboard/compare/v1.5.1...v1.5.2) (2026-10-13)

### Bug Fixes

* **selection:** enhance legal move target indicator visibility across themes; render prominent quiet move dots and ensure occupied capture squares render outer corner cutouts and rings so indicators are never hidden beneath enemy pieces.

## [1.5.1](https://github.com/itshak/gigaboard/compare/v1.5.0...v1.5.1) (2026-10-07)

### Features

* **board-editor:** add `id`, `onFocus`, and `onBlur` props to `BoardEditorProps`. Render dedicated high-contrast visual square focus indicator overlay (`[data-gb-editor-focus-square]`) for keyboard navigation and sighted accessibility.

## [1.5.0](https://github.com/itshak/gigaboard/compare/v1.4.4...v1.5.0) (2026-10-07)

### Features

* **board-editor:** add first-class accessible `BoardEditor` component with `role="application"`, JAWS/NVDA single-key shortcut support (`p`/`P`, `k`/`K`, `n`/`N`, etc.), orientation-aware square navigation, piece removal (`Backspace`/`Delete`), live announcements, and high-contrast focus indicator.
* **geometry:** export `algebraicOf` and `squareOf` square name helpers.

## [1.4.4](https://github.com/itshak/gigaboard/compare/v1.4.3...v1.4.4) (2026-09-29)

### Features

* **null-move:** tolerate the CBH null move (pass) as the `u16` sentinel `0xffff` (UCI `"0000"`, PGN/SAN `"--"` / `"Z0"`). `model.pass()` plays a pass that flips the turn and advances both clocks — the fullmove number always increments, since a pass completes a full move — and is refused while the side to move is in check. A pass moves no piece, so it schedules no animation, paints no last-move tint or legal-target ring, and is announced as "Passes.". A pass is never originated by a click, drag, keyboard, or selection path.

## [1.4.3](https://github.com/itshak/gigaboard/compare/v1.4.2...v1.4.3) (2026-09-22)

### Bug Fixes

* **arrow-model:** `setManaged`/`setAll` replace the stored instance when styling changes under a matching identity key (e.g. a `label.fontSize`-only change now commits and repaints instead of being silently dropped)

## [1.4.1](https://github.com/itshak/gigaboard/compare/v1.4.0...v1.4.1) (2026-09-22)

### Bug Fixes

* **board-model:** guard `process.env` access for WebKit/Safari/browser environments where `process` is undefined

## [1.4.0](https://github.com/itshak/gigaboard/compare/v1.3.4...v1.4.0) (2026-09-22)

### Features

* **arrows:** integrated Aero-Chisel tactical arrows with dynamic evaluation centering and tactile 3D lighting
* **arrows:** sculpted Aero-Sharp chisel pointer for non-evaluation moves with +3.7u shaft clearance
* **arrows:** Russian Г-shape knight routing with collinear file/rank collision evasion
* **arrows:** split-Z and Apple elevation filter with userSpaceOnUse bounds

## [1.3.4](https://github.com/itshak/gigaboard/compare/v1.3.3...v1.3.4) (2026-09-09)


### Bug Fixes

* **board-model:** only normalize castling targets for king moves ([12941cf](https://github.com/itshak/gigaboard/commit/12941cfe8d62ab67019957de07130a0ee4086eee))

## [1.2.3](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.2.2...react-v1.2.3) (2026-05-08)


### Bug Fixes

* **react:** classify controlled capture feedback ([f47ff00](https://github.com/yahorbarkouski/ultrachess-react/commit/f47ff0077d3ceeab8c2320235b35675d50ecf1ec))

## [1.2.2](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.2.1...react-v1.2.2) (2026-05-07)


### Bug Fixes

* **react:** resolve packaged sound asset URLs ([4eb2d66](https://github.com/yahorbarkouski/ultrachess-react/commit/4eb2d66d75d80c7c602291d500ccde86d3750d1a))

## [1.2.1](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.2.0...react-v1.2.1) (2026-05-07)


### Bug Fixes

* **react:** emit feedback for controlled positions ([29439e9](https://github.com/yahorbarkouski/ultrachess-react/commit/29439e90b005e6f33fb75802a57690b7256e7cb3))

## [1.2.0](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.1.6...react-v1.2.0) (2026-05-07)


### Features

* **react:** add mobile move haptics ([a6ca8e2](https://github.com/yahorbarkouski/ultrachess-react/commit/a6ca8e20e01fd6bc5f284761b582074d9f10e4a0))

## [1.1.6](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.1.5...react-v1.1.6) (2026-05-05)


### Bug Fixes

* render knight arrows as bent paths ([bc99efc](https://github.com/yahorbarkouski/ultrachess-react/commit/bc99efcc9a0ee0d3094ee195827c38cc4c720478))

## [1.1.5](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.1.4...react-v1.1.5) (2026-05-04)


### Bug Fixes

* format controlled board memo wrapper ([9286bb0](https://github.com/yahorbarkouski/ultrachess-react/commit/9286bb01eae3eed5ad1dc9360055ebc190d69e85))
* optimize controlled analysis board updates ([cfb52bd](https://github.com/yahorbarkouski/ultrachess-react/commit/cfb52bd910104f0a45c00f9f350684d6e9642811))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @ultrachess/core bumped from 1.1.2 to 1.1.3

## [1.1.4](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.1.3...react-v1.1.4) (2026-05-04)


### Bug Fixes

* **react:** publish versioned internal dependencies ([c4c0334](https://github.com/yahorbarkouski/ultrachess-react/commit/c4c03343abdd14da8d720ba46b81096635687244))

## [1.1.3](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.1.2...react-v1.1.3) (2026-05-04)


### Bug Fixes

* added positionFen and positionTransition ([b8c2b96](https://github.com/yahorbarkouski/ultrachess-react/commit/b8c2b96c2ca23a58eab2aeb9ab04c9c293c1016d))

## [1.1.2](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.1.1...react-v1.1.2) (2026-05-02)


### Documentation

* better benchmarking ([0943511](https://github.com/yahorbarkouski/ultrachess-react/commit/0943511ba7342a2f851d8f867840b5e1fe4ef2f8))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @ultrachess/core bumped to 1.1.2

## [1.1.1](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.1.0...react-v1.1.1) (2026-04-19)


### Bug Fixes

* replace hype taglines with concrete numbers + populate npm keywords ([e4317cc](https://github.com/yahorbarkouski/ultrachess-react/commit/e4317cc95479f898583944e9450e212da3b0bc37))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @ultrachess/core bumped to 1.1.1

## [1.1.0](https://github.com/yahorbarkouski/ultrachess-react/compare/react-v1.0.0...react-v1.1.0) (2026-04-19)


### Features

* **M6:** chess.com move sounds, piece sets, and themes ([a5240ba](https://github.com/yahorbarkouski/ultrachess-react/commit/a5240bafd94d941270f8bdbbf534ff97ec68617e))
* **react:** M2 interactive chessboard — click-to-move, themed, layered rendering ([89a3c7f](https://github.com/yahorbarkouski/ultrachess-react/commit/89a3c7f4836e151b76f0e36c99b509587ee33afb))
* **react:** M3 drag + FLIP animations + promotion ([58a493d](https://github.com/yahorbarkouski/ultrachess-react/commit/58a493dda863f8ff52f74c5ac612c842136f98a3))
* **react:** M4 arrows + premoves + check/flash highlights + drag UX polish ([30b7a41](https://github.com/yahorbarkouski/ultrachess-react/commit/30b7a414e1be0e0af99f71f4ec28512a829af37b))
* **react:** M5 keyboard navigation + screen-reader announcer + static SSR board ([ea76d3c](https://github.com/yahorbarkouski/ultrachess-react/commit/ea76d3ca53a0077af19ac90404fcf742feb6daf4))


### Bug Fixes

* **react:** default allowPremove to false; flash red on wrong-turn drag ([4653095](https://github.com/yahorbarkouski/ultrachess-react/commit/4653095f9bf4476985f5cbf11391ad6d9ddcfb59))
* **react:** useChessGame infinite loop — drop modelOptions from useEffect deps ([bcf64ab](https://github.com/yahorbarkouski/ultrachess-react/commit/bcf64abdde86f5660864e80ed7bdea8457a356dd))


### Performance

* **react:** chessground-style imperative last-move controller ([ff93749](https://github.com/yahorbarkouski/ultrachess-react/commit/ff937491e106ec2712fc6f42c738d40a90e4db24))
* **react:** chessground-style imperative selection controller ([e655e2d](https://github.com/yahorbarkouski/ultrachess-react/commit/e655e2d8fc97157163ecf386ea3f404b3896337e))
* **react:** element pool, grid-area placement, imperative drag layer ([f27eed8](https://github.com/yahorbarkouski/ultrachess-react/commit/f27eed819f742abd32f1dbc325da5c9a4f7aaf49))
* **react:** stop &lt;Chessboard/&gt; re-rendering per move + 3-way Playwright bench ([ff257c4](https://github.com/yahorbarkouski/ultrachess-react/commit/ff257c42283adbf8e6c55a81982af2032771e8ce))


### Documentation

* readme and benches ([cbafafb](https://github.com/yahorbarkouski/ultrachess-react/commit/cbafafbdec0bc704733811cef080ab20eac1c76f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @ultrachess/core bumped to 1.1.0
