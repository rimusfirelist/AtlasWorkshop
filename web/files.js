// A project is a complete self-contained document. No user code is run on open.
function checkDocument(o){
 const ok=(pass)=>{if(!pass)throw Error('工程文件损坏或格式不兼容')};
 const coord=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e7);
 const rings=a=>Array.isArray(a)&&a.every(r=>Array.isArray(r)&&r.length>=3&&r.every(coord));
 ok(['AtlasWorkshop/1','AtlasWorkshop/2','AtlasWorkshop/3'].includes(o.format)&&typeof o.title==='string'&&o.km>0&&Number.isFinite(o.km)&&o.bounds?.length===4&&o.bounds.every(Number.isFinite)&&o.bounds[2]>0&&o.bounds[3]>0);
 ok(rings(o.rings)&&Array.isArray(o.features)&&Array.isArray(o.regions));
 if(o.symbols)ok(Array.isArray(o.symbols)&&o.symbols.length<=512&&o.symbols.every(validSign)&&new Set(o.symbols.map(s=>s.key)).size===o.symbols.length);
 const known=k=>typeof k==='string'&&(Object.hasOwn(icons,k)||o.symbols?.some(s=>s.key===k));
 validateAnnotations(o,ok);validateBoundaryStyles(o,ok);
 const ids=new Set();
 for(let f of [...o.regions,...o.features]){
  ok(f.id&&typeof f.id==='string'&&!ids.has(f.id));ids.add(f.id);
  if(f.rings)ok(rings(f.rings));if(f.band)ok(rings(f.band));
  if(f.pts)ok(f.pts.length&&f.pts.every(coord));
  if(f.path)ok(typeof f.path==='string'&&/^[MmZzLlHhVvCcSsQqTtAaEe0-9+.,\s-]+$/.test(f.path));
  if(f.type==='ridge')ok(f.r>0&&Number.isFinite(f.r)&&f.pts?.length);
  if(f.type==='lake')ok(f.rings);
  if(f.type==='river'||f.type==='border')ok(f.path||f.pts?.length);
  if(f.type==='river')ok(f.pts?.length&&(!f.radii||f.radii.length===f.pts.length&&f.radii.every(t=>Number.isFinite(t)&&t>0)));
  if(f.type==='label'||f.type==='marker')ok(typeof f.text==='string');
  if(f.type==='label'||f.type==='marker')ok(coord([f.x,f.y]));
  if(f.type==='marker')ok(known(f.icon));
 }
 const dict=new Map(o.regions.map(r=>[r.id,r]));
 for(let r of o.regions){
  ok(r.rings&&typeof r.name==='string'&&!r.type);let seen=new Set();
  while(r.parent){ok(!seen.has(r)&&dict.has(r.parent));seen.add(r);r=dict.get(r.parent)}
 }
 if(o.legendNotes)ok(typeof o.legendNotes==='string');
 if(o.legendTitle)ok(typeof o.legendTitle==='string');
 if(o.reference)ok(/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=\s]+$/.test(o.reference.src)&&o.reference.rect.length===4&&o.reference.rect.every(Number.isFinite));
 if(!o.layers)o.layers=defaultLayers();
 if(!o.layers.some(t=>t.id==='pattern'))o.layers.push({id:'pattern',opacity:1,visible:true,locked:false});
 if(o.dem)ok(validGrid(o.dem));
 if(!o.layers.some(t=>t.id==='elevation'))o.layers.splice(Math.max(0,o.layers.findIndex(l=>l.id==='region')),0,{id:'elevation',visible:true,locked:false,opacity:.65});
 const byId=new Map(o.layers.map(l=>[l.id,l]));
 ok(byId.size===o.layers.length&&Object.keys(names).every(k=>byId.has(k)));
 const hex=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
 for(let l of o.layers){
  ok(Number.isFinite(l.opacity)&&l.opacity>=0&&l.opacity<=1);
  if(Object.hasOwn(names,l.id))ok(!l.kind);
  else{
   ok(/^v_[a-zA-Z0-9_-]+$/.test(l.id)&&Object.hasOwn(vectorKinds,l.kind)&&typeof l.name==='string'&&hex(l.color)&&hex(l.stroke));
   ok(Number.isFinite(l.width)&&l.width>0&&Number.isFinite(l.fill)&&l.fill>=0&&l.fill<=100);
   ok(!l.icon||known(l.icon));ok(!l.font||Number.isFinite(l.font));
  }
  if(l.speed!=null)ok(Number.isFinite(l.speed)&&l.speed>0);
  if(l.fields)ok(Array.isArray(l.fields)&&l.fields.every(f=>typeof f.name==='string'&&['number','text'].includes(f.type)))
 }
 for(let f of o.features){
  ok(['vector','pattern','border','marker','label','ridge','lake','river'].includes(f.type));
  if(f.type==='vector'){
   let kind=byId.get(f.layerId)?.kind;
   ok(kind==='point'?coord([f.x,f.y])&&!f.rings&&!f.pts:kind==='line'?f.pts?.length>=2&&!f.rings:kind==='polygon'&&f.rings?.length&&!f.pts)
  }
  if(f.type==='pattern')ok(f.rings?.length&&Object.hasOwn(biomes,f.style)&&(!f.brushId||!!annotation(f.brushId,o))&&(!f.spacing||Number.isFinite(f.spacing)&&f.spacing>0));
  if(f.traffic)ok(Number.isFinite(f.traffic.speed)&&f.traffic.speed>0&&Number.isFinite(f.traffic.grade)&&['both','forward','back'].includes(f.traffic.one));
  if(f.attrs)ok(typeof f.attrs==='object'&&!Array.isArray(f.attrs)&&Object.values(f.attrs).every(v=>typeof v==='string'||Number.isFinite(v)||typeof v==='boolean'));
  if(f.extent)ok(f.extent.length===4&&f.extent.every(Number.isFinite))
 }
 if(o.theme)ok(typeof o.theme.layer==='string'&&byId.has(o.theme.layer)&&typeof o.theme.key==='string'&&typeof o.theme.title==='string'&&Number.isFinite(o.theme.min)&&Array.isArray(o.theme.bins)&&o.theme.bins.length<=10&&o.theme.bins.every(b=>Number.isFinite(b.limit)&&hex(b.color)));
 if(o.page)ok([o.page.title,o.page.subtitle].every(t=>t==null||typeof t==='string'));
 if(o.geo)ok(coord([o.geo.x,o.geo.y])&&coord([o.geo.lon,o.geo.lat])&&Math.abs(o.geo.lat)<90&&Math.abs(o.geo.lon)<=180);
 if(o.grid?.step!=null)ok(Number.isFinite(o.grid.step)&&o.grid.step>=0);
 for(let f of [o,...o.regions,...o.features]){
  for(let k of ['color','land','sea'])if(f[k]!=null)ok(/^#[0-9a-f]{6}$/i.test(f[k]));
  for(let k of ['size','width','angle','x','y','sx','sy','r'])if(f[k]!=null)ok(Number.isFinite(f[k]));
  if(f.letter)ok(validLetter(f,hex));
  if(f.type==='border')ok(f.width>0);
  if(f.type==='ridge')ok((f.high==null||Number.isFinite(f.high)||Array.isArray(f.high)&&f.high.length>0&&f.high.every(Number.isFinite))&&f.r>=.00001);
 }
 if(!o.bookmarks)o.bookmarks=[];
 ok(o.bookmarks.every(x=>typeof x[0]==='string'&&x.slice(1,5).length===4&&x.slice(1,5).every(Number.isFinite)));
 if(o.legendPos)ok(coord(o.legendPos)&&o.legendPos.every(n=>n>=0&&n<=1));
 if(o.corner)ok(['tl','tr','bl','br'].includes(o.corner));
 if(o.view)ok(Array.isArray(o.view)&&o.view.length===4&&o.view.every(Number.isFinite)&&o.view[2]>0&&o.view[3]>0);
 if(o.sheet)ok(validSheet(o.sheet));
 checkEpochs(o,ok);
 return o
}
let savedStamp=null,dbHandle=null,pendingAuto=0;
// Editing state is saved independently of committed geometry, including an unfinished path.
let pathRevision=0;
const pathTools=[...areaTools,'recoast','river','ridge','border','edge','split','line','polygon'];
function notePath(){
 if(!pathTools.includes(tool))return;
 pathRevision++;dirty=true;scheduleSave();host?.postMessage({cmd:'dirty',value:true});
 if(!$('fileTitle').textContent.endsWith('  •'))$('fileTitle').textContent+='  •'
}
function pendingPath(){
 if(heldTool?.switched&&heldTool.draft&&!vertices.length)return heldTool.draft;
 if(!vertices.length||!pathTools.includes(tool))return;
 const {high,steep,side,profile,rise,style,snap}=ink;
 return {tool,landOwner:landDistrict()?.id,pts:vertices.slice(),preset:drawPreset,mode:activeTip(),surface:biome,eraseTarget,eraseLayer,handles:penEnabled()?vertices.map(p=>handles.get(p)):undefined,target:activeVector,regionId,
  operation:$('operation').selectedIndex,smoothEdge,diameter:brushSize[tool],river:{...riverInk},
  pen:{high,steep,side,profile,rise,style,snap,icon:ink.icon}}
}
function resumePath(s){
 if(!s)return;
 const k=s.tool;
 if(!pathTools.includes(k)||!Array.isArray(s.pts)||!s.pts.length||s.pts.some(p=>!Array.isArray(p)||p.length!==2||!p.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e7)))return toast('未完成的路径无效，已保留地图');
 if(s.preset&&!(s.preset===k||Object.hasOwn(presets,s.preset)&&presets[s.preset][1]===k))return toast('路径样式无效，已保留地图');
 if(tips[k]){
  tips[k]=s.mode==='bezier'?'bezier':'straight';
  if(surfaceKnown(s.surface))biome=s.surface;
  if(Object.hasOwn(eraseKinds,s.eraseTarget))eraseTarget=s.eraseTarget;
  if(layerBy(s.eraseLayer)?.kind)eraseLayer=s.eraseLayer
 }
 if(pathModes[k])pathModes[k]=['curve','bezier'].includes(s.mode)?s.mode:'straight';
 if(penModes[k])penModes[k]=s.mode==='bezier'?'bezier':'straight';
 if(s.mode==='bezier'&&Array.isArray(s.handles))s.pts.forEach((p,i)=>{
  const d=s.handles[i];if(Array.isArray(d)&&d.length===2&&d.every(t=>Number.isFinite(t)&&Math.abs(t)<1e7))handles.set(p,d)
 });
 if(reg(s.regionId))regionId=s.regionId;
 if(k==='land'&&reg(s.landOwner)?.parent===scope)landOwner=s.landOwner;
 if(layerBy(s.target)?.kind===k)activeVector=s.target;
 if(brushSize[k]&&Number.isFinite(s.diameter))brushSize[k]=clamp(s.diameter,1,220);
 if(k==='edge')smoothEdge=!!s.smoothEdge;
 if(k==='river'&&s.river){
  const r=s.river;
  if(['flow','flat'].includes(r.profile))riverInk.profile=r.profile;
  if(Number.isFinite(r.head))riverInk.head=clamp(r.head,1,100);
  if(/^#[a-f0-9]{6}$/i.test(r.colour))riverInk.colour=r.colour;
  ink.snap=s.pen?.snap!==false
 }
 if(k==='ridge'&&s.pen){
  for(const key of ['high','steep','side'])if(Number.isFinite(s.pen[key]))ink[key]=clamp(s.pen[key],key==='side'?-1:.05,1);
  const shape=s.pen.profile||s.pen.rise;if(['even','middle','rise','pass','fall'].includes(shape))ink.profile=shape
 }
 chooseTool(k,s.preset||'');
 if(Number.isInteger(s.operation)&&$('operation').options[s.operation])$('operation').selectedIndex=s.operation;
 if(k==='border')ink.style=$('operation').value;
 if(k==='eraser'&&s.pen?.style&&Object.hasOwn(manualChoices(),s.pen.style))ink.style=s.pen.style;
 if(k==='eraser'&&typeof s.pen?.icon==='string'&&symbolFor(s.pen.icon))ink.icon=s.pen.icon;
 vertices=s.pts.slice();localOptions();syncPointActions();requestPaint();toast('已恢复 '+vertices.length+' 个控制点 · 可继续落笔或按 Enter 完成')
}
function snapshot(){return packEpochs({...doc,comparison:comparisonState(),pendingPath:pendingPath(),workspaces:saveProjectSpaces(),format:'AtlasWorkshop/3',view:[view.x,view.y,W/view.s,H/view.s],focus:scope})}
function loadProject(next,restored=false,startup=false){
 const {pendingPath:path,comparison:secondView,...o}=checkDocument(next);
 window.atlasSession?.detach();
 if(!startup&&dirty&&!$('gallery').open)backupNow(true);
 backupStamp=-1;backupJob=Promise.resolve(true);
 clearTimeout(pendingAuto);pendingAuto=0;nextSave++;pathRevision++;resetWorkspace();resetViews(secondView);resetBrushSession();foldedRegions.clear();
 clearTimeout(toastId);$('notice').textContent='';cursor=null;closeShelf();
 if(typeof o.projectId!=='string'||!/^[a-z0-9]{8,64}$/.test(o.projectId))o.projectId=id();
 doc=o;past=[];future=[];selected=regionId=scope=reg(o.focus)?.id||'';dirty=restored;layer='';
 $('search').value='';$('status').textContent=restored?'草稿已恢复，请另存':'就绪 · '+doc.features.length+' 个对象';
 if(!startup){bindProjectSpaces(o.workspaces);resize()}
 chooseTool('select');if(o.view)frame(o.view);else fit();resumePath(path);warmMetrics();mountLesson()
 if(!startup)window.atlasGallery?.loaded()
}
function guard(fn){
 if(!dirty)return fn();
 modal('保留当前修改',a=>{note(a,'当前地图有尚未导出的修改。继续将替换画布，请先保存需要保留的工程。');return fn},'继续替换')
}
function db(){
 return dbHandle ||= new Promise((resolve,reject)=>{
  let op=indexedDB.open('atlas-workshop',2);
  op.onupgradeneeded=()=>{
   if(!op.result.objectStoreNames.contains('drafts'))op.result.createObjectStore('drafts');
   op.result.createObjectStore('versions').createIndex('project','project')
  };
  op.onsuccess=()=>{op.result.onversionchange=()=>{op.result.close();dbHandle=null};resolve(op.result)};
  op.onerror=()=>{dbHandle=null;reject(op.error)}
 })
}
// A hand-saved project and its unsaved recovery are different records.
// Existing unmarked library items retain their old place on upgrade.
const BACKUP_MS=5*60*1000;
let backupStamp=-1,backupJob=Promise.resolve(true);
function stopBackup(){clearTimeout(pendingAuto);pendingAuto=0}
function finishStore(tx){
 return new Promise((resolve,reject)=>{
  tx.oncomplete=()=>resolve(true);
  tx.onabort=()=>reject(tx.error||Error('存储事务中止'))
 })
}
async function writeDraft(data,stamp,mode='recovery',clearRecovery=false){
 try{
  const base=await db(),tx=base.transaction(['drafts','versions'],'readwrite');
  const versions=tx.objectStore('versions'),drafts=tx.objectStore('drafts'),project=data.projectId;
  const time=Date.now(),key=project+'-'+time+'-'+id();
  const q=versions.index('project').getAll(project);
  q.onsuccess=()=>{
   for(const old of q.result){
    const role=old.mode||'saved';
    if(role===mode||clearRecovery&&role==='recovery'){
     versions.delete(old.key);drafts.delete(old.key)
    }
   }
   drafts.delete((mode==='saved'?'cover:':'restore-cover:')+project);
   if(clearRecovery)drafts.delete('restore-cover:'+project);
   versions.put({project,key,time,mode,title:data.title,points:data.pendingPath?.pts.length||0,extent:data.bounds.slice(2)},key);
   drafts.put(data,key)
  };
  await finishStore(tx);
  if(stamp===nextSave&&doc.projectId===project){
   backupStamp=stamp;
   window.atlasGallery?.saved(key,mode);
   if(mode==='recovery')$('status').textContent='已备份至「恢复的」 · '+new Date(time).toLocaleTimeString()
  }
  return true
 }catch{toast('本机写入失败，请另存工程');return false}
}
function backupNow(force=false){
 if(!dirty||window.atlasSession)return backupJob;
 if(!force&&backupStamp===nextSave)return backupJob;
 if(gesture&&!force)return Promise.resolve(false);
 stopBackup();
 const stamp=nextSave;
 const task=writeDraft(snapshot(),stamp);
 backupJob=task;
 task.then(ok=>{if(!ok&&stamp===nextSave&&dirty)armBackup()});
 return task
}
function armBackup(delay=BACKUP_MS){
 if(pendingAuto||window.atlasSession)return;
 pendingAuto=setTimeout(()=>{
  pendingAuto=0;
  if(gesture){armBackup(1000);return}
  backupNow()
 },delay)
}
function scheduleSave(){
 nextSave++;armBackup()
}
async function saveToLibrary(record=null,disk=false){
 if(!record&&gesture)return toast('请先抬笔再保存');
 const {data,stamp}=record||{data:snapshot(),stamp:nextSave};
 const current=stamp===nextSave&&doc.projectId===data.projectId;
 if(current)stopBackup();
 const ok=await writeDraft(data,stamp,'saved',current);
 if(ok&&stamp===nextSave&&doc.projectId===data.projectId){
  dirty=false;backupJob=Promise.resolve(true);refresh()
 }
 if(!ok&&dirty)armBackup();
 toast(ok?(disk?'工程文件与作品库均已保存':'已保存到作品库'):(disk?'文件已保存，但作品库写入失败':'作品库写入失败，请另存工程'));
 return ok
}
function draftRead(request){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
$('recover').onclick=()=>window.atlasGallery?.recover();
$('saveLibrary').onclick=()=>saveToLibrary();
window.atlasBackupOnExit=async()=>{
 try{
  if(gesture)return false;
  const stamp=nextSave;
  return await backupNow(true)&&stamp===nextSave
 }catch{return false}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&!$('gallery').open)backupNow()});
window.addEventListener('pagehide',()=>{if(dirty&&!$('gallery').open)backupNow(true)});
// Keep transfers below WebView's per-message limit, including raster exports.
let nativeWrite=null;
window.atlasWriteResult=(ok,message)=>{
 if(!nativeWrite)return;
 const {resolve}=nativeWrite;nativeWrite=null;
 if(message)toast(message);
 resolve(!!ok)
};
async function androidSave(blob,name){
 if(nativeWrite)throw Error('请先完成上一次保存');
 const bridge=window.AtlasFiles;
 if(!bridge.begin(name,blob.size))throw Error('无法准备保存，请检查可用空间和文件类型');
 const result=new Promise(resolve=>{nativeWrite={resolve}});
 try{
  for(let i=0;i<blob.size;i+=196608){
   const bytes=new Uint8Array(await blob.slice(i,i+196608).arrayBuffer());
   let s='';
   for(let j=0;j<bytes.length;j+=8192)s+=String.fromCharCode(...bytes.subarray(j,j+8192));
   if(!bridge.part(btoa(s)))throw Error('写入中断，请检查设备空间')
  }
  if(!bridge.finish())throw Error('文件传输不完整');
  return await result
 }catch(e){bridge.abort();nativeWrite=null;throw e}
}
function download(data,type,name){
 if(atlasDevice.android){
  androidSave(data instanceof Blob?data:new Blob([data],{type}),name).catch(e=>toast(e.message));
  return
 }
 let url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));
 let a=el('a');a.download=name;a.href=url;a.hidden=true;document.body.append(a);
 a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function titleSafe(){return doc.title.replace(/[\\/:*?"<>|]/g,'_').slice(0,100)||'地图'}
$('save').onclick=async()=>{
 if(gesture)return toast('请先抬笔再保存');
 const record={data:snapshot(),stamp:nextSave},blob=new Blob([JSON.stringify(record.data)],{type:'application/json'}),name=titleSafe()+'.atlas';
 try{
  if(atlasDevice.android){
   if(!await androidSave(blob,name))return
  }else if(window.showSaveFilePicker&&!host){
   let h=await showSaveFilePicker({suggestedName:name,types:[{description:'地图工程',accept:{'application/json':['.atlas']}}]});
   let wr=await h.createWritable();await wr.write(blob);await wr.close();recentFiles.remember(h,h);
  }else if(host){
   savedStamp=record;host.postMessage({cmd:'save',name,data:await blob.text()});return
  }else{
   download(blob,'application/json',name);
   if(await saveToLibrary(record))toast('已保存到作品库，文件下载请在浏览器中确认');
   return
  }
  await saveToLibrary(record,true)
 }catch(e){if(e.name!=='AbortError')toast('未能保存，请选择可写入位置')}
};
function savePrefs(){try{localStorage.setItem('atelier.preferences',JSON.stringify({...tablet,driver:tablet.driver==='wintab'?'auto':tablet.driver}))}catch{}}
try{Object.assign(tablet,JSON.parse(localStorage.getItem('atelier.preferences'))||{})}catch{}
// A previous session's native driver setting must not eagerly load a vendor DLL on startup.
if(!['ink','auto','off'].includes(tablet.driver))tablet.driver='auto';
$('new').onclick=()=>modal('新建地图',a=>{
 const title=field(a,'地图名称','未命名地图','text'),width=field(a,'宽度',1600,'number',null,{min:50,max:50000}),height=field(a,'高度',1100,'number',null,{min:50,max:50000}),km=field(a,'千米 / 单位',1,'number',null,{min:.0001,max:5000});
 if(dirty)note(a,'当前有未保存的修改，创建新图会替换画布。请先保存需要的工程。');
 return()=>{loadProject(blank(title.value,width.read(),height.read(),km.read()));chooseTool('land')}
},'创建地图');
$('open').onclick=()=>guard(recentFiles.choose);
async function openFile(file,handle,revision=nextSave){
 if(!file)return;
 try{
  const content=await file.text();
  if(revision!==nextSave||gesture)return toast('读取期间画布已变化，请重新打开');
  loadProject(JSON.parse(content.replace(/^\uFEFF/,'')));toast('打开 · '+doc.title);
  recentFiles.remember(file,handle)
 }
 catch(e){toast('无法打开此文件 · '+e.message)}
}
$('choose').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
stage.ondragover=e=>e.preventDefault();stage.ondrop=e=>{
 e.preventDefault();const file=e.dataTransfer.files[0];if(!file)return;
 const handle=host?null:e.dataTransfer.items[0]?.getAsFileSystemHandle?.().catch(()=>null);
 guard(async()=>{const revision=nextSave;await openFile(file,await handle,revision)})
};
$('imageFile').onchange=e=>{
 let f=e.target.files[0];if(!f||!/^image\/(png|webp|jpeg)$/.test(f.type))return;
 let reader=new FileReader();reader.onload=()=>{let im=new Image();im.onload=()=>{
 let [x,y,w,h]=doc.bounds,s=Math.min(w/im.width,h/im.height);
 change({reference:{src:reader.result,rect:[x,y,im.width*s,im.height*s]}},'添加参考图')};im.src=reader.result};reader.readAsDataURL(f);e.target.value=''
};
function outputScene(format,mode,pixels,preview=null){
 let a=reg(scope),[x,y,w,h]=doc.bounds;
 let [cx,cy,width,height]=mode==='view'?[view.x,view.y,W/view.s,H/view.s]:a?.rings.length?around(bounds(a.rings)):[x+w/2,y+h/2,w,h];
 let t=pixels/Math.max(width,height);const sw=Math.max(1,Math.round(width*t)),sh=Math.max(1,Math.round(height*t)),v={x:cx,y:cy,s:t};
 if(format==='svg')return drawMap(null,sw,sh,v,true,true,true);
 const b=preview?.node||el('canvas'),factor=preview?Math.min(1,850/sw,400/sh):1;
 b.width=Math.max(1,Math.round(sw*factor));b.height=Math.max(1,Math.round(sh*factor));
 const g=b.getContext('2d');g.scale(factor,factor);
 drawMap(g,sw,sh,v,false,true,true,false,preview);return b
}
$('export').onclick=()=>modal('导出地图',a=>{
 let fmt=field(a,'格式','svg','select',null,{svg:'SVG 矢量图',png:'PNG 图像'}),zone=field(a,'范围','view','select',null,{view:'当前视野',all:scope?'整个选中政区':'完整世界'}),size=field(a,'长边像素',2400,'number',null,{min:400,max:6400});
 const node=el('canvas','exportPreview'),report=el('p');a.append(node,report);
 let timer;
 const render=()=>{
  if(!size.value)return;
  const info={node};outputScene('png',zone.value,size.read(),info);
  const tiny=info.font<8;
  report.style.color=tiny?'#ffcb8d':'';
  report.textContent=info.entries?'图例共 '+info.entries+' 项 · '+info.cols+' 列 · 约 '+nice(info.font,1)+' px'+(tiny?'。字号较小，建议增大长边或用排版工作区单列图例。':''):'当前无可见图例'
 };
 zone.onchange=render;size.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(node.isConnected&&$('modal').open)render()},180)};render();
 note(a,'预览按导出范围缩放。参考图层可见时会一并导出。邻区参考与对照视口仅在编辑时显示。');
 return()=>{
  const type=fmt.value,name=(reg(scope)?.name||titleSafe())+'.'+type,result=outputScene(type,zone.value,size.read());
  if(type==='svg')download(result,'image/svg+xml',name);
  else result.toBlob(blob=>blob?download(blob,'image/png',name):toast('导出失败，请降低长边像素'))
 }
},'导出');
$('help').onclick=()=>modal('Atlas Workshop · 绘图室',a=>{
 note(a,'01   新建空白地图或拖入 .atlas 工程。图层面板的参考图可导入自己的手稿。B 恢复笔刷，E 擦当前属性。轻按切换，长按临时使用。F5 调整笔刷设置。');
 note(a,'手绘   从画笔面板或 F5 搜索笔刷。＋ 标注可自绘纹理。陆地默认无归属，Alt 单击已划区的陆地可吸取归属，G 可调整区界。');
 note(a,'光标   吸管在管尖的小圈里取样，钢笔用笔尖落点。带小图标的十字以十字中心为准。Caps Lock 切换精确十字，也可在首选项的「选择与显示」中常开。');
 note(a,'02   R 画河，L 画湖，D 擦水系，M 画山，Alt 单击吸取当前类别，E 擦除。地理笔刷可取道路、山河与海陆，选政区后可取政区。标注笔刷可取群系、符号和文字样式。工具上栏设置压感。V 选择对象后可调整属性或按 Delete 删除。');
 note(a,'03   在政区面板点「交界」设置各级线型。添加政区后按 G 涂抹，或 P 沿边闭合划入。点 › 进入政区，点 + 添加下级。政区树支持锁定、隐藏、同级排序、F2 重命名和整理重叠。世界层显示国家，进入后显示下一级。');
 note(a,'04   S 标符号，T 写地名，K 设置图例。I 测距。滚轮缩放，按空格拖动平移。Ctrl+Z 撤销，Ctrl+Shift+Z 重做。');
 note(a,'05   Ctrl+S 保存可编辑工程，Ctrl+E 导出图片。逐点路径也能保存。未保存修改每 5 分钟备份一次，可在作品库的「恢复的」中找回。工程包含导入的参考图。');
 note(a,'06   X 沿线切分无下级的政区，起点和终点都要在虚线框外。A 直接编辑节点。拖动节点移动，单击线段插点，选中节点按 Delete 删除。Q 框选，Shift 追加。1 / 2 / 3 分别绘制点、线、面，J 绘制地表。');
 note(a,'07   F6 打开属性表，双击单元格编辑。点击分析菜单建立缓冲区、叠加面或检查水系。U 测面积。Ctrl+F 查找命令，Ctrl+K 打开首选项。');
 note(a,'08   拖动顶部工作区标签排序，＋ 复制当前布局。拖动面板标题即可停靠、组合或浮动。Tab 专注画布，Shift+Tab 收放侧栏。「窗口」可恢复关闭的面板。');
 note(a,'09   从「文件 → 打开示例工程」选地图，按图上的讲解练习。「帮助 → 图文使用说明」可随时查阅。地形工作区支持网格、等高线和汇流分析，交通工作区计算路径和可达性。年代可复制和对照，排版可组合独立地图框。');
 note(a,'10   顶部画法可右键收藏。画线中点符号可临时盖印一次，再接着画。选择贝塞尔钢笔后，单击画角，拖动画弯。');
 note(a,'11   水系地貌中的重画海岸会替换两个绿点之间较短的原岸段。双栏按钮可打开世界对照，双击对照图定位。');
 note(a,'手工改动海岸不会自动重新推演河流或移动城市。山带、河道和湖面按当前陆缘裁切。比例尺按平面计算。')
 return()=>{}
},'返回');
if(host)host.addEventListener('message',e=>{
 const m=e.data;
 if(m.type==='pressure'&&tablet.driver==='wintab'){winPressure=m.value;winStamp=performance.now()}
 if(m.type==='status'){
  const native=tablet.driver==='wintab';winStamp=winPressure=0;
  if(m.driver)tablet.driver=m.driver;
  penStatus=m.text;$('tablet').title=m.text;if(native)toast(m.text)
 }
 if(m.type==='recent')recentFiles.receive(m.items);
 if(m.type==='loaded')recentFiles.loaded(m);
 if(m.type==='saved'&&savedStamp){const record=savedStamp;savedStamp=null;saveToLibrary(record,true)}
 if(m.type==='backupExit')window.atlasBackupOnExit().then(ok=>host.postMessage({cmd:'backupExit',ok}));
 if(m.type==='error'&&!recentFiles.error(m.text))toast(m.text)
});
window.addEventListener('beforeunload',e=>{if(dirty&&!host){e.preventDefault();e.returnValue=''}});
bootViews();bootRegionTree();bootDrawBar();bootToolbar();bootBrushes();bootHelp();bootWorkspace();resize();loadProject(doc,false,true);chooseTool('land');new ResizeObserver(resize).observe(stage);
