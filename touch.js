'use strict';
// Reuse desktop document operations and controls. Touch navigation never changes
// the workspace saved in the file, including when the device rotates.
if(atlasDevice.touch)window.atlasTouch=(()=>{
 const top=el('nav','padTop'),dock=el('nav','padDock'),strip=el('div','padStrip'),rail=el('aside','padRail');
 const panel=el('aside','padSheet'),heading=el('div','padHeading'),body=el('div','padBody'),title=el('strong');
 const finishBar=el('div','padFinish'),veil=el('div','padVeil');
 top.setAttribute('aria-label','绘图工具');dock.setAttribute('aria-label','常用画笔');
 panel.hidden=veil.hidden=true;panel.append(heading,body);heading.append(title);
 document.body.append(top,rail,dock,panel,finishBar);document.body.insertBefore(veil,panel);
 let borrowed=null,section='',sampling=false,penOnly=false;
 try{penOnly=localStorage.getItem('atelier.penOnly')==='true'}catch{}
 Object.assign(glyphs,{
  sampler:'M16 3a3 3 0 014 4l-4 4-4-4zM9 6l9 9M11 8l-8 9v4h4l8-8',
  adjust:'M4 5h4m4 0h8M4 12h10m4 0h2M4 19h3m4 0h9M8 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  pile:'M2 8L12 3L22 8L12 13ZM2 12L12 17L22 12M2 16L12 21L22 16',
  closePad:'M6 6L18 18M18 6L6 18',cards:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'
 });
 function icon(parent,k,label,run){
  const b=iconButton(parent,k,label,run);b.dataset.pad=k;return b
 }
 function close(){
  if(borrowed){
   const {n,placeholder,hidden}=borrowed;
   if(placeholder.isConnected&&n.parentNode===body){placeholder.replaceWith(n);n.hidden=hidden}
   else placeholder.remove();
   borrowed=null
  }
  body.replaceChildren();panel.hidden=veil.hidden=true;section='';
  $('brushSettings').hidden=true;closeShelf()
 }
 function sheet(label,fill){
  const same=section===label;close();if(same)return;
  section=title.textContent=label;panel.hidden=veil.hidden=false;fill();body.scrollTop=0
 }
 icon(heading,'closePad','收起面板',close);veil.onpointerdown=e=>{e.preventDefault();close()};
 function action(parent,text,fn,k){
  const b=button(parent,text,()=>{close();fn();sync()},'padAction');
  if(k)b.prepend(svgIcon(k));return b
 }
 function row(){const n=el('div','padGrid');body.append(n);return n}
 function caption(t){body.append(el('h3','',t))}
 function fileMenu(){
  sheet('地图与文件',()=>{
   const grid=row();
   for(const [k,t,g] of [['new','新建地图','plus'],['open','打开工程','cards'],['save','保存工程','save'],['export','导出地图','export'],['recover','恢复草稿','undo'],['imageFile','置入参考图','eye']])
    action(grid,t,()=>$(k).click(),g);
   action(grid,'最近文件',recentFiles.show,'history');action(grid,'示例工程',openExample,'grid');
   action(grid,'图文说明',openGuide,'table');action(grid,'文档设置',documentDialog,'adjust');
   action(grid,'地图符号',()=>openSymbols(),'marker');action(grid,'导出要素',exportData,'export');
   action(grid,'导入数据',()=>$('dataFile').click(),'plus');action(grid,'更多命令',commandPalette,'search');
   caption('触控');
   field(body,'画布预览图例',!!atlasDevice.legend,'checkbox',v=>{atlasDevice.legend=v;requestPaint()});
   field(body,'仅用笔绘制',penOnly,'checkbox',v=>{penOnly=v;try{localStorage.setItem('atelier.penOnly',String(v))}catch{}sync()});
   field(body,'笔压感应',tablet.enabled,'checkbox',v=>{tablet.enabled=v;savePrefs();settings()});
   note(body,'双指移动或缩放，双指轻点撤销，三指轻点重做。长按画布取样。开启仅用笔绘制后，单指也能平移。');
   note(body,'保存工程可继续编辑。导出地图可选择 PNG 或 SVG。')
  })
 }
 function toolsMenu(){
  sheet('全部工具',()=>{
   for(const [group,items] of toolGroups){
    caption(group);const grid=row();grid.classList.add('padTools');
    for(const [k,label] of Object.entries(items)){
     const b=action(grid,label,()=>pickTip(k),k);
     b.classList.toggle('on',k===(drawPreset||tool))
    }
   }
   const grid=row();action(grid,'自定义标注',()=>customBrushDialog(),'biome');action(grid,'符号库',()=>openSymbols(),'marker')
  })
 }
 function panels(kind='regions'){
  sheet('面板',()=>{
   const tabs=el('div','padTabs');body.append(tabs);
   const options={regions:'政区',layers:'图层',items:'对象',inspector:'属性',reliefPanel:'高程',networkPanel:'交通',timePanel:'年代',layoutPanel:'排版'};
   for(const [k,s] of Object.entries(options))button(tabs,s,()=>{close();panels(k)},kind===k?'on':'');
   if(kind==='regions'&&scope)action(body,'返回世界',()=>enter(''),'fit');
   const n=paneNodes[kind],placeholder=document.createComment('desktop pane');
   borrowed={n,placeholder,hidden:n.hidden};n.replaceWith(placeholder);body.append(n);n.hidden=false;
   if(recordPairs[kind]){const [input,list]=recordPairs[kind];fillPane(kind,$(list),$(input).value.trim())}
   else if(kind==='inspector')properties();
   else updateSpecialPanel(kind)
  })
 }
 function pickTip(k){
  sampling=false;
  if(k==='eraser')useEraser();else choosePreset(k);
  if(['road','rail','route'].includes(k)&&tool==='line'&&!vertices.length)setTip('free');
  sync()
 }
 const brand=button(top,'',fileMenu,'padFile');brand.setAttribute('aria-label','地图与文件');
 const logo=el('img');logo.src='atlas.svg';logo.alt='';brand.append(logo);
 const fileName=el('span');brand.append(fileName);
 const pointer=icon(top,'select','选择与移动',()=>pickTip('select'));
 const brush=icon(top,'land','画笔',()=>{if(isBrush())toolsMenu();else{sampling=false;useBrush();sync()}});
 const erase=icon(top,'eraser','橡皮',()=>{if(tool==='eraser')toggleBrushSettings();else pickTip('eraser')});
 const pipette=icon(top,'sampler','取样',()=>{sampling=!sampling;sync();if(sampling)toast('点按地图取样')});
 icon(top,'pile','政区与图层',()=>panels());icon(top,'export','保存与导出',fileMenu);
 const sizeText=el('output'),size=el('input');size.type='range';size.min=1;size.max=220;size.setAttribute('aria-label','调节笔径');
 rail.append(sizeText,size);
 size.oninput=()=>{$('diam').value=size.value;$('diam').oninput();sync()};
 const undo=icon(rail,'undo','撤销',()=>{undoDrawing(false);sync()});
 const redo=icon(rail,'redo','重做',()=>{undoDrawing(true);sync()});
 icon(rail,'fit','适合画布',fit);
 const library=icon(dock,'cards','全部工具',toolsMenu);dock.append(strip);
 const keys={land:'陆地',cut:'海洋',river:'河流',lake:'湖泊',ridge:'山脉',road:'道路',region:'政区',biome:'群系',marker:'符号',label:'文字',pan:'平移'};
 const picks={};
 for(const [k,name] of Object.entries(keys)){
  const b=icon(strip,k,name,()=>pickTip(k));b.append(el('span','',name));picks[k]=b
 }
 icon(dock,'adjust','画笔设置',()=>{if(tool==='select'||tool==='node')panels('inspector');else toggleBrushSettings()});
 const cancel=button(finishBar,'取消',()=>{cancelPoints();sync()});
 const done=button(finishBar,'完成',()=>{completeDrawing();sync()},'action');
 const tag=el('span','padTag');finishBar.prepend(tag);
 function sync(){
  const key=drawPreset||tool;
  fileName.textContent=doc.title+(dirty?' •':'');
  for(const [k,b] of Object.entries(picks))b.classList.toggle('on',key===k&&!sampling);
  for(const [b,active] of [[brush,isBrush()],[erase,tool==='eraser'],[pointer,tool==='select'],[pipette,sampling]])
   b.classList.toggle('on',!!active&&(b===pipette||!sampling));
  const d=brushSize[tool];size.disabled=!d;size.value=d||1;sizeText.textContent=d?Math.round(d):'—';
  undo.disabled=vertices.length+undoPoints.length?!vertices.length:!past.length;
  redo.disabled=vertices.length+undoPoints.length?!undoPoints.length:!future.length;
  const points=vertices.length+undoPoints.length;
  cancel.hidden=done.hidden=!points;done.disabled=!vertices.length;
  finishBar.hidden=!points&&!scope&&!sampling&&!penOnly&&!!picks[key];
  tag.textContent=[scope?reg(scope)?.name:'',sampling?'取样':tool==='eraser'?'擦除 · '+eraseKinds[eraseTarget]:keys[key]||presets[key]?.[0]||tools[tool]?.[0],penOnly?'仅笔':'',points?vertices.length+' 点':''].filter(Boolean).join(' · ');
  if(borrowed&&borrowed.n.parentNode!==body)close();
  if(atlasDevice.android)window.AtlasFiles.setDirty(dirty)
 }
 const back=()=>{
  const d=Array.from(document.querySelectorAll('dialog[open]')).at(-1);
  if(d){d.close();return true}
  if(section||!$('brushSettings').hidden||!$('drawShelf').hidden){close();return true}
  if(sampling){sampling=false;sync();return true}
  if(vertices.length){cancelPoints();sync();return true}
  if(scope){enter('');return true}
  return false
 };
 const dismiss=new MutationObserver(()=>{
  veil.hidden=!section&&$('brushSettings').hidden&&$('drawShelf').hidden
 });
 for(const id of ['brushSettings','drawShelf'])dismiss.observe($(id),{attributes:true,attributeFilter:['hidden']});
 const stop=installPadGestures({
  panOnly:()=>penOnly, sampling:()=>sampling,
  sample:e=>{sampling=false;sampleBrush(sample(e));sync()},sync
 });
 // A rapid tap after a freehand stroke may not synthesize a click. Dispatch
 // toolbar commands on release, while preserving native scrolling in the strip.
 for(const bar of [top,rail,dock,finishBar]){
  let tap,handled;
  bar.addEventListener('pointerdown',e=>{
   tap=e.pointerType==='touch'&&e.target.closest('button')?{b:e.target.closest('button'),x:e.clientX,y:e.clientY,id:e.pointerId}:null;
   handled=null
  });
  bar.addEventListener('pointercancel',()=>tap=null);
  bar.addEventListener('touchend',e=>{if(handled&&e.cancelable)e.preventDefault()},{passive:false});
  bar.addEventListener('pointerup',e=>{
   if(!tap||tap.id!==e.pointerId)return;
   const {b,x,y}=tap;tap=null;
   if(!b.disabled&&Math.hypot(x-e.clientX,y-e.clientY)<10){handled=b;b.click()}
  });
  bar.addEventListener('click',e=>{
   if(e.isTrusted&&e.detail&&handled===e.target.closest('button')){
    handled=null;e.stopImmediatePropagation();e.preventDefault()
   }
  },true)
 }
 window.addEventListener('resize',()=>{stop();resize();sync()});
 window.addEventListener('blur',stop);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stop();if(dirty&&pendingAuto){clearTimeout(pendingAuto);pendingAuto=0;writeDraft(snapshot(),nextSave)}}
 });
 sync();return {sync,back,close}
})();

// Hold a new finger until its intent is known. A second finger cancels a
// freehand preview before either pointer can commit the stroke.
function installPadGestures(ui){
 const down=hud.onpointerdown,move=hud.onpointermove,up=hud.onpointerup,cancel=hud.onpointercancel;
 let pen=null,first,started=false,multi=false,count=0,travel=0,anchor,timer,held=false;
 const touches=new Map();
 function reset(){
  clearTimeout(timer);if(started||pen!=null)cancel();
  first=null;started=multi=held=false;pen=null;count=travel=0;anchor=null;touches.clear()
 }
 function measure(){
  const [a,b]=Array.from(touches.values()),r=stage.getBoundingClientRect();
  const x=(a.clientX+(b||a).clientX)/2-r.left,y=(a.clientY+(b||a).clientY)/2-r.top;
  return {x,y,d:b?Math.max(4,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)):1}
 }
 function capture(){
  const m=measure();anchor={...m,point:world(m.x,m.y),s:view.s}
 }
 function navigate(){
  if(!anchor)return;
  const {x,y,d}=measure(),s=clamp(anchor.s*d/anchor.d,.005,700);
  view={x:anchor.point[0]-(x-W/2)/s,y:anchor.point[1]-(y-H/2)/s,s};fastView()
 }
 hud.onpointerdown=e=>{
  if(e.pointerType==='mouse'){if(!touches.size&&pen===null){if(ui.sampling())ui.sample(e);else down(e)}return}
  e.preventDefault();
  if(e.pointerType==='pen'){
   if(pen!==null)return;
   reset();pen=e.pointerId;hud.setPointerCapture(pen);
   if(ui.sampling())ui.sample(e);else down(e);return
  }
  if(pen!==null||gesture&&!started)return;
  hud.setPointerCapture(e.pointerId);touches.set(e.pointerId,e);
  count=Math.max(count,touches.size);
  if(touches.size>1){
   clearTimeout(timer);multi=true;
   if(started){cancel();started=false;travel=100}
   capture();return
  }
  first=e;capture();
  if(!ui.panOnly()&&!vertices.length&&!ui.sampling()&&(isBrush()||tool==='eraser'))
   timer=setTimeout(()=>{if(!multi&&!started&&first){held=true;ui.sample(first)}},440)
 };
 hud.onpointermove=e=>{
  if(e.pointerType!=='touch'){
   if(e.pointerId===pen||pen===null&&!touches.size)move(e);return
  }
  if(!touches.has(e.pointerId))return;
  const last=touches.get(e.pointerId);touches.set(e.pointerId,e);
  travel+=Math.hypot(e.clientX-last.clientX,e.clientY-last.clientY);
  if(travel>4)clearTimeout(timer);
  if(multi){if(touches.size===2&&travel>6)navigate();return}
  if(held||ui.sampling())return;
  if(ui.panOnly()){navigate();return}
  if(!started&&Math.hypot(e.clientX-first.clientX,e.clientY-first.clientY)>=4){started=true;down(first)}
  if(started)move(e)
 };
 hud.onpointerup=e=>{
  if(e.pointerType!=='touch'){
   if(e.pointerType==='mouse'||e.pointerId===pen){up(e);if(e.pointerId===pen)pen=null;ui.sync()}return
  }
  if(!touches.delete(e.pointerId))return;
  clearTimeout(timer);
  if(multi){
   if(touches.size){if(touches.size===2)capture();return}
   if(!held&&travel<18&&e.timeStamp-first.timeStamp<300&&(count===2||count===3))undoDrawing(count===3)
  }else if(!held){
   if(ui.sampling())ui.sample(e);
   else if(!ui.panOnly()){if(!started)down(first);up(e)}
  }
  started=false;reset();ui.sync()
 };
 hud.onpointercancel=e=>{if(e.pointerType==='mouse')cancel(e);else if(touches.has(e.pointerId)||e.pointerId===pen)reset()};
 hud.addEventListener('lostpointercapture',e=>{if(touches.has(e.pointerId)||e.pointerId===pen)reset()});
 hud.oncontextmenu=e=>e.preventDefault();
 return reset
}
