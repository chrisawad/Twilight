import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import axe from 'axe-core'
import { launch, button, click, waitBoard, dialog, savedGame, capture, monitor, solve, stored, prefix, assertResumed } from './browser.mjs'
import { bundle, serve } from './site.mjs'
import { generate } from '../src/game/generate.ts'
import { trace } from '../src/game/deduce.ts'

let browser, release
before(async()=>{ browser=await launch(); release=await bundle('screens') })
after(async()=>{ await browser?.close() })
async function open(t, options={}, init) {
  const {url}=await serve(t,release)
  const page=await browser.newPage(options)
  const errors=monitor(page)
  if (init) await page.addInitScript(init)
  t.after(async()=>{ await page.close(); assert.deepEqual(errors,[]) })
  await page.goto(url)
  await waitBoard(page)
  return page
}

test('balance check waits for the last tap, clears corrections and supports instant feedback', async t=>{
  const p = await open(t, { hasTouch:true, viewport:{width:390,height:844} })
  const puzzle = generate((await savedGame(p)).seed)
  const answer = trace(puzzle).cells
  const index = answer.findIndex((mark,i)=>mark===2 && !puzzle.givens[i])
  const rowStart = Math.floor(index/6)*6
  const tile = i=>p.locator('[data-index="'+i+'"]')
  const issues = p.locator('.error,.problem,[aria-label*="conflict"]')
  const clock = p.clock
  const time = Date.now()
  await clock.install({ time:new Date(time) })
  await clock.pauseAt(new Date(time+1000))
  for (let i=rowStart; i<rowStart+6; i++) {
    if (i!==index && !puzzle.givens[i]) await tile(i).press(answer[i]===1?'s':'m')
  }
  await clock.runFor(510)
  await tile(index).tap()
  assert.equal(await tile(index).getAttribute('data-value'),'1')
  assert.equal((await savedGame(p)).cells[index],1)
  await clock.runFor(420)
  assert.equal(await issues.count(),0)
  await tile(index).tap()
  assert.equal(await tile(index).getAttribute('data-value'),'2')
  await clock.runFor(420)
  assert.equal(await issues.count(),0)
  assert.equal(await p.locator('.line-glow').count(),0)
  await clock.runFor(100)
  await tile(index).locator('.line-glow').waitFor()
  assert.equal(await issues.count(),0)

  await tile(index).press('s')
  await clock.runFor(450)
  assert.equal(await issues.count(),0)
  await clock.runFor(60)
  await tile(index).and(p.locator('.error')).waitFor()
  assert.match(await tile(index).getAttribute('aria-label'),/conflict/)
  await tile(index).press('m')
  assert.equal(await issues.count(),0)
  await clock.resume()
  await click(p,'Settings')
  assert.ok(await p.getByRole('radio',{name:'0.5 s',exact:true}).isChecked())
  await capture(p,'delay-phone')
  await p.getByRole('radio',{name:'Instant'}).check()
  await click(p,'Done')
  assert.equal((await stored(p,'settings')).balanceDelayMs,0)
  await p.reload()
  await waitBoard(p)
  await tile(index).press('s')
  assert.ok(await issues.count()>0)
})

test('a long balance delay persists and never delays a win or penalizes the timer', async t=>{
  const p = await open(t,{viewport:{width:1280,height:830}},()=>{
    if(!localStorage.getItem('glow-balance.v1.settings'))
      localStorage.setItem('glow-balance.v1.settings',JSON.stringify({theme:'dawn',balanceDelayMs:-1}))
  })
  await click(p,'Settings')
  assert.ok(await p.getByRole('radio',{name:'0.5 s',exact:true}).isChecked())
  assert.ok(await p.getByRole('radio',{name:'Dawn'}).isChecked())
  await p.getByRole('radio',{name:'2 s',exact:true}).check()
  await click(p,'Done')
  await p.reload()
  await waitBoard(p)
  assert.equal((await stored(p,'settings')).balanceDelayMs,2000)
  const proof=await solve(p,{skip:1})
  const {index,mark}=proof.steps.at(-1)
  const last=p.locator('[data-index="'+index+'"]')
  const time=Date.now()
  await p.clock.install({time:new Date(time)})
  await p.clock.pauseAt(new Date(time+1000))
  await last.press(mark===1?'m':'s')
  await p.clock.runFor(1500)
  assert.equal(await p.locator('.problem,.cell.error').count(),0)
  const pending=await savedGame(p)
  assert.equal(pending.finished,false)
  await last.press(mark===1?'s':'m')
  const win=await savedGame(p)
  assert.ok(win.finished)
  assert.equal(win.elapsedMs,pending.elapsedMs + time+2500-pending.activeSince)
  assert.ok(await p.locator('.victory').isVisible())
  await p.clock.runFor(2200)
  assert.equal(await p.locator('.problem,.cell.error').count(),0)
  assert.equal((await savedGame(p)).elapsedMs,win.elapsedMs)
})

test('touch, keyboard, lock safety, conflict feedback, undo, pause, hints and reset survive a reload',async t=>{
  const page=await open(t,{hasTouch:true,isMobile:true,viewport:{width:390,height:844}, reducedMotion:'reduce'})
  const game=await savedGame(page)
  const puzzle=generate(game.seed)
  const given=puzzle.givens.findIndex(Boolean)
  const empty=puzzle.givens.indexOf(0)
  const tile=i=>page.locator('[data-index="'+i+'"]')
  const lock=await tile(given).boundingBox()
  await page.touchscreen.tap(lock.x+lock.width/2,lock.y+lock.height/2)
  await tile(given).press('Delete')
  assert.deepEqual((await savedGame(page)),game)
  for (const mark of [1,2,0]) {
    await tile(empty).tap()
    assert.equal((await savedGame(page)).cells[empty],mark)
  }
  await page.keyboard.press('Control+z')
  assert.equal((await savedGame(page)).cells[empty],2)
  await click(page,'Undo')
  assert.equal((await savedGame(page)).cells[empty],1)
  await tile(empty).press('m')
  assert.equal((await savedGame(page)).cells[empty],2)
  await tile(empty).press('Delete')
  await tile(0).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.index),'7')
  const {a,b,same}=puzzle.edges[0]
  const source=puzzle.givens[b]?b:a
  const index=source===a?b:a
  const known=puzzle.givens[source]||1
  if (!puzzle.givens[source]) await tile(source).press('s')
  await tile(index).press((same?3-known:known)===1?'s':'m')
  await page.locator('.clue.error').waitFor()
  await page.locator('.problem').waitFor()
  await capture(page,'conflict')
  await click(page,'Settings')
  for (const flag of ['Show rule conflicts','Highlight row and column','Place moons first','Win confetti','Win sound']) {
    await page.getByRole('switch',{name:flag}).click()
  }
  await page.getByText('Right',{exact:true}).click()
  await click(page,'Done')
  assert.equal(await page.locator('.cell.error').count(),0)
  const before=await savedGame(page)
  await page.reload()
  await waitBoard(page)
  const restored=await savedGame(page)
  assertResumed(before,restored)
  assert.deepEqual(await stored(page,'settings'),{balanceDelayMs:500,side:'right',conflicts:false,highlight:true,reverse:true,sound:false,confetti:false,first:true,theme:'night'})
  await click(page,'Reset')
  await click(page,'Reset puzzle')
  const cleared=await savedGame(page)
  assert.equal(cleared.activeSince,restored.activeSince)
  assert.deepEqual(cleared.cells,puzzle.givens)
  await tile(empty).tap()
  assert.equal((await savedGame(page)).cells[empty],2)
  await tile(empty).focus()
  assert.equal(await page.locator('.lit').count(),11)
  await click(page,/Pause game/)
  assert.equal((await savedGame(page)).activeSince,null)
  await page.reload()
  await button(page,'Resume').waitFor()
  await click(page,'Resume')
  await click(page,'Hint')
  await click(page,'Cancel')
  assert.notEqual((await savedGame(page)).openingSkipped,'hint')
  await click(page,'Hint')
  await click(page,'Show hint')
  await page.locator('.target').waitFor()
  const target=Number(await page.locator('.target').getAttribute('data-index'))
  await click(page,/Place (moon|sun)/)
  assert.equal((await savedGame(page)).cells[target],trace(puzzle).cells[target])
  assert.equal((await savedGame(page)).openingSkipped,'hint')
  await solve(page)
  await page.locator('.victory').waitFor()
  assert.equal(await page.locator('canvas.fireworks').count(),0)
  await click(page,'Next puzzle')
  await page.getByRole('heading',{name:'Puzzle 2'}).waitFor()
  assert.notEqual((await savedGame(page)).seed,game.seed)
})

async function layout(page) {
  return page.evaluate(()=>{
    const {innerWidth:w,innerHeight:h}=window
    const problem=[]
    if (document.documentElement.scrollWidth>w) problem.push('wide '+document.documentElement.scrollWidth)
    const nodes=[...document.querySelectorAll('.bar button,.brand,.actions button,.board-head button,.frame,.board-head h2')]
      .filter(e=>getComputedStyle(e).display!=='none')
    for (let i=0;i<nodes.length;i++) {
      const e=nodes[i], r=e.getBoundingClientRect(), name=e.getAttribute('aria-label')||e.innerText||e.className
      if (r.right>w+.5 || r.left<-.5 || r.top<-.5 || r.bottom>h+.5) problem.push(name+' outside '+[r.x,r.y,r.width,r.height].map(Math.round))
      if (e.scrollWidth>e.clientWidth+1) problem.push(name+' overflow '+(e.scrollWidth-e.clientWidth))
      for (const other of nodes.slice(0,i)) {
        const o=other.getBoundingClientRect()
        if (r.left<o.right-1&&o.left<r.right-1&&r.top<o.bottom-1&&o.top<r.bottom-1) problem.push(name+' overlaps '+other.className)
      }
    }
    const tile=document.querySelector('.cell').getBoundingClientRect()
    if (Math.abs(tile.width-tile.height)>1) problem.push('non-square')
    const visible=document.querySelector('.frame').getBoundingClientRect()
    const actions=document.querySelector('.actions').getBoundingClientRect()
    const side=actions.left > visible.right ? 'left' : visible.left > actions.right ? 'right' : 'under'
    return {problem,tile:Math.round(tile.width),side}
  })
}

test('controls and square grid fit small phones, tablets, desktop and short landscape screens',{timeout:90000},async t=>{
  const p=await open(t,{reducedMotion:'reduce'})
  await button(p,'Install').waitFor()
  const problems={}
  for (const [w,h] of [[320,568],[360,640],[375,667],[390,844],[412,915],[428,926],[480,800],[600,900],[768,1024],[820,1180],
    [480,320],[540,360],[568,320],[600,320],[640,360],[667,375],[712,372],[740,360],[812,375],[844,390],[915,412],[932,430],
    [800,600],[850,680],[851,691],[900,700],[1024,600],[1024,768],[1180,820],[1280,720],[1280,800],[1366,768],[1440,900],[1920,1080]]) {
    await p.setViewportSize({width:w,height:h})
    await p.evaluate(()=>window.scrollTo(0,0))
    const {problem,side,tile}=await layout(p)
    if (tile<35) problem.push('small tiles '+tile)
    if (w>h && h<=690 && side!=='left') problem.push('side '+side)
    if (problem.length) problems[w+'x'+h]=problem
  }
  await click(p,'Settings')
  await p.getByText('Right',{exact:true}).click()
  await p.getByText('Dawn',{exact:true}).click()
  await click(p,'Done')
  await p.setViewportSize({width:568,height:320})
  assert.equal((await layout(p)).side,'right')
  await capture(p,'landscape-right')
  await click(p,'Hint')
  await click(p,'Show hint')
  await p.locator('.tip').waitFor()
  const hintLayout=await layout(p)
  if (hintLayout.problem.length) problems['568x320 hint']=hintLayout.problem
  await capture(p,'landscape-hint')
  for(const [width,height] of [[1280,900],[1024,768],[390,844],[768,1024],[320,568]]) {
    await p.setViewportSize({width,height})
    await p.evaluate(()=>document.querySelector('.tip').scrollIntoView({block:'nearest'}))
    const loc=await p.locator('.tip').boundingBox()
    assert.ok(loc.width>=Math.min(270,width-32),'Narrow hint at '+width+' × '+height)
    assert.ok(loc.y>=0 && loc.y+loc.height<=height+.5,'Clipped hint at '+width+' × '+height)
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
  }
  assert.deepEqual(problems,{})
})

test('accessibility scan of play, help, settings, controls and a win with reduced motion', {timeout:90000},async t=>{
  const p=await open(t,{reducedMotion:'reduce'})
  await p.addScriptTag({content:axe.source})
  const issues={}
  async function check(name) {
    const violations=await p.evaluate(async()=>(await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>[n.target,n.failureSummary])]))
    if (violations.length) issues[name]=violations
  }
  await check('board')
  await click(p,'How to play')
  await check('rules')
  await capture(p,'rules')
  const prior=await savedGame(p)
  await click(p,'Moon')
  await p.getByText('Try the other symbol.').waitFor()
  await click(p,'Sun')
  await click(p,'Next example')
  await click(p,'Moon')
  await click(p,'Next example')
  await click(p,'Moon')
  await button(p,'Practice again').waitFor()
  assert.deepEqual(await savedGame(p),prior)
  await check('practice')
  await p.keyboard.press('Escape')
  await click(p,'Settings')
  await capture(p,'preferences')
  await check('settings')
  await click(p,'Done')
  await click(p,/Game modes/)
  await check('modes')
  await click(p,'Close')
  await click(p,'Share')
  await check('share')
  await click(p,'Close')
  await solve(p)
  await p.locator('.victory').waitFor()
  assert.equal(await p.locator('.fireworks').count(),0)
  await check('victory')
  assert.deepEqual(issues,{})
})

test('storage disabled, malformed save and Worker fallback do not prevent play',async t=>{
  const p=await open(t,{reducedMotion:'reduce'},()=>{
    Object.defineProperty(window,'Worker',{value:class {constructor(){throw Error('Worker refused')}}})
    localStorage.setItem('glow-balance.v1.standard','{"seed":2,"finished":true}')
  })
  assert.equal((await savedGame(p)).finished,false)
  await p.evaluate(k=>localStorage.setItem(k,'{bad'),prefix+'standard')
  await p.reload()
  await waitBoard(p)
  await p.evaluate(()=>Object.defineProperty(Storage.prototype,'setItem',{value:()=>{throw Error('Storage full')}}))
  await p.locator('.cell:not(.given)').first().click()
  await p.getByRole('alert').filter({hasText:'Progress'}).waitFor()
  assert.ok(await button(p,'Undo').isEnabled())
})

test('win effects respect both switches and never replay on reload or result review', {timeout:45000},async t=>{
  const p=await open(t,{viewport:{width:1280,height:800}},()=>{
    window.effectStarts = 0
    const original = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function() {
      window.effectStarts++
      return original.call(this)
    }
  })
  await solve(p)
  await p.locator('canvas.fireworks').waitFor()
  await p.waitForFunction(()=>window.effectStarts>0)
  const count=await p.evaluate(()=>window.effectStarts)
  await p.waitForTimeout(880)
  assert.ok(await p.locator('.fireworks').evaluate(c=>{
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    return data.some(v=>v>0)
  }))
  await capture(p,'win-effects')
  await click(p,'Close')
  await click(p,/Solved! View results/)
  assert.equal(await p.locator('canvas.fireworks').count(),0)
  assert.equal(await p.evaluate(()=>window.effectStarts),count)
  await click(p,'Next puzzle')
  await p.getByRole('heading',{name:'Puzzle 2'}).waitFor()
  await click(p,'Settings')
  await p.getByRole('switch',{name:'Win sound'}).uncheck()
  await p.getByRole('switch',{name:'Win confetti'}).uncheck()
  await click(p,'Done')
  await p.reload()
  await waitBoard(p)
  await solve(p)
  await p.locator('.victory').waitFor()
  assert.equal(await p.locator('.fireworks').count(),0)
  assert.equal(await p.evaluate(()=>window.effectStarts),0)
  await p.reload()
  await waitBoard(p)
  assert.equal(await p.locator('.fireworks').count(),0)
  assert.equal((await savedGame(p)).finished,true)
  assert.equal(await p.evaluate(()=>window.effectStarts),0)
})
