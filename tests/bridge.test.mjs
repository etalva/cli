import {test} from 'node:test'
import assert from 'node:assert/strict'
import {startBridge} from '../bridge.mjs'

test('the loopback bridge scopes requests to the preview and keeps the key server-side',async t=>{
  const host = 'dev-0123456789abcdef-example.etalva.com'
  const key = 'example-key'
  const calls = []
  const {server,url} = await startBridge(host,key,async (target,options)=>{
    calls.push({target,options})
    return new Response('Example preview',{headers:{'Content-Security-Policy':"default-src 'none'"}})
  })
  t.after(()=>server.close())
  assert.equal(new URL(url).hostname,'127.0.0.1')
  assert.equal((await fetch(new URL(url).origin)).status,404)
  assert.equal((await fetch(url+'admin')).status,404)
  assert.equal((await fetch(url,{method:'POST'})).status,404)
  assert.equal(calls.length,0)
  const response = await fetch(url+'products/0')
  assert.equal(await response.text(),'Example preview')
  assert.equal(response.headers.get('content-security-policy'),"default-src 'none'")
  assert.equal(response.headers.get('authorization'),null)
  assert.equal(calls[0].target,'https://'+host+'/products/0')
  assert.equal(calls[0].options.headers.Authorization,'Bearer '+key)
  assert.equal(calls[0].options.redirect,'error')
})
