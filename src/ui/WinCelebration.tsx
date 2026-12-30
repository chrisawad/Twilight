import { useEffect, useLayoutEffect, useRef } from 'react'
import { createWinCelebration } from './celebration'
import { createWinAudio } from '../winAudio'
import type { Preferences } from '../game/storage'

export function Celebration({ prefs }: { prefs: Preferences }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // Changing preferences in another tab must never start a second celebration.
  const soundOnWin = useRef({ enabled: prefs.sound, voice: prefs.winVoice })
  const show = prefs.confetti && !matchMedia('(prefers-reduced-motion: reduce)').matches

  // Start Web Audio during the winning input, independently of animation settings.
  useLayoutEffect(() => {
    const sound = soundOnWin.current
    if (!sound.enabled || typeof AudioContext === 'undefined') return
    let context: AudioContext
    try { context = new AudioContext() } catch { return }
    const audio = createWinAudio()
    let timeout: number | undefined
    let stopped = false
    function stop() {
      if (stopped) return
      stopped = true
      window.clearTimeout(timeout)
      audio.stop()
      void context.close().catch(() => {})
    }
    // Let the cheer decode before starting the cleanup timer. Closing the
    // results early also cancels a pending decode and any scheduled notes.
    void audio.play(context, sound.voice).then(() => {
      if (!stopped) timeout = window.setTimeout(stop, 3800)
    }, stop)
    return stop
  }, [])

  useEffect(() => {
    if (!canvas.current) return
    const effect = createWinCelebration(canvas.current)
    effect.play()
    return effect.stop
  }, [show])

  return show ? <canvas className="fireworks" ref={canvas} aria-hidden="true"/> : null
}
