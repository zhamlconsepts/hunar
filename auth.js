const crypto = require('node:crypto')
const scrypt = require('node:util').promisify(crypto.scrypt)
const maxAge = 30 * 86400000
const cost = {N:32768, r:8, p:3, maxmem:64*1024*1024}

function reject(message, status = 400) {
  throw Object.assign(new Error(message), {status, userMessage:message})
}

function contact({email, phone}) {
  if ((email && phone) || (!email && !phone)) reject('Telefon raqami yoki emailni tanlang.')
  if (phone) {
    if (typeof phone === 'string' && phone.length <= 32) {
      const number = phone.trim().replace(/[ ()-]/g,'')
      const match = /^(?:\+?998)?([1-9]\d{8})$/.exec(number)
      if (match) return {phone:'+998'+match[1], email:null}
    }
    reject('O‘zbekiston telefon raqamini kiriting. Masalan, +998 90 123 45 67.')
  }
  const mail = typeof email === 'string' && email.trim().toLowerCase()
  if (!mail || mail.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
    reject('Email manzilini tekshiring.')
  }
  return {email:mail, phone:null}
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const key = await scrypt(password,salt,64,cost)
  return 's2:'+salt+':'+key.toString('hex')
}

async function authenticate(db, body, {email,phone}) {
  const {action,name,password} = body
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    reject('Parol 8–128 ta belgidan iborat bo‘lsin.')
  }
  if (action === 'register') {
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
      reject('Ism 2–60 ta belgidan iborat bo‘lsin.')
    }
    if (!password.trim()) reject('Parol faqat bo‘sh joylardan iborat bo‘lmasin.')
    const hash = await hashPassword(password)
    // Let the unique indexes arbitrate simultaneous registrations.
    const row = db.run('INSERT INTO users(name,email,phone,password) VALUES (?,?,?,?) ON CONFLICT DO NOTHING',
      name.trim(),email,phone,hash)
    if (!row.changes) reject('Bu '+(phone?'telefon raqami':'email')+' bilan hisob ochilgan. Hisobingizga kiring.',409)
    return row.lastInsertRowid
  }
  const user = db.get('SELECT id,password FROM users WHERE email=? OR phone=?',email,phone)
  // Older email accounts used the original salt:hash scrypt format.
  const [salt,hex] = user?.password?.split(':').slice(-2) || []
  const legacy = user && !user.password?.startsWith('s2:')
  const key = await scrypt(password,salt || crypto.randomBytes(16).toString('hex'),64,legacy ? {} : cost)
  if (!user || !hex || hex.length !== 128 || !crypto.timingSafeEqual(key,Buffer.from(hex,'hex'))) {
    reject('Telefon raqami, email yoki parol noto‘g‘ri.',401)
  }
  if (legacy) db.run('UPDATE users SET password=? WHERE id=? AND password=?',await hashPassword(password),user.id,user.password)
  return user.id
}

function sessionKey(token) {
  return 'sha256:'+crypto.createHash('sha256').update(token).digest('hex')
}

function authRoutes(app, db, config, demo) {
  const {get,run,tx} = db
  const persistent = !config.preview && !config.serverless
  const cookie = {httpOnly:true,sameSite:'lax',secure:!demo || Boolean(config.secureCookies),path:'/'}
  // Convert existing sessions in place so an upgrade doesn't log everyone out.
  tx(()=>{
    for (const {token} of db.all('SELECT token FROM sessions WHERE length(token)=64')) {
      run('UPDATE sessions SET token=? WHERE token=?',sessionKey(token),token)
    }
  })
  const attempts = new Map()
  let lastCleanup = 0
  function limit(key, max) {
    const now = Date.now()
    if (now-lastCleanup > 60000) {
      for (const [id,times] of attempts) if(times.at(-1)<=now-60000) attempts.delete(id)
      lastCleanup=now
    }
    const recent = (attempts.get(key)||[]).filter(t=>t>now-60000)
    if (recent.length>=max) reject('Bir daqiqadan so‘ng qayta urinib ko‘ring.',429)
    attempts.set(key,[...recent,now])
  }

  app.use('/api',(req,res,next)=>{
    const token = req.headers.cookie?.match(/(?:^|;\s*)hunar=([a-f0-9]{64})(?:;|$)/)?.[1]
    if (token) {
      req.sessionKey = sessionKey(token)
      const row = get('SELECT id,name,email,phone FROM users JOIN sessions ON user=id WHERE token=? AND expires>?',req.sessionKey,Date.now())
      if (row && (persistent || (!row.email && !row.phone))) req.user = {...row,verified:false}
    }
    next()
  })
  app.post('/api/auth',async (req,res)=>{
    limit('ip:'+req.ip,30)
    const {action} = req.body || {}
    let id
    if (action === 'demo' && demo) {
      id = run("INSERT INTO users (name) VALUES ('Sinov foydalanuvchisi')").lastInsertRowid
    } else {
      if (!persistent) reject('Bu sinov sahifasida faqat vaqtinchalik hisob ishlaydi.',403)
      if (action !== 'login' && action !== 'register') reject('Kirish usulini tekshiring.')
      const identity = contact(req.body)
      const key = 'account:'+sessionKey(identity.email || identity.phone)
      limit(key,10)
      id = await authenticate(db,req.body,identity)
      attempts.delete(key)
    }
    const token = crypto.randomBytes(32).toString('hex')
    const now = Date.now()
    tx(()=>{
      run('DELETE FROM sessions WHERE expires<=? OR token=?',now,req.sessionKey || '')
      run('INSERT INTO sessions(token,user,expires) VALUES (?,?,?)',sessionKey(token),id,now+maxAge)
    })
    res.cookie('hunar',token,{...cookie,maxAge}).json({ok:true})
  })
  app.post('/api/logout',(req,res)=>{
    if (req.sessionKey) run('DELETE FROM sessions WHERE token=?',req.sessionKey)
    res.clearCookie('hunar',cookie).json({ok:true})
  })
  return persistent
}

module.exports = {authRoutes}
