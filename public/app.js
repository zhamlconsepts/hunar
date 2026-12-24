import {installApp} from './install.js'
import {icon,categoryIcon} from './icons.js'

const $ = selector => document.querySelector(selector)
const modal = $('#modal')
const escape = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money = n => Number(n).toLocaleString('en-US').replaceAll(',',' ')+' so‘m'
const date = time => new Date(time).toLocaleString('uz-UZ',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
const normal = s => s.toLowerCase().replace(/['’‘`ʻʼ]/g,'').trim()
const product = id => data.products.find(p=>p.id===Number(id))
const btn = (action,label,svg='',id='',cls='outline') => `<button class="${cls}" data-act="${action}" data-id="${id}">${svg?icon(svg):''}${label}</button>`
const iconBtn = (action,svg,label,id='',cls='round') => `<button class="${cls}" data-act="${action}" data-id="${id}" aria-label="${label}" title="${label}">${icon(svg)}</button>`
const photo = (p,cls='thumb') => `<img class="${cls}" src="${p.photo}" alt="${escape(p.name)}">`
const avatar = n => `<span class="avatar">${escape(n.slice(0,1).toUpperCase())}</span>`
const options = (list,val,offset=0) => list.map((name,i)=>`<option value="${i+offset}" ${i+offset===val?'selected':''}>${escape(name)}</option>`).join('')
let data = {products:[],categories:[]}, user, fav = [], cart = {}, category = 0, filters = {}, favoritesOnly = false, limit=8, makerId
let noticeTimer, activeView, afterAuth, onBack, sessionKey, checkoutItems, fromCart, currentChat, lastChat, inboxKey, fileContent
const phone=matchMedia('(max-width:760px)')
const scrollMode=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
let offline=false
const demo = () => data.mode==='demo'
const isMine = p => user && p.seller===user.id

async function api(path,body) {
  if(offline && path!=='home') throw Error('Bu amal uchun internetga ulaning.')
  const res = await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  const json = await res.json().catch(()=>({}))
  if (!res.ok) throw Error(json.error || 'Ma’lumotlarni olishda xato yuz berdi.')
  return json
}
function error(e) {
  const msg = e.message==='Failed to fetch'?'Server bilan aloqa uzildi. Qayta urinib ko‘ring.':e.message
  const field = modal.open && modal.querySelector('.error')
  if (field) field.textContent = msg
  else notify(msg)
}
function notify(text) {
  clearTimeout(noticeTimer)
  const n = $('#notice')
  const host=modal.open?modal:document.body
  host.append(n)
  n.textContent = text
  n.hidden = false
  noticeTimer = setTimeout(()=>n.hidden=true,3200)
}
function close() {
  activeView = ''
  if(modal.contains($('#notice'))) document.body.append($('#notice'))
  modal.close()
  if(history.state?.hunarPanel) history.back()
}
function view(key,title,content,cls='',back) {
  if(modal.contains($('#notice'))) document.body.append($('#notice'))
  if(phone.matches && !history.state?.hunarPanel) history.pushState({hunarPanel:true},'')
  modal.dataset.view=key
  activeView = key
  onBack=back
  modal.className = cls
  modal.innerHTML=`<div class="modal-header">${back?iconBtn('back','back','Ortga'):''}<h2 id="title">${escape(title)}</h2>${iconBtn('close','close','Yopish')}</div>
    <div class="body">${content}<p role="alert" class="error"></p></div>`
  modal.querySelectorAll('input[type=number]').forEach(input=>input.inputMode='numeric')
  if (!modal.open) modal.showModal()
  modal.scrollTop=0
}
function empty(svg,title,body,action='browse',label='Katalogga o‘tish') {
  return `<div class="empty">${icon(svg)}<h3>${title}</h3><p>${body}</p>${btn(action,label,'','','primary')}</div>`
}
function badge(sel,n) {
  $(sel).hidden=!n
  $(sel).textContent=n || ''
  const mobile=$('#phone-'+sel.slice(1))
  if(mobile) { mobile.hidden=!n;mobile.textContent=n>99?'99+':n||'' }
}
function updateBag() {
  if(sessionKey) {
    try { localStorage.setItem(sessionKey,JSON.stringify({cart,fav})) } catch {}
  }
  badge('#liked',fav.length)
  badge('#count',Object.values(cart).reduce((s,n)=>s+n,0))
  for(const tab of $('#tabs').querySelectorAll('button')) {
    if(tab.dataset.act===(favoritesOnly?'favorites':'home')) tab.setAttribute('aria-current','page')
    else tab.removeAttribute('aria-current')
  }
  $('.nav-icons [data-act="favorites"]').classList.toggle('selected',favoritesOnly)
}
async function load(merge=false) {
  const guest = !user
  try {
    data=await api('home')
    offline=false
    // The home response also contains account data and unpublished listings. Never cache it as-is.
    const products=data.products.filter(p=>p.active).map(({id,category,name,price,city,photo,description,custom,artisan,active,sample})=>
      ({id,category,name,price,city,photo,description,custom,artisan,active,sample}))
    try { localStorage.setItem('hunar-public',JSON.stringify({products,categories:data.categories,mode:data.mode})) } catch {}
  } catch(e) {
    const saved=localStorage.getItem('hunar-public')
    if(!saved || merge || !(e instanceof TypeError)) throw e
    data=JSON.parse(saved)
    offline=true
  }
  $('#offline').hidden=!offline
  document.body.classList.toggle('offline',offline)
  user = data.user
  const switchTo='hunar:'+(user?.id || 'guest')
  if (sessionKey!==switchTo) {
    const saved = JSON.parse(localStorage.getItem(switchTo)||'{}')
    if (guest && merge) {
      cart={...saved.cart,...cart}
      fav=[...new Set([...(saved.fav||[]),...fav])]
      localStorage.removeItem('hunar:guest')
    } else {
      cart=saved.cart || {}
      fav=saved.fav || []
    }
    sessionKey=switchTo
  }
  for(const id in cart) if (!product(id)?.active || isMine(product(id))) delete cart[id]
  if (!offline) fav=fav.filter(id=>product(id)?.active)
  $('#mode').textContent=data.temporary?'Vaqtinchalik sinov · Ma’lumotlar o‘chishi mumkin':demo()?'Sinov rejimi · Pul yechilmaydi':data.mode==='sandbox'?'Payme · Sinov rejimi':'Onlayn to‘lov · Payme'
  $('#account-name').textContent=user?user.name.split(' ')[0]:'Kirish'
  $('.account').setAttribute('aria-label',user?'Profil':'Kirish')
  drawCategories()
  drawGrid()
  refreshInbox().catch(()=>{})
}

function drawCategories() {
  const scroll=$('#categories').scrollLeft
  $('#categories').innerHTML=data.categories.map((name,i)=>`<button data-act="category" data-id="${i}" aria-pressed="${i===category}"><span>${categoryIcon(i)}</span>${name}</button>`).join('')
  $('#categories').scrollLeft=category?scroll:0
}
function heart(p) {
  const isFav=fav.includes(p.id)
  return iconBtn('like','heart',isFav?'Sevimlilardan olib tashlash':'Sevimlilarga qo‘shish',p.id,'round like'+(isFav?' selected':''))
}
function drawGrid() {
  updateBag()
  const q=normal($('#query').value)
  const sort=$('#sort').value
  const heading = favoritesOnly?'Sevimlilar':makerId?'Ustaning buyumlari':q?'Qidiruv natijalari':category?data.categories[category]:'Siz uchun'
  $('#heading').textContent=heading
  document.body.classList.toggle('compact',Boolean(favoritesOnly||q||makerId||category||Object.values(filters).some(Boolean)))
  let rows=data.products.filter(p=>p.active && (!category || p.category===category) &&
    (!makerId || makerId===p.seller) && (!favoritesOnly || fav.includes(p.id)) &&
    (!filters.city || filters.city===p.city) && (!filters.min || p.price>=filters.min) &&
    (!filters.max || p.price<=filters.max) && (!filters.type || String(p.custom)===filters.type) &&
    normal([p.name,p.artisan,p.city,data.categories[p.category],p.description].join(' ')).includes(q))
  if(sort==='new') rows.sort((a,b)=>b.id-a.id)
  if(sort==='cheap' || sort==='dear') rows.sort((a,b)=>(a.price-b.price)*(sort==='cheap'?1:-1))
  const n=Object.values(filters).filter(Boolean).length
  badge('#filters',n)
  $('#applied').innerHTML=n || q || favoritesOnly ? `<span>${rows.length} ta buyum${q?' · “'+escape($('#query').value)+'”':''}</span>${btn('reset','Tozalash','close','','text-btn')}`:''
  $('#grid').innerHTML=rows.slice(0,limit).map(p=>`<article>
      <button class="item" data-act="detail" data-id="${p.id}">
        <div class="picture">${photo(p,'cover')}</div>
        <div class="item-text"><h3>${escape(p.name)}</h3><strong>${money(p.price)}</strong>
        <span class="by">${escape(p.artisan)} <i>·</i> ${escape(p.city)}</span></div>
      </button>${heart(p)}
      ${!isMine(p) && !offline?iconBtn('quick',cart[p.id]?'check':'plus',cart[p.id]?'Savatni ochish':'Savatga qo‘shish',p.id,'quick'+(cart[p.id]?' added':'')):''}
    </article>`).join('') || (favoritesOnly && !fav.length ?
      empty('heart','Sevimlilar ro‘yxati bo‘sh','Yoqtirgan buyumlaringizni yurakcha orqali saqlang.','reset','Buyumlarni ko‘rish'):
      empty('search','Buyum topilmadi','Boshqa nomni yozing yoki filtrlarni tozalang.','reset','Barchasini ko‘rish'))
  $('#more').hidden=rows.length<=limit
}
function reset() {
  filters={}
  makerId=null
  favoritesOnly=false
  category=0
  limit=8
  $('#query').value=''
  $('#sort').value='popular'
  drawCategories()
  drawGrid()
}
function browse() {
  close()
  if(phone.matches && document.body.classList.contains('compact')) window.scrollTo({top:0,behavior:scrollMode})
  else $('#catalog').scrollIntoView({behavior:scrollMode})
}
function filterView() {
  const cities=[...new Set(data.products.filter(p=>p.active).map(p=>p.city))].sort()
  view('filter','Filtrlar',`<form id="filter-form" class="stack">
    <div class="pair">
    <label>Narx, so‘m<input type="number" placeholder="Dan" name="min" min="0" value="${filters.min||''}"></label>
    <label> <input type="number" name="max" min="1" aria-label="Gacha" placeholder="Gacha" value="${filters.max||''}"></label></div>
    <label>Shahar<select name="city"><option value="">Barcha shaharlar</option>${cities.map(c=>`<option ${filters.city===c?'selected':''}>${escape(c)}</option>`).join('')}</select></label>
    <label>Tayyorlanishi<select name="type"><option value="">Hammasi</option><option value="0" ${filters.type==='0'?'selected':''}>Tayyor buyum</option><option value="1" ${filters.type==='1'?'selected':''}>Buyurtma asosida</option></select></label>
    <div class="pair"><button type="button" class="outline" data-act="clearFilters">Tozalash</button><button class="primary">Qo‘llash</button></div></form>`)
}
function detail(id) {
  const p=product(id)
  if(!p) return notify('Ushbu e’lon topilmadi.')
  view('detail', data.categories[p.category],`<div class="detail">
    <div class="picture"><button class="zoom" aria-label="Rasmni kattalashtirish" data-act="zoom" data-id="${p.id}">${photo(p,'cover')}</button>${heart(p)}
    ${p.active && window.isSecureContext?iconBtn('share','share','Ulashish',p.id,'round share'):''}</div>
    <div class="stack">
    <div><span class="pill">${!p.active?'Yashirilgan':p.custom?'Buyurtma asosida':'Tayyor buyum'}</span>
    <h2>${escape(p.name)}</h2><strong class="price">${money(p.price)}</strong></div>
    <p class="description">${escape(p.description)}</p>
    <div class="person">${avatar(p.artisan)}<div><strong>${escape(p.artisan)}</strong><small>${escape(p.city)}${p.sample?' · Namuna ustasi':''}</small></div>
    ${isMine(p)?'':btn('maker','Buyumlari','',p.id,'text-btn')}</div>
    ${offline?'<p class="info">Xarid qilish yoki yozishish uchun internetga ulaning.</p>':isMine(p)?btn('toggle',p.active?'E’lonni yashirish':'Qayta e’lon qilish','',p.id):`<div class="actions">
      ${btn('chat','Ustaga yozish','chat',p.id)}
      ${p.active?`<div class="pair">${btn('add',cart[p.id]?'Savatda':'Savatga','bag',p.id)}${btn('buy','Sotib olish','',p.id,'primary')}</div>`:''}
      <small>Maxsus buyurtma va narxni usta bilan suhbatda kelishing.</small>
    </div>`}
    </div></div>`,'large')
  if(phone.matches && $('.detail .actions')) modal.append($('.detail .actions'))
}

function requireUser(next) {
  if(offline) return notify('Bu amal uchun internetga ulaning.')
  if(user) return next()
  afterAuth=next
  auth(false)
}
function auth(register) {
  if(data.preview) return view('auth','Wi-Fi sinovi',`<div class="stack">
    <p>Sinov hisobida buyum joylashingiz, ustaga yozishingiz va buyurtma berishingiz mumkin.</p>
    <p class="info">Haqiqiy shaxsiy ma’lumot kiritmang. Pul yechilmaydi. Sinov tugagach, ma’lumotlar o‘chiriladi.</p>
    ${btn('demo','Sinov hisobida davom etish','user','','primary')}</div>`)
  view('auth',register?'Ro‘yxatdan o‘tish':'Hisobga kirish',`
    <form class="stack" id="auth-form">
      ${data.temporary?'<p class="info">Bu vaqtinchalik sinov sayti. Hisob va e’lonlar o‘chishi mumkin. Haqiqiy shaxsiy ma’lumot kiritmang.</p>':''}
      <input type="hidden" name="action" value="${register?'register':'login'}">
      ${register?'<label>Ism va familiya<input name="name" autocomplete="name" required minlength="2" maxlength="60" placeholder="Ismingiz"></label>':''}
      <label>Email<input type="email" name="email" required autocomplete="email" placeholder="nom@misol.uz"></label>
      <label>Parol<input type="password" name="password" autocomplete="${register?'new':'current'}-password" placeholder="Kamida 8 ta belgi" minlength="8" maxlength="128" required></label>
      <button class="primary">${register?'Ro‘yxatdan o‘tish':'Kirish'}</button>
    </form>
    <div class="center">${register?'Hisobingiz bormi?':'Yangi foydalanuvchimisiz?'} ${btn(register?'login':'register',register?'Kirish':'Ro‘yxatdan o‘tish','','','text-btn')}</div>
    ${demo()?`<div class="demo-login">${btn('demo','Sinov hisobida davom etish','user')}<small>Vaqtinchalik hisobdan chiqqach, unga qayta kirib bo‘lmaydi.</small></div>`:''}`)
}
async function login(values) {
  await api('auth',values)
  await load(true)
  const next=afterAuth
  afterAuth=null
  if(next) await next()
  else close()
}
function profile() {
  view('profile','Mening hisobim',`<div class="stack">
    <div class="person">${avatar(user.name)}<div><strong>${escape(user.name)}</strong><small>${escape(user.email||'Vaqtinchalik hisob')}</small></div></div>
    ${btn('orders','Buyurtmalarim','box')}${btn('mine','E’lonlarim','bag')}${btn('inbox','Xabarlar','chat')}
    ${btn('sell','Buyum sotish','plus','','primary')}${btn('install','Ilovani o‘rnatish','install')}${btn('logout','Hisobdan chiqish','logout','','text-btn')}</div>`)
}
function sell() {
  fileContent=''
  view('sell','Buyum sotish',`<form class="stack" id="sell-form">
    <label class="upload"><input type="file" accept="image/jpeg,image/png,image/webp" id="file" required>
    <img id="preview" hidden alt="Buyum rasmi"><div>${icon('camera')}<strong>Rasm yuklash</strong><small>JPG, PNG yoki WebP · 20 MB gacha</small></div></label>
    <label class="snap">${icon('camera')}Kamerada olish<input id="camera" type="file" accept="image/*" capture="environment"></label>
    <label>Buyum nomi<input required minlength="3" maxlength="90" name="name" placeholder="Masalan, adras ko‘ylak"></label>
    <div class="pair"><label>Toifa<select name="category" required><option value="">Tanlang</option>${options(data.categories.slice(1),category,1)}</select></label>
    <label>Narx, so‘m<input required type="number" name="price" min="1000" max="1000000000" placeholder="250000"></label></div>
    <div class="pair"><label>Shahar yoki tuman<input required name="city" minlength="2" maxlength="60" placeholder="Buxoro"></label>
    <label>Tayyorlanishi<select name="custom"><option value="0">Tayyor buyum</option><option value="1">Buyurtma asosida</option></select></label></div>
    <label>Tavsif<textarea required minlength="10" maxlength="1400" name="description" rows="3" placeholder="Materiali, o‘lchami, tayyorlash va yetkazish muddati..."></textarea></label>
    <button class="primary">E’lonni joylash</button></form>`,'medium')
}
function mine() {
  const own = data.products.filter(isMine)
  view('mine','E’lonlarim',own.length ? `<div class="stack">${own.map(p=>`<div class="row">${photo(p)}<button data-act="detail" data-id="${p.id}"><strong>${escape(p.name)}</strong><small>${money(p.price)}</small></button>
    ${btn('toggle',p.active?'Yashirish':'Ko‘rsatish','',p.id,'text-btn')}</div>`).join('')}${btn('sell','Buyum sotish','plus','','primary')}</div>`:
    empty('bag','Hozircha e’lonlar yo‘q','Buyumingiz rasmini yuklang va narxini belgilang.','sell','Buyum sotish'),'medium',profile)
}
function cartLines() {
  return Object.entries(cart).map(([id,quantity])=>({id:Number(id),quantity}))
}
function sum(lines) {
  return lines.reduce((s,line)=>s+(line.price || product(line.id).price)*line.quantity,0)
}
function cartView() {
  const lines=cartLines()
  view('cart','Savat',lines.length ? `<div class="stack">${lines.map(({id,quantity})=>{
    const p=product(id)
    return `<div class="row">${photo(p)}<div><strong>${escape(p.name)}</strong><small>${money(p.price*quantity)}</small>
        <div class="quantity">${iconBtn('minus','minus','Kamaytirish',id)}${quantity}${iconBtn('plus','plus','Ko‘paytirish',id)}</div></div>
        ${iconBtn('remove','trash','Olib tashlash',id)}</div>`
  }).join('')}
    <div class="total">Jami <strong>${money(sum(lines))}</strong></div>
    ${btn('checkout','Buyurtma berish','card','','primary')}${btn('browse','Xaridni davom ettirish','','','text-btn')}</div>`:
    empty('bag','Savat bo‘sh','Siz qo‘shgan buyumlar shu yerda ko‘rinadi.'),'medium')
}
function checkout(lines,isCart=false) {
  if(!lines.length || lines.some(l=>!product(l.id)?.active || isMine(product(l.id)))) return notify('Savatni qayta tekshiring.')
  checkoutItems=lines
  fromCart=isCart
  const test=data.mode!=='live'
  view('checkout','Buyurtma berish',`<form class="stack" id="checkout-form">
    ${lines.map(l=>`<div class="row">${photo(product(l.id))}<div><strong>${escape(product(l.id).name)}</strong>
    <small>${l.offer?'Kelishilgan narx':l.quantity+' dona'}</small></div><strong>${money(l.quantity*(l.price||product(l.id).price))}</strong></div>`).join('')}
    <label>Yetkazib berish manzili<input name="address" autocomplete="street-address" placeholder="${demo()?'Sinov uchun ixtiyoriy':'Shahar, ko‘cha, uy'}" ${demo()?'':'required minlength="6"'} maxlength="240"></label>
    <label>Telefon raqami<input name="phone" type="tel" autocomplete="tel" placeholder="${demo()?'Sinov uchun ixtiyoriy':'+998'}" maxlength="22" ${demo()?'':'required'}></label>
    <label>Ustaga izoh<textarea name="note" rows="2" maxlength="500" placeholder="O‘lcham, rang yoki yetkazish bo‘yicha istaklar..."></textarea></label>
    <div class="info"><strong>${icon('card')} ${demo()?'Onlayn to‘lov · Sinov':test?'Payme · Sinov':'Payme orqali onlayn to‘lov'}</strong>
    <small>${test?'Pul yechilmaydi. Haqiqiy shaxsiy ma’lumot kiritmang.':'Karta ma’lumotlarini Payme sahifasida kiritasiz.'}</small></div>
    <div class="total">Jami <strong>${money(sum(lines))}</strong></div>
    <button class="primary">${demo()?'Sinov to‘lovini tasdiqlash':'Payme orqali to‘lash'}</button></form>`,'medium',isCart?cartView:undefined)
}
async function orders() {
  const rows = await api('orders')
  const states = {new:'Tayyorlanmoqda',shipped:'Yuborildi',delivered:'Topshirildi'}
  const payLabels={pending:'To‘lov kutilmoqda',refunded:'Pul qaytarildi',paid:'To‘langan',demo:'Sinov'}
  view('orders','Buyurtmalarim',rows.length ? `<div class="stack">${rows.map(o=>{
    const seller=isMine(o)
    const visible=['demo','paid'].includes(o.status)
    const shipLabel=seller && o.state==='new'?'Yubordim':!seller && o.state==='shipped'?'Qabul qildim':''
    return `<section class="order stack"><div class="between"><strong>№ ${o.order_id} · ${seller?'Sotuv':'Xarid'}</strong><small>${date(o.created)}</small></div>
      <div class="row">${photo(o)}<div><strong>${escape(o.name)}</strong><small>${o.quantity} dona · ${escape(seller?o.customer:o.artisan)}</small></div><strong>${money(o.price*o.quantity)}</strong></div>
      <div><span class="pill">${payLabels[o.status]}${visible?' · '+states[o.state]:''}</span></div>
      ${[o.address,o.phone,o.note].filter(Boolean).map(v=>`<p>${escape(v)}</p>`).join('')}
      <div class="between">${visible?btn('orderChat','Yozish','chat',o.product+'-'+o.buyer,'text-btn'):''}
      ${o.url?`<a class="primary" href="${escape(o.url)}">To‘lash · ${money(o.total)}</a>`:''}
      ${visible && shipLabel?btn('ship',shipLabel,'check',o.id):''}</div></section>`
  }).join('')}</div>`:empty('box','Buyurtmalar hali yo‘q','Xarid va sotuvlaringiz shu yerda ko‘rinadi.'),'medium',profile)
}
function other(c) {return isMine(c)?c.customer:c.artisan}
async function refreshInbox(open=false) {
  if(!user) return badge('#unread',0)
  const chats=await api('chats')
  badge('#unread',chats.reduce((n,c)=>n+c.unread,0))
  const key=JSON.stringify(chats)
  if(!open && (activeView!=='inbox'||key===inboxKey)) return
  inboxKey=key
  view('inbox','Xabarlar',chats.length?`<div>${chats.map(c=>`<button class="row conversation" data-act="thread" data-id="${c.id}">
    ${photo(c)}<div><strong>${escape(other(c))}</strong><small>${escape(c.name)}</small>
    <p>${escape(c.text || money(c.amount))}</p></div>
    <div><small>${date(c.sent)}</small>${c.unread?`<b>${c.unread}</b>`:''}</div></button>`).join('')}</div>`:
    empty('chat','Suhbatlar hali yo‘q','Buyumni tanlang va «Ustaga yozish» tugmasini bosing.'),'medium')
}
async function startChat(id,buyer) {
  const c=await api('chats',{product:Number(id),buyer})
  await thread(c.id)
}
function message(m,c) {
  const mine=m.sender===user.id
  const states={expired:'Avvalgi taklif',accepted:'Kelishildi',pending:'Javob kutilmoqda',declined:'Rad etildi'}
  return `<div class="bubble ${mine?'sent':''}">${m.amount?`<small>Narx taklifi</small><strong>${money(m.amount)}</strong>`:''}
    ${m.text?`<p>${escape(m.text)}</p>`:''}
    ${m.status?`<small>${m.order_id?'Buyurtma № '+m.order_id:states[m.status]}</small>`:''}
    ${m.status==='pending' && !mine?`<div class="pair">${btn('agree','Qabul qilish','',m.id,'primary') }${btn('decline','Rad etish','',m.id)}</div>`:''}
    ${!m.order_id && m.status==='accepted' && c.buyer===user.id && c.active?btn('offerBuy','Buyurtma berish','',m.id,'primary'):''}
    <time>${date(m.sent)}</time></div>`
}
async function thread(id,refresh=false) {
  const result=await api('chats/'+id)
  const {chat:c,messages}=result
  const key=JSON.stringify(result)
  if(refresh && (activeView!=='thread' || currentChat.chat.id!==c.id || key===lastChat)) return
  currentChat=result
  lastChat=key
  if(!refresh) {
    view('thread',other(c),`<div class="row context">${photo(c)}<div><strong>${escape(c.name)}</strong><small>${money(c.price)}</small></div></div>
      ${c.sample?'<small class="auto">Namuna ustasi · Avtomatik javoblar</small>':''}
      <div id="history"></div>
      <form id="message-form">
        <button type="button" class="text-btn" data-act="offer" data-icon="plus">${icon('plus')}Narx taklif qilish</button>
        <input hidden type="number" min="1000" max="1000000000" name="amount" aria-label="Narx" placeholder="Taklifingiz, so‘m">
        <div><input enterkeyhint="send" aria-label="Xabar" name="text" placeholder="${isMine(c)?'Xabar yozing...':'Buyurtma haqida yozing...'}" autocomplete="off" maxlength="1200">
        <button class="primary" aria-label="Yuborish">${icon('send')}</button></div>
      </form>`,'medium thread',()=>refreshInbox(true))
  }
  const history=$('#history')
  const keepPlace=refresh && history.scrollHeight-history.scrollTop-history.clientHeight>80 && messages.at(-1)?.sender!==user.id
  const previousTop=history.scrollTop
  history.innerHTML=messages.map(m=>message(m,c)).join('') || `<div class="empty">${icon('chat')}<p>Rang, o‘lcham yoki tayyorlash muddatini so‘rang. Narx bo‘yicha taklif yuborishingiz ham mumkin.</p></div>`
  history.scrollTop=keepPlace?previousTop:history.scrollHeight
  if (!refresh || !document.hidden) await refreshInbox()
}
async function send(values) {
  const id=currentChat.chat.id
  await api('chats/'+id,values)
  if(activeView==='thread' && currentChat.chat.id===id) await thread(id,true)
}
const actions={
  install:()=>installApp(view,notify),
  retry:()=>load(),
  home:()=>{reset();window.scrollTo({top:0,behavior:scrollMode})},
  quick:id=>{
    if(cart[id]) return cartView()
    cart[id]=1
    drawGrid()
    notify('Savatga qo‘shildi')
  },
  zoom:id=>view('zoom','Buyum rasmi',`<button data-act="back" class="photo-view" aria-label="Rasmni yopish">${photo(product(id),'full-photo')}</button>`,'large',()=>detail(id)),
  share:async id=>{
    const url=new URL('/?item='+id,location.origin).href
    try{
      if(navigator.share) return await navigator.share({title:product(id).name,url})
      await navigator.clipboard.writeText(url)
      notify('Havola nusxalandi.')
    }catch(e){
      if(e.name!=='AbortError') view('link','Buyum havolasi',`<label>Nusxalash uchun havolani tanlang<input readonly value="${escape(url)}"></label>`,'',()=>detail(id))
    }
  },
  close, back:()=>onBack?.(), browse:()=>{reset();browse()},reset,
  feature:()=>{reset();category=3;drawCategories();drawGrid();browse()},
  category:id=>{category=Number(id);limit=8;drawCategories();drawGrid()
    const selected=$('#categories [aria-pressed=true]')
    if(innerWidth<850) selected.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'})
  },
  more:()=>{limit+=8;drawGrid()},
  filter:filterView,clearFilters:()=>{filters={};close();drawGrid()},
  favorites:()=>{const on=!favoritesOnly;reset();favoritesOnly=on;drawGrid();browse()},
  maker:id=>{const p=product(id);reset();makerId=p.seller;$('#query').value=p.artisan;drawGrid();browse()},
  like:id=>{
    id=Number(id)
    if(fav.includes(id)) fav=fav.filter(n=>n!==id)
    else fav.push(id)
    drawGrid()
    if(activeView==='detail') modal.querySelector('.like').outerHTML=heart(product(id))
  },
  detail,profile:()=>requireUser(profile),login:()=>auth(false),register:()=>auth(true),demo:()=>login({action:'demo'}),
  logout:async()=>{await api('logout',{});close();reset();await load();notify('Hisobdan chiqdingiz.')},
  sell:()=>requireUser(sell),mine:()=>requireUser(mine),
  toggle:async id=>{await api('visibility',{id:Number(id)});await load();mine()},
  add:id=>{cart[id]=cart[id] || 1;drawGrid();cartView()},cart:cartView,
  minus:id=>{if(--cart[id]<=0) delete cart[id];drawGrid();cartView()},
  plus:id=>{if(cart[id]<50) cart[id]++;drawGrid();cartView()},
  remove:id=>{delete cart[id];drawGrid();cartView()},
  checkout:()=>requireUser(()=>checkout(cartLines(),true)),
  buy:id=>requireUser(()=>checkout([{id:Number(id),quantity:1}])),
  orders:()=>requireUser(orders),
  ship:async id=>{await api('ship',{id:Number(id)});await orders()},
  chat:id=>requireUser(()=>startChat(id)),
  orderChat:value=>{const [product,buyer]=value.split('-').map(Number);return startChat(product,buyer)},
  thread,inbox:()=>requireUser(()=>refreshInbox(true)),
  offer:()=>{
    const el=$('#message-form [name="amount"]')
    el.hidden=!el.hidden
    el.required=!el.hidden
    el.value=''
    $('#message-form [data-act="offer"]').innerHTML=el.hidden?icon('plus')+'Narx taklif qilish':icon('close')+'Taklifni olib tashlash'
    if (!el.hidden) el.focus()
  },
  agree:id=>send({acceptId:Number(id)}),decline:id=>send({declineId:Number(id)}),
  offerBuy:id=>{
    const offer=currentChat.messages.find(m=>m.id===Number(id))
    checkout([{id:currentChat.chat.product,price:offer.amount,quantity:1,offer:offer.id}])
  },
  help:()=>view('help','Qanday ishlaydi?',`<div class="stack help">
    <h3>Xarid qilish</h3><p>Toifani tanlang yoki buyum nomini qidiring. «Savatga» bilan bir nechta buyumni jamlang. To‘lov faqat onlayn.</p>
    <h3>Buyurtma va narx</h3><p>«Ustaga yozish» orqali rang, o‘lcham, yetkazish manzili va muddatini kelishing. «Narx taklif qilish» orqali bir dona buyum uchun narx yuboring. Taklif qabul qilingach, suhbatdagi «Buyurtma berish» tugmasini bosing.</p>
    <h3>Sotish</h3><p>«Sotish» orqali rasm, tavsif va narx qo‘shing. «Xabarlar»da mijozlar bilan kelishing. Profilingizda buyurtmalar va e’lonlarni boshqaring.</p>
    ${demo()?'<p class="info">Bu sinov bozori. Namunaviy ustalar avtomatik javob beradi. To‘lovlar va yetkazish sinov uchun.</p>':''}</div>`)
}
document.addEventListener('error',event=>{
  const img=event.target
  if(img.tagName==='IMG' && img.getAttribute('src')?.startsWith('/photos/')){
    img.classList.add('image-unavailable')
    img.src='/mark.svg'
  }
},true)
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
document.addEventListener('click',async event=>{
  const el=event.target.closest('[data-act]')
  if(!el || el.disabled) return
  event.preventDefault()
  el.disabled=true
  try {await actions[el.dataset.act](el.dataset.id)}
  catch(e) {error(e)}
  finally {el.disabled=false}
})
document.addEventListener('submit',async event=>{
  event.preventDefault()
  const form=event.target, input=Object.fromEntries(new FormData(form))
  const submit=event.submitter
  if (submit?.disabled) return
  if (submit) submit.disabled=true
  if(modal.open) modal.querySelector('.error').textContent=''
  try {
    switch(form.id) {
      case 'search':
        drawGrid(); browse(); $('#query').blur(); break
      case 'filter-form':
        if(input.min && input.max && Number(input.min)>Number(input.max)) throw Error('Eng kichik narx eng katta narxdan oshmasin.')
        filters=input;limit=8;drawGrid();close();break
      case 'auth-form':
        await login(input);break
      case 'sell-form': {
        if(!fileContent) throw Error('Avval rasm yuklang.')
        const {id}=await api('products',{...input,photo:fileContent,custom:Number(input.custom),category:Number(input.category),price:Number(input.price)})
        reset();await load();detail(id);$('#title').textContent='E’loningiz joylandi';break
      }
      case 'checkout-form': {
        const response=await api('orders',{...input,items:checkoutItems})
        if(fromCart) {cart={};drawGrid()}
        if(response.url) {location.assign(response.url);return}
        view('done','Buyurtma № '+response.id,empty('check','Sinov buyurtmasi yaratildi',money(response.total)+' · Pul yechilmadi.','orders','Buyurtmalarim'))
        break
      }
      case 'message-form':
        if(!input.amount && !input.text.trim()) return
        await send({text:input.text,amount:input.amount?Number(input.amount):null})
        if (!form.isConnected) break
        if(input.amount) actions.offer()
        form.reset()
        form.elements.text.focus();break
    }
  } catch(e) {error(e)}
  finally {if (submit) submit.disabled=false}
})
async function readPhoto(file) {
  let blob=file
  if(file.size>1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)){
    const url=URL.createObjectURL(file)
    try {
      const img=new Image()
      img.src=url
      await img.decode()
      const scale=Math.min(1,1440/Math.max(img.naturalWidth,img.naturalHeight))
      const canvas=document.createElement('canvas')
      canvas.width=Math.round(img.naturalWidth*scale)
      canvas.height=Math.round(img.naturalHeight*scale)
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='white'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(img,0,0,canvas.width,canvas.height)
      blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.9))
    } finally { URL.revokeObjectURL(url) }
  }
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=reject
    reader.readAsDataURL(blob)
  })
}
let uploadNumber=0
document.addEventListener('change',async event=>{
  const file=event.target.files?.[0]
  if(!['file','camera'].includes(event.target.id) || !file) return
  const current=++uploadNumber
  const submit=$('#sell-form button.primary')
  fileContent=''
  $('#preview').hidden=true
  $('#file').required=false
  submit.disabled=true
  submit.textContent='Rasm tayyorlanmoqda…'
  const err=modal.querySelector('.error')
  err.textContent=''
  try{
    if(file.size>20*1024*1024 || !['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)) {
      err.textContent='20 MB dan kichik JPG, PNG yoki WebP rasm tanlang.'
      return
    }
    const value=await readPhoto(file)
    if(!submit.isConnected || current!==uploadNumber) return
    fileContent=value
    $('#preview').src=value
    $('#preview').hidden=false
  } catch {err.textContent='Rasmni o‘qib bo‘lmadi. JPG yoki PNG tanlang.'}
  finally {
    if(current===uploadNumber) {
      submit.disabled=false
      submit.textContent='E’lonni joylash'
    }
  }
})
modal.addEventListener('click',e=>{
  if(e.target!==modal) return
  const r=modal.getBoundingClientRect()
  if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) close()
})
modal.addEventListener('cancel',event=>{
  event.preventDefault()
  if(phone.matches && onBack) onBack()
  else close()
})
window.addEventListener('popstate',()=>{
  if(!modal.open) return
  if(onBack) Promise.resolve(onBack()).catch(error)
  else close()
})
function fitKeyboard() {
  const viewport=window.visualViewport
  if(!viewport || viewport.scale!==1) return
  modal.style.setProperty('--screen-height',viewport.height+'px')
  modal.style.setProperty('--screen-top',viewport.offsetTop+'px')
}
window.visualViewport?.addEventListener('resize',fitKeyboard)
window.visualViewport?.addEventListener('scroll',fitKeyboard)
fitKeyboard()
window.addEventListener('online',()=>{
  load().catch(error)
})
window.addEventListener('offline',()=>{
  $('#offline').hidden=false
  if(!modal.open) load().catch(()=>{})
})
$('#query').addEventListener('input',()=>{
  category=0;limit=8;makerId=null;favoritesOnly=false;drawCategories();drawGrid()
})
$('#sort').addEventListener('change',drawGrid)
setInterval(()=>{
  if(document.hidden) return
  if(offline) {
    if(navigator.onLine) load().catch(()=>{})
    return
  }
  if(!user || !navigator.onLine) return
  const update=activeView==='thread'?thread(currentChat.chat.id,true):refreshInbox()
  update.catch(()=>{})
},3500)
window.addEventListener('pageshow',e=>{if(e.persisted) load().catch(error)})
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && !modal.open) load().catch(error)
})
load().then(()=>{
  const params=new URLSearchParams(location.search)
  const target=params.get('view')
  const item=Number(params.get('item'))
  if(location.search || history.state?.hunarPanel) history.replaceState(null,'','/')
  if(params.has('orders')) return requireUser(orders)
  if(['sell','inbox','cart'].includes(target)) return actions[target]()
  if(item) detail(item)
}).catch(error)
