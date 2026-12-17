'use strict';
// Share the symbol catalogue with the rail and command search. No map data in local preferences.
const families={
 traffic:['道路交通','road'],signs:['图例符号','marker'],ground:['地表群系','biome'],
 hydro:['水系地貌','river'],landuse:['界线用地','region'],stars:['收藏','star']
};
const drawPrefs='atelier.quick.favorites',lastDraw={};
let favorites=readLocal(drawPrefs,[]),family='traffic',sampleKey='',quickCache=null,brushCache=null,quickList=[];
function drawList(){
 if(quickCache===doc.symbols&&brushCache===doc.annotationBrushes&&quickList.length)return quickList;
 quickCache=doc.symbols;brushCache=doc.annotationBrushes;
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
 for(const b of doc.annotationBrushes||[])quickList.push({
  id:'biome.'+b.id,name:b.name,group:'ground',use:()=>selectSurface(b.id),icon:()=>{
   const svg=svgIcon('biome');svg.firstChild.setAttribute('d','M6 7'+surfacePath(b)+'M13 7'+surfacePath(b)+'M10 13'+surfacePath(b));
   svg.firstChild.setAttribute('transform','scale(1.3)');svg.firstChild.setAttribute('stroke-width','1');return svg
  }
 });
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
 if(k==='traffic'){
  const main=['sign.station','sign.bridge','sign.passage','sign.port'];
  list.splice(3,0,...main.map(id=>all.find(x=>x.id===id)).filter(Boolean));
  list.push(...all.filter(x=>x.tag==='交通与口岸'&&!main.includes(x.id)))
 }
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
 if(gesture)return;
 if(vertices.length&&pathTools.includes(tool)){
  if(x.id.startsWith('sign.'))return armStamp(x);
  if((tool==='line'||tool==='polygon')&&(x.id===tool||presets[x.id]?.[1]===tool)){
   cancelStamp();drawPreset=x.id;closeShelf();notePath();localOptions();properties();return
  }
  return toast('当前路径尚未结束 · 可插入符号，或按 Enter 完成')
 }
 closeShelf();x.use();syncDrawBar()
}
function quickButton(target,x){
 const b=button(target,x.name,()=>activateDraw(x),'drawSample');
 b.dataset.draw=x.id;b.prepend(x.icon());
 b.title=x.name;
 b.dataset.tip=(x.tag?'单击连续盖印 · 画线中可临时放置一次':x.id.startsWith('biome.')?'拖动绘制 · Alt 取样 · E 擦除':tools[x.id]?.[3]||'逐点绘制 · Enter 或双击完成')+' · 右键'+(favorites.includes(x.id)?'移出收藏':'收藏');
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
 const id=oneShot?'sign.'+oneShot.key:activeDraw(),cached=quickCache,oldBrushes=brushCache,match=drawList().find(x=>x.id===id);
 if(match){
  if(!inFamily(family).includes(match))family=match.group;
  lastDraw[family]=id
 }
 const list=inFamily(family);
 if(sampleKey!==family||cached!==quickCache||oldBrushes!==brushCache){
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
  const on=b.dataset.family?b.dataset.family===family&&!!match:b.dataset.draw===id;
  b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
  if(on&&b.dataset.draw)b.scrollIntoView({block:'nearest',inline:'nearest'})
 }
}
function fillShelf(){
 const root=$('choices'),q=$('drawSearch').value.trim().toLowerCase();root.replaceChildren();
 const list=q?drawList().filter(x=>[x.name,x.tag,x.id,families[x.group][0],
  x.group==='ground'?'生物群系 地理群系':'',x.name.includes('林')?'森林':''].join(' ').toLowerCase().includes(q)):inFamily(shelfFamily);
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
let shelfFamily='traffic';
function openShelf(group=family){
 shelfFamily=group;
 $('drawSearch').placeholder='搜索全部画法 · 当前为'+families[shelfFamily][0];
 $('drawShelf').style.setProperty('--shelfTop',$('drawBar').getBoundingClientRect().bottom+'px');
 $('drawShelf').hidden=false;$('browseDraw').setAttribute('aria-expanded','true');
 $('drawSearch').value='';fillShelf();$('choices').scrollTop=0;$('drawSearch').focus()
}
function bootDrawBar(){
 $('oneShot').onclick=cancelStamp;
 for(const [k,[name,icon]] of Object.entries(families)){
  const b=button($('families'),name,()=>{
   const list=inFamily(k);
   if(gesture)return;
   if(!list.length)return openShelf(k);
   let pick=list.find(x=>x.id===lastDraw[k])||list[0];
   if(vertices.length&&pathTools.includes(tool)){
    if(k==='signs'&&!pick.id.startsWith('sign.'))pick=list[0];
    if(!pick.id.startsWith('sign.')&&presets[pick.id]?.[1]!==tool)return openShelf(k)
   }
   family=k;activateDraw(pick)
  });
  b.prepend(svgIcon(icon));b.dataset.family=k;b.title=name+' · 恢复上次使用的画法';
  b.oncontextmenu=e=>{e.preventDefault();openShelf(k)}
 }
 $('samples').onwheel=e=>{e.preventDefault();$('samples').scrollLeft+=e.deltaY||e.deltaX};
 $('browseDraw').onclick=()=>$('drawShelf').hidden?openShelf():closeShelf();
 $('drawSearch').oninput=fillShelf;
 $('drawSearch').onkeydown=e=>{
  if(e.isComposing)return;
  const first=$('choices').querySelector('.drawSample');
  if(e.key==='Enter')first?.click();
  if(e.key==='ArrowDown'){e.preventDefault();first?.focus()}
 };
 $('choices').onkeydown=e=>{
  if(!e.target.matches('.drawSample'))return;
  const delta={ArrowUp:-3,ArrowDown:3,ArrowLeft:-1,ArrowRight:1}[e.key];if(!delta)return;
  e.preventDefault();const buttons=Array.from($('choices').querySelectorAll('.drawSample'));
  const next=buttons.indexOf(e.target)+delta;
  if(next<0)$('drawSearch').focus();else buttons[next]?.focus()
 };
 button($('shelfFoot'),'自定义图标…',()=>{closeShelf();editSign()});
 button($('shelfFoot'),'完整符号库…',()=>{closeShelf();openSymbols()});
 $('shelfFoot').append(el('span','','右键画法可收藏'));
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#drawShelf,#browseDraw'))closeShelf()},true);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('drawShelf').hidden&&oneShot&&!$('modal').open){e.preventDefault();e.stopImmediatePropagation();cancelStamp();return}
  if(e.key==='Escape'&&!$('drawShelf').hidden){e.preventDefault();e.stopImmediatePropagation();closeShelf();$('browseDraw').focus()}
 },true)
}

let oneShot=null;
function cancelStamp(){
 if(!oneShot)return false;
 oneShot=null;$('oneShot').hidden=true;syncDrawBar();overlay();return true
}
function armStamp(x){
 oneShot=symbolFor(x.id.slice(5));if(!oneShot)return;
 closeShelf();const b=$('oneShot');b.hidden=false;
 b.replaceChildren(signIcon(oneShot),el('span','','放置一次 · '+oneShot.name+'   ×'));
 b.title='放置后继续当前路径 · Esc 返回';syncDrawBar();overlay()
}
function stampPosition(p){
 if(!snapping||vertices.length<2)return p;
 const closed=tool==='polygon'||tool==='edge';
 const line=tool==='edge'&&smoothEdge&&!penEnabled()?soften(2,vertices,true):closed?penPath(vertices,true):pathPoints(vertices);
 return closestPath(p,[line],closed,10/view.s)?.p||p
}
function stampPreview(c){
 if(!cursor||!oneShot)return;
 const [x,y]=screen(...stampPosition(cursor));
 c.save();c.globalAlpha=.82;mapSign(c,false,null,x,y,oneShot,ink.size*.58,oneShot.color);c.restore()
}
function dropStamp(p){
 if(blocked('marker'))return;
 const s=oneShot;p=stampPosition(p);
 if(!validPath([p]))return;
 addObject({type:'marker',x:p[0],y:p[1],size:ink.size/view.s,icon:s.key,color:s.color,text:'',custom:true,stamp:true});
 cancelStamp();localOptions()
}
