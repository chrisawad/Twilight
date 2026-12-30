import { createLeaderboardWorker, InvalidSolution } from '@chrisawad/leaderboard/worker'
import { rules } from '../src/leaderboard/rules.ts'
import { isSolved } from '../src/game/board.ts'
import { generate } from '../src/game/generate.ts'

export default createLeaderboardWorker<number>({
  ...rules,
  validateSolution(seed, { cells }) {
    // Trust neither a client-provided board nor a client-supplied win flag.
    const puzzle = generate(seed)
    if (!isSolved(puzzle, cells)) throw new InvalidSolution('Invalid solution. Check all 36 tiles, including the givens.')
    return cells
  },
}) satisfies ExportedHandler<Env>
