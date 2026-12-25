import './install.js'
import {icon,categoryIcon} from './icons.js'

const $ = selector => document.querySelector(selector)
const modal = $('#modal')
const escape = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money = n => Number(n).toLocaleString('en-US').replaceAll(',',' ')+' so‘m'
const date = time => new Date(time).toLocaleString('uz-UZ',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
const normal = s => s.toLowerCase().replace(/['’‘`ʻʼ]/g,'').trim()
const product = id => data.products.find(p=>p.id===Number(id))
const productPhotos = p => (Array.isArray(p?.photos) && p.photos.length ? p.photos : p?.photo ? [p.photo] : [])
const btn = (action,label,svg='',id='',cls='outline') => `<button class="${cls}" data-act="${action}" data-id="${id}">${svg?icon(svg):''}${label}</button>`
const iconBtn = (action,svg,label,id='',cls='round') => `<button class="${cls}" data-act="${action}" data-id="${id}" aria-label="${label}" title="${label}">${icon(svg)}</button>`
const photo = (p,cls='thumb',index=0) => {
  const list = productPhotos(p)
  const src = list[index] || p.photo
  return `<img class="${cls}" src="${src}" alt="${escape(p.name)}">`
}
const avatar = n => `<span class="avatar">${escape(n.slice(0,1).toUpperCase())}</span>`
const options = (list,val,offset=0) => list.map((name,i)=>`<option value="${i+offset}" ${i+offset===val?'selected':''}>${escape(name)}</option>`).join('')
let data = {products:[],categories:[]}, user, fav = [], cart = {}, category = 0, filters = {}, favoritesOnly = false, limit=8, makerId
let noticeTimer, activeView, afterAuth, onBack, sessionKey, checkoutItems, fromCart, currentChat, lastChat, inboxKey
let uploadedPhotos = [], detailPhotoIndex = 0, detailProductId = 0, tutorialStep = 0, selectedPayMethod = 'card'
const phone=matchMedia('(max-width:760px)')
const scrollMode=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
let offline=false
const demo = () => data.mode==='demo'
const isMine = p => user && p.seller===user.id

async function api(path,body,method) {
  if(offline && path!=='home') throw Error('Bu amal uchun internetga ulaning.')
  const httpMethod = method || (body ? 'POST' : 'GET')
  const opts = httpMethod === 'GET'
    ? {}
    : {method:httpMethod,headers:{'Content-Type':'application/json'},body:body!==undefined?JSON.stringify(body):'{}'}
  const res = await fetch('/api/'+path,opts)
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
    const products=data.products.filter(p=>p.active).map(({id,category,name,price,city,photo,photos,description,custom,artisan,active,sample})=>
      ({id,category,name,price,city,photo,photos,description,custom,artisan,active,sample}))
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
  $('#mode').textContent=data.temporary?'Sinov rejimi · Ma’lumotlar vaqtinchalik':demo()?'Sinov rejimi · Karta to‘lovi sinov uchun':data.mode==='sandbox'?'Payme · Sinov rejimi':'Onlayn to‘lov · Karta va Payme'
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
  $('#grid').innerHTML=rows.slice(0,limit).map(p=>{
    const photos = productPhotos(p)
    return `<article>
      <button class="item" data-act="detail" data-id="${p.id}">
        <div class="picture">${photo(p,'cover')}${photos.length>1?`<span class="photo-count">${photos.length} rasm</span>`:''}</div>
        <div class="item-text"><h3>${escape(p.name)}</h3><strong>${money(p.price)}</strong>
        <span class="by">${escape(p.artisan)} <i>·</i> ${escape(p.city)}</span></div>
      </button>${heart(p)}
      ${!isMine(p) && !offline?iconBtn('quick',cart[p.id]?'check':'plus',cart[p.id]?'Savatni ochish':'Savatga qo‘shish',p.id,'quick'+(cart[p.id]?' added':'')):''}
    </article>`
  }).join('') || (favoritesOnly && !fav.length ?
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
    <label> <input type="number" name="max" min="1" aria-label="Gacha" placeholder="Gacha" value="${filters.max||''}"></label></div>
    <label>Shahar<select name="city"><option value="">Barcha shaharlar</option>${cities.map(c=>`<option ${filters.city===c?'selected':''}>${escape(c)}</option>`).join('')}</select></label>
    <label>Tayyorlanishi<select name="type"><option value="">Hammasi</option><option value="0" ${filters.type==='0'?'selected':''}>Tayyor buyum</option><option value="1" ${filters.type==='1'?'selected':''}>Buyurtma asosida</option></select></label>
    <div class="pair"><button type="button" class="outline" data-act="clearFilters">Tozalash</button><button class="primary">Qo‘llash</button></div></form>`)
}

function renderGallery(p) {
  const photos = productPhotos(p)
  if (detailPhotoIndex >= photos.length) detailPhotoIndex = 0
  if (detailPhotoIndex < 0) detailPhotoIndex = Math.max(0, photos.length - 1)
  return `<div class="gallery-wrap">
    <div class="picture">
      <button class="zoom" aria-label="Rasmni kattalashtirish" data-act="zoom" data-id="${p.id}">${photo(p,'cover',detailPhotoIndex)}</button>
      ${heart(p)}
      ${p.active?iconBtn('share','share','Ulashish',p.id,'round share'):''}
      ${photos.length>1?`
        ${iconBtn('prevPhoto','left','Oldingi rakurs',p.id,'round gallery-nav prev')}
        ${iconBtn('nextPhoto','right','Keyingi rakurs',p.id,'round gallery-nav next')}
        <span class="gallery-badge">${detailPhotoIndex+1} / ${photos.length}</span>
      `:''}
    </div>
    ${photos.length>1?`<div class="thumbs" role="list">${photos.map((src,i)=>`
      <button type="button" class="thumb-btn ${i===detailPhotoIndex?'active':''}" data-act="pickPhoto" data-id="${i}" aria-label="${i+1}-rakurs">
        <img src="${src}" alt="${escape(p.name)} ${i+1}-rakurs">
      </button>`).join('')}</div>`:''}
  </div>`
}

function detail(id, keepIndex=false) {
  const p=product(id)
  if(!p) return notify('Ushbu e’lon topilmadi.')
  if (!keepIndex || detailProductId !== p.id) detailPhotoIndex = 0
  detailProductId = p.id

  const ownerControls = `<div class="owner-actions stack">
    <div class="pair">
      ${btn('toggle',p.active?'Yashirish':'Qayta ko‘rsatish','',p.id,'outline')}
      ${btn('askDelete','O‘chirish','trash',p.id,'outline danger')}
    </div>
    <div id="delete-confirm" class="confirm-box" hidden>
      <span>Bu e’lon butunlay o‘chiriladi. Tasdiqlaysizmi?</span>
      <div class="pair">
        ${btn('cancelDelete','Bekor qilish','',p.id,'outline')}
        ${btn('confirmDelete','Ha, o‘chirish','trash',p.id,'primary danger-fill')}
      </div>
    </div>
  </div>`

  view('detail', data.categories[p.category],`<div class="detail">
    ${renderGallery(p)}
    <div class="stack">
    <div><span class="pill">${!p.active?'Yashirilgan':p.custom?'Buyurtma asosida':'Tayyor buyum'}</span>
    <h2>${escape(p.name)}</h2><strong class="price">${money(p.price)}</strong></div>
    <p class="description">${escape(p.description)}</p>
    <div class="person">${avatar(p.artisan)}<div><strong>${escape(p.artisan)}</strong><small>${escape(p.city)}${p.sample?' · Namuna ustasi':''}</small></div>
    ${isMine(p)?'':btn('maker','Buyumlari','',p.id,'text-btn')}</div>
    ${offline?'<p class="info">Xarid qilish yoki yozishish uchun internetga ulaning.</p>':isMine(p)?ownerControls:`<div class="actions">
      ${btn('chat','Ustaga yozish','chat',p.id)}
      ${p.active?`<div class="pair">${btn('add',cart[p.id]?'Savatda':'Savatga','bag',p.id)}${btn('buy','Sotib olish','',p.id,'primary')}</div>`:''}
      <small>Maxsus buyurtma va narxni usta bilan suhbatda kelishing.</small>
    </div>`}
    </div></div>`,'large')
  if(phone.matches && $('.detail .actions')) modal.append($('.detail .actions'))
}

function zoomView(id) {
  const p = product(id)
  if (!p) return
  const photos = productPhotos(p)
  if (detailPhotoIndex >= photos.length) detailPhotoIndex = 0
  view('zoom', photos.length > 1 ? `Buyum rasmi (${detailPhotoIndex+1}/${photos.length})` : 'Buyum rasmi',`
    <div class="zoom-stage">
      <button data-act="back" class="photo-view" aria-label="Rasmni yopish">${photo(p,'full-photo',detailPhotoIndex)}</button>
      ${photos.length>1?`
        ${iconBtn('zoomPrev','left','Oldingi rakurs',p.id,'round gallery-nav prev')}
        ${iconBtn('zoomNext','right','Keyingi rakurs',p.id,'round gallery-nav next')}
      `:''}
    </div>`,'large',()=>detail(id, true))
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
  if(data.temporary) return view('auth','Sinov hisobi',`<div class="stack">
    <p>Telefon yoki email bilan kirish hozircha faqat mahalliy serverda ishlaydi.</p>
    <p class="info">Bu yerda hisob, e’lonlar va yozishmalar vaqtinchalik. Haqiqiy shaxsiy ma’lumot kiritmang. Pul yechilmaydi.</p>
    ${btn('demo','Sinov hisobida davom etish','user','','primary')}</div>`)
  const previous=modal.open && $('#auth-form')
  view('auth',register?'Ro‘yxatdan o‘tish':'Hisobga kirish',`
    <form class="stack" id="auth-form" method="post" novalidate>
      <div class="auth-methods" role="group" aria-label="Kirish usuli">
        <button type="button" data-method="email" aria-pressed="true">
          <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="m3 6 9 7 9-7"/></svg>Email
        </button>
        <button type="button" data-method="phone" aria-pressed="false">
          <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5.5" y="2" width="13" height="20" rx="3"/><path d="M11 18.5h2"/></svg>Telefon
        </button>
      </div>
      <input type="hidden" name="action" value="${register?'register':'login'}">
      ${register?'<label>Ism va familiya<input name="name" autocomplete="name" required minlength="2" maxlength="60" placeholder="Ismingiz"></label>':''}
      <label>Email<input type="email" name="email" autocomplete="${register?'email':'username'}" autocapitalize="none" spellcheck="false" placeholder="nom@misol.uz" required></label>
      <label hidden>Telefon raqami<input type="tel" name="phone" inputmode="tel" autocomplete="tel" maxlength="24" placeholder="+998 90 123 45 67" required disabled></label>
      <div class="password-field">
        <label for="auth-password">Parol</label>
        <div>
          <input id="auth-password" type="password" name="password" autocomplete="${register?'new':'current'}-password" autocapitalize="none" spellcheck="false" placeholder="${register?'Kamida 8 ta belgi':'Parolingiz'}" minlength="8" maxlength="128" required>
          <button type="button" class="password-toggle" aria-controls="auth-password" aria-label="Parolni ko‘rsatish">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="m3 3 18 18"/></svg>
          </button>
        </div>
      </div>
      <button class="primary">${register?'Ro‘yxatdan o‘tish':'Kirish'}</button>
    </form>
    <div class="center">${register?'Hisobingiz bormi?':'Yangi foydalanuvchimisiz?'} ${btn(register?'login':'register',register?'Kirish':'Ro‘yxatdan o‘tish','','','text-btn')}</div>
    ${demo()?`<div class="demo-login">${btn('demo','Sinov hisobida davom etish','user')}<small>Vaqtinchalik hisobdan chiqqach, unga qayta kirib bo‘lmaydi.</small></div>`:''}`)
  const form=$('#auth-form'), message=modal.querySelector('.error')
  form.querySelector('.primary').before(message)
  function selectMethod(method) {
    for(const button of form.querySelectorAll('[data-method]')) {
      const field=form.elements[button.dataset.method]
      const selected=button.dataset.method===method
      button.setAttribute('aria-pressed',String(selected))
      field.disabled=!selected
      field.closest('label').hidden=!selected
    }
    message.textContent=''
  }
  if(previous) {
    for(const key of ['email','phone']) form.elements[key].value=previous.elements[key].value
    selectMethod(previous.elements.phone.disabled?'email':'phone')
  }
  for(const button of form.querySelectorAll('[data-method]')) {
    button.onclick=()=>selectMethod(button.dataset.method)
  }
  const toggle=form.querySelector('.password-toggle'), password=form.elements.password
  toggle.onclick=()=>{
    const reveal=password.type==='password'
    password.type=reveal?'text':'password'
    toggle.setAttribute('aria-label',reveal?'Parolni yashirish':'Parolni ko‘rsatish')
  }
  form.oninput=()=>{message.textContent=''}
}
function validateAccount(form,input) {
  function invalid(key,message) {
    form.elements[key].focus()
    throw Error(message)
  }
  if(input.action==='register' && input.name.trim().length<2) invalid('name','Ismingizni kiriting. Kamida 2 ta belgi kerak.')
  if('phone' in input) {
    const digits=input.phone.replace(/[\s()-]/g,'').match(/^(?:\+?998)?(\d{9})$/)
    if(!digits) invalid('phone','Telefon raqamini +998 90 123 45 67 shaklida kiriting.')
    input.phone='+998'+digits[1]
  } else if(!form.elements.email.validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email)) {
    invalid('email','Email manzilingizni to‘g‘ri kiriting.')
  }
  if(input.password.length<8) invalid('password','Parol kamida 8 ta belgidan iborat bo‘lishi kerak.')
}
async function login(values) {
  await api('auth',values)
  await load(true)
  if(!user) throw Error('Hisobga kirib bo‘lmadi. Brauzerda cookie fayllariga ruxsat bering va qayta urining.')
  const next=afterAuth
  afterAuth=null
  if(next) await next()
  else close()
}
function profile() {
  const contact=user.email || user.phone
  view('profile','Mening hisobim',`<div class="stack">
    <div class="person">${avatar(user.name)}<div><strong>${escape(user.name)}</strong>
      <small>${escape(contact || 'Vaqtinchalik hisob')}</small>
      ${contact && !user.verified?'<span class="unverified">Tasdiqlanmagan</span>':''}
    </div></div>
    ${btn('orders','Buyurtmalarim','box')}${btn('mine','E’lonlarim','bag')}${btn('inbox','Xabarlar','chat')}${btn('help','Qanday ishlaydi?','help')}
    ${btn('sell','Buyum sotish','plus','','primary')}${btn('logout','Hisobdan chiqish','logout','','text-btn')}</div>`)
}

function renderSellPhotos() {
  const preview = $('#preview')
  const listEl = $('#photo-list')
  if (!preview || !listEl) return
  if (uploadedPhotos.length) {
    preview.src = uploadedPhotos[0]
    preview.hidden = false
  } else {
    preview.removeAttribute('src')
    preview.hidden = true
  }
  listEl.hidden = uploadedPhotos.length === 0
  listEl.innerHTML = uploadedPhotos.map((src, idx) => `
    <div class="angle-chip">
      <img src="${src}" alt="${idx+1}-rakurs">
      <span>${idx === 0 ? 'Asosiy' : (idx+1)+'-rakurs'}</span>
      <button type="button" class="round angle-drop" data-act="dropPhoto" data-id="${idx}" aria-label="Rasmni olib tashlash">${icon('close')}</button>
    </div>
  `).join('')
  const countEl = $('#photo-count-hint')
  if (countEl) {
    countEl.textContent = `${uploadedPhotos.length}/5 rasm yuklandi · Har xil rakursdan qo‘shish mumkin`
  }
}

function sell() {
  uploadedPhotos = []
  view('sell','Buyum sotish',`<form class="stack" id="sell-form">
    <label class="upload"><input type="file" accept="image/jpeg,image/png,image/webp" id="file" multiple>
    <img id="preview" hidden alt="Buyum rasmi"><div>${icon('camera')}<strong>Rasmlar yuklash (1–5 ta rakurs)</strong>
    <small id="photo-count-hint">Oldindan, yonidan va yaqindan rasm tanlang · JPG, PNG yoki WebP</small></div></label>
    <div id="photo-list" class="angle-strip" hidden></div>
    <label class="snap">${icon('camera')}Kamerada olish<input id="camera" type="file" accept="image/*" capture="environment"></label>
    <label>Buyum nomi<input required minlength="3" maxlength="90" name="name" placeholder="Masalan, adras ko‘ylak"></label>
    <div class="pair"><label>Toifa<select name="category" required><option value="">Tanlang</option>${options(data.categories.slice(1),category,1)}</select></label>
    <label>Narx, so‘m<input required type="number" name="price" min="1000" max="1000000000" placeholder="95000"></label></div>
    <div class="pair"><label>Shahar yoki tuman<input required name="city" minlength="2" maxlength="60" placeholder="Buxoro"></label>
    <label>Tayyorlanishi<select name="custom"><option value="0">Tayyor buyum</option><option value="1">Buyurtma asosida</option></select></label></div>
    <label>Tavsif<textarea required minlength="10" maxlength="1400" name="description" rows="3" placeholder="Materiali, o‘lchami, tayyorlash va yetkazish muddati..."></textarea></label>
    <button class="primary">E’lonni joylash</button></form>`,'medium')
}

function mine() {
  const own = data.products.filter(isMine)
  view('mine','E’lonlarim',own.length ? `<div class="stack">${own.map(p=>`<div class="mine-card">
    <div class="row">${photo(p)}<button data-act="detail" data-id="${p.id}"><strong>${escape(p.name)}</strong><small>${money(p.price)}${p.active?'':' · Yashirilgan'}</small></button>
    <div class="mine-actions">
      ${btn('toggle',p.active?'Yashirish':'Ko‘rsatish','',p.id,'text-btn')}
      ${iconBtn('askDeleteMine','trash','O‘chirish',p.id,'round danger')}
    </div></div>
    <div class="confirm-box" data-confirm-id="${p.id}" hidden>
      <span>O‘chirilsinmi?</span>
      <div class="pair">
        ${btn('cancelDeleteMine','Yo‘q','',p.id,'outline')}
        ${btn('confirmDelete','Ha, o‘chirish','trash',p.id,'primary danger-fill')}
      </div>
    </div>
  </div>`).join('')}${btn('sell','Buyum sotish','plus','','primary')}</div>`:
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

function detectBrandClient(digits) {
  if (/^(8600|5614|6262)/.test(digits)) return 'Uzcard'
  if (/^9860/.test(digits)) return 'Humo'
  if (/^4/.test(digits)) return 'Visa'
  if (/^5[1-5]/.test(digits)) return 'Mastercard'
  return 'Karta'
}

function bindCardInputs() {
  const form = $('#checkout-form')
  if (!form) return
  const numInput = form.elements.cardNumber
  const expInput = form.elements.cardExpiry
  const cvcInput = form.elements.cardCvc
  const brandPill = $('#card-brand')
  const cvcWrap = $('#cvc-wrap')

  const updateCardUi = () => {
    const digits = (numInput.value || '').replace(/\D/g, '').slice(0, 16)
    numInput.value = digits.replace(/(.{4})/g, '$1 ').trim()
    const brand = digits.length ? detectBrandClient(digits) : 'Uzcard / Humo'
    if (brandPill) brandPill.textContent = brand
    const needsCvc = brand === 'Visa' || brand === 'Mastercard'
    if (cvcInput) {
      cvcInput.required = selectedPayMethod === 'card' && needsCvc
      if (cvcWrap) cvcWrap.querySelector('small').textContent = needsCvc ? 'Visa/MC uchun shart' : 'Uzcard/Humo uchun ixtiyoriy'
    }
  }

  numInput?.addEventListener('input', updateCardUi)
  expInput?.addEventListener('input', () => {
    const d = expInput.value.replace(/\D/g, '').slice(0, 4)
    expInput.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d
  })
  cvcInput?.addEventListener('input', () => {
    cvcInput.value = cvcInput.value.replace(/\D/g, '').slice(0, 4)
  })
  updateCardUi()
}

function setPayMethod(method) {
  selectedPayMethod = method
  const form = $('#checkout-form')
  if (!form) return
  for (const b of form.querySelectorAll('[data-pay]')) {
    b.setAttribute('aria-pressed', String(b.dataset.pay === method))
  }
  const cardBox = $('#card-box')
  const submitBtn = $('#checkout-submit')
  const isCard = method === 'card'
  if (cardBox) cardBox.hidden = !isCard
  if (form.elements.cardNumber) form.elements.cardNumber.required = isCard
  if (form.elements.cardExpiry) form.elements.cardExpiry.required = isCard
  if (submitBtn) {
    submitBtn.textContent = isCard
      ? 'Karta bilan to‘lash · ' + money(sum(checkoutItems))
      : method === 'payme'
        ? 'Payme orqali to‘lash'
        : 'Sinov buyurtmasini tasdiqlash'
  }
  bindCardInputs()
}

function checkout(lines,isCart=false) {
  if(!lines.length || lines.some(l=>!product(l.id)?.active || isMine(product(l.id)))) return notify('Savatni qayta tekshiring.')
  checkoutItems=lines
  fromCart=isCart
  selectedPayMethod = 'card'
  const test=data.mode!=='live'
  view('checkout','Buyurtma va To‘lov',`<form class="stack" id="checkout-form" novalidate>
    ${lines.map(l=>`<div class="row">${photo(product(l.id))}<div><strong>${escape(product(l.id).name)}</strong>
    <small>${l.offer?'Kelishilgan narx':l.quantity+' dona'}</small></div><strong>${money(l.quantity*(l.price||product(l.id).price))}</strong></div>`).join('')}
    <label>Yetkazib berish manzili<input name="address" autocomplete="street-address" placeholder="${demo()?'Masalan: Toshkent, Chilonzor 5':'Shahar, ko‘cha, uy'}" ${demo()?'':'required minlength="6"'} maxlength="240"></label>
    <label>Telefon raqami<input name="phone" type="tel" autocomplete="tel" placeholder="${demo()?'+998 90 123 45 67':'+998'}" maxlength="22" ${demo()?'':'required'}></label>
    <label>Ustaga izoh<textarea name="note" rows="2" maxlength="500" placeholder="O‘lcham, rang yoki yetkazish bo‘yicha istaklar..."></textarea></label>

    <div class="pay-section stack">
      <div class="between">
        <strong>To‘lov usuli</strong>
        ${demo()?btn('fillCard','Sinov kartasini to‘ldirish','','','text-btn'):''}
      </div>
      <div class="auth-methods" role="group" aria-label="To‘lov usuli">
        <button type="button" data-act="payMethod" data-pay="card" data-id="card" aria-pressed="true">${icon('card')}Karta bilan</button>
        <button type="button" data-act="payMethod" data-pay="${demo()?'demo':'payme'}" data-id="${demo()?'demo':'payme'}" aria-pressed="false">${demo()?'Kartasiz (Sinov)':'Payme orqali'}</button>
      </div>

      <div id="card-box" class="card-box stack">
        <div class="between">
          <small>Bank kartasi ma’lumotlari</small>
          <span id="card-brand" class="pill">Uzcard / Humo</span>
        </div>
        <label>Karta raqami
          <input name="cardNumber" inputmode="numeric" autocomplete="cc-number" placeholder="8600 0000 0000 0000" maxlength="19" required>
        </label>
        <div class="pair">
          <label>Amal qilish muddati
            <input name="cardExpiry" inputmode="numeric" autocomplete="cc-exp" placeholder="12/28" maxlength="5" required>
          </label>
          <label id="cvc-wrap">CVC / CVV
            <input name="cardCvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="4">
            <small>Uzcard/Humo uchun ixtiyoriy</small>
          </label>
        </div>
        <small class="card-safe">${test?'Sinov to‘lovi — real pul yechilmaydi. Karta raqami bazada ochiq saqlanmaydi.':'Karta ma’lumotlari himoyalangan.'}</small>
      </div>
    </div>

    <div class="total">Jami <strong>${money(sum(lines))}</strong></div>
    <button id="checkout-submit" class="primary">Karta bilan to‘lash · ${money(sum(lines))}</button></form>`,'medium',isCart?cartView:undefined)
  bindCardInputs()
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
      <div class="order-badges"><span class="pill">${payLabels[o.status]}${visible?' · '+states[o.state]:''}</span>
      ${o.card_mask?`<span class="pill card-pill">${icon('card')}${escape(o.card_mask)}</span>`:''}</div>
      ${[o.address,o.phone,o.note].filter(Boolean).map(v=>`<p>${escape(v)}</p>`).join('')}
      <div class="between">${visible?btn('orderChat','Yozish','chat',o.product+'-'+o.buyer,'text-btn'):''}
      ${o.url?`<a class="primary" href="${escape(o.url)}">To‘lash · ${money(o.total)}</a>`:''}
      ${visible && shipLabel?btn('ship',shipLabel,'check',o.id):''}</div></section>`
  }).join('')}</div>`:empty('box','Buyurtmalar hali yo‘q','Xarid va sotuvlaringiz shu yerda ko‘rinadi.'),'medium',profile)
}

function tutorialView(stepIndex=0) {
  const steps = [
    {
      tab: '1. Katalog va Qidiruv',
      ico: 'search',
      title: 'Kerakli hunarmandchilik buyumini toping',
      lead: 'Bosh sahifada toifalar, qidiruv satri va narx filtrlari orqali buyumlarni tez topasiz.',
      bullets: [
        'Yuqoridan kategoriya tanlang (Kulolchilik, Kiyimlar, Mebel va h.k.).',
        'Qidiruv maydoniga buyum yoki usta ismini yozing.',
        'Filtrlar tugmasi bilan narx oralig‘i (so‘m) va shaharni tanlang.',
        'Buyum kartasini bosib, uni har xil rakursdagi rasmlari bilan ko‘ring.'
      ],
      cta: btn('browse','Katalogga o‘tish','arrow','','primary')
    },
    {
      tab: '2. Ustaga yozish',
      ico: 'chat',
      title: 'Usta bilan yozishing va narx kelishing',
      lead: 'Maxsus o‘lcham, rang yoki chegirma kerak bo‘lsa, bevosita usta bilan suhbatlashing.',
      bullets: [
        'Buyum sahifasida «Ustaga yozish» tugmasini bosing.',
        '«Narx taklif qilish» orqali o‘zingiz istagan narxni yuboring.',
        'Usta taklifni qabul qilsa, suhbat ichidan «Buyurtma berish» tugmasi chiqadi.',
        'Namuna ustalar savollaringizga avtomatik javob qaytaradi.'
      ],
      cta: btn('inbox','Xabarlarni ochish','chat','','primary')
    },
    {
      tab: '3. Karta bilan to‘lash',
      ico: 'card',
      title: 'Savat va bank kartasi orqali xarid qiling',
      lead: 'Bir nechta buyumni savatga yig‘ing yoki darhol «Sotib olish» orqali karta bilan to‘lang.',
      bullets: [
        'Uzcard (8600...), Humo (9860...), Visa yoki Mastercard kartasini kiriting.',
        'Sinov paytida «Sinov kartasini to‘ldirish» tugmasi bilan 1 bosishda tekshiring.',
        'To‘lovdan keyin «Buyurtmalarim» bo‘limida holat «To‘langan» bo‘lib ko‘rinadi.',
        'Usta buyumni yuborgach «Yubordim», siz olgach «Qabul qildim» tugmasini bosasiz.'
      ],
      cta: btn('cart','Savatni ko‘rish','bag','','primary')
    },
    {
      tab: '4. Sotish va Rakurslar',
      ico: 'camera',
      title: 'O‘z buyumingizni bir nechta rakursdan joylang',
      lead: 'Sotuvchi bo‘lish uchun alohida sayt shart emas — shu hisobdan «Sotish» tugmasini bosing.',
      bullets: [
        '«Sotish» oynasida 1 tadan 5 tagacha rasm yuklang (oldi, yoni, yaqindan).',
        'Narxni, shaharni va buyum tayyor yoki buyurtma asosidaligini belgilang.',
        'E’lon joylangach xaridorlar rasmlar orasida bemalol aylantirib ko‘ra oladi.',
        'Mijozlar yozgan xabarlar tepa menyudagi «Xabarlar»ga tushadi.'
      ],
      cta: btn('sell','Buyum qo‘shish','plus','','primary')
    },
    {
      tab: '5. Boshqarish va O‘chirish',
      ico: 'trash',
      title: 'Qo‘shilgan e’lonlarni yashiring yoki o‘chiring',
      lead: 'Joylagan buyumlaringizni istalgan vaqtda boshqarishingiz mumkin.',
      bullets: [
        'Hisobingizda «E’lonlarim» bo‘limiga yoki o‘z buyumingiz sahifasiga kiring.',
        'Vaqtincha to‘xtatish uchun «Yashirish», qayta chiqarish uchun «Ko‘rsatish» ni bosing.',
        'Buyumni butunlay olib tashlash uchun «O‘chirish» tugmasini bosing va tasdiqlang.',
        'Agar buyumga buyurtma bo‘lgan bo‘lsa, buyurtma tarixi saqlangan holda e’lon katalogdan o‘chiriladi.'
      ],
      cta: btn('mine','E’lonlarimni ochish','bag','','primary')
    }
  ]

  tutorialStep = Math.max(0, Math.min(steps.length - 1, Number(stepIndex) || 0))
  const cur = steps[tutorialStep]

  view('help','Hunar — Qanday ishlaydi?',`
    <div class="tutorial-wrap stack">
      <div class="tutorial-tabs" role="tablist">
        ${steps.map((s,i)=>`<button type="button" class="tut-tab ${i===tutorialStep?'active':''}" data-act="tutStep" data-id="${i}">${escape(s.tab)}</button>`).join('')}
      </div>
      <div class="tut-stage stack">
        <div class="tut-head">
          <span class="tut-ico">${icon(cur.ico)}</span>
          <div>
            <small>BOSQICH ${tutorialStep+1} / ${steps.length}</small>
            <h3>${escape(cur.title)}</h3>
          </div>
        </div>
        <p class="tut-lead">${escape(cur.lead)}</p>
        <ol class="tut-list">${cur.bullets.map(b=>`<li>${escape(b)}</li>`).join('')}</ol>
        ${demo()?'<p class="info">Sinov rejimi faol: haqiqiy pul yechilmaydi, barcha funksiyalarni bemalol sinab ko‘rishingiz mumkin.</p>':''}
      </div>
      <div class="between tut-foot">
        <div class="pair">
          ${tutorialStep>0?btn('tutStep','← Oldingi','',tutorialStep-1,'outline'):'<span></span>'}
          ${tutorialStep<steps.length-1?btn('tutStep','Keyingi →','',tutorialStep+1,'outline'):''}
        </div>
        ${cur.cta}
      </div>
    </div>
  `,'large')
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
  retry:()=>load(),
  home:()=>{reset();window.scrollTo({top:0,behavior:scrollMode})},
  quick:id=>{
    if(cart[id]) return cartView()
    cart[id]=1
    drawGrid()
    notify('Savatga qo‘shildi')
  },
  zoom:id=>zoomView(id),
  zoomPrev:id=>{detailPhotoIndex--;zoomView(id)},
  zoomNext:id=>{detailPhotoIndex++;zoomView(id)},
  prevPhoto:id=>{detailPhotoIndex--;detail(id,true)},
  nextPhoto:id=>{detailPhotoIndex++;detail(id,true)},
  pickPhoto:idx=>{detailPhotoIndex=Number(idx);detail(detailProductId,true)},
  dropPhoto:idx=>{uploadedPhotos.splice(Number(idx),1);renderSellPhotos()},
  share:async id=>{
    const url=new URL('/?item='+id,location.origin).href
    try{
      if(navigator.share) return await navigator.share({title:product(id).name,url})
      if(navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url)
        return notify('Havola nusxalandi.')
      }
      throw Object.assign(new Error('manual'), {name:'ManualCopy'})
    }catch(e){
      if(e.name!=='AbortError') view('link','Buyum havolasi',`<label>Nusxalash uchun havolani tanlang<input readonly value="${escape(url)}"></label>`,'',()=>detail(id,true))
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
  logout:async()=>{user=null;badge('#unread',0);await api('logout',{});close();reset();await load();notify('Hisobdan chiqdingiz.')},
  sell:()=>requireUser(sell),mine:()=>requireUser(mine),
  toggle:async id=>{await api('visibility',{id:Number(id)});await load();if(activeView==='detail') detail(id,true); else mine()},
  askDelete:()=>{const box=$('#delete-confirm'); if(box) box.hidden=false},
  cancelDelete:()=>{const box=$('#delete-confirm'); if(box) box.hidden=true},
  askDeleteMine:id=>{const box=modal.querySelector(`[data-confirm-id="${id}"]`); if(box) box.hidden=false},
  cancelDeleteMine:id=>{const box=modal.querySelector(`[data-confirm-id="${id}"]`); if(box) box.hidden=true},
  confirmDelete:async id=>{
    const numId=Number(id)
    await api('products/'+numId, undefined, 'DELETE')
    fav = fav.filter(n=>n!==numId)
    delete cart[numId]
    await load()
    notify('E’lon o‘chirildi.')
    if(activeView==='mine' || !product(numId)) {
      if(activeView==='detail') close()
      else mine()
    }
  },
  add:id=>{cart[id]=cart[id] || 1;drawGrid();cartView()},cart:cartView,
  minus:id=>{if(--cart[id]<=0) delete cart[id];drawGrid();cartView()},
  plus:id=>{if(cart[id]<50) cart[id]++;drawGrid();cartView()},
  remove:id=>{delete cart[id];drawGrid();cartView()},
  checkout:()=>requireUser(()=>checkout(cartLines(),true)),
  buy:id=>requireUser(()=>checkout([{id:Number(id),quantity:1}])),
  payMethod:method=>setPayMethod(method),
  fillCard:()=>{
    const f=$('#checkout-form')
    if(!f) return
    f.elements.cardNumber.value='8600 1234 5678 9010'
    f.elements.cardExpiry.value='12/28'
    f.elements.cardCvc.value='123'
    setPayMethod('card')
    notify('Sinov kartasi to‘ldirildi.')
  },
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
  help:()=>tutorialView(0),
  tutStep:id=>tutorialView(Number(id))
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
        validateAccount(form,input)
        await login(input);break
      case 'sell-form': {
        if(!uploadedPhotos.length) throw Error('Kamida 1 ta rasm yuklang.')
        const {id}=await api('products',{...input,photo:uploadedPhotos[0],photos:uploadedPhotos,custom:Number(input.custom),category:Number(input.category),price:Number(input.price)})
        reset();await load();detail(id);$('#title').textContent='E’loningiz joylandi';break
      }
      case 'checkout-form': {
        const payload = {
          address: input.address || '',
          phone: input.phone || '',
          note: input.note || '',
          items: checkoutItems,
          paymentMethod: selectedPayMethod
        }
        if (selectedPayMethod === 'card') {
          const digits = String(input.cardNumber || '').replace(/\D/g, '')
          if (!/^\d{16}$/.test(digits)) throw Error('Karta raqamini to‘liq kiriting (16 ta raqam).')
          if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(String(input.cardExpiry || '').trim())) {
            throw Error('Amal qilish muddatini OO/YY shaklida kiriting (masalan, 12/28).')
          }
          payload.card = {
            number: digits,
            expiry: String(input.cardExpiry).trim(),
            cvc: String(input.cardCvc || '').trim()
          }
        }
        const response=await api('orders',payload)
        if(fromCart) {cart={};drawGrid()}
        if(response.url) {location.assign(response.url);return}
        const doneTitle = response.status === 'paid'
          ? 'To‘lov muvaffaqiyatli amalga oshirildi'
          : 'Sinov buyurtmasi yaratildi'
        const doneSub = response.cardMask
          ? `${money(response.total)} · ${response.cardMask}`
          : `${money(response.total)} · Pul yechilmadi.`
        view('done','Buyurtma № '+response.id,empty('check',doneTitle,doneSub,'orders','Buyurtmalarim'))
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
  const files=Array.from(event.target.files || [])
  if(!['file','camera'].includes(event.target.id) || !files.length) return
  const current=++uploadNumber
  const submit=$('#sell-form button.primary')
  submit.disabled=true
  submit.textContent='Rasmlar tayyorlanmoqda…'
  const err=modal.querySelector('.error')
  err.textContent=''
  try{
    const remaining = 5 - uploadedPhotos.length
    if (remaining <= 0) {
      err.textContent='Ko‘pi bilan 5 ta rasm yuklash mumkin.'
      return
    }
    const batch = files.slice(0, remaining)
    for (const file of batch) {
      if(file.size>20*1024*1024 || !['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)) {
        err.textContent='20 MB dan kichik JPG, PNG yoki WebP rasm tanlang.'
        continue
      }
      const value=await readPhoto(file)
      if(!submit.isConnected || current!==uploadNumber) return
      uploadedPhotos.push(value)
    }
    renderSellPhotos()
  } catch {err.textContent='Rasmni o‘qib bo‘lmadi. JPG yoki PNG tanlang.'}
  finally {
    if(current===uploadNumber) {
      submit.disabled=false
      submit.textContent='E’lonni joylash'
      event.target.value=''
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
  if(target==='help') return tutorialView(0)
  if(['sell','inbox','cart'].includes(target)) return actions[target]()
  if(item) detail(item)
}).catch(error)
