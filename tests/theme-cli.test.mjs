import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

test('CLI checks local files and sends only theme files to the Etalva endpoint',t=>{
  const root = mkdtempSync(join(tmpdir(),'etalva-cli-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const dir = join(root,'example')
  const mock = join(root,'mock.mjs')
  const cli = resolve('etalva.mjs')
  writeFileSync(mock, `
    import fs from 'node:fs'
    import assert from 'node:assert/strict'
    global.fetch = async (url,opts) => {
      assert.equal(url,'https://developer.etalva.com/cli/stores/'+process.env.ETALVA_STORE)
      assert.equal(opts.redirect,'error')
      assert.equal(opts.headers.Authorization,'Bearer '+process.env.ETALVA_THEME_TOKEN)
      const {action,files}=JSON.parse(opts.body)
      if (action==='push') fs.writeFileSync('../files.json',JSON.stringify(files))
      return Response.json({host:process.env.ETALVA_STORE,revision:1,mode:'saved version',
        files:action==='pull'?JSON.parse(fs.readFileSync('../files.json')):null})
    }
  `)
  const run = (cwd,...args)=>spawnSync(process.execPath,['--import',pathToFileURL(mock).href,cli,'theme',...args],{
    cwd,encoding:'utf8',env:{...process.env,ETALVA_THEME_TOKEN:'etdev_'+'a'.repeat(64),ETALVA_STORE:'dev-0123456789abcdef-example.etalva.com'}
  })
  assert.equal(run(root,'init','example').status,0)
  assert.equal(run(root,'init','example').status,1)
  writeFileSync(join(dir,'.env'),'private')
  assert.equal(run(dir,'check').status,0)
  assert.equal(run(dir,'pack').status,0)
  assert.equal(run(dir,'pack').status,1)
  const exported=readFileSync(join(dir,'etalva-theme.json'),'utf8')
  assert.doesNotMatch(exported,/private|etdev_/)
  assert.ok(JSON.parse(exported)['sections/spotlight.html'])
  assert.equal(run(dir,'push','--store','example.org').status,1)
  const push = run(dir,'push')
  assert.equal(push.status,0,push.stderr)
  assert.doesNotMatch(readFileSync(join(root,'files.json'),'utf8'),/private|etdev_/)
  assert.equal(run(dir,'pull','recovered').status,0)
  assert.equal(run(dir,'pull','recovered').status,1)
  assert.equal(run(join(dir,'recovered'),'check').status,0)
  const manifest=join(dir,'theme.json')
  const saved=readFileSync(manifest,'utf8')
  writeFileSync(manifest,saved.replace('"spotlight"','"missing"'))
  assert.equal(run(dir,'check').status,1)
  writeFileSync(manifest,saved)
  const index=join(dir,'templates/index.html')
  const homepage=readFileSync(index,'utf8')
  assert.match(homepage,/data-slot="home"/)
  for(const slot of ['home','navigation','footer']){
    writeFileSync(index,homepage+'<template data-slot="'+slot+'"></template>')
    assert.equal(run(dir,'check').status,1)
  }
  writeFileSync(index,'<h1>Legacy storefront</h1>')
  assert.equal(run(dir,'check').status,0)
  writeFileSync(index,'<script>bad()</script>')
  assert.equal(run(dir,'push').status,1)
})
