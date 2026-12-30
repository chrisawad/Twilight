import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

test('the optional development server keeps screenshots and local fixtures private', async t=>{
  const server=await createServer({server:{port:0,open:false},logLevel:'silent'})
  t.after(async()=>server.close())
  await server.listen()
  const {address,port}=server.httpServer.address()
  assert.equal(address,'127.0.0.1')
  const url='http://127.0.0.1:'+port+'/'
  assert.equal((await fetch(url)).status,200)
  for(const path of ['screenshots/original/rules.png','screenshots/original/example.png','tests/engine.test.mjs']) {
    const response=await fetch(url+path,{headers:{accept:'application/octet-stream'}})
    assert.ok([403,404].includes(response.status),path+' unexpectedly served with status '+response.status)
  }
})
