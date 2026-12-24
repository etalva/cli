#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
import {createHash} from 'node:crypto'
import {parseArgs} from 'node:util'
import {startBridge,announceBridge,sharePreview} from './bridge.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const spec = JSON.parse(fs.readFileSync(path.join(here,'contract.json')))
const version=JSON.parse(fs.readFileSync(path.join(here,'package.json'))).version
const color=process.stdout.isTTY && !('NO_COLOR' in process.env) && process.env.TERM!=='dumb'
const columns=process.stdout.columns||90
const blue=text=>color?'\x1b[38;2;41;75;234m'+text+'\x1b[0m':text
const bold=text=>color?'\x1b[1m'+text+'\x1b[0m':text
const logo=[
  '██████  ███████   ▄██▄    ██      ██    ██   ▄██▄',
  '██         ██    ██  ██   ██      ██    ██  ██  ██',
  '█████      ██    ██████   ██      ▀█▄  ▄█▀  ██████',
  '██         ██    ██  ██   ██       ▀█▄▄█▀   ██  ██',
  '██████     ██    ██  ██   ██████    ▀██▀    ██  ██',
]
function command(name,description){
  const label='etalva '+name
  return '  '+blue(label)+(columns<78?'\n    ':' '.repeat(Math.max(2,36-label.length)))+description
}
const usage=[
  ...(process.stdout.isTTY && columns>=54 && process.env.TERM!=='dumb'?['',...logo.map(row=>blue('  '+row)),'']:[]),
  '  '+bold('Etalva CLI')+'  v'+version+'  ·  Classic storefronts',
  '',bold('  Get started'),
  command('theme init DIR','Create a starter theme'),
  command('theme check','Validate this theme offline'),
  command('theme pack','Export etalva-theme.json for Studio'),
  '',bold('  Preview and share'),
  command('theme preview --store HOST','Preview without uploading'),
  command('theme dev --store HOST','Watch and sync local changes'),
  command('theme share --store HOST','Open a temporary read-only link'),
  command('theme info --store HOST','Check access and preview status'),
  '',bold('  Versions'),
  command('theme push --store HOST','Save a development version'),
  command('theme pull DIR --store HOST','Restore into a new folder'),
  '',bold('  CLI'),
  command('update','Check for updates and ask to install'),
  command('update --check','Check only'),
  command('help','Show this guide'),
  command('--version','Show the installed version'),
  '',
  '  Get your HOST and store key at',
  '  '+blue('https://developer.etalva.com/stores'),
  '  Paste the key at the hidden prompt.',
  '  Automation uses ETALVA_THEME_TOKEN and ETALVA_STORE.',
  ''
].join('\n')

function check(condition, message) {
  if (!condition) throw new Error(message)
}

function readTheme() {
  const files = Object.create(null)
  const extra = new RegExp(spec.extra)
  let bytes = 0
  for (const dir of ['.', 'assets', 'layout', 'templates', 'sections', 'snippets']) {
    if (!fs.existsSync(dir)) continue
    check(!fs.lstatSync(dir).isSymbolicLink(), 'Linked directories are not supported.')
    for (const item of fs.readdirSync(dir).sort()) {
      const file = dir === '.' ? item : dir + '/' + item
      if (!spec.required.includes(file) && !extra.test(file)) {
        check(dir === '.' || item.startsWith('.'), 'Unsupported file in ' + dir + '. Check the guide for permitted paths.')
        continue
      }
      const stat = fs.lstatSync(file)
      check(stat.isFile() && stat.nlink === 1, 'Use regular files only: ' + file)
      bytes += stat.size
      check(bytes <= spec.maxBytes, 'Theme exceeds 256 KiB.')
      const text = new TextDecoder('utf8',{fatal:true}).decode(fs.readFileSync(file))
      check(text.trim() && !text.includes('\0'), 'Empty or binary file: ' + file)
      files[file] = text
    }
  }
  for (const name of spec.required) check(files[name], 'Missing ' + name)
  check(Object.keys(files).length <= spec.maxFiles, 'Use up to 32 files.')
  let manifest
  try { manifest = JSON.parse(files['theme.json']) } catch { throw new Error('Invalid theme.json') }
  const ids = new Set(), kinds = ['story','product','collection','note','question']
  const blocks = manifest?.blocks ?? []
  check(Array.isArray(blocks) && blocks.length<=12,'Declare up to 12 blocks in theme.json.')
  for (const block of blocks) {
    const id = block?.id
    check(typeof id==='string' && /^[a-z][a-z0-9-]{0,47}$/.test(id) && !ids.has(id) && !kinds.includes(id)
      && files['sections/'+id+'.html'] && kinds.includes(block.type)
      && typeof block.name==='string' && block.name.trim() && [...block.name].length<=60,
      'Each block needs a unique id, name, Classic type and matching sections/{id}.html.')
    ids.add(id)
  }
  check(manifest?.version === 1 && typeof manifest.name === 'string' && manifest.name.trim() && [...manifest.name].length <= 60, 'Set version 1 and a name in theme.json.')
  check(files['layout/theme.html'].split('<template data-page></template>').length === 2, 'Include exactly one page slot in layout/theme.html.')
  const slots = new Map([['home','templates/index.html'],['navigation','layout/theme.html'],['footer','layout/theme.html']])
  for (const [file,text] of Object.entries(files)) {
    if (!file.endsWith('.html')) continue
    for (const [,slot] of text.matchAll(/<template\s+data-slot=["'](home|navigation|footer)["']\s*>/gi)) {
      check(slots.get(slot)===file,'Use each Classic builder slot once in its designated template. Check '+file+'.')
      slots.delete(slot)
    }
    check(!/<\s*(script|iframe|object|embed|form|link|style|base|meta|svg|math)\b|\son[a-z]+\s*=|<\?/i.test(text),'Unsupported markup in ' + file)
    for (const [,kind,name] of text.matchAll(/<template\s+data-(snippet|section)="([a-z0-9-]+)"/g)) {
      check(files[kind+'s/'+name+'.html'],'Missing '+kind+' '+name+' in '+file)
    }
  }
  return files
}

async function secret() {
  if (process.env.ETALVA_THEME_TOKEN) return process.env.ETALVA_THEME_TOKEN
  const input = process.stdin
  check(input.isTTY, 'Set ETALVA_THEME_TOKEN for non-interactive use.')
  process.stdout.write('Store key (hidden): ')
  input.setRawMode(true)
  let value = ''
  try {
    for await (const chunk of input) {
      for (const char of chunk.toString()) {
        if (char === '\u0003') throw new Error('Cancelled.')
        if (char === '\r' || char === '\n') return value.trim()
        if (char === '\b' || char === '\u007f') value = value.slice(0,-1)
        else value += char
      }
    }
  } finally {
    input.setRawMode(false)
    input.pause()
    console.log()
  }
}

async function main() {
  const {values,positionals:[group,action,target,...more]} = parseArgs({
    allowPositionals:true, options:{check:{type:'boolean'},store:{type:'string'},help:{type:'boolean',short:'h'},version:{type:'boolean',short:'v'}}
  })
  if (values.version) return console.log(version)
  if (values.help || group==='help' || !group) return console.log(usage)
  if (group==='update') {
    check(!action && values.store===undefined,'Use etalva update or etalva update --check.')
    const {update}=await import('./update.mjs')
    return update(version,{checkOnly:values.check})
  }
  check(!values.check,'Use --check with etalva update.')
  check(group==='theme' && !more.length && (!target || ['init','pull'].includes(action)),usage)
  if (action==='init') {
    check(target && !fs.existsSync(target),'Specify a new project directory.')
    fs.cpSync(path.join(here,'skeleton'),target,{recursive:true,errorOnExist:true,force:false})
    return console.log('Starter created. Enter the directory and run etalva theme check.')
  }
  if (action==='pack') {
    const files = readTheme()
    check(!fs.existsSync('etalva-theme.json'),'Move the previous etalva-theme.json before packing again.')
    fs.writeFileSync('etalva-theme.json', JSON.stringify(files), {flag:'wx'})
    return console.log('Import etalva-theme.json in Studio under Classic storefront.')
  }
  if (action==='check') return console.log('Theme valid · '+Object.keys(readTheme()).length+' files')
  check(['info','push','dev','pull','preview','share'].includes(action),usage)
  if (action==='pull') check(target && !fs.existsSync(target),'Specify a new folder for the recovered theme.')
  const host = values.store ?? process.env.ETALVA_STORE
  check(/^dev-[a-f0-9]{16}-[a-z0-9]{3,24}\.etalva\.com$/.test(host),'Use --store with the exact development hostname, without https://.')
  let files = ['info','pull','preview','share'].includes(action) ? undefined : readTheme()
  const token = await secret()
  check(/^etdev_[0-9a-f]{64}$/.test(token),'Invalid key format.')
  if (action==='share') return sharePreview(host,token)
  async function send() {
    const res = await fetch('https://developer.etalva.com/cli/stores/'+host,{
      redirect:'error',signal:AbortSignal.timeout(20000),method:'POST',
      headers:{Authorization:'Bearer '+token,Accept:'application/json','Content-Type':'application/json'},
      body:JSON.stringify({action:action==='preview'?'info':action,files})
    })
    const result = await res.json().catch(()=>({}))
    check(res.ok && result.host===host, res.status===401 ? 'Invalid or expired key for this store.' :
      res.status===429 ? 'Rate limit reached. Wait one minute.' : 'Request failed ('+res.status+'). '+(result.errors?.files?.[0]??''))
    if (action==='pull') {
      const paths = Object.keys(result.files)
      const extra = new RegExp(spec.extra)
      check(spec.required.every(f=>paths.includes(f)) && paths.every(f=>spec.required.includes(f) || extra.test(f)),'Unsupported theme paths.')
      fs.mkdirSync(target)
      for (const file of paths) {
        const out = path.join(target,file)
        fs.mkdirSync(path.dirname(out),{recursive:true})
        fs.writeFileSync(out,result.files[file],{flag:'wx'})
      }
    }
    console.log(host+' · revision '+result.revision+' · '+result.mode)
  }
  await send()
  if (!['dev','preview'].includes(action)) return
  const {server,url} = await startBridge(host,token)
  const stop = announceBridge(host,token,{server,url})
  let closing = false
  async function close() {
    if(closing)return
    closing = true
    server.close()
    await stop()
    process.exit(0)
  }
  for(const signal of ['SIGINT','SIGTERM','SIGHUP'])process.once(signal,close)
  console.log('Private preview on this computer: '+url)
  console.log('Keep this terminal open. Ctrl+C closes the bridge.')
  if (action==='preview') return
  console.log('Watching for changes.')
  const digest = () => createHash('sha256').update(JSON.stringify(files)).digest('hex')
  let last = digest(), warning
  while (!closing) {
    await sleep(1300)
    if(closing)return
    try { files = readTheme(); warning = null }
    catch (error) {
      if (warning!==error.message) console.error(error.message)
      warning = error.message
      continue
    }
    if (last!==digest()) {
      try { await send(); last = digest() }
      catch (error) { server.close(); throw error }
    }
  }
}

main().catch(error=>{ console.error(error.message); process.exitCode = 1 })
