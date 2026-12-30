import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bundle, serve } from './site.mjs'
import { button, capture, click, dialog, launch, monitor, savedGame, solve, stored, waitBoard, watchWinAudio } from './browser.mjs'

// Forward only the test releases' same-origin leaderboard requests to the
// already-populated disposable Docker preview. Use a new browser identity.
async function localAPI(req,res) {
  const chunks=[]
  for await (const chunk of req) chunks.push(chunk)
  const headers={}
  for (const key of ['authorization','content-type']) if(req.headers[key]) headers[key]=req.headers[key]
  const reply=await fetch('http://127.0.0.1:4193'+req.url,{
    method:req.method, headers, body:chunks.length?Buffer.concat(chunks):undefined, redirect:'error'
  })
  res.writeHead(reply.status,{'content-type':'application/json','cache-control':'no-store'})
  res.end(await reply.text())
}

test('a ranked attempt keeps its ID, board and clock across a real Worker update and a network outage', {timeout:90000},async t=>{
  const oldRelease=await bundle('rank-old',true)
  const newRelease=await bundle('rank-new',true)
  const {state,url}=await serve(t,oldRelease,localAPI)
  const browser=await launch()
  t.after(()=>browser.close())
  const p=await browser.newPage({viewport:{width:390,height:844}})
  const errors=monitor(p)
  await p.addInitScript(watchWinAudio)
  let starts=0
  p.on('request',r=>{if(r.url().endsWith('/start')) starts++})
  await p.goto(url)
  await p.getByLabel('Public name').fill('Sky')
  await click(p,'Start ranked game')
  await waitBoard(p)
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await solve(p,{steps:8})
  const live=await savedGame(p)
  assert.ok(live.ranked)
  await click(p,'Settings')
  await p.getByRole('switch',{name:'Place moons first'}).check()
  await click(p,'Done')
  const choices=await stored(p,'settings')
  state.release=newRelease
  await p.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
  await p.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting)
  assert.equal(await dialog(p).count(),0,'No unsolicited modal over live ranked play')
  await click(p,'Settings')
  await click(p,'Update available')
  await click(p,'Later')
  await solve(p,{steps:3})
  const continued=await savedGame(p)
  await click(p,'Settings')
  await click(p,'Update available')
  const loaded=p.waitForEvent('load')
  await click(p,'Update now')
  await loaded
  await waitBoard(p)
  assert.equal(await p.locator('meta[name="glow-balance-build"]').getAttribute('content'),newRelease.version)
  assert.deepEqual(await savedGame(p),continued)
  assert.deepEqual(await stored(p,'settings'),choices)
  assert.equal(starts,1)
  await p.context().setOffline(true)
  await p.reload()
  await waitBoard(p)
  assert.deepEqual(await savedGame(p),continued)
  await solve(p)
  await button(p,'Retry').waitFor()
  assert.ok(await button(p,'Retry').isDisabled())
  await p.waitForFunction(()=>window.winAudio.horns.length===8)
  const sounds=await p.evaluate(()=>window.winAudio)
  assert.equal(sounds.voices.length,0)
  assert.equal(await dialog(p).count(),0)
  await p.waitForTimeout(1100)
  await p.context().setOffline(false)
  await p.getByText('Your ranked time is on the leaderboard.').waitFor()
  const complete=await savedGame(p)
  assert.equal(complete.ranked.id,live.ranked.id)
  assert.equal(complete.ranked.localStart,live.ranked.localStart)
  assert.ok(complete.officialMs > complete.elapsedMs + 800)
  assert.equal(starts,1)
  await p.waitForTimeout(350)
  // Verification updates the in-place result without covering the board or celebrating twice.
  assert.equal(await dialog(p).count(),0)
  assert.deepEqual(await p.evaluate(()=>window.winAudio.voices),sounds.voices)
  assert.deepEqual(await p.evaluate(()=>window.winAudio.horns),sounds.horns)
  await capture(p,'ranked-verified')
  await click(p,'Standings')
  await p.locator('tr.mine').waitFor()
  assert.match(await p.locator('tr.mine').innerText(),/Sky/)
  assert.equal(await p.locator('tr.mine').count(),1)
  assert.deepEqual(errors,[])
})
