const express = require('express')
const path = require('node:path')
const fs = require('node:fs')
const crypto = require('node:crypto')
const scrypt = require('node:util').promisify(crypto.scrypt)
const sharp = require('sharp')
const {openDatabase} = require('./database')
const {categories} = require('./catalog')
const {checkoutURL, paymeRoutes} = require('./payme')

function check(ok, message = 'Ma’lumotlarni tekshiring.', status = 400) {
  if (!ok) throw Object.assign(new Error(message), {status, userMessage:message})
}
function str(value, min, max) {
  check(typeof value === 'string' && value.trim().length >= min && value.trim().length <= max)
  return value.trim()
}
function num(value, max = 1e9, min = 1) {
  check(Number.isSafeInteger(value) && value >= min && value <= max)
  return value
}
function createApp(config = {}) {
  const {mode = 'demo', storageRoot = path.join(__dirname, 'storage'), dir = path.join(storageRoot, mode)} = config
  const demo = mode === 'demo'
  if (!demo && (!['live','sandbox'].includes(mode) || !config.key || !config.merchant || !/^https:\/\/[^/;]+$/.test(config.origin))) {
    throw Error('Payme sozlamalarini tekshiring.')
  }
  const relative = path.relative(path.join(__dirname,'public'),dir)
  if (relative !== '..' && !relative.startsWith('..'+path.sep) && !path.isAbsolute(relative)) {
    throw Error('HUNAR_STORAGE_DIR public papkasidan tashqarida bo‘lishi kerak.')
  }
  fs.mkdirSync(path.join(dir,'photos'), {recursive:true})
  const db = openDatabase(path.join(dir,'hunar.db'),demo)
  const {get,all,run,tx} = db
  const app = express()
  app.locals.db = db
  app.disable('x-powered-by')
  if (config.proxyHops) app.set('trust proxy',config.proxyHops)
  app.use((req,res,next) => {
    res.set('X-Content-Type-Options','nosniff')
    res.set('Referrer-Policy','same-origin')
    res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    next()
  })
  app.get('/healthz',(req,res)=>{
    res.set('Cache-Control','no-store')
    try {
      get('SELECT 1 FROM products LIMIT 1')
      res.json({ok:true})
    } catch {
      res.status(503).json({ok:false})
    }
  })
  app.use(express.static(path.join(__dirname,'public')))
  for (const name of ['dm-sans','lora']) {
    app.use('/fonts',express.static(path.join(__dirname,'node_modules/@fontsource-variable',name,'files')))
  }
  app.use('/photos',express.static(path.join(dir,'photos'),{immutable:true,maxAge:'7d'}))
  if (!demo) {
    app.use('/payme', express.json({type:'*/*'}))
    paymeRoutes(app,db,config)
  }
  app.use('/api', (req,res,next) => {
    res.set('Cache-Control','no-store')
    if (req.method !== 'GET') {
      check(req.is('application/json') && req.get('sec-fetch-site') !== 'cross-site', 'So‘rovga ruxsat yo‘q.', 403)
    }
    req.token = req.headers.cookie?.match(/(?:^|;\s*)hunar=([a-f0-9]{64})(?:;|$)/)?.[1]
    if (req.token) req.user = get('SELECT id,name,email FROM users JOIN sessions ON user=id WHERE token=? AND expires>?',req.token,Date.now())
    next()
  })
  app.use('/api/products',(req,res,next)=>{
    check(req.user,'Hisobingizga kiring.',401)
    next()
  },express.json({limit:'9mb'}))
  app.use('/api',express.json({limit:'64kb'}))

  const catalogSQL = `SELECT p.*, u.name AS artisan, u.sample FROM products p JOIN users u ON u.id=p.seller`
  app.get('/api/home', (req,res) => {
    const products = all(catalogSQL+' WHERE active=1 OR seller=? ORDER BY sample, CASE WHEN sample THEN p.id ELSE -p.id END',req.user?.id || 0)
    res.json({products,categories,user:req.user || null,mode,preview:Boolean(config.preview)})
  })
  const attempts = new Map()
  const cookie = {httpOnly:true,sameSite:'lax',secure:!demo || Boolean(config.secureCookies),path:'/'}
  let lastCleanup = 0
  app.post('/api/auth', async(req,res) => {
    const now = Date.now()
    if (now-lastCleanup > 60000) {
      for(const [ip,times] of attempts) if(times.at(-1)<now-60000) attempts.delete(ip)
      lastCleanup=now
    }
    const recent = (attempts.get(req.ip)||[]).filter(t => t>now-60_000)
    check(recent.length<30,'Bir daqiqadan so‘ng qayta urinib ko‘ring.',429)
    attempts.set(req.ip,[...recent,now])
    const {action,email,password,name} = req.body
    if(config.preview) check(action==='demo','Wi-Fi sinovida vaqtinchalik hisobdan foydalaning.')
    let id
    if (action === 'demo' && demo) {
      id = run("INSERT INTO users (name) VALUES ('Sinov foydalanuvchisi')").lastInsertRowid
    } else {
      const mail = str(email,5,180).toLowerCase()
      check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail),'Email manzilini tekshiring.')
      check(typeof password==='string' && password.length>=8 && password.length<=128,'Parol 8–128 ta belgidan iborat bo‘lsin.')
      const row = get('SELECT * FROM users WHERE email=?',mail)
      const salt = row?.password.split(':')[0] || crypto.randomBytes(16).toString('hex')
      const key = await scrypt(password,salt,64)
      if (action === 'register') {
        check(!get('SELECT id FROM users WHERE email=?',mail),'Ushbu email band. Hisobingizga kiring.',409)
        id = run('INSERT INTO users(name,email,password) VALUES (?,?,?)',str(name,2,60),mail,salt+':'+key.toString('hex')).lastInsertRowid
      } else {
        check(action==='login' && row && crypto.timingSafeEqual(key, Buffer.from(row.password.split(':')[1],'hex')),'Email yoki parol noto‘g‘ri.',401)
        id = row.id
      }
    }
    const token = crypto.randomBytes(32).toString('hex')
    const maxAge = 30*86400000
    run('DELETE FROM sessions WHERE expires<=? OR token=?',now,req.token || '')
    run('INSERT INTO sessions VALUES (?,?,?)',token,id,now+maxAge)
    res.cookie('hunar',token,{...cookie,maxAge}).json({ok:true})
  })
  app.use('/api',(req,res,next) => {
    check(req.user,'Hisobingizga kiring.',401)
    req.uid=req.user.id
    next()
  })
  app.post('/api/logout',(req,res) => {
    run('DELETE FROM sessions WHERE token=?',req.token)
    res.clearCookie('hunar',cookie).json({ok:true})
  })
  app.post('/api/products', async(req,res) => {
    const {name,description,category,city,price,custom,photo} = req.body
    const values = [req.uid,str(name,3,90),str(description,10,1400),num(category,categories.length-1),str(city,2,60),num(price,1e9,1000),custom?1:0]
    check(typeof photo==='string' && /^data:image\/(?:png|jpeg|webp);base64,/.test(photo),'JPG, PNG yoki WebP rasm yuklang.')
    const file = crypto.randomUUID()+'.webp'
    try {
      const img = sharp(Buffer.from(photo.split(',')[1],'base64'),{limitInputPixels:40000000})
      const {format} = await img.metadata()
      check(['jpeg','png','webp'].includes(format))
      await img.rotate().resize(1200,1200,{fit:'inside',withoutEnlargement:true}).webp({quality:88}).toFile(path.join(dir,'photos',file))
    } catch {
      check(false,'Rasmni o‘qib bo‘lmadi. Boshqa rasm tanlang.')
    }
    const result = run('INSERT INTO products(seller,name,description,category,city,price,custom,photo) VALUES(?,?,?,?,?,?,?,?)',...values,'/photos/'+file)
    res.json({id:result.lastInsertRowid})
  })
  app.post('/api/visibility',(req,res) => {
    check(run('UPDATE products SET active=1-active WHERE id=? AND seller=?',num(req.body.id),req.uid).changes,'E’lon topilmadi.',404)
    res.json({ok:true})
  })

  require('./chat')(app,db)

  app.post('/api/orders',(req,res) => {
    const {items,note='',address='',phone=''} = req.body
    check(Array.isArray(items) && items.length>=1 && items.length<=50)
    const delivery = str(address,demo?0:6,240)
    const contact = str(phone,0,22)
    if (!demo) check(/^\+?\d{9,15}$/.test(contact.replace(/[ ()-]/g,'')),'Telefon raqamingizni tekshiring.')
    const order = tx(() => {
      let total = 0
      const lines = items.map(item => {
        const p = get('SELECT * FROM products WHERE active=1 AND id=?',num(item.id))
        check(p && p.seller !== req.uid,'Bu buyumni xarid qilib bo‘lmaydi.')
        const quantity = num(item.quantity,50)
        let price = p.price
        if (item.offer) {
          const offer = get(`SELECT m.* FROM messages m JOIN chats c ON m.chat=c.id
            WHERE c.buyer=? AND c.product=? AND m.id=? AND m.status='accepted'
            AND NOT EXISTS(SELECT 1 FROM items WHERE offer=m.id)`, req.uid,p.id,num(item.offer))
          check(offer && quantity===1 && items.length===1,'Bu taklif ishlatilgan yoki amal qilmaydi.')
          price=offer.amount
        }
        total += price*quantity
        return [p.id,quantity,price,item.offer || null]
      })
      const id = run('INSERT INTO orders(buyer,total,created,address,phone,status,note,mode) VALUES (?,?,?,?,?,?,?,?)',
        req.uid,total,Date.now(),delivery,contact,demo?'demo':'pending',str(note,0,500),mode).lastInsertRowid
      for (const line of lines) run('INSERT INTO items(order_id,product,quantity,price,offer) VALUES(?,?,?,?,?)',id,...line)
      return {id,total}
    })
    res.json({...order,url:demo?null:checkoutURL(config,order)})
  })
  app.get('/api/orders',(req,res) => {
    const rows = all(`SELECT i.*, o.buyer, o.status, o.note, o.created, o.address, o.phone, o.total,
        p.seller, p.name, p.photo, b.name AS customer, s.name AS artisan,
        (SELECT id FROM chats WHERE buyer=o.buyer AND product=i.product) AS chat
      FROM items i JOIN orders o ON i.order_id=o.id JOIN products p ON p.id=i.product
      JOIN users b ON b.id=o.buyer JOIN users s ON s.id=p.seller
      WHERE o.buyer=? OR (p.seller=? AND o.status!='pending') ORDER BY o.id DESC`,req.uid,req.uid)
    for (const row of rows) {
      if (row.seller===req.uid) delete row.total
      if (row.status==='pending') row.url=checkoutURL(config,{id:row.order_id,total:row.total})
    }
    res.json(rows)
  })
  app.post('/api/ship',(req,res) => {
    const item = get(`SELECT i.*, p.seller, o.buyer, o.status FROM items i JOIN products p ON p.id=i.product
      JOIN orders o ON o.id=i.order_id WHERE i.id=?`,num(req.body.id))
    check(item && ['paid','demo'].includes(item.status))
    const state = item.state==='new' && item.seller===req.uid ? 'shipped' :
      item.state==='shipped' && item.buyer===req.uid ? 'delivered' : null
    check(state,'Buyurtma holatini o‘zgartirib bo‘lmadi.')
    run('UPDATE items SET state=? WHERE id=?',state,item.id)
    res.json({ok:true})
  })
  app.use((err,req,res,next) => {
    if (!err.status) console.error(err)
    res.status(err.status || 500).json({error:err.userMessage || (err.status===413?'Fayl juda katta.':'So‘rovni bajarib bo‘lmadi.')})
  })
  return app
}

function runtimeSettings(env) {
  const port=Number(env.PORT || env.HUNAR_PORT || 3100)
  const host=env.HUNAR_HOST || (env.PORT || env.NODE_ENV==='production' ? '0.0.0.0' : '127.0.0.1')
  const proxyHops=Number(env.TRUST_PROXY_HOPS || 0)
  if(!Number.isInteger(port) || port<0 || port>65535) throw Error('PORT noto‘g‘ri')
  if(!Number.isInteger(proxyHops) || proxyHops<0) throw Error('TRUST_PROXY_HOPS noto‘g‘ri')
  return {host,port,config:{
    mode:env.PAYMENT_MODE || 'demo', origin:env.SITE_ORIGIN,
    merchant:env.PAYME_MERCHANT_ID, key:env.PAYME_KEY,
    storageRoot:env.HUNAR_STORAGE_DIR ? path.resolve(env.HUNAR_STORAGE_DIR) : undefined,
    proxyHops,secureCookies:env.SECURE_COOKIES==='true'
  }}
}

if (require.main === module) {
  const file = path.join(__dirname,'.env')
  if (fs.existsSync(file)) process.loadEnvFile(file)
  const {host,port,config}=runtimeSettings(process.env)
  const app=createApp(config)
  const server=app.listen(port,host,()=>console.log('Hunar — http://'+host+':'+server.address().port))
  function shutdown(){
    server.close(()=>app.locals.db.close())
    setTimeout(()=>server.closeAllConnections(),20000).unref()
  }
  process.once('SIGTERM',shutdown)
  process.once('SIGINT',shutdown)
}
module.exports = {createApp,runtimeSettings}
