import { useEffect, useState } from 'react'
import { elapsed, formatTime, type Game } from '../game/session'
import { Icon } from './Art'

export function Clock({game, pause}: { game: Game; pause: () => void }) {
  const [, tick] = useState(0)
  const live = !game.finished && (game.activeSince !== null || !!game.ranked)
  useEffect(() => {
    if (!live) return
    const timer = setInterval(() => tick(t => t + 1), 250)
    return () => clearInterval(timer)
  }, [live])
  const time = formatTime(game.officialMs ?? elapsed(game), game.finished)
  if (game.ranked || game.finished) return <div className={game.finished ? 'clock solved-time' : 'clock'} aria-label={'Time ' + time}><Icon name="clock"/>{time}</div>
  return <button className="clock" onClick={pause} aria-label={'Pause game, ' + time}><Icon name="clock"/>{time}<Icon name="pause"/></button>
}
