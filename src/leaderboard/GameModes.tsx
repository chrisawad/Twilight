import { useEffect, useState } from 'react'
import { baseUrl, leaderboard, scoring } from './client'
import type { usePlay } from '../game/usePlay'
import { formatTime, type Game } from '../game/session'
import { Emblem, Icon } from '../ui/Art'
import { Celebration } from '../ui/WinCelebration'
import { Modal } from '../ui/Modal'
import { Toggle } from '../ui/Tools'
import { pendingTicket } from './queue'

export type Play = ReturnType<typeof usePlay>

function NameForm({ post, submit, busy = false }: { post: (name: string)=>void; submit: string; busy?: boolean }) {
  const [name,setName] = useState(()=>leaderboard.savedName() || pendingTicket()?.name || '')
  const valid = !!name.trim() && !/[\p{Cc}\p{Cf}]/u.test(name)
  return <form className="name-form" onSubmit={event=>{event.preventDefault();if (valid && !busy) post(name.trim())}}>
    <label>Public name
      <input autoComplete="nickname" required maxLength={24} value={name} placeholder="Your name"
        aria-describedby="name-hint" onChange={e=>setName(e.target.value)}/>
    </label>
    <p id="name-hint">Shown with your times and remembered in this browser.</p>
    <button disabled={busy || !valid} className="primary full" type="submit">{busy ? 'Posting…' : submit}</button>
  </form>
}

function Checking({ play }: { play: Play }) {
  const [slow,setSlow] = useState(false)
  useEffect(()=>{
    const timer = window.setTimeout(()=>setSlow(true),1000)
    return ()=>clearTimeout(timer)
  },[])
  if (!slow) return null
  return <Modal title="Checking the leaderboard" close={play.skipCheck}>
    <p role="status">Looking for your next unplayed puzzle…</p>
    <button className="full" onClick={play.skipCheck}>Play Standard</button>
  </Modal>
}

export function GameModes({ play }: { play: Play }) {
  const { panel, prefs, change, open, close, game, rankedSave, standardSave, queueError } = play
  if (play.checking) return <Checking play={play}/>
  if (panel === 'name') return <Modal title="Join the leaderboard" close={close}>
    <p>A ranked puzzle is ready. Your clock starts when you join and keeps running if you leave.</p>
    {queueError && <p role="alert">{queueError}</p>}
    <NameForm submit="Start ranked game" post={play.signIn}/>
    <button className="full" onClick={close}>Play Standard instead</button>
    <Toggle label="Play leaderboard first" checked={prefs.first} change={first=>change({first})}/>
  </Modal>
  if (panel !== 'modes' || !game) return null
  const liveRanked = rankedSave?.ranked && !rankedSave.finished
  const currentRanked = game.ranked && !game.finished
  const currentStandard = !game.ranked && !game.finished && !game.replay
  return <Modal title="Game modes" close={close} className="modes">
    {game.replay ? <>
      <p>This is a practice replay. Your saved game is safe. Return to Glow Balance to resume it or choose a new game.</p>
      <button className="primary full" onClick={play.next}>Return to game</button>
    </> : <>
      <button className="mode-option" onClick={()=>currentStandard ? close() : void play.standard()}>
        <Icon name="grid"/>
        <span><b>Standard</b><small>{currentStandard ? 'Continue this puzzle at your own pace.' :
          standardSave && !standardSave.finished ? 'Resume puzzle ' + standardSave.number + '.' : 'Start a new puzzle at your own pace.'}</small></span>
        <Icon name="next"/>
      </button>
      <button className="mode-option ranked" disabled={!baseUrl && !liveRanked} onClick={()=>currentRanked ? close() : void play.ranked()}>
        <Icon name="trophy"/>
        <span><b>{liveRanked ? 'Resume ranked game' : 'Leaderboard'}</b>
          <small>{liveRanked ? 'Board ' + rankedSave.ranked?.board + ' · Your clock keeps running.' :
            !baseUrl ? 'Ranked play is unavailable in this build.' :
            play.scores.online ? 'Race the clock on the next unplayed puzzle.' : 'Connect to play a ranked puzzle.'}</small></span>
        <Icon name="next"/>
      </button>
      {queueError && <p role="alert">{queueError}</p>}
      <Toggle label="Play leaderboard first" checked={prefs.first} change={first=>change({first})}/>
      <p className="muted-copy">When you’re caught up or offline, new games start in Standard. Your progress in each mode is saved separately.</p>
      <button className="full" onClick={()=>open('history')}><Icon name="history"/>Leaderboard history</button>
      {game.ranked && <button className="full" onClick={()=>play.showStandings({board:game.ranked!.board,source:'modes'})}>Current standings</button>}
    </>}
  </Modal>
}

function scoreNote(game: Game) {
  if (game.replay || game.openingSkipped === 'replay') return 'Practice replay. Your original score stays unchanged.'
  if (game.rankedForfeit || game.openingSkipped === 'hint') return 'You used a hint, so this time won’t be ranked.'
  if (game.rankedVerified) return 'Your ranked time is on the leaderboard.'
  if (game.openingPosted) return 'You set the opening time for this puzzle!'
  if (game.openingPosted === false) return 'Someone else added this puzzle first. Only the original player can set the opening time.'
  if (game.promoted && !scoring.eligibleOpening(game)) return 'This puzzle has joined the leaderboard without a time.'
  if (!baseUrl) return 'All 36 tiles in perfect balance.'
  return ''
}

export function Win({ play, game }: { play: Play; game: Game }) {
  const { scores, next, close, prefs, celebrate } = play
  const board = game.ranked?.board ?? game.promoted
  const score = scoring.scoreStatus(game,!!game.replay,leaderboard.savedName)
  const offer = !!baseUrl && !game.dismissedPromotion && score.canPostOpening &&
    !leaderboard.savedName() && scores.online && !!game.promoted
  const note = scoreNote(game)
  return <Modal title="Perfect balance!" close={close} className="victory">
    {celebrate && <Celebration prefs={prefs}/>}
    <div className="win-art"><Emblem/></div>
    <div className="result-line"><span>{game.replay ? 'Practice' : game.ranked ? 'Board ' + board : 'Puzzle ' + game.number}</span>
      <strong><Icon name="clock"/>{formatTime(game.officialMs ?? game.elapsedMs,true)}</strong>
    </div>
    {note && <p className="win-copy">{note}</p>}
    <div role="status">
      {scores.busy && <p>{game.ranked ? 'Verifying your time…' : 'Adding this puzzle to the leaderboard…'}</p>}
      {scores.error && <div className="score-failure">
        <p>{scores.error}</p><button onClick={()=>scores.post()} disabled={!scores.online}>Retry</button>
      </div>}
    </div>
    {offer && <div className="opening">
      <h3>Set the opening time</h3>
      <p>You solved it without hints. Add your time for others to beat, or go straight to the next puzzle.</p>
      <NameForm submit="Post opening time" busy={scores.busy} post={scores.post}/>
    </div>}
    <div className="choices result-actions">
      {!!board && <button onClick={()=>play.showStandings({board,seed:game.seed,source:'win'})}><Icon name="trophy"/>Standings</button>}
      <button className={offer ? '' : 'primary'} onClick={()=>{
        if (offer) scores.dismiss()
        next()
      }}>{game.replay ? 'Return to game' : 'Next puzzle'}<Icon name="next"/></button>
    </div>
  </Modal>
}
