import { useEffect, useRef, useState } from 'react'
import { conflicts, position, symbol, type Cell } from '../game/board'
import type { Step } from '../game/deduce'
import type { Game } from '../game/session'
import type { Preferences } from '../game/storage'
import { Board } from './Board'
import { Guide, Tracker } from './Guide'
import { Clock } from './Clock'
import { Icon } from './Art'

export type Panel = 'pause' | 'reset' | 'next' | 'hint' | 'install' | 'settings' | 'help' | 'share' |
  'modes' | 'history' | 'standings' | 'challenge' | 'update' | 'win' | 'name'
interface Props {
  game: Game
  prefs: Preferences
  step?: Step
  put: (index: number, value: Cell) => void
  askHint: () => void
  undo: () => void
  open: (p: Panel) => void
  message: string
}
// Delay only rule feedback. Taps, saves, hints and the winning move use live cells.
function useCheckedCells(game: Game, delay: number) {
  const { cells, finished } = game
  const [checked, setChecked] = useState(cells)
  const immediate = !delay || finished || !game.moves.length
  useEffect(() => {
    if (cells === checked) return
    if (immediate) { setChecked(cells); return }
    const timer = window.setTimeout(() => setChecked(cells), delay)
    return () => window.clearTimeout(timer)
  }, [cells, checked, delay, immediate])
  return immediate ? cells : checked
}

export function PlayScreen({game, prefs, step, put, askHint, undo, open, message}: Props) {
  const checked = useCheckedCells(game, prefs.balanceDelayMs)
  // Corrections clear old warnings immediately. Unrelated warnings stay visible.
  const issues = prefs.conflicts ? conflicts(game.puzzle, checked)
    .filter(issue => issue.cells.every(i => checked[i] === game.cells[i])) : []
  const { finished, ranked, rankedForfeit, replay } = game
  const title = replay ? 'Replay' : ranked ? 'Board ' + ranked.board : 'Puzzle ' + game.number
  const mode = ranked ? rankedForfeit ? 'Practice' : 'Ranked' : replay ? 'Practice' : 'Standard'
  const tip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (step) tip.current?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[step])
  useEffect(() => { window.scrollTo(0,0) },[game.id])
  return <main className={'stage board-' + prefs.side}>
    <section className="play" aria-labelledby="puzzle-name">
      <div className="board-head">
        <h2 id="puzzle-name">{title}</h2>
        <button className="mode" aria-label={mode + ' · Game modes'} aria-haspopup="dialog" onClick={() => open('modes')}>
          <Icon name={ranked ? 'trophy' : 'grid'}/>{mode}<Icon name="down"/>
        </button>
        <Clock game={game} pause={() => open('pause')}/>
      </div>
      <Board game={game} checked={checked} onMove={put} issues={issues} step={step} highlight={prefs.highlight} reverse={prefs.reverse}/>
      <div className="actions">
        {finished ? <button className="solved" onClick={() => open('win')}><Icon name="check"/>Solved! View results</button> : <>
          <button disabled={!game.moves.length} onClick={undo}><Icon name="undo"/>Undo</button>
          <button disabled={!game.moves.length} onClick={() => open('reset')}><Icon name="reset"/>Reset</button>
          <button className="hint" onClick={askHint}><Icon name="hint"/>Hint</button>
        </>}
        <button className="primary" onClick={() => open('next')}>{replay ? 'Return' : finished ? 'Next puzzle' : ranked ? 'Switch mode' : 'New puzzle'}<Icon name="next"/></button>
      </div>
      <div role="status" className="feedback">
        {step ? null : issues.length ? <span className="problem"><Icon name="warning"/>{issues[0].message}</span> :
          !finished && checked === game.cells && !checked.includes(0) ? <span className="problem"><Icon name="warning"/>The grid is full. Check the rules or try a hint.</span> : message ||
          (!finished && <span className="tap-help">Tap a tile to cycle <span className="cycle"><span>{prefs.reverse ? 'Moon' : 'Sun'}</span> → <span>{prefs.reverse ? 'Sun' : 'Moon'}</span> → Empty</span></span>)}
      </div>
    </section>
    <aside>
      {step && <div ref={tip} className="tip" role="status">
        <div><strong>{position(step.index)}</strong><p>{step.explanation}</p></div>
        <button onClick={() => put(step.index,step.mark)}>Place {symbol(step.mark)}</button>
        <button aria-label="Dismiss hint" onClick={askHint}><Icon name="close"/></button>
      </div>}
      <Tracker cells={game.cells}/>
      <section className="glass guide-panel">
        <div className="section-title"><Icon name="book"/><h2>How to play</h2></div>
        <Guide/>
        <button className="more" onClick={() => open('help')}>Full rules &amp; controls<Icon name="next"/></button>
      </section>
    </aside>
  </main>
}
