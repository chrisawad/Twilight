import { useEffect, useRef, useState, type RefObject } from 'react'
import { applyLeaderboardAction, LeaderboardError } from '@chrisawad/leaderboard'
import { baseUrl, leaderboard, scoring } from './client.ts'
import { loadPuzzle } from '../game/load.ts'
import { restore, slotOf, snapshot, type Game, type Save } from '../game/session.ts'
import { prefix, read, write } from '../game/storage.ts'

type Pending = { save: Save; name?: string }
const key = (id: string) => 'score.' + id
export const errorText = (err: unknown) => err instanceof Error ? err.message : 'Try again when you’re online.'
export const shouldScore = (g: Game) => !!baseUrl && g.finished && !g.replay && !g.rankedForfeit &&
  !g.rankedVerified && g.openingSkipped !== 'replay'
const offline = 'Your solve is saved. It will sync when you reconnect.'

// Board-only promotions are allowed, even for a solve with hints. Only an
// eligible first run with a public name can contribute an opening time.
async function send(g: Game, name?: string): Promise<Game> {
  const status = scoring.scoreStatus(g, !!g.replay, leaderboard.savedName)
  if (status.timedAttempt) {
    const scores = await leaderboard.submit(status.timedAttempt,g.seed,{cells:g.cells},g.elapsedMs)
    const mine = scores.entries.find(row=>row.mine)
    return { ...applyLeaderboardAction(g,{type:'verified',attempt:status.timedAttempt.id},false),
      officialMs: mine?.elapsedMs }
  }
  const publicName = name || status.openingName
  const solve = publicName ? scoring.openingSolve(g,()=>({cells:g.cells})) : undefined
  if (!status.autoPromote && !solve) return g
  const result = await leaderboard.promote(g.seed,solve,solve ? publicName : undefined)
  const next = applyLeaderboardAction(g,{type:'promoted', board:result.id, opening:!!solve, elapsedMs:g.elapsedMs},false)
  if (solve) next.openingPosted = !!result.openingPosted
  return next
}

export function useScores(game: Game | null, current: RefObject<Game | null>, commit: (g: Game) => boolean) {
  const active = useRef(new Set<string>())
  const [posting,setPosting] = useState<string>()
  const [error,setError] = useState<{id:string;message:string}>()
  const [online,setOnline] = useState(navigator.onLine)
  const [retry,setRetry] = useState(0)
  const [syncCount,setSyncCount] = useState(0)
  const failure = error?.id === game?.id ? error?.message : undefined

  async function post(g: Game, name?: string) {
    if (!shouldScore(g) || active.current.has(g.id)) return
    const job = key(g.id)
    const queued = read<Pending | null>(job,null)
    const publicName = name || queued?.name
    if (g.promoted && !publicName && !scoring.scoreStatus(g,false,leaderboard.savedName).openingName) return
    const durable = write(job,{save:snapshot(g),name:publicName})
    if (!navigator.onLine) {
      setError({id:g.id,message:!durable ? 'Connect to the internet to post this solve.' : g.ranked
        ? 'Your ranked clock keeps running until the server receives your solve. Reconnect to post it.' : offline})
      return
    }
    active.current.add(g.id)
    if (current.current?.id === g.id) {
      setPosting(g.id)
      setError(undefined)
    }
    try {
      const scored = await send(g,publicName)
      if (current.current?.id === g.id) commit(scored)
      else if (read<Save | null>(slotOf(g),null)?.id === g.id) write(slotOf(g),snapshot(scored))
      write(job,null)
      setSyncCount(n=>n+1)
    } catch (err) {
      // Let a player correct a rejected name. The queue only remembers it
      // across transport failures, where the Worker may already have accepted it.
      if (err instanceof LeaderboardError) write(job,null)
      if (current.current?.id === g.id) setError({id:g.id,message:errorText(err)})
    } finally {
      active.current.delete(g.id)
      setPosting(id=>id===g.id ? undefined : id)
    }
  }

  useEffect(() => {
    const connected = () => { setOnline(true); setRetry(n=>n+1) }
    const disconnected = () => setOnline(false)
    window.addEventListener('online',connected)
    window.addEventListener('offline',disconnected)
    return () => {
      window.removeEventListener('online',connected)
      window.removeEventListener('offline',disconnected)
    }
  },[])

  useEffect(() => {
    const g = current.current
    if (g && shouldScore(g)) void post(g)
  }, [game?.id,game?.finished,retry])

  useEffect(() => {
    if (!baseUrl || !navigator.onLine || !game) return
    let live = true
    // Offline wins remain retryable even if another game has since started.
    async function sync() {
      let jobs: string[]
      try { jobs = Object.keys(localStorage).filter(k=>k.startsWith(prefix + 'score.')) } catch { return }
      for (const id of jobs) {
        if (!live) break
        const pending = read<Pending | null>(id.slice(prefix.length),null)
        const data = pending?.save
        if (!data || data.id === current.current?.id || !Number.isInteger(data.seed) ||
          data.seed < 0 || data.seed > 0xffffffff || prefix + key(data.id) !== id) continue
        const candidate = restore(await loadPuzzle(data.seed),data,slotOf(data))
        if (live && candidate && shouldScore(candidate)) await post(candidate,pending?.name)
      }
    }
    void sync()
    return () => { live=false }
  }, [game?.id,retry])

  function dismiss() {
    if (game) commit(applyLeaderboardAction(game,{type:'dismissOpening',dismissed:true},!!game.replay))
  }
  return { online, syncCount, busy:!!game && posting === game.id, error:failure,
    post:(name?: string)=>game && void post(game,name), dismiss }
}
