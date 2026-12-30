import { generate } from './generate.ts'

self.addEventListener('message', ({ data }) => {
  self.postMessage(generate(data))
})
