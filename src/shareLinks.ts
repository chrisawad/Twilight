import { leaderboardLink } from '@chrisawad/leaderboard'

// The public domain forwards to Pages. Local previews have independent boards.
const app = new URL(import.meta.env.BASE_URL, location.origin)
export const gameLink = app.hostname === 'chrisawad.github.io'
  ? 'https://glowbalance.chrisawad.com/'
  : app.href

export function challengeLink(board: number) {
  return gameLink + new URL(leaderboardLink(board)).hash
}
