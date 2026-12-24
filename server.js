const express = require('express')
const fs = require('node:fs')
const path = require('node:path')
const {createApp,runtimeSettings} = require('./market')

if (require.main === module && !process.env.VERCEL) {
  const file=path.join(__dirname,'.env')
  if(fs.existsSync(file)) process.loadEnvFile(file)
}

const {host,port,config}=runtimeSettings(process.env)
const app=createApp(config,express())
module.exports=app

if (require.main === module && !config.serverless) {
  const server=app.listen(port,host,()=>console.log('Hunar — http://'+host+':'+server.address().port))
  function shutdown(){
    server.close(()=>app.locals.db.close())
    setTimeout(()=>server.closeAllConnections(),20000).unref()
  }
  process.once('SIGTERM',shutdown)
  process.once('SIGINT',shutdown)
}
