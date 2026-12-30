import { randomKey, skipOpening, usedHint, validLeaderboardRun, type LeaderboardRun, type RankedAttempt } from '@chrisawad/leaderboard'
import { isSolved, validCells, AREA, type Cell, type Puzzle } from './board.ts'
import { scoring } from '../leaderboard/client.ts'
import { rules } from '../leaderboard/rules.ts'

type Move = { index: number; previous: Cell }
export type Slot = 'standard' | 'ranked' | 'replay'
export interface Save extends LeaderboardRun<number> {
  id: string
  number: number
  cells: Cell[]
  moves: Move[]
  activeSince: number | null
  replay?: boolean
  openingPosted?: boolean
  officialMs?: number
  suspended?: true
}
export type Game = Save & { puzzle: Puzzle }

export function newGame(puzzle: Puzzle, number: number, mode: 'standard' | 'replay' | RankedAttempt): Game {
  const game: Game = {
    id: randomKey(), puzzle, seed: puzzle.seed, number, cells: [...puzzle.givens], moves: [],
    activeSince: null, finished: false, elapsedMs: 0,
  }
  if (typeof mode === 'object') game.ranked = mode
  else if (mode === 'replay') return skipOpening({ ...game, replay: true }, 'replay')
  else scoring.startStandard(game, game.id)
  return game
}

export function slotOf(game: Save): Slot {
  return game.ranked ? 'ranked' : game.replay ? 'replay' : 'standard'
}

export function elapsed(game: Save, now = Date.now()) {
  if (game.finished) return game.elapsedMs
  if (game.ranked) return Math.max(game.elapsedMs, now - game.ranked.localStart)
  return game.elapsedMs + (game.activeSince === null ? 0 : Math.max(0, now - game.activeSince))
}

export function pause(game: Game, now = Date.now()): Game {
  if (game.ranked || game.activeSince === null) return game
  return { ...game, elapsedMs: elapsed(game, now), activeSince: null }
}
export function resume(game: Game, now = Date.now()) {
  return !game.ranked && !game.finished && game.activeSince === null ? { ...game, activeSince: now, suspended: undefined } : game
}
export function suspend(game: Game, now = Date.now()): Game {
  if (game.ranked || game.finished || game.activeSince === null) return game
  return { ...pause(game, now), suspended: true }
}
export function move(game: Game, index: number, mark: Cell, now = Date.now()): Game {
  if (game.finished || !Number.isInteger(index) || index < 0 || index >= AREA ||
    game.puzzle.givens[index] || game.cells[index] === mark) return game
  const cells = game.cells.slice()
  cells[index] = mark
  const moves = [...game.moves.slice(-249), { index, previous: game.cells[index] }]
  const finished = isSolved(game.puzzle, cells)
  const next = { ...resume(game, now), cells, moves }
  if (!finished) return next
  // Capture the live interval before freezing either kind of clock.
  const elapsedMs = Math.max(1, elapsed(next, now))
  return { ...next, finished: true, elapsedMs, activeSince: null }
}
export function undo(game: Game): Game {
  const last = game.moves.at(-1)
  if (game.finished || !last || game.puzzle.givens[last.index]) return game
  const cells = [...game.cells]
  cells[last.index] = last.previous
  return { ...game, cells, moves: game.moves.slice(0, -1) }
}
export function clear(game: Game): Game {
  if (game.finished) return game
  return { ...game, cells: [...game.puzzle.givens], moves: [] }
}
export function assist(game: Game): Game {
  if (game.finished) return game
  return usedHint(resume(game), !!game.replay)
}

export function snapshot(game: Game): Save {
  const { puzzle: _, ...saved } = game
  return saved
}
export function restore(puzzle: Puzzle, data: Save, slot: Slot): Game | undefined {
  if (!validLeaderboardRun(data, rules) || data.choosing || data.seed !== puzzle.seed || slotOf(data) !== slot ||
    typeof data.id !== 'string' || !/^[a-f0-9]{64}$/.test(data.id) ||
    !Number.isSafeInteger(data.number) || data.number < 1 ||
    !Number.isSafeInteger(data.elapsedMs) ||
    (data.officialMs !== undefined && (!data.rankedVerified || !Number.isSafeInteger(data.officialMs) || data.officialMs < 1)) ||
    (data.replay !== undefined && data.replay !== true) ||
    (data.suspended !== undefined && (data.suspended !== true || data.ranked || data.finished || data.activeSince !== null)) ||
    (data.openingPosted !== undefined && (!data.openingHandled || typeof data.openingPosted !== 'boolean')) ||
    (data.ranked && (data.promoted || data.standardRun || data.openingSkipped || data.activeSince !== null)) ||
    (data.finished && data.activeSince !== null) ||
    (data.activeSince !== null && (!Number.isSafeInteger(data.activeSince) || data.activeSince < 0)) ||
    !validCells(puzzle, data.cells) || isSolved(puzzle, data.cells) !== data.finished ||
    (data.rankedVerified && !data.finished) || (data.ranked && data.replay) ||
    !Array.isArray(data.moves) || data.moves.length > 250 ||
    data.moves.some(m => !m || !Number.isInteger(m.index) || m.index < 0 || m.index >= AREA ||
      puzzle.givens[m.index] || ![0, 1, 2].includes(m.previous))) return
  return { ...data, puzzle }
}

export function formatTime(ms: number, precise = false) {
  const seconds = Math.floor(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') +
    (precise ? '.' + String(Math.floor(ms) % 1000).padStart(3, '0') : '')
}
