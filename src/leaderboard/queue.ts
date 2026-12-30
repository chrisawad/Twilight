import { randomKey } from '@chrisawad/leaderboard'
import { leaderboard } from './client.ts'
import { read, write } from '../game/storage.ts'

export type RankedStart = NonNullable<Awaited<ReturnType<typeof leaderboard.startRanked>>>
type Ticket = { id: string; name?: string }
export function pendingTicket() {
  const ticket = read<Ticket | null>('request',null)
  if (ticket && typeof ticket.id === 'string' && /^[0-9a-f]{64}$/.test(ticket.id) &&
    (!ticket.name || typeof ticket.name === 'string')) return ticket
}

export function settleTicket(id?: string) {
  if (!id || pendingTicket()?.id === id) write('request',null)
}

export async function chooseRanked(name?: string) {
  const pending = pendingTicket()
  const ticket = { id: pending?.id ?? randomKey(), name: name || pending?.name }
  // Save before /available or /start. A lost response must not consume the
  // last board or allocate a new clock when the player retries.
  if (!write('request',ticket)) throw new Error('Enable browser storage to play ranked games.')
  if (ticket.name) {
    const start = await leaderboard.startRanked(ticket.id,ticket.name)
    return start ? { kind:'ranked', start } as const : { kind:'caught_up' } as const
  }
  return leaderboard.checkQueue(ticket.id,true)
}
