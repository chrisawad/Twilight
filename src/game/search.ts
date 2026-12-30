import { HALF, SIZE, type Board, type Mark } from './board.ts'

// All legal rows, including those that may appear more than once.
// No human hint or deduction code participates in this search.
const rows: Mark[][] = []
for (let mask = 0; mask < 1 << SIZE; mask++) {
  const row = Array.from({ length: SIZE }, (_, c): Mark => mask & (1 << c) ? 1 : 2)
  if (row.filter(x => x === 1).length !== HALF) continue
  if (row.some((x, j) => j >= 2 && row[j - 1] === x && row[j - 2] === x)) continue
  rows.push(row)
}

// A column prefix must occur in at least one legal line. Encode the
// prefix length with an initial 1 bit, including leading moons.
const prefix = new Uint8Array(1 << (SIZE + 1))
for (const row of rows) {
  let code = 1
  for (const mark of row) {
    code = (code << 1) | (mark & 1)
    prefix[code] = 1
  }
}

export function shuffle<T>(items: T[], random: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const temp = items[i]
    items[i] = items[j]
    items[j] = temp
  }
  return items
}

export function solutions(board: Board, limit = 2, random?: () => number): Mark[][] {
  const candidates = Array.from({ length: SIZE }, (_, r) => {
    const start = r * SIZE
    const across = board.edges.filter(e => e.a >= start && e.b < start + SIZE)
    const options = rows.filter(row =>
      row.every((mark, c) => !board.givens[start + c] || board.givens[start + c] === mark)
      && across.every(e => (row[e.a - start] === row[e.b - start]) === e.same))
    return random ? shuffle(options, random) : options
  })
  const down = Array.from({ length: SIZE }, (_, r) =>
    board.edges.filter(e => e.b - e.a === SIZE && Math.floor(e.b / SIZE) === r))
  const columns = Array.from({ length: SIZE + 1 }, () => new Uint8Array(SIZE).fill(1))
  const stack: Mark[][] = []
  const results: Mark[][] = []
  function visit(r: number) {
    if (r === SIZE) { results.push(stack.flat()); return }
    const prev = columns[r]
    const next = columns[r + 1]
    options: for (const row of candidates[r]) {
      for (const e of down[r]) {
        const c = e.b % SIZE
        if ((row[c] === stack[r - 1][c]) !== e.same) continue options
      }
      for (let c = 0; c < SIZE; c++) {
        next[c] = (prev[c] << 1) | (row[c] & 1)
        if (!prefix[next[c]]) continue options
      }
      stack[r] = row
      visit(r + 1)
      if (results.length >= limit) return
    }
  }
  visit(0)
  return results
}
