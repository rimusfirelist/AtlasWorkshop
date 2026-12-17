function readPressure(e,mode=tablet.driver){
 if(mode==='off')return 1;
 if(mode==='wintab'&&performance.now()-winStamp<110&&winPressure>0)return winPressure;
 return e.pointerType==='pen'?clamp(e.pressure||.01,.01,1):1
}
function radius(e,k){
 const v=readPressure(e),pressure=tablet.enabled?tablet.low+(1-tablet.low)*Math.pow(v,tablet.gamma):1;
 return (brushSize[k]||1)*pressure/(view.s*2)
}
function sample(e){
 const b=stage.getBoundingClientRect();return world(e.clientX-b.left,e.clientY-b.top)
}
function pick(p){return pickAt(p)}
function snap(p){return snapTo(p,null,true,12)}
function territory(shape,erase){
 const region=reg(regionId);
 if(!region||regionId===scope)return toast('请先选择或新建当前层的政区');
 if(blocked('region'))return;
 if(protectedRegion(region))return toast('目标政区已锁定或隐藏');
 let mask=reg(region.parent)?.rings||doc.rings;
 let a=bool(mask,shape,'keep');
 if(!a.length)return toast('范围没有落在上级陆地内');
 let group=new Set(child(region.parent).filter(r=>erase?r===region:r!==region).map(r=>r.id));
 let regions=doc.regions.map(r=>{
  let rings;
  if(!erase&&r===region)rings=bool(r.rings,a,'add');
  else if(chain(r.id).some(t=>group.has(t.id))&&overlappingArea(r.rings,a))rings=bool(r.rings,a,'cut');
  else return r;
  let z={...r,rings};
  if(rings.length&&(z.x==null||!contains(rings,[z.x,z.y])))[z.x,z.y]=interiorPoint(rings);
  return z
 });
 change({regions},erase?'划出政区':'划入政区',regionId,{territory:true})
}
function splitRiver(f,mask){
 if(!overlaps(bounds(f.pts),bounds(mask)))return [f];
 let cp=new C.Clipper(),tree=new C.PolyTree();
 cp.AddPaths(convert([f.pts]),0,false);cp.AddPaths(convert(mask),1,true);cp.Execute(2,tree,0,0);
 const pieces=C.Clipper.OpenPathsFromPolyTree(tree).filter(o=>o.length>1).map(a=>a.map(v=>pt(v.X/K,v.Y/K)));
 return slicedRivers(f,pieces)
}
function applyShape(kind,mask){
 if(!mask.length)return;
 if(kind==='region'||kind==='subtract')return territory(mask,kind==='subtract');
 if(kind==='unridge'||kind==='unbiome'||kind==='dry')return eraseShape(mask,{unridge:'ridge',unbiome:'biome',dry:'water'}[kind]);
 if(localOnly()&&['wet','arid','lake'].includes(kind)){
  mask=bool(mask,reg(scope).rings,'keep');if(!mask.length)return toast('请在当前政区内绘制')
 }
 if(kind==='biome'){
  if(blocked('pattern'))return;
  const base=localOnly()?reg(scope).rings:doc.rings,rs=bool(base,mask,'keep');
  if(!rs.length)return toast('请在陆地上绘制地表');
  const f=doc.features.find(f=>f.type==='pattern'&&surfaceKey(f)===biome&&f.brushed&&!f.hide&&!f.locked&&overlaps(bounds(rs),bounds(f.rings)));
  if(f)swap(f,{rings:bool(f.rings,rs,'add')});else addObject({type:'pattern',...surfacePatch(biome),brushed:true,rings:rs});
  return
 }
 if(kind==='wet'||kind==='arid'){
  let rings=bool(doc.rings,mask,'keep');
  if(rings.length)addObject({type:'pattern',name:kind==='wet'?'湿地':'旱区',style:kind==='wet'?'湿地':'旱区',rings});
  return
 }
 if(kind==='lake'){
  const rings=bool(doc.rings,mask,'keep');if(!rings.length)return toast('请在陆地上绘制湖泊');
  addObject({type:'lake',name:'',rings});return
 }
 if(blocked('land'))return;
 const cut=kind==='cut';
 if(localOnly()){
  if(cut)mask=bool(reg(scope).rings,mask,'keep');
  else if(!bool(mask,reg(scope).rings,'keep').length)return rangeWarning();
  if(!mask.length)return rangeWarning()
 }
 const added=cut?[]:bool(mask,doc.rings.filter(r=>overlaps(bounds(mask),bounds(r))),'cut');
 let features=doc.features;
 if(!cut){
  const fill=localOnly()?bool(reg(scope).rings,mask,'keep'):mask;
  const layers=new Map(doc.layers.map(l=>[l.id,l]));
  const lakes=doc.features.filter(f=>coverageOf(f,layers)==='water'&&overlappingArea(f.rings,fill));
  if(lakes.some(f=>f.hide||f.locked||blocked(keyOf(f))))return toast('请先显示并解锁相交的湖面');
  if(lakes.length)features=doc.features.flatMap(f=>{
   if(!lakes.includes(f))return [f];
   const rings=bool(f.rings,fill,'cut');return rings.length?[{...f,rings}]:[]
  });
 }
 // A land brush may claim only unassigned ground. G is the explicit boundary transfer tool.
 const owner=!cut&&kind==='land'&&tool!=='edge'?landDistrict():null;
 let claim=added;
 if(owner){
  if(protectedRegion(owner))return toast('所选政区隐藏或锁定，请重新选择陆地归属');
  claim=scope?bool(bool(reg(scope).rings,mask,'keep'),added,'add'):mask;
  for(const r of child(scope)){
   if(!claim.length)break;
   if(overlaps(bounds(claim),bounds(r.rings)))claim=bool(claim,r.rings.filter(a=>overlaps(bounds(a),bounds(claim))),'cut')
  }
 }
 if(!cut&&!added.length&&!claim.length){
  if(features!==doc.features)change({features},'回填湖面');
  return
 }
 const touchedRegions=cut?doc.regions.filter(r=>overlappingArea(r.rings,mask)):chain(owner?.id||scope);
 if(touchedRegions.length&&blocked('region'))return;
 let regions=doc.regions.map(r=>{
  if(!touchedRegions.includes(r))return r;
  const patch=cut?mask:r===owner?claim:added;
  return patch.length?regionWithShape(r,bool(r.rings,patch,cut?'cut':'add')):r
 });
 change({rings:cut||added.length?bool(doc.rings,mask,cut?'cut':'add'):doc.rings,regions,features},cut?'切去陆地':owner?'添加陆地 · '+owner.name:'添加陆地',undefined,{sea:cut?mask:null})
}
function closeOutline(){
 if(vertices.length<3)return toast('至少需要三个控制点');
 let previous=doc,ps=penEnabled()?penPath(vertices,true):soften(smoothEdge?2:0,vertices,true);
 applyShape(['land','cut','lake','region','subtract','wet','arid'][$('operation').selectedIndex],calc([ps],[],'add'));if(previous!==doc)cancelPoints();else overlay()
}
$('finish').onclick=e=>completeDrawing(e.shiftKey);
function commitStroke(g){
 let {pts,radii,k}=g;
 if(k==='eraser'&&g.erase==='relief'){
  if(localOnly()||!doc.dem||blocked('elevation'))return toast('降低高程需要全图可编辑的高程网格');
  return sculptGrid(doc.dem,{...g,lower:true})
 }
 if(k==='eraser')return eraseShape(outline(pts,radii),g.erase||eraseTarget);
 if(freeVector(k)){
  if(pts.length<(k==='polygon'?3:2))return toast('请拖动绘制一段路径');
  return addGeo(k,abbr(pts,.8/view.s))
 }
 if(k==='recoast')return replaceCoast(pts);
 if(k==='elevate'&&localOnly())return toast('全图高程请在跨区绘制或世界视图下修改');
 if(k==='elevate')return sculptGrid(doc.dem,g);
 if(k==='warp'){
  if(localOnly())return toast('推岸会移动邻近边界，请选择跨区绘制');
  if(blocked('land')||blocked('region'))return;
  let start=pts[0],end=pts.at(-1),r=Math.max(...radii);
  let shift=rs=>dragCoast(rs,start,end,r);
  change({rings:shift(doc.rings),regions:doc.regions.map(a=>({...a,rings:shift(a.rings)}))},'推拉岸线');return
 }
 if(k==='river'||k==='border'){
  if(pts.length<2)return;
  if(ink.snap&&k==='river'&&!g.free){const end=snap(pts.at(-1));if(distance(end,pts.at(-2))>.0001)pts[pts.length-1]=end}
  let width=2*radii.reduce((s,n)=>s+n,0)/radii.length;
  if(k==='river')addObject(riverWidths({type:k,color:riverInk.colour,flowHead:riverInk.head/100},pts,sampledRiver(pts,radii,brushSize.river/2/view.s),riverInk.profile));
  else{
   const role=borderRole();
   if(role==='隐藏')return toast('本层交界已隐藏，请指定独立界线类型');
   const color=ink.style===linkedBorder?boundaryStyle().color:boundaryKinds[role]?.[0]||'#56495b';
   addObject({type:k,pts,width,role,color})
  }
 }else if(k==='ridge'){
  let r=brushSize.ridge*.5/view.s,high=radii.map(w=>Math.max(.1,ink.high*w/r));
  addObject({type:k,pts,r:Math.max(...radii),high,steep:ink.steep,side:ink.side,profile:ink.profile||ink.rise});
 }else applyShape(k==='region'&&$('operation').selectedIndex?'subtract':k,outline(pts,radii))
}
function overlay(){
 const c=hctx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
 showTrip(c);drawRulers(c);drawEditing(c);
 if(tool==='width')widthOverlay(c);
 if(tool==='recoast'&&cursor&&!gesture&&!vertices.length)coastPreview(c,[cursor]);
 if(gesture?.k==='river'&&gesture.pts.length>1)return renderWetStroke(c,gesture);
 if(tool==='pour'&&terrainUI.probe){
  c.save();c.beginPath();c.arc(...screen(...terrainUI.probe),6,0,7);c.fillStyle='#ef683d';c.strokeStyle='white';c.lineWidth=2;c.fill();c.stroke();c.restore()
 }
 if(tool==='recoast'&&gesture?.k==='recoast')return coastPreview(c,gesture.pts);
 if(vertices.length){
  let r=cursor&&!oneShot&&!measureFixed&&gesture?.k!=='handle'?vertices.concat([cursor]):vertices;
  if(penEnabled()){
   handleOverlay(c);r=penPath(r,areaOutline()||tool==='edge'||tool==='polygon')
  }else if(byPoints())r=pathPoints(r);
  if(tool==='recoast')coastPreview(c,r);
  if(tool==='river')renderWetStroke(c,{pts:r});
  c.beginPath();for(let q of (tool==='edge'&&smoothEdge&&!penEnabled()?soften(2,r,true):r))c.lineTo(...screen(...q));
  if(areaOutline()||['edge','acreage','polygon'].includes(tool)){c.closePath();c.fillStyle='#1970ff26';c.fill('evenodd')}
  c.strokeStyle='#1364cc';c.lineWidth=1.8;if(tool!=='river')c.stroke();
  c.fillStyle='#fdf9e9';for(let q of vertices){c.beginPath();c.arc(...screen(...q),3.2,0,7);c.fill();c.stroke()}
  if(tool==='measure'||tool==='acreage')showMeasurement(r)
 }
 if(oneShot)stampPreview(c);
 if(!gesture||!gesture.pts||['node','box','pan','handle','lasso'].includes(gesture.k))return;
 let {k,pts,radii}=gesture;
 if(k==='select'||k==='warp'){
  let [x,y]=screen(...pts.at(-1));c.beginPath();c.moveTo(...screen(...pts[0]));c.lineTo(x,y);c.strokeStyle='#007a62';c.stroke();
  c.fillStyle='#173f48';c.font='bold 15px Microsoft YaHei';c.fillText(k==='select'?gesture.object?.text||gesture.object?.name||'移动':'推拉',x+6,y-6);return
 }
 c.save();c.globalAlpha=.72;c.lineJoin=c.lineCap='round';
 c.strokeStyle=c.fillStyle=({eraser:'#e36060',biome:surfaceColor(biome),unbiome:doc.land,unridge:'#faebce',cut:doc.sea,land:landDistrict()?.color||reg(scope)?.color||doc.land,dry:'#fff6e0',lake:'#5fafd7',river:'#16769d',region:reg(regionId)?.color,border:'#634152',ridge:'#756047'})[k]||'#15776a';
 if(pts.length===1){c.beginPath();c.arc(...screen(...pts[0]),radii[0]*view.s,0,7);c.fill()}
 for(let i=1;i<pts.length;i++){c.lineWidth=2*radii[i]*view.s;c.beginPath();c.moveTo(...screen(...pts[i-1]));c.lineTo(...screen(...pts[i]));c.stroke()}
 c.restore()
}
let overlayTick=0;
function queueOverlay(){if(!overlayTick)overlayTick=requestAnimationFrame(()=>{overlayTick=0;overlay()})}
function dot(e){
 const p=sample(e);cursor=p;let [x,y]=screen(...p);
 const pen=e.pointerType==='pen',v=readPressure(e);
 $('meter').value=e.buttons?v:0;$('pressure').textContent=(pen?'笔':tablet.driver==='wintab'?'WinTab':'指针')+' '+Math.round((e.buttons?v:0)*100)+'%';
 const z=doc.dem?.z[cellAt(doc.dem,p)];$('point').textContent=coordReadout(p)+(z==null?'':' · '+nice(z)+' m');
 let k=gesture?.k||tool,r=radius(e,k)*view.s,b=$('pointer');b.hidden=!brushSize[k]||space||byPoints(k)||tips[k]&&tips[k]!=='free';
 b.style.left=x+'px';b.style.top=y+'px';b.style.width=b.style.height=Math.max(3,(e.buttons?r*2:brushSize[k]||0))+'px'
}
function addSample(e,last=false){
 const g=gesture,p=sample(e),a=g.pts.at(-1),r=radius(e,g.k),s=view.s;
 if(g.k==='lasso'){if(distance(a,p)*s>2)g.pts.push(p);return}
 if(g.k==='node'||g.k==='box'||g.k==='select'||g.k==='warp'){g.pts[1]=p;g.free=e.shiftKey;return}
 if(distance(a,p)*s<(last?.2:Math.max(.88,r*s*.15)))return;
 let f=last?1:1-tablet.stabilize*.81;
 g.pts.push(pt(a[0]+f*(p[0]-a[0]),a[1]+f*(p[1]-a[1])));g.radii.push(last?g.radii.at(-1):r)
}
hud.oncontextmenu=e=>e.preventDefault();
hud.onpointerdown=e=>{
 if(gesture)return;
 const p=sample(e);let k=space||e.button===1||e.button===2||e.pointerType==='touch'?'pan':tool;
 const back=e.pointerType==='pen'&&(e.button===5||e.buttons===32);
 if(back)k='eraser';
 dot(e);document.activeElement?.blur();
 if(epochUI.playing){resetTimeline();syncTimeline()}
 if(k!=='pan'&&!$('compareBar').hidden&&e.clientX-stage.getBoundingClientRect().left<epochUI.split*W)return toast('左侧仅供对照，请在右侧编辑或关闭对照');
 if(e.altKey&&!(k==='elevate'&&e.shiftKey)&&k!=='pan'&&(isBrush(k)||k==='eraser'))return sampleBrush(p);
 if(k!=='pan'&&oneShot)return dropStamp(p);
 if(k!=='pan'&&moveLegend(e))return;

 if(['box','node'].includes(k))return beginEdit(k==='box'&&lassoMode?'lasso':k,e,p);
 if(k==='select'&&e.shiftKey){let obj=pick(p);if(obj){
  if(!selection.size&&active())selection.add(selected);
  if(selection.has(obj.id))selection.delete(obj.id);else selection.add(obj.id);
  selected=Array.from(selection).at(-1)||'';layer='';refresh()
 }return}
 if(k==='legend')return openSymbols(p);
 if(k==='pathText'){
  const f=pickAt(p,'text');
  if(!f)return toast('请点选有长度的河道、道路、界线或山脊');
  if(!blocked(keyOf(f))){highlight(f);letteringDialog(f)}return
 }
 if(k==='width')return beginWidth(e,p);
 if(k==='pour')return probeWater(p,e.shiftKey);
 if(k==='elevate'&&(!doc.dem||blocked('elevation')))return toast('先建立、显示并解锁高程');
 if(e.altKey&&k!=='elevate'&&k!=='pan'){let r=currentRegions().find(o=>contains(o.rings,p));if(r)highlight(r);else{regionId=scope;selected=scope;refresh()}return}
 if(!back&&tips[k]==='fill')return fillAt(p);
 if(!back&&(areaOutline(k)||byPoints(k)||!freeVector(k)&&['point','line','polygon','edge','measure','acreage','split'].includes(k))){drawVertex(k,e,p);return}
 if(k==='marker'||k==='label'){
  if(blocked(k))return;
  if(localOnly()&&!inRegion(p))return toast('请选择当前政区内的位置');
  if(k==='marker'&&ink.stamp&&!e.shiftKey)return placeSign(p);
  modal(k==='marker'?'添加地图符号':'添加文字',a=>{
   const name=field(a,'名称','','text',null,{maxLength:90,placeholder:k==='marker'?'可以只放符号':'填写地名'});
   const icon=k==='marker'?field(a,'图形',ink.icon,'select',null,iconNames()):null;
   return()=>{if(k==='label'&&!name.value.trim())return false;
    addObject({type:k,x:p[0],y:p[1],size:ink.size/view.s,text:name.value,custom:true,color:ink.color,icon:icon?.value})
   }
  });return
 }
 let object=k==='select'?pick(p):null;
 gesture={k,erase:back&&tool!=='eraser'?suggestedErase():eraseTarget,menu:e.button===2&&!space,lower:e.altKey||e.button===5||e.buttons===32,object,pts:[p],radii:[radius(e,k)],id:e.pointerId,x:e.clientX,y:e.clientY,start:view};
 hud.setPointerCapture(e.pointerId);if(k==='pan')hud.style.cursor='grabbing';queueOverlay()
};
hud.onpointermove=e=>{
 dot(e);if(!gesture){if(tool==='width')widthHover=widthTarget(cursor);if(vertices.length||tool==='width'||tool==='recoast')queueOverlay();return}
 if(e.pointerId!==gesture.id)return;
 let g=gesture;
 if(g.k==='handle')return pullHandle(g,e);
 if(g.k==='width')return adjustWidth(e);
 if(g.k==='pan'){if(g.menu&&Math.hypot(g.x-e.clientX,g.y-e.clientY)<4)return;g.menu=false;let s=g.start;view={...s,x:s.x+(g.x-e.clientX)/s.s,y:s.y+(g.y-e.clientY)/s.s};fastView();return}
 let events=e.getCoalescedEvents?.()||[];for(let v of events.length?events:[e])addSample(v);queueOverlay()
};
hud.onpointerup=e=>{
 if(!gesture||gesture.id!==e.pointerId)return;
 const g=gesture;
 if(g.k==='handle'){pullHandle(g,e);gesture=null;cursor=null;overlay();return}
 if(g.k==='width')return finishWidth(e);
 if(g.k==='river')g.free=e.shiftKey;
 if(g.k!=='pan')addSample(e,true);gesture=null;
 if(g.k==='node'||g.k==='box'||g.k==='lasso'){finishEdit(g);overlay();return}
 if(g.k==='pan'){hud.style.cursor=tool==='pan'?'grab':tool==='select'?'default':'crosshair';if(g.menu&&Math.hypot(g.x-e.clientX,g.y-e.clientY)<4)mapMenu(e);requestPaint()}
 else if(g.k==='select'){
  if(g.object){
   let o=g.object;highlight(o);
   if(g.pts.length>1&&distance(...g.pts)*view.s>3){
    const [x,y]=g.pts[1];
    if(o.type==='vector'){
     const moved=translateObject(o,x-g.pts[0][0],y-g.pts[0][1]);
     if(validGeometry(moved))swap(o,moved)
    }else if((!o.type||o.x!=null)&&validPath([[x,y]]))swap(o,{x,y})
   }
  }else{selection.clear();selected='';regionId=scope;layer='';refresh()}
 }else try{commitStroke(g)}catch(err){console.error(err);toast('笔画未提交，原数据已保留')}
 $('meter').value=0;overlay()
};
hud.onpointercancel=()=>{gesture=null;overlay();requestPaint()};
hud.onpointerleave=()=>{$('pointer').hidden=true;if(!gesture&&(tool==='recoast'||oneShot||vertices.length)){cursor=null;queueOverlay()}if(tool==='width'&&!gesture){widthHover=null;queueOverlay()}};
hud.ondblclick=e=>{if(areaOutline()||byPoints()||!freeVector()&&['line','polygon','edge','measure','acreage','split'].includes(tool))completeDrawing(e.shiftKey);else if(tool==='select'){const r=currentRegions().find(r=>contains(r.rings,sample(e)));if(r)enter(r.id)}};
hud.onwheel=e=>{e.preventDefault();if(!gesture){let b=stage.getBoundingClientRect();zoomAt(Math.exp(-clamp(e.deltaY*(prefs.reverse?-1:1),-200,200)*.00195),e.clientX-b.left,e.clientY-b.top)}};
window.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.target.matches('input:not([type=range]),textarea,select,[contenteditable]'))return;
 if(extraKeys(e))return;
 let key=e.key.toLowerCase();
 if(e.ctrlKey||e.metaKey){
  if(['s','o','n','z','y','e'].includes(key))e.preventDefault();
  if(key==='z'||key==='y'){undoDrawing(e.shiftKey||key==='y')}
  else if(['s','o','n','e'].includes(key))$(({s:'save',o:'open',n:'new',e:'export'})[key]).click();
  return
 }
 if(key==='w'&&e.shiftKey){toolKey(e,'width');return}
 if(key===' '){space=true;e.preventDefault();return}
 if(key==='escape'){if(vertices.length||gesture||undoPoints.length)return cancelPoints();selectedNode=null;selection.clear();selected='';overlay();refresh();return}
 if(key==='backspace'){if(tool==='node')deleteVertex();else if(vertices.length)undoDrawing(false);return}
 if(key==='enter'&&vertices.length)completeDrawing(e.shiftKey);
 if(key==='delete'){if(tool==='node')deleteVertex();else removeSelected()}
 if(key==='f')fit();
 if(brushSize[tool]&&(key==='['||key===']')){$('diam').value=+$('diam').value+(key==='['?-2:2);$('diam').oninput()}
 for(let [k,d]of Object.entries(tools))if(!e.repeat&&d[1]&&d[1].toLowerCase()===key)toolKey(e,k)
});
window.addEventListener('keyup',e=>{if(e.key===' ')space=false});
window.addEventListener('blur',()=>{space=false;gesture=null;requestPaint()});
