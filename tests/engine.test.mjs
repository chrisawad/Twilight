import assert from 'node:assert/strict'
import test from 'node:test'
import { isSolved, conflicts, opposite, lines, VERSION } from '../src/game/board.ts'
import { generate } from '../src/game/generate.ts'
import { solutions } from '../src/game/search.ts'
import { hint, trace, nextStep } from '../src/game/deduce.ts'

// Public regression case from our own generator. Repeated lines are legal.
const reference = generate(1293)
const expected = ['212211','122112','121122','212211','211221','121122'].join('').split('').map(Number)

test('the six-given example has exactly the expected solution, including repeated lines', () => {
  assert.equal(reference.givens.filter(Boolean).length, 6)
  assert.equal(reference.edges.filter(e => e.same).length, 5)
  assert.equal(reference.edges.filter(e => !e.same).length, 3)
  assert.deepEqual(solutions(reference), [expected])
  assert.ok(isSolved(reference, expected))
  assert.ok(isSolved({givens: Array(36).fill(0), edges: []}, lines.slice(6).flatMap(line => line.map(i => expected[i]))))
})
test('deduction alone solves the example', () => {
  assert.deepEqual(trace(reference).cells, expected)
  assert.equal(trace(reference).steps.length, 30)
})
test('invalid answers, mismatched givens and runs are rejected', () => {
  for (const invalid of [null, [], expected.slice(1), expected.with(0, '1'), expected.with(1, 0), expected.with(2, 3), expected.map(opposite)]) {
    assert.equal(isSolved(reference, invalid), false)
  }
  assert.ok(conflicts(reference, expected.with(0, opposite(expected[0]))).some(c => c.message.includes('Three')))
  assert.ok(conflicts(reference, expected.with(2, opposite(expected[2]))).some(c => c.edge))
})
test('seed identity and independent search', () => {
  for (const seed of [0, 42, 0xffffffff, ...Array.from({ length: 400 }, (_, i) => i * 104729)]) {
    const p = generate(seed)
    assert.equal(p.version, VERSION)
    assert.deepEqual(generate(seed), p)
    const answers = solutions(p)
    assert.equal(answers.length, 1)
    assert.ok(isSolved(p, answers[0]))
    assert.equal(solutions({givens: Array(36).fill(0), edges: []}).length, 2)
  }
  for (const s of [NaN, '1', null, -1, 4294967296, 2.5]) assert.throws(() => generate(s))
})
test('version 1 produces fixed givens and edge clues across releases', () => {
  for (const [seed, givens, edges] of [
    [0, '200000000012201000010100000000022000', '32x33,21x27,28x34,15=16,20x26,2x8,24x30,3=4,23x29,12x13'],
    [101, '200001001002000100000010012000020000', '23=29,1x7,8=14,31x32,15x16,28=34,6=12,19=25,9x10,21x22'],
    [0xffffffff, '020000001020010000000220002001000000', '25x31,29x35,18x24,21=27,10x16,2=3,13x14,5x11,20x26,22x28'],
  ]) {
    const p = generate(seed)
    assert.equal(p.version,1)
    assert.equal(p.givens.join(''),givens)
    assert.equal(p.edges.map(e=>e.a+(e.same?'=':'x')+e.b).join(','),edges)
  }
})
test('every hint can be applied without guessing and errors are recoverable', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const p = generate(seed)
    const cells = p.givens.slice()
    for (let step = nextStep(p, cells); step; step = nextStep(p, cells)) {
      assert.equal(cells[step.index], 0)
      assert.ok(step.explanation.length && step.source.length)
      cells[step.index] = step.mark
    }
    assert.ok(isSolved(p, cells))
    const i = p.givens.indexOf(0)
    const wrong = cells.with(i, opposite(cells[i]))
    assert.equal(hint(p, wrong).index, i)
    assert.equal(hint(p, wrong).mark, cells[i])
  }
})
