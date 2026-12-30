export const SIZE = 6
export const AREA = SIZE * SIZE
export const HALF = SIZE / 2
export const VERSION = 1
export type Mark = 1 | 2
export type Cell = 0 | Mark
export type Edge = { a: number; b: number; same: boolean }
export interface Board {
  givens: Cell[]
  edges: Edge[]
}
export interface Puzzle extends Board {
  seed: number
  version: number
}

export const isSeed = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 0xffffffff
export const opposite = (mark: Mark): Mark => mark === 1 ? 2 : 1
export const symbol = (mark: Mark) => mark === 1 ? 'sun' : 'moon'
export const position = (i: number) => 'Row ' + (Math.floor(i / SIZE) + 1) + ', column ' + (i % SIZE + 1)
export const indices = Array.from({ length: AREA }, (_, i) => i)
export const lines = Array.from({ length: SIZE * 2 }, (_, line) =>
  Array.from({ length: SIZE }, (_, j) => line < SIZE ? line * SIZE + j : j * SIZE + line - SIZE))
export const lineName = (line: number) => (line < SIZE ? 'Row ' : 'Column ') + (line % SIZE + 1)
export const triples = lines.flatMap(line => line.slice(2).map((_, i) => line.slice(i, i + 3)))

export function validCells(board: Board, cells: unknown): cells is Cell[] {
  return Array.isArray(cells) && cells.length === AREA && indices.every(i =>
    (cells[i] === 0 || cells[i] === 1 || cells[i] === 2) &&
    (!board.givens[i] || cells[i] === board.givens[i]))
}

export type Conflict = { cells: number[]; message: string; edge?: Edge }

export function conflicts(board: Board, cells: readonly Cell[]): Conflict[] {
  const issues: Conflict[] = []
  for (const edge of board.edges) {
    const { a, b, same } = edge
    if (cells[a] && cells[b] && (cells[a] === cells[b]) !== same) {
      issues.push({ cells: [a, b], edge, message: same ? 'The = needs two matching symbols.' : 'The × needs a sun and a moon.' })
    }
  }
  for (const group of triples) {
    const [a, b, c] = group
    const mark = cells[a]
    if (mark && mark === cells[b] && mark === cells[c]) {
      issues.push({ cells: group, message: 'Three ' + symbol(mark) + 's in a line. Break up the trio.' })
    }
  }
  lines.forEach((line, i) => {
    for (const mark of [1, 2] as const) {
      const filled = line.filter(cell => cells[cell] === mark)
      if (filled.length > HALF) issues.push({ cells: filled, message: lineName(i) + ' can only have three ' + symbol(mark) + 's.' })
    }
  })
  return issues
}

// Complete proof validation is shared with the Worker. A match against a
// client-supplied solution or a saved completion bit is never sufficient.
export function isSolved(board: Board, cells: unknown): cells is Mark[] {
  return validCells(board, cells) && !cells.includes(0) && conflicts(board, cells).length === 0
}
