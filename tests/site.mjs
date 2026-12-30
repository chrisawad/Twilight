import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, extname, resolve, sep } from 'node:path'
import { once } from 'node:events'
import { execFileSync } from 'node:child_process'
import { build } from 'vite'

const types = {
  '.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png',
  '.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.webp':'image/webp','.wav':'audio/wav','.txt':'text/plain'
}
export const base = '/Glow-Balance/'
export async function bundle(release, leaderboard = false) {
  const outDir = 'tests/results/' + release
  await build({base,logLevel:'silent',define:{'import.meta.env.VITE_LEADERBOARD_API':JSON.stringify(leaderboard ? '/api/leaderboard' : '')},
    build:{outDir,emptyOutDir:true,assetsDir:'assets/'+release}})
  execFileSync(process.execPath,['scripts/build-worker.mjs',outDir],{ env:{...process.env,VITE_BASE_PATH:base} })
  const version = (await readFile(join(outDir,'version.txt'),'utf8')).trim()
  return {dir:resolve(outDir),version}
}

// Roll a running local server from one actual Vite release to another.
export async function serve(t, initial, handler) {
  const state = { release: initial, shell:null, missing:'', requests:[] }
  const server = createServer(async(req,res)=>{
    const path = new URL(req.url,'http://localhost').pathname
    state.requests.push(path)
    const notFound = ()=>{ res.writeHead(404); res.end('Missing resource') }
    if (path.startsWith('/api/leaderboard/') && handler) return handler(req,res)
    if (!path.startsWith(base) || (state.missing && path.includes(state.missing))) return notFound()
    const file = path.slice(base.length) || 'index.html'
    const root = state.shell && file === 'index.html' ? state.shell.dir : state.release.dir
    const target = resolve(root,file)
    if (!target.startsWith(root+sep)) return notFound()
    try {
      const data = await readFile(target)
      res.writeHead(200,{'Content-Type':types[extname(file)] || 'application/octet-stream','Cache-Control':'no-store'})
      res.end(data)
    } catch { notFound() }
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{ server.closeAllConnections(); server.close() })
  return {state,url:'http://127.0.0.1:'+server.address().port+base}
}
