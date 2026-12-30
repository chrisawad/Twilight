import { useEffect, useRef, useState } from 'react'
import { linkedLeaderboard } from '@chrisawad/leaderboard'
import type { Panel } from '../ui/PlayScreen'
import { baseUrl } from '../leaderboard/client'
import { chooseRanked, pendingTicket, settleTicket, type RankedStart } from '../leaderboard/queue'
import { errorText, useScores } from '../leaderboard/useScores'
import { isSeed, type Cell } from './board'
import { hint, type Step } from './deduce'
import { loadPuzzle } from './load'
import { assist, clear, move, newGame, pause, resume, slotOf, suspend, undo, type Game, type Save, type Slot } from './session'
import { freshSeed, nextNumber, preferences, prefix, read, recover, storeGame, write, type Preferences } from './storage'

const replayParam = new URLSearchParams(location.search).get('replay')
const replay = replayParam && /^\d+$/.test(replayParam) && isSeed(+replayParam) ? +replayParam : null
export type StandingTarget = { board: number; seed?: number; source: 'win' | 'history' | 'challenge' | 'modes' }

export function usePlay() {
  const current = useRef<Game | null>(null)
  const [game, setGame] = useState<Game | null>(null)
  const [prefs, setPrefs] = useState(preferences)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [step, setStep] = useState<Step>()
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState(true)
  const [checking, setChecking] = useState(false)
  const [queueError, setQueueError] = useState('')
  const [standing, setStanding] = useState<StandingTarget>()
  const [celebrate, setCelebrate] = useState(false)
  const generation = useRef(0)
  const freshChoice = useRef(false)

  function commit(g: Game) {
    current.current = g
    setGame(g)
    const ok = storeGame(g)
    setSaved(ok)
    return ok
  }
  const scores = useScores(game,current,commit)
  function change(p: Partial<Preferences>) {
    const next = { ...prefs, ...p }
    setPrefs(next)
    write('settings',next)
  }
  function enter(g: Game, notice = '') {
    setStep(undefined)
    setPanel(null)
    setMessage(notice)
    setChecking(false)
    setCelebrate(false)
    setQueueError('')
    return commit(g.suspended && !document.hidden ? resume(g) : g)
  }

  // Standard and ranked have separate save slots. Switching modes never
  // overwrites the other slot, even if the other game has just been solved.
  async function standard(fresh = false, notice = '') {
    const job = ++generation.current
    if (replay !== null) { location.assign(location.pathname); return }
    if (!fresh) {
      const existing = await recover('standard')
      if (job !== generation.current) return
      if (existing && !existing.finished) {
        enter(existing.moves.length || existing.elapsedMs ? resume(existing) : existing, notice)
        return
      }
    }
    const puzzle = await loadPuzzle(freshSeed())
    if (job === generation.current) enter(newGame(puzzle,nextNumber(),'standard'), notice)
  }

  async function rankedStart(start: RankedStart, job: number) {
    const puzzle = await loadPuzzle(start.seed)
    if (job !== generation.current) return
    if (current.current && !current.current.ranked) storeGame(pause(current.current))
    const next = newGame(puzzle,start.attempt.board,start.attempt)
    if (enter(next)) settleTicket(start.attempt.id)
  }

  async function ranked(fresh = false, name?: string) {
    const job = ++generation.current
    freshChoice.current = fresh
    setQueueError('')
    setChecking(true)
    setPanel(null)
    const existing = await recover('ranked')
    if (job !== generation.current) return
    if (existing && !existing.finished) {
      if (current.current && !current.current.ranked) storeGame(pause(current.current))
      enter(existing)
      return
    }
    const fallBack = (reason: string) => standard(fresh && !current.current?.ranked,reason)
    if (!baseUrl || !navigator.onLine) {
      await fallBack(baseUrl ? 'Offline · Playing Standard' : 'Standard play is available here.')
      return
    }
    try {
      const result = await chooseRanked(name)
      if (job !== generation.current) return
      if (result.kind === 'ranked') { await rankedStart(result.start,job); return }
      if (result.kind === 'caught_up') {
        settleTicket()
        await fallBack(current.current ? 'You’re caught up. Enjoy a Standard puzzle.' : '')
        return
      }
      setChecking(false)
      setPanel('name')
    } catch (cause) {
      if (job !== generation.current) return
      const reason = errorText(cause)
      if (!name) {
        await fallBack('Leaderboard unavailable. Playing Standard.')
        setQueueError(reason)
      } else {
        setQueueError(reason)
        setChecking(false)
        setPanel('name')
      }
    }
  }

  function next() {
    setCelebrate(false)
    if (replay !== null) { location.assign(location.pathname); return }
    if (!navigator.onLine) { void standard(!current.current?.ranked,'Offline · Playing Standard'); return }
    if (baseUrl && prefs.first) void ranked(true)
    else void standard(!current.current?.ranked)
  }
  function showStandings(target: StandingTarget) {
    setStanding(target)
    setPanel('standings')
    setCelebrate(false)
  }
  function open(p: Panel) {
    if (checking) return
    setCelebrate(false)
    if (p === 'pause' && current.current) commit(pause(current.current))
    if (p === 'next' && current.current?.replay) { next(); return }
    if (p === 'next' && current.current?.finished) { next(); return }
    if (p === 'next' && current.current?.ranked) { setPanel('modes'); return }
    if (p === 'install' || p === 'settings') setMessage('')
    setPanel(p)
  }
  function close() {
    if (panel === 'pause' && current.current) commit(resume(current.current))
    if (panel === 'name') { void standard(freshChoice.current); return }
    if (panel === 'challenge') { setPanel('standings'); return }
    if (panel === 'standings' && standing?.source === 'history') { setPanel('history'); return }
    if (linkedLeaderboard()) history.replaceState(null,'',location.pathname + location.search)
    setCelebrate(false)
    setPanel(null)
  }
  function put(i: number, value: Cell) {
    const g = current.current
    if (!g || g.finished || g.puzzle.givens[i] || checking || panel) return
    const result = move(g,i,value)
    if (result === g) return
    setStep(undefined)
    setMessage('')
    commit(result)
    if (result.finished) setCelebrate(true)
  }
  function undoMove() {
    if (!current.current || checking) return
    setStep(undefined)
    setMessage('')
    commit(undo(current.current))
  }
  function reset() {
    if (current.current) commit(clear(current.current))
    setStep(undefined)
    close()
  }
  function showHint() {
    if (!game || game.finished) return
    const tip = hint(game.puzzle,game.cells)
    if (tip) {
      commit(assist(game))
      setStep(tip)
    }
    close()
  }
  function askHint() {
    if (step) { setStep(undefined); return }
    if (game && !game.replay && !game.rankedForfeit && !game.openingSkipped) open('hint')
    else showHint()
  }

  useEffect(() => {
    async function start() {
      if (replay !== null) {
        const restored = await recover('replay',replay)
        enter(restored && !restored.finished ? restored : newGame(await loadPuzzle(replay),1,'replay'))
        return
      }
      const active = read<Slot>('active','standard')
      const saved = await recover(active === 'ranked' ? 'ranked' : 'standard')
      const board = linkedLeaderboard()
      if (saved) {
        enter(saved)
        if (saved.ranked) settleTicket(saved.ranked.id)
        if (!saved.finished && !saved.ranked && !saved.suspended && saved.activeSince === null && saved.elapsedMs && !board) setPanel('pause')
      }
      if (board) {
        if (!saved) await standard()
        showStandings({ board, source:'challenge' })
      } else if (!saved) next()
      else if (saved.finished && pendingTicket() && prefs.first) void ranked(true)
    }
    void start()
    function handleLink() {
      const board = linkedLeaderboard()
      if (board) showStandings({board,source:'challenge'})
    }
    window.addEventListener('hashchange',handleLink)
    return () => window.removeEventListener('hashchange',handleLink)
  }, [])
  useEffect(() => {
    // Standard counts active play. A hidden tab must not overwrite newer moves
    // from another window, and a ranked timer always follows its first start.
    function hide() {
      const g = current.current
      if (!g || g.ranked || g.finished || g.activeSince === null) return
      const key = g.replay ? 'replay.' + g.seed : 'standard'
      const copy = read<Save | null>(key,null)
      if (copy && (copy.id !== g.id || JSON.stringify(copy.cells) !== JSON.stringify(g.cells))) return
      commit(suspend(g))
    }
    async function refresh() {
      if (document.hidden) return
      const g = current.current
      if (!g) return
      const latest = await recover(slotOf(g),g.seed)
      if (current.current !== g || document.hidden) return
      if (latest && latest.id === g.id && JSON.stringify(latest.cells) !== JSON.stringify(g.cells)) {
        setStep(undefined)
        setPanel(null)
        current.current = latest
        setGame(latest)
      }
      const active = current.current
      if (active?.suspended && (!latest || latest.id === active.id)) commit(resume(active))
    }
    function visibility() { if (document.hidden) hide(); else void refresh() }
    function storage(event: StorageEvent) {
      if (event.key === prefix + 'settings') setPrefs(preferences())
      if (event.key === prefix + 'standard' || event.key === prefix + 'ranked') void refresh()
    }
    const listeners = new AbortController()
    const opts = { signal:listeners.signal }
    document.addEventListener('visibilitychange',visibility,opts)
    window.addEventListener('pagehide',hide,opts)
    window.addEventListener('pageshow',refresh,opts)
    window.addEventListener('storage',storage,opts)
    window.addEventListener('online',()=>setMessage(''),opts)
    return () => listeners.abort()
  },[])
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!panel && !checking && !current.current?.finished && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undoMove()
      }
    }
    window.addEventListener('keydown',shortcut)
    return () => window.removeEventListener('keydown',shortcut)
  }, [panel,checking])

  return { game, prefs, change, panel, open, close, step, put, askHint, showHint, undo: undoMove, reset, next,
    message, saved, flush: () => !current.current || commit(current.current),
    scores, checking, standing, showStandings, queueError, celebrate, ranked, standard,
    signIn:(name: string)=>void ranked(freshChoice.current,name),
    skipCheck:()=>void standard(freshChoice.current && !current.current?.ranked),
    rankedSave:panel === 'modes' ? read<Save | null>('ranked',null) : null,
    standardSave:panel === 'modes' ? read<Save | null>('standard',null) : null }
}
