import test from 'node:test'
import assert from 'node:assert/strict'
import { assist, clear, elapsed, move, newGame, pause, restore, resume, snapshot, suspend, undo } from '../src/game/session.ts'
import { generate } from '../src/game/generate.ts'
import { trace } from '../src/game/deduce.ts'

const puzzle = generate(101)
const solved = trace(puzzle).cells
const open = puzzle.givens.indexOf(0)
const given = puzzle.givens.findIndex(Boolean)
const ranked = { board: 7, id: 'a'.repeat(64), localStart: 10000, version: puzzle.version }
function finalMove(mode, elapsedMs = 0) {
  const g = newGame(puzzle, 1, mode)
  const activeSince = mode === 'standard' ? 10000 : null
  return move({ ...g, cells: solved.with(open,0), elapsedMs, activeSince }, open, solved[open], 40000)
}
test('the last move includes the live interval before the clock freezes', () => {
  for (const [mode,banked,expected] of [['standard',0,30000],['standard',5000,35000],[ranked,0,30000]]) {
    const g = finalMove(mode, banked)
    assert.ok(g.finished)
    assert.equal(g.elapsedMs,expected)
    assert.equal(elapsed(g,90000),expected)
    assert.equal(g.activeSince,null)
  }
})
test('pause banks only the active portion of Standard', () => {
  const start = move(newGame(puzzle,1,'standard'),open,2,1000)
  const paused = pause(start,6000)
  assert.equal(elapsed(paused,10000),5000)
  assert.equal(elapsed(resume(paused,10000),40000),35000)
  assert.equal(elapsed(clear(start),40000),39000)
  assert.equal(elapsed(resume(suspend(start,6000),60000),90000),35000)
})
test('givens and the original ranked clock survive saves, reset, undo and hint', () => {
  const initial = newGame(puzzle,1,ranked)
  assert.equal(move(initial,given,0),initial)
  const started = move(initial,open,1)
  assert.deepEqual(undo(started).cells,initial.cells)
  const reset = clear(started)
  assert.equal(reset.ranked,ranked)
  assert.equal(pause(reset,20000),reset)
  assert.equal(suspend(reset,20000),reset)
  const saved = snapshot(assist(reset))
  assert.equal(saved.rankedForfeit,'hint')
  assert.equal(elapsed(restore(puzzle,saved,'ranked'),40000),30000)
  assert.equal(restore(puzzle,saved,'standard'),undefined)
  assert.equal(restore(puzzle,{...saved,cells:saved.cells.with(given,0)},'ranked'),undefined)
  assert.equal(restore(puzzle,{...saved,finished:true},'ranked'),undefined)
  assert.equal(restore(puzzle,{...saved,moves:[{index:given,previous:0}]},'ranked'),undefined)
})
