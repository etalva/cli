import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {update} from '../update.mjs'

const cli=resolve('etalva.mjs')
const banner="Object.defineProperty(process.stdout,'isTTY',{value:true});Object.defineProperty(process.stdout,'columns',{value:90});"
const run=(args,stub='',env={},input='')=>spawnSync(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(stub),cli,...args],
  {encoding:'utf8',input,timeout:8000,env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TERM:'xterm-256color',...env}})

test('all help commands are offline, branded in terminals and clean when piped',()=>{
  const stub=banner+"global.fetch=()=>process.exit(2)"
  const help=run([],stub)
  assert.equal(help.status,0)
  assert.match(help.stdout,/\x1b\[38;2;41;75;234m  ██████/)
  assert.match(help.stdout,/etalva update --check/)
  for (const arg of ['help','--help','-h']) assert.equal(run([arg],stub).stdout,help.stdout)
  assert.doesNotMatch(run(['help'],stub,{NO_COLOR:'1'}).stdout,/\x1b/)
  assert.doesNotMatch(run(['help']).stdout,/\x1b|█/)
  assert.match(run(['-v']).stdout,/^\d+\.\d+\.\d+\s*$/)
})

test('update never downloads before explicit confirmation',()=>{
  const mock="global.fetch=async(url)=>url==='https://developer.etalva.com/cli/latest.json'?Response.json({version:'10.0.0',sha256:'a'.repeat(64)}):process.exit(22);"
  const tty=mock+banner+"Object.defineProperty(process.stdin,'isTTY',{value:true});"
  const result=run(['update','--check'],mock)
  assert.equal(result.status,0)
  assert.match(result.stdout,/10\.0\.0/)
  assert.doesNotMatch(result.stdout,/y\/N/)
  assert.equal(run(['update'],mock,{},'yes\n').status,0)
  for(const reply of ['n\n','\n','maybe\n','','\u0003']){
    const decline=run(['update'],tty,{},reply)
    assert.equal(decline.status,0,decline.stderr)
    assert.match(decline.stdout,/No changes made/)
  }
  assert.equal(run(['update'],tty,{},'yes\n').status,22)
  assert.equal(run(['update','now'],mock).status,1)
})

test('version comparison, integrity checks and install failures',async t=>{
  const data=Buffer.from('test release')
  let version='1.2.9',sha256=createHash('sha256').update(data).digest('hex')
  let downloads=0,installs=0
  t.mock.method(global,'fetch',async (target,opts)=>{
    assert.equal(opts.redirect,'error')
    assert.equal(opts.headers,undefined)
    if(target==='https://developer.etalva.com/cli/latest.json')return Response.json({version,sha256})
    assert.equal(target,'https://developer.etalva.com/cli/etalva-cli.tgz')
    downloads++
    return new Response(data)
  })
  const options={ask:async()=>true,apply:(bytes,v)=>{
    assert.deepEqual(bytes,data)
    assert.equal(v,version)
    installs++
  }}
  await update('1.2.9',options)
  await update('1.2.10',options)
  version='1.10.0'
  await update('1.2.9',{...options,checkOnly:true})
  assert.equal(downloads,0)
  await update('1.2.9',options)
  assert.equal(installs,1)
  await assert.rejects(update('1.2.9',{...options,apply:()=>{throw Error('install failed')}}),/install failed/)
  sha256='0'.repeat(64)
  await assert.rejects(update('1.2.9',options),/verification failed/)
  version='99.0.0-beta'
  await assert.rejects(update('1.2.9',options),/Invalid CLI/)
  assert.equal(installs,1)
})
