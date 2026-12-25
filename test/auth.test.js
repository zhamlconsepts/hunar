const test = require('node:test')
const assert = require('node:assert/strict')
const {once} = require('node:events')
const {scryptSync} = require('node:crypto')
const {DatabaseSync} = require('node:sqlite')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {createApp} = require('../market')

async function fixture(t, prepare) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'hunar-auth-'))
  let app, server, origin
  async function stop() {
    if (server?.listening) await new Promise(resolve=>server.close(resolve))
    app?.locals.db.close()
    app = null
  }
  t.after(async()=>{
    await stop()
    fs.rmSync(dir,{recursive:true,force:true})
  })
  async function restart() {
    await stop()
    app = createApp({dir})
    server = app.listen(0,'127.0.0.1')
    await once(server,'listening')
    origin = 'http://127.0.0.1:'+server.address().port
  }
  prepare?.(path.join(dir,'hunar.db'))
  await restart()
  async function request(endpoint,body,status=200,cookie='') {
    const response = await fetch(origin+'/api/'+endpoint,{
      method:body?'POST':'GET',
      headers:{'Content-Type':'application/json',cookie},
      body:body?JSON.stringify(body):undefined
    })
    const data = await response.json()
    assert.equal(response.status,status,endpoint+' '+(data.error || ''))
    const header = response.headers.get('set-cookie')
    if (endpoint==='auth') {
      if (status===200) assert.match(header,/; HttpOnly/i)
      else assert.equal(header,null)
    }
    return {data,cookie:header?.split(';')[0]}
  }
  const auth = (body,status)=>request('auth',body,status)
  const home = async cookie=>(await request('home',undefined,200,cookie)).data
  return {auth,home,request,restart}
}

for (const [field,input,alternate,canonical,password] of [
  ['email','  Usta@Hunar.Test  ','USTA@hunar.test','usta@hunar.test','parol123'],
  ['phone','+998 90 123-45-67','998901234567','+998901234567','p'.repeat(128)]
]) {
  test(field+' orqali ro‘yxatdan o‘tish, sessiyani saqlash va hisobdan chiqish',async t=>{
    const {auth,home,request,restart} = await fixture(t)
    const register = {action:'register',name:'Nodira',[field]:input,password}
    const {cookie} = await auth(register)
    const {user,authPersistent} = await home(cookie)
    assert.equal(authPersistent,true)
    assert.ok(user.id)
    assert.equal(user.name,register.name)
    assert.equal(user[field],canonical)
    assert.ok([null,''].includes(user[field==='email'?'phone':'email']))
    assert.equal(user.verified,false)
    assert.ok(!('password' in user))

    await auth({...register,[field]:alternate,password:'other-password'},409)
    const login = {action:'login',[field]:field==='phone'?'901234567':canonical,password}
    await auth({...login,password:'other-password'},401)
    await restart()
    assert.equal((await home(cookie)).user.id,user.id)
    await request('logout',{},200,cookie)
    assert.equal((await home(cookie)).user,null)
    await request('orders',undefined,401,cookie)
    const next = await auth(login)
    assert.notEqual(next.cookie,cookie)
    assert.equal((await home(next.cookie)).user.id,user.id)
  })
}

test('Noto‘g‘ri aloqa ma’lumotlari va parollar rad etiladi',async t=>{
  const {auth} = await fixture(t)
  const register = {action:'register',name:'Ali',password:'parol123'}
  for (const fields of [
    {}, {email:'ali@'}, {phone:'90123'}, {phone:'abc901234567'},
    {phone:'+997901234567'}, {email:'ali@hunar.test',phone:'901234567'},
    {email:'ali@hunar.test',password:'p'.repeat(7)},
    {phone:'901234567',password:'p'.repeat(129)}
  ]) await auth({...register,...fields},400)
  await auth({action:'login',phone:'901234567',password:'parol123'},401)
})

test('Avvalgi email hisoblari baza yangilanganidan keyin ham ishlaydi',async t=>{
  const email = 'usta@hunar.test'
  const password = 'legacy-pass'
  const {auth,home} = await fixture(t,file=>{
    const db = new DatabaseSync(file)
    try {
      db.exec(`CREATE TABLE users (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE, password TEXT,
        sample INTEGER DEFAULT 0
      )`)
      const salt = '0123456789abcdef0123456789abcdef'
      const hash = salt+':'+scryptSync(password,salt,64).toString('hex')
      db.prepare('INSERT INTO users (id,name,email,password) VALUES (42,?,?,?)').run('Usta',email,hash)
    } finally {
      db.close()
    }
  })
  const {cookie} = await auth({action:'login',email,password})
  const {user} = await home(cookie)
  assert.equal(user.id,42)
  assert.equal(user.email,email)
  assert.equal(user.verified,false)
  const next = await auth({action:'register',name:'Ali',phone:'901234567',password})
  assert.equal((await home(next.cookie)).user.phone,'+998901234567')
})
