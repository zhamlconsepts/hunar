const express = require('express')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const crypto = require('node:crypto')
const {authRoutes} = require('./auth')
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
function parsePhotos(row) {
  if (row.photos) {
    try {
      const list = JSON.parse(row.photos)
      if (Array.isArray(list) && list.length) return list
    } catch {}
  }
  return row.photo ? [row.photo] : []
}
function detectCardBrand(digits) {
  if (/^(8600|5614|6262)/.test(digits)) return 'Uzcard'
  if (/^9860/.test(digits)) return 'Humo'
  if (/^4/.test(digits)) return 'Visa'
  if (/^5[1-5]/.test(digits)) return 'Mastercard'
  return 'Karta'
}
function validateCard(card) {
  check(card && typeof card === 'object', 'Karta ma’lumotlarini kiriting.')
  const digits = String(card.number || '').replace(/\D/g, '')
  check(/^\d{16}$/.test(digits), 'Karta raqami 16 ta raqamdan iborat bo‘lishi kerak.')
  const expiry = String(card.expiry || '').trim()
  const expMatch = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry)
  check(expMatch, 'Amal qilish muddatini OO/YY shaklida kiriting (masalan, 12/28).')
  const now = new Date()
  const expYear = 2000 + Number(expMatch[2])
  const expMonth = Number(expMatch[1])
  const curYear = now.getFullYear()
  const curMonth = now.getMonth() + 1
  check(expYear > curYear || (expYear === curYear && expMonth >= curMonth), 'Karta amal qilish muddati tugagan.')
  const brand = detectCardBrand(digits)
  if (brand === 'Visa' || brand === 'Mastercard') {
    const cvc = String(card.cvc || '').trim()
    check(/^\d{3,4}$/.test(cvc), 'Visa/Mastercard uchun 3 xonali CVC kodini kiriting.')
  }
  return {
    brand,
    mask: `${brand} •••• ${digits.slice(-4)}`
  }
}

function createApp(config = {}, app = express()) {
  const {mode = 'demo', storageRoot = path.join(__dirname, 'storage'), dir = path.join(storageRoot, mode)} = config
  const demo = mode === 'demo'
  if (!demo && (!['live','sandbox'].includes(mode) || !config.key || !config.merchant || !/^https:\/\/[^/;]+$/.test(config.origin))) {
    throw Error('Payme sozlamalarini tekshiring.')
  }
  const relative = path.relative(path.join(__dirname,'public'),dir)
  if (relative !== '..' && !relative.startsWith('..'+path.sep) && !path.isAbsolute(relative)) {
    throw Error('HUNAR_STORAGE_DIR public papkasidan tashqarida bo‘lishi kerak.')
  }
  const photosDir = path.join(dir,'photos')
  fs.mkdirSync(photosDir, {recursive:true})
  const db = openDatabase(path.join(dir,'hunar.db'),demo)
  const {get,all,run,tx} = db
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
  app.get('/photos/:file',(req,res)=>{
    if(!/^[a-f0-9-]{36}\.webp$/.test(req.params.file)) return res.sendStatus(404)
    res.sendFile(req.params.file,{root:photosDir,immutable:true,maxAge:'7d'})
  })
  if (!demo) {
    app.use('/payme', express.json({type:'*/*'}))
    paymeRoutes(app,db,config)
  }
  app.use('/api', (req,res,next) => {
    res.set('Cache-Control','no-store')
    if (req.method !== 'GET') {
      check(req.is('application/json') && req.get('sec-fetch-site') !== 'cross-site', 'So‘rovga ruxsat yo‘q.', 403)
    }
    next()
  })
  app.use(['/api/auth','/api/logout'],express.json({limit:'8kb'}))
  const authPersistent = authRoutes(app,db,config,demo)
  app.use('/api/products',(req,res,next)=>{
    check(req.user,'Hisobingizga kiring.',401)
    next()
  },express.json({limit:'25mb'}))
  app.use('/api',express.json({limit:'64kb'}))

  const catalogSQL = `SELECT p.*, u.name AS artisan, u.sample FROM products p JOIN users u ON u.id=p.seller`
  app.get('/api/home', (req,res) => {
    const rows = all(catalogSQL+' WHERE COALESCE(p.deleted,0)=0 AND (p.active=1 OR p.seller=?) ORDER BY u.sample, CASE WHEN u.sample THEN p.id ELSE -p.id END',req.user?.id || 0)
    const products = rows.map(row => ({...row, photos: parsePhotos(row)}))
    res.json({products,categories,user:req.user || null,mode,authPersistent,preview:Boolean(config.preview),temporary:Boolean(config.serverless)})
  })
  app.use('/api',(req,res,next) => {
    check(req.user,'Hisobingizga kiring.',401)
    req.uid=req.user.id
    next()
  })

  app.post('/api/products', async(req,res) => {
    const {name,description,category,city,price,custom,photo,photos} = req.body
    const values = [req.uid,str(name,3,90),str(description,10,1400),num(category,categories.length-1),str(city,2,60),num(price,1e9,1000),custom?1:0]
    const rawList = Array.isArray(photos) && photos.length ? photos : photo ? [photo] : []
    check(rawList.length >= 1 && rawList.length <= 5, 'Kamida 1 ta va ko‘pi bilan 5 ta rasm yuklang.')

    const savedFiles = []
    try {
      for (const raw of rawList) {
        check(typeof raw === 'string' && /^data:image\/(?:png|jpeg|webp);base64,/.test(raw), 'JPG, PNG yoki WebP rasm yuklang.')
        const file = crypto.randomUUID()+'.webp'
        const img = sharp(Buffer.from(raw.split(',')[1],'base64'),{limitInputPixels:40000000})
        const {format} = await img.metadata()
        check(['jpeg','png','webp'].includes(format))
        await img.rotate().resize(1200,1200,{fit:'inside',withoutEnlargement:true}).webp({quality:88}).toFile(path.join(photosDir,file))
        savedFiles.push(file)
      }
    } catch (e) {
      for (const file of savedFiles) {
        fs.rmSync(path.join(photosDir, file), {force: true})
      }
      if (e.userMessage) throw e
      check(false,'Rasmni o‘qib bo‘lmadi. Boshqa rasm tanlang.')
    }

    const savedUrls = savedFiles.map(file => '/photos/'+file)
    const result = run(
      'INSERT INTO products(seller,name,description,category,city,price,custom,photo,photos) VALUES(?,?,?,?,?,?,?,?,?)',
      ...values, savedUrls[0], JSON.stringify(savedUrls)
    )
    res.json({id:result.lastInsertRowid, photo:savedUrls[0], photos:savedUrls})
  })

  function removeProduct(req, res, productId) {
    const id = num(productId)
    const existing = get('SELECT * FROM products WHERE id=? AND seller=? AND COALESCE(deleted,0)=0', id, req.uid)
    check(existing, 'E’lon topilmadi.', 404)
    const hasOrders = Boolean(get('SELECT 1 FROM items WHERE product=? LIMIT 1', id))

    tx(() => {
      if (hasOrders) {
        run('UPDATE products SET active=0, deleted=1 WHERE id=? AND seller=?', id, req.uid)
      } else {
        run('DELETE FROM messages WHERE chat IN (SELECT id FROM chats WHERE product=?)', id)
        run('DELETE FROM chats WHERE product=?', id)
        run('DELETE FROM products WHERE id=? AND seller=?', id, req.uid)
      }
    })

    if (!hasOrders) {
      for (const url of parsePhotos(existing)) {
        const match = /^\/photos\/([a-f0-9-]{36}\.webp)$/.exec(url)
        if (match) fs.rmSync(path.join(photosDir, match[1]), {force: true})
      }
    }
    res.json({ok:true, deletedId:id})
  }

  app.delete('/api/products/:id', (req,res) => removeProduct(req, res, Number(req.params.id)))
  app.post('/api/products/delete', (req,res) => removeProduct(req, res, Number(req.body?.id)))

  app.post('/api/visibility',(req,res) => {
    check(run('UPDATE products SET active=1-active WHERE id=? AND seller=? AND COALESCE(deleted,0)=0',num(req.body.id),req.uid).changes,'E’lon topilmadi.',404)
    res.json({ok:true})
  })

  require('./chat')(app,db)

  app.post('/api/orders',(req,res) => {
    const {items,note='',address='',phone='',paymentMethod='demo',card=null} = req.body
    check(Array.isArray(items) && items.length>=1 && items.length<=50)
    const isCardPay = paymentMethod === 'card' || Boolean(card)
    const cardInfo = isCardPay ? validateCard(card) : null
    const delivery = str(address,demo?0:6,240)
    const contact = str(phone,0,22)
    if (!demo) check(/^\+?\d{9,15}$/.test(contact.replace(/[ ()-]/g,'')),'Telefon raqamingizni tekshiring.')
    const order = tx(() => {
      let total = 0
      const lines = items.map(item => {
        const p = get('SELECT * FROM products WHERE active=1 AND COALESCE(deleted,0)=0 AND id=?',num(item.id))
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
      const orderStatus = isCardPay && demo ? 'paid' : (demo ? 'demo' : 'pending')
      const methodLabel = isCardPay ? 'card' : (demo ? 'demo' : 'payme')
      const now = Date.now()
      const id = run(
        'INSERT INTO orders(buyer,total,created,address,phone,status,note,mode,payment_method,card_mask) VALUES (?,?,?,?,?,?,?,?,?,?)',
        req.uid,total,now,delivery,contact,orderStatus,str(note,0,500),mode,methodLabel,cardInfo?.mask || null
      ).lastInsertRowid
      for (const line of lines) run('INSERT INTO items(order_id,product,quantity,price,offer) VALUES(?,?,?,?,?)',id,...line)
      if (isCardPay && demo) {
        run('INSERT INTO payments(id,order_id,time,amount,create_time,perform_time,state) VALUES (?,?,?,?,?,?,2)',
          'card_'+crypto.randomUUID(), id, now, total*100, now, now)
      }
      return {id,total,status:orderStatus,paymentMethod:methodLabel,cardMask:cardInfo?.mask || null}
    })
    const payUrl = demo || (isCardPay && order.status === 'paid') ? null : checkoutURL(config,order)
    res.json({...order,url:payUrl})
  })
  app.get('/api/orders',(req,res) => {
    const rows = all(`SELECT i.*, o.buyer, o.status, o.note, o.created, o.address, o.phone, o.total,
        o.payment_method, o.card_mask,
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
  const serverless=env.VERCEL==='1' || Boolean(env.VERCEL_ENV)
  const port=Number(env.PORT || env.HUNAR_PORT || 3100)
  const host=env.HUNAR_HOST || (env.PORT || env.NODE_ENV==='production' ? '0.0.0.0' : '127.0.0.1')
  const proxyHops=Number(env.TRUST_PROXY_HOPS || (serverless?1:0))
  if(!Number.isInteger(port) || port<0 || port>65535) throw Error('PORT noto‘g‘ri')
  if(!Number.isInteger(proxyHops) || proxyHops<0) throw Error('TRUST_PROXY_HOPS noto‘g‘ri')
  return {host,port,config:{
    serverless, mode:serverless?'demo':env.PAYMENT_MODE || 'demo', origin:env.SITE_ORIGIN,
    merchant:env.PAYME_MERCHANT_ID, key:env.PAYME_KEY,
    // Function instances have a read-only application directory and no shared disk.
    storageRoot:serverless ? path.join(os.tmpdir(),'hunar') :
      env.HUNAR_STORAGE_DIR ? path.resolve(env.HUNAR_STORAGE_DIR) : undefined,
    proxyHops,secureCookies:(serverless && env.VERCEL_ENV!=='development') || env.SECURE_COOKIES==='true'
  }}
}

module.exports = {createApp,runtimeSettings}
