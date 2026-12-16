// A project is a complete self-contained document. No user code is run on open.
function checkDocument(o){
 const ok=(pass)=>{if(!pass)throw Error('工程文件损坏或格式不兼容')};
 const coord=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e7);
 const rings=a=>Array.isArray(a)&&a.every(r=>Array.isArray(r)&&r.length>=3&&r.every(coord));
 ok(['AtlasWorkshop/1','AtlasWorkshop/2','AtlasWorkshop/3'].includes(o.format)&&typeof o.title==='string'&&o.km>0&&Number.isFinite(o.km)&&o.bounds?.length===4&&o.bounds.every(Number.isFinite)&&o.bounds[2]>0&&o.bounds[3]>0);
 ok(rings(o.rings)&&Array.isArray(o.features)&&Array.isArray(o.regions));
 if(o.symbols)ok(Array.isArray(o.symbols)&&o.symbols.length<=512&&o.symbols.every(validSign)&&new Set(o.symbols.map(s=>s.key)).size===o.symbols.length);
 const known=k=>typeof k==='string'&&(Object.hasOwn(icons,k)||o.symbols?.some(s=>s.key===k));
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
  if(f.type==='pattern')ok(f.rings?.length&&Object.hasOwn(biomes,f.style)&&(!f.spacing||Number.isFinite(f.spacing)&&f.spacing>0));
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
function snapshot(){return packEpochs({...doc,workspaces:saveProjectSpaces(),format:'AtlasWorkshop/3',view:[view.x,view.y,W/view.s,H/view.s],focus:scope})}
function loadProject(next,restored=false,startup=false){
 const o=checkDocument(next);clearTimeout(pendingAuto);nextSave++;resetWorkspace();doc=o;past=[];future=[];selected=regionId=scope=reg(o.focus)?.id||'';dirty=restored;layer='';
 $('search').value='';$('status').textContent=restored?'草稿已恢复，请另存':'就绪 · '+doc.features.length+' 个对象';
 if(!startup){bindProjectSpaces(o.workspaces);resize()}
 chooseTool('select');if(o.view)frame(o.view);else fit();warmMetrics()
}
function guard(fn){
 if(!dirty)return fn();
 modal('保留当前修改',a=>{note(a,'当前地图有尚未导出的修改。继续将替换画布，请先保存需要保留的工程。');return fn},'继续替换')
}
function db(){
 return dbHandle ||= new Promise((resolve,reject)=>{
  let op=indexedDB.open('atlas-workshop',1);
  op.onupgradeneeded=()=>op.result.createObjectStore('drafts');
  op.onsuccess=()=>resolve(op.result);op.onerror=()=>reject(op.error)
 })
}
function scheduleSave(){
 clearTimeout(pendingAuto);
 const stamp=++nextSave;
 pendingAuto=setTimeout(async()=>{
  try{
   let base=await db();if(stamp!==nextSave)return;
   let tx=base.transaction('drafts','readwrite');
   tx.objectStore('drafts').put(snapshot(),'recent');
   tx.oncomplete=()=>{if(stamp===nextSave)$('status').textContent='已暂存本机 · '+new Date().toLocaleTimeString()};
   tx.onabort=()=>toast('暂存失败，请保存工程')
  }catch{toast('当前环境无法暂存，请保存工程')}
 },prefs.autosave*1000)
}
$('recover').onclick=async()=>{
 try{const q=(await db()).transaction('drafts').objectStore('drafts').get('recent');
 q.onsuccess=()=>{let o=q.result;if(!o)return toast('没有本机草稿');
 modal('恢复自动草稿',a=>{note(a,'将打开「'+o.title+'」。当前画布会被替换，请先保存未导出的修改。');return()=>loadProject(o,true)},'恢复')}}
 catch{toast('草稿读取失败')}
};
function download(data,type,name){
 let url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));
 let a=el('a');a.download=name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function titleSafe(){return doc.title.replace(/[\\/:*?"<>|]/g,'_').slice(0,100)||'地图'}
$('save').onclick=async()=>{
 const base=doc,baseLayout=spaceSignature,blob=new Blob([JSON.stringify(snapshot())],{type:'application/json'}),name=titleSafe()+'.atlas';
 try{
  if(window.showSaveFilePicker&&!host){
   let h=await showSaveFilePicker({suggestedName:name,types:[{description:'地图工程',accept:{'application/json':['.atlas']}}]});
   let wr=await h.createWritable();await wr.write(blob);await wr.close();
  }else if(host){
   savedStamp={doc:base,layout:baseLayout};host.postMessage({cmd:'save',name,data:await blob.text()});return
  }else{download(blob,'application/json',name);toast('已请求下载，请确认工程文件已写入');return}
  if(doc===base&&spaceSignature===baseLayout){dirty=false;refresh()}toast('工程已保存')
 }catch(e){if(e.name!=='AbortError')toast('未能保存，请选择可写入位置')}
};
function savePrefs(){try{localStorage.setItem('atelier.preferences',JSON.stringify(tablet))}catch{}}
try{Object.assign(tablet,JSON.parse(localStorage.getItem('atelier.preferences'))||{})}catch{}
$('new').onclick=()=>modal('新建地图',a=>{
 const title=field(a,'地图名称','未命名地图','text'),width=field(a,'宽度',1600,'number',null,{min:50,max:50000}),height=field(a,'高度',1100,'number',null,{min:50,max:50000}),km=field(a,'千米 / 单位',1,'number',null,{min:.0001,max:5000});
 if(dirty)note(a,'当前有未保存的修改，创建新图会替换画布。请先保存需要的工程。');
 return()=>{loadProject(blank(title.value,width.read(),height.read(),km.read()));chooseTool('land')}
},'创建地图');
$('open').onclick=()=>guard(()=>{$('choose').click()});
async function openFile(file){
 if(!file)return;
 try{loadProject(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));toast('打开 · '+doc.title)}
 catch(e){toast('无法打开此文件 · '+e.message)}
}
$('choose').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
stage.ondragover=e=>e.preventDefault();stage.ondrop=e=>{e.preventDefault();let f=e.dataTransfer.files[0];if(f)guard(()=>openFile(f))};
$('imageFile').onchange=e=>{
 let f=e.target.files[0];if(!f||!/^image\/(png|webp|jpeg)$/.test(f.type))return;
 let reader=new FileReader();reader.onload=()=>{let im=new Image();im.onload=()=>{
 let [x,y,w,h]=doc.bounds,s=Math.min(w/im.width,h/im.height);
 change({reference:{src:reader.result,rect:[x,y,im.width*s,im.height*s]}},'添加参考图')};im.src=reader.result};reader.readAsDataURL(f);e.target.value=''
};
function outputScene(format,mode,pixels){
 let a=reg(scope),[x,y,w,h]=doc.bounds;
 let [cx,cy,width,height]=mode==='view'?[view.x,view.y,W/view.s,H/view.s]:a?.rings.length?around(bounds(a.rings)):[x+w/2,y+h/2,w,h];
 let t=pixels/Math.max(width,height);const sw=Math.max(1,Math.round(width*t)),sh=Math.max(1,Math.round(height*t)),v={x:cx,y:cy,s:t};
 if(format==='svg')return drawMap(null,sw,sh,v,true,true,true);
 let b=el('canvas');b.width=sw;b.height=sh;drawMap(b.getContext('2d'),sw,sh,v,false,true,true);return b
}
$('export').onclick=()=>modal('导出地图',a=>{
 let fmt=field(a,'格式','svg','select',null,{svg:'SVG 矢量图',png:'PNG 图像'}),zone=field(a,'范围','view','select',null,{view:'当前视野',all:scope?'整个选中政区':'完整世界'}),size=field(a,'长边像素',2400,'number',null,{min:400,max:6400});
 note(a,'导出可见图层、图例与比例尺。隐藏参考图层可避免原稿一并导出。单独查看政区时，图幅仅显示本区。');
 return()=>{
  const type=fmt.value,name=(reg(scope)?.name||titleSafe())+'.'+type,result=outputScene(type,zone.value,size.read());
  if(type==='svg')download(result,'image/svg+xml',name);
  else result.toBlob(blob=>blob?download(blob,'image/png',name):toast('导出失败，请降低长边像素'))
 }
},'导出');
$('help').onclick=()=>modal('Atlas Workshop · 绘图室',a=>{
 note(a,'01   新建空白地图或拖入 .atlas 工程。图层面板的参考图可导入自己的手稿。B 画陆，E 挖海，P 逐点描边，W 推拉海岸。');
 note(a,'02   R 画河，L 画湖，D 擦水系，M 画山，按住 Alt 擦山。P 也能围出湿地和旱区。工具上栏设置压感。V 选择对象后可调整属性或按 Delete 删除。');
 note(a,'03   添加政区后按 G 涂抹，或 P 沿边闭合划入。双击或点 › 进入政区，继续添加下级。世界层显示国家，进入后显示下一级。');
 note(a,'04   S 标符号，T 写地名，K 设置图例。I 测距。滚轮缩放，按空格拖动平移。Ctrl+Z 撤销，Ctrl+Shift+Z 重做。');
 note(a,'05   Ctrl+S 保存可编辑工程，Ctrl+E 导出图片。自动暂存保留最近一张图。工程包含导入的参考图。');
 note(a,'06   X 沿线切分无下级的政区，起点和终点都要在虚线框外。A 直接编辑节点。拖动节点移动，单击线段插点，选中节点按 Delete 删除。Q 框选，Shift 追加。1 / 2 / 3 分别绘制点、线、面，J 绘制地表。');
 note(a,'07   F6 打开属性表，双击单元格编辑。点击分析菜单建立缓冲区、叠加面或检查水系。U 测面积。Ctrl+F 查找命令，Ctrl+K 打开首选项。');
 note(a,'08   拖动顶部工作区标签排序，＋ 复制当前布局。拖动面板标题即可停靠、组合或浮动。Tab 专注画布，Shift+Tab 收放侧栏。「窗口」可恢复关闭的面板。');
 note(a,'09   文件菜单可打开示例。地形工作区支持网格、等高线和汇流分析，交通工作区计算路径和可达性。年代可复制和对照，排版可组合独立地图框。');
 note(a,'手工改动海岸不会自动重新推演河流或移动城市。山带、河道和湖面按当前陆缘裁切。比例尺按平面计算。')
 return()=>{}
},'返回');
if(host)host.addEventListener('message',e=>{
 const m=e.data;
 if(m.type==='pressure'){winPressure=m.value;winStamp=performance.now()}
 if(m.type==='status'){penStatus=m.text;$('tablet').title=m.text;if(tablet.driver==='wintab')toast(m.text)}
 if(m.type==='loaded'){try{loadProject(JSON.parse(m.data))}catch(err){toast(err.message)}}
 if(m.type==='saved'){if(savedStamp?.doc===doc&&savedStamp.layout===spaceSignature){dirty=false;refresh()}toast('工程已写入 · '+m.name);savedStamp=null}
 if(m.type==='error')toast(m.text)
});
window.addEventListener('beforeunload',e=>{if(dirty&&!host){e.preventDefault();e.returnValue=''}});
bootToolbar();bootHelp();bootWorkspace();resize();loadProject(doc,false,true);chooseTool('land');new ResizeObserver(resize).observe(stage);
if(host){host.postMessage({cmd:'driver',value:tablet.driver});host.postMessage({cmd:'ready'})}
