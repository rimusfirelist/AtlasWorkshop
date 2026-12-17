'use strict';
// Share the symbol catalogue with the rail and command search. No map data in local preferences.
const families={
 traffic:['道路交通','road'],signs:['图例符号','marker'],ground:['地表群系','biome'],
 hydro:['水系地貌','river'],landuse:['界线用地','region'],stars:['收藏','star']
};
const drawPrefs='atelier.quick.favorites',lastDraw={};
let favorites=readLocal(drawPrefs,[]),family='traffic',sampleKey='',quickCache=null,quickList=[];
function drawList(){
 if(quickCache===doc.symbols&&quickList.length)return quickList;
 quickCache=doc.symbols;
 const groups={
  traffic:'road rail route freeway arterial localRoad trail cycleway ferryWay',
  hydro:'river lake ridge width dry recoast warp waterway seasonal watershed dike isohypse indexContour supplement isobath',
  ground:'biome forest shrub meadow sand rock glacier',
  landuse:'border region split estate park province county townEdge disputed reserveEdge built industrial agri reservoir tidal salt airportArea harbourArea landfill buildingArea electric pipeline underPipe point line polygon',
  signs:'legend label pathText'
 };
 quickList=[];
 for(const [group,keys] of Object.entries(groups))for(const key of keys.split(' ')){
  let specs=signTools.filter(s=>s.key===key);
  if(!specs.length&&tools[key])specs=[{key,name:tools[key][0],use:()=>choosePreset(key)}];
  for(const s of specs){
   const id=key==='biome'||key==='border'?key+'.'+s.name:key;
   const name=({legend:'图例编排',label:'地名',road:'道路',rail:'铁路',route:'航路'})[key]||s.name;
   quickList.push({id,name,group,icon:()=>signToolIcon(s),use:()=>{
    if(key==='border'){if(chooseTool(key))ink.style=$('operation').value=s.name}
    else s.use()
   }})
  }
 }
 for(const s of [...Object.values(signsByKey),...(doc.symbols||[])]){
  quickList.push({id:'sign.'+s.key,name:s.name,group:'signs',tag:s.group||'自定义',icon:()=>signIcon(s),use:()=>chooseSign(s.key,s.color)})
 }
 return quickList
}
function drawCommands(){return drawList().map(x=>[families[x.group][0]+' · '+x.name,'',()=>activateDraw(x)])}
function inFamily(k){
 const all=drawList();
 if(k==='stars')return favorites.map(id=>all.find(x=>x.id===id)).filter(Boolean);
 const list=all.filter(x=>x.group===k);
 if(k==='traffic')list.push(...all.filter(x=>x.tag==='交通与口岸'));
 if(k==='signs'){
  const front=['sign.city','sign.port','sign.station','sign.bridge','sign.peak','sign.village','legend','label','pathText'];
  return [...front.map(id=>list.find(x=>x.id===id)).filter(Boolean),...list.filter(x=>!front.includes(x.id))]
 }
 return list
}
function activeDraw(){
 if(tool==='marker')return 'sign.'+ink.icon;
 if(tool==='border')return 'border.'+ink.style;
 if(tool==='biome')return 'biome.'+biome;
 return drawPreset||tool
}
function activateDraw(x){
 if(gesture||vertices.length&&!['measure','acreage'].includes(tool))return toast('先按 Enter 完成，或按 Esc 取消当前路径');
 closeShelf();x.use();syncDrawBar()
}
function quickButton(target,x){
 const b=button(target,x.name,()=>activateDraw(x),'drawSample');
 b.dataset.draw=x.id;b.prepend(x.icon());
 b.title=x.name+(x.tag?' · 单击地图可连续盖印':'')+'\n右键'+(favorites.includes(x.id)?'移出收藏':'收藏');
 b.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();starDraw(x)};
 return b
}
function starDraw(x){
 const had=favorites.includes(x.id);
 favorites=had?favorites.filter(k=>k!==x.id):[x.id,...favorites];
 putLocal(drawPrefs,favorites);sampleKey='';syncDrawBar();
 if(!$('drawShelf').hidden)fillShelf();
 toast(x.name+(had?' 已移出收藏':' 已收藏'))
}
function syncDrawBar(){
 if(!$('families').childElementCount)return;
 const id=activeDraw(),cached=quickCache,match=drawList().find(x=>x.id===id);
 if(match){
  if(!inFamily(family).includes(match))family=match.group;
  lastDraw[family]=id
 }
 const list=inFamily(family);
 if(sampleKey!==family||cached!==quickCache){
  sampleKey=family;
  const samples=$('samples');samples.replaceChildren();
  for(const x of list.slice(0,18))quickButton(samples,x);
  if(!list.length)samples.append(el('span','','右键收藏常用画法'));
 }
 if(match&&!Array.from($('samples').children).some(b=>b.dataset.draw===id)){
  $('samples').querySelector('.pinned')?.remove();
  const b=quickButton($('samples'),match);b.classList.add('pinned');$('samples').prepend(b)
 }
 for(const b of $('drawBar').querySelectorAll('button[data-family],button[data-draw]')){
  const on=b.dataset.family?b.dataset.family===family:b.dataset.draw===id;
  b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
  if(on&&b.dataset.draw)b.scrollIntoView({block:'nearest',inline:'nearest'})
 }
}
function fillShelf(){
 const root=$('choices'),q=$('drawSearch').value.trim().toLowerCase();root.replaceChildren();
 const list=q?drawList().filter(x=>[x.name,x.tag,x.id,families[x.group][0]].join(' ').toLowerCase().includes(q)):inFamily(family);
 for(const x of list){
  const cell=el('div','drawCell');root.append(cell);
  const b=quickButton(cell,x);b.classList.toggle('on',activeDraw()===x.id);
  const fav=favorites.includes(x.id);
  button(cell,fav?'★':'☆',()=>starDraw(x),'starDraw').title=(fav?'移出收藏':'收藏')+x.name
 }
 if(!list.length)root.append(el('span','',q?'没有匹配的画法':'搜索后点星号收藏常用画法'))
}
function closeShelf(){
 $('drawShelf').hidden=true;$('browseDraw').setAttribute('aria-expanded','false')
}
function openShelf(){
 $('drawShelf').style.setProperty('--shelfTop',$('drawBar').getBoundingClientRect().bottom+'px');
 $('drawShelf').hidden=false;$('browseDraw').setAttribute('aria-expanded','true');
 $('drawSearch').value='';fillShelf();$('choices').scrollTop=0;$('drawSearch').focus()
}
function bootDrawBar(){
 for(const [k,[name,icon]] of Object.entries(families)){
  const b=button($('families'),name,()=>{
   const list=inFamily(k);
   family=k;
   if(!list.length){sampleKey='';syncDrawBar();return openShelf()}
   activateDraw(list.find(x=>x.id===lastDraw[k])||list[0])
  });
  b.prepend(svgIcon(icon));b.dataset.family=k;b.title=name+' · 恢复上次使用的画法';
  b.oncontextmenu=e=>{e.preventDefault();family=k;openShelf()}
 }
 $('samples').onwheel=e=>{e.preventDefault();$('samples').scrollLeft+=e.deltaY||e.deltaX};
 $('browseDraw').onclick=()=>$('drawShelf').hidden?openShelf():closeShelf();
 $('drawSearch').oninput=fillShelf;
 $('drawSearch').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('choices').querySelector('.drawSample')?.click()};
 button($('shelfFoot'),'自定义图标…',()=>{closeShelf();editSign()});
 button($('shelfFoot'),'完整符号库…',()=>{closeShelf();openSymbols()});
 $('shelfFoot').append(el('span','','右键画法可收藏'));
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#drawShelf,#browseDraw'))closeShelf()},true);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('drawShelf').hidden){e.preventDefault();e.stopImmediatePropagation();closeShelf();$('browseDraw').focus()}
 },true)
}
