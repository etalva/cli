import {createHash} from 'node:crypto'
import {mkdtempSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createInterface} from 'node:readline/promises'

const origin='https://developer.etalva.com/cli/'
const stable=/^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/

async function get(file,limit){
  try {
    const response=await fetch(origin+file,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)})
    if(!response.ok)throw Error()
    const chunks=[]
    let bytes=0
    for await(const chunk of response.body){
      bytes+=chunk.length
      if(bytes>limit)throw Error()
      chunks.push(chunk)
    }
    return Buffer.concat(chunks)
  } catch {
    throw Error('Could not fetch '+file+' from Developer Studio. Check your connection and retry.')
  }
}

async function confirm(){
  if(!process.stdin.isTTY || !process.stdout.isTTY){
    console.log('Run etalva update in an interactive terminal to confirm installation.')
    return false
  }
  const rl=createInterface({input:process.stdin,output:process.stdout})
  const abort=new AbortController()
  const cancel=()=>abort.abort()
  rl.once('SIGINT',cancel)
  rl.once('close',cancel)
  try{
    const answer=await rl.question('Download and install globally with npm? [y/N] ',{signal:abort.signal})
    return /^(y|yes)$/i.test(answer.trim())
  }catch(error){
    if(error.name!=='AbortError')throw error
    return false
  }finally{rl.close()}
}

export function install(archive,version){
  const dir=mkdtempSync(join(tmpdir(),'etalva-update-'))
  try{
    const file=join(dir,'etalva-cli.tgz')
    writeFileSync(file,archive,{flag:'wx',mode:0o600})
    const env={...process.env}
    delete env.ETALVA_THEME_TOKEN
    delete env.ETALVA_STORE
    const options={cwd:dir,env,encoding:'utf8',windowsHide:true}
    const args=['install','--global','--offline','--ignore-scripts','--no-audit','--no-fund',file]
    // Invoke npm without a command shell, including on Windows with spaces in paths.
    const npm=join(dirname(process.execPath),'node_modules','npm','bin','npm-cli.js')
    const run=argv=>process.platform==='win32' && existsSync(npm)
      ? spawnSync(process.execPath,[npm,...argv],options)
      : spawnSync('npm',argv,options)
    const result=run(args)
    if(result.status!==0)throw Error('npm could not install Etalva CLI. Check npm and global install permissions, then retry.')
    const root=run(['root','--global'])
    if(root.status!==0)throw Error('Run etalva --version to verify your installation.')
    const cli=join(root.stdout.trim(),'etalva-cli','etalva.mjs')
    const check=spawnSync(process.execPath,[cli,'--version'],options)
    if(check.status!==0||check.stdout.trim()!==version)throw Error('Could not verify the global CLI version. Check etalva --version.')
  }finally{rmSync(dir,{recursive:true,force:true})}
}

export async function update(current,{checkOnly=false,ask=confirm,apply=install}={}){
  const raw=await get('latest.json',4096)
  let release
  try{release=JSON.parse(raw)}catch{}
  if(typeof release?.version!=='string'||!stable.test(release.version)||
     typeof release.sha256!=='string'||!/^[a-f0-9]{64}$/.test(release.sha256)||!stable.test(current)){
    throw Error('Invalid CLI release information. Nothing was installed.')
  }
  const latest=release.version
  const installed=current.split('.').map(Number)
  const diff=latest.split('.').map((part,i)=>Number(part)-installed[i]).find(n=>n!==0)
  if(!(diff>0))return console.log('Etalva CLI v'+current+' is up to date.')
  console.log('Etalva CLI update available   v'+current+' → v'+latest)
  if(checkOnly)return console.log('Run etalva update to install.')
  if(!await ask())return console.log('No changes made.')
  console.log('Downloading Etalva CLI v'+latest+'…')
  const archive=await get('etalva-cli.tgz',8*1024*1024)
  if(createHash('sha256').update(archive).digest('hex')!==release.sha256)
    throw Error('Download verification failed. Nothing was installed. Run etalva update again.')
  await apply(archive,latest)
  console.log('Installed Etalva CLI v'+latest+'. Restart running previews to use it.')
}
