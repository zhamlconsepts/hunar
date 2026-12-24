// Cache only the public app and catalog images. All account and order requests go to the network.
const version='hunar-static-2'
const files=[
  '/', '/style.css','/mobile.css','/app.js','/icons.js','/install.js',
  '/manifest.webmanifest','/mark.svg','/images/hero.webp',
  '/fonts/dm-sans-latin-wght-normal.woff2','/fonts/lora-latin-wght-normal.woff2',
  '/fonts/lora-latin-wght-italic.woff2',
  ...[180,192,512].map(size=>'/images/app-'+size+'.png'),
  ...Array.from({length:13},(_,i)=>'/images/'+(i+1)+'.webp')
]
self.addEventListener('install', event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(k=>k.startsWith('hunar-static-') && k!==version)
    .map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
})
async function load(request,path) {
  const cache=await caches.open(version)
  const stored=await cache.match(path)
  if (stored && (path.startsWith('/images/') || path.startsWith('/fonts/'))) return stored
  try {
    const fresh=await fetch(request)
    if(fresh.ok && !fresh.redirected && !request.url.includes('?')) {
      await cache.put(path,fresh.clone())
    }
    return fresh
  } catch {
    return stored || Response.error()
  }
}
self.addEventListener('fetch',event=>{
  const request=event.request
  const url=new URL(request.url)
  if(request.method!=='GET' || url.origin!==location.origin || !files.includes(url.pathname)) return
  event.respondWith(load(request,url.pathname))
})
