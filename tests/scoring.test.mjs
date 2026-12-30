import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { applyLeaderboardAction } from '@chrisawad/leaderboard'
import { scoring } from '../src/leaderboard/client.ts'
import { assist, clear, move, newGame, restore, snapshot } from '../src/game/session.ts'
import { generate } from '../src/game/generate.ts'
import { trace } from '../src/game/deduce.ts'

function storage(t) {
  const hold = new Map()
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>hold.get(k)??null,setItem:(k,v)=>hold.set(k,String(v)),removeItem:k=>hold.delete(k)
  }})
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage})
}

test('reviewed dependency SHA, lockfiles, and the shared D1 schema agree',()=>{
  const expected='github:chrisawad/Queens#82aec5c8240d3872f0d31de8b3ae8fd65a8d23a9&path:/src/leaderboard'
  for(const prefix of ['','leaderboard/']) {
    const pkg=JSON.parse(readFileSync(prefix+'package.json','utf8'))
    assert.equal(pkg.dependencies['@chrisawad/leaderboard'],expected)
    assert.ok(readFileSync(prefix+'pnpm-lock.yaml','utf8').includes('specifier: '+expected))
  }
  const normalized=path=>readFileSync(path,'utf8').replaceAll('\r','').trim()
  assert.equal(normalized('leaderboard/migrations/0001_leaderboard.sql'),normalized('node_modules/@chrisawad/leaderboard/schema.sql'))
})

test('opening eligibility follows the first persisted run, reset keeps time, replays and hints cannot post',t=>{
  storage(t)
  const p=generate(0xffffffff)
  const path=trace(p).steps
  const start=newGame(p,2,'standard')
  const reset=clear(move(start,path[0].index,path[0].mark,1000))
  const reload=restore(p,snapshot(reset),'standard')
  const win=path.reduce((g,s)=>move(g,s.index,s.mark,5000),reload)
  assert.equal(win.elapsedMs,4000)
  const solve=scoring.openingSolve(win,()=>({cells:win.cells}))
  assert.equal(solve.elapsedMs,4000)
  assert.equal(solve.hintsUsed,false)
  const confirmed=applyLeaderboardAction(win,{type:'promoted',board:1,opening:true,elapsedMs:1},false)
  assert.ok(confirmed.openingHandled)
  assert.equal(scoring.eligibleOpening(confirmed),false)
  assert.equal(newGame(p,3,'standard').openingSkipped,'replay')
  const replay=newGame(p,1,'replay')
  assert.equal(scoring.scoreStatus({...replay,finished:true},true,()=> 'Name').autoPromote,false)
  const hinted=assist(reload)
  scoring.saveSkippedOpening(hinted)
  assert.equal(scoring.eligibleOpening(win),false)
  assert.equal(scoring.openingSkipReason(win),'hint')
  assert.equal(scoring.scoreStatus({...hinted,finished:true},false,()=> 'Name').canPostOpening,false)
  assert.equal(scoring.scoreStatus({...hinted,finished:true},false,()=> 'Name').autoPromote,true)
})
