'use strict';
// Saved works and replaceable recovery copies are separate library views.
window.atlasGallery=(()=>{
 const root=$('gallery'),grid=$('galleryGrid'),search=$('gallerySearch'),sort=$('gallerySort');
 const select=$('gallerySelect'),batch=$('galleryBatch'),resume=$('galleryResume'),files=$('galleryFiles');
 const inside=sel=>root.querySelector(sel);
 const prefs='atlas.gallery.v1',selectedIds=new Set(),filters={all:'全部作品',stars:'收藏',archive:'已归档',recovery:'恢复的'};
 let meta=readLocal(prefs,{}),items=[],filter='all',selecting=false,sequence=0,current=false,saving=Promise.resolve(true);
 let list=readLocal('atlas.gallery.list',false),busy=false,activeKey=null;
 const saveHere=button(inside('.galleryTools'),'保存到作品库',async()=>{
  if(!current||busy)return;
  saveHere.disabled=true;
  try{
   if(await saveToLibrary()){
    saveHere.hidden=true;filter=preference(doc.projectId).archived?'archive':'all';search.value='';
    await refresh('已保存到作品库')
   }
  }finally{saveHere.disabled=false}
 });
 saveHere.id='gallerySave';saveHere.hidden=true;
 const status=t=>inside('.galleryStatus').textContent=t;
 const home=button(document.querySelector('header'),'作品库',()=>show(),'homeKey');
 document.querySelector('.brand').after(home);
 home.title='返回作品库';home.prepend(svgIcon('cards'));
 const padHome=document.querySelector('.padFile img');
 if(padHome){
  const homeKey=button(padHome.parentNode.parentNode,'',()=>show(),'padHome');
  homeKey.title='作品库';homeKey.setAttribute('aria-label','作品库');
  homeKey.append(padHome);document.querySelector('.padTop').prepend(homeKey)
 }
 const hint=$('galleryHint');
 hint.textContent=atlasDevice.browser?'作品保存在此浏览器。移动 HTML、换设备或清理浏览器数据前，请先导出工程。':'作品保存在此应用中。请用「保存工程」另存文件，保留独立备份。';
 function close(){
  sequence++;observer.disconnect();queue.length=0;
  if(root.open)root.close();
  grid.replaceChildren();resize();requestPaint()
 }
 function saved(key){activeKey=key}
 function loaded(){
  activeKey=null;current=true;close();saving=Promise.resolve(true)
 }
 function recover(){
  if(root.open)chooseFilter('recovery');
  else show(false,'recovery')
 }
 function back(){
  if(selecting){selectionMode(false);return true}
  if(current){close();return true}
  return false
 }
 root.oncancel=e=>{e.preventDefault();back()};
 root.onkeydown=e=>{
  if(e.target.matches('input,select'))return;
  if(e.ctrlKey||e.metaKey){
   const key=e.key.toLowerCase();
   if(['n','o','a'].includes(key))e.preventDefault();
   if(key==='n')$('galleryNew').click();
   if(key==='o')$('open').click();
   if(selecting&&key==='a')pickAll()
  }
 };
 async function show(startup=false,section='all'){
  if(root.open||gesture)return;
  window.atlasTouch?.close();
  const token=++sequence;
  selectedIds.clear();selecting=false;select.textContent='选择';
  filter=section;search.value='';batch.hidden=true;resume.hidden=!current;
  saveHere.hidden=!current||!dirty||!!window.atlasSession;
  refreshActions();root.showModal();root.focus();status('正在读取本机作品…');
  saving=!startup&&current&&dirty?backupNow(true):Promise.resolve(true);
  const ok=await saving;
  if(sequence!==token||!root.open)return;
  await refresh();if(!ok)status('作品未能暂存。请返回画布，将工程另存为本地文件。')
 }
 function read(key){return db().then(base=>draftRead(base.transaction('drafts').objectStore('drafts').get(key)))}
 async function refresh(message=''){
  const token=++sequence;
  try{
   const base=await db(),tx=base.transaction(['versions','drafts']);
   const [versions,legacy]=await Promise.all([draftRead(tx.objectStore('versions').getAll()),draftRead(tx.objectStore('drafts').get('recent'))]);
   if(!root.open||sequence!==token)return;
   const latest=new Map();
   for(const v of versions){
    const key=(v.mode||'saved')+':'+v.project;
    if(!latest.has(key)||v.time>=latest.get(key).time)latest.set(key,v)
   }
   if(legacy)latest.set('recent',{key:'recent',mode:'recovery',project:legacy.projectId||'legacyrecent',title:legacy.title||'旧版草稿',time:0});
   items=Array.from(latest.values());meta=readLocal(prefs,{});status(message);render()
  }catch{
   if(root.open){items=[];render();status('本机存储不可用。仍可创建或打开文件，请主动保存工程。')}
  }
 }
 function preference(project){return meta[project]||{}}
 function update(ids,change){
  const next={...readLocal(prefs,{})};
  for(const key of ids)next[key]={...next[key],...change};
  try{localStorage.setItem(prefs,JSON.stringify(next));meta=next;selectionMode(false)}
  catch{status('未能保存作品分类，请检查本机存储。')}
 }
 function matches(item){
  if(filter==='recovery'||item.mode==='recovery')return filter==='recovery'&&item.mode==='recovery';
  const p=preference(item.project);
  if(filter==='archive')return p.archived;
  if(p.archived)return false;
  if(filter==='stars')return p.star;
  return filter==='all'||filter==='group:'+p.group
 }
 function filtered(){
  const text=search.value.trim().toLowerCase();
  return items.filter(v=>matches(v)&&v.title.toLowerCase().includes(text)).sort((a,b)=>
   sort.value==='title'?a.title.localeCompare(b.title,'zh-CN'):sort.value==='old'?a.time-b.time:b.time-a.time)
 }
 function chooseFilter(key){
  filter=key;search.value='';selectionMode(false);inside('.galleryContent').scrollTop=0
 }
 function render(){
  observer.disconnect();queue.length=0;grid.replaceChildren();
  const groups=new Set(items.map(v=>preference(v.project).group).filter(Boolean));
  const choices={...filters};
  for(const name of groups)choices['group:'+name]=name;
  if(!Object.hasOwn(choices,filter))filter='all';
  const nav=$('galleryFilters');nav.replaceChildren();
  for(const [key,name] of Object.entries(choices)){
   const b=button(nav,name,()=>chooseFilter(key),key===filter?'on':'');
   b.prepend(svgIcon(({all:'cards',stars:'star',archive:'archive',recovery:'undo'})[key]||'layers'));
   b.setAttribute('aria-pressed',String(filter===key));
  }
  const recovering=filter==='recovery';
  hint.textContent=recovering?'每个工程只保留最后一份恢复备份。编辑中每 5 分钟更新，离开时再备份。打开后请手动保存。':'手动保存和导入的作品只保存在本机。建议另存 .atlas 文件作为备份。';
  const results=filtered(),learn=filter==='all'&&!search.value&&!selecting;
  inside('.galleryBrowse h2').textContent=learn&&!results.length?'开始绘制':choices[filter]+'  ·  '+results.length;
  $('galleryLearn').hidden=!learn;
  grid.classList.toggle('asList',!!list);
  $('galleryView').replaceChildren(svgIcon(list?'cards':'lines'));
  for(const v of results)card(v);
  if(learn){
   // The first quick canvas keeps the editable startup workspace.
   const b=button(grid,'',()=>guard(()=>{if(current)loadProject(blank());else loaded();chooseTool('land')}),'galleryBlank');
   b.id='galleryQuick';b.append(el('span','','＋'),el('strong','','空白地图'),el('small','','1,600 × 1,100'));
   if(!results.length){
    const file=button(grid,'',()=>$('open').click(),'galleryBlank'),icon=el('span');
    icon.append(svgIcon('openMap'));file.append(icon,el('strong','','打开工程'),el('small','','.atlas  /  .json'))
   }
  }
  if(!results.length&&!learn)grid.append(el('p','galleryEmpty',search.value?'没有找到匹配的作品。':recovering?'没有待恢复的修改。':'这里还没有作品。'));
  renderBatch()
 }
 const queue=[];
 let painting=false;
 function cover(map){
  const [x,y,w,h]=map.bounds,c=el('canvas'),s=Math.min(720/w,480/h);
  c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));
  const model={...map,legend:false,page:{...map.page,north:false,scale:false}};
  asMap(model,'',()=>drawMap(c.getContext('2d'),c.width,c.height,{x:x+w/2,y:y+h/2,s},false,false,true));
  return c.toDataURL('image/webp',.88)
 }
 const observer=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);queue.push(e.target)}
  pump()
 },{root:inside('.galleryContent'),rootMargin:'100px'});
 async function pump(){
  if(painting)return;
  painting=true;
  try{
   while(queue.length){
    const thumb=queue.shift(),v=thumb.record;
    if(!thumb.isConnected)continue;
    try{
     const cacheKey=(v.mode==='recovery'?'restore-cover:':'cover:')+v.project,cache=await read(cacheKey);
     if(!thumb.isConnected)continue;
     if(cache?.key===v.key){thumb.src=cache.src;continue}
     const map=await read(v.key);
     if(!map||!thumb.isConnected)continue;
     const src=cover(map);thumb.src=src;
     const base=await db();if(!thumb.isConnected)continue;
     const tx=base.transaction('drafts','readwrite'),store=tx.objectStore('drafts'),q=store.getKey(v.key);
     q.onsuccess=()=>{if(q.result)store.put({src,key:v.key},cacheKey)};
    }catch{thumb.alt='缩略图暂不可用'}
    await new Promise(r=>setTimeout(r,12))
   }
  }finally{painting=false}
 }
 function card(v){
  const card=el('article','galleryCard'),p=preference(v.project);
  const open=button(card,'',()=>selecting?pick(v.project):enterProject(v),'galleryOpen');
  const img=el('img');img.alt='';img.record=v;img.decoding='async';
  const thumb=el('div','galleryThumb');thumb.append(img);
  const label=el('div','galleryLabel'),date=new Date(v.time);
  const name=el('strong','',v.title);name.title=v.title;
  const dims=v.extent?v.extent.map(n=>+n.toFixed(1)).join(' × ')+'  ·  ':'';
  const detail=v.mode==='recovery'?(v.time?'备份于 '+date.toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):'旧版草稿'):dims+date.toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'});
  label.append(name,el('small','',detail));
  open.append(thumb,label);open.setAttribute('aria-label','打开 '+v.title);
  if(p.star&&v.mode!=='recovery')thumb.append(el('span','galleryStar','★'));
  if(selecting)thumb.append(el('span','galleryCheck',selectedIds.has(v.project)?'✓':''));
  if(!selecting){
   const b=button(card,'•••',()=>manage(v),'galleryDots');b.setAttribute('aria-label','管理 '+v.title);
   open.oncontextmenu=e=>{e.preventDefault();manage(v)};
   let hold,origin,held=false;
   open.addEventListener('pointerdown',e=>{
    held=false;if(e.pointerType!=='touch')return;
    origin=e;hold=setTimeout(()=>{held=true;manage(v)},500)
   });
   open.addEventListener('pointermove',e=>{if(origin&&Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)>9)clearTimeout(hold)});
   for(const key of ['pointercancel','pointerup','pointerleave','contextmenu'])open.addEventListener(key,()=>clearTimeout(hold));
   open.addEventListener('click',e=>{if(held)e.stopImmediatePropagation()},true)
  }
  card.dataset.project=v.project;card.classList.toggle('picked',selectedIds.has(v.project));
  grid.append(card);observer.observe(img)
 }
 async function enterProject(v){
  if(current&&v.key===activeKey){close();return}
  if(busy)return;
  const token=sequence;
  try{
   const data=await read(v.key);
   if(!root.open||sequence!==token)return;
   if(!data)throw Error();
   const enter=()=>{
    if(v.key==='recent'&&!data.projectId)data.projectId=v.project;
    loadProject(data,v.mode==='recovery');saved(v.key);
    if(v.mode==='recovery')backupStamp=nextSave
   };
   if(backupStamp===nextSave)enter();else guard(enter)
  }catch{status('此版本未能打开，请查看「恢复的」或磁盘备份。')}
 }
 function selectionMode(on){
  selecting=on;selectedIds.clear();select.textContent=on?'完成':'选择';render()
 }
 function pick(key){
  if(selectedIds.has(key))selectedIds.delete(key);else selectedIds.add(key);
  for(const card of grid.children)if(card.dataset.project===key){
   card.classList.toggle('picked',selectedIds.has(key));
   card.querySelector('.galleryCheck').textContent=selectedIds.has(key)?'✓':''
  }
  renderBatch()
 }
 function pickAll(){for(const v of filtered())selectedIds.add(v.project);render()}
 function renderBatch(){
  batch.hidden=!selecting;if(!selecting)return;
  batch.replaceChildren(el('b','',selectedIds.size+' 项'));
  button(batch,'全选',pickAll);
  if(filter!=='recovery')for(const [label,fn] of [['分组',()=>group([...selectedIds])],['收藏',()=>update(selectedIds,{star:true})],
   [filter==='archive'?'恢复':'归档',()=>update(selectedIds,{archived:filter!=='archive'})]]){
   button(batch,label,fn).disabled=!selectedIds.size
  }
  button(batch,'永久删除…',()=>confirmDelete(filtered().filter(v=>selectedIds.has(v.project))),'galleryDanger').disabled=!selectedIds.size
 }
 function group(ids){
  modal('整理到分组',box=>{
   const name=field(box,'分组名称',preference(ids[0]).group||'','text',null,{maxLength:40});
   const existing=[...new Set(items.map(v=>preference(v.project).group).filter(Boolean))];
   for(const k of existing)button(box,k,()=>{name.value=k});
   note(box,'输入新名称即可创建分组。留空会移出当前分组。');
   return()=>update(ids,{group:name.value.trim()})
  })
 }
 async function revise(v,name,copy){
  if(busy)return;
  busy=true;
  try{
   const value=await read(v.key);if(!value)throw Error();
   if(copy)value.projectId=id();
   value.title=name;
   const active=!copy&&current&&v.key===activeKey;
   if(active){
    change({title:name},'作品重命名')
   }
   const ok=active?await saveToLibrary():await writeDraft(value,null,'saved');
   if(!ok)throw Error();
   await refresh(copy?'已创建独立副本':'已更新本机作品名称')
  }catch{status('写入失败，原版本仍在。请检查本机存储。')}
  finally{busy=false}
 }
 async function removeRecords(records,recoveryOnly){
  if(busy)return;
  busy=true;
  const ids=new Set(records.map(v=>v.project));
  try{
   const base=await db(),tx=base.transaction(['versions','drafts'],'readwrite');
   const versions=tx.objectStore('versions'),drafts=tx.objectStore('drafts');
   const query=versions.getAll();
   query.onsuccess=()=>{
    for(const r of query.result)if(ids.has(r.project)&&(!recoveryOnly||r.mode==='recovery')){
     versions.delete(r.key);drafts.delete(r.key)
    }
    for(const key of ids){
     drafts.delete('restore-cover:'+key);
     if(!recoveryOnly)drafts.delete('cover:'+key)
    }
    if(records.some(v=>v.key==='recent'))drafts.delete('recent')
   };
   await finishStore(tx);
   if(!recoveryOnly){
    const next={...readLocal(prefs,{})};
    for(const key of ids)delete next[key];
    meta=next;putLocal(prefs,next)
   }
   if(current&&ids.has(doc.projectId)&&(!recoveryOnly||dirty||records.some(v=>v.key===activeKey))){
    stopBackup();current=false;activeKey=null;resume.hidden=saveHere.hidden=true;
    dirty=false;loadProject(blank(),false,true);host?.postMessage({cmd:'dirty',value:false})
   }
   selectedIds.clear();selecting=false;select.textContent='选择';
   await refresh('已永久删除 '+records.length+' 项')
  }catch{status('删除未完成，请重新打开作品库并核对。')}
  finally{busy=false}
 }
 function confirmDelete(records){
  if(!records.length||busy)return;
  const recoveryOnly=records.every(v=>v.mode==='recovery');
  const subject=records.length===1?'「'+records[0].title+'」':records.length+' 项';
  modal('永久删除'+(recoveryOnly?'恢复备份':'作品'),box=>{
   note(box,'将永久删除'+subject+(recoveryOnly?'的恢复备份，保留已保存的作品。':'及其在本机作品库中的所有版本、恢复备份和缩略图。'));
   box.append(el('p','deleteWarning','此操作无法撤销。磁盘上独立的工程文件不受影响。'));
   if(current&&records.some(v=>v.project===doc.projectId)&&(!recoveryOnly||dirty))
    note(box,'对应的画布将一并关闭。');
   return()=>removeRecords(records,recoveryOnly)
  },'永久删除');
  $('cancel').focus()
 }
 async function promote(v){
  if(busy)return;
  busy=true;
  try{
   const data=await read(v.key);if(!data)throw Error();
   const same=current&&activeKey===v.key;
   if(!data.projectId)data.projectId=v.project;
   const ok=same?await saveToLibrary():await writeDraft(data,null,'saved',true);
   if(!ok)throw Error();
   if(v.key==='recent'){
    const base=await db(),tx=base.transaction('drafts','readwrite');
    tx.objectStore('drafts').delete('recent');await finishStore(tx)
   }
   filter=preference(v.project).archived?'archive':'all';search.value='';await refresh('已保存到作品库')
  }catch{status('未能写入作品库，请导出副本。')}
  finally{busy=false}
 }
 function manage(v){
  if(!root.open||document.querySelector('dialog[open]:not(#gallery)'))return;
  const p=preference(v.project),box=lessonDialog(v.title,'galleryOptions');
  function option(title,fn){button(box,title,()=>{box.close();fn()})}
  if(v.mode==='recovery'){
   option('恢复到画布',()=>enterProject(v));
   option('保存到作品库',()=>{
    if(items.some(o=>o.project===v.project&&o.mode!=='recovery'))
     modal('更新已保存作品',a=>{note(a,'用这份恢复备份替换库中的已保存版本？');return()=>promote(v)},'更新作品');
    else promote(v)
   })
  }else{
  option('重命名',()=>modal('重命名本机作品',a=>{
   const input=field(a,'名称',v.title,'text',null,{maxLength:120});
   return()=>{if(!input.value.trim())throw Error('请输入名称');revise(v,input.value.trim(),false)}
  }));
  option('复制副本',()=>revise(v,v.title+' 副本',true));
  option(p.star?'取消收藏':'收藏',()=>update([v.project],{star:!p.star}));
  option('移至分组…',()=>group([v.project]));
  }
  option('导出工程副本',async()=>{
   try{
    const data=await read(v.key);if(!data)throw Error();
    download(JSON.stringify(data),'application/json',v.title.replace(/[\\/:*?"<>|]/g,'_').slice(0,100)+'.atlas')
   }catch{status('导出失败，请重新打开作品')}
  });
  if(v.mode!=='recovery')option(p.archived?'从归档恢复':'归档',()=>update([v.project],{archived:!p.archived}));
  button(box,'永久删除…',()=>{box.close();confirmDelete([v])},'galleryDanger');
  box.showModal()
 }
 async function importFiles(input){
  if(busy||!input.length)return;
  busy=true;let added=0,failed=0;
  try{
   for(const file of input){
    try{
     const value=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
     checkDocument(structuredClone(value));value.projectId=id();
     if(await writeDraft(value,null,'saved'))added++;else failed++
    }catch{failed++}
   }
   filter='all';search.value='';await refresh('已导入 '+added+' 份独立副本'+(failed?'，'+failed+' 份读取失败':''))
  }finally{busy=false}
 }
 select.onclick=()=>selectionMode(!selecting);
 resume.onclick=close;
 $('galleryNew').onclick=()=>$('new').click();
 $('galleryImport').onclick=()=>files.click();
 if(atlasDevice.apple)files.removeAttribute('accept');
 files.onchange=()=>{const input=Array.from(files.files);files.value='';importFiles(input)};
 root.ondragover=e=>e.preventDefault();
 root.ondrop=e=>{e.preventDefault();importFiles(Array.from(e.dataTransfer.files))};
 search.oninput=render;sort.onchange=render;
 $('galleryView').onclick=()=>{list=!list;putLocal('atlas.gallery.list',list);render()};
 let collaboration='';
 if(host)host.addEventListener('message',event=>{
  const m=event.data;
  if(m.type==='collaboration'){
   collaboration=m.version;
   inside('.galleryBar>b').textContent='Atlas Workshop · '+m.version;
   refreshActions()
  }
  if(m.type==='collaborationResult')status(m.text)
 });
 function openCollaboration(){
  const d=lessonDialog('本地协作','galleryOptions collaborationOptions');
  const choose=(title,action,primary=false)=>button(d,title,()=>{
   d.close();host.postMessage({cmd:'collaboration',action})
  },primary?'action':'');
  d.append(el('p','','选择独立的 .atlas 文件。协作画布会自动写回每次完成的编辑，并在文件旁保留快照。作品库中的地图请先导出副本。'));
  choose('打开协作画布…','live',true);
  d.append(el('h3','','连接 AI 助手'),el('p','','为助手选择专用文件夹，再将复制的 MCP 配置粘贴到客户端。读写模式允许修改该目录中的所有 .atlas 文件。'));
  choose('复制只读配置…','readonly');
  choose('复制读写配置…','config');
  d.showModal()
 }
 function secondary(parent,d){
  function option(name,fn){button(parent,name,()=>{d?.close();fn()})}
  option('打开工程…',()=>$('open').click());option('最近文件',recentFiles.show);
  if(d&&current&&dirty&&!window.atlasSession)option('保存到作品库',()=>saveHere.click());
  if(collaboration)option('本地协作…',openCollaboration);
  option('示例工程',openExample);option('使用说明',openGuide);
  const labels=atlasDevice.desktopHost?['切换到触控布局','切换到桌面布局']:['切换到触控界面','切换到桌面端界面'];
  if(atlasDevice.canSwitch)option(labels[Number(atlasDevice.touch)],()=>{
   window.atlasTouch.setMode(!atlasDevice.touch);
   refreshActions()
  })
 }
 function refreshActions(){const actions=inside('.galleryOther');actions.replaceChildren();if(!atlasDevice.touch)secondary(actions)}
 $('galleryMore').onclick=()=>{
  const d=lessonDialog('作品库','galleryOptions');secondary(d,d);d.showModal()
 };
 for(const [key,t] of Object.entries(tutorials)){
  const b=button(inside('.galleryExamples'),'',()=>startExample(key),'galleryDemo');
  const img=el('img');img.alt='';
  const showDemo=new IntersectionObserver(entries=>{
   if(!entries.some(e=>e.isIntersecting))return;
   showDemo.disconnect();
   try{img.src=cover(lessonMap(key))}catch{img.src='guide/'+key+'-map.webp'}
  });
  showDemo.observe(img);
  b.dataset.demo=key;b.append(img,el('strong','',t.title),el('small','',t.topic))
 }
 show(true);
 document.body.classList.remove('starting');
 return {show,loaded,back,status,saved,recover}
})();
// A native file-open request must win over the initial library screen.
if(host){host.postMessage({cmd:'driver',value:tablet.driver});host.postMessage({cmd:'ready'})}
