import assert from 'node:assert/strict'
import { networkInterfaces } from 'node:os'
import { launch, button, capture, click, dialog, savedGame, solve, waitBoard } from './browser.mjs'

const origin = 'http://localhost:4192'
const browser = await launch()
const errors = []
try {
  const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  page.on('pageerror',error=>errors.push(error.message))
  // A fresh browser identity. Only read-only queue checks can leave this page.
  await page.route('**/api/leaderboard/**',async route=>{
    const req=route.request()
    if (req.method()==='GET' || req.url().endsWith('/available')) return route.continue()
    errors.push('Attempted a write in the clean preview')
    await route.abort()
  })
  const reply = await page.goto(origin)
  assert.equal(reply.status(),200)
  await page.waitForFunction(()=>!!document.querySelector('.cell,dialog[open]'))
  if (await dialog(page).isVisible()) await click(page,'Play Standard instead')
  await waitBoard(page)
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await button(page,'Install').waitFor()
  const version=await page.locator('meta[name="glow-balance-build"]').getAttribute('content')
  for (const host of ['localhost',...Object.entries(networkInterfaces()).filter(([name])=>name==='Wi-Fi').flatMap(([,entries])=>entries.filter(e=>e.family==='IPv4' && !e.internal).map(e=>e.address))]) {
    const hostURL='http://'+host+':4192'
    const r=await fetch(hostURL+'/version.txt')
    assert.equal(r.status,200)
    assert.equal((await r.text()).trim(),version)
    const board=await fetch(hostURL+'/api/leaderboard/boards/1')
    assert.ok([200,404].includes(board.status))
    const data=await board.json()
    console.log(hostURL,version, data.code ?? 'Board available')
  }
  for(const path of ['/screenshots/original/rules.png','/screenshots/original/example.png','/tests/engine.test.mjs','/leaderboard/worker.ts']) {
    assert.equal((await fetch(origin+path)).status,404)
  }
  await capture(page,'preview-fresh')
  await solve(page,{steps:12,keyboard:false})
  await page.waitForTimeout(350)
  const before=await savedGame(page)
  assert.ok(!before.finished)
  await capture(page,'preview-desktop')
  for (const [width,height,name] of [[390,844,'phone'],[768,1024,'tablet'],[844,390,'landscape'],[320,568,'small']]) {
    await page.setViewportSize({width,height})
    await page.evaluate(()=>window.scrollTo(0,0))
    await page.waitForTimeout(125)
    await capture(page,'preview-'+name)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  }
  await page.setViewportSize({width:1280,height:900})
  await click(page,'Settings')
  await capture(page,'preview-settings')
  await page.getByText('Dawn',{exact:true}).click()
  await page.getByText('Right',{exact:true}).click()
  await click(page,'Done')
  await capture(page,'preview-dawn')
  await click(page,'Hint')
  await click(page,'Show hint')
  await capture(page,'preview-hint')
  await page.setViewportSize({width:568,height:320})
  await page.waitForTimeout(100)
  await capture(page,'preview-short')
  await page.setViewportSize({width:1280,height:900})
  await click(page,'Dismiss hint')
  await click(page,'How to play')
  await capture(page,'preview-help')
  await click(page,'Close')
  await page.context().setOffline(true)
  await page.reload()
  await waitBoard(page)
  const after=await savedGame(page)
  assert.equal(after.seed,before.seed)
  assert.deepEqual(after.cells,before.cells)
  assert.equal(after.openingSkipped,'hint')
  assert.deepEqual(errors,[])
  console.log('Production bundle served locally, private files excluded, offline recovery verified.')
} finally { await browser.close() }
