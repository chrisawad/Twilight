import { useEffect, useState } from 'react'
import { gameName } from '../brand'
import { challengeLink } from '../shareLinks'
import { standingsPageSize, type HistoryCursor, type HistoryEntry, type HistoryQuery, type Standings } from '@chrisawad/leaderboard'
import { baseUrl, leaderboard } from './client'
import { errorText } from './useScores'
import { formatTime } from '../game/session'
import { Icon } from '../ui/Art'
import { Modal } from '../ui/Modal'
import { ShareLink } from '../ui/Tools'
import ChallengeQR from './ChallengeQR'
import type { Play } from './GameModes'
import type { StandingTarget } from '../game/usePlay'
import './scores.css'

function Missing({ retry, online, message }: { retry:()=>void; online:boolean; message:string }) {
  return <div className="scores-failure">
    <p role="alert">{!baseUrl ? 'Leaderboards are unavailable in this build.' :
      !online ? 'Connect to see the leaderboard. Your game stays on this device.' : message}</p>
    {online && !!baseUrl && <button onClick={retry}>Try again</button>}
  </div>
}

const initial: HistoryQuery = { filter:'all', sort:'newest' }
const date = new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'})

function History({ play }: { play: Play }) {
  const [query,setQuery] = useState(initial)
  const [entries,setEntries] = useState<HistoryEntry[]>([])
  const [cursor,setCursor] = useState<HistoryCursor>()
  const [next,setNext] = useState<HistoryCursor | null>(null)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [retry,setRetry] = useState(0)
  const { online,syncCount } = play.scores
  function change(options: HistoryQuery) {
    setQuery(options)
    setEntries([])
    setNext(null)
    setCursor(undefined)
  }
  useEffect(()=>{
    if (!baseUrl || !online) return
    const controller = new AbortController()
    const { signal } = controller
    setLoading(true)
    setError('')
    void leaderboard.leaderboardHistory(query,signal,cursor).then(page=>{
      if (signal.aborted) return
      setEntries(rows=>{
        if (!cursor) return page.boards
        const seen = new Set(rows.map(row=>row.board))
        return [...rows,...page.boards.filter(row=>!seen.has(row.board))]
      })
      setNext(page.next)
    }).catch(err=>{ if (!signal.aborted) setError(errorText(err)) })
      .finally(()=>{ if (!signal.aborted) setLoading(false) })
    return ()=>controller.abort()
  },[query,cursor,online,retry,syncCount])
  if (play.panel !== 'history') return null
  return <Modal title="Leaderboard history" close={play.close} className="history">
    <div className="filters">
      <label>Show
        <select value={query.filter} onChange={e=>change({...query,filter:e.target.value as HistoryQuery['filter']})}>
          <option value="all">All boards</option><option value="promoted">My promotions</option>
          <option value="ranked">Ranked games</option><option value="unscored">Without my time</option>
        </select>
      </label>
      <label>Sort by
        <select value={query.sort} onChange={e=>change({...query,sort:e.target.value as HistoryQuery['sort']})}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          <option value="shortest">Shortest time</option><option value="longest">Longest time</option>
        </select>
      </label>
    </div>
    {(!baseUrl || error || !online) ? <Missing message={error} online={online} retry={()=>setRetry(n=>n+1)}/> :
      <>
        {!entries.length && !loading && <div className="empty">
          <Icon name="trophy"/>
          <h3>{query.filter === 'all' ? 'No boards yet' : 'No matching boards'}</h3>
          <p>{query.filter === 'all' ? 'Finish a Standard puzzle to add it to the leaderboard, or play a ranked game to record a time.' : 'Try a different filter.'}</p>
        </div>}
        {!!entries.length && <ul className="history-list">
          {entries.map(entry=><li key={entry.board}>
            <button onClick={()=>play.showStandings({board:entry.board,seed:entry.seed,source:'history'})}>
              <span><b>Board {entry.board}</b>
                <small>{entry.promoted ? 'Promoted by you' : entry.publisherName ? <>From <bdi>{entry.publisherName}</bdi></> : 'Ranked game'}</small>
                <small>{date.format(entry.activity)}</small>
              </span>
              <span className="your-time">{entry.elapsedMs ? formatTime(entry.elapsedMs,true) : 'No time'}
                <small>{entry.rank ? '#' + entry.rank + ' of ' + entry.total : entry.total + ' posted'}</small>
              </span>
              <Icon name="next"/>
            </button>
          </li>)}
        </ul>}
        {loading && <p role="status">Loading history…</p>}
        {next && <button className="full" disabled={loading} onClick={()=>setCursor(next)}>Load more</button>}
      </>}
    <button className="full" onClick={()=>play.open('modes')}><Icon name="grid"/>Game modes</button>
  </Modal>
}

function Scores({ play, target }: {play: Play; target: StandingTarget}) {
  const [standings,setStandings] = useState<Standings>()
  const [error,setError] = useState('')
  const [loading,setLoading] = useState(true)
  const [offset,setOffset] = useState(0)
  const [retry,setRetry] = useState(0)
  const { online,syncCount } = play.scores
  const { board, source, seed } = target
  useEffect(()=>{
    if (!baseUrl || !online) return
    const controller = new AbortController()
    const {signal} = controller
    setError('')
    setLoading(true)
    void leaderboard.boardStandings(board,offset,source !== 'challenge',signal)
      .then(page=>{ if (!signal.aborted) setStandings(page) })
      .catch(err=>{ if (!signal.aborted) setError(errorText(err)) })
      .finally(()=>{ if (!signal.aborted) setLoading(false) })
    return ()=>controller.abort()
  }, [board,offset,retry,online,syncCount,source])
  if (play.panel === 'challenge') {
    const url = challengeLink(board)
    return <Modal title="Challenge a friend" close={play.close} className="challenge">
      <p>Share the standings for board {board}.</p>
      <ChallengeQR url={url}/>
      <ShareLink url={url} challenge/>
    </Modal>
  }
  return <Modal title="Leaderboard" close={play.close} className="standings">
    <div className="score-heading"><Icon name="trophy"/><h3>Board {board}</h3>
      {standings && <small>{standings.total} {standings.total===1?'time':'times'}</small>}
    </div>
    {error || !baseUrl || !online ? <Missing message={error} online={online} retry={()=>setRetry(n=>n+1)}/> :
      standings ? <>
        {standings.entries.length ? <table aria-label={'Standings for board ' + board} aria-busy={loading}>
          <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Time</th></tr></thead>
          <tbody>{standings.entries.map((e,i)=><tr key={i} className={e.mine ? 'mine' : ''}>
            <td>#{e.rank}</td>
            <th scope="row"><bdi>{e.name}</bdi>{!!e.mine && <span> (you)</span>}{!!e.opening && <small>Opening time</small>}</th>
            <td>{formatTime(e.elapsedMs,true)}</td>
          </tr>)}</tbody>
        </table> : <p className="empty">This puzzle is ready for its first time.</p>}
        {standings.total > standingsPageSize && <nav className="pages" aria-label="Standings pages">
          <button disabled={loading || offset===0} onClick={()=>setOffset(n=>n-standingsPageSize)}>Previous</button>
          <span>{1 + offset / standingsPageSize} / {Math.ceil(standings.total / standingsPageSize)}</span>
          <button disabled={loading || offset+standingsPageSize>=standings.total} onClick={()=>setOffset(n=>n+standingsPageSize)}>Next</button>
        </nav>}
      </> : <p role="status">Loading times…</p>}
    <div className="score-buttons">
      {standings && <button onClick={()=>play.open('challenge')}><Icon name="share"/>Challenge</button>}
      {source !== 'history' && <button onClick={()=>play.open('history')}><Icon name="history"/>History</button>}
      {seed !== undefined && <a className="button" href={location.pathname + '?replay=' + seed} target="_blank" rel="noopener" aria-label="Replay board in a new tab"><Icon name="reset"/>Replay</a>}
      {source === 'win' ? <button className="primary" onClick={play.next}>Next puzzle<Icon name="next"/></button> :
        <button className="primary" onClick={play.close}>{source === 'challenge' ? 'Play ' + gameName : 'Back'}</button>}
    </div>
  </Modal>
}

export function ScorePanels({ play }: { play: Play }) {
  const { panel, standing } = play
  const showScore = panel === 'standings' || panel === 'challenge'
  return <>
    {(panel === 'history' || showScore && standing?.source === 'history') && <History play={play}/>}
    {standing && showScore && <Scores key={standing.board} target={standing} play={play}/>}
  </>
}
