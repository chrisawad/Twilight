import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { position, symbol, lines, SIZE, type Cell, type Conflict } from '../game/board'
import type { Step } from '../game/deduce'
import { formatTime, type Game } from '../game/session'
import { Icon, LinkMark, Piece } from './Art'

interface Props {
  game: Game
  checked: Cell[]
  onMove: (i: number, v: Cell) => void
  issues: Conflict[]
  step?: Step
  highlight: boolean
  reverse: boolean
}

export function Board({game, checked, onMove, issues, step, highlight, reverse}: Props) {
  const { cells, puzzle, finished } = game
  const [active, setActive] = useState(() => cells.indexOf(0) < 0 ? 0 : cells.indexOf(0))
  const [focus, setFocus] = useState<number | null>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const invalid = new Set(issues.flatMap(issue => issue.cells))
  const previous = useRef(checked)
  const [glow,setGlow] = useState<number[]>([])
  useEffect(() => {
    const before = previous.current
    previous.current = checked
    if (before === checked || finished || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const completed = lines.filter(line => {
      if (!line.some(i=>before[i] !== checked[i]) || line.some(i=>!checked[i])) return false
      if (line.filter(i=>checked[i]===1).length !== 3) return false
      if (line.some((i,j)=>j>=2 && checked[i]===checked[line[j-1]] && checked[i]===checked[line[j-2]])) return false
      return !puzzle.edges.some(e=>line.includes(e.a) && line.includes(e.b) && (checked[e.a]===checked[e.b])!==e.same)
    })
    setGlow(completed.flat())
    if (completed.length === 0) return
    const id = window.setTimeout(()=>setGlow([]),720)
    return ()=>clearTimeout(id)
  }, [checked, finished, puzzle.edges])
  function cycle(i: number, back: boolean) {
    if (puzzle.givens[i] || finished) return
    onMove(i, ((cells[i] + (back !== reverse ? 2 : 1)) % 3) as Cell)
  }
  function handleKey(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const key = event.key.toLowerCase()
    const col = i % SIZE
    let target = i
    switch (key) {
      case 'arrowup': if (i >= SIZE) target -= SIZE; break
      case 'arrowdown': if (i < cells.length - SIZE) target += SIZE; break
      case 'arrowleft': if (col) target--; break
      case 'arrowright': if (col < SIZE - 1) target++; break
      case 'home': target -= col; break
      case 'end': target += SIZE - 1 - col; break
      case '1': case 's': onMove(i, 1); break
      case '2': case 'm': onMove(i, 2); break
      case '0': case 'delete': case 'backspace': onMove(i, 0); break
      case ' ': case 'enter': if (!event.repeat) cycle(i, event.shiftKey); break
      default: return
    }
    event.preventDefault()
    buttons.current[target]?.focus({preventScroll: true})
  }
  return <div className={'frame' + (finished ? ' finished' : '')}>
    <div className="grid" role="grid" aria-label="6 by 6 sun and moon puzzle" aria-describedby="keyboard-help">
      {lines.slice(0, SIZE).map((row,r) => <div role="row" key={r} className="row">
        {row.map((i,c) => {
          const cell = cells[i]
          const locked = !!puzzle.givens[i]
          const linked = puzzle.edges.filter(e => i === e.a || i === e.b).map(e =>
            (e.same ? 'matches ' : 'opposite of ') + position(i === e.a ? e.b : e.a).toLowerCase())
          const label = [position(i), cell ? symbol(cell) : 'empty', locked && 'given', ...linked, invalid.has(i) && 'conflict',
            step?.index === i && 'hint target'].filter(Boolean).join(', ')
          const lit = !finished && highlight && focus !== null && (Math.floor(focus / SIZE) === r || focus % SIZE === c)
          const style = ['cell', locked && 'given', lit && 'lit', invalid.has(i) && 'error',
            step?.source.includes(i) && 'source', step?.index === i && 'target'].filter(Boolean).join(' ')
          return <div role="gridcell" key={i} className="space">
            <button className={style} data-index={i} data-value={cell} aria-label={label} aria-disabled={locked || finished}
              ref={node => { buttons.current[i] = node }} tabIndex={active === i ? 0 : -1}
              onFocus={() => {setActive(i);setFocus(i)}} onBlur={() => setFocus(null)}
              onClick={event => cycle(i,event.shiftKey)} onKeyDown={event => handleKey(event,i)}
              onContextMenu={event => { event.preventDefault(); cycle(i,true) }}>
              {!!cell && <Piece key={cell} value={cell}/>}
              {locked && <Icon name="lock"/>}
              {checked === cells && glow.includes(i) && !finished && <span className="line-glow" aria-hidden="true" style={{animationDelay:(glow.indexOf(i)%SIZE)*36+'ms'}}/>}
            </button>
          </div>
        })}
      </div>)}
      {puzzle.edges.map(edge => {
        const { a,b,same } = edge
        const horizontal = b - a === 1
        return <span key={a} aria-hidden="true" className={'clue ' + (same ? 'same' : 'different') +
          (issues.some(issue => issue.edge === edge) ? ' error' : '')}
          style={{ left: (a % SIZE + (horizontal ? 1 : .5)) * 100 / SIZE + '%',
            top: (Math.floor(a / SIZE) + (horizontal ? .5 : 1)) * 100 / SIZE + '%' }}>
          <LinkMark same={same}/>
        </span>
      })}
    </div>
    <span id="keyboard-help" className="sr" role="status">
      {finished ? 'Perfect balance! Solved in ' + formatTime(game.officialMs ?? game.elapsedMs,true) + '. Use arrow keys to review the board.'
        : 'Use arrow keys to move. Space cycles a tile. S places a sun, M a moon, and Delete clears.'}
    </span>
  </div>
}
