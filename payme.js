const { timingSafeEqual } = require('node:crypto')
const timeout = 12 * 60 * 60 * 1000

function checkoutURL(config, order) {
  const host = config.mode === 'live' ? 'checkout.paycom.uz' : 'test.paycom.uz'
  const params = `m=${config.merchant};ac.order_id=${order.id};a=${order.total*100};l=uz;c=${config.origin}/?orders=1`
  return 'https://' + host + '/' + Buffer.from(params).toString('base64')
}

const messages = {
  '-32504': ['Ruxsat yo‘q', 'Доступ запрещён', 'Access denied'],
  '-32601': ['Usul topilmadi', 'Метод не найден', 'Method not found'],
  '-32602': ['Parametrlar xato', 'Неверные параметры', 'Invalid params'],
  '-31050': ['Buyurtma topilmadi', 'Заказ не найден', 'Order not found'],
  '-31001': ['Summa xato', 'Неверная сумма', 'Invalid amount'],
  '-31003': ['Tranzaksiya topilmadi', 'Транзакция не найдена', 'Transaction not found'],
  '-31008': ['Amalni bajarib bo‘lmaydi', 'Невозможно выполнить операцию', 'Operation unavailable']
}

function error(code, data) {
  const [uz, ru, en] = messages[code]
  return {error: {code, data, message: {uz, ru, en}}}
}

function status(t) {
  const { create_time, perform_time, cancel_time, state, reason } = t
  return {transaction:String(t.order_id), create_time, perform_time, cancel_time, state, reason}
}

function paymeRoutes(app, db, config) {
  const {run, all, get, tx} = db
  const expected = Buffer.from('Basic ' + Buffer.from('Paycom:' + config.key).toString('base64'))

  function processRequest(method, p) {
    const now = Date.now()
    run('UPDATE payments SET state=-1, cancel_time=?, reason=4 WHERE state=1 AND time<=?', now, now-timeout)
    if (method === 'GetStatement') {
      if (![p.from,p.to].every(Number.isSafeInteger)) return error(-32602)
      return {result:{transactions:all('SELECT * FROM payments WHERE time BETWEEN ? AND ? ORDER BY time',p.from,p.to)
        .map(t => ({id:t.id, time:t.time, amount:t.amount, account:{order_id:String(t.order_id)}, ...status(t)}))}}
    }
    if (!['CheckPerformTransaction','CreateTransaction','PerformTransaction','CancelTransaction','CheckTransaction'].includes(method)) return error(-32601, method)
    if (method !== 'CheckPerformTransaction' && (typeof p.id !== 'string' || !p.id.length)) return error(-32602)
    const t = typeof p.id === 'string' && get('SELECT * FROM payments WHERE id=?', p.id)
    if (method === 'CheckPerformTransaction' || method === 'CreateTransaction') {
      const id = Number(p.account?.order_id)
      const order = Number.isSafeInteger(id) && get('SELECT * FROM orders WHERE id=? AND mode=?',id,config.mode)
      if (!order) return error(-31050,'order_id')
      if (order.total*100 !== p.amount) return error(-31001)
      if (t) {
        if (t.order_id !== id || t.state !== 1) return error(-31008)
        return {result:status(t)}
      }
      if (order.status !== 'pending' || get('SELECT 1 FROM payments WHERE order_id=? AND state>0',id)) return error(-31008)
      if (method === 'CheckPerformTransaction') return {result: {allow:true}}
      if (!Number.isSafeInteger(p.time)) return error(-32602)
      if (p.time <= now-timeout || p.time > now+300000) return error(-31008)
      run('INSERT INTO payments(id,order_id,time,amount,create_time,state) VALUES (?,?,?,?,?,1)',p.id,id,p.time,p.amount,now)
    } else {
      if (!t) return error(-31003)
      if (method === 'PerformTransaction') {
        if (t.state < 0) return error(-31008)
        if (t.state === 1) {
          run('UPDATE payments SET state=2, perform_time=? WHERE id=?',now,t.id)
          run("UPDATE orders SET status='paid' WHERE id=?",t.order_id)
        }
      }
      if (method === 'CancelTransaction' && t.state > 0) {
        if (!Number.isInteger(p.reason)) return error(-32602)
        run('UPDATE payments SET state=-state, cancel_time=?, reason=? WHERE id=?',now,p.reason,t.id)
        if (t.state === 2) run("UPDATE orders SET status='refunded' WHERE id=?",t.order_id)
      }
    }
    return {result:status(get('SELECT * FROM payments WHERE id=?',p.id))}
  }

  app.post('/payme', (req,res) => {
    const auth = Buffer.from(req.get('authorization') || '')
    const {id, method, params} = req.body || {}
    if (expected.length !== auth.length || !timingSafeEqual(expected,auth)) return res.json({id,...error(-32504)})
    const response = tx(() => processRequest(method,params || {}))
    res.json({id,...response})
  })
}

module.exports = { checkoutURL, paymeRoutes }
