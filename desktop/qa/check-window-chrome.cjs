const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const html=read('app/index.html'),main=read('main.cjs');
assert(html.includes('class="path-window-chrome"') && html.includes('pw-tabs'));
assert(html.includes('app-region:drag') && html.includes('app-region:no-drag'));
assert(main.includes('frame:false') && main.includes('caption.installWindowControls(ipcMain, trusted)'));
assert(main.includes('will-prevent-unload') && main.includes('contextIsolation:true,sandbox:true,webSecurity:true'));
assert(!read('../path2-beta-standalone.html').includes('pw-tabs'));
console.log('PASS desktop-only workspace chrome and native bridge configuration.');
