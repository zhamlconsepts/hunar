module.exports = function chatRoutes(app, {get,run,all,tx}) {
  const info = `SELECT c.*, p.seller, p.name, p.photo, p.price, p.active,
    u.name AS customer, s.name AS artisan, s.sample FROM chats c
    JOIN products p ON c.product=p.id JOIN users u ON c.buyer=u.id JOIN users s ON p.seller=s.id`

  function find(req) {
    return get(info+' WHERE c.id=? AND (c.buyer=? OR p.seller=?)',Number(req.params.id),req.uid,req.uid)
  }
  function add(chat,sender,text,amount=null) {
    if (amount) run("UPDATE messages SET status='expired' WHERE chat=? AND status='pending'",chat)
    return run('INSERT INTO messages(chat,sender,text,amount,status,sent) VALUES(?,?,?,?,?,?)',
      chat,sender,text,amount,amount?'pending':null,Date.now()).lastInsertRowid
  }
  function accept(id) {
    run("UPDATE messages SET status='accepted' WHERE id=?",id)
  }

  app.get('/api/chats',(req,res) => {
    res.json(all(`SELECT view.*, m.text, m.amount, m.sent,
        (SELECT count(*) FROM messages WHERE chat=view.id AND sender!=? AND seen=0) AS unread
      FROM (${info} WHERE c.buyer=? OR p.seller=?) view
      JOIN messages m ON m.id=(SELECT max(id) FROM messages WHERE chat=view.id)
      ORDER BY m.id DESC`, req.uid,req.uid,req.uid))
  })
  app.post('/api/chats',(req,res) => {
    const product=Number(req.body.product)
    const p = get('SELECT * FROM products WHERE id=?',product)
    const buyer = p?.seller===req.uid ? Number(req.body.buyer) : req.uid
    if (!p || buyer===p.seller || ((!p.active || buyer!==req.uid) &&
      !get(`SELECT 1 FROM items JOIN orders o ON o.id=order_id WHERE buyer=? AND product=? AND o.status!='pending'`,buyer,product))) {
      return res.status(403).json({error:'Suhbatni ochib bo‘lmadi.'})
    }
    run('INSERT OR IGNORE INTO chats(buyer,product) VALUES (?,?)',buyer,product)
    res.json(get('SELECT id FROM chats WHERE buyer=? AND product=?',buyer,product))
  })
  app.get('/api/chats/:id',(req,res) => {
    const chat = find(req)
    if (!chat) return res.sendStatus(404)
    run('UPDATE messages SET seen=1 WHERE chat=? AND sender!=? AND seen=0',chat.id,req.uid)
    const messages = all(`SELECT m.*, i.order_id FROM messages m LEFT JOIN items i ON i.offer=m.id WHERE chat=? ORDER BY m.id`,chat.id)
    res.json({chat,messages})
  })
  app.post('/api/chats/:id',(req,res) => {
    const chat = find(req)
    if (!chat) return res.sendStatus(404)
    const {amount,acceptId,declineId} = req.body
    const text = typeof req.body.text === 'string' ? req.body.text.trim() : ''
    if (acceptId || declineId) {
      const offer = get("SELECT * FROM messages WHERE id=? AND chat=? AND status='pending' AND sender!=?",
        Number(acceptId || declineId),chat.id,req.uid)
      if (!offer) return res.status(409).json({error:'Taklif endi faol emas.'})
      if (acceptId) accept(offer.id)
      else run("UPDATE messages SET status='declined' WHERE id=?",offer.id)
    } else {
      if ((!text && !amount) || text.length>1200 ||
        (amount!=null && (!Number.isSafeInteger(amount) || amount<1000 || amount>1e9))) {
        return res.status(400).json({error:'Xabaringiz yoki taklif narxini tekshiring.'})
      }
      tx(() => {
        const id = add(chat.id,req.uid,text,amount)
        if (!chat.sample) return
        const minimum = Math.ceil(chat.price * 0.90/1000)*1000
        if (!amount) {
          add(chat.id,chat.seller,'Assalomu alaykum! O‘lcham, rang va boshqa istaklaringizni yozib qoldiring. Narxni kelishish uchun «Narx taklif qilish» tugmasini bosing.')
        } else if (amount>=minimum) {
          accept(id)
          add(chat.id,chat.seller,'Kelishdik! Endi taklifdagi narx bilan buyurtma berishingiz mumkin.')
        } else {
          add(chat.id,chat.seller,'Men shu narxda tayyorlab bera olaman. Sizga ma’qulmi?',minimum)
        }
      })
    }
    res.json({ok:true})
  })
}
