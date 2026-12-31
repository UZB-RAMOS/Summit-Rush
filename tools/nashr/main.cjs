'use strict'
// Summit Rush'ning Windows qobig'i (Electron). npm run nashr uni nashr/Windows/resources/app ga qo'yadi. Internetga chiqmaydi.
const { app, BrowserWindow, Menu, protocol, session, dialog } = require('electron')
const fs = require('node:fs/promises')
const path = require('node:path')
const root = path.join(__dirname, 'web')
protocol.registerSchemesAsPrivileged([{ scheme:'dovon', privileges: {
  standard:true, secure:true, supportFetchAPI:true, corsEnabled:true, stream:true, codeCache:true
}}])
const types = {
  '.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.json':'application/json','.woff2':'font/woff2',
  '.mp3':'audio/mpeg','.webp':'image/webp','.png':'image/png','.wasm':'application/wasm',
  '.webmanifest':'application/manifest+json','.bin':'application/octet-stream'
}
async function asset(request) {
  const u=new URL(request.url)
  const ext=path.extname(u.pathname)
  if(u.host!=='game'||!/^\/(?:assets\/)?[\w.-]+$/.test(u.pathname)||!types[ext])return new Response(null,{status:404})
  try {
    const bytes=await fs.readFile(path.join(root,u.pathname.slice(1)))
    return new Response(bytes,{headers:{'Content-Type':types[ext],'Content-Length':String(bytes.length)}})
  } catch { return new Response(null,{status:404}) }
}
let win
function openGame(){
  win=new BrowserWindow({title:'Summit Rush',width:1440,height:900,minWidth:800,minHeight:450,
    backgroundColor:'#060c14',autoHideMenuBar:true,icon:path.join(root,'icon-512.png'),
    webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,devTools:false}})
  const content=win.webContents
  content.setWindowOpenHandler(()=>({action:'deny'}))
  content.on('will-navigate',e=>e.preventDefault())
  content.on('before-input-event',(e,key)=>{
    if(key.type!=='keyDown'||key.isAutoRepeat)return
    if(key.key==='F11'||(key.alt&&key.key==='Enter')){
      e.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    }
  })
  content.on('render-process-gone',(_,details)=>{
    if(details.reason!=='clean-exit'&&win&&!win.isDestroyed()){
      dialog.showErrorBox('Summit Rush','Grafika oynasi yopildi. / Please restart using low graphics.')
      app.quit()
    }
  })
  win.on('closed',()=>{win=null})
  win.loadURL('dovon://game/index.html').catch(e=>{dialog.showErrorBox('Summit Rush',String(e));app.quit()})
}
if(process.platform==='win32'&&!app.requestSingleInstanceLock())app.quit()
else {
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}})
 app.whenReady().then(()=>{
   Menu.setApplicationMenu(null)
   session.defaultSession.setPermissionRequestHandler((_c,_p,reply)=>reply(false))
   session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_d,reply)=>reply({cancel:true}))
   protocol.handle('dovon',asset)
   openGame()
 })
 app.on('window-all-closed',()=>app.quit())
}
