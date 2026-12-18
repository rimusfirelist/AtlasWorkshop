'use strict';
function chooseVector(kind){
 const l=[layerBy(activeVector),...doc.layers].find(l=>matchesTool(l,kind)&&l.visible&&!l.locked);
 if(l)activeVector=l.id;else activeVector='';
 return l
}
function addGeo(kind,points){
 if(!validPath(points,kind==='polygon'))return false;
 const exists=chooseVector(kind);
 if(!exists&&doc.layers.some(l=>matchesTool(l,kind))){toast('目标图层已锁定或隐藏，请解锁或另建图层');return false}
 const l=exists||makeTarget(kind);
 const geometry=kind==='point'?{x:points[0][0],y:points[0][1]}:kind==='line'?{pts:points}:{rings:calc([points],[],'add')};
 if(geometry.rings&&!geometry.rings.length){toast('无法闭合，检查节点');return false}
 let o={id:id(),type:'vector',layerId:l.id,name:'',attrs:{},...geometry};
 const before=doc;
 if(!layerBy(l.id)){makeLayer(l,[o]);layer='';refresh()}
 else{layer='';addObject(o)}return before!==doc
}
function vertexPosition(k,p,free){
 return free||byPoints(k)||['split','edge','measure','acreage'].includes(k)?p:snapTo(p)
}
function drawVertex(k,e,p){
 if(measureFixed)cancelPoints();
 const q=vertexPosition(k,p,e.shiftKey);
 if(k==='point')return addGeo(k,[q]);
 if(['river','border','ridge','line','polygon'].includes(k)&&localOnly()&&!inRegion(q))return rangeWarning();
 if(!vertices.length||distance(q,vertices.at(-1))*view.s>1.5){vertices.push(q);undoPoints=[];notePath();
  if(penEnabled(k)){
   gesture={k:'handle',id:e.pointerId,anchor:q,x:e.clientX,y:e.clientY};hud.setPointerCapture(e.pointerId)
  }
 }
 cursor=q;syncPointActions();overlay()
}
function completeDrawing(free=false){
 cancelStamp();
 if(areaOutline()){
  if(vertices.length<3)return toast('至少需要三个点');
  const before=doc;commitArea(calc([penPath(vertices,true)],[],'add'));if(before!==doc)cancelPoints();return
 }
 if(byPoints()){
  if(vertices.length<2)return toast('请至少放置两个点');
  if(tool!=='recoast'&&blocked(tool))return;
  const previous=doc,pts=pathPoints(vertices.slice());
  commitStroke({k:tool,pts,radii:pts.map(()=>brushSize[tool]*.5/view.s),free:free===true});
  if(previous!==doc)cancelPoints();return
 }
 if(tool==='edge')return closeOutline();
 if(tool==='split')return splitDistrict();
 if(tool==='measure'||tool==='acreage'){measureFixed=true;overlay();return}
 if(freeVector()||!['line','polygon'].includes(tool))return;
 if(vertices.length<(tool==='polygon'?3:2))return toast('控制点不足');
 if(addGeo(tool,penPath(vertices,tool==='polygon')))cancelPoints()
}
function showMeasurement(ps){
 let closed=tool==='acreage',total=sequenceLength(ps,closed)*doc.km;
 let message=(closed?'周长 ':'距离 ')+nice(total)+' km';
 if(closed&&ps.length>=3)message+='    面积 '+nice(Math.abs(area([ps]))*doc.km**2)+' km²';
 if(!closed&&ps.length>1){
  let p=ps.at(-2),q=ps.at(-1);
  if(distance(p,q)>0)message+='    末段方位 '+nice((Math.atan2(q[0]-p[0],p[1]-q[1])*180/Math.PI+360)%360,1)+'°'
 }
 $('readout').hidden=false;$('readout').textContent=message
}
function beginEdit(k,e,p){
 if(k==='node'){
  let o=active();
  let close=o?.type&&(o.rings||o.pts)&&closestPath(p,o.rings||[o.pts],!!o.rings,9/view.s);
  if(!close)o=pickAt(p,true);
  if(!o||!o.type||!(o.pts||o.rings)){selectedNode=null;highlightNone();return toast('请选择河道、山脊、湖岸、纹理、手绘界线或矢量线面')}
  if(blocked(keyOf(o)))return;
  let sets=o.rings||[o.pts],r=9/view.s,node;
  for(let [ring,ps] of sets.entries()){
   if(!overlaps(expand(bounds(ps),r),[...p,...p]))continue;
   for(let j=0;j<ps.length;j++){
    let dist=distance(p,ps[j]);
    if(dist<=r){node={ring,j,p:ps[j]};r=dist}
   }
  }
  if(!node){
   const near=closestPath(p,sets,!!o.rings,7/view.s);
   if(near)node={...near,insert:true}
  }
  selectedNode=node?{...node,object:o}:null;
  highlight(o);if(!node)return;
 }
 gesture={k,id:e.pointerId,pts:[p],free:e.shiftKey,which:selectedNode};
 hud.setPointerCapture(e.pointerId);queueOverlay()
}
function highlightNone(){selection.clear();selected='';layer='';refresh()}
function editNodeData(node,dest,del=false){
 const {object:o,ring,j,insert}=node;
 if(o!==active()||blocked(keyOf(o)))return;
 let ps=(o.rings?.[ring]||o.pts).slice();
 if(del&&ps.length<=(o.rings?3:o.type==='ridge'?1:2))return toast('请保留最少的必要节点');
 if(del)ps.splice(j,1);else ps.splice(j,insert?0:1,dest);
 if(ps.some((v,i)=>i>0&&distance(ps[i-1],v)<.00005))return toast('相邻节点不能重合');
 let result;
 if(o.rings){
  let rings=o.rings.slice();rings[ring]=ps;
  if(area([ps])<.0000001)return toast('面不能退化成线');
  const fixed=calc(rings,[],'add');
  if(!fixed.length||fixed.length!==rings.length)return toast('节点移动会改变环的拓扑，请换个位置');
  result={rings}
 }else{
  let radii=riverWithSamples(o).radii?.slice();
  if(radii){if(del)radii.splice(j,1);else if(insert)radii.splice(j,0,atSegment(o.pts,radii,j,nearest(node.p,o.pts[j-1],o.pts[j])))}
  result=rebuildLine(o,ps,radii);
  if(o.type==='ridge'&&Array.isArray(o.high)&&o.high.length===o.pts.length){
   const high=o.high.slice();if(del)high.splice(j,1);else if(insert)high.splice(j,0,(high[j]+high[j-1])/2);result.high=high
  }
 }
 if(!validGeometry(result))return;
 if(o.type==='river'&&!o.canal){
  if(!moveConfluences(o,result,node,del))return
 }else swap(o,result);
 selectedNode=null;
 if(!del)selectedNode={object:active(),ring,j,p:dest};
 properties();overlay()
}
function nodePosition(g,free=g.free){
 const p=g.pts.at(-1);
 return distance(g.pts[0],p)*view.s<2?g.which.p:free?p:snapTo(p,g.which.object,false,7)
}
function finishEdit(g){
 const a=g.pts[0],b=g.pts.at(-1);
 if(g.k==='box'||g.k==='lasso'){
  const rect=g.k==='lasso'?calc([g.pts],[],'add'):[[a,[b[0],a[1]],b,[a[0],b[1]]]];
  const hits=(g.k==='lasso'?!rect.length:distance(a,b)*view.s<3)?[pick(b)].filter(Boolean):allObjects().filter(o=>visibleObject(o)&&intersects(o,rect)&&withinScope(o));
  setSelection(hits,g.free);return
 }
 const n=g.which;
 if(!n||active()!==n.object)return;
 if(distance(a,b)*view.s<2&&!n.insert){properties();return}
 editNodeData(n,nodePosition(g))
}
function deleteVertex(){
 if(!selectedNode||selectedNode.object!==active())return toast('请单击要删除的节点');
 editNodeData(selectedNode,null,true)
}
function drawEditing(c,landing){
 $('readout').hidden=true;
 const g=gesture;
 if(tool==='split'&&reg(regionId)?.rings.length){
  const [x,y,r,b]=bounds(reg(regionId).rings);c.save();c.strokeStyle='#195eb8';c.setLineDash([6,4]);c.lineWidth=1.4;
  c.strokeRect(...screen(x,y),(r-x)*view.s,(b-y)*view.s);c.restore()
 }
 if(g?.k==='lasso'){
  c.save();c.fillStyle='#2988ff22';c.strokeStyle='#186bde';c.lineWidth=1.5;c.beginPath();
  for(const p of g.pts)c.lineTo(...screen(...p));
  c.closePath();c.fill('evenodd');c.stroke();c.restore();return
 }
 if(g?.k==='box'){
  const [x,y]=screen(...g.pts[0]),[x1,y1]=screen(...g.pts.at(-1));
  c.fillStyle='#2988ff22';c.fillRect(x,y,x1-x,y1-y);c.strokeStyle='#186bde';c.strokeRect(x,y,x1-x,y1-y);return
 }
 let o=active();if(tool!=='node'||!o?.type||!visibleObject(o)||!(o.pts||o.rings))return;
 const sets=o.rings||[o.pts],entry=selectedNode?.object===o?selectedNode:null;
 c.save();c.lineWidth=1.3;c.strokeStyle='#0a63d9';c.fillStyle='white';
 const corners=[...world(-10,-10),...world(W+10,H+10)];
 for(let [i,ps] of sets.entries()){
  if(!overlaps(bounds(ps),corners))continue;
  let prev=null;
  for(let p of ps){
   if(!overlaps([...p,...p],corners)||prev&&distance(prev,p)*view.s<6)continue;
   const [x,y]=screen(...p);prev=p;c.fillRect(x-2.7,y-2.7,5.4,5.4);c.strokeRect(x-2.7,y-2.7,5.4,5.4)
  }
  if(entry?.ring===i){
   const j=entry.j,pos=g?.k==='node'&&g.pts[1]?landing||g.pts[1]:entry.p,[x,y]=screen(...pos);
   const a=ps[j-1]||(o.rings?ps.at(-1):null),b=ps[entry.insert?j:j+1]||(o.rings?ps[0]:null);
   c.beginPath();if(a)c.moveTo(...screen(...a));c.lineTo(x,y);if(b)c.lineTo(...screen(...b));c.stroke();
   c.fillStyle='#006be7';c.fillRect(x-4,y-4,8,8);c.fillStyle='white'
  }
 }
 c.restore()
}
function reverseLine(){
 let o=active();if(!o?.pts)return toast('请先选择一条线');
 let f={...o,pts:o.pts.slice().reverse()};
 if(o.type==='river')f=reversedRiver(o);
 else if(o.radii)f.radii=o.radii.slice().reverse();
 if(o.type==='ridge'){
  f.fromT=1-(o.toT??1);f.toT=1-(o.fromT??0);if(Array.isArray(o.high))f.high=o.high.slice().reverse()
 }
 swap(o,f);selectedNode=null;overlay()
}
function splitAtNode(){
 const o=active(),n=selectedNode;
 if(!o?.pts||n?.object!==o||n.j<=0||n.j>=o.pts.length-1)return toast('请先选中线中部的节点');
 if(blocked(keyOf(o)))return;
 const radii=riverWithSamples(o).radii;
 const sub=(start,end)=>rebuildLine(o,o.pts.slice(start,end),radii?.slice(start,end));
 let first=sub(0,n.j+1),last={...sub(n.j),id:id()};
 if(o.type==='ridge'){const t=(o.fromT??0)+((o.toT??1)-(o.fromT??0))*sequenceLength(first.pts)/(sequenceLength(o.pts)||1);first.toT=last.fromT=t}
 selectedNode=null;change({features:doc.features.flatMap(f=>f===o?[first,last]:[f])},'在节点处断开')
}
function simplifyLine(o,tol){
 const rs=riverWithSamples(o).radii,ps=o.pts,keep=new Set([0,ps.length-1]),ranges=[[0,ps.length-1]];
 while(ranges.length){
  let [a,b]=ranges.pop(),m=tol,index=-1;
  for(let i=a+1;i<b;i++){let q=nearest(ps[i],ps[a],ps[b]),d=distance(ps[i],q);if(rs){const t=distance(ps[a],q)/(distance(ps[a],ps[b])||1);d=Math.max(d,Math.abs(rs[i]-rs[a]-(rs[b]-rs[a])*t))}if(d>m){index=i;m=d}}
  if(index>0){keep.add(index);ranges.push([a,index],[index,b])}
 }
 return rebuildLine(o,ps.filter((_,i)=>keep.has(i)),rs?.filter((_,i)=>keep.has(i)))
}
function removeSelected(){
 const items=selectionObjects();if(items.length<=1)return discard(items[0]);
 if(items.some(o=>!o.type))return toast('批量删除不含政区，请先筛选其他图层');
 if(items.some(o=>blocked(keyOf(o))))return;
 modal('移除所选对象',a=>{note(a,'将移除 '+items.length+' 个对象。可用 Ctrl+Z 恢复。');return()=>{const s=new Set(items);selection.clear();change({features:doc.features.filter(o=>!s.has(o))},'批量移除','')}},'移除')
}
function extraKeys(e){
 const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
 if(atlasDevice.touch&&!mod&&!e.altKey&&['f7','f8','tab'].includes(k)){
  e.preventDefault();if(!e.repeat)window.atlasTouch.shortcut(k);return true
 }
 if(k==='escape'&&$('menu').hidden&&unzoomPanel()){e.preventDefault();return true}
 if(mod&&e.code==='Space'){e.preventDefault();if(!e.repeat)zoomPanel(document.querySelector('.winGroup:hover'));return true}
 if(e.ctrlKey&&['pageup','pagedown'].includes(k)){e.preventDefault();stepSpace(k==='pageup'?-1:1);return true}
 if(e.ctrlKey&&e.altKey&&k==='p'){e.preventDefault();documentDialog();return true}
 const shortcuts={'ctrl+,':preferencesDialog,'f7':()=>togglePane('layers'),'f8':()=>togglePane('inspector'),'ctrl+k':preferencesDialog,'ctrl+f':commandPalette,'ctrl+g':gridDialog,"ctrl+'":()=> $('gridOn').click(),'ctrl+r':()=>toggleRulers(),'ctrl+0':fit,'ctrl+d':highlightNone,'ctrl+j':duplicateObjects,'ctrl+l':()=>newLayerDialog(),'f6':()=>showTable(),'tab':()=>hideWorkspace(!e.shiftKey)};
 const fn=shortcuts[(mod?'ctrl+':'')+k];
 if(k==='escape'&&!$('menu').hidden){$('menu').hidden=true;return true}
 if(fn){e.preventDefault();fn();return true}
 return false
}
function duplicateObjects(){
 const a=selectionObjects();if(!a.length||a.some(o=>!o.type||o.path||blocked(keyOf(o))))return toast('请选择可编辑图形，政区与装饰路径不支持复制');
 const copy=a.map(o=>({...translateObject(o,14/view.s,14/view.s),id:id()}));
 if(copy.some(o=>!validGeometry(o)))return;
 selection.clear();change({features:doc.features.concat(copy)},'复制对象',copy[0].id);if(copy.length>1)setSelection(copy)
}
