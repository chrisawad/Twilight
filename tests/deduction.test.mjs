import test from 'node:test'
import assert from 'node:assert/strict'
import { generate } from '../src/game/generate.ts'
import { isSolved, lines } from '../src/game/board.ts'
import { hint, trace } from '../src/game/deduce.ts'

// A human step must follow from one visible line, with no knowledge of the
// puzzle's unique answer. Check all balanced permutations of that line.
const patterns = Array.from({length:64},(_,n)=>n.toString(2).padStart(6,'0'))
  .filter(bits=>!bits.match(/111|000/) && bits.split('1').length===4)
  .map(bits=>Array.from(bits,c=>c==='1'?1:2))

test('every step follows from all legal local completions of at least one crossing line',()=>{
  const kinds=new Set()
  for(let seed=0;seed<2500;seed++) {
    const puzzle=generate(seed)
    const slots=lines.map(line=>({
      line,
      edges:puzzle.edges.filter(e=>line.includes(e.a) && line.includes(e.b))
        .map(e=>({i:line.indexOf(e.a),j:line.indexOf(e.b),same:e.same})),
    }))
    const cells=puzzle.givens.slice()
    for(const step of trace(puzzle).steps) {
      const forced=slots.some(({line,edges})=>{
        const index=line.indexOf(step.index)
        if(index<0) return false
        const possible=patterns.filter(pattern=>line.every((cell,i)=>!cells[cell]||cells[cell]===pattern[i]) &&
          edges.every(e=>(pattern[e.i]===pattern[e.j])===e.same))
        return possible.length>0 && possible.every(pattern=>pattern[index]===step.mark)
      })
      assert.ok(forced,'Unjustified step for seed '+seed+' at '+step.index)
      kinds.add(step.reason)
      cells[step.index]=step.mark
    }
    assert.ok(isSolved(puzzle,cells))
  }
  assert.deepEqual([...kinds].sort(),['balance','gap','link','linkedPair','pair','reserve'])
})

test('hinting through arbitrary mistaken entries always repairs them and ends with the real solution',()=>{
  for(let seed=0;seed<1000;seed++) {
    const puzzle=generate(seed)
    const answer=trace(puzzle).cells
    let state=seed
    const cells=puzzle.givens.map(v=>{
      state=(Math.imul(state,1664525)+1013904223)>>>0
      return v || state%3
    })
    for(let n=0;n<36;n++) {
      const step=hint(puzzle,cells)
      if(!step) break
      assert.equal(puzzle.givens[step.index],0)
      assert.notEqual(cells[step.index],step.mark)
      assert.equal(step.mark,answer[step.index])
      cells[step.index]=step.mark
    }
    assert.deepEqual(cells,answer)
  }
})
