import { AREA, SIZE, VERSION, indices, isSeed, type Board, type Edge, type Mark, type Puzzle } from './board.ts'
import { trace } from './deduce.ts'
import { shuffle, solutions } from './search.ts'

// Version 1 uses Mulberry32 with a uint32 seed. All ordering is explicit so
// a Worker and browser can independently reconstruct the same puzzle.
function randomFor(seed: number) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

const neighbors = indices.flatMap(a =>
  [a % SIZE === SIZE - 1 ? -1 : a + 1, a + SIZE].filter(b => b >= 0 && b < AREA).map(b => ({ a, b })))

function clues(answer: Mark[], random: () => number) {
  const edges: Edge[] = []
  const used = new Set<number>()
  const count = 8 + Math.floor(random() * 3)
  for (const { a, b } of shuffle([...neighbors], random)) {
    if (used.has(a) || used.has(b)) continue
    edges.push({ a, b, same: answer[a] === answer[b] })
    used.add(a)
    used.add(b)
    if (edges.length === count) break
  }
  return edges
}

function layOut(answer: Mark[], random: () => number, relaxed: boolean): Board | undefined {
  const edges = clues(answer, random)
  const matching = edges.filter(e => e.same).length
  const across = edges.filter(e => e.b - e.a === 1).length
  if (!relaxed && [matching, across].some(n => n < 2 || n > edges.length - 2)) return
  const board: Board = { givens: Array(AREA).fill(0), edges }
  const { givens } = board
  const order = shuffle([...indices], random)
  const quota = 6 + Math.floor(random() * 3)
  const rows = new Uint8Array(SIZE)
  const cols = new Uint8Array(SIZE)
  const pieces = [0, 0, 0]
  const place = (i: number) => {
    givens[i] = answer[i]
    rows[Math.floor(i / SIZE)]++
    cols[i % SIZE]++
    pieces[answer[i]]++
  }
  for (const i of order) {
    if (rows[Math.floor(i / SIZE)] >= 2 || cols[i % SIZE] >= 2 || pieces[answer[i]] >= Math.ceil(quota / 2)) continue
    if (edges.some(e => (e.a === i && givens[e.b]) || (e.b === i && givens[e.a]))) continue
    place(i)
    if (pieces[1] + pieces[2] === quota) break
  }
  if (!relaxed && (rows.filter(Boolean).length < 4 || cols.filter(Boolean).length < 4 ||
    pieces[1] < 3 || pieces[2] < 3)) return

  // Only add a given if the existing clues cannot already deduce it. The
  // final, relaxed pass is bounded by the number of remaining empty cells.
  for (;;) {
    const { cells, complete } = trace(board)
    if (complete) return board
    if (!relaxed && pieces[1] + pieces[2] >= 9) return
    const blank = order.find(i => !cells[i] && (relaxed ||
      (rows[Math.floor(i / SIZE)] < 2 && cols[i % SIZE] < 2 && pieces[answer[i]] < 5)))
    if (blank === undefined) return
    place(blank)
  }
}

export function generate(seed: number): Puzzle {
  if (!isSeed(seed)) throw new RangeError('Expected an unsigned 32-bit seed.')
  const random = randomFor(seed)
  const [answer] = solutions({ givens: [], edges: [] }, 1, random)
  for (let pass = 0; pass <= 48; pass++) {
    const board = layOut(answer, random, pass === 48)
    if (board && solutions(board, 2).length === 1) return { version: VERSION, seed, ...board }
  }
  throw new Error('The generator could not verify a puzzle.')
}
