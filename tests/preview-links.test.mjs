import test from 'node:test'
import assert from 'node:assert/strict'
import {startBridge,announceBridge} from '../bridge.mjs'

test('a bound preview reports its actual URL, renews and disconnects once', {timeout:10000}, async t=>{
  const host='dev-0123456789abcdef-example.etalva.com'
  const key='test-only'
  const preview=await startBridge(host,key,()=>{ throw Error('Unexpected upstream request') })
  t.after(()=>preview.server.close())
  const calls=[]
  let resolve
  const renewed=new Promise(done=>{resolve=done})
  const stop=announceBridge(host,key,preview,async(target,opts)=>{
    calls.push({target,opts})
    if(calls.length===2)resolve()
    return new Response(null,{status:204})
  })
  t.after(stop)
  await renewed
  await Promise.all([stop(),stop()])
  assert.deepEqual(calls.map(({opts})=>JSON.parse(opts.body).action),['bridge','bridge','disconnect'])
  for(const {target,opts} of calls){
    assert.equal(target,'https://developer.etalva.com/cli/stores/'+host)
    assert.equal(opts.headers.Authorization,'Bearer '+key)
    assert.equal(opts.redirect,'error')
    const data=JSON.parse(opts.body)
    assert.deepEqual(Object.keys(data).sort(),['action','bridge','port'])
    assert.match(data.bridge,/^[a-f0-9]{48}$/)
    assert.equal('http://127.0.0.1:'+data.port+'/'+data.bridge+'/',preview.url)
  }
})
