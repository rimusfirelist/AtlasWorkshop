'use strict';
// Both the dock and the settings popover use this catalogue. Keep their scroll positions independent.
const brushViews=new Map();
function clearLibrary(){brushViews.clear()}
function brushGroups(){
 const mark=brushFamily==='mark',groups=[];
 const current=activeBrush(),active=tool==='eraser'?'':current.k==='biome'?biome:current.k==='marker'&&ink.stamp?ink.icon:current.preset||current.k;
 function group(name,items){
  if(items.length)groups.push({name,items})
 }
 const types=(name,keys)=>group(name,keys.split(' ').map(k=>({
  id:k,name:brushLabels[k]||presets[k]?.[0]||k,selected:k===active,run:()=>choosePreset(k)
 })));
 const ground=k=>({id:k,name:surfaceName(k),selected:k===active,run:()=>selectSurface(k),surface:annotation(k)||{style:k,color:biomes[k]}});
 const sign=s=>({id:s.key,name:s.name,selected:s.key===active,run:()=>chooseSign(s.key,s.color),sign:s});
 if(mark)group('我的标注',[...(doc.annotationBrushes||[]).map(b=>ground(b.id)),...(doc.symbols||[]).map(sign)]);
 const saved=readLocal(brushPref,[]).filter(a=>a.k!=='eraser'&&familyFor(a.k,a.preset)===brushFamily&&
  (a.k!=='biome'||surfaceKnown(a.biome))&&(a.k!=='marker'||symbolFor(a.ink.icon)));
 group('我的预设',saved.map(a=>({id:a.preset||a.k,name:a.name,record:a,run:()=>recallBrush(a),
  surface:a.k==='biome'?annotation(a.biome)||{style:a.biome,color:biomes[a.biome]}:null,sign:a.k==='marker'?symbolFor(a.ink.icon):null})));
 if(mark){
  group('群系纹理',Object.keys(biomes).map(ground));
  types('标注与文字','marker label pathText point');
  group('常用图例',['capital','city','village','port','station','peak'].map(symbolFor).filter(Boolean).map(sign));
  types('地表范围','forest shrub meadow sand rock glacier')
 }else{
  types('海陆与水系','land cut river lake');
  types('地形与政区','ridge region border elevate');
  types('交通','road rail route freeway arterial trail');
  types('勾边与矢量','edge recoast line polygon');
  types('用地','estate built industrial agri reservoir park')
 }
 return groups
}
function brushThumb(item){
 const canvas=el('canvas');canvas.width=236;canvas.height=54;canvas.setAttribute('aria-hidden','true');
 if(item.surface){surfacePreview(canvas,item.surface);return canvas}
 const c=canvas.getContext('2d'),k=item.id,spec=presets[k],l=spec?.[2]||{},a=item.record;
 c.fillStyle='#202225';c.fillRect(0,0,236,54);c.lineCap='round';c.lineJoin='round';
 if(item.sign){
  c.fillStyle='#ebe8de';c.fillRect(0,0,236,54);
  for(let x=32;x<235;x+=56)mapSign(c,false,null,x,27,item.sign,13,a?.ink.color||item.sign.color||'#234258')
 }else if(k==='land'){
  for(let i=0;i<24;i++)for(let j=0;j<6;j++){
   c.fillStyle=(i+j)%2?'#dbd8d2':'#f2f1ec';c.fillRect(i*10,j*10,10,10)
  }
 }else if(k==='ridge'){
  ridgeInk({pts:[[20,34],[77,24],[163,38],[216,22]],high:a?.ink.high||.8,steep:a?.ink.steep||.6,r:17,profile:a?.ink.profile||'middle'}).forEach((d,i)=>{
   c.strokeStyle=['#eedabc','#d4ba9d','#a88c71'][i];c.lineWidth=1.25-i*.32;c.stroke(new Path2D(d))
  })
 }else if(k==='marker'||k==='point'){
  for(let x=32;x<235;x+=56){c.beginPath();c.arc(x,27,8,0,Math.PI*2);c.fillStyle='#edbb82';c.fill();c.strokeStyle='#fff7eb';c.lineWidth=2;c.stroke()}
 }else if(k==='label'||k==='pathText'){
  c.fillStyle=a?.ink.color||'#ebebeb';c.textAlign='center';c.font='24px "Microsoft YaHei"';c.fillText(k==='label'?'山川  Aa':'山  脉  走  向',118,36)
 }else if(k==='river'){
  c.fillStyle=a?.river.colour||'#60b4e3';
  for(let x=0;x<202;x++){
   const t=x/202;c.beginPath();c.arc(16+x,26+Math.sin(t*8)*10,1+t*8,0,7);c.fill()
  }
 }else{
  const colors={cut:doc.sea,lake:'#70b6df',region:'#deac86',border:'#e1a8a8',elevate:'#b7b9b2',recoast:'#a9d5db'};
  const line=spec?.[1]==='line'||['border','edge','recoast'].includes(k);
  c.beginPath();c.moveTo(19,34);c.bezierCurveTo(90,-6,147,58,216,17);
  if(line&&l.stroke){c.lineWidth=11;c.strokeStyle=l.stroke;c.stroke()}
  if(k==='rail'||k==='route'||k==='border'||k==='trail')c.setLineDash([14,9]);
  c.lineWidth=line?5:clamp((a?.diam||32)*.65,5,27);c.strokeStyle=l.color||colors[k]||'#ece6d6';c.stroke()
 }
 return canvas
}
function mountLibrary(root,place){
 const key=place+brushFamily;
 if(!brushViews.has(key))brushViews.set(key,{query:'',scroll:0,folded:new Set()});
 const view=brushViews.get(key),groups=brushGroups();
 const actions=el('div','libraryActions'),search=el('input');
 search.type='search';search.placeholder='搜索画笔';search.setAttribute('aria-label','搜索画笔');search.value=view.query;
 actions.append(search);root.append(actions);
 const create=button(actions,'＋ 标注',()=>customBrushDialog());create.title='新建标注笔刷 · 自绘笔尖、纹理和颜色';
 create.dataset.newAnnotation='true';
 if(place==='panel')button(actions,'设置',toggleBrushSettings).title='画笔设置  F5';
 const list=el('div','brushLibrary');root.append(list);
 function draw(){
  list.replaceChildren();const q=view.query.trim().toLowerCase();
  for(const group of groups){
   const items=group.items.filter(o=>!q||[group.name,o.name,o.id].join(' ').toLowerCase().includes(q));
   if(!items.length)continue;
   const folded=!q&&view.folded.has(group.name);
   const section=el('div','brushFolder');list.append(section);
   const heading=button(section,'',()=>{
    if(q)return;
    if(folded)view.folded.delete(group.name);else view.folded.add(group.name);
    draw()
   },'brushFolderTitle');
   heading.append(el('span','',folded?'▸':'▾'),el('i'),el('b','',group.name),el('small','',String(items.length)));
   heading.setAttribute('aria-expanded',String(!folded));if(folded)continue;
   const grid=el('div','brushTiles');section.append(grid);
   for(const item of items){
    const tile=el('div','brushTile');grid.append(tile);
    const b=button(tile,'',item.run,item.selected?'on':'');b.dataset.brush=item.id;b.title=item.name;
    b.setAttribute('aria-label',item.name);b.setAttribute('aria-pressed',String(!!item.selected));
    b.append(brushThumb(item),el('span','',item.name));
    if(item.surface?.id){
     const edit=button(tile,'…',()=>manageAnnotation(item.surface),'tipEdit');edit.title='编辑、复制或移除「'+item.name+'」';
     b.oncontextmenu=e=>{e.stopPropagation();e.preventDefault();manageAnnotation(item.surface)}
    }
   }
  }
  if(!list.childElementCount)list.append(el('p','','没有匹配的笔刷'));
  list.scrollTop=view.scroll
 }
 search.oninput=()=>{view.query=search.value;view.scroll=0;draw()};
 search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();list.querySelector('[data-brush]')?.click()}};
 list.onscroll=()=>{if(list.isConnected)view.scroll=list.scrollTop};draw()
}
panelBuilders.inkPanel=p=>{
 const tabs=el('div','brushTabs');p.append(tabs);
 for(const [k,name] of Object.entries(paletteKinds))button(tabs,name,()=>useBrush(k),k===brushFamily&&tool!=='eraser'?'on':'');
 mountLibrary(p,'panel');appendRecent(p)
}
