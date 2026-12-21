import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'

// Bind only to IPv4 loopback. A fresh URL capability isolates each process.
// The browser never receives the store key, and requests cannot select an upstream.
export async function startBridge(host,token,transport=fetch) {
  if (!/^dev-[a-f0-9]{16}-[a-z0-9]{3,24}\.etalva\.com$/.test(host)) throw Error('Invalid host')
  const id = randomBytes(24).toString('hex')
  const prefix = '/'+id
  const server = createServer(async (req,res)=>{
    const stop = (status,message)=>{ res.writeHead(status,{'Content-Type':'text/plain'}); res.end(message) }
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('X-Robots-Tag','noindex, nofollow')
    if (req.method!=='GET' || req.headers.host!=='127.0.0.1:'+server.address().port ||
        !req.url.startsWith(prefix+'/') ||
        (req.headers.origin && req.headers.origin!=='http://'+req.headers.host)) return stop(404,'Unavailable')
    const route = req.url.slice(prefix.length)
    if (!/^\/(?:_revision|cart|(?:products|collections)\/[0-9]+)?$/.test(route)) return stop(404,'Unavailable')
    try {
      const upstream = await transport('https://'+host+route,{
        headers:{Authorization:'Bearer '+token,'X-Etalva-Bridge':id},
        redirect:'error',signal:AbortSignal.timeout(12000)
      })
      if (!upstream.ok) return stop(upstream.status,'Preview unavailable. Check your store key and restart the CLI.')
      const policy = upstream.headers.get('content-security-policy')
      if (!policy) return stop(502,'Missing preview policy.')
      const content = await upstream.text()
      res.writeHead(200,{'Content-Type':route==='/_revision'?'text/plain':'text/html; charset=UTF-8','Content-Security-Policy':policy})
      res.end(content)
    } catch {
      stop(502,'Could not connect. For a new store, wait a few minutes for HTTPS and try again.')
    }
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  return {server,url:'http://127.0.0.1:'+server.address().port+prefix+'/'}
}

// Report the bound port only after listen succeeds. Studio builds the loopback
// URL from these fields. This never opens a tunnel or accepts an upstream URL.
export function announceBridge(host,token,{server,url},transport=fetch) {
  if (!/^dev-[a-f0-9]{16}-[a-z0-9]{3,24}\.etalva\.com$/.test(host)) throw Error('Invalid host')
  const port = server.address().port
  const bridge = new URL(url).pathname.split('/')[1]
  let stopped=false, warned=false, timer, closing
  async function post(action) {
    const response=await transport('https://developer.etalva.com/cli/stores/'+host,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(3500),
      headers:{Authorization:'Bearer '+token,Accept:'application/json','Content-Type':'application/json'},
      body:JSON.stringify({action,port,bridge})
    })
    if(!response.ok)throw Error('Preview status unavailable')
  }
  async function refresh(){
    try { await post('bridge'); warned=false }
    catch {
      if(!warned && !stopped)console.error('Could not update Developer Studio. Use the local link in this terminal.')
      warned=true
    }
    if(!stopped)timer=setTimeout(()=>{pending=refresh()},5000)
  }
  let pending=refresh()
  function stop(){
    stopped=true
    clearTimeout(timer)
    // Serialize close after any outstanding update. A lost disconnect expires automatically.
    return closing??=pending.then(()=>post('disconnect')).catch(()=>{})
  }
  server.once('close',stop)
  return stop
}

// Only the current storefront is shared. No inbound connections or arbitrary
// local ports are exposed. A missed heartbeat ends the server-side grant.
export async function sharePreview(host,token) {
  let ticket, timer, closing = false
  async function request(action) {
    const response = await fetch('https://developer.etalva.com/cli/stores/'+host,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(4500),
      headers:{Authorization:'Bearer '+token,Accept:'application/json','Content-Type':'application/json'},
      body:JSON.stringify({action,ticket})
    })
    if (!response.ok) throw Error('Tunnel unavailable ('+response.status+'). Check your key or restart sharing.')
    return response.json()
  }
  ticket = (await request('share')).ticket
  if (!/^[a-f0-9]{64}$/.test(ticket)) throw Error('Invalid tunnel response.')
  console.log('Anyone with this link can see the current preview and its theme files.')
  console.log('https://developer.etalva.com/preview/'+ticket)
  console.log('Press Ctrl+C to stop sharing. A broken connection expires within 15 seconds.')
  async function close() {
    if (closing) return
    closing = true
    clearInterval(timer)
    try { await request('close'); console.log('Tunnel closed.') }
    catch { console.error('Connection lost. Sharing expires within 15 seconds.') }
  }
  for (const signal of ['SIGINT','SIGTERM','SIGHUP']) process.once(signal,close)
  timer = setInterval(async()=>{
    try { await request('renew') }
    catch (error) {
      if (!closing) { console.error(error.message); process.exitCode = 1; await close() }
    }
  },5000)
}
