# Local verification

Checked on December 30, 2026 UTC with Node 24.24, Chromium 159 and Docker Desktop. The two-container preview runs on port 4192. The separate headless test profiles and disposable port 4193 service were used for automated scoring.

## Balance check delay and release

Settings supports Instant, 0.5 s, 1 s (default) and 2 s. Tests use a controlled browser clock to check that a second tap resets the wait, warnings never flash when switching to the correct symbol, and line glows wait for the final choice. They also check immediate correction, persistence, invalid saved settings, and an undelayed final move with the two-second option.

The release test serves the actual Pages artifact at the project URL inside an isolated browser. It checks path and manifest identity, the build revision, the ranked invitation with a simulated response, the one-second and trumpets-only defaults, saved half-second and voice overrides, and the clean Share URL.

## Puzzle quality

A run of `node scripts/verify-seeds.mjs 100000` compared each generated board with a separate enumeration of all 11,222 valid completed grids. All 100,000 puzzles were distinct. Every puzzle had one matching completed grid, a legal full answer and a complete single-step deduction trace. The in-game capped search and the independent enumeration agreed.

| Measurement | Result |
| --- | ---: |
| Distinct starting layouts, ignoring links | 99,991 |
| Distinct solved grids | 9,719 |
| Puzzles with 6 / 7 / 8 / 9 givens | 6,703 / 21,561 / 40,023 / 31,713 |
| Puzzles with 8 / 9 / 10 edge clues | 25,824 / 33,744 / 40,432 |
| Links across / down | 452,379 / 462,229 |
| Matching / opposite links | 345,119 / 569,489 |
| Generation time, median / p95 / p99 on this PC | 0.108 / 0.367 / 0.811 ms |
| Slowest observed generation | 73.55 ms |

The interactive game generates in a Web Worker. These timings are from Node and depend on machine load. The entire 100,000-seed verification took about 44 seconds in the recorded run. It is a sample of the seed space. The generator also checks every puzzle at runtime.

A separate test verified every inference from all legal completions of its visible line on 2,500 puzzles. Applying hints corrected 1,000 arbitrarily misfilled boards. The private example fixture yielded the pictured solution with 30 deductions. It exercises repeated rows, the six givens, five equality clues and three opposite clues.

## Release checks

| Check | Result |
| --- | --- |
| App engine, saves, scoring and development-server privacy | 14 tests passed, plus 3 private example checks locally |
| Isolated Worker and SQLite | 2 tests passed |
| Browser and PWA | 14 tests passed |
| Pages build with simulated leaderboard | 1 test passed |
| Disposable Docker integration | 2 end-to-end tests passed |
| App type check, Vite production build, cf types, Worker type check and build | Passed |
| Playable preview smoke check | Passed on localhost and the host Wi-Fi address |

- The layout test covered 34 sizes from small portrait phones to 1920 × 1080. It also checked hint placement, both board positions, and short landscape at 480 × 320 and 568 × 320.
- Browser coverage included touch emulation, keyboard movement and marking, undo, pause, reset, restored preferences, background timing, storage failure, locked givens, hints, solved feedback, a rendered confetti canvas, win-sound controls and reduced motion. The automated accessibility scan covered the board, guide, interactive practice, settings, modes, share and victory.
- Two real Vite releases were served in succession under the same scope. Deferring the update, playing further, then applying it from Settings preserved progress. Missing assets and a mismatched shell failed safely. Offline reload and new puzzles worked. A separate ranked update test preserved the attempt ID, seed, saved choices, board and ranked start through an outage.
- The local Worker and separate profiles exercised the empty queue, automatic promotion, optional opening time, invalid proof rejection, lost start and finish responses, retry without duplicates, manual opt-out, history, public challenge, replay, hint disqualification and offline score sync. Ranked time included the offline interval before submission.
- A fresh profile plays the trumpet fanfare without speech. With the voice enabled, a solve after an offline reload played the cached cheer once before the fanfare. Tests also cover missing audio, muted wins, leaving during playback, reloading completed games and delayed ranked verification.
- The final move keeps keyboard focus on the last tile and leaves all 36 cells visible and locked. A browser test compares the grid position and size before and after the win at 13 viewport sizes. Standings are opened on request.
- The preview's offline assets returned successfully. The shell, worker and version file agreed. Requests for both private PNGs, the test fixture and the Worker source were rejected by the preview.

## Limits

The phone and tablet views are Chromium viewport and input emulations. Browser install events and platform-specific instructions were exercised without installing onto a physical phone. The Wi-Fi URL was checked from the host PC. Public deployment and the dashboard have separate release checks.

See [the README](README.md#verification) for repeatable commands. Local captures are written to `screenshots/preview/`.
