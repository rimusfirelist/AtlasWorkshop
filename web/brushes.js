
'use strict';
const paletteKinds={geo:'地理笔刷',mark:'标注笔刷'};
const brushLabels={land:'陆地',cut:'海洋',river:'河流',lake:'湖泊',ridge:'山脉',region:'政区',border:'界线',recoast:'重画海岸',elevate:'高程',edge:'勾边',biome:'群系',marker:'符号',label:'文字',pathText:'沿线排字'};
const eraseKinds={relief:'降低高程',land:'陆地 → 海洋',region:'当前政区',water:'水系 · 河湖',river:'河流',lake:'湖泊与水库',ridge:'山脉',border:'当前界线',biome:'当前群系',cover:'全部地表',vector:'指定矢量图层',marker:'当前符号',label:'文字与沿线排字'};
const areaTools=['land','cut','lake','region','biome','eraser'];
const tips=Object.fromEntries(areaTools.map(k=>[k,'free']));
const tipModes={free:'笔涂',straight:'逐点围合',bezier:'贝塞尔围合',fill:'区域填充'};
const areaOutline=(k=tool)=>['straight','bezier'].includes(tips[k]);
const freeVector=(k=tool)=>['line','polygon'].includes(k)&&penModes[k]==='free';
tools.eraser=['橡皮','E',tools.cut[2],'按所选范围擦除'];
tools.cut=['海洋','','M2 8Q5 5 9 8T16 8Q19 5 22 8M2 15Q5 12 9 15T16 15Q19 12 22 15','将陆地改为海洋'];
brushSize.eraser=26;
let heldTool=null,brushFamily,lastBrush,eraseTarget,eraseLayer,recentInks=[];
function resetBrushSession(){
 clearTimeout(heldTool?.timer);heldTool=null;recentInks=[];
 vertices=[];undoPoints=[];gesture=null;oneShot=null;activeVector='';
 brushFamily='geo';lastBrush={geo:{k:'land'},mark:{k:'biome'}};eraseTarget='land';eraseLayer='';
 for(const k of areaTools)tips[k]='free'
}
resetBrushSession();
function isBrush(k=tool){return Object.hasOwn(brushLabels,k)||Object.hasOwn(vectorKinds,k)}
function familyFor(k,preset){
 return ['biome','marker','label','pathText','point'].includes(k)||coverPresets.has(preset)?'mark':'geo'
}
function rememberBrush(){
 if(!isBrush())return;
 brushFamily=familyFor(tool,drawPreset);
 lastBrush[brushFamily]={k:tool,preset:drawPreset,op:$('operation').selectedIndex,layer:Object.hasOwn(vectorKinds,tool)?activeVector:''}
}
function activeBrush(){return lastBrush[brushFamily]}
function useBrush(which=brushFamily){
 if(gesture||vertices.length&&!['measure','acreage'].includes(tool))return toast('请先完成当前路径');
 const b=lastBrush[which];
 if(b.layer)activeVector=b.layer;
 const ok=chooseTool(b.k,b.preset);
 if(ok&&b.k==='edge'&&b.op>=0){$('operation').selectedIndex=b.op;localOptions()}
 return ok
}
function suggestedErase(){
 const b=activeBrush();
 if(Object.hasOwn(vectorKinds,b.k))return 'vector';
 if(b.k==='edge')return ['land','land','lake','region','region','cover','cover'][b.op]||'land';
 return ({cut:'land',edge:'land',recoast:'land',pathText:'label',elevate:'relief'})[b.k]||b.k
}
function useEraser(target){
 if(gesture||vertices.length&&!['measure','acreage'].includes(tool))return toast('请先完成当前路径');
 if(target||tool!=='eraser'){
  eraseTarget=target||suggestedErase();
  if(target)brushFamily=['biome','cover','marker','label'].includes(target)?'mark':'geo';
  if(eraseTarget==='vector')eraseLayer=activeBrush().layer||''
 }
 return chooseTool('eraser')
}
function setEraseTarget(x){
 eraseTarget=x;
 if(x==='vector'&&!layerBy(eraseLayer))eraseLayer=activeVector;
 brushFamily=x==='vector'?familyFor(layerBy(eraseLayer)?.kind,layerBy(eraseLayer)?.preset):['biome','cover','marker','label'].includes(x)?'mark':'geo';
 localOptions();properties()
}
function brushTargetLabel(){
 const b=activeBrush(),erase=tool==='eraser',k=erase?eraseTarget:b.k;
 if(k==='biome')return biome;
 if(k==='region')return reg(regionId)?.name||'政区';
 if(k==='marker')return iconNames()[ink.icon]||symbolFor(ink.icon)?.name||'符号';
 if(k==='border')return ink.style;
 if(erase)return k==='vector'?layerBy(eraseLayer)?.name||'矢量图层':eraseKinds[k];
 return layerBy(b.layer)?.name||brushLabels[k]||presets[b.preset]?.[0]||vectorKinds[k]
}
function eraseShape(mask,target){
 if(!mask.length)return;
 if(target==='vector'&&tool==='eraser'&&!eraseLayer)return toast('请先指定要擦除的矢量图层');
 if(target==='relief')return toast('降低高程需要使用笔涂模式');
 if(target==='land')return applyShape('cut',mask);
 if(target==='region')return territory(mask,true);
 if(localOnly())mask=bool(mask,reg(scope).rings,'keep');
 if(!mask.length)return rangeWarning();
 const layers=new Map(doc.layers.map(l=>[l.id,l]));
 const match=f=>{
  if(target==='water')return f.type==='river'||coverageOf(f,layers)==='water';
  if(target==='lake')return coverageOf(f,layers)==='water';
  if(target==='cover')return coverageOf(f,layers)==='cover';
  if(target==='vector')return f.type==='vector'&&f.layerId===(tool==='eraser'?eraseLayer:activeBrush().layer);
  if(target==='biome')return f.type==='pattern'&&f.style===biome;
  if(target==='border')return f.type==='border'&&(f.role||'国界')===ink.style;
  if(target==='marker')return f.type==='marker'&&f.icon===ink.icon;
  return f.type===target
 };
 const features=doc.features.flatMap(f=>{
  const l=layers.get(keyOf(f));
  if(!l?.visible||l.locked||f.hide||f.locked||scope&&f.worldOnly)return [f];
  if(target==='label'&&f.letter?.mode==='path'&&pathGlyphs(f,view.s).some(g=>contains(mask,[g.x,g.y]))){
   const copy={...f};delete copy.letter;return [copy]
  }
  if(!match(f))return [f];
  if(f.rings){
   if(!overlappingArea(f.rings,mask))return [f];
   const rings=bool(f.rings,mask,'cut');return rings.length?[{...f,rings}]:[]
  }
  if(f.pts)return f.pts.length===1?contains(mask,f.pts[0])?[]:[f]:splitRiver(f,mask);
  if(f.path)return [f];
  return Number.isFinite(f.x)&&contains(mask,[f.x,f.y])?[]:[f]
 });
 if(features.length!==doc.features.length||features.some((f,i)=>f!==doc.features[i]))change({features},'擦除 · '+eraseKinds[target],'')
}
function commitArea(mask){
 if(tool==='eraser')return eraseShape(mask,eraseTarget);
 applyShape(tool==='region'&&$('operation').selectedIndex?'subtract':tool,mask)
}
function fillAt(p){
 if(localOnly()&&!inRegion(p))return rangeWarning();
 if(!contains(doc.rings,p))return toast('请点选封闭的陆地区域');
 const lake=doc.features.find(f=>!f.hide&&f.type==='lake'&&layerBy('lake')?.visible&&contains(f.rings,p));
 const r=layerBy('region')?.visible&&currentRegions().find(r=>contains(r.rings,p));
 const base=tool==='land'&&lake?lake.rings:r?.rings||reg(scope)?.rings||doc.rings;
 const ring=base.filter(a=>contains([a],p)).sort((a,b)=>Math.abs(area([a]))-Math.abs(area([b])))[0];
 if(!ring)return toast('没有可填充的范围');
 commitArea(bool(base,[ring],'keep'))
}
function sampleBrush(p,preview=false){
 const message=s=>preview?s:toast(s);
 if(tool==='elevate'||tool==='eraser'&&eraseTarget==='relief'){
  const z=doc.dem?.z[cellAt(doc.dem,p)];
  if(z==null)return message('这里没有有效高程');
  if(preview)return '定高 · '+nice(z)+' m';
  terrainUI.mode='flat';terrainUI.flat=z;chooseTool('elevate');return toast('已取高程 · '+nice(z)+' m')
 }
 if(vertices.length||localOnly()&&!inRegion(p))return message('请在当前编辑范围内、完成路径后取样');
 const erase=tool==='eraser',mark=brushFamily==='mark';
 const district=()=>layerBy('region')?.visible&&currentRegions().find(o=>contains(o.rings,p));
 const region=(!mark&&((erase?eraseTarget:tool)==='region'))&&district();
 const hits=[],tol=6/view.s,groups=groupsFor(doc.features);
 if(!region)for(const l of doc.layers){
  if(!l.visible)continue;
  const list=groups.get(l.id)||[];
  for(let i=list.length-1;i>=0;i--){
   const f=list[i],k=f.type==='vector'?l.kind:f.type==='pattern'?'biome':f.type;
   if(f.hide||scope&&f.worldOnly||!isBrush(k)||familyFor(k,l.preset)!==brushFamily)continue;
   if(f.rings?!contains(f.rings,p):!objectHit(f,p,Math.max(tol,f.r||0,(f.width||0)/2)))continue;
   hits.push({k,f,l})
  }
 }
 const hit=hits.find(h=>!h.f.rings)||hits[0];
 if(mark&&!hit)return message('这里没有可取的标注或群系');
 const k=region?'region':hit?.k||(contains(doc.rings,p)?'land':'cut');
 const f=hit?.f,l=hit?.l;
 if(preview){
  const name=region?.name||(f?.type==='vector'?l.name:k==='biome'?f.style:k==='marker'?symbolFor(f.icon)?.name:k==='border'?f.role:null);
  return (erase?'擦除目标':mark?'标注':'地理')+' · '+(name||brushLabels[k])+(l?.locked?'（已锁定）':'')
 }
 if(k==='biome'){
  if(!Object.hasOwn(biomes,f.style))return toast('无法取样该纹理');
  biome=f.style
 }else if(k==='region')regionId=region.id;
 else if(k==='marker'||k==='label'){
  if(k==='marker'){ink.icon=f.icon;ink.stamp=true}
  if(f.color)ink.color=f.color;
  if(f.size)ink.size=clamp(f.size*view.s,6,120)
 }else if(k==='river'){
  if(f.color)riverInk.colour=f.color;
  riverInk.profile=Object.hasOwn(riverModes,f.widthMode)?f.widthMode:'flow';
  riverInk.head=clamp(Math.round((f.flowHead??.22)*100),1,100);
  brushSize.river=clamp(Math.round((f.radii?.at(-1)*2||f.width||3)*view.s),1,220);
  if(riverInk.profile==='pressure')pathModes.river='free'
 }else if(k==='ridge'){
  for(const key of ['steep','side','profile'])if(f[key]!=null)ink[key]=f[key];
  if(f.high?.length)ink.high=f.high.reduce((n,v)=>Math.max(n,v),.05);else if(Number.isFinite(f.high))ink.high=f.high;
  if(f.r)brushSize.ridge=clamp(Math.round(2*f.r*view.s),1,220)
 }else if(k==='border'){
  ink.style=f.role||'国界';if(f.width)brushSize.border=clamp(f.width*view.s,1,220)
 }
 const vector=f?.type==='vector';
 if(vector&&l.locked&&!erase)return toast('请先解锁目标图层');
 if(vector)activeVector=l.id;
 const preset=vector&&Object.hasOwn(presets,l.preset)?l.preset:'';
 if(erase){
  eraseTarget=vector?'vector':k==='cut'?'land':k;if(vector)eraseLayer=l.id;
  localOptions();properties()
 }else chooseTool(k,preset);
 toast('已吸取 · '+brushTargetLabel())
}

// Keep the exact previous brush (including its layer and editable control points) across a spring-loaded key.
function toolState(){
 return {tool,drawPreset,activeVector,brushFamily,lastBrush:{...lastBrush},eraseTarget,eraseLayer,
  selected,selection:[...selection],selectedNode,layer,regionId,op:$('operation').selectedIndex,
  vertices,undoPoints,measureFixed,oneShot,ink:{...ink},biome,river:{...riverInk},edge:smoothEdge}
}
function restoreTool(s){
 vertices=[];undoPoints=[];oneShot=null;
 regionId=reg(s.regionId)?.id||scope;activeVector=s.activeVector;
 ink=s.ink;biome=s.biome;smoothEdge=s.edge;Object.assign(riverInk,s.river);
 eraseTarget=s.eraseTarget;eraseLayer=s.eraseLayer;brushFamily=s.brushFamily;lastBrush=s.lastBrush;
 chooseTool(s.tool,s.drawPreset);
 if(s.op>=0)$('operation').selectedIndex=s.op;
 selected=reg(s.selected)||feature(s.selected)?s.selected:'';
 layer=s.layer;selectedNode=s.selectedNode;selection.clear();for(const key of s.selection)selection.add(key);
 vertices=s.vertices;undoPoints=s.undoPoints;measureFixed=s.measureFixed;oneShot=s.oneShot;$('oneShot').hidden=!oneShot;
 localOptions();refresh();overlay()
}
function endTemporary(force=false){
 const h=heldTool;if(!h)return;
 clearTimeout(h.timer);
 if(gesture&&!force){h.wait=true;return}
 heldTool=null;
 if(!h.switched)return;
 if(!force&&!h.wait&&performance.now()-h.time<230)return;
 if(vertices.length&&tool!==h.state.tool&&!['measure','acreage'].includes(tool)){
  if(!h.state.vertices.length){toast('保留当前路径 · 完成后可切换工具');return}
  toast('已回到原路径')
 }
 restoreTool(h.state)
}
function toolKey(e,k){
 if(e.repeat||gesture||e.altKey||e.metaKey||e.ctrlKey||heldTool)return;
 const state=toolState(),h={draft:pendingPath(),code:e.code||e.key.toLowerCase(),state,time:performance.now(),switched:false};
 const run=()=>{
  if(gesture||heldTool!==h)return;
  if(vertices.length||undoPoints.length){
   if(!['eraser','pan','select','land','dry','width','warp','biome','lake','river','ridge'].includes(k))return;
   vertices=[];undoPoints=[];oneShot=null;$('oneShot').hidden=true
  }
  h.switched=true;
  if(k==='land')useBrush();
  else if(k==='eraser')useEraser();
  else choosePreset(k)
 };
 heldTool=h;
 if(vertices.length||undoPoints.length)h.timer=setTimeout(run,230);else run()
}
function eraserOptions(bar){
 dropdown(bar,eraseKinds,eraseTarget,x=>{
  setEraseTarget(x)
 },'擦除范围');
 if(eraseTarget==='vector'){
  const layers=doc.layers.filter(l=>l.kind);
  if(!layers.some(l=>l.id===eraseLayer))eraseLayer='';
  dropdown(bar,{'':'选择目标图层',...Object.fromEntries(layers.map(l=>[l.id,l.name]))},eraseLayer,v=>{eraseLayer=v;setEraseTarget('vector')},'要擦除的图层')
 }
 if(eraseTarget==='biome')dropdown(bar,biomeNames,biome,v=>{biome=v;syncBrush()},'只擦当前群系');
 if(eraseTarget==='border')dropdown(bar,{'国界':'国界','停火线':'停火线','长城':'长城'},ink.style,v=>{ink.style=v;syncBrush()},'界线类型');
 if(eraseTarget==='marker')dropdown(bar,iconNames(),ink.icon,v=>{ink.icon=v;syncBrush()},'符号种类')
}
function tipOptions(k=tool){
 if(k==='eraser'&&eraseTarget==='relief')return null;
 if(tips[k])return k==='biome'||k==='region'||k==='land'||k==='lake'?tipModes:{free:'笔涂',straight:'逐点围合',bezier:'贝塞尔围合'};
 if(pathModes[k])return pathChoices;
 if(penModes[k])return k==='edge'?{straight:'逐点勾边',bezier:'贝塞尔钢笔'}:{straight:'折线',bezier:'贝塞尔钢笔',free:'手绘'};
 return null
}
function setTip(v){
 if(vertices.length&&['free','fill'].includes(v)){toast('请先完成当前路径');localOptions();return}
 if(pathModes[tool])return setPathMode(tool,v);
 if(penModes[tool])penModes[tool]=v;else tips[tool]=v;
 if(vertices.length)notePath();localOptions();overlay()
}
function activeTip(){return tips[tool]||penModes[tool]||pathModes[tool]}
function brushOptions(bar){
 if(tool==='eraser'){
  if(eraseTarget==='relief')tips.eraser='free';
  eraserOptions(bar)
 }
 const opts=tipOptions();
 if(opts)dropdown(bar,opts,activeTip(),setTip,'绘制方式');
 if(tips[tool]){
  for(const n of document.querySelectorAll('.brush'))n.hidden=tips[tool]!=='free'
 }
 if(tool==='edge')$('curved').hidden=penEnabled()
}
function syncBrush(){
 if(!$('paintBrush'))return;
 rememberBrush();
 const erase=tool==='eraser',paint=isBrush();
 if(!erase&&!paint)$('brushSettings').hidden=true;
 for(const [k,on] of [['paintBrush',paint],['paintErase',erase],['geoBrush',brushFamily==='geo'],['markBrush',brushFamily==='mark']]){
  const b=$(k);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))
 }
 $('brushTitle').textContent=(erase?'擦除 · ':'')+brushTargetLabel();
 $('brushChip').style.background=brushColour();
 $('brushHead').classList.toggle('erasing',erase);
 const mode=activeTip();
 if(paint||erase)$('hint').textContent=(erase?'只擦 '+brushTargetLabel():paletteKinds[brushFamily]+' · '+brushTargetLabel())+'  ·  Alt 取样  ·  '+(mode==='fill'?'单击面内填充':penEnabled()?'拖动手柄 · Enter 完成':areaOutline()||byPoints()?'逐点落笔 · Enter 完成':'按住快捷键临时切换');
 if(!$('brushSettings').hidden)paintSettings();
 if(paneNodes.inkPanel&&!$('inkPanel').hidden)updateSpecialPanel('inkPanel')
}
function brushColour(){
 const b=activeBrush(),k=b.k;
 if(tool==='eraser')return '#e09992';
 return ({land:doc.land,cut:doc.sea,river:riverInk.colour,lake:'#70b6df',region:reg(regionId)?.color,biome:biomes[biome],marker:ink.color,label:ink.color,ridge:'#957a61',border:'#a04862'})[k]||layerBy(b.layer)?.color||presets[b.preset]?.[2]?.color||'#adb7c9'
}
function strokePreview(root){
 const canvas=el('canvas','strokePreview');canvas.width=600;canvas.height=108;root.append(canvas);
 const c=canvas.getContext('2d');c.scale(2,2);c.fillStyle='#202326';c.fillRect(0,0,300,54);
 c.strokeStyle=c.fillStyle=brushColour();c.lineCap='round';
 if(tool==='ridge'){
  const r=clamp(brushSize.ridge/2,4,20);
  const paths=ridgeInk({r,pts:[[24,32],[89,24],[161,36],[225,23],[276,29]],high:ink.high,steep:ink.steep,side:ink.side,profile:ink.profile||ink.rise});
  for(const [i,d] of paths.entries()){
   c.strokeStyle=['#f1dac0','#cba885','#a0836b'][i];c.lineWidth=Math.max(.42,[.75,.55,.35][i]*r/13);c.stroke(new Path2D(d))
  }
  return
 }
 if(tool==='line'){
  const l=layerBy(activeVector)||presets[drawPreset]?.[2]||{};
  c.beginPath();c.moveTo(21,35);c.bezierCurveTo(88,0,195,56,279,17);
  const w=clamp(l.width||2,1,17);
  if(l.stroke){c.strokeStyle=l.stroke;c.lineWidth=w+3;c.stroke()}
  if(l.style==='route'||l.style==='rail')c.setLineDash([9,6]);
  c.strokeStyle=l.color||'#ddd';c.lineWidth=w;c.stroke();return
 }
 if(tool==='label'||tool==='pathText'){
  c.font=Math.min(34,ink.size)+'px Microsoft YaHei';c.textAlign='center';c.fillText('山川 · 河流  Atlas',150,34);return
 }
 if(tool==='marker'&&symbolFor(ink.icon)){const s=symbolFor(ink.icon);for(let i=0;i<6;i++)mapSign(c,false,null,30+i*48,27,s,11,ink.color);return}
 for(let i=0;i<254;i++){
  const t=i/254,x=22+i,y=27+Math.sin(t*6.28)*9;
  const gain=tool==='river'&&riverInk.profile==='flow'?riverInk.head/100+(1-riverInk.head/100)*t:
   tablet.enabled&&!(tool==='river'&&riverInk.profile==='flat')?tablet.low+(1-tablet.low)*Math.pow(Math.sin(t*Math.PI),tablet.gamma):1;
  c.beginPath();c.arc(x,y,Math.max(1,Math.min(14,(brushSize[tool]||9)*.4)*gain),0,Math.PI*2);c.fill()
 }
}
function paintSettings(){
 const box=$('brushSettings');const rail=$('rail').getBoundingClientRect();
 box.style.setProperty('--brushLeft',rail.right+'px');box.style.setProperty('--brushTop',rail.top+'px');
 const scroll=box.scrollTop;box.replaceChildren();
 const header=el('div','brushRow');box.append(header);header.append(el('strong','','笔刷设置'),el('span','space'));
 button(header,'×',()=>box.hidden=true).title='收起笔刷设置';
 const tabs=el('div','brushTabs');box.append(tabs);
 for(const [k,label] of Object.entries(paletteKinds))button(tabs,label,()=>useBrush(k),tool!=='eraser'&&brushFamily===k?'on':'');
 button(tabs,'橡皮',()=>useEraser(),tool==='eraser'?'on':'');
 presetControls(box);
 const preview=el('div');box.append(preview);strokePreview(preview);
 const refreshTip=()=>{preview.replaceChildren();strokePreview(preview)};
 if(tool!=='eraser'){
  const palette=el('div','brushGrid');box.append(palette);
  for(const k of brushFamily==='geo'?['land','cut','river','lake','ridge','region','road','rail','route','border','recoast','elevate','edge','line','polygon']:['biome','marker','label','pathText','point','forest','shrub','meadow','sand','rock','glacier']){
   const b=button(palette,brushLabels[k]||presets[k][0],()=>choosePreset(k),(drawPreset||tool)===k?'on':'');b.prepend(svgIcon(k))
  }
  if(tool==='biome')field(box,'群系',biome,'select',v=>{biome=v;localOptions()},biomeNames);
  if(tool==='marker')button(box,'选择符号…',()=>{box.hidden=true;openSymbols()})
 }else{
  const targets=el('div','eraseChoices');box.append(targets);eraserOptions(targets)
 }
 const info=el('div','brushInfo');box.append(info);info.append(el('b','',brushTargetLabel()),el('span','','Alt 取样'));
 if(tipOptions())field(box,'绘制方式',activeTip(),'select',setTip,tipOptions());
 if(brushSize[tool]&&(!tips[tool]||tips[tool]==='free')){
  const size=field(box,'直径 / px',brushSize[tool],'range',null,{min:1,max:220,step:1});
  size.addEventListener('input',()=>{$('diam').value=size.value;$('diam').oninput();refreshTip()});
  const sm=field(box,'平滑 / %',Math.round(tablet.stabilize*100),'range',savePrefs,{min:0,max:90,step:1});
  sm.addEventListener('input',()=>{$('smooth').value=sm.value;$('smooth').oninput()});
  field(box,'笔压',tablet.enabled,'checkbox',v=>{tablet.enabled=v;savePrefs();settings();refreshTip()});
  field(box,'最细比例',tablet.low,'range',v=>{tablet.low=v;savePrefs();refreshTip()},{min:.03,max:1,step:.01})
 }
 if(tool==='region'||tool==='eraser'&&eraseTarget==='region'){
  field(box,'目标政区',regionId,'select',v=>{if(v)highlight(reg(v));else{regionId=selected=scope;refresh()}},{'':'选择政区',...Object.fromEntries(currentRegions().map(o=>[o.id,o.name]))})
 }
 if(tool==='border')field(box,'界线类型',ink.style,'select',v=>{ink.style=v;$('operation').value=v;syncBrush()},{国界:'国界',停火线:'停火线',长城:'长城'});
 if(tool==='edge')field(box,'勾边范围',$('operation').selectedIndex,'select',v=>{$('operation').selectedIndex=+v;localOptions()},Array.from($('operation').options,o=>o.text));
 if(tool==='elevate')terrainControls(box);
 if(tool==='marker'||tool==='label'){
  field(box,'标注颜色',ink.color,'color',v=>{ink.color=v;localOptions()});
  field(box,'字号 px',ink.size,'number',v=>{ink.size=v;localOptions()},{min:6,max:120})
 }
 if(tool==='ridge')ridgeParams(box,ink,(k,v)=>{ink[k]=v;localOptions()});
 if(tool==='river'){
  field(box,'河道颜色',riverInk.colour,'color',v=>{riverInk.colour=v;localOptions()});
  field(box,'河宽模式',riverInk.profile,'select',v=>{riverInk.profile=v;if(v==='pressure')pathModes.river='free';localOptions()},riverModes);
  if(riverInk.profile==='flow')field(box,'源头宽度 %',riverInk.head,'number',v=>{riverInk.head=v;localOptions()},{min:1,max:100})
 }
 note(box,tool==='eraser'?'按范围擦除，锁定或隐藏的对象会保留。松开长按的 E 可回到原笔刷。':brushFamily==='geo'?'陆地与海洋互换。同级政区自动改隶。交通线、河流与山脉可穿越面。':'群系互相覆盖并避开湖面。符号、文字和矢量点保留为独立对象。');
 button(box,'全部画法与符号…',()=>{box.hidden=true;openShelf(brushFamily==='geo'?'hydro':'signs')});
 box.scrollTop=scroll
}
function toggleBrushSettings(){
 const box=$('brushSettings');if(!box.hidden){box.hidden=true;return}
 if(!isBrush()&&tool!=='eraser')useBrush();
 closeShelf();box.hidden=false;paintSettings()
}
function bootBrushes(){
 bootSampler();
 const head=$('brushHead'),row=el('div','brushRow');head.append(row);
 for(const [id,label,k,fn,key] of [['paintBrush','笔刷','land',()=>useBrush(),'B'],['paintErase','橡皮','eraser',()=>useEraser(),'E']]){
  const b=button(row,label,fn);b.id=id;b.title=label+'  '+key;b.dataset.tip='轻按切换 · 按住临时使用 · 右键调笔刷设置';b.prepend(svgIcon(k));
  b.oncontextmenu=e=>{e.preventDefault();fn();toggleBrushSettings()}
 }
 const open=button(head,'',toggleBrushSettings);open.id='brushGear';open.title='笔刷设置  F5';
 const chip=el('i'),title=el('span');chip.id='brushChip';title.id='brushTitle';open.append(chip,title,el('b','','☷'));
 const tabs=el('div','brushRow');head.append(tabs);
 for(const [which,s] of [['geo','地理'],['mark','标注']]){
  const b=button(tabs,s,()=>useBrush(which));b.id=which+'Brush';b.title=paletteKinds[which];b.dataset.tip='恢复上次使用的'+paletteKinds[which]
 }
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#brushSettings,#brushHead'))$('brushSettings').hidden=true},true);
 document.addEventListener('keydown',e=>{
  if($('modal').open)return;
  if(e.key==='Escape'&&!$('brushSettings').hidden){$('brushSettings').hidden=true;e.preventDefault();e.stopImmediatePropagation()}
  if(e.key==='F5'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)toggleBrushSettings()}
 },true);
 window.addEventListener('keyup',e=>{if(heldTool&&heldTool.code===(e.code||e.key.toLowerCase()))endTemporary()});
 window.addEventListener('blur',()=>endTemporary(true));
 for(const name of ['pointerup','pointercancel'])hud.addEventListener(name,()=>{if(heldTool?.wait)endTemporary(true)})
}

function bootSampler(){
 const bubble=el('div','sampleTip');bubble.hidden=true;document.body.append(bubble);
 let mouse=null,alt=false,frame=0;
 function update(){
  if(!alt||gesture||!mouse||!isBrush()&&tool!=='eraser'||space){
   bubble.hidden=true;return
  }
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;
   if(!alt||gesture||!mouse)return;
   bubble.textContent=sampleBrush(sample(mouse),true);
   bubble.hidden=false;
   bubble.style.left=Math.min(innerWidth-bubble.offsetWidth-5,mouse.clientX+16)+'px';
   bubble.style.top=Math.min(innerHeight-bubble.offsetHeight-5,mouse.clientY+22)+'px'
  })
 }
 hud.addEventListener('pointermove',e=>{mouse=e;alt=e.altKey;update()});
 hud.addEventListener('pointerleave',()=>{mouse=null;update()});
 window.addEventListener('keydown',e=>{if(e.key==='Alt'&&mouse){alt=true;update()}});
 window.addEventListener('keyup',e=>{if(e.key==='Alt'){alt=false;update()}});
 window.addEventListener('blur',()=>{alt=false;mouse=null;update()})
}

// Brush presets stay on this computer. No feature IDs, drawing paths or tablet driver choices.
const brushPref='atelier.brushes.v1';
function brushRecord(name){
 const {enabled,low,stabilize,gamma}=tablet;
 const {high,steep,side,profile,rise,style,snap,icon,size,color,stamp}=ink;
 return {name,k:tool,preset:drawPreset,mode:activeTip(),diam:brushSize[tool],biome,eraseTarget,
  op:$('operation').selectedIndex,river:{...riverInk},ink:{high,steep,side,profile,rise,style,snap,icon,size,color,stamp},
  tablet:{enabled,low,stabilize,gamma},terrain:{mode:terrainUI.mode,strength:terrainUI.strength,flat:terrainUI.flat}}
}
function recallBrush(a){
 if(gesture||vertices.length)return toast('请先完成当前笔画');
 const k=a.k;
 if(k!=='eraser'&&!isBrush(k)||a.preset&&presets[a.preset]?.[1]!==k)return toast('该笔刷预设不可用');
 if((k==='marker'||k==='eraser'&&a.eraseTarget==='marker')&&!symbolFor(a.ink.icon))return toast('请先在此地图导入对应符号');
 if(k==='biome'||k==='eraser'&&a.eraseTarget==='biome')biome=a.biome;
 if(k==='river')Object.assign(riverInk,a.river);
 if(k==='elevate')Object.assign(terrainUI,a.terrain);
 const keys=k==='ridge'?['high','steep','side','profile','rise']:k==='marker'||k==='eraser'&&a.eraseTarget==='marker'?['icon','stamp','color','size']:k==='label'?['color','size']:k==='river'?['snap']:['style'];
 for(const n of keys)ink[n]=a.ink[n];
 if(brushSize[k])brushSize[k]=clamp(a.diam,1,220);
 Object.assign(tablet,a.tablet);savePrefs();
 if(k==='eraser')eraseTarget=a.eraseTarget;
 if(a.mode&&Object.hasOwn(tipOptions(k)||{},a.mode)){
  const modes=tips[k]?tips:pathModes[k]?pathModes:penModes;modes[k]=a.mode
 }
 chooseTool(k,a.preset);
 if(k==='eraser')setEraseTarget(a.eraseTarget);
 if(k==='edge'&&a.op>=0)$('operation').selectedIndex=a.op;
 localOptions();settings();toast('已载入 · '+a.name)
}
function presetControls(box){
 const list=readLocal(brushPref,[]);
 const row=el('div','brushRow savedBrushes');box.append(row);
 const select=dropdown(row,{'':'我的笔刷预设',...Object.fromEntries(list.map((v,i)=>['b'+i,v.name]))},'',v=>{
  if(v)recallBrush(list[+v.slice(1)])
 },'我的笔刷预设');
 button(row,'＋ 保存',()=>{
  const preset=brushRecord('');
  modal('保存笔刷预设',root=>{
   const name=field(root,'名称',brushTargetLabel()+(preset.diam?' · '+preset.diam+' px':''),'text',null,{maxLength:40});
   note(root,'仅保存在本机。包含笔径、画法、压感和对应样式。使用当前地图的政区与目标图层。');
   return ()=>{
    preset.name=name.value.trim();
    if(!preset.name)throw Error('请输入名称');
    if(list.some(v=>v.name===preset.name))throw Error('已有同名预设，请换个名称');
    putLocal(brushPref,[preset,...list]);box.hidden=false;paintSettings()
   }
  },'保存')
 }).id='saveBrush';
 if(list.length)button(row,'管理',()=>modal('管理本机笔刷预设',root=>{
  const remaining=list.slice();
  for(const a of list){
   const line=el('div','brushRow');root.append(line);line.append(el('span','',a.name),el('span','space'));
   button(line,'移除',()=>{line.remove();remaining.splice(remaining.indexOf(a),1)})
  }
  return ()=>{putLocal(brushPref,remaining);box.hidden=false;paintSettings()}
 },'应用'));
 select.disabled=!list.length
}

// A categorical wheel for map attributes. The recent row is scoped to the open map.
const inkWheels={
 geo:[['land','陆地','#eee2c6'],['ridge','山脉','#d6926b'],['road','道路','#f4c66c'],['rail','铁路','#b9b2a8'],['border','界线','#da9197'],['region','政区','#bb9fdb'],['route','航路','#829fe3'],['cut','海洋','#90cae9'],['river','河流','#65a6d9'],['lake','湖泊','#71cece']],
 mark:[...Object.keys(biomes).map(k=>[k,k,biomes[k]]),['marker','符号','#d48580'],['label','文字','#b8a1d4'],['point','地点','#e6b179']]
};
function recordInk(title){
 if(title==='新建政区'||title==='修改属性'&&tool!=='biome')return;
 if(!/^(添加陆地|切去陆地|回填湖面|划入政区|新建|修改属性|雕刻|重画海岸)/.test(title))return;
 const a=brushRecord(brushTargetLabel()),key=[tool,drawPreset,a.name,a.diam,a.mode,brushColour()].join('/');
 recentInks=[{a,key,color:brushColour(),target:activeVector,district:regionId},...recentInks.filter(o=>o.key!==key)].slice(0,8)
}
function fromHistory(item){
 if(gesture||vertices.length)return toast('请先完成当前路径');
 const {a,target,district}=item;
 if(a.k==='region'&&district){
  const r=reg(district);
  if(!r||r.parent!==scope||protectedRegion(r))return toast('该政区不在当前可编辑层级');
  regionId=district
 }
 if(Object.hasOwn(vectorKinds,a.k)&&target){
  const l=layerBy(target);if(!l||!l.visible||l.locked)return toast('该图层当前不可用');
  activeVector=target
 }
 recallBrush(a)
}
panelBuilders.inkPanel=p=>{
 const tabs=el('div','brushTabs');p.append(tabs);
 for(const [k,name] of Object.entries(paletteKinds))button(tabs,name,()=>useBrush(k),k===brushFamily&&tool!=='eraser'?'on':'');
 const wheel=el('div','inkWheel');p.append(wheel);
 const current=activeBrush(),value=tool==='eraser'?'':current.k==='biome'?biome:current.preset||current.k;
 const center=button(wheel,'',toggleBrushSettings,'wheelCenter');
 const chip=el('i');chip.style.background=brushColour();center.append(chip,el('strong','',brushTargetLabel()),el('small','','设置 · F5'));
 center.title='调整画法、笔径和笔压 · F5';
 const nameSpace='http://www.w3.org/2000/svg',svg=document.createElementNS(nameSpace,'svg');
 svg.setAttribute('viewBox','0 0 240 240');wheel.append(svg);
 const point=(r,a)=>[120+r*Math.cos(a),120+r*Math.sin(a)];
 const keys=inkWheels[brushFamily],step=2*Math.PI/keys.length;
 keys.forEach(([k,name,col],i)=>{
  const a=i*step-Math.PI/2,b=a-step*.485,c=a+step*.485;
  const g=document.createElementNS(nameSpace,'g'),segment=document.createElementNS(nameSpace,'path'),label=document.createElementNS(nameSpace,'text');
  segment.setAttribute('d','M'+point(116,b)+' A116 116 0 0 1 '+point(116,c)+' L'+point(67,c)+' A67 67 0 0 0 '+point(67,b)+'Z');
  segment.setAttribute('fill',k==='land'?doc.land:k==='cut'?doc.sea:col);
  g.setAttribute('role','button');g.setAttribute('aria-label',name);g.setAttribute('aria-pressed',String(value===k));g.setAttribute('tabindex','0');
  const [x,y]=point(91,a);label.setAttribute('x',x);label.setAttribute('y',y+4);label.textContent=name;
  const color=segment.getAttribute('fill').slice(1);
  if([0,2,4].reduce((v,j)=>v+parseInt(color.slice(j,j+2),16)*[.299,.587,.114][j/2],0)<137)label.setAttribute('fill','white');
  const pick=()=>{
   if(Object.hasOwn(biomes,k)){if(chooseTool('biome')){biome=k;localOptions()}}
   else choosePreset(k)
  };
  g.onclick=pick;g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();pick()}};
  g.append(segment,label);svg.append(g)
 });
 const history=el('div','inkHistory');p.append(history);
 history.append(el('small','','最近'));
 for(const item of recentInks){
  const b=button(history,'',()=>fromHistory(item));b.style.background=item.color;
  b.title=item.a.name+(item.a.diam?' · '+item.a.diam+' px':'');b.setAttribute('aria-label',b.title);
  b.append(svgIcon(item.a.preset||item.a.k))
 }
 if(!recentInks.length)history.append(el('small','','落笔后可在这里切回常用属性'))
}
