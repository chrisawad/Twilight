import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { generate } from '../src/game/generate.ts'
import { trace } from '../src/game/deduce.ts'

export function launch() {
  const executablePath = [process.env.CHROMIUM_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p && existsSync(p))
  return chromium.launch({executablePath})
}

export const prefix = 'glow-balance.v1.'
export const button = (page,name)=>page.getByRole('button',{name,exact:typeof name==='string'})
export const click = async (page,name)=>{
  const modal = dialog(page).getByRole('button',{name,exact:typeof name==='string'})
  const target = await modal.count() ? modal : button(page,name)
  await target.click({timeout:6500})
}
export const dialog = page=>page.getByRole('dialog')
export async function waitBoard(page) {
  await page.waitForSelector('.cell',{timeout:10000})
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.locator('.cell').count(),36)
}
export const stored = (page,key)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k) || 'null'),prefix + key)
export async function savedGame(page) {
  const slot = await stored(page,'active')
  return stored(page,slot)
}
export function assertResumed(before, after) {
  assert.ok(before.activeSince && after.activeSince)
  assert.deepEqual(after,{...before, activeSince:after.activeSince, elapsedMs:after.elapsedMs})
  assert.ok(after.elapsedMs >= before.elapsedMs)
  assert.ok(after.elapsedMs + Date.now() - after.activeSince >= before.elapsedMs)
}
export async function capture(page, name, fullPage=false) {
  if (!process.env.GLOW_SCREENSHOTS) return
  await mkdir('screenshots/preview',{recursive:true})
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({path:'screenshots/preview/'+name+'.png',fullPage})
}

// Real input events only. The test solves the seed independently in Node and
// never mutates game state or calls into a test backdoor in the app.
export async function solve(page, { skip = 0, keyboard = true, game, steps } = {}) {
  const saved = game || await savedGame(page)
  const puzzle = generate(saved.seed)
  const proof = trace(puzzle)
  const moves = proof.steps.filter(step=>saved.cells[step.index]!==step.mark).slice(0,steps)
  for (const {index,mark} of moves.slice(0, moves.length - skip)) {
    const tile = page.locator('[data-index="' + index + '"]')
    if (keyboard) await tile.press(mark===1 ? 's' : 'm')
    else {
      for (let n=0;n<2 && Number(await tile.getAttribute('data-value'))!==mark;n++) await tile.click()
    }
    assert.equal(Number(await tile.getAttribute('data-value')),mark)
  }
  return proof
}

export function monitor(page) {
  const errors = []
  page.setDefaultTimeout(6500)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('request',request=>{
    if (request.url().startsWith('http') && !['127.0.0.1','localhost'].includes(new URL(request.url()).hostname))
      errors.push('Unexpected external request to ' + request.url())
  })
  return errors
}

// Observe real Web Audio playback without replacing the output or advancing a fake clock.
export function watchWinAudio() {
  const log=window.winAudio={voices:[],horns:[],ended:0,closed:0}
  const source=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args) {
    log.voices.push({at:args[0],duration:this.buffer.duration})
    return source.apply(this,args)
  }
  const note=OscillatorNode.prototype.start
  OscillatorNode.prototype.start=function(...args) {
    if (this.type==='custom') {
      log.horns.push(args[0])
      this.addEventListener('ended',()=>log.ended++)
    }
    return note.apply(this,args)
  }
  const close=AudioContext.prototype.close
  AudioContext.prototype.close=function() {
    log.closed++
    return close.call(this)
  }
}
