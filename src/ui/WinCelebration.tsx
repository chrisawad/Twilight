import { useEffect, useRef } from 'react'
import { createWinCelebration } from './celebration'
import type { Preferences } from '../game/storage'

// A single glassy bell effect with a short attack and a fading shimmer.
function chime() {
  if (typeof AudioContext === 'undefined') return
  try {
    const context = new AudioContext()
    void context.resume().catch(() => {})
    const now = context.currentTime
    for (const [hz, level, duration] of [[744, .12, 1.1], [1491, .055, .75], [2164, .018, .48], [2996, .015, .25]]) {
      const wave = context.createOscillator()
      const envelope = context.createGain()
      wave.frequency.value = hz
      envelope.gain.setValueAtTime(.0001, now)
      envelope.gain.exponentialRampToValueAtTime(level, now+.018)
      envelope.gain.exponentialRampToValueAtTime(.0001, now+duration)
      wave.connect(envelope).connect(context.destination)
      wave.start(now)
      wave.stop(now+duration)
    }
    const stop = () => { if (context.state !== 'closed') void context.close().catch(() => {}) }
    const timeout = setTimeout(stop,1400)
    return () => { clearTimeout(timeout); stop() }
  } catch { return }
}

export function Celebration({ prefs }: { prefs: Preferences }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const show = prefs.confetti && !motion.matches
  useEffect(() => {
    const effect = canvas.current ? createWinCelebration(canvas.current) : null
    effect?.play()
    const mute = prefs.sound ? chime() : undefined
    return () => { effect?.stop(); mute?.() }
  }, [prefs.sound])
  return show ? <canvas className="fireworks" ref={canvas} aria-hidden="true"/> : null
}
