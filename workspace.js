'use strict';
// Local startup defaults and portable, per-document workspace layouts.
const prefKey='atlas.interface.3',workspaceKey='atlas.panels.3';
function readLocal(key,otherwise){try{return JSON.parse(localStorage.getItem(key))||otherwise}catch{return otherwise}}
function putLocal(key,data){try{localStorage.setItem(key,JSON.stringify(data))}catch{toast('界面偏好未写入本机')}}
const defaultPrefs={theme:'charcoal',density:'normal',autosave:3,undo:50,reverse:false,tooltips:true,snapEnabled:true,snap:10,hints:true,preciseCursor:false};
let prefs={...defaultPrefs,...readLocal(prefKey,{})};
for(let [k,lo,hi] of [['undo',5,150],['autosave',1,60],['snap',2,40]])prefs[k]=clamp(+prefs[k]||defaultPrefs[k],lo,hi);
function applyPreferences(){
 document.documentElement.dataset.theme=prefs.theme;document.documentElement.dataset.density=prefs.density;
 snapping=prefs.snapEnabled;$('hint').hidden=!prefs.hints;putLocal(prefKey,prefs)
}
function preferencesDialog(){
 modal('首选项',a=>{
  const root=el('div','prefsRoot'),list=el('div','prefsList'),body=el('div','prefsBody');root.append(list,body);a.append(root);
  const read={},sections={};
  function page(name){
   let p=el('div');body.append(p);p.hidden=Object.keys(sections).length>0;sections[name]=p;
   const b=button(list,name,()=>{for(let [k,z] of Object.entries(sections))z.hidden=k!==name;for(let btn of list.children)btn.classList.toggle('on',btn===b)});
   b.classList.toggle('on',!p.hidden);return p
  }
  const setting=(p,t,k,type,opts)=>read[k]=field(p,t,prefs[k],type,null,opts);
  let p=page('界面');
  const mode=atlasDevice.canSwitch?field(p,atlasDevice.web?'网页界面':'界面布局',atlasDevice.touch?'touch':'desktop','select',null,
   atlasDevice.desktopHost?{desktop:'桌面布局',touch:'触控布局（平板）'}:{touch:'触控界面',desktop:'桌面端界面'}):null;
  setting(p,'界面亮度','theme','select',{ink:'深色',charcoal:'中灰',slate:'浅灰'});
  setting(p,'面板间距','density','select',{compact:'紧凑',normal:'标准',touch:'较宽'});
  setting(p,'底部提示','hints','checkbox');setting(p,'悬停帮助','tooltips','checkbox');
  note(p,'仅影响本机工作区，不改变导出颜色或工程内容。');
  p=page('选择与显示');setting(p,'反向滚轮','reverse','checkbox');setting(p,'智能吸附','snapEnabled','checkbox');setting(p,'吸附距离 px','snap','number',{min:2,max:40,step:1});
  note(p,'沿线绘图与节点编辑共用吸附距离。按 Shift 临时绕过吸附。');
  setting(p,'始终使用精确十字','preciseCursor','checkbox');
  note(p,'默认显示工具图标。开启大写锁定（Caps Lock）可临时改用精确十字，中心留空便于看清落点。');
  p=page('文件与历史');setting(p,'暂存延迟 / 秒','autosave','number',{min:1,max:60});setting(p,'历史步数','undo','number',{min:5,max:150});note(p,'历史记录仅保留在本次会话，减少步数后下次编辑会按新上限裁剪。');
  p=page('数位板');const tabletSettings=tabletFields(p);
  button(list,'恢复默认值',()=>{if(mode)mode.value=atlasDevice.defaultTouch?'touch':'desktop';tabletSettings.reset();for(let [k,input] of Object.entries(read)){if(input.type==='checkbox')input.checked=defaultPrefs[k];else input.value=defaultPrefs[k]}});
  return()=>{tabletSettings.commit();for(let [k,input] of Object.entries(read))prefs[k]=input.read();applyPreferences();if(mode)window.atlasTouch.setMode(mode.read()==='touch');syncCursor();refresh()}
 })
}
function documentDialog(){
 modal('文档设置',a=>{
  const n=field(a,'文档名称',doc.title,'text'),x=field(a,'左上 X',doc.bounds[0],'number',null,{step:'any'}),y=field(a,'左上 Y',doc.bounds[1],'number',null,{step:'any'});
  const width=field(a,'图幅宽度',doc.bounds[2],'number',null,{min:.01,max:1e6,step:'any'}),height=field(a,'图幅高度',doc.bounds[3],'number',null,{min:.01,max:1e6,step:'any'});
  const km=field(a,'千米 / 单位',doc.km,'number',null,{min:.00001,max:10000,step:'any'});
  const sea=field(a,'海面',doc.sea,'color'),land=field(a,'陆地',doc.land,'color');
  note(a,'修改图幅只移动边界，不会拉伸或删除地物。比例尺影响距离、面积和路网时间。');
  return()=>{if(!n.value.trim())throw Error('请填写文档名称');if([x,y,width,height,km].some(i=>!i.value))throw Error('坐标、图幅与比例不能为空');miniCache=null;
   change({title:n.value.trim(),bounds:[x.read(),y.read(),width.read(),height.read()],km:km.read(),sea:sea.value,land:land.value},'修改文档设置')}
 })
}
function documentProperties(p){
 const stats=el('div','stats');p.append(stats);
 for(let [t,v] of [['图幅',nice(doc.bounds[2])+' × '+nice(doc.bounds[3])],['千米 / 地图单位',nice(doc.km,5)],['地图对象',nice(doc.features.length,0)],['多级政区',nice(doc.regions.length,0)]]){
  const z=el('div','',t);z.append(el('b','',v));stats.append(z)
 }
 $('inspector').querySelector('h3').textContent='文档';
 const row=el('div','line');p.append(row);button(row,'文档设置…',documentDialog);button(row,'坐标与比例…',coordsDialog);
 button(row,'图面整饰…',pageDialog);button(row,'置入参考图…',clickId('imageFile'));
 note(p,'选取对象查看属性，双击政区进入内部。按 Ctrl+F 查找命令。')
}
function toolProperties(p){
 field(p,'直径 px',brushSize[tool],'number',v=>{brushSize[tool]=v;$('diam').value=v;settings()},{min:1,max:220}).id='propDiameter';
 button(p,'数位板与笔刷…',clickId('tablet'))
}
const paneNames={inkPanel:'画笔',overview:'导航器',history:'历史记录',analysis:'分析',regions:'政区',layers:'图层',items:'对象',inspector:'属性',reliefPanel:'高程与水文',networkPanel:'交通网络',timePanel:'年代',layoutPanel:'版面'};
const paneNodes={},recordPairs={regions:['search','list'],layers:['layerSearch','layerList'],items:['itemSearch','itemList']};
let savedLayout=readLocal(workspaceKey,{}),workspaceName='design',panes,hiddenWorkspace=false,previousTab='',panelIndex=20,resumeTable=false;
function rememberWorkspace(){
 savedLayout[workspaceName]=panes;savedLayout.last=workspaceName;
 if(!projectSpaces)putLocal(workspaceKey,savedLayout);else if(spaceSignature!==null)checkLayoutChange()
}
function group(ids,active,height,place='right'){return {ids,active,place,weight:height,collapsed:false}}
function initialLayout(name){
 if(name==='paint')return {single:true,compact:true,left:265,right:innerWidth<1160?267:295,table:false,sections:[
  group(['inkPanel','inspector','overview'],'inkPanel',52),
  group(['regions','layers','items','history'],'regions',48)
 ]};
 const data=name==='data',major={relief:'reliefPanel',network:'networkPanel',time:'timePanel',layout:'layoutPanel'}[name];
 const sections=[
  group(['overview','history','analysis'],data?'analysis':'overview',25),
  group(['regions','layers','items'],data||major?'layers':'regions',39),
  group(['inspector'],'inspector',36)
 ];
 if(major){
  sections.push(group([major],major,68,'left'));
  sections[0].place='left';sections[0].weight=32;
  if(name==='network'){sections[1].active='items';sections[0].active='analysis'}
  if(name==='time')sections[1].active='regions';
  if(name==='layout')sections[0].active='history';
 }
 return {sections,left:275,right:innerWidth<1160?275:310,single:false,table:data}
}
function validLayout(s){
 return s&&Array.isArray(s.sections)&&s.sections.every(g=>['left','right','float'].includes(g.place)&&Array.isArray(g.ids)&&g.ids.length&&g.ids.includes(g.active)&&g.ids.every(k=>Object.hasOwn(paneNames,k))&&Number.isFinite(g.weight))&&new Set(s.sections.flatMap(g=>g.ids)).size===s.sections.flatMap(g=>g.ids).length
}
function groupFor(k){return panes.sections.find(g=>g.ids.includes(k))}
function ownerNode(g){return [...document.querySelectorAll('.winGroup')].find(n=>n.group===g)}
function positionFloat(n,g){
 g.w=clamp(g.w||295,230,innerWidth-16);g.h=clamp(g.h||315,105,innerHeight-84);
 g.x=clamp(g.x??Math.round(innerWidth*.52),0,innerWidth-g.w);g.y=clamp(g.y??100,36,innerHeight-(g.collapsed?33:g.h));
 Object.assign(n.style,{width:g.w+'px',height:(g.collapsed?31:g.h)+'px',left:g.x+'px',top:g.y+'px'})
}
function sizeBanks(){
 const left=$('leftBank'),right=$('rightBank');
 for(let [k,b] of [['left',left],['right',right]]){
  b.hidden=!b.childElementCount||hiddenWorkspace;
  $(k==='left'?'leftGrip':'sideGrip').hidden=b.hidden;
  let other=panes.sections.some(g=>g.place===(k==='left'?'right':'left'));
  b.style.width=clamp(panes[k],220,Math.max(220,Math.min(570,(innerWidth-400)/(other?2:1))))+'px'
 }
 $('floatBank').hidden=hiddenWorkspace;
 for(let n of $('floatBank').children)positionFloat(n,n.group)
}
function setGroupActive(g,k){
 const n=ownerNode(g);if(!n)return;
 g.active=k;
 for(let z of n.querySelectorAll('.winContent>.paneUnit'))z.hidden=z.id!==k||g.collapsed;
 for(let z of n.querySelectorAll('[data-pane]'))z.classList.toggle('on',z.dataset.pane===k);
 n.classList.toggle('folded',!!g.collapsed);
 if(g.place==='float')positionFloat(n,g);
 n.style.flex=g.collapsed?'0 0 31px':g.weight+' 1 0';
 n.querySelector('.foldBtn').textContent=g.collapsed?'⌄':'⌃';
 n.querySelector('.winLabels .on')?.scrollIntoView({inline:'nearest',block:'nearest'});
 if(k==='history'&&!g.collapsed)drawHistory();
 if(k==='overview')requestAnimationFrame(updateNavigator);
 if(!g.collapsed&&k.endsWith('Panel'))updateSpecialPanel(k)
}
function revealPane(k){
 if(hiddenWorkspace)hideWorkspace();
 let g=groupFor(k);
 if(!g){
  const old=panes.closed?.[k];
  g=old&&panes.sections.find(t=>t.ids.some(i=>old.ids.includes(i)));
  if(g)g.ids.splice(old.index,0,k);
  else{
   const offset=panes.sections.filter(s=>s.place==='float').length*22;
   g=old?{...old.layout,ids:[k],active:k}:{...group([k],k,32,'float'),x:Math.round(innerWidth*.51)+offset,y:96+offset,h:k.endsWith('Panel')?520:340};
   panes.sections.splice(old?.at??panes.sections.length,0,g)
  }
  if(old)delete panes.closed[k];
  mountPanels()
 }
 g.collapsed=false;setGroupActive(g,k);
 if(!ownerNode(g).classList.contains('expanded'))unzoomPanel();
 if(g.place==='float')ownerNode(g).style.zIndex=++panelIndex;
 if(recordPairs[k]){tab=k;previousTab=k}

 panels();syncTimeline();requestPaint();rememberWorkspace()
}
function closePane(k){
 let g=groupFor(k);if(!g)return;
 panes.closed??={};panes.closed[k]={ids:g.ids.slice(),layout:{...g},at:panes.sections.indexOf(g),index:g.ids.indexOf(k)};
 g.ids=g.ids.filter(v=>v!==k);if(!g.ids.length)panes.sections=panes.sections.filter(x=>x!==g);else if(g.active===k)g.active=g.ids[0];
 mountPanels();rememberWorkspace();requestPaint()
}
function togglePane(k){let g=groupFor(k);if(g&&!g.collapsed&&g.active===k&&!hiddenWorkspace)closePane(k);else revealPane(k)}
function syncRecordPanels(){
 if(!panes)return;
 if(tab!==previousTab){
  previousTab=tab;let g=groupFor(tab);if(g&&!g.collapsed&&recordPairs[g.active])setGroupActive(g,tab)
 }
 for(let [k,[input,list]] of Object.entries(recordPairs)){
  if(!paneNodes[k].hidden)fillPane(k,$(list),$(input).value.trim())
 }
}
function relocate(g,key,pos,x,y,w,h){
 const ids=key?[key]:g.ids.slice();if(pos.target===g&&(!key||g.ids.length===1))return;
 g.ids=g.ids.filter(k=>!ids.includes(k));
 if(!g.ids.length)panes.sections=panes.sections.filter(t=>t!==g);
 else if(!g.ids.includes(g.active))g.active=g.ids[0];
 if(pos.join){
  const dest=pos.target;let index=dest.ids.indexOf(pos.before);dest.ids.splice(index<0?dest.ids.length:index,0,...ids);dest.active=ids[0];dest.collapsed=false
 }else{
  const next={...group(ids,ids[0],Math.max(15,g.weight||25),pos.place),x,y,w,h};
  let i=pos.target?panes.sections.indexOf(pos.target)+(pos.after?1:0):panes.sections.length;
  panes.sections.splice(i,0,next)
 }
 mountPanels();rememberWorkspace();requestPaint()
}
function dropZone(e,g,key){
 const x=e.clientX,y=e.clientY,stageRect=$('stage').getBoundingClientRect();
 if(!e.ctrlKey){
  for(let n of [...document.querySelectorAll('.winGroup')].reverse()){
   if(n.group===g&&(!key||g.ids.length===1))continue;
   let b=n.getBoundingClientRect();if(x<b.left||x>b.right||y<b.top||y>b.bottom)continue;
   let join=n.group.place==='float'||y-b.top<31||y>b.top+b.height*.3&&y<b.bottom-b.height*.3;
   const after=y>b.top+b.height*.5;
   const before=[...n.querySelectorAll('[data-pane]')].find(b=>{const t=b.getBoundingClientRect();return b.dataset.pane!==key&&x<t.left+t.width/2})?.dataset.pane;
   return {target:n.group,place:n.group.place,join,before,after,rect:[b.left,join?b.top:after?b.bottom-b.height*.3:b.top,b.width,join?b.height:b.height*.3],label:join?'合并为标签组':'插入面板组'}
  }
  for(let place of ['left','right']){
   const left=place==='left',edge=left?stageRect.left:stageRect.right;
   if(Math.abs(x-edge)<46||left&&x<=stageRect.left||!left&&x>innerWidth-32)return {place,rect:[left?stageRect.left:stageRect.right-218,stageRect.top,218,stageRect.height],label:left?'停靠到左侧':'停靠到右侧'}
  }
 }
 return {place:'float',rect:[clamp(x-65,0,innerWidth-270),clamp(y-14,36,innerHeight-240),270,240],label:'浮动窗口'}
}
function panelDrag(e,g,key){
 if(e.button!==0||document.body.classList.contains('panelZoom'))return;
 const x=e.clientX,y=e.clientY,b=ownerNode(g).getBoundingClientRect();let dest=null,drag=false;
 const cue=$('dropCue'),dx=x-b.x,dy=y-b.y;
 function move(a){
  if(!drag&&Math.hypot(a.clientX-x,a.clientY-y)<5)return;
  drag=true;dest=dropZone(a,g,key);
  if(dest.place==='float'&&!dest.target)dest.rect=[a.clientX-dx,a.clientY-dy,b.width,Math.max(195,b.height)];
  const [l,t,w,h]=dest.rect;cue.hidden=false;cue.textContent=dest.label;
  Object.assign(cue.style,{left:l+'px',top:t+'px',width:w+'px',height:h+'px'})
 }
 function clear(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',clear);cue.hidden=true}
 function up(a){
  clear();if(!drag)return;
  window.addEventListener('click',s=>{s.stopPropagation();s.preventDefault()},{capture:true,once:true,signal:AbortSignal.timeout(80)});
  relocate(g,key,dest,a.clientX-dx,a.clientY-dy,b.width,Math.max(b.height,200))
 }
 window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',clear)
}
function bindResize(grip,fn){
 grip.onpointerdown=e=>{if(e.button)return;e.preventDefault();grip.setPointerCapture(e.pointerId);const changeSize=fn(e);grip.onpointermove=v=>{if(grip.hasPointerCapture(v.pointerId))changeSize(v)}};
 grip.onlostpointercapture=()=>{grip.onpointermove=null;rememberWorkspace()}
}
function mountPanels(){
 unzoomPanel();
 for(let node of Object.values(paneNodes)){node.hidden=true;$('garage').append(node)}
 for(let k of ['leftBank','rightBank','floatBank'])$(k).replaceChildren();
 for(let g of panes.sections){
  const bank=$(g.place+'Bank'),panel=el('section','winGroup'),head=el('div','winTabs'),content=el('div','winContent');
  const prev=bank.lastElementChild;
  if(prev&&g.place!=='float'){
   const splitter=el('div','resizeLine');bank.append(splitter);
   splitter.ondblclick=()=>{const a=prev.group;a.weight=g.weight=(a.weight+g.weight)/2;setGroupActive(a,a.active);setGroupActive(g,g.active);rememberWorkspace()};
   bindResize(splitter,e=>{
    const first=prev.group,a=prev.offsetHeight,b=panel.offsetHeight,total=first.weight+g.weight;
    return v=>{if(first.collapsed||g.collapsed)return;first.weight=total*clamp(a+v.clientY-e.clientY,80,a+b-80)/(a+b);g.weight=total-first.weight;
     prev.style.flex=first.weight+' 1 0';panel.style.flex=g.weight+' 1 0'}
   })
  }
  bank.append(panel);panel.group=g;panel.append(head,content);
  const rail=el('div','winHandle');rail.title='拖动整个面板组 · 按住 Ctrl 保持浮动';rail.append(svgIcon('grip'));head.append(rail);rail.onpointerdown=e=>panelDrag(e,g);
  const labels=el('div','winLabels');head.append(labels);
  labels.onwheel=e=>{if(e.deltaY){e.preventDefault();labels.scrollLeft+=Math.sign(e.deltaY)*45}};
  head.oncontextmenu=e=>{e.preventDefault();const k=e.target.closest('[data-pane]')?.dataset.pane;if(k)revealPane(k);panelMenu(g,e.clientX,e.clientY)};
  for(let k of g.ids){
   const n=paneNodes[k];content.append(n);
   const b=button(labels,paneNames[k],()=>{revealPane(k)});
   b.dataset.pane=k;b.title=paneNames[k]+' · 拖动标签可拆分面板';
   if(recordPairs[k])b.dataset.tab=k;else b.dataset.page=k;
   b.onpointerdown=e=>panelDrag(e,g,k);
   b.ondblclick=()=>{unzoomPanel();g.collapsed=!g.collapsed;setGroupActive(g,g.active);syncTimeline();requestPaint();rememberWorkspace()}
  }
  const gap=el('div','space');head.append(gap);gap.onpointerdown=e=>panelDrag(e,g);
  const more=button(head,'',()=>{const r=more.getBoundingClientRect();panelMenu(g,r.left,r.bottom)},'morePane');more.title='面板菜单';more.append(svgIcon('morePane'));
  button(head,'⌃',()=>{unzoomPanel();g.collapsed=!g.collapsed;setGroupActive(g,g.active);syncTimeline();requestPaint();rememberWorkspace()},'foldBtn').title='折叠 / 展开';
  button(head,'×',()=>closePane(g.active),'closePane').title='关闭面板 · 从窗口菜单恢复';
  if(g.place==='float'){
   panel.style.zIndex=++panelIndex;panel.onpointerdown=()=>panel.style.zIndex=++panelIndex;
   const grip=el('div','cornerResize');panel.append(grip);
   bindResize(grip,e=>{const w=g.w,h=g.h;return a=>{g.w=w+a.clientX-e.clientX;g.h=h+a.clientY-e.clientY;positionFloat(panel,g)}})
  }
  setGroupActive(g,g.active)
 }
 sizeBanks();previousTab=tab;syncRecordPanels();syncTimeline()
}
function hideWorkspace(all=true){
 unzoomPanel();
 hiddenWorkspace=!hiddenWorkspace;
 $('drawBar').hidden=$('rail').hidden=$('options').hidden=hiddenWorkspace&&all;
 if(hiddenWorkspace){resumeTable=!$('dock').hidden;showTable(false)}
 else if(resumeTable)showTable(true);
 $('workspace').value=hiddenWorkspace?'focus':workspaceName;sizeBanks();drawSpaceTabs();syncTimeline();requestPaint()
}
function loadWorkspace(name,reset=false){
 if(name==='focus'){if(!hiddenWorkspace)hideWorkspace();return}
 workspaceName=name;hiddenWorkspace=false;$('drawBar').hidden=$('rail').hidden=$('options').hidden=false;
 const saved=savedLayout[name];
 panes=!reset&&validLayout(saved)?saved:structuredClone(spaceCatalog.find(s=>s.key===name)?.base||initialLayout(name));
 if(reset)document.documentElement.style.removeProperty('--table');
 railDisplay();
 $('workspace').value=name;
 tab=groupFor('regions')?.active||'regions';if(!recordPairs[tab])tab='layers';
 mountPanels();document.documentElement.style.setProperty('--table',(panes.tableSize||248)+'px');showTable(!!panes.table);rememberWorkspace();drawSpaceTabs();refresh()
}
function windowCommands(){
 let rows=[['新建工作区…','',()=>editSpace(true)],['管理当前工作区…','',()=>editSpace(false)],['专注画布','Tab',togglePanels],['仅隐藏侧面板','Shift+Tab',()=>hideWorkspace(false)],['重置当前工作区','',()=>loadWorkspace(workspaceName,true)],['属性表','F6',()=>showTable()],null];
 for(let [k,label] of Object.entries(paneNames)){
  let g=groupFor(k),open=g?.active===k&&!g.collapsed&&!hiddenWorkspace;
  rows.push([label,(open?'✓  ':'')+(k==='layers'?'F7':k==='inspector'?'F8':''),()=>togglePane(k)])
 }
 return rows
}
function resetDocumentUI(){
 for(let [k] of Object.values(recordPairs))$(k).value='';
 travel.result=null;travel.start=travel.end='';
 if(typeof resetTimeline==='function')resetTimeline();
 if(typeof resetTerrainUI==='function')resetTerrainUI()
}
function bootWorkspace(){
 for(let k of Object.keys(paneNames)){
  const n=$(k);paneNodes[k]=n;n.classList.add('paneUnit')
 }
 for(let [k,[searchId,listId]] of Object.entries(recordPairs)){
  $(searchId).oninput=()=>fillPane(k,$(listId),$(searchId).value.trim());
  $(searchId).onkeydown=e=>{if(e.key==='Enter')$(listId).querySelector('.item')?.click()}
 }
 $('objectGrid').onclick=()=>tableFor(feature(selected)?keyOf(active()):'all');
 $('regionRemove').onclick=()=>{if(reg(selected))discard(reg(selected))};
 $('objectRemove').onclick=()=>{if(selection.size>1)removeSelected();else if(feature(selected))discard(feature(selected))};
 $('workspace').onchange=e=>loadWorkspace(e.target.value);
 $('columns').onclick=cycleRail;
 for(let k of ['left','right']){
  let grip=$(k==='left'?'leftGrip':'sideGrip');
  bindResize(grip,e=>{let start=panes[k];return v=>{panes[k]=clamp(start+(k==='left'?1:-1)*(v.clientX-e.clientX),235,540);sizeBanks()}});
  grip.ondblclick=()=>{panes[k]=k==='left'?266:310;sizeBanks();rememberWorkspace()}
 }
 window.addEventListener('resize',sizeBanks);new ResizeObserver(updateNavigator).observe($('mini'));
 applyPreferences();
 $('copySpace').onclick=()=>editSpace(true);$('spaceOptions').onclick=()=>editSpace(false);
 $('dockGrip').onlostpointercapture=()=>{panes.tableSize=$('dock').offsetHeight;rememberWorkspace()};
 $('dockGrip').ondblclick=()=>{panes.tableSize=248;document.documentElement.style.removeProperty('--table');rememberWorkspace()};
 $('spaces').onwheel=e=>{if(e.deltaY){e.preventDefault();$('spaces').scrollLeft+=Math.sign(e.deltaY)*70}};
 const name=savedLayout.last;rebuildSpaceMenu();
 loadWorkspace([...$('workspace').options].some(o=>o.value===name)&&name!=='focus'?name:'design')
}

const builtins={design:'绘图',paint:'手绘',data:'地理信息',relief:'地形',network:'交通',time:'年代',layout:'排版'};
const catalogKey='atlas.workspaces.3';
let spaceCatalog=readLocal(catalogKey,[]).filter(s=>s&&typeof s.label==='string'&&(Object.hasOwn(builtins,s.key)||/^user_[a-z0-9]+$/.test(s.key)&&validLayout(s.base)));
for(const [key,label] of Object.entries(builtins))if(!spaceCatalog.some(s=>s.key===key))spaceCatalog.push({key,label});
function rebuildSpaceMenu(){
 const m=$('workspace');m.replaceChildren();
 for(let s of spaceCatalog)m.add(new Option(s.label,s.key));
 m.add(new Option('专注画布','focus'));m.value=workspaceName;
 if(!projectSpaces)putLocal(catalogKey,spaceCatalog)
}
function stepSpace(d){
 const i=spaceCatalog.findIndex(s=>s.key===workspaceName);
 loadWorkspace(spaceCatalog[(i+d+spaceCatalog.length)%spaceCatalog.length].key)
}
function drawSpaceTabs(){
 const m=$('spaces');m.replaceChildren();
 for(let s of spaceCatalog){
  const b=button(m,s.label,()=>loadWorkspace(s.key));b.dataset.space=s.key;
  b.title=s.label+' · 拖动排序，右键管理 · Ctrl + PageUp / PageDown';
  b.classList.toggle('on',s.key===workspaceName&&!hiddenWorkspace);
  b.setAttribute('aria-pressed',String(b.classList.contains('on')));
  b.oncontextmenu=e=>{e.preventDefault();loadWorkspace(s.key);editSpace(false)};
  b.draggable=true;b.ondragstart=e=>e.dataTransfer.setData('atlas/space',s.key);
  b.ondragover=e=>{if(e.dataTransfer.types.includes('atlas/space')){e.preventDefault();b.classList.add('target')}};
  b.ondragleave=()=>b.classList.remove('target');
  b.ondrop=e=>{
   const i=spaceCatalog.findIndex(t=>t.key===e.dataTransfer.getData('atlas/space'));if(i<0)return;
   e.preventDefault();e.stopPropagation();const j=spaceCatalog.indexOf(s);
   spaceCatalog.splice(j,0,...spaceCatalog.splice(i,1));rebuildSpaceMenu();drawSpaceTabs()
  }
 }
 const focus=button(m,'专注',()=>hideWorkspace(true));focus.dataset.space='focus';focus.title='Tab · 隐藏 / 恢复全部面板';focus.classList.toggle('on',hiddenWorkspace);
 m.querySelector('.on')?.scrollIntoView({inline:'nearest',block:'nearest'})
}
function editSpace(copy){
 const item=spaceCatalog.find(s=>s.key===workspaceName);
 modal(copy?'新建工作区':'管理工作区',a=>{
  const name=field(a,'名称',item.label+(copy?' 副本':''),'text',null,{maxLength:18});
  note(a,copy?'复制面板位置、分组、工具栏及属性表布局。可在右键菜单中重新设定默认布局。':projectSpaces?'标签、顺序和面板布局随工程保存。使用 Ctrl+S 将变更写入文件。':'当前为启动布局。新工程将以此作为初始布局。');
  let action;
  if(!copy)action=field(a,'操作','rename','select',null,{rename:'只修改名称',reset:'重置为默认布局',...(item.base?{store:'将当前布局设为默认',remove:'移除此自定义工作区'}:{})});
  return()=>{
   const t=name.value.trim(),op=action?.value;
   if(op!=='remove'&&(!t||t==='专注'||spaceCatalog.some(s=>s.label===t&&(copy||s!==item))))throw Error('请输入未使用的名称');
   let dest=workspaceName;
   if(copy){
    dest='user_'+id();
    spaceCatalog.splice(spaceCatalog.indexOf(item)+1,0,{key:dest,label:t,base:structuredClone(panes)})
   }else if(op==='remove'){
    spaceCatalog=spaceCatalog.filter(s=>s!==item);delete savedLayout[dest];dest='design'
   }else{item.label=t;if(op==='store')item.base=structuredClone(panes)}
   rebuildSpaceMenu();loadWorkspace(dest,op==='reset')
  }
 },copy?'创建':'应用')
}
const panelBuilders={};
function updateSpecialPanel(k){
 const n=$(k);
 if(!panelBuilders[k])return;
 n.classList.add('special');const y=n.scrollTop;n.replaceChildren();
 panelBuilders[k](n);n.scrollTop=y
}


function unzoomPanel(){
 const n=document.querySelector('.winGroup.expanded');
 if(n){n.classList.remove('expanded');document.body.classList.remove('panelZoom');requestAnimationFrame(updateNavigator);return true}
 return false
}
function zoomPanel(n){
 if(unzoomPanel()||!n)return;
 const g=n.group;g.collapsed=false;setGroupActive(g,g.active);
 n.classList.add('expanded');document.body.classList.add('panelZoom');requestAnimationFrame(updateNavigator)
}
function panelMenu(g,x,y){
 const n=ownerNode(g),k=g.active,b=n.getBoundingClientRect(),menu=$('menu');
 const moveTo=place=>relocate(g,k,{place},Math.min(b.left,innerWidth-355),b.top,Math.max(272,b.width),Math.max(269,Math.min(490,b.height)));
 const rows=[
  [n.classList.contains('expanded')?'恢复面板大小':'最大化此面板','Ctrl+Space',()=>zoomPanel(n)],null,
  ['将标签停靠到左侧','',()=>moveTo('left')],['将标签停靠到右侧','',()=>moveTo('right')],
  ['浮动标签','',()=>moveTo('float')],['关闭「'+paneNames[k]+'」','',()=>closePane(k)]
 ];
 if(g.ids.length>1)rows.push(['关闭面板组','',()=>{panes.sections=panes.sections.filter(t=>t!==g);mountPanels();rememberWorkspace();requestPaint()}]);
 rows.push(null);
 for(let [key,name] of Object.entries(paneNames))if(!groupFor(key))rows.push(['添加「'+name+'」到此组','',()=>{
  g.ids.push(key);g.active=key;g.collapsed=false;mountPanels();revealPane(key)
 }]);
 menu.replaceChildren();menu.hidden=false;menu.dataset.key='panel';commandList(menu,rows);
 menu.style.left=clamp(x,4,innerWidth-menu.offsetWidth-6)+'px';menu.style.top=clamp(y,35,innerHeight-menu.offsetHeight-6)+'px'
}

// Keep a portable set of tabs with the map. Never apply an imported layout to the startup profile.
let projectSpaces=false,spaceSignature=null;
function layoutSignature(){
 // Navigating between tabs should not mark the map dirty. Track edits to the layouts themselves.
 return JSON.stringify(spaceCatalog.map(s=>{
  const p=portableLayout(savedLayout[s.key]||s.base||initialLayout(s.key));
  for(let g of p.sections)delete g.active;
  return [s.key,s.label,s.base,p]
 }))
}
function checkLayoutChange(){
 const now=layoutSignature();if(spaceSignature===now)return;
 spaceSignature=now;dirty=true;host?.postMessage({cmd:'dirty',value:true});
 if(!$('fileTitle').textContent.endsWith('  •'))$('fileTitle').textContent+='  •';
 scheduleSave()
}
function portableLayout(s){
 if(!s||!Array.isArray(s.sections)||s.sections.length>Object.keys(paneNames).length||s.sections.some(g=>!g)||!validLayout(s))return null;
 const num=(v,d,min=0,max=10000)=>Number.isFinite(v)?clamp(v,min,max):d;
 return {left:num(s.left,275,220,570),right:num(s.right,310,220,570),single:!!s.single,compact:!!s.compact,table:!!s.table,
  tableSize:num(s.tableSize,248,100,Math.max(125,innerHeight/2)),
  sections:s.sections.map(g=>({ids:[...g.ids],active:g.active,place:g.place,weight:num(g.weight,1,.001),collapsed:!!g.collapsed,
   ...(g.place==='float'?{x:num(g.x,350),y:num(g.y,120),w:num(g.w,290,230),h:num(g.h,300,105)}:{})}))}
}
function saveProjectSpaces(){
 const tabs=spaceCatalog.map(({key,label,base})=>({key,label,base:portableLayout(base),layout:portableLayout(key===workspaceName?panes:savedLayout[key])}));
 return {tabs,active:workspaceName}
}
function bindProjectSpaces(data){
 projectSpaces=true;spaceSignature=null;
 const defaults=readLocal(catalogKey,[]),layouts=readLocal(workspaceKey,{});
 const restored=Array.isArray(data?.tabs),source=restored?data.tabs:Array.isArray(defaults)?defaults:[];
 const catalog=[],saved={},seen=new Set();
 for(let s of source.slice(0,128)){
  if(!s||typeof s.key!=='string'||!s.label||typeof s.label!=='string'||seen.has(s.key))continue;
  let base=portableLayout(s.base);
  if(!Object.hasOwn(builtins,s.key)&&(!/^user_[a-z0-9]{1,80}$/.test(s.key)||!base))continue;
  seen.add(s.key);catalog.push({key:s.key,label:s.label.trim().slice(0,18),base});
  let layout=portableLayout(restored?s.layout:layouts[s.key]);if(layout)saved[s.key]=layout
 }
 for(let [key,label] of Object.entries(builtins))if(!seen.has(key))catalog.push({key,label});
 const last=restored?data.active:layouts.last;
 savedLayout=saved;spaceCatalog=catalog;rebuildSpaceMenu();
 loadWorkspace(spaceCatalog.some(s=>s.key===last)?last:'design');spaceSignature=layoutSignature()
}
