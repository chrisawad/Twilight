import { gameName } from '../brand.ts'
import { isSeed, VERSION } from '../game/board.ts'

// Retain existing saves, player identity and pending scores on the shared Pages origin.
export const rules = { gameName, namespace: 'glow-balance', version: VERSION, isSeed }
