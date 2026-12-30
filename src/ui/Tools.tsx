import { useEffect, useRef, useState } from 'react'
import { appleMobile, type useInstallation } from '../pwa/useInstallation'
import type { useGameUpdates } from '../pwa/useGameUpdates'
import { balanceDelays, type Preferences } from '../game/storage'
import type { usePlay } from '../game/usePlay'
import { Icon, Piece } from './Art'
import { Modal } from './Modal'
import { gameName } from '../brand'
import { gameLink } from '../shareLinks'

type Play = ReturnType<typeof usePlay>
type Install = ReturnType<typeof useInstallation>
type Updates = ReturnType<typeof useGameUpdates>

export function ShareLink({ url = gameLink, challenge = false }: { url?: string; challenge?: boolean }) {
  const [status,setStatus] = useState('')
  const input = useRef<HTMLInputElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('Link copied.')
    } catch {
      input.current?.focus()
      input.current?.select()
      setStatus('Use the Copy command on your device to copy the selected link.')
    }
  }
  async function share() {
    const text = challenge ? `See how your time compares on ${gameName}.` : `Play ${gameName} with me.`
    try { await navigator.share({title:gameName, text, url}) }
    catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setStatus('Use Copy link to share instead.')
    }
  }
  return <div className="share-link">
    <input ref={input} aria-label={challenge ? 'Challenge link' : 'Game link'} readOnly value={url} onFocus={e=>e.target.select()}/>
    <div className="choices">
      {typeof navigator.share === 'function' && <button onClick={share}><Icon name="share"/>Share</button>}
      <button className="primary" onClick={copy}><Icon name="copy"/>Copy link</button>
    </div>
    <p role="status">{status}</p>
  </div>
}

function InstallSteps({ embedded }: { embedded: boolean }) {
  const android = /Android/i.test(navigator.userAgent)
  const safari = /Macintosh/.test(navigator.userAgent) && /Version\/.*Safari\//.test(navigator.userAgent)
  return <div className="install-steps">
    {!window.isSecureContext && <p>Installation and offline play require HTTPS or localhost. This network preview supports online play.</p>}
    {embedded && <p>Open this page in your browser using the app menu, or copy the game link below.</p>}
    {appleMobile ? <p>In Safari, tap <b>Share</b> and choose <b>Add to Home Screen</b>. Turn on <b>Open as Web App</b> if offered, then tap <b>Add</b>.</p>
      : android ? <p>In Chrome, tap the <b>⋮ menu</b>, then <b>Install app</b> or <b>Add to Home screen</b>. Confirm the prompt.</p>
      : safari ? <p>In Safari, choose <b>File → Add to Dock</b>, then select <b>Add</b>.</p>
      : <p>Open {gameName} in Chrome or Edge. Use the <b>install icon</b> in the address bar or choose the install option in the browser menu.</p>}
    <details open={embedded}><summary>Copy the game link</summary><ShareLink/></details>
  </div>
}

type Flag = Exclude<keyof Preferences,'side'|'theme'|'balanceDelayMs'>
export function Toggle({label,checked,change}: {label:string;checked:boolean;change:(enabled:boolean)=>void}) {
  return <label className="toggle">{label}<input type="checkbox" role="switch" checked={checked} onChange={e=>change(e.target.checked)}/></label>
}

function Settings({ play, install, updates }: Props) {
  const { prefs, change, open, close } = play
  const options: [Flag,string][] = [
    ['conflicts','Show rule conflicts'],['highlight','Highlight row and column'],['reverse','Place moons first'],
    ['first','Play leaderboard first'], ['confetti','Win confetti'],['sound','Win sound'],
  ]
  return <Modal title="Settings" close={close} className="settings">
    <div className="fields">
      <fieldset><legend>Board colors</legend><div className="segment">
        {(['night','dawn'] as const).map(t=><label key={t}>
          <input type="radio" name="theme" checked={prefs.theme === t} onChange={()=>change({theme:t})}/>
          <Piece value={t==='night' ? 2 : 1}/>{t === 'night' ? 'Night' : 'Dawn'}
        </label>)}
      </div></fieldset>
      <fieldset><legend>Landscape board position</legend><div className="segment">
        {(['left','right'] as const).map(side=><label key={side}>
          <input type="radio" name="side" checked={prefs.side === side} onChange={()=>change({side})}/>{side === 'left' ? 'Left' : 'Right'}
        </label>)}
      </div></fieldset>
    </div>
    <fieldset className="balance-delay" aria-describedby="delay-help">
      <legend>Balance check delay</legend>
      <div className="segment">
        {balanceDelays.map(ms=><label key={ms}>
          <input type="radio" name="balance-delay" value={ms} checked={prefs.balanceDelayMs === ms}
            onChange={()=>change({balanceDelayMs:ms})}/>
          {ms === 0 ? 'Instant' : (ms/1000) + ' s'}
        </label>)}
      </div>
      <p id="delay-help">Delay warnings and glows after your last tap.</p>
    </fieldset>
    <div className="settings-switches">
      {options.map(([key,label])=><Toggle key={key} label={label} checked={prefs[key]} change={on=>change({[key]:on})}/>)}
      <label className="toggle win-voice">
        <span><span id="win-voice-label">“You win!” voice</span>
          <small id="win-voice-help">{prefs.sound ? 'Say “You win!” before the trumpets.' : 'Muted while Win sound is off.'}</small>
        </span>
        <input type="checkbox" role="switch" aria-labelledby="win-voice-label" aria-describedby="win-voice-help"
          checked={prefs.winVoice} onChange={e=>change({winVoice:e.target.checked})}/>
      </label>
    </div>
    <div className="settings-links">
      <button onClick={()=>open('help')}><Icon name="book"/>How to play</button>
      <button onClick={()=>open('history')}><Icon name="trophy"/>Leaderboard history</button>
      {install.checked && !install.installed && <button onClick={()=>open('install')}><Icon name="install"/>Install {gameName}</button>}
      <button className={updates.update ? 'available' : ''} onClick={()=>updates.update ? open('update') : updates.checkForUpdates()}><Icon name="reset"/>{updates.update ? 'Update available' : 'Check for updates'}</button>
    </div>
    <p role="status" className="status">{updates.updateMessage}</p>
    <button className="primary full" onClick={close}>Done</button>
  </Modal>
}

type Props = { play: Play; install: Install; updates: Updates }

export function Tools({ play, install, updates }: Props) {
  const { open, panel, close, saved, flush, game } = play
  const offered = useRef(false)
  const [visible,setVisible] = useState(!document.hidden)
  useEffect(() => {
    const visibility = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange',visibility)
    return () => document.removeEventListener('visibilitychange',visibility)
  },[])
  useEffect(() => {
    if (install.installed && panel === 'install') close()
    if (panel === 'update') offered.current = true
    if (!updates.update || offered.current || !game || panel || !visible) return
    // Keep ranked attempts and completed boards visible. Settings still offers the update.
    if (game.ranked || game.finished) return
    offered.current = true
    open('update')
  }, [install.installed, updates.update, panel, game, visible, open, close])
  if (panel === 'settings') return <Settings play={play} install={install} updates={updates}/>
  if (panel === 'share') return <Modal title={'Share ' + gameName} close={close}>
    <p>Invite someone to play. This link opens the game without your progress or leaderboard details.</p>
    <ShareLink/>
  </Modal>
  if (panel === 'install') return <Modal title={'Install ' + gameName} close={close} busy={install.busy}>
    <div className="app-icon"><img src={import.meta.env.BASE_URL + 'icon-192.png'} width="72" height="72" alt=""/><p>Keep the game on your home screen and play Standard puzzles offline.</p></div>
    {(!install.canInstall || install.embedded) && <InstallSteps embedded={install.embedded}/>}
    {(install.canInstall || install.busy) && <button className="primary full" disabled={install.busy} onClick={()=>void install.request()}><Icon name="install"/>{install.busy ? 'Installing…' : 'Install app'}</button>}
    {install.message && <p role="status" className="status">{install.message}</p>}
    <button className="full" disabled={install.busy} onClick={close}>Not now</button>
  </Modal>
  if (panel === 'update') return <Modal title="Game update ready" close={close} busy={updates.applying}>
    <p>{!saved ? 'Your latest moves could not be saved. Updating could lose progress. Choose Later to keep playing.'
      : `A new version of ${gameName} is ready. Your board, timer and preferences will be here after the update.`}</p>
    {game?.ranked && !game.finished && <p className="status">Your ranked clock keeps running while you update.</p>}
    <div className="choices">
      <button disabled={updates.applying} onClick={close}>Later</button>
      <button className="primary" disabled={updates.applying} onClick={()=>{ if (flush() || !saved) updates.applyUpdate() }}>
        {updates.applying ? 'Updating…' : saved ? 'Update now' : 'Update anyway'}
      </button>
    </div>
    {updates.applyError && <p role="alert">{updates.applyError}</p>}
  </Modal>
  return null
}
