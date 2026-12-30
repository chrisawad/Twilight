import { useState } from 'react'
import { Icon, LinkMark, Piece } from './Art'
import { symbol, type Cell, type Mark } from '../game/board'

const examples: { line: Cell[]; answer: Mark; explanation: string; cross?: boolean }[] = [
  {line:[2,0,2],answer:1,explanation:'A sun breaks up the moons. Three moons together would break the rule.'},
  {line:[1,0],answer:2,cross:true,explanation:'The × needs one of each. The sun on the left needs a moon on the right.'},
  {line:[1,2,1,0,2,1],answer:2,explanation:'This row already has three suns. One more moon brings it into balance.'},
]

function TryIt() {
  const [round,setRound] = useState(0)
  const [answer,setAnswer] = useState<Cell>(0)
  const sample = examples[round]
  const right = sample.answer === answer
  const describe = sample.line.map(cell => cell ? symbol(cell) : 'empty').join(sample.cross ? ' opposite ' : ', ')
  return <section className="practice">
    <h3>Try a move <small>{round+1} / {examples.length}</small></h3>
    <p>Which symbol fills the gap?</p>
    <div role="img" aria-label={describe} className="trial-line">
      {sample.line.map((cell,i) => <div key={i} className={cell ? '' : 'gap'}>
        {cell ? <Piece value={cell}/> : right ? <Piece value={sample.answer}/> : '?'}
        {i === 0 && sample.cross && <span className="different"><LinkMark same={false}/></span>}
      </div>)}
    </div>
    <div role="status">
      {!!answer && <p>{right ? 'Correct! ' + sample.explanation : 'Try the other symbol.'}</p>}
    </div>
    {right ? <button className="full" onClick={()=>{
      setAnswer(0)
      setRound((round+1)%examples.length)
    }}>{round===examples.length-1 ? 'Practice again' : 'Next example'}<Icon name="next"/></button>
    : <div className="trial-buttons">
        <button onClick={()=>setAnswer(1)}><Piece value={1}/>Sun</button>
        <button onClick={()=>setAnswer(2)}><Piece value={2}/>Moon</button>
      </div>}
  </section>
}

export function Guide({ full = false, reverse = false }: { full?: boolean; reverse?: boolean }) {
  return <div className="guide">
    <div className="lesson">
      <div className="example"><Piece value={1}/><span>3</span><span className="bridge">+</span><Piece value={2}/><span>3</span></div>
      <div>Three suns and three moons in every row and column.</div>
    </div>
    <div className="lesson">
      <div className="example triple"><Piece value={1}/><Piece value={1}/><Piece value={1}/><b className="slash"/></div>
      <div>Never put three alike side by side, across or down.</div>
    </div>
    <div className="lesson">
      <div className="example"><Piece value={2}/><span className="same"><LinkMark same/></span><Piece value={2}/></div>
      <div><b className="same">=</b> means the symbols match.</div>
    </div>
    <div className="lesson">
      <div className="example"><Piece value={1}/><span className="different"><LinkMark same={false}/></span><Piece value={2}/></div>
      <div><b className="different">×</b> means they’re opposites.</div>
    </div>
    {full && <>
      <div className="lesson"><div className="example"><Icon name="lock"/></div><div>Shaded tiles with a lock are fixed. Rows and columns may repeat.</div></div>
      <TryIt/>
      <h3>Controls</h3>
      <p>Tap a tile for a {reverse ? 'moon' : 'sun'}, again for a {reverse ? 'sun' : 'moon'}, and once more to clear it. Right-click or Shift-click to go backwards.</p>
      <p>Move with the arrow keys. Press Space to cycle, S for sun, M for moon and Delete to clear. Undo with Ctrl + Z or ⌘ + Z.</p>
      <p>In Settings, choose a balance check delay to give yourself time to switch symbols. The delay won’t add time to your solve.</p>
      <h3>Hints and timing</h3>
      <p>Every puzzle has one solution you can find without guessing. A hint explains a step. Using one makes this time ineligible for the leaderboard.</p>
      <p>Standard starts on your first move. Pause it with the clock. Ranked time runs from the start until your answer reaches the server, even if you switch modes. Reset keeps your timer.</p>
    </>}
  </div>
}

export function Tracker({cells}: {cells: Cell[]}) {
  const suns = cells.filter(c => c === 1).length
  const moons = cells.filter(c => c === 2).length
  return <section className="glass tracker" aria-label="Puzzle progress">
    <div className="section-title"><Icon name="stats"/><h2>Progress</h2><strong>{suns + moons}<span> / 36</span></strong></div>
    <div className="track" role="progressbar" aria-label="Tiles filled" aria-valuemin={0} aria-valuemax={36} aria-valuenow={suns+moons}><div style={{width: (suns + moons) * 100 / 36 + '%'}}/></div>
    <div className="counts">
      <span><Piece value={1}/>Suns <b>{suns}<small>/18</small></b></span>
      <span><Piece value={2}/>Moons <b>{moons}<small>/18</small></b></span>
    </div>
  </section>
}
