'use strict';
// All distances are evaluated in the document's planar coordinate system.
const vectorKinds={point:'点',line:'线',polygon:'面'};
const biomes={'湿地':'#417b72','旱区':'#aa6e34','针叶林':'#266545','阔叶林':'#63823c','草原':'#778e40','冰原':'#628daf','沙丘':'#bb8039'};
const strokeNames={solid:'实线',dash:'虚线',dot:'点线',road:'道路',rail:'铁路',route:'航路'};
const selection=new Set();
let activeVector='',selectedNode=null,biome='针叶林',snapping=true,nodePoint=null,measureFixed=false;
const keyOf=o=>o?.type==='vector'?o.layerId:o?.type||'region';
const layerBy=k=>doc.layers.find(l=>l.id===k);
const layerName=k=>names[k]||layerBy(k)?.name||'矢量';
const geoName=o=>o?.name||o?.text||o?.role||layerName(keyOf(o));
const allObjects=()=>[...doc.regions,...doc.features];
const pointObject=o=>!o.pts&&!o.rings&&Number.isFinite(o.x);
const boxOf=o=>o.rings?.length?bounds(o.rings):o.pts?.length?bounds(o.pts):o.extent||[o.x,o.y,o.x,o.y];
const locOf=o=>pointObject(o)?[o.x,o.y]:center(boxOf(o));
function sequenceLength(points,closed=false){
 return memo(points,closed?'perimeter':'length',()=>{
  let n=0;for(let j=1;j<points.length;j++)n+=distance(points[j-1],points[j]);
  if(closed&&points.length>2)n+=distance(points.at(-1),points[0]);return n
 })
}
function geoMetrics(o){
 if(o.rings?.length)return memo(o.rings,'metr',()=>({area:Math.abs(area(o.rings)),length:o.rings.reduce((n,r)=>n+sequenceLength(r,true),0),nodes:o.rings.reduce((n,r)=>n+r.length,0)}));
 if(o.pts)return {length:sequenceLength(o.pts),nodes:o.pts.length};
 return {nodes:pointObject(o)?1:0}
}
const numericFormats=new Map();
function nice(v,n=2){
 if(!Number.isFinite(v))return '—';
 if(!numericFormats.has(n))numericFormats.set(n,new Intl.NumberFormat('zh-CN',{maximumFractionDigits:n}));
 return numericFormats.get(n).format(v)
}
function closestPath(p,sets,closed,tolerance){
 let best=null,limit=expand([...p,...p],tolerance);
 for(let [ring,pts] of sets.entries()){
  if(!overlaps(bounds(pts),limit))continue;
  for(let j=closed?0:1;j<pts.length;j++){
   const a=pts[(j+pts.length-1)%pts.length],b=pts[j];
   if(Math.min(a[0],b[0])>limit[2]||Math.max(a[0],b[0])<limit[0]||Math.min(a[1],b[1])>limit[3]||Math.max(a[1],b[1])<limit[1])continue;
   let q=nearest(p,a,b),d=distance(q,p);
   if(d<=tolerance){tolerance=d;best={p:q,ring,j,d}}
  }
 }
 return best
}
function objectHit(o,p,tol){
 if(pointObject(o))return distance([o.x,o.y],p)<tol*1.55;
 if(!overlaps(expand(boxOf(o),tol),[...p,...p]))return false;
 if(o.rings)return contains(o.rings,p)||!!closestPath(p,o.rings,true,tol);
 if(o.pts)return distance(o.pts[0],p)<=tol||!!closestPath(p,[o.pts],false,tol);
 return false
}
const clipLookups=new WeakMap();
function intersectsScope(o,rs){
 let cache=clipLookups.get(rs);if(!cache){cache=new WeakMap();clipLookups.set(rs,cache)}
 if(!cache.has(o))cache.set(o,intersects(o,rs));
 return cache.get(o)
}
function visibleObject(o){
 const l=layerBy(keyOf(o));
 return !!l?.visible&&!o.hide&&(o.type?(!localOnly()||!o.worldOnly&&(o.path||intersectsScope(o,reg(scope).rings))):o.parent===scope&&!o.hide)
}
function pickAt(p,paths=false){
 if(localOnly()&&!inRegion(p))return;
 const tol=6/view.s,groups=groupsFor(doc.features);
 for(let l of doc.layers){
  if(!l.visible)continue;
  if(l.id==='region'&&!paths){
   let r=currentRegions().find(o=>contains(o.rings,p));if(r)return r
  }
  let a=groups.get(l.id)||[];
  for(let i=a.length-1;i>=0;--i){
   let o=a[i];if(o.hide||scope&&o.worldOnly||paths&&!(o.pts||o.rings)||paths==='text'&&!(o.pts?.length>=2))continue;
   if(o.type==='river'&&!o.canal&&o.pts.length>1){
    const rs=displayWidths(o,view.s),mx=memo(rs,'max',()=>rs.reduce((a,b)=>Math.max(a,b),0));
    const h=closestPath(p,[o.pts],false,tol+mx);
    if(h&&h.d<=tol+atSegment(o.pts,rs,h.j,h.p))return o
   }else if(objectHit(o,p,Math.max(tol,o.r||0,(o.width||0)*.5)))return o
  }
 }
}
function groupsFor(fs){return memo(fs,'groups',()=>{
 const m=new Map();for(let o of fs){let k=keyOf(o);if(!m.has(k))m.set(k,[]);m.get(k).push(o)}return m
})}
function snapTo(p,except=null,water=false,px=10){
 if(!snapping)return p;
 let t=px*prefs.snap/10/view.s,z=p;
 const inspect=(sets,closed)=>{let v=closestPath(p,sets,closed,t);if(v){t=v.d;z=v.p}};
 for(let l of doc.layers){
  if(!l.visible)continue;
  if(l.id==='land'){inspect(doc.rings,true);continue}
  if(water&&l.id!=='river'&&l.id!=='lake')continue;
  const items=l.id==='region'?currentRegions():groupsFor(doc.features).get(l.id)||[];
  for(let o of items){
   if(o===except||o.hide||localOnly()&&!visibleObject(o)||o.type==='pattern'||o.type==='label'||!overlaps(boxOf(o),expand([...p,...p],t)))continue;
   if(o.rings)inspect(o.rings,true);
   else if(o.pts)inspect([o.pts],false);
   else if(pointObject(o)&&distance([o.x,o.y],p)<t){z=[o.x,o.y];t=distance(z,p)}
  }
 }
 return z
}
function lineSection(pts,mask,op=0){
 const cp=new C.Clipper(),tree=new C.PolyTree();
 cp.AddPaths(convert([pts]),0,false);cp.AddPaths(convert(mask),1,true);cp.Execute(op,tree,0,0);
 return C.Clipper.OpenPathsFromPolyTree(tree).filter(l=>l.length>1).map(l=>l.map(v=>pt(v.X/K,v.Y/K)))
}
function intersects(o,rings){
 if(!rings?.length||!overlaps(boxOf(o),bounds(rings)))return false;
 if(pointObject(o))return contains(rings,[o.x,o.y]);
 if(o.pts)return contains(rings,o.pts[0])||o.pts.length>1&&lineSection(o.pts,rings).length>0;
 if(o.rings)return bool(o.rings,rings,'keep').length>0;
 return false
}
function withinScope(o){return !scope||o.type&&!localOnly()||o.id===scope||(!o.type?chain(o.id).some(t=>t.id===scope):intersects(o,reg(scope).rings))}
function vectorLayer(name,kind,opts={}){
 return {id:'v_'+id(),kind,name,color:({point:'#9f4866',line:'#a15a27',polygon:'#348970'})[kind],stroke:'#4b4139',width:kind==='polygon'?1:kind==='point'?5:2.4,
  style:'solid',fill:35,labels:true,visible:true,locked:false,opacity:1,fields:[],...opts}
}
function makeLayer(l,objects=[],msg='新建矢量图层'){
 const idx=Math.max(0,doc.layers.findIndex(o=>!['legend','label','marker','reference'].includes(o.id)));
 const layers=doc.layers.slice();layers.splice(idx,0,l);
 activeVector=layer=l.id;tab='layers';$('layerSearch').value='';
 change({layers,features:doc.features.concat(objects)},msg,objects[0]?.id||'')
}
function rebuildLine(o,pts,radii=o.radii){
 const result={...o,pts};
 if(o.type==='river'&&radii&&!o.canal)return riverWidths(o,pts,radii,o.widthMode||'sampled');
 delete result.path;delete result.extent;return result
}
function translateObject(o,dx,dy){
 const move=([x,y])=>pt(x+dx,y+dy);
 let z={...o};if(o.x!=null)[z.x,z.y]=move([o.x,o.y]);
 if(o.pts)z.pts=o.pts.map(move);if(o.rings)z.rings=o.rings.map(r=>r.map(move));if(o.band)z.band=o.band.map(r=>r.map(move));return z
}
function selectionObjects(){
 const a=active();
 return selection.size?allObjects().filter(o=>selection.has(o.id)):a?[a]:[]
}
function setSelection(items,add=false){
 if(!add)selection.clear();for(let o of items)selection.add(o.id);
 selected=items.at(-1)?.id||Array.from(selection).at(-1)||'';layer='';
 if(reg(selected))regionId=selected;refresh();
 $('status').textContent='已选 '+selection.size+' 个对象'
}
function batchEdit(objects,edit,msg){
 if(!objects.length)return toast('请先选择对象');
 if(objects.some(o=>blocked(keyOf(o))))return;
 let set=new Set(objects),map=o=>set.has(o)?edit(o):o;
 change({features:doc.features.map(map),regions:doc.regions.map(map)},msg)
}
function normalizeRings(rs){
 // Orient shells and holes for positive/negative offsets and GeoJSON.
 return rs.map(r=>{
  let hole=false;
  for(let s of rs)if(s!==r&&overlaps(bounds(s),bounds(r))&&contains([s],r[0]))hole=!hole;
  let ccw=C.Clipper.Orientation(convert([r])[0]);
  return hole===ccw?r.slice().reverse():r
 })
}
function bufferShape(o,km){
 const r=km/doc.km;
 if(!r||r<0&&!o.rings)throw Error('负缓冲只适用于多边形');
 if(pointObject(o)||o.pts?.length===1){
  const [x,y]=o.pts?.[0]||[o.x,o.y];return [Array.from({length:72},(_,i)=>pt(x+Math.cos(i*Math.PI/36)*r,y+Math.sin(i*Math.PI/36)*r))]
 }
 if(!o.rings&&!o.pts)throw Error('旧版装饰路径没有可用的地理节点');
 const off=new C.ClipperOffset(2,Math.max(.25,Math.abs(r)*K*.007));
 off.AddPaths(convert(o.rings?normalizeRings(o.rings):[o.pts]),C.JoinType.jtRound,o.rings?C.EndType.etClosedPolygon:C.EndType.etOpenRound);
 const result=[];off.Execute(result,r*K);
 return result.filter(r=>r.length>=3).map(r=>r.map(v=>[v.X/K,v.Y/K]))
}
function resultPolygon(name,rings,info=''){
 if(!rings?.length)throw Error('结果为空，请检查范围或距离');
 const l=vectorLayer(name,'polygon',{color:'#b06a9d',fill:36,labels:false});
 const o={id:id(),type:'vector',layerId:l.id,name,rings,info};
 makeLayer(l,[o],name);highlight(o,true)
}
function combine(objects,how){
 if(objects.length<2||objects.some(o=>!o.rings?.length))throw Error('请在属性表中勾选至少两个面对象');
 return objects.slice(1).reduce((s,o)=>bool(s,o.rings,how),objects[0].rings)
}
// Yield between coast and district comparisons; callers can cancel by changing the document.
function* auditSteps(){
 const discrepancy=(o,q)=>Math.abs(area(bool(o.rings,q.rings,'cut')))*doc.km**2;
 const result=[],water=doc.features.filter(f=>f.type==='river'&&!f.canal),lakes=doc.features.filter(f=>f.type==='lake');
 const add=(o,t)=>result.push({o,t});
 const tolerance=Math.min(.25,1.5/doc.km);
 for(let f of doc.features){
  if(f.type==='marker'&&!contains(doc.rings,[f.x,f.y])&&f.icon!=='port')add(f,'陆上符号在海面');
  if(f.pts&&f.pts.some((p,i)=>i&&distance(p,f.pts[i-1])<.00005))add(f,'连续节点重复');
  if(f.rings?.length&&!geoMetrics(f).area)add(f,'面没有有效面积')
 }
 for(let o of water){
  yield;
  let p=o.pts.at(-1);
  if(!contains(doc.rings,p)||closestPath(p,doc.rings,true,tolerance))continue;
  if(lakes.some(l=>objectHit(l,p,tolerance)))continue;
  if(!water.some(f=>f!==o&&objectHit(f,p,tolerance)))add(o,'下游端点悬空')
 }
 for(let r of doc.regions){
  yield;
  if(!r.rings.length){add(r,'未绘制范围');continue}
  if(r.parent){
   const loss=discrepancy(r,reg(r.parent)),fraction=loss/(geoMetrics(r).area*doc.km**2||1);
   if(loss>.1)add(r,(fraction<.0005?'细小越界':'超出上级范围')+' · '+nice(loss)+' km² · '+nice(fraction*100,4)+'%')
  }
  for(let q of child(r.parent))if(q.id<r.id&&q.rings.length&&overlaps(bounds(q.rings),bounds(r.rings))&&area(bool(r.rings,q.rings,'keep'))*doc.km**2>.1)add(r,'与 '+q.name+' 重叠')
 }
 return result
}

function auditMap(){
 const it=auditSteps();let result;do{result=it.next()}while(!result.done);return result.value
}
let runningAudit=0;
function inspectDocument(){
 const original=doc,job=++runningAudit,steps=auditSteps();
 $('status').textContent='正在检查地理关系…';
 let n=0;
 function advance(){
  if(job!==runningAudit)return;
  if(original!==doc){$('status').textContent='工程已修改，检查已停止';return}
  const start=performance.now();
  try{
   do{
    let step=steps.next();n++;
    if(step.done){
     auditResults=new Map();
     for(let {o,t} of step.value)auditResults.set(o.id,[(auditResults.get(o.id)||''),t].filter(Boolean).join('，'));
     tableFor('audit');$('status').textContent='检查完成 · '+auditResults.size+' 个对象待复核';return
    }
   }while(performance.now()-start<15);
   $('status').textContent='检查中 · '+n+' 项';setTimeout(advance,1)
  }catch(err){toast('检查中断 · '+err.message)}
 }
 setTimeout(advance,5)
}
function warmMetrics(){
 let items=allObjects(),i=0,source=doc;
 function schedule(timeout){
  if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(next,{timeout});
  else setTimeout(next,32)
 }
 function next(){
  if(doc!==source)return;
  let t=performance.now();
  while(i<items.length&&performance.now()-t<4)geoMetrics(items[i++]);
  if(i<items.length)schedule(300)
 }
 if(items.length)schedule(800)
}
function correctExtent(){
 let o=active();
 if(!o||o.type||!o.parent||!o.rings?.length)return toast('请选择需要裁切的下级政区');
 if(blocked('region'))return;
 let rings=bool(o.rings,reg(o.parent).rings,'keep');
 if(!rings.length)return toast('将清空政区，本次未裁切');
 const delta=(geoMetrics(o).area-area(rings))*doc.km**2;
 modal('裁切到上级边界',a=>{
  note(a,'「'+o.name+'」预计削去 '+nice(Math.max(0,delta))+' km²。下级范围也会随之裁切，不会自动补齐邻区。操作可以撤销。');
  return()=>{
   const replacements=new Map([[o.id,rings]]);
   for(let r of doc.regions.filter(t=>t!==o&&chain(t.id).includes(o)).sort((a,b)=>chain(a.id).length-chain(b.id).length))replacements.set(r.id,bool(r.rings,replacements.get(r.parent),'keep'));
   change({regions:doc.regions.map(r=>replacements.has(r.id)?{...r,rings:replacements.get(r.id)}:r)},'裁切到上级边界')
  }
 },'裁切')
}

// Partition a leaf region using a cut whose endpoints lie beyond its bounding box.
// The two outside ends follow the same enlarged rectangular frame, never the coastline.
function partitionRings(rs,pts){
 if(!rs.length||pts.length<2)throw Error('请先选择有范围的政区，再画分割线');
 const b=bounds(rs),outside=p=>p[0]<b[0]||p[1]<b[1]||p[0]>b[2]||p[1]>b[3];
 const a=pts[0],z=pts.at(-1);
 if(!outside(a)||!outside(z))throw Error('起点和终点都要在虚线框之外。可继续补点，或按退格键回退');
 const [x,y,u,v]=expand(bounds([...pts,[b[0],b[1]],[b[2],b[3]]]),1);
 const corners=[[x,y],[u,y],[u,v],[x,v]];
 function onFrame(p){
  const i=p[1]<b[1]?0:p[0]>b[2]?1:p[1]>b[3]?2:3;
  let q=[[p[0],y],[u,p[1]],[p[0],v],[x,p[1]]][i];
  return {p:q,i,t:i+[q[0]-x,q[1]-y,u-q[0],v-q[1]][i]/(i%2?v-y:u-x)}
 }
 const first=onFrame(a),last=onFrame(z),side=[...pts,last.p];
 let end=first.t+(first.t<last.t?4:0);
 for(let j=last.i+1;j<=end;j++)side.push(corners[j%4]);
 side.push(first.p);
 let mask=calc([side],[],'add'),left=bool(rs,mask,'keep'),right=bool(rs,mask,'cut');
 if(!left.length||!right.length||area(left)<=0||area(right)<=0)throw Error('分割线未穿过政区，请调整走向');
 return [left,right]
}
function interiorPoint(rs){
 const poly=rs.slice().sort((a,b)=>area([b])-area([a]))[0];
 const box=bounds(poly),c=center(box);if(contains(rs,c))return c;
 let best=0,result=poly[0];
 for(let row=1;row<22;row++){
  const y=box[1]+(box[3]-box[1])*row/22,xx=[];
  for(let r of rs){
   const b=bounds(r);if(y<b[1]||y>b[3])continue;
   for(let i=0,j=r.length-1;i<r.length;j=i++){
    let [x1,y1]=r[j],[x2,y2]=r[i];if((y1>y)!==(y2>y))xx.push(x1+(y-y1)*(x2-x1)/(y2-y1))
   }
  }
  xx.sort((a,b)=>a-b);
  for(let i=1;i<xx.length;i+=2)if(xx[i]-xx[i-1]>best){let p=pt((xx[i]+xx[i-1])/2,y);if(contains([poly],p)){best=xx[i]-xx[i-1];result=p}}
 }
 return result
}
function splitDistrict(){
 const r=reg(regionId);
 if(!r?.rings.length||child(r.id).length)return toast('请选择尚无下级的政区');
 if(protectedRegion(r))return toast('请先解锁并显示目标政区');
 if(blocked('region'))return;
 let halves;
 try{halves=partitionRings(r.rings,vertices)}catch(e){return toast(e.message,4500)}
 modal('沿线划分「'+r.name+'」',a=>{
  const kind=field(a,'层级名','辖区','text');
  const data=halves.map((rs,i)=>{
   let name=field(a,'第 '+(i+1)+' 区',r.name+' '+(i+1),'text'),color=field(a,'填色',palette[(doc.regions.length+i)%palette.length],'color');
   note(a,'约 '+nice(area(rs)*doc.km**2)+' km²');
   return {name,color}
  });
  note(a,'两区沿同一条线接壤，岛屿按分割线所在侧分配。原政区保留为上级。');
  return()=>{
   const rows=data.map(({name,color},i)=>{
    if(!name.value.trim())throw Error('请填写两个名称');
    const rings=halves[i],[x,y]=interiorPoint(rings);
    return {id:id(),name:name.value.trim(),kind:kind.value,parent:r.id,color:color.value,rings,x,y}
   });
   vertices=[];selection.clear();
   change({regions:doc.regions.concat(rows)},'划分两个下级政区',r.id);enter(r.id,false);chooseTool('select')
  }
 },'创建两个下级')
}
