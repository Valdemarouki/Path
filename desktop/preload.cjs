const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('pathCaption', Object.freeze({
  action: name => ipcRenderer.invoke('path:caption', name),
  onSize(callback) {
    const listener = (_event, maximized) => callback(maximized);
    ipcRenderer.on('path:caption-state', listener);
    return () => ipcRenderer.removeListener('path:caption-state', listener);
  }
}));
const argument=process.argv.find(value=>value.startsWith('--path-system-language='));
const language=argument?.slice('--path-system-language='.length)||'en';
contextBridge.exposeInMainWorld('pathDesktop',Object.freeze({sharing:process.argv.includes('--path-sharing')?(action,args)=>ipcRenderer.invoke('path:sharing',action,args):null,updates:Object.freeze({status:()=>ipcRenderer.invoke('path:update-status'),action:(action,value)=>ipcRenderer.invoke('path:update-action',action,value),onState:callback=>{const listener=(_event,state)=>callback(state);ipcRenderer.on('path:update-state',listener);return ()=>ipcRenderer.removeListener('path:update-state',listener);}}),accounts:Object.freeze({fullSync:action=>ipcRenderer.invoke('path:sync-full',action),expandedSync:action=>ipcRenderer.invoke('path:sync-expanded',action),setAutoSync:value=>ipcRenderer.invoke('path:sync-auto',value),backgroundSync:()=>ipcRenderer.invoke('path:sync-background'),sync:(choice=null)=>ipcRenderer.invoke('path:sync',choice),migrate:()=>ipcRenderer.invoke('path:account-migrate'),backups:()=>ipcRenderer.invoke('path:account-backups'),status:()=>ipcRenderer.invoke('path:account-status'),signin:()=>ipcRenderer.invoke('path:account-signin'),signout:()=>ipcRenderer.invoke('path:account-signout'),cancel:()=>ipcRenderer.invoke('path:account-cancel'),onState:callback=>{const listener=(_event,state)=>callback(state);ipcRenderer.on('path:account-state',listener);return ()=>ipcRenderer.removeListener('path:account-state',listener);}}),systemLanguage:/^[a-zA-Z0-9_-]{2,40}$/.test(language)?language:'en',setLanguage:value=>{if(['en','ru','pl','es'].includes(value))ipcRenderer.send('path:language',value);}}));
