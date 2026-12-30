import type { Puzzle } from './board.ts'

let worker: Worker | undefined
const pending = new Map<number, (board: Puzzle) => void>()
const cache = new Map<number, Promise<Puzzle>>()

async function fallback(seed: number) {
  // Some embedded browsers forbid workers. Yield before the small local job.
  await new Promise(resolve => setTimeout(resolve, 0))
  const { generate } = await import('./generate.ts')
  pending.get(seed)?.(generate(seed))
  pending.delete(seed)
}

function request(seed: number) {
  return new Promise<Puzzle>(resolve => {
    pending.set(seed, resolve)
    try {
      if (!worker) {
        worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = ({ data }: MessageEvent<Puzzle>) => {
          pending.get(data.seed)?.(data)
          pending.delete(data.seed)
        }
        worker.onerror = () => {
          worker?.terminate()
          worker = undefined
          for (const id of pending.keys()) void fallback(id)
        }
      }
      worker.postMessage(seed)
    } catch { void fallback(seed) }
  })
}

export function loadPuzzle(seed: number): Promise<Puzzle> {
  if (!cache.has(seed)) {
    if (cache.size >= 8) cache.delete(cache.keys().next().value!)
    cache.set(seed, request(seed))
  }
  return cache.get(seed)!
}
