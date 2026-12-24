const test = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const path = require('node:path')
const fs = require('node:fs')
const { createApp, runtimeSettings } = require('../server')

test('Mahalliy va hosting sozlamalari',()=>{
  assert.equal(runtimeSettings({}).host,'127.0.0.1')
  assert.equal(runtimeSettings({}).port,3100)
  const options=runtimeSettings({NODE_ENV:'production',PORT:'10000',HUNAR_PORT:'3101'})
  assert.equal(options.port,10000)
  assert.equal(options.host,'0.0.0.0')
  assert.throws(()=>runtimeSettings({PORT:'n/a'}),/PORT/)
  assert.throws(()=>createApp({storageRoot:path.resolve(__dirname,'../public/files')}),/public/)
  assert.throws(()=>createApp({mode:'live'}),/Payme/)
})

test('Baza va suratlar server qayta ishga tushganda saqlanadi',async t=>{
  const storage=path.resolve(__dirname,'../storage')
  fs.mkdirSync(storage,{recursive:true})
  const dir=fs.mkdtempSync(path.join(storage,'hosting-'))
  const {config}=runtimeSettings({NODE_ENV:'production',HUNAR_STORAGE_DIR:dir,TRUST_PROXY_HOPS:'1',SECURE_COOKIES:'true'})
  let server,app
  async function start(){
    app=createApp(config)
    server=app.listen(0,'127.0.0.1')
    await once(server,'listening')
    return 'http://127.0.0.1:'+server.address().port
  }
  async function stop(){
    await new Promise(resolve=>server.close(resolve))
    app.locals.db.close()
  }
  t.after(async()=>{
    if(server?.listening) await stop()
    if(path.dirname(dir)===storage && path.basename(dir).startsWith('hosting-')) fs.rmSync(dir,{recursive:true,force:true})
  })
  const origin=await start()
  assert.deepEqual(await (await fetch(origin+'/healthz')).json(),{ok:true})
  const login=await fetch(origin+'/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'demo'})})
  assert.match(login.headers.get('set-cookie'),/Secure/)
  const cookie=login.headers.get('set-cookie').split(';')[0]
  const raw=fs.readFileSync(path.resolve(__dirname,'../public/images/1.webp'))
  const created=await fetch(origin+'/api/products',{
    method:'POST',headers:{cookie,'Content-Type':'application/json'},
    body:JSON.stringify({name:'Sopol choynak',city:'Rishton',price:110000,category:3,
      description:'Namuna uchun choynak',photo:'data:image/webp;base64,'+raw.toString('base64')})
  })
  assert.equal(created.status,200)
  const {id}=await created.json()
  await stop()
  assert.ok(fs.existsSync(path.join(dir,'demo','hunar.db')))
  const next=await start()
  const results=await (await fetch(next+'/api/home',{headers:{cookie}})).json()
  assert.ok(results.user)
  const saved=results.products.find(p=>p.id===id)
  assert.equal(saved.name,'Sopol choynak')
  assert.equal((await fetch(next+saved.photo)).status,200)
  assert.equal((await fetch(next+'/storage/demo/hunar.db')).status,404)
})
