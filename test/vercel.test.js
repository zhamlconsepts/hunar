const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {once} = require('node:events')
const {runtimeSettings}=require('../market')

test('Vercel exports a request handler and keeps the demo under the temporary directory',async t=>{
  const storage=path.resolve(__dirname,'../storage')
  fs.mkdirSync(storage,{recursive:true})
  const temp=fs.mkdtempSync(path.join(storage,'vercel-'))
  const env={VERCEL:'1',VERCEL_ENV:'production',PAYMENT_MODE:'live',HUNAR_STORAGE_DIR:'/var/task/storage',
    TEMP:temp,TMP:temp,TMPDIR:temp}
  const saved={...process.env}
  Object.assign(process.env,env)
  t.after(()=>{
    for (const name of Object.keys(env)) {
      if(saved[name]===undefined) delete process.env[name]
      else process.env[name]=saved[name]
    }
    if(path.dirname(temp)===storage && path.basename(temp).startsWith('vercel-')) fs.rmSync(temp,{recursive:true,force:true})
  })
  const {config}=runtimeSettings(env)
  assert.equal(config.mode,'demo')
  assert.equal(config.storageRoot,path.join(temp,'hunar'))
  assert.equal(config.secureCookies,true)
  const handler=require('../server')
  assert.equal(typeof handler,'function')
  const server=handler.listen(0,'127.0.0.1')
  await once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port
  try {
    for(const route of ['/','/healthz','/index.html','/fonts/lora-latin-wght-normal.woff2']) {
      assert.equal((await fetch(url+route)).status,200)
    }
    const home=await (await fetch(url+'/api/home')).json()
    assert.ok(home.temporary)
    assert.equal(home.products.length,13)
    assert.ok(fs.existsSync(path.join(temp,'hunar','demo','hunar.db')))
  } finally {
    await new Promise(resolve=>server.close(resolve))
    handler.locals.db.close()
  }
})
