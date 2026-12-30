import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './worker.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'glow-balance-leaderboard',
    compatibilityDate: '2026-11-23',
    entrypoint,
    env: {
      DB: bindings.d1({ name: 'glow-balance-scores', id: process.env.GLOW_BALANCE_D1_ID }),
      GAME_ORIGINS: bindings.text(process.env.GLOW_BALANCE_GAME_ORIGINS || 'http://localhost:4192'),
    },
  },
})
