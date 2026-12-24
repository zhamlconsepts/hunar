// Opt-in, short-lived demo on one private Wi-Fi interface. The desktop database stays private.
const os=require('node:os')
const path=require('node:path')
const fs=require('node:fs')
const {once}=require('node:events')
const {randomBytes}=require('node:crypto')
const {execFile}=require('node:child_process')
const express=require('express')
const QRCode=require('qrcode')
const {createApp}=require('./market')

const privateIP=ip=>/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
function wifiAddress() {
  const interfaces=Object.entries(os.networkInterfaces()).sort(([a],[b])=>
    Number(/wi-?fi|wireless|wlan/i.test(b))-Number(/wi-?fi|wireless|wlan/i.test(a)))
  for(const [name,ips] of interfaces) {
    if(/virtual|vmware|vpn|hyper-v|wsl|docker/i.test(name)) continue
    const ip=ips.find(i=>i.family==='IPv4' && !i.internal && privateIP(i.address))
    if(ip) return ip.address
  }
}
async function startPreview(host) {
  if(!privateIP(host) && host!=='127.0.0.1') throw Error('Avval kompyuterni Wi-Fi tarmog‘iga ulang.')
  const storage=path.resolve(__dirname,'storage')
  fs.mkdirSync(storage,{recursive:true})
  const dir=fs.mkdtempSync(path.join(storage,'wifi-'))
  const site=createApp({dir,preview:true})
  const gate=express()
  const token=randomBytes(24).toString('hex')
  const name='preview_'+token.slice(0,8)
  const lifetime=60*60*1000
  gate.disable('x-powered-by')
  gate.use((req,res,next)=>{
    res.set('Cache-Control','no-store')
    res.set('Referrer-Policy','no-referrer')
    if(req.hostname!==host) return res.sendStatus(403)
    const peer=req.socket.remoteAddress
    if(peer!==host && !privateIP(peer)) return res.sendStatus(403)
    if(req.method==='GET' && req.path==='/join/'+token) {
      res.cookie(name,token,{httpOnly:true,sameSite:'lax',maxAge:lifetime})
      return res.redirect('/')
    }
    if(!req.get('cookie')?.split(/;\s*/).includes(name+'='+token)) return res.sendStatus(403)
    next()
  })
  gate.use(site)
  const server=gate.listen(0,host)
  await once(server,'listening')
  const url=`http://${host}:${server.address().port}/join/${token}`
  const qr=await QRCode.toDataURL(url,{width:376,margin:3,errorCorrectionLevel:'M'})
  const file=path.join(dir,'Hunar.html')
  fs.writeFileSync(file,`<!doctype html><html lang="uz"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>Hunar · Wi-Fi orqali sinash</title>
    <style>body{background:#f6f3eb;color:#183a35;margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.55 system-ui}
    main{width:min(420px,80vw);background:white;padding:28px;text-align:center;border-radius:24px}
    h1{font:600 32px Georgia;margin:6px 0 0}img{width:min(320px,100%)}a{color:white;background:#075f55;text-decoration:none;display:block;padding:12px;border-radius:14px}
    small{display:block;margin-top:14px;color:#576861}</style>
    <main><h1>Hunar</h1><p>Telefonni kompyuter bilan bir Wi-Fi tarmog‘iga ulang. Kamerani QR-kodga qarating.</p>
    <img alt="Telefon uchun kod" src="${qr}">
    <a href="${url}">Kompyuterda ham sinash</a>
    <small>Terminalni ochiq qoldiring. Sinov bir soatda tugaydi. Kodni faqat o‘zingiz ishlating. Haqiqiy ma’lumot kiritmang.</small></main></html>`)
  function stop() {
    clearTimeout(timer)
    server.close(()=>{
      site.locals.db.close()
      if(path.dirname(dir)===storage && path.basename(dir).startsWith('wifi-')) fs.rmSync(dir,{recursive:true,force:true})
    })
    server.closeAllConnections()
  }
  const timer=setTimeout(stop,lifetime)
  return {url,file,stop}
}
if(require.main===module) {
  startPreview(wifiAddress()).then(({file,stop})=>{
    console.log('Hunar telefon sinovi ishga tushdi. QR-kod sahifasi',file)
    console.log('Faqat ishonchli Wi-Fi tarmog‘ida sinang. Yakunlash uchun Ctrl+C bosing.')
    if(process.platform==='win32') execFile('explorer.exe',[file],{windowsHide:true})
    process.once('SIGINT',stop)
  }).catch(e=>{console.error(e.message);process.exitCode=1})
}
module.exports={startPreview}
