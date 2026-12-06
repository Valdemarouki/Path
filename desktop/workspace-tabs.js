// One renderer and one repository per profile. Tabs keep only navigation and view state.
(() => {
  const bar = document.querySelector('.path-window-chrome');
  if (!bar || !window.pathCaption) return;
  const mac = navigator.platform.startsWith('Mac');
  if(mac)bar.classList.add('pw-mac');
  const key = STORE + '-desktop-tabs-v1';
  const words = {
    en:['New tab','Close tab','Minimize','Maximize','Restore','Close window','Finish the current edit before switching tabs.','Open in new tab','Shared'],
    ru:['Новая вкладка','Закрыть вкладку','Свернуть','Развернуть','Восстановить размер','Закрыть окно','Заверши редактирование перед сменой вкладки.','Открыть в новой вкладке','Общая'],
    pl:['Nowa karta','Zamknij kartę','Minimalizuj','Maksymalizuj','Przywróć','Zamknij okno','Zakończ edycję przed zmianą karty.','Otwórz w nowej karcie','Udostępnione'],
    es:['Nueva pestaña','Cerrar pestaña','Minimizar','Maximizar','Restaurar','Cerrar ventana','Termina la edición antes de cambiar de pestaña.','Abrir en una pestaña nueva','Compartido']
  };
  const labels = () => words[pathLanguage()] || words.en;
  const glyphs = {close:'<path d="m4 4 8 8m0-8-8 8"/>',minimize:'<path d="M3 9.5h10"/>',maximize:'<rect x="3" y="3" width="10" height="10" rx="1.7"/>',restore:'<path d="M5.5 3.2V3a1.2 1.2 0 0 1 1.2-1.2H13a1.2 1.2 0 0 1 1.2 1.2v6.2a1.2 1.2 0 0 1-1.2 1.2"/><rect x="2" y="5" width="9" height="9" rx="1.5"/>',plus:'<path d="M3 8h10M8 3v10"/>',team:'<circle cx="6" cy="5" r="2"/><path d="M2 13v-1a4 4 0 0 1 8 0v1m0-10a2 2 0 0 1 0 4m2 2a3 3 0 0 1 2 3"/>'};
  function glyph(name) {return '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>';}
  function element(tag, cls, parent) {
    const node=document.createElement(tag); node.className=cls; parent.append(node); return node;
  }
  function button(cls, parent, click, symbol) {
    const node=element('button',cls,parent); node.type='button'; if(symbol)node.innerHTML=glyph(symbol);
    node.addEventListener('click',click); return node;
  }
  function label(node,text){node.title=text;node.setAttribute('aria-label',text);}
  bar.removeAttribute('aria-hidden');bar.setAttribute('data-no-translate','');bar.replaceChildren();
  const strip=element('div','pw-tabs',bar);
  const plus=button('pw-plus',bar,()=>add('today'), 'plus');
  element('div','path-window-drag',bar);
  const controls=element('div','pw-caption',bar);
  const captions=['minimize','maximize','close'].map(action=>button('',controls,()=>window.pathCaption.action(action).catch(()=>{}),action));
  let maximized=false;
  function paintCaption(value){maximized=value;captions[1].innerHTML=glyph(value?'restore':'maximize');captionLabels();}
  function captionLabels(){const w=labels();[w[2],w[maximized?4:3],w[5]].forEach((v,i)=>label(captions[i],v));label(plus,w[0]+(mac?' (⌘T)':' (Ctrl+T)'));}
  window.pathCaption.onSize(paintCaption);
  window.pathCaption.action('state').then(paintCaption).catch(()=>{});
  const pages={today:'Today',calendar:'Calendar',sport:'Sport',projects:'Projects',canvas:'Canvas',habits:'Habits',notes:'Notes',progress:'Progress',settings:'Settings'};
  const routeIcons={today:'home',projects:'project',notes:'note',habits:'check'};
  const objectKeys={projects:'projectId',canvas:'canvasId',notes:'selectedNote'};
  const records = route => route==='projects'?data.projects:route==='canvas'?data.canvases:data.notes;
  function title(tab){
    const id=tab.state[objectKeys[tab.route]], record=id && records(tab.route)?.find(r=>r.id===id);
    return tab.shared?.name || record?.name || record?.title || pathT(pages[tab.route]);
  }
  const tabs=[], recent=[], closed=[], nodes=new Map();
  let active, restoring=false, pending=null, sequence=0;
  function fresh(route,state={},shared=null){return {route,state,shared,scroll:0,back:[],forward:[]};}
  function remember(tab){const i=recent.indexOf(tab);if(i>=0)recent.splice(i,1);recent.push(tab);}
  let lastSaved;
  function saveTabs(){
    try{
      const payload=JSON.stringify({tabs,active:tabs.indexOf(active),recent:recent.map(t=>tabs.indexOf(t))});
      if(payload!==lastSaved){localStorage.setItem(key,payload);lastSaved=payload;}
    }catch{}
  }
  function readTab(s){
    if(!s||!pathValidRoute(s.route)||!s.state||typeof s.state!=='object')return null;
    const t=fresh(s.route,s.state,s.shared&&typeof s.shared.id==='string'&&['projects','canvas'].includes(s.route)?s.shared:null);
    t.scroll=Number(s.scroll)||0;t.caret=s.caret;t.inside=s.inside;
    return t;
  }
  function capture(){
    const t=active;if(!t||restoring)return;
    const state=pathRouteSnapshot(), shared=document.querySelector('[data-path-shared-workspace]');
    if(pending && (pending.tab!==t||t.route!==view||state[objectKeys[view]]!==t.state[objectKeys[t.route]])){pending=null;sequence++;}
    const ref=shared?{id:shared.dataset.pathSharedWorkspace,name:shared.getAttribute('aria-label')}:(pending?.tab===t?pending.ref:null);
    const prev={route:t.route,state:t.state,shared:t.shared};
    if(t.route!==view || t.state[objectKeys[t.route]]!==state[objectKeys[view]] || t.shared?.id!==ref?.id){
      t.back.push(prev);if(t.back.length>40)t.back.shift();t.forward=[];
    }
    t.route=view;t.state=state;t.shared=ref;
  }
  function draw(){
    for(const t of tabs){
      const n=nodes.get(t);if(!n)continue;
      const text=title(t), signature=[text,t.route,!!t.shared,pathLanguage()].join('|');
      if(n.signature!==signature){
        n.signature=signature;n.name.textContent=text;n.mark.innerHTML=t.shared?glyph('team'):'';
        n.icon.innerHTML=icon(routeIcons[t.route]||t.route,15);
        label(n.open,(t.shared?labels()[8]+' · ':'')+text);label(n.close,labels()[1]+' · '+text);
      }
      n.el.classList.toggle('current',t===active);n.open.setAttribute('aria-pressed',String(t===active));
    }
    captionLabels();saveTabs();
  }
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.dataset.uiMotion==='off';
  function motion(node, opening, end){
    const width=node.getBoundingClientRect().width, opacity=getComputedStyle(node).opacity;
    node.getAnimations?.().forEach(a=>a.cancel());
    if(reduced()||!node.animate){end?.();return;}
    const wide={flexBasis:width+'px',minWidth:Math.min(78,width)+'px',opacity,transform:'translateY(0)'};
    const narrow={flexBasis:'0px',minWidth:'0px',opacity:0,transform:'translateY(3px)'};
    const a=node.animate(opening?[narrow,wide]:[wide,narrow],{duration:opening?235:180,easing:'cubic-bezier(.22,.75,.22,1)',fill:'both'});
    a.onfinish=()=>{end?.();a.cancel();};
  }
  function mount(t){
    const el=element('div','pw-tab',strip),open=button('pw-open',el,()=>switchTo(t));
    const markIcon=element('span','pw-icon',open),name=element('span','pw-name',open),mark=element('span','pw-mark',open);
    const close=button('pw-close',el,()=>remove(t),'close');
    nodes.set(t,{el,open,icon:markIcon,name,mark,close});el.draggable=true;
    el.onauxclick=e=>{if(e.button===1){e.preventDefault();remove(t);}};
    el.onmousedown=e=>{if(e.button===1)e.preventDefault();};
    el.ondragstart=e=>{dragged=t;e.dataTransfer.setData('text/plain','Path');e.dataTransfer.effectAllowed='move';};
    el.ondragover=e=>{if(dragged)e.preventDefault();};
    el.ondrop=e=>{if(!dragged||dragged===t)return;e.preventDefault();const moving=dragged;
      tabs.splice(tabs.indexOf(moving),1);const after=e.clientX>el.getBoundingClientRect().left+el.offsetWidth/2;
      tabs.splice(tabs.indexOf(t)+(after?1:0),0,moving);strip.insertBefore(nodes.get(moving).el,after?el.nextSibling:el);saveTabs();};
    el.ondragend=()=>{dragged=null;};
  }
  let dragged=null;
  function canLeave(){
    if(editor||document.querySelector('dialog[open],.path-confirm-dialog')||canvasGesture||canvasInkGesture||projectQuickDraft?.title?.trim()){
      toast(labels()[6]);return false;
    }
    if(!flushNote()||(canvasNoteDraft&&!closeCanvasNoteDraft()))return false;
    const host=document.querySelector('[data-path-shared-workspace]');
    capture();
    if(host){
      restoring=true;
      try{if(!host.pathTabSuspend?.()){toast(labels()[6]);return false;}}finally{restoring=false;}
    }
    if(view==='canvas'&&canvasId){canvasZoomStop(true);const space=document.querySelector('#canvas-space');if(space)persistCanvasViewport(canvasId,space);}
    active.scroll=window.scrollY;
    const body=document.querySelector('#note-body');active.caret=body?[body.selectionStart,body.selectionEnd,body.scrollTop]:null;
    active.inside=[...document.querySelectorAll('.workflow-scroll,.calendar-scroll,.board-col')].map(e=>[e.scrollLeft,e.scrollTop]);
    pending=null;sequence++;return true;
  }
  function show(t, focusTab=true){
    active=t;remember(t);const token=++sequence,ref=t.shared;
    pending=ref?{tab:t,ref}:null;restoring=true;
    try{pathProfileOpen=false;view=t.route;pathApplyRouteState(view,t.state);
      if(mac && typeof PathPortrait!=='undefined' && PathPortrait.renderTab)PathPortrait.renderTab(render);
      else render();}finally{restoring=false;}
    capture();draw();
    const n=nodes.get(t);if(focusTab)n.open.focus({preventScroll:true});n.el.scrollIntoView({block:'nearest',inline:'nearest'});
    window.scrollTo(0,t.scroll||0);
    document.querySelectorAll('.workflow-scroll,.calendar-scroll,.board-col').forEach((e,i)=>{const a=t.inside?.[i];if(a){e.scrollLeft=a[0];e.scrollTop=a[1];}});
    const input=document.querySelector('#note-body');if(input&&t.caret){input.setSelectionRange?.(t.caret[0],t.caret[1]);input.scrollTop=t.caret[2]||0;}
    if(ref){
      const list=document.querySelector('path-shared-library[kind="'+(t.route==='canvas'?'canvas':'project')+'"]');
      const current=()=>active===t&&sequence===token&&list?.isConnected&&pending?.tab===t;
      if(list&&window.pathDesktop?.sharing)window.pathDesktop.sharing('get',{id:ref.id,detailVersion:3}).then(r=>{
        if(current())list.openResource(r);
      }).catch(()=>{if(current())toast(pathT('Shared workspace unavailable'));}).finally(()=>{
        if(current()){pending=null;capture();draw();}
      });else{pending=null;capture();draw();}
    }
  }
  function switchTo(t){if(active!==t&&canLeave())show(t);}
  function add(route,state={},shared=null,existing=null){
    if(!canLeave())return;
    const t=existing||fresh(route,state,shared);tabs.push(t);mount(t);show(t);
    motion(nodes.get(t).el,true,()=>{if(active===t)nodes.get(t)?.el.scrollIntoView({block:'nearest',inline:'nearest'});});
    return t;
  }
  function remove(t){
    const n=nodes.get(t);if(!n||!tabs.includes(t))return;
    const selected=t===active;if(selected&&!canLeave())return;
    const index=tabs.indexOf(t);tabs.splice(index,1);
    const m=recent.indexOf(t);if(m>=0)recent.splice(m,1);
    closed.push(t);if(closed.length>20)closed.shift();
    nodes.delete(t);n.el.inert=true;
    if(selected){
      let next=recent.at(-1)||tabs[index]||tabs.at(-1);
      if(!next){next=fresh('today');tabs.push(next);mount(next);}
      show(next);
    }else draw();
    motion(n.el,false,()=>n.el.remove());
  }
  function travel(back){
    const from=back?active.back:active.forward,to=back?active.forward:active.back;
    if(!from.length||!canLeave())return;
    to.push({route:active.route,state:active.state,shared:active.shared});
    Object.assign(active,from.pop(),{scroll:0,inside:null,caret:null});show(active);
  }
  function targetFor(e){
    const b=e.target.closest?.('[data-nav],[data-project-open],[data-note-open-project],[data-canvas-open],[data-note-open],[data-project-note-open],[data-shared-card]');
    if(!b)return null;const d=b.dataset;
    if(d.nav&&pathValidRoute(d.nav))return fresh(d.nav);
    const project=d.projectOpen||d.noteOpenProject,note=d.noteOpen||d.projectNoteOpen;
    const route=project?'projects':note?'notes':d.canvasOpen?'canvas':view;
    if(!objectKeys[route])return null;
    const src=project||note||d.canvasOpen;
    const kind=route==='canvas'?'canvas':'project';
    const list=document.querySelector('path-shared-library[kind="'+kind+'"]');
    const remote=d.sharedCard||list?.resources?.find(r=>r.source===src)?.id;
    if(remote)return fresh(route,{}, {id:remote,name:b.querySelector('h2,strong')?.textContent||b.textContent.trim()});
    // A paired personal card may still be waiting for its permission-aware library lookup.
    if(list&&window.pathDesktop?.sharing&&src&&route!=='notes'&&!list.resources)return null;
    return fresh(route,src?{[objectKeys[route]]:src}:{});
  }
  function openTarget(t){
    const k=objectKeys[t.route],match=tabs.find(x=>x.route===t.route&&(t.shared?x.shared?.id===t.shared.id:!x.shared&&(x.state[k]||null)===(t.state[k]||null)));
    if(match)switchTo(match);else add(t.route,t.state,t.shared);
  }
  for(const type of ['mousedown','auxclick','click'])window.addEventListener(type,e=>{
    if(!(e.button===1||(type==='click'&&(e.ctrlKey||e.metaKey))))return;
    const t=targetFor(e);if(!t)return;e.preventDefault();e.stopImmediatePropagation();if(type!=='mousedown')openTarget(t);
  },true);
  window.addEventListener('keydown',e=>{
    if(e.isComposing)return;const mod=e.ctrlKey||e.metaKey;
    if(mod&&!e.altKey&&['KeyT','KeyW','Tab'].includes(e.code)){
      e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
      if(e.code==='KeyW')remove(active);
      else if(e.code==='Tab')switchTo(tabs[(tabs.indexOf(active)+(e.shiftKey?tabs.length-1:1))%tabs.length]);
      else if(e.shiftKey){const t=closed.at(-1);if(t&&add(t.route,t.state,t.shared,t))closed.pop();}
      else add('today');
    }else if(e.altKey&&!mod&&['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();travel(e.code==='ArrowLeft');}
  },true);
  let menu;
  document.addEventListener('contextmenu',e=>{const t=targetFor(e);if(!t)return;e.preventDefault();menu?.remove();
    menu=button('pw-menu',document.body,()=>{menu.remove();openTarget(t);});menu.textContent=labels()[7];
    menu.style.left=Math.max(0,Math.min(e.clientX,innerWidth-menu.offsetWidth))+'px';menu.style.top=Math.min(e.clientY,innerHeight-menu.offsetHeight)+'px';menu.focus();});
  document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))menu.remove();},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')menu?.remove();});
  let initial=null;
  try{initial=JSON.parse(localStorage.getItem(key));}catch{}
  if(Array.isArray(initial?.tabs)&&initial.tabs.every(readTab)){
    tabs.push(...initial.tabs.map(readTab));active=tabs[initial.active];
    for(const i of Array.isArray(initial.recent)?initial.recent:[])if(tabs[i])remember(tabs[i]);
  }
  if(!active){tabs.length=0;recent.length=0;active=fresh(view,pathRouteSnapshot());tabs.push(active);}
  tabs.forEach(mount);remember(active);
  const persistRoute=pathPersistNavigation;
  pathPersistNavigation=function(){persistRoute();if(!restoring){capture();draw();}};
  document.addEventListener('path-shared-tab-change',()=>{if(!restoring){capture();draw();}});
  if(initial?.tabs?.length)show(active,false);else draw();
  // Shared workspaces dispose their editors on pagehide. Keep their saved route
  // intact while that disposal dispatches its ordinary workspace-closed event.
  window.addEventListener('pagehide',()=>{
    active.scroll=window.scrollY;capture();saveTabs();restoring=true;
  },true);
  window.addEventListener('pageshow',event=>{if(event.persisted){restoring=false;show(active,false);}});
})();
