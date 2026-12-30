import assert from 'node:assert/strict'
import { generate } from '../src/game/generate.ts'
import { solutions } from '../src/game/search.ts'
import { trace } from '../src/game/deduce.ts'
import { isSolved, lines } from '../src/game/board.ts'
import { gridIndex } from './grid-index.mjs'

const oracle = gridIndex()
const count = Number(process.argv[2] ?? 10000)
const seen = new Set()
const layouts = new Set()
const answers = new Set()
const timings = []
const steps = {}
const givens = {}
const clues = {}
const types = { across: 0, down: 0, equal: 0, opposite: 0 }
const positions = Array(36).fill(0)
const start = performance.now()
for (let i = 0; i < count; i++) {
  const seed = Math.imul(i, 2654435761) >>> 0
  const before = performance.now()
  const p = generate(seed)
  timings.push(performance.now() - before)
  assert.deepEqual(generate(seed), p)
  const proof = trace(p)
  assert.ok(proof.complete, 'Deduction failed for ' + seed)
  const result = solutions(p, 2)
  assert.equal(result.length, 1, 'Nonunique ' + seed)
  const [answer] = result
  assert.equal(oracle.matches(p),oracle.exact(answer),'Independent enumeration failed for ' + seed)
  assert.deepEqual(answer, proof.cells)
  assert.ok(isSolved(p, answer))
  for (const line of lines) {
    const row = line.map(j => answer[j]).join('')
    assert.equal(row.replaceAll('2', '').length, 3)
    assert.doesNotMatch(row, /111|222/)
  }
  assert.equal(p.givens.length, 36)
  const givenCount = p.givens.filter(Boolean).length
  assert.equal(proof.steps.length, 36 - givenCount)
  for (const step of proof.steps) steps[step.reason] = (steps[step.reason] ?? 0) + 1
  givens[givenCount] = (givens[givenCount] ?? 0) + 1
  clues[p.edges.length] = (clues[p.edges.length] ?? 0) + 1
  p.givens.forEach((v, j) => { if (v) { positions[j]++; assert.equal(v, answer[j]) } })
  const used = new Set()
  for (const {a, b, same} of p.edges) {
    assert.ok(a >= 0 && b < 36 && (b - a === 6 || b - a === 1 && a % 6 !== 5))
    assert.equal(same, answer[a] === answer[b])
    assert.ok(!used.has(a) && !used.has(b))
    assert.ok(!(p.givens[a] && p.givens[b]))
    used.add(a)
    used.add(b)
    types[same ? 'equal' : 'opposite']++
    types[b - a === 1 ? 'across' : 'down']++
  }
  const layout = p.givens.map(Number).join('')
  layouts.add(layout)
  answers.add(answer.join(''))
  seen.add(layout + ':' + p.edges.map(e => e.a + ',' + e.b + ',' + Number(e.same)).sort().join(':'))
}
timings.sort((a,b) => a - b)
console.log(JSON.stringify({count, universe: oracle.total, uniquePuzzles: seen.size, distinctLayouts: layouts.size, distinctSolutions: answers.size,
  givens, clues, types, steps, givenFrequency: [Math.min(...positions), Math.max(...positions)],
  ms: {median: timings[Math.floor(count / 2)], p95: timings[Math.floor(count * .95)], p99: timings[Math.floor(count * .99)], max: timings.at(-1)},
  totalCheckSeconds: (performance.now()-start)/1000 }, null, 2))
assert.ok(seen.size >= count * .999)
assert.ok(layouts.size >= count * .98)
