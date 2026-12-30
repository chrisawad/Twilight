# Glow Balance rules

Fill every space on a six-by-six board with a sun or a crescent moon. Only horizontal and vertical neighbors matter.

- Each row and each column needs exactly three suns and three moons.
- Three consecutive suns or three consecutive moons break the rule. Two together are fine.
- An **=** on a shared edge requires the two touching tiles to match. A **×** requires one sun and one moon. An unmarked edge imposes no extra condition.
- Shaded tiles with corner locks are **givens**. You cannot edit them.
- Rows and columns may repeat. Diagonals have no constraints.

A win requires all 36 entries, the original givens, all edge relations, balanced rows and columns, and no runs of three. The game checks the actual grid after each move. The user’s private examples are local test references only. The playable puzzles come from the generator.

## Controls

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Cycle a tile | Tap or click | Space or Enter |
| Cycle backwards | Right-click or Shift-click | Shift + Space or Shift + Enter |
| Move between tiles | Tap a tile | Arrows, Home or End |
| Place a specific symbol | Cycle until it appears | S or 1 for sun, M or 2 for moon |
| Clear | Cycle back to empty | Backspace, Delete or 0 |
| Undo | Undo | Ctrl + Z or Command + Z |

The default cycle starts with a sun. **Place moons first** reverses it. Undo keeps up to 250 edits. Reset clears all editable tiles and undo history while preserving the timer and any previous hint use.

**Balance check delay** in Settings controls when rule warnings and completed lines light up. Choose Instant, 0.5 seconds, 1 second (the default), or 2 seconds. Each move restarts the delay. Your choice, save, timer and final solve take effect immediately.

## A deduction, one tile at a time

| Visible evidence | Forced move |
| --- | --- |
| One side of a link has a symbol | Match it for = or place its opposite for ×. |
| Two identical symbols touch | A blank immediately beside that pair on the same line must be the opposite. |
| Two identical symbols surround a blank | Fill the gap with the opposite symbol. |
| A line has three of one kind | All its remaining tiles need the other kind. |
| A blank = pair sits beside a known symbol in the same line | The pair must be opposite the known symbol to avoid three alike. |
| A line has room for only one more sun | An empty = pair must be two moons. An empty × pair reserves the last sun, so every other blank needs a moon. The same reasoning works with the symbols reversed. |

The hint highlights its evidence and target. It can explain a forced placement or correct a conflicting entry. Applying a hint is optional. Revealing the first hint after confirmation removes score eligibility, even if you undo the placement. Reading the rules and trying the practice examples have no effect on your time eligibility.

## Generation and verification

Version 1 uses an unsigned 32-bit seed and deterministic integer operations. A browser Web Worker builds the board. A small fallback runs after yielding if the host disallows workers. Neither backend availability nor a downloaded puzzle list is required.

1. Shuffle the legal six-symbol rows for each depth. A depth-first search rejects column prefixes that cannot complete a legal line. It allows repeated rows and columns.
2. Pick disjoint orthogonal edges from the completed grid. Place starting tiles of both kinds, spread across the board. Never put a link between two givens. Most candidates use six to nine givens and eight to ten links.
3. Run the deduction engine from the givens. When blocked, reveal only a still-undeduced entry. Try another layout if the normal clue budget is exhausted. A bounded last pass can add more givens to guarantee progress.
4. Accept a layout only when the human-style steps finish legally **and** a separate row search capped at two answers finds exactly one. The search engine never supplies a move to the hint engine.

The tests build a further independent index of all 11,222 legal full grids by filling one square at a time. The large sample checks that exactly one index entry satisfies every generated board. A different test enumerates all legal completions of each crossing line to check each deduction from the local evidence alone.

Change the generator version when changing how a seed maps to a board. A puzzle number in Standard is a local counter. A ranked board number comes from the leaderboard database. Neither is a seed.
