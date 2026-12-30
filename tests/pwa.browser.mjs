import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bundle, serve, base } from './site.mjs'
import { launch, capture, click, button, dialog, monitor, savedGame, solve, stored, waitBoard, assertResumed } from './browser.mjs'

const version = page=>page.locator('meta[name="glow-balance-build"]').getAttribute('content')
const ready = async page=>{
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
}
async function apply(page, release) {
  const reloaded=page.waitForEvent('load')
  await click(page,'Update now')
  await reloaded
  await waitBoard(page)
  assert.equal(await version(page),release.version)
}

test('real version switch, deferred update, offline reload, complete cache and safe activation', {timeout:90000},async t=>{
  const a=await bundle('first')
  const b=await bundle('second')
  const c=await bundle('third')
  assert.notEqual(a.version,b.version)
  const {state,url}=await serve(t,a)
  const browser=await launch()
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:390,height:844}})
  const errors=monitor(page)
  await page.goto(url)
  await waitBoard(page)
  await ready(page)
  assert.equal(await version(page),a.version)
  assert.equal(await dialog(page).count(),0)
  const manifest=await (await fetch(url+'manifest.webmanifest')).json()
  assert.equal(manifest.name,'Twilight')
  assert.equal(manifest.short_name,'Twilight')
  assert.equal(manifest.id,base)
  assert.equal(manifest.related_applications[0].id,base)
  assert.equal(new URL(manifest.start_url,url).href,url)
  assert.equal(new URL(manifest.scope,url).href,url)
  const keys=await page.evaluate(async()=>{const k=await caches.keys();return (await (await caches.open(k[0])).keys()).map(x=>x.url)})
  assert.ok(keys.includes(url))
  assert.equal(keys.filter(x=>x.endsWith('.woff2')).length,2)
  assert.ok(keys.some(x=>x.includes('generator.worker')))
  assert.equal(keys.filter(x=>x.includes('/you-win-') && x.endsWith('.wav')).length,1)
  assert.ok(keys.every(x=>x.startsWith(url) && !x.includes('/original/') && !x.includes('/api/')))
  for(const icon of manifest.icons) assert.ok(keys.includes(url+icon.src))
  await click(page,'Settings')
  await page.getByText('Dawn',{exact:true}).click()
  await page.getByRole('switch',{name:'“You win!” voice'}).check()
  await page.getByRole('radio',{name:'0.5 s',exact:true}).check()
  await page.getByRole('switch',{name:'Win sound'}).uncheck()
  await page.getByRole('switch',{name:'Play leaderboard first'}).uncheck()
  await click(page,'Done')
  await solve(page,{steps:5})
  const g=await savedGame(page)
  assert.ok(g.activeSince)
  const prefs=await stored(page,'settings')
  state.release=b
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
  await button(page,'Later').waitFor({timeout:15000})
  await capture(page,'update')
  await click(page,'Later')
  assert.equal(await version(page),a.version)
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await solve(page,{steps:4})
  const later=await savedGame(page)
  assert.equal(later.moves.length,9)
  assert.equal(await dialog(page).count(),0)
  await click(page,'Settings')
  await click(page,'Update available')
  await apply(page,b)
  assert.deepEqual(await stored(page,'settings'),prefs)
  assertResumed(later,await savedGame(page))
  assert.equal(await page.locator('.app.dawn').count(),1)
  await ready(page)
  const cachesAfter=await page.evaluate(()=>caches.keys())
  assert.equal(cachesAfter.length,1)
  assert.ok(cachesAfter[0].endsWith(b.version))

  // A partial rollout must leave the active shell and its assets usable.
  state.release=c
  state.missing='/assets/third/'
  const failed = await page.evaluate(async()=>{
    const r=await navigator.serviceWorker.ready
    const event = new Promise(resolve=>r.addEventListener('updatefound',()=>{
      const worker=r.installing
      worker.addEventListener('statechange',()=>{ if(['installed','redundant'].includes(worker.state)) resolve(worker.state) })
    },{once:true}))
    await r.update()
    return event
  })
  assert.equal(failed,'redundant')
  assert.equal(await dialog(page).count(),0)
  await page.context().setOffline(true)
  await page.reload()
  await waitBoard(page)
  assertResumed(later,await savedGame(page))
  assert.equal(await version(page),b.version)
  await click(page,'New puzzle')
  await dialog(page).getByRole('button',{name:'New puzzle'}).click()
  await page.getByRole('heading',{name:'Puzzle 2'}).waitFor()
  assert.notEqual((await savedGame(page)).seed,later.seed)
  await solve(page)
  await page.locator('.victory').waitFor()
  // An update discovered on the solved board remains available without covering it.
  state.missing=''
  await page.context().setOffline(false)
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
  await page.locator('.update-dot').waitFor({timeout:15000})
  assert.equal(await dialog(page).count(),0)
  await click(page,'Next puzzle')
  await button(page,'Later').waitFor()
  await click(page,'Later')
  await page.getByRole('heading',{name:'Puzzle 3'}).waitFor()
  assert.deepEqual(errors,[])
  t.diagnostic('Verified '+a.version+' → '+b.version+' and rejected incomplete '+c.version)
})

test('install controls respect standalone, installed-app listing, manual instructions and browser events', {timeout:60000},async t=>{
  const {url}=await serve(t,await bundle('install'))
  const browser=await launch()
  t.after(()=>browser.close())
  const p=await browser.newPage()
  const errors=monitor(p)
  await p.addInitScript(()=>{
    window.listed=true
    Object.defineProperty(navigator,'getInstalledRelatedApps',{value:async()=>window.listed ?
      [{platform:'webapp',id:new URL('./',location.href).href}] : [{platform:'webapp',id:location.origin+'/AnotherGame/'}]})
    Object.defineProperty(navigator,'install',{value:undefined,configurable:true})
    window.dispatchInstall=accepted=>{
      const event=new Event('beforeinstallprompt',{cancelable:true})
      event.prompt=async()=>{window.requested=true}
      event.userChoice=Promise.resolve({outcome:accepted?'accepted':'dismissed'})
      window.dispatchEvent(event)
    }
  })
  await p.goto(url)
  await waitBoard(p)
  await ready(p)
  await p.evaluate(()=>window.dispatchInstall(false))
  assert.equal(await button(p,'Install').count(),0)
  await p.evaluate(()=>{window.listed=false;window.dispatchEvent(new Event('focus'))})
  await click(p,'Install')
  await p.evaluate(()=>window.dispatchInstall(false))
  await dialog(p).getByRole('button',{name:'Install app'}).click()
  await p.getByText(/Installation canceled/).waitFor()
  assert.equal(await p.evaluate(()=>window.requested),true)
  await p.evaluate(()=>window.dispatchInstall(true))
  await dialog(p).getByRole('button',{name:'Install app'}).click()
  await dialog(p).waitFor({state:'hidden'})
  assert.equal(await button(p,'Install').count(),0)
  await p.reload()
  await waitBoard(p)
  await p.evaluate(()=>{window.listed=false;window.dispatchEvent(new Event('focus'))})
  await button(p,'Install').waitFor()
  await p.evaluate(()=>window.dispatchEvent(new Event('appinstalled')))
  await button(p,'Install').waitFor({state:'hidden'})
  const standalone=await browser.newPage()
  await standalone.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}))
  await standalone.goto(url)
  await waitBoard(standalone)
  await standalone.waitForTimeout(850)
  assert.equal(await button(standalone,'Install').count(),0)
  const ios=await browser.newPage({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', viewport:{width:375,height:812},serviceWorkers:'block'})
  await ios.addInitScript(()=>Object.defineProperty(navigator,'install',{value:undefined}))
  await ios.goto(url)
  await waitBoard(ios)
  await click(ios,'Install')
  await ios.getByRole('dialog',{name:'Install Twilight'}).waitFor()
  await ios.getByText('Add to Home Screen',{exact:true}).waitFor()
  await capture(ios,'manual-install')
  assert.deepEqual(errors,[])
})

test('version checks survive blocked service workers and a rolled-back shell', {timeout:60000},async t=>{
  const a = await bundle('baseline')
  const b = await bundle('rollout')
  const {state,url}=await serve(t,a)
  const browser=await launch()
  t.after(()=>browser.close())
  const p=await browser.newPage()
  await p.goto(url)
  await waitBoard(p)
  await ready(p)
  state.release=b
  state.shell=a
  const failed = await p.evaluate(async()=>{
    const reg = await navigator.serviceWorker.ready
    const result = new Promise(resolve=>reg.addEventListener('updatefound',()=>{
      const installing = reg.installing
      installing.addEventListener('statechange',()=>{
        if (['installed','redundant'].includes(installing.state)) resolve(installing.state)
      })
    },{once:true}))
    await reg.update()
    return result
  })
  assert.equal(failed,'redundant')
  assert.equal(await version(p),a.version)
  assert.equal(await dialog(p).count(),0)
  await p.close()
  state.release=a
  state.shell=null
  const webview=await browser.newPage()
  await webview.addInitScript(()=>Object.defineProperty(navigator,'serviceWorker',{get(){throw new DOMException('Blocked','SecurityError')}}))
  await webview.goto(url)
  await waitBoard(webview)
  await solve(webview,{steps:3})
  const original=await savedGame(webview)
  state.release=b
  await click(webview,'Settings')
  await click(webview,'Check for updates')
  await click(webview,'Update available')
  await apply(webview,b)
  assertResumed(original,await savedGame(webview))
})
