import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch, click, waitBoard, stored } from './browser.mjs'

test('Pages build loads at its project URL, offers ranked play and remembers the delay', async t => {
  const base = new URL('https://chrisawad.github.io/Twilight/')
  const api = new URL(process.env.VITE_LEADERBOARD_API)
  assert.equal(api.protocol,'https:')
  assert.equal(api.hostname,'glow-balance-leaderboard.soft-fire-b77a.workers.dev')
  const root = resolve('dist/client')
  const files = (await readdir(root,{recursive:true})).map(name=>name.replaceAll('\\','/'))
  assert.ok(files.every(path=>/^(assets[\\/]|assets$|icon|apple-touch-icon|maskable|manifest|index|version|sw\.js)/.test(path)))
  const voice=files.filter(name=>/^assets\/you-win-[^/]+\.wav$/.test(name))
  assert.equal(voice.length,1)
  assert.deepEqual(await readFile(resolve(root,voice[0])),await readFile('src/assets/you-win.wav'))
  assert.ok((await readFile(resolve(root,'sw.js'),'utf8')).includes(voice[0]))
  const manifest = JSON.parse(await readFile(resolve(root,'manifest.webmanifest'),'utf8'))
  assert.equal(manifest.name,'Twilight')
  assert.equal(manifest.short_name,'Twilight')
  for (const path of [manifest.id,manifest.start_url,manifest.scope,manifest.related_applications[0].id])
    assert.equal(new URL(path,base).href,base.href)
  const ver=(await readFile(resolve(root,'version.txt'),'utf8')).trim()
  assert.ok((await readFile(resolve(root,'sw.js'),'utf8')).includes(ver))
  const browser=await launch()
  t.after(()=>browser.close())
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'})
  const errors=[]
  let requested=false
  // Fulfil requests locally. Never submit a score from the release check.
  await ctx.route('**/*',route=>{
    const r=route.request()
    const u=new URL(r.url())
    if (u.href===new URL('/available',api).href && r.method()==='POST') {
      requested=true
      return route.fulfill({headers:{'access-control-allow-origin':base.origin},json:{available:true}})
    }
    if (r.method()==='GET' && u.origin===api.origin && u.pathname==='/boards/7' && !r.headers().authorization) {
      return route.fulfill({headers:{'access-control-allow-origin':base.origin},json:{board:7,total:0,entries:[]}})
    }
    if (r.method()==='GET' && u.href.startsWith(base.href)) {
      const name=u.pathname.slice(base.pathname.length)||'index.html'
      if (files.includes(name)) return route.fulfill({path:resolve(root,name)})
    }
    errors.push(r.method()+' '+u.href)
    return route.abort()
  })
  const p=await ctx.newPage()
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(10000)
  await p.addInitScript(()=>Object.defineProperty(navigator,'share',{value:async payload=>{window.lastShare=payload}}))
  await p.goto(base.href+'#from=games-dashboard')
  assert.equal(await p.title(),'Twilight')
  assert.equal(await p.locator('meta[name=apple-mobile-web-app-title]').getAttribute('content'),'Twilight')
  assert.equal(await p.locator('meta[name=glow-balance-build]').getAttribute('content'),ver)
  assert.deepEqual(errors,[])
  await click(p,'Play Standard instead')
  assert.ok(requested)
  await waitBoard(p)
  await p.getByRole('heading',{level:1,name:'Twilight',exact:true}).waitFor()
  await click(p,'Settings')
  assert.ok(await p.getByRole('radio',{name:'1 s',exact:true}).isChecked())
  await p.getByRole('radio',{name:'0.5 s',exact:true}).check()
  const voiceSwitch=p.getByRole('switch',{name:'“You win!” voice'})
  assert.equal(await voiceSwitch.isChecked(),false)
  await voiceSwitch.check()
  assert.ok(await p.getByRole('switch',{name:'Win sound',exact:true}).isChecked())
  await click(p,'Done')
  await p.reload()
  await waitBoard(p)
  assert.equal((await stored(p,'settings')).balanceDelayMs,500)
  assert.equal((await stored(p,'settings')).winVoice,true)
  await click(p,'Share')
  const publicLink='https://twilight.chrisawad.com/'
  assert.equal(await p.getByLabel('Game link').inputValue(),publicLink)
  await p.getByRole('dialog',{name:'Share Twilight'}).waitFor()
  await click(p,'Share')
  assert.deepEqual(await p.evaluate(()=>window.lastShare),{title:'Twilight',text:'Play Twilight with me.',url:publicLink})
  await click(p,'Close')
  await p.goto(base.href+'#leaderboard=7')
  await click(p,'Challenge')
  assert.equal(await p.getByLabel('Challenge link').inputValue(),publicLink+'#leaderboard=7')
  await p.locator('.challenge-qr').waitFor()
  await click(p,'Share')
  assert.deepEqual(await p.evaluate(()=>window.lastShare),{title:'Twilight',text:'See how your time compares on Twilight.',url:publicLink+'#leaderboard=7'})
  assert.deepEqual(errors,[])
})
