import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { createLeaderboardClient } from '@chrisawad/leaderboard'
import { rules } from '../src/leaderboard/rules.ts'
import { generate } from '../src/game/generate.ts'
import { trace } from '../src/game/deduce.ts'
import worker from './worker.ts'

// Exercise the actual Worker and client using a fresh SQLite database per test.
// No score requests leave this process or touch the Docker preview.
function fixture(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const migrate = name => db.exec(readFileSync(new URL('migrations/' + name, import.meta.url), 'utf8'))
  migrate('0001_leaderboard.sql')

  const env = {
    GAME_ORIGINS: '',
    DB: {
      prepare(sql) {
        const statement = db.prepare(sql)
        return { bind: (...args) => ({
          run: () => statement.run(...args),
          first: () => statement.get(...args),
          all: () => ({ results: statement.all(...args) }),
        }) }
      },
      batch(queries) {
        db.exec('BEGIN')
        try {
          const results = queries.map(query => query.all())
          db.exec('COMMIT')
          return results
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        }
      },
    },
  }
  return key => createLeaderboardClient({
    ...rules,
    baseUrl: 'https://glow-balance.test',
    token: async () => key.repeat(64),
    fetch: (url, init) => worker.fetch(new Request(url, init), env),
  })
}

const key = n => n.toString(16).padStart(64, '0')
const answer = seed => trace(generate(seed)).cells
const opening = cells => ({ firstRun: true, hintsUsed: false, elapsedMs: 60000, proof: { cells } })

test('empty queue, promotion, server timing, score retries, personal history', async t => {
  const player = fixture(t)
  const first = player('a'), second = player('b')
  assert.equal(await first.available(key(0)), false)
  assert.equal(await first.startRanked(key(0), 'Ruby'), null)
  for (let n = 1; n <= 12; n++) {
    const seed = n === 1 ? 0 : n === 2 ? 0xffffffff : n
    const cells = answer(seed)
    const board = await first.promote(seed, opening(cells), 'Ruby')
    assert.equal(board.openingPosted, true)
    assert.equal((await first.promote(seed, opening(cells), 'Ruby')).id, board.id)
    const { attempt } = await second.startRanked(key(n), 'Sage')
    assert.equal(attempt.board, board.id)
    assert.equal((await second.startRanked(key(n), 'Sage')).attempt.id, attempt.id)
    await assert.rejects(first.submit(attempt, seed, { cells }, 1), /no matching attempt/)
    await assert.rejects(second.submit(attempt, seed, { cells }, 3600000), /ranked clock/)
    await assert.rejects(second.submit(attempt, seed === 0 ? 2 : 0, { cells }, 1), /does not match/)
    const scores = await second.submit(attempt, seed, { cells }, 1)
    assert.deepEqual(scores.entries.map(e => [e.name, e.opening, e.mine, e.rank]), [['Sage',0,1,1],['Ruby',1,0,2]])
    assert.deepEqual(await second.submit(attempt, seed, { cells }, 1), scores)
    assert.equal((await second.boardStandings(board.id,0,false)).entries.every(e => !e.mine), true)
  }
  assert.equal(await first.available(key(100)), false)
  assert.equal(await second.available(key(100)), false)
  const query = { filter: 'ranked', sort: 'oldest' }
  const page1 = await second.leaderboardHistory(query)
  assert.ok(page1.next)
  const page2 = await second.leaderboardHistory(query, undefined, page1.next)
  assert.equal(page2.next, null)
  assert.equal(new Set([...page1.boards,...page2.boards].map(b => b.seed)).size,12)
})

test('reject malformed, incomplete, transposed, or changed-given proofs for both kinds of scores', async t => {
  const player = fixture(t)
  const first = player('c'), second = player('d')
  const seed = 12345
  const cells = answer(seed)
  const given = generate(seed).givens.findIndex(Boolean)
  const board = await first.promote(seed)
  assert.equal((await first.boardStandings(board.id,0,true)).total, 0)
  const { attempt } = await second.startRanked(key(1), 'Moon')
  for (const invalid of [undefined, null, {}, 'x', [], cells.slice(1), [...cells,1], cells.with(0,0), cells.with(1,'1'),
    cells.with(given,3 - cells[given]), cells.map(x=>3-x), cells.map((_,i)=>cells[6*(i%6)+Math.floor(i/6)])]) {
    await assert.rejects(first.promote(seed,opening(invalid),'Sun'), /Invalid solution/)
    await assert.rejects(second.submit(attempt,seed,{ cells: invalid },0), /Invalid solution/)
  }
  assert.equal((await first.boardStandings(board.id,0,true)).total, 0)
  for (const invalid of ['12345', 0x100000000, -1, 1.25]) await assert.rejects(first.promote(invalid),/Invalid board seed/)
  for (const invalid of [{ firstRun:false }, { hintsUsed:true }, { elapsedMs:0 }]) {
    await assert.rejects(first.promote(seed, { ...opening(cells), ...invalid }, 'Sun'))
  }
  assert.equal((await second.promote(seed,opening(cells),'Moon')).openingPosted, false)
  assert.equal((await first.promote(seed,opening(cells),'Sun')).openingPosted, true)
  assert.equal((await second.submit(attempt,seed,{ cells },1)).total, 2)
})
