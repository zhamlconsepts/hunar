const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {once} = require('node:events')
const {createApp} = require('../market')

async function fixture(t,options={}) {
  const storage = path.resolve(__dirname,'../storage')
  fs.mkdirSync(storage,{recursive:true})
  const dir = fs.mkdtempSync(path.join(storage,'test-'))
  const app = createApp({...options,dir})
  const server = app.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{
    server.close()
    app.locals.db.close()
    if(path.dirname(dir)===storage && path.basename(dir).startsWith('test-')) {
      fs.rmSync(dir,{recursive:true,force:true})
    }
  })
  const origin = 'http://127.0.0.1:'+server.address().port
  function client(){
    let cookie=''
    return async(endpoint,body,code=200,headers={})=>{
      const r = await fetch(origin+endpoint,{
        method:body?'POST':'GET',headers:{cookie,'Content-Type':'application/json',...headers},
        body:body?JSON.stringify(body):undefined
      })
      assert.equal(r.status,code,endpoint)
      if (r.headers.get('set-cookie')) cookie=r.headers.get('set-cookie').split(';')[0]
      return r.json().catch(()=>null)
    }
  }
  async function register(name){
    const api=client()
    await api('/api/auth',{action:'register',name,email:name+'@hunar.test',password:'some-pass-123'})
    return api
  }
  const seller=await register('usta')
  const buyer=await register('xaridor')
  const photo='data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'../public/images/3.webp')).toString('base64')
  const {id}=await seller('/api/products',{name:'Yog‘och stul',price:100000,description:'Yong‘oq daraxtidan ishlangan.',city:'Xiva',category:2,photo})
  return {seller,buyer,register,client,id,db:app.locals.db}
}

test('Hisob, e’lonlar va yopiq yozishmalar',async t=>{
  const {seller,buyer,client,id,register}=await fixture(t)
  const guest=client()
  await guest('/api/products',{},401)
  await guest('/api/orders',undefined,401)
  await buyer('/api/visibility',{id},404)
  await seller('/api/orders',{items:[{id,quantity:1}]},400)
  const {id:chat}=await buyer('/api/chats',{product:id})
  const url='/api/chats/'+chat
  await buyer(url,{text:'Qora rang bo‘lsin',amount:92000})
  const other=await register('begona')
  await other(url,undefined,404)
  await other(url,{text:'test'},404)
  assert.deepEqual(await other('/api/chats'),[])
  assert.equal((await seller('/api/chats'))[0].unread,1)
  const offer=(await seller(url)).messages[0]
  assert.equal(offer.text,'Qora rang bo‘lsin')
  assert.equal((await seller('/api/chats'))[0].unread,0)
  await buyer(url,{acceptId:offer.id},409)
  await seller(url,{amount:95000})
  await seller(url,{acceptId:offer.id},409)
  const updated=await buyer(url)
  assert.equal(updated.messages[0].status,'expired')
  const chosen=updated.messages[1].id
  await buyer(url,{acceptId:chosen})
  const line={id,quantity:1,price:1000,offer:chosen}
  await other('/api/orders',{items:[line]},400)
  await buyer('/api/orders',{items:[{...line,quantity:2}]},400)
  const order=await buyer('/api/orders',{items:[line]})
  assert.equal(order.total,95000)
  assert.equal(order.url,null)
  await buyer('/api/orders',{items:[line]},400)
  assert.deepEqual(await other('/api/orders'),[])
  const [item]=await seller('/api/orders')
  assert.equal(item.status,'demo')
  await buyer('/api/ship',{id:item.id},400)
  await seller('/api/ship',{id:item.id})
  await buyer('/api/ship',{id:item.id})
  assert.equal((await seller('/api/orders'))[0].state,'delivered')
  await seller('/api/visibility',{id})
  await buyer('/api/orders',{items:[{id,quantity:1}]},400)
  await buyer('/api/logout',{})
  await buyer(url,undefined,401)
  await buyer('/api/auth',{action:'login',email:'xaridor@hunar.test',password:'some-pass-123'})
  assert.equal((await buyer(url)).messages[1].order_id,order.id)
})

test('Payme test rejimida summani tekshirish, tasdiqlash, qaytarish va takroriy so‘rovlar',async t=>{
  const {buyer,seller,id,db,client}=await fixture(t,{mode:'sandbox',key:'placeholder',merchant:'shop',origin:'https://hunar.example'})
  const rpc=client()
  const auth={Authorization:'Basic '+Buffer.from('Paycom:placeholder').toString('base64')}
  const call=(method,params,headers=auth)=>rpc('/payme',{id:1,method,params},200,headers)
  await client()('/api/auth',{action:'demo'},400)
  assert.equal((await buyer('/api/home')).products.length,1)
  const order=await buyer('/api/orders',{items:[{id,quantity:2,price:10}],phone:'998000000000',address:'Namuna manzili'})
  assert.equal(order.total,200000)
  assert.equal(new URL(order.url).hostname,'test.paycom.uz')
  assert.match(Buffer.from(order.url.split('/').at(-1),'base64').toString(),/ac.order_id=1;a=20000000;/)
  const params={account:{order_id:String(order.id)},amount:20000000,id:'123456789012345678901234',time:Date.now()}
  assert.equal((await call('CheckPerformTransaction',params,{})).error.code,-32504)
  assert.equal((await call('CheckPerformTransaction',{...params,amount:100})).error.code,-31001)
  assert.equal((await call('CheckPerformTransaction',params)).result.allow,true)
  assert.deepEqual(await seller('/api/orders'),[])
  const created=await call('CreateTransaction',params)
  assert.equal(created.result.state,1)
  assert.deepEqual(await call('CreateTransaction',params),created)
  const next={...params,id:'987654321012345678901234'}
  assert.equal((await call('CreateTransaction',next)).error.code,-31008)
  assert.equal((await call('CancelTransaction',{...params,reason:5})).result.state,-1)
  await call('CreateTransaction',next)
  db.run('UPDATE payments SET time=? WHERE id=?',Date.now()-43201000,next.id)
  assert.equal((await call('PerformTransaction',next)).error.code,-31008)
  assert.equal((await call('CheckTransaction',next)).result.reason,4)
  const final={...params,id:'abcdef123456789012345678'}
  await call('CreateTransaction',final)
  const paid=await call('PerformTransaction',final)
  assert.equal(paid.result.state,2)
  assert.deepEqual(await call('PerformTransaction',final),paid)
  assert.equal((await seller('/api/orders'))[0].status,'paid')
  const cancel=await call('CancelTransaction',{...final,reason:5})
  assert.equal(cancel.result.state,-2)
  assert.deepEqual(await call('CancelTransaction',{...final,reason:5}),cancel)
  assert.equal((await buyer('/api/orders'))[0].status,'refunded')
  assert.equal((await call('GetStatement',{from:0,to:Date.now()})).result.transactions.length,3)
})

test('Bir nechta rakurs rasm, e’lonni o‘chirish va karta bilan to‘lash',async t=>{
  const {seller,buyer,register,id}=await fixture(t)
  const img1='data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'../public/images/1.webp')).toString('base64')
  const img2='data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'../public/images/2.webp')).toString('base64')

  // Multi-angle listing
  const created=await seller('/api/products',{
    name:'Ikki rakursli ko‘za',
    price:95000,
    description:'Oldindan va yonidan rasmga olingan sopol ko‘za.',
    city:'Rishton',
    category:3,
    photos:[img1,img2]
  })
  assert.equal(created.photos.length,2)
  const home=await buyer('/api/home')
  const multi=home.products.find(p=>p.id===created.id)
  assert.equal(multi.photos.length,2)

  // Non-owner cannot delete
  await buyer('/api/products/'+created.id,undefined,404)
  const other=await register('boshqa')
  await other('/api/products/delete',{id:created.id},404)

  // Card validation errors -> 400
  await buyer('/api/orders',{items:[{id:created.id,quantity:1}],paymentMethod:'card',card:{number:'1234',expiry:'12/28'}},400)
  await buyer('/api/orders',{items:[{id:created.id,quantity:1}],paymentMethod:'card',card:{number:'8600123456789010',expiry:'01/20'}},400)

  // Valid Uzcard card payment -> paid + masked card
  const paidOrder=await buyer('/api/orders',{
    items:[{id:created.id,quantity:1}],
    paymentMethod:'card',
    card:{number:'8600 1234 5678 9010',expiry:'12/28'}
  })
  assert.equal(paidOrder.status,'paid')
  assert.equal(paidOrder.cardMask,'Uzcard •••• 9010')
  assert.equal(paidOrder.url,null)

  const buyerOrders=await buyer('/api/orders')
  assert.equal(buyerOrders[0].card_mask,'Uzcard •••• 9010')

  // Delete product WITHOUT orders -> hard deleted
  const noOrderItem=await seller('/api/products',{
    name:'Buyurtmasiz buyum',
    price:55000,
    description:'Tez orada o‘chiriladigan namuna buyum.',
    city:'Xiva',
    category:8,
    photo:img1
  })
  await seller('/api/products/delete',{id:noOrderItem.id})
  assert.equal((await buyer('/api/home')).products.some(p=>p.id===noOrderItem.id),false)

  // Delete product WITH existing order -> hidden from home, order preserved
  await seller('/api/products/delete',{id:created.id})
  assert.equal((await buyer('/api/home')).products.some(p=>p.id===created.id),false)
  assert.equal((await buyer('/api/orders')).some(o=>o.product===created.id),true)

  // Seeded prices check (<= 250 000)
  assert.ok(home.products.filter(p=>p.sample).every(p=>p.price<=250000))
})
