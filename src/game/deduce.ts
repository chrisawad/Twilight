import { HALF, SIZE, isSolved, lineName, lines, opposite, symbol, triples, type Board, type Cell, type Mark } from './board.ts'

export interface Step {
  index: number
  mark: Mark
  reason: 'link' | 'pair' | 'gap' | 'balance' | 'linkedPair' | 'reserve' | 'correct'
  source: number[]
  explanation: string
}

// This returns one forced move from visible information. It has no access
// to the seed, the search tree, or any solution used to construct the puzzle.
export function nextStep(board: Board, cells: readonly Cell[]): Step | undefined {
  for (const { a, b, same } of board.edges) {
    const [source, index] = cells[a] ? [a, b] : [b, a]
    const known = cells[source]
    if (!known || cells[index]) continue
    const mark = same ? known : opposite(known)
    return {
      index, mark, source: [source], reason: 'link',
      explanation: same ? 'The = joins matching symbols. Copy the ' + symbol(mark) + ' next to it.'
        : 'The × joins opposites. The neighbor is a ' + symbol(known) + ', so this must be a ' + symbol(mark) + '.',
    }
  }
  for (const group of triples) {
    const [a, b, c] = group
    const index = !cells[a] ? a : !cells[b] ? b : !cells[c] ? c : -1
    if (index < 0) continue
    const x = index === a ? b : a
    const y = index === c ? b : c
    const known = cells[x]
    if (!known || known !== cells[y]) continue
    const mark = opposite(known)
    return {
      index, mark, source: [x, y], reason: index === b ? 'gap' : 'pair',
      explanation: index === b
        ? 'Place a ' + symbol(mark) + ' between the two ' + symbol(known) + 's to avoid three in a line.'
        : 'Two ' + symbol(known) + 's are already together. A ' + symbol(mark) + ' here stops a run of three.',
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const index = line.find(j => !cells[j])
    if (index === undefined) continue
    for (const known of [1, 2] as const) {
      const source = line.filter(j => cells[j] === known)
      if (source.length === HALF) {
        const mark = opposite(known)
        return {
          index, mark, source, reason: 'balance',
          explanation: lineName(i) + ' already has three ' + symbol(known) + 's. Fill its empty spaces with ' + symbol(mark) + 's.',
        }
      }
    }
  }
  for (const { a, b, same } of board.edges) {
    if (cells[a] || cells[b]) continue
    const i = b - a === 1 ? Math.floor(a / SIZE) : SIZE + a % SIZE
    const line = lines[i]
    if (same) {
      for (const j of [a - (b - a), b + (b - a)]) {
        const known = cells[j]
        if (!known || !line.includes(j)) continue
        return {
          index: a, mark: opposite(known), source: [j, b], reason: 'linkedPair',
          explanation: 'The = pair sits beside a ' + symbol(known) + '. Both must be ' + symbol(opposite(known)) + 's to prevent three in a line.',
        }
      }
    }
    for (const known of [1, 2] as const) {
      const source = line.filter(j => cells[j] === known)
      if (source.length !== HALF - 1) continue
      const index = same ? a : line.find(j => j !== a && j !== b && !cells[j])
      if (index === undefined) continue
      return {
        index, mark: opposite(known), source: [...source, ...[a, b].filter(j => j !== index)], reason: 'reserve',
        explanation: lineName(i) + ' needs just one more ' + symbol(known) + '. ' + (same
          ? 'The = pair would add two, so both must be ' + symbol(opposite(known)) + 's.'
          : 'The × pair supplies it, leaving a ' + symbol(opposite(known)) + ' for this space.'),
      }
    }
  }
}

// Each step fills exactly one blank. No recursive speculation or backtracking.
export function trace(board: Board) {
  const cells = [...board.givens]
  const steps: Step[] = []
  for (let step = nextStep(board, cells); step; step = nextStep(board, cells)) {
    cells[step.index] = step.mark
    steps.push(step)
  }
  return { steps, cells, complete: isSolved(board, cells) }
}

export function hint(board: Board, cells: readonly Cell[]): Step | undefined {
  // Follow the givens until the earliest disagreement. All supporting
  // placements then have a derivation independent of the player's mistakes.
  const solved = trace(board)
  const hasError = solved.steps.some(step => cells[step.index] && cells[step.index] !== step.mark)
  if (!hasError) return nextStep(board, cells)
  // Some deductions reference an empty linked pair. Walk only as far as
  // the first missing or wrong value, before any dependent placement.
  const step = solved.steps.find(s => cells[s.index] !== s.mark)!
  return cells[step.index]
    ? { ...step, reason: 'correct', explanation: 'Change this symbol. ' + step.explanation }
    : { ...step, explanation: 'A later mark needs a change. ' + step.explanation }
}
