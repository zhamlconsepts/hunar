let promptEvent
const installed=()=>matchMedia('(display-mode: standalone)').matches || navigator.standalone
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault()
  promptEvent=e
})
window.addEventListener('appinstalled',()=>{
  promptEvent=null
  document.querySelectorAll('[data-act="install"]').forEach(b=>b.hidden=true)
})
if(installed()) document.querySelectorAll('[data-act="install"]').forEach(b=>b.hidden=true)
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js').catch(e=>console.warn('Oflayn rejim yoqilmadi.',e))
}

export async function installApp(view,notify) {
  if(installed()) return notify('Hunar allaqachon o‘rnatilgan.')
  if (promptEvent) {
    const pending=promptEvent
    promptEvent=null
    await pending.prompt()
    const result=await pending.userChoice
    if(result.outcome==='accepted') return notify('Hunar o‘rnatilmoqda.')
  }
  const local=location.hostname==='127.0.0.1'||location.hostname==='localhost'
  const note=local?'Kompyuterda telefon ko‘rinishini sinash uchun Hunar papkasidagi «Telefonda ochish.cmd» faylini oching.':!window.isSecureContext?'Bu Wi-Fi orqali sinov sahifasi. Ilovani o‘rnatish uchun saytning HTTPS manzilini oching.':''
  view('install','Hunar ilovasi',`<div class="stack help">
    <div class="person"><img width="56" height="56" class="app-logo" alt="" src="/images/app-180.png"><div><strong>Hunar</strong><small>Hunarmandlar bozori</small></div></div>
    ${note?`<p class="info">${note}</p>`:''}
    <h3>Android</h3><p>Chrome menyusida «Bosh ekranga qo‘shish» yoki «Ilovani o‘rnatish»ni tanlang.</p>
    <h3>iPhone</h3><p>Safari brauzerida «Ulashish»ni bosing. «Bosh ekranga qo‘shish»ni tanlang va tasdiqlang.</p>
    <small>Katalogni internetsiz ham ko‘rishingiz mumkin. Yozishmalar va xaridlar uchun internet kerak.</small>
    </div>`)
}
