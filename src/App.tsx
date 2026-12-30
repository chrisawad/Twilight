import { gameName } from './brand'
import { usePlay } from './game/usePlay'
import { Emblem, Icon, SkyArt } from './ui/Art'
import { Guide } from './ui/Guide'
import { Modal } from './ui/Modal'
import { PlayScreen } from './ui/PlayScreen'
import { useInstallation } from './pwa/useInstallation'
import { GameModes } from './leaderboard/GameModes'
import { Celebration } from './ui/WinCelebration'
import { ScorePanels } from './leaderboard/ScorePanels'
import { Tools } from './ui/Tools'
import { useGameUpdates } from './pwa/useGameUpdates'
import './ui/dialogs.css'

export function App() {
  const play = usePlay()
  const { game, panel, open, close, prefs } = play
  const install = useInstallation()
  const updates = useGameUpdates(0)
  return <div className={'app ' + prefs.theme + (panel === 'pause' ? ' paused' : '')}>
    <SkyArt/>
    <header className="top">
      <div className="bar">
        <div className="brand"><Emblem/><h1>{gameName}</h1></div>
        <nav aria-label="Game tools">
          {install.checked && !install.installed && <button className="install" onClick={() => open('install')}><Icon name="install"/>Install</button>}
          <button className="share" onClick={() => open('share')}><Icon name="share"/>Share</button>
          <button className="circle" onClick={() => open('history')} aria-label="Leaderboard history" title="Leaderboard history"><Icon name="trophy"/></button>
          <button className="circle how" onClick={() => open('help')} aria-label="How to play" title="How to play"><Icon name="help"/></button>
          <button className={'circle' + (updates.update ? ' update-dot' : '')} onClick={() => open('settings')} aria-label="Settings" title={updates.update ? 'Settings · Update available' : 'Settings'}><Icon name="settings"/></button>
        </nav>
      </div>
    </header>
    {game ? <PlayScreen key={game.id} {...play} game={game}/> : <p className="loading" role="status">Preparing your puzzle…</p>}
    <Tools play={play} install={install} updates={updates}/>
    <GameModes play={play}/>
    <ScorePanels play={play}/>
    {!play.saved && <p role="alert" className="notice">Progress couldn’t be saved. Keep this tab open to continue.</p>}
    {panel === 'help' && <Modal title="How to play" close={close}><Guide full reverse={prefs.reverse}/></Modal>}
    {panel === 'pause' && <Modal title="Game paused" close={close}><button className="primary full" onClick={close}><Icon name="play"/>Resume</button></Modal>}
    {panel === 'reset' && <Modal title="Reset puzzle?" close={close}><p>Clear your moves and keep the same timer. The starting tiles stay in place.</p><div className="choices"><button onClick={close}>Cancel</button><button className="primary" onClick={play.reset}>Reset puzzle</button></div></Modal>}
    {panel === 'next' && <Modal title="Start a new puzzle?" close={close}><p>This replaces your unfinished puzzle.</p><div className="choices"><button onClick={close}>Keep playing</button><button className="primary" onClick={play.next}>New puzzle</button></div></Modal>}
    {panel === 'hint' && <Modal title="Use a hint?" close={close}><p>See the next step and why it works. This solve won’t count for a leaderboard time.</p><div className="choices"><button onClick={close}>Cancel</button><button className="primary" onClick={play.showHint}>Show hint</button></div></Modal>}
    {game?.finished && play.celebrate && <Celebration key={game.id} prefs={prefs}/>}
  </div>
}
