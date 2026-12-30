import type { Mark } from '../game/board'

const shapes = {
  trophy: <><path d="M7 4h10v4c0 5-2 7-5 7s-5-2-5-7zM7 6H3v1q0 5 6 5m8-6h4v1q0 5-6 5m-3 3v4m-4 1h8"/></>,
  help: <><circle cx="12" cy="12" r="9.5"/><path d="M8.9 9a3.1 3.1 0 1 1 4.5 2.8c-1.1.6-1.4 1-1.4 2m0 3h.01"/></>,
  settings: <><path d="m9.8 2.5-.6 2-2 .99L5 4.9 2.8 8.7l1.58 1.55v3.5L2.8 15.3 5 19.1l2.2-.59 2 .99.6 2h4.4l.6-2 2-.99 2.2.59 2.2-3.8-1.58-1.55v-3.5L21.2 8.7 19 4.9l-2.2.59-2-.99-.6-2Z"/><circle cx="12" cy="12" r="3.35"/></>,
  share: <><circle cx="18" cy="5" r="2.8"/><circle cx="5.5" cy="12" r="2.8"/><circle cx="18" cy="19" r="2.8"/><path d="m8 10.6 7.55-4.23M8 13.4l7.55 4.23"/></>,
  install: <path d="M12 3v12m-5-5 5 5 5-5M4 15v4q0 1 1 1h14q1 0 1-1v-4"/>,
  undo: <path d="m9 5-6 6 6 6M4 11h10q7 0 7 8"/>,
  reset: <path d="M4 5v5h5M4 10a8.4 8.4 0 1 1 .8 6.1"/>,
  next: <path d="M4 12h15m-6.5-6.5L19 12l-6.5 6.5"/>,
  hint: <><path d="M9.2 16.4c0-3-3.45-3.83-3.45-8a6.25 6.25 0 1 1 12.5 0c0 4.17-3.45 5-3.45 8zM10 19.5h4m-3 2.35h2"/><path d="M9.4 8.4a2.7 2.7 0 0 1 2.5-2.7"/></>,
  clock: <><circle cx="12" cy="13.5" r="8.2"/><path d="M9.5 2h5M12 2v3m0 4.2v4.5l3 1.5M18 7l1.6-1.6"/></>,
  pause: <path d="M8 6v12m8-12v12" strokeWidth="3.4"/>,
  play: <path d="m7 5 12 7-12 7z" fill="currentColor"/>,
  grid: <>{[3,13.5].flatMap(x => [3,13.5].map(y => <rect key={x+'-'+y} x={x} y={y} width="7.5" height="7.5" rx="2"/>))}</>,
  down: <path d="m6 9 6 6 6-6"/>,
  book: <><path d="M12 6C9 4 5 3.5 2 4v15c3-.5 7 0 10 2 3-2 7-2.5 10-2V4c-3-.5-7 0-10 2Zm0 0v15"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2.6"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3" /></>,
  close: <path d="M6 6l12 12M6 18 18 6"/>,
  check: <path d="m4 12 5 5L20 6"/>,
  history: <><path d="M3 5v5h5M3.6 10a8.8 8.8 0 1 1 1 6M12 8v5l3 2"/></>,
  copy: <><rect x="8" y="8" rx="2" width="12" height="13"/><path d="M15 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/></>,
  sparkle: <path d="M9 5c.6 5.5 2.5 7.4 8 8-5.5.6-7.4 2.5-8 8-.6-5.5-2.5-7.4-8-8 5.5-.6 7.4-2.5 8-8Zm9-3c.3 3 1 3.7 4 4-3 .3-3.7 1-4 4-.3-3-1-3.7-4-4 3-.3 3.7-1 4-4Z"/>,
  plus: <path d="M12 4v16M4 12h16"/>,
  warning: <><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/></>,
  stats: <path d="M4 20v-7m8 7V4m8 16V9" strokeWidth="3.5"/>,
}
export function Icon({ name }: { name: keyof typeof shapes }) {
  return <svg viewBox="0 0 24 24" className={'icon i-' + name} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>
}

// SVG symbols and gradients live once in the document, including in dialogs.
export function SkyArt() {
  return <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute' }}>
    <defs>
      <linearGradient id="sun-gold" x2="0.3" y2="1">
        <stop stopColor="#fff99c"/><stop offset=".42" stopColor="#ffda4b"/><stop offset="1" stopColor="#ff912a"/>
      </linearGradient>
      <radialGradient id="sun-face" cx=".37" cy=".23" r=".8">
        <stop stopColor="#fffab1"/><stop offset=".56" stopColor="#ffdc52"/><stop offset="1" stopColor="#ff9b26"/>
      </radialGradient>
      <linearGradient id="moon-blue" x1=".25" x2=".65" y2="1">
        <stop stopColor="#f0ffff"/><stop offset=".37" stopColor="#94f2ff"/><stop offset=".72" stopColor="#52c7ff"/><stop offset="1" stopColor="#7494ff"/>
      </linearGradient>
      <symbol id="sun-piece" viewBox="0 0 80 80">
        <g stroke="url(#sun-gold)" strokeLinecap="round" strokeWidth="6">
          <path d="M40 6v7m0 54v7M6 40h7m54 0h7M16 16l5 5m38 38 5 5M16 64l5-5m38-38 5-5"/>
        </g>
        <circle cx="40" cy="40" r="20.5" fill="url(#sun-face)" stroke="url(#sun-gold)" strokeWidth="2.5"/>
        <path d="M26.5 35a15 15 0 0 1 10-9" stroke="#fffbd2" strokeWidth="3" strokeLinecap="round" opacity=".8" fill="none"/>
      </symbol>
      <symbol id="moon-piece" viewBox="0 0 80 80">
        <path fill="url(#moon-blue)" d="M33.4 8.8c2.8-.7 4.4 2 3.2 4.2a26.4 26.4 0 0 0 30.7 37.4c3.1-.9 4.4 1.7 3.1 4.1A32.3 32.3 0 1 1 33.4 8.8Z"/>
        <path d="M17 41a26 26 0 0 1 8-19" fill="none" stroke="#f3ffff" strokeWidth="3.4" strokeLinecap="round" opacity=".75"/>
        <path fill="#befbff" d="M56 13q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11Zm13 19q.6 5 5 5.7-4.4.6-5 5.5-.6-4.9-5-5.5 4.4-.7 5-5.7Z"/>
      </symbol>
    </defs>
  </svg>
}
export function Piece({ value }: { value: Mark }) {
  const name = value === 1 ? 'sun' : 'moon'
  return <svg viewBox="0 0 80 80" className={'piece ' + name} aria-hidden="true"><use href={'#' + name + '-piece'}/></svg>
}
export function Emblem() {
  return <svg className="emblem" viewBox="0 0 100 90" aria-hidden="true">
    <use href="#sun-piece" x="0" y="1" width="62" height="62"/>
    <use href="#moon-piece" x="29" y="17" width="70" height="70"/>
    <path d="M25 59q.5 7 7 7-6.5.5-7 7-.5-6.5-7-7 6.5 0 7-7Z" fill="#fbeaff"/>
  </svg>
}
export function LinkMark({ same }: { same: boolean }) {
  return <svg viewBox="0 0 20 20" aria-hidden="true" className="link-mark" stroke="currentColor" strokeWidth="2.65" strokeLinecap="round"><path d={same ? 'M4.5 7h11M4.5 13h11' : 'M5 5l10 10M15 5 5 15'}/></svg>
}
