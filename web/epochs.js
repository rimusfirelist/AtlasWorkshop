'use strict';
// Map content varies by era. Document coordinates, presentation and bookmarks are shared.
const eraFields=['features','regions','rings','layers','dem','theme','legendNotes','legendTitle','reference','land','sea'];
const epochUI={compare:'',split:.5,playing:0};
function captureScene(model){return Object.fromEntries(eraFields.map(k=>[k,model[k]??null]))}
function eraMap(model,key){
 const s=model.epochs?.find(e=>e.id===key)?.scene;
 return s?{...model,...s}:model
}
function asMap(other,root,fn){
 const old=doc,where=scope,object=selected;
 try{doc=other;scope=reg(root)?.id||'';selected='';return fn()}
 finally{doc=old;scope=where;selected=object}
}
function packEpochs(model){
 if(!model.epochs)return model;
 // Keep unchanged heavy arrays and reference images once in a saved document.
 let epochs=model.epochs.map(e=>{
  if(!e.scene)return e;
  let scene={...e.scene},reuse=[];
  for(let k of eraFields)if(scene[k]&&typeof scene[k]==='object'&&scene[k]===model[k]){delete scene[k];reuse.push(k)}
  return {...e,scene,reuse}
 });
 return {...model,epochs}
}
function checkEpochs(model,ok){
 const list=model.epochs;if(!list)return;
 ok(Array.isArray(list)&&list.length&&list.length<=500&&list.filter(e=>e.id===model.era).length===1);
 const used=new Set();
 for(let [i,e] of list.entries()){
  ok(typeof e.id==='string'&&/^[a-z0-9_]+$/.test(e.id)&&!used.has(e.id)&&typeof e.name==='string'&&Number.isInteger(e.year)&&(!i||e.year>list[i-1].year));
  used.add(e.id);
  if(e.id===model.era){ok(e.scene===null);continue}
  ok(e.scene&&Object.keys(e.scene).every(k=>eraFields.includes(k)));
  for(let k of e.reuse||[]){ok(eraFields.includes(k));e.scene[k]=model[k]}
  delete e.reuse;
  for(let k of eraFields)if(!Object.hasOwn(e.scene,k))e.scene[k]=null;
  checkDocument({...model,...e.scene,epochs:null,sheet:null})
 }
}
function timestamp(e){return e?e.year+'  ·  '+e.name:'无年代'}
function currentEra(){return doc.epochs?.find(e=>e.id===doc.era)}
function resetTimeline(){
 clearInterval(epochUI.playing);epochUI.playing=0;epochUI.compare='';epochUI.split=.5
}
function sortEras(list){return list.sort((a,b)=>a.year-b.year)}
function clearEraSelection(){
 invalidateAnalysis();miniCache=null;layer='';activeVector='';selection.clear();selectedNode=null;vertices=[];undoPoints=[];gesture=null;
 scope=reg(scope)?.id||'';regionId=scope;selected=feature(selected)||reg(selected)?selected:'';
 if(!layerBy(tableState.l)&&tableState.l!=='all')Object.assign(tableState,{l:'all',where:null,q:''});
 resetTerrainUI();travel.result=null
}
function switchEra(key){
 const next=doc.epochs?.find(e=>e.id===key);if(!next||!next.scene||gesture)return;
 const epochs=doc.epochs.map(e=>e.id===key?{...e,scene:null}:e.id===doc.era?{...e,scene:captureScene(doc)}:e);
 doc={...doc,...next.scene,epochs,era:key};
 if(epochUI.compare===key)epochUI.compare='';
 clearEraSelection();refresh();$('status').textContent='当前年代 · '+timestamp(next);if(dirty&&!epochUI.playing)scheduleSave()
}
function editEra(copy){
 resetTimeline();syncTimeline();requestPaint();
 const now=currentEra();
 modal(!now?'设立初始年代':copy?'从当前年代创建副本':'编辑年代',p=>{
  let year=field(p,'年份',now?now.year+(copy?10:0):1,'number',null,{min:-1e7,max:1e7,step:1});
  let name=field(p,'名称',copy?'新年代':now?.name||'初始年代','text',null,{maxLength:50});
  let info=field(p,'说明',copy?'':now?.info||'','textarea',null,{rows:3});
  note(p,'同一工程的年代共享比例、图幅、排版和书签。海陆、政区、地名、地物、高程和图层可独立编辑。');
  return()=>{
   const y=year.read(),epochs=doc.epochs||[];
   if(!year.value||!Number.isInteger(y)||!name.value.trim())throw Error('请填写整数年份和名称');
   if(epochs.some(e=>e.year===y&&(copy||e!==now)))throw Error('该年已有地图');
   if(copy&&epochs.length>=500)throw Error('最多 500 个年代');
   const e={id:copy||!now?id():now.id,year:y,name:name.value.trim(),info:info.value,scene:null};
   const list=epochs.filter(t=>copy||t!==now).map(t=>t===now?{...t,scene:captureScene(doc)}:t);
   change({era:e.id,epochs:sortEras([...list,e])},copy?'复制年代':'设置年代')
  }
 })
}
function deleteEra(){
 if(!doc.epochs?.length)return;
 resetTimeline();syncTimeline();requestPaint();const current=currentEra(),remaining=doc.epochs.filter(e=>e!==current);
 const other=remaining.find(e=>e.year>current.year)||remaining.at(-1);
 modal('移除年代',p=>{
  note(p,'移除「'+timestamp(current)+'」。'+(other?'转到「'+timestamp(other)+'」，移除操作可撤销。':'保留地图内容，关闭年代记录。'));
  if(doc.sheet?.items.some(i=>i.era===current.id))note(p,'引用此年代的图框将改为跟随当前年代。');
  return()=>{
   const sheet=doc.sheet?{...doc.sheet,items:doc.sheet.items.map(i=>i.era===current.id?{...i,era:''}:i)}:null;
   change({...other?.scene,sheet,era:other?.id||'',epochs:other?remaining.map(e=>e===other?{...e,scene:null}:e):null},'移除年代','');
   clearEraSelection();refresh()
  }
 },'移除')
}
function stepEra(step){
 const a=doc.epochs||[],i=a.findIndex(e=>e.id===doc.era);if(a.length>1)switchEra(a[(i+step+a.length)%a.length].id)
}
function playTimeline(){
 if(epochUI.playing)resetTimeline();
 else if(doc.epochs?.length>1){
  epochUI.compare='';
  epochUI.playing=setInterval(()=>{if(!document.querySelector('dialog[open]')&&!gesture&&!vertices.length)stepEra(1)},1500)
 }
 syncTimeline();requestPaint()
}
function syncTimeline(){
 const list=doc.epochs||[],i=list.findIndex(e=>e.id===doc.era),on=!hiddenWorkspace&&!$('timePanel').hidden&&i>=0;
 if(!on&&epochUI.playing)resetTimeline();
 if(i<0)epochUI.compare='';
 $('timeline').hidden=!on;
 $('timeYear').textContent=i>=0?timestamp(list[i]):'';
 for(let k of ['prevEra','nextEra','timePlay','timeBar'])$(k).disabled=list.length<2;
 $('timeBar').max=Math.max(0,list.length-1);$('timeBar').value=i;
 $('timePlay').textContent=epochUI.playing?'暂停':'播放';
 const e=list.find(t=>t.id===epochUI.compare&&t.scene);
 $('compareBar').hidden=!(e&&on);
 if(e&&on){
  $('compareBar').style.left=epochUI.split*100+'%';
  $('compareBar').firstElementChild.textContent=e.year+'  |  '+list[i].year
 }
}
$('prevEra').onclick=()=>stepEra(-1);$('nextEra').onclick=()=>stepEra(1);$('timePlay').onclick=playTimeline;
$('timeBar').oninput=e=>switchEra(doc.epochs[+e.target.value]?.id);
$('compareBar').onpointerdown=e=>e.currentTarget.setPointerCapture(e.pointerId);
$('compareBar').onpointermove=e=>{
 if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
 epochUI.split=clamp((e.clientX-stage.getBoundingClientRect().left)/W,.06,.94);syncTimeline();requestPaint()
};
function paintCompare(c){
 if($('compareBar').hidden)return;
 const compare=eraMap(doc,epochUI.compare);if(compare===doc)return;
 c.save();c.beginPath();c.rect(0,0,W*epochUI.split,H);c.clip();
 try{asMap(compare,scope,()=>drawMap(c,W,H,view,false,false,true))}
 finally{c.restore()}
}
panelBuilders.timePanel=p=>{
 const list=doc.epochs||[],now=currentEra();
 panelTitle(p,'年代地图');
 if(!now){note(p,'将当前画布设为一个年代，再复制到其他年份进行编辑。');button(p,'设立初始年代…',()=>editEra(false),'action');return}
 const row=panelRow(p);button(row,'复制为…',()=>editEra(true));button(row,'编辑…',()=>editEra(false));button(row,'移除…',deleteEra,'danger');
 const a=el('div','eraList');p.append(a);
 for(let e of list)button(a,timestamp(e),()=>switchEra(e.id),e===now?'on':'').title=e.info||e.name;
 if(now.info)note(p,now.info);
 if(list.length>1){
  panelTitle(p,'同视野对照');
  field(p,'左侧年代',epochUI.compare,'select',v=>{resetTimeline();epochUI.compare=v;syncTimeline();requestPaint()},{'':'关闭对照',...Object.fromEntries(list.filter(e=>e!==now).map(e=>[e.id,timestamp(e)]))});
  note(p,'拖动蓝色分隔线比较，右侧为可编辑年代。地图导出采用当前年代，版面图框可各自指定年代。')
 }
 note(p,'切换年份保留当前编辑。底部时间轴按已有年份逐帧显示。')
};
