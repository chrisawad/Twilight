import { rules } from '../leaderboard/rules.ts'
import { scoring } from '../leaderboard/client.ts'
import { loadPuzzle } from './load.ts'
import { isSeed } from './board.ts'
import { restore, snapshot, slotOf, type Game, type Save, type Slot } from './session.ts'

export const prefix = rules.namespace + '.v' + rules.version + '.'

export function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(prefix + key) || 'null') ?? fallback } catch { return fallback }
}
export function write(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(prefix + key)
    else localStorage.setItem(prefix + key, JSON.stringify(value))
    return true
  } catch { return false }
}

export const balanceDelays = [0, 500, 1000, 2000] as const
type BalanceDelay = typeof balanceDelays[number]

export interface Preferences {
  balanceDelayMs: BalanceDelay
  side: 'left' | 'right'
  conflicts: boolean
  highlight: boolean
  reverse: boolean
  sound: boolean
  winVoice: boolean
  confetti: boolean
  first: boolean
  theme: 'night' | 'dawn'
}
export function preferences(): Preferences {
  const stored = read<Partial<Preferences>>('settings', {})
  const delay = stored.balanceDelayMs
  return {
    balanceDelayMs: delay !== undefined && balanceDelays.includes(delay) ? delay : 500,
    side: stored.side === 'right' ? 'right' : 'left', conflicts: stored.conflicts !== false,
    highlight: stored.highlight === true, reverse: stored.reverse === true,
    sound: stored.sound !== false, winVoice: stored.winVoice !== false,
    confetti: stored.confetti !== false, first: stored.first !== false,
    theme: stored.theme === 'dawn' ? 'dawn' : 'night',
  }
}

export function storeGame(game: Game) {
  const slot = slotOf(game)
  if (slot === 'standard') scoring.saveSkippedOpening(game)
  if (slot === 'replay') return write('replay.' + game.seed, snapshot(game))
  return write(slot, snapshot(game)) && write('active', slot)
}
export async function recover(slot: Slot, replay?: number) {
  const saved = read<Save | null>(slot === 'replay' ? 'replay.' + replay : slot, null)
  if (!saved || !isSeed(saved.seed) || (slot === 'replay' && saved.seed !== replay)) return
  return restore(await loadPuzzle(saved.seed), saved, slot)
}
export function freshSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}
export function nextNumber() {
  const last = read<number>('count', 0)
  const n = Number.isSafeInteger(last) && last >= 0 ? last + 1 : 1
  write('count', n)
  return n
}
