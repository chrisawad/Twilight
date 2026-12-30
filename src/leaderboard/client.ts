import { createLeaderboardClient, createScoring } from '@chrisawad/leaderboard'
import { rules } from './rules.ts'
import type { Cell } from '../game/board.ts'

export const baseUrl = import.meta.env?.VITE_LEADERBOARD_API || ''
export const scoring = createScoring<number>(rules)
export const leaderboard = createLeaderboardClient<number, { cells: Cell[] }>({ ...rules, baseUrl })
