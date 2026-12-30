import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

// Reuse the board's vector symbols verbatim so shell icons stay in sync.
const art = await readFile('src/ui/Art.tsx', 'utf8')
const defs = art.match(/<defs>[\s\S]+?<\/defs>/)[0]
const emblem = art.match(/<svg className="emblem"[^>]+>([\s\S]+?)<\/svg>/)[1]
const icon = maskable => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100">
  ${defs}
  <defs><linearGradient id="sky" x1=".18" x2=".87" y2="1"><stop stop-color="#584aaa"/><stop offset=".58" stop-color="#272457"/><stop offset="1" stop-color="#181536"/></linearGradient></defs>
  <rect width="100" height="100" rx="${maskable ? 0 : 23}" fill="url(#sky)"/>
  <g transform="translate(${maskable ? '9 13' : '2 7'}) scale(${maskable ? .82 : .96})">
    ${emblem}
  </g>
</svg>`.replaceAll('strokeWidth','stroke-width').replaceAll('strokeLinecap','stroke-linecap').replaceAll('stopColor','stop-color')
await writeFile('public/icon.svg',icon(false))
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try {
  const page = await browser.newPage()
  for (const [name, size, maskable] of [['icon-192',192],['icon-512',512],['apple-touch-icon',180,true],['maskable-512',512,true]]) {
    await page.setViewportSize({width:size, height:size})
    await page.setContent('<style>body{margin:0}svg{display:block;width:100%;height:100%}</style>'+icon(maskable))
    await page.screenshot({path:'public/'+name+'.png',omitBackground:true})
  }
} finally { await browser.close() }
