'use strict';
// Width is a cartographic symbol. A saved sample always wins over a legacy line style.
const riverInk={profile:'flow',head:22,reach:54,colour:'#257ea7'};
const riverModes={flow:'自然渐宽',flat:'固定宽度',pressure:'纯笔压'};
const widthCache=new WeakMap();
function chainage(ps){
 const build=()=>{
  const ds=[0];for(let i=1;i<ps.length;i++)ds.push(ds.at(-1)+distance(ps[i-1],ps[i]));
  return ds
 };
 // Live stroke arrays grow between animation frames. Only cache committed geometry.
 return ps===gesture?.pts||ps===vertices?build():memo(ps,'chainage',build)
}
function widthSeries(ps,a,b){
 const ds=chainage(ps),n=ds.at(-1)||1;
 return ds.map(d=>a+(b-a)*(d/n)**.82)
}
function sampledRiver(ps,samples,maxRadius,profile=riverInk.profile,head=riverInk.head){
 const shape=widthSeries(ps,maxRadius*(profile==='flow'?head/100:1),maxRadius);
 return shape.map((v,i)=>Math.max(.0001,v*(profile==='flat'?1:(samples?.[i]??maxRadius)/maxRadius)))
}
function legacyFlow(o){return o.type==='river'&&!o.canal&&!o.radii&&!o.band&&o.widthMode!=='flat'&&layerBy('river')?.taperLegacy!==false}
function riverJunctions(features){
 return memo(features,'junctions',()=>{
  // Compare outlets with candidate lines; only coincident interior junctions affect drawing.
  const rivers=features.filter(o=>o.type==='river'&&!o.canal&&o.pts.length>1);
  const joins=new Map(),eligible=rivers.filter(r=>!r.radii&&!r.band&&r.widthMode!=='flat');
  if(!eligible.length||rivers.length*eligible.length>4000000)return joins;
  for(let r of rivers){
   const p=r.pts.at(-1);let best=null,tol=Math.max(.00015,(r.width||1)*.035);
   for(let q of eligible){
    if(q===r||!overlaps(expand(bounds(q.pts),tol),[...p,...p]))continue;
    const hit=closestPath(p,[q.pts],false,tol);if(!hit)continue;
    const ds=chainage(q.pts),at=ds[hit.j-1]+distance(q.pts[hit.j-1],hit.p);
    if(at<=tol||at>=ds.at(-1)-tol)continue;
    best={q,at,strength:clamp(((r.width||1)/(q.width||1))**1.4,.18,1)};tol=hit.d
   }
   if(best){
    const {q,at,strength}=best;
    if(!joins.has(q))joins.set(q,[]);
    joins.get(q).push({at,strength})
   }
  }
  return joins
 })
}
function riverRadii(o){
 if(o.radii)return o.radii;
 const base=o.width||.75;
 if(!legacyFlow(o))return memo(o,'constant',()=>o.pts.map(()=>base*.5));
 return memo(doc.features,o,()=>{
  const ds=chainage(o.pts),total=ds.at(-1)||1,joins=riverJunctions(doc.features).get(o)||[];
  return ds.map(d=>{
   let flow=0;
   for(let j of joins)flow+=j.strength*clamp(.5+(d-j.at)/(total*.045),0,1);
   return base*.5*(.29+.91*(d/total)**.84+Math.min(.55,.17*flow))
  })
 })
}
function riverWithSamples(o){
 return o.type==='river'&&legacyFlow(o)?{...o,radii:riverRadii(o),widthMode:'sampled'}:o
}
function riverWidths(o,ps,rs,mode='sampled'){
 if(rs.length!==ps.length||!rs.every(v=>v>0&&Number.isFinite(v)))throw Error('无效河宽，未提交更改');
 let sum=0;for(let r of rs)sum+=r;
 const q={...o,pts:ps,radii:rs,width:2*sum/rs.length,widthMode:mode};
 q.extent=q.band=q.path=undefined;
 return q
}
function displayWidths(o,t){
 const r=riverRadii(o);
 if(!legacyFlow(o))return r;
 // Maintain tributary hierarchy when both classes fall below one screen pixel.
 const factor=Math.max(1,1.04/t);
 if(factor===1)return r;
 const k=Math.min(1600,Math.ceil(Math.log2(factor)*8));
 const cached=widthCache.get(o);
 if(cached?.key===k&&cached.orig===r)return cached.rs;
 const rs=r.map(x=>x*2**(k/8));widthCache.set(o,{key:k,orig:r,rs});return rs
}
// A ribbon follows the centreline at every sample. Non-zero winding avoids seams at bends.
// Keep the output linear in the number of vertices during live pen input.
function ribbonPath(ps,rs){
 const n=ps.length;if(n<2)return '';
 const left=[],right=[];let last=null;
 for(let i=0;i<n;i++){
  const [x,y]=ps[i],a=ps[Math.min(i+1,n-1)],dx=a[0]-x,dy=a[1]-y,len=Math.hypot(dx,dy);
  const next=len?[dy/len,-dx/len]:last||[0,-1];last=last||next;
  let u=last[0]+next[0],v=last[1]+next[1],den=u*next[0]+v*next[1];
  if(den<.1){u=next[0];v=next[1];den=1}
  let m=rs[i]/Math.max(den,Math.hypot(u,v)/1.45);
  left.push(pt(x+u*m,y+v*m));right.push(pt(x-u*m,y-v*m));last=next
 }
 const cap=i=>'A'+rs[i]+','+rs[i]+' 0 0 1 ';
 right.reverse();
 return 'M'+left.join(' ')+cap(n-1)+right[0]+'L'+right.slice(1).join(' ')+cap(0)+left[0]+'Z'
}
function drawRiver(c,o,t,col,svg,out){
 const rs=displayWidths(o,t);
 const record=memo(rs,o.pts,()=>({path:ribbonPath(o.pts,rs)})),path=record.path;
 if(svg)out.push('<path d="'+path+'" fill="'+col+'" fill-rule="nonzero"/>');
 else{c.fillStyle=col;c.fill(record.native??=new Path2D(path))}
}
function pointAlong(ps,offset){
 const d=chainage(ps);
 let a=0,b=d.length-1;while(a+1<b){const mid=(a+b)>>1;if(d[mid]<offset)a=mid;else b=mid}
 const f=clamp((offset-d[a])/(d[b]-d[a]||1),0,1);
 return [ps[a][0]+(ps[b][0]-ps[a][0])*f,ps[a][1]+(ps[b][1]-ps[a][1])*f]
}
function atSegment(ps,rs,j,p){
 const a=ps[j-1],b=ps[j],t=clamp(distance(a,p)/(distance(a,b)||1),0,1);
 return rs[j-1]+(rs[j]-rs[j-1])*t
}
function widthAtPoint(o,p){
 const rs=riverRadii(o),f=closestPath(p,[o.pts],false,.00035);
 return f?{at:chainage(o.pts)[f.j-1]+distance(f.p,o.pts[f.j-1]),r:atSegment(o.pts,rs,f.j,f.p)}:null
}
function slicedRivers(f,pieces){
 // A cut keeps original upstream stationing, even for a channel that loops back on itself.
 if(!pieces.length)return [];
 const ps=f.pts,ds=chainage(ps),rs=f.type==='river'?riverRadii(f):null;
 const indexed=new Map(ps.map((p,i)=>[p.join(','),{at:ds[i],r:rs?.[i]}]));
 const runs=[];
 for(let coords of pieces){
  const samples=coords.map(p=>{
   let a=indexed.get(p.join(','));if(a)return a;
   if(rs)return widthAtPoint(f,p);
   let h=closestPath(p,[ps],false,.00035);return h?{at:ds[h.j-1]+distance(h.p,ps[h.j-1])}:null
  });
  if(samples.some(q=>!q))throw Error('未能定位断口，笔画未提交');
  if(samples.at(-1).at<samples[0].at){samples.reverse();coords.reverse()}
  runs.push({start:samples[0].at,coords,samples})
 }
 if(runs.length===1&&runs[0].coords.length===ps.length&&runs[0].coords.every((p,i)=>!distance(p,ps[i])))return [f];
 return runs.sort((a,b)=>a.start-b.start).map(({coords,samples},i)=>{
  let z={...f,id:i?id():f.id,pts:coords};
  if(rs&&!f.canal)z=riverWidths(z,coords,samples.map(v=>v.r));
  return z
 })
}
let widthHover=null;
function widthTarget(p){
 if(!layerBy('river')?.visible||localOnly()&&!inRegion(p))return null;
 const list=groupsFor(doc.features).get('river')||[];let hit=null,best=Infinity;
 for(let o of list){
  if(o.canal||o.pts.length<2||!visibleObject(o)||o.path)continue;
  const max=memo(o,'maxWidth',()=>o.radii?.reduce((a,b)=>Math.max(a,b),0)||o.width||1);
  const h=closestPath(p,[o.pts],false,9/view.s+max);if(!h)continue;
  const r=atSegment(o.pts,riverRadii(o),h.j,h.p);
  if(h.d>r+9/view.s||h.d>=best)continue;
  const ds=chainage(o.pts),station=ds[h.j-1]+distance(h.p,o.pts[h.j-1]);
  const u=pointAlong(o.pts,station-5/view.s),v=pointAlong(o.pts,station+5/view.s),len=distance(u,v)||1;
  hit={o,station,p:h.p,r,normal:[(u[1]-v[1])/len,(v[0]-u[0])/len]};best=h.d
 }
 return hit
}
function beginWidth(e,p){
 if(blocked('river'))return;
 const h=widthTarget(p);if(!h)return toast('请在天然河道上左右拖动调宽，人工水道在属性中调线宽');
 highlight(h.o);const range=riverInk.reach/view.s,ds=chainage(h.o.pts),ps=h.o.pts.slice(),rs=riverRadii(h.o).slice();
 // Add interpolation samples for sparse two-point lines. Never move existing vertices.
 for(let k of [-1,-.75,-.5,-.25,0,.25,.5,.75,1]){
  let at=h.station+range*k;if(at<=0||at>=ds.at(-1))continue;
  let a=chainage(ps),j=a.findIndex(v=>v>=at);if(j<1||Math.min(a[j]-at,at-a[j-1])*view.s<.6)continue;
  const q=pt(...pointAlong(ps,at));rs.splice(j,0,atSegment(ps,rs,j,q));ps.splice(j,0,q); // the temporary list has changed
  caches.delete(ps)
 }
 gesture={k:'width',id:e.pointerId,h,range,start:p,ps,rs,r:h.r,now:rs,global:e.shiftKey};
 hud.setPointerCapture(e.pointerId);widthHover=h;requestPaint()
}
function adjustWidth(e){
 const g=gesture,h=g.h,p=sample(e),[nx,ny]=h.normal;
 const initial=(g.start[0]-h.p[0])*nx+(g.start[1]-h.p[1])*ny;
 const delta=(p[0]-g.start[0])*nx+(p[1]-g.start[1])*ny;
 let sign=Math.abs(initial)*view.s>1.4?Math.sign(initial):Math.sign(delta);
 if(Math.abs(delta)*view.s>.4)g.moved=true;
 const r=clamp(h.r+(e.altKey?-Math.abs(delta):delta*sign),.15/view.s,Math.max(200/view.s,h.r*2));g.r=r;
 g.global=e.shiftKey;
 const ds=chainage(g.ps);
 g.now=g.rs.map((v,i)=>{
  const f=g.global?1:Math.max(0,1-Math.abs(ds[i]-h.station)/g.range);
  return Math.max(.0001,v*(1+(r/h.r-1)*f*f*(3-2*f)))
 });
 queueOverlay()
}
function finishWidth(e){
 adjustWidth(e);const g=gesture;gesture=null;
 if(g.moved&&g.h.o===active()&&!blocked('river'))swap(g.h.o,riverWidths(g.h.o,g.ps,g.now));
 widthHover=widthTarget(sample(e));requestPaint()
}
function widthOverlay(c){
 const g=gesture?.k==='width'?gesture:null,h=g?.h||widthHover;
 if(!h||!visibleObject(h.o)||feature(h.o.id)!==h.o)return;
 const [x,y]=screen(...h.p),[nx,ny]=h.normal,r=(g?.r||h.r)*view.s;
 c.save();c.setLineDash([]);c.lineWidth=1.3;
 if(g){
  c.save();c.translate(W/2-view.x*view.s,H/2-view.y*view.s);c.scale(view.s,view.s);
  c.fillStyle=h.o.color||'#257ea7';c.fill(new Path2D(ribbonPath(g.ps,g.now)));c.restore()
 }
 c.strokeStyle='#004b85';c.fillStyle='#f8fcff';c.beginPath();c.moveTo(x-nx*(r+10),y-ny*(r+10));c.lineTo(x+nx*(r+10),y+ny*(r+10));c.stroke();
 for(let side of [-1,1]){
  c.beginPath();c.arc(x+side*nx*Math.max(r,3),y+side*ny*Math.max(r,3),3.1,0,7);c.fill();c.stroke()
 }
 c.restore();$('readout').hidden=false;$('readout').textContent='河宽  '+nice(2*r,1)+' px  ·  '+nice(2*r/view.s,4)+' 地图单位'+(g?.global?'  ·  整条缩放':'')
}

function widthPreview(input,rs){
 input.replaceChildren();const n=document.createElementNS('http://www.w3.org/2000/svg','svg');
 n.setAttribute('viewBox','0 0 200 28');n.setAttribute('preserveAspectRatio','none');
 let pts=[],high=.00001;
 for(let r of rs)high=Math.max(high,r);
 for(let i=0;i<rs.length;i++)pts.push([12+176*i/(rs.length-1||1),14]);
 const shape=document.createElementNS(n.namespaceURI,'path');
 shape.setAttribute('fill','#72c0ef');shape.setAttribute('d',ribbonPath(pts,rs.map(r=>r/high*10)));
 n.append(shape);input.append(n)
}
function riverProperties(p,o){
 if(o.canal){
  field(p,'水道线宽',round(o.width||1),'number',v=>swap(o,{width:v}),{min:.0001,max:1e5,step:'any'});return
 }
 const rs=riverRadii(o),mode=legacyFlow(o)?'随河程与汇流':o.widthMode==='d8'?'按汇水量':o.widthMode==='flat'?'固定宽度':o.widthMode==='pressure'?'笔压':o.widthMode==='flow'?'自然渐宽':'自定义';
 panelTitle(p,'河宽 · '+mode);
 let box=el('div','widthPreview');box.title='从左到右为上游至下游，纵向按最宽处归一化';p.append(box);widthPreview(box,rs);
 const row=panelRow(p);button(row,'局部调宽',()=>chooseTool('width'));button(row,'设置首尾…',()=>widthDialog(o));button(row,'等宽',()=>swap(o,riverWidths(o,o.pts,rs.map(()=>rs.at(-1)),'flat')));
 const unit={min:.0001,max:100000,step:'any'};
 let max=0;for(let v of rs)max=Math.max(max,v);
 field(p,'最宽处',round(max*2),'number',v=>swap(o,riverWidths(o,o.pts,rs.map(q=>q*v/(2*max)))),unit);
 note(p,'上游 '+nice(2*rs[0],4)+' → 下游 '+nice(rs.at(-1)*2,4)+' 地图单位');
 if(tool==='node'&&selectedNode?.object===o){
  const {j}=selectedNode;
  field(p,'节点河宽',round(rs[j]*2),'number',v=>{
   const next=rs.slice();next[j]=v/2;swap(o,riverWidths(o,o.pts,next));
   selectedNode={j,p:o.pts[j],ring:0,object:active()};properties();overlay()
  },unit)
 }
}
function widthDialog(o=active()){
 if(o?.type!=='river'||o.canal)return toast('请先选择一条天然河流');
 if(blocked('river'))return;
 modal('设置首尾河宽',p=>{
  const rs=riverRadii(o),ds=chainage(o.pts),unit={min:.0001,max:100000,step:'any'};
  const a=field(p,'上游宽度',round(2*rs[0]),'number',null,unit),b=field(p,'下游宽度',round(2*rs.at(-1)),'number',null,unit);
  const keep=field(p,'保留局部变化',true,'checkbox');
  const preview=el('div','widthPreview');p.append(preview);
  const widths=()=>keep.checked?rs.map((r,i)=>{
   const t=ds[i]/(ds.at(-1)||1);return r*.5*((1-t)*a.read()/rs[0]+t*b.read()/rs.at(-1))
  }):widthSeries(o.pts,a.read()*.5,b.read()*.5);
  const update=()=>widthPreview(preview,widths());a.oninput=b.oninput=keep.onchange=update;update();
  note(p,'单位为地图单位。保留局部变化时按河程插值缩放已有笔压、汇流和手工修饰，取消后按首尾值重建。');
  return()=>{if(!a.value||!b.value)throw Error('请填写首尾宽度');swap(o,riverWidths(o,o.pts,widths()))}
 })
}
function renderWetStroke(c,g){
 if(g.pts.length<2)return;
 const rs=sampledRiver(g.pts,g.radii,brushSize.river/2/view.s);
 c.save();c.translate(W/2-view.x*view.s,H/2-view.y*view.s);c.scale(view.s,view.s);
 c.fillStyle=riverInk.colour;c.fill(new Path2D(ribbonPath(g.pts,rs)));c.restore()
}

// A confluence is a coincident outlet on a channel, not a crossing of two lines.
// Preserve its fraction on the edited segment, including inserted/deleted vertices.
function moveConfluences(old,edited,node,del){
 const changed=new Map([[old,edited]]),queue=[[old,edited,node,del]];
 for(let [source,next,n,removed] of queue){
  const ps=source.pts,j=n.j;
  const start=Math.max(0,j-1),end=Math.min(ps.length-1,n.insert?j:j+1);
  if(end<=start)continue;
  const to=end+(n.insert?1:removed?-1:0);
  const affected=ps.slice(start,end+1),target=next.pts.slice(start,to+1);
  const box=expand(bounds(affected),.00024);
  for(const f of doc.features){
   if(changed.has(f)||f.type!=='river'||f.canal||f.pts.length<2)continue;
   const p=f.pts.at(-1);
   if(!overlaps(box,[...p,...p]))continue;
   const hit=closestPath(p,[affected],false,.00024);if(!hit)continue;
   let sub=target,t;
   if(removed){
    t=(chainage(affected)[hit.j-1]+distance(hit.p,affected[hit.j-1]))/(chainage(affected).at(-1)||1)
   }else{
    t=distance(hit.p,affected[hit.j-1])/(distance(affected[hit.j-1],affected[hit.j])||1);
    if(!n.insert)sub=target.slice(hit.j-1,hit.j+1)
   }
   const pos=sub.length===1?sub[0]:pt(...pointAlong(sub,t*chainage(sub).at(-1)));
   if(distance(pos,p)<.00012)continue;
   if(distance(pos,f.pts.at(-2))<.0001){toast('支流末段会重合，请换一个位置');return false}
   const points=f.pts.slice();points[points.length-1]=pos;
   if(!validPath(points.slice(-2)))return false;
   const moved=rebuildLine(f,points);
   changed.set(f,moved);queue.push([f,moved,{j:points.length-1},false])
  }
 }
 const count=changed.size-1;
 change({features:doc.features.map(f=>changed.get(f)||f)},count?'调整河道及 '+count+' 条支流':'调整河道节点');
 return true
}
function reversedRiver(o){
 const ps=o.pts.slice().reverse();
 if(!o.radii)return {...o,pts:ps};
 const rs=o.radii.slice().reverse();
 if(o.widthMode==='flow'){
  // Reverse the pressure samples relative to the gradient, not the gradient itself.
  const head=Number.isFinite(o.flowHead)?clamp(o.flowHead,.01,1):clamp(o.radii[0]/o.radii.at(-1),.01,1);
  const before=widthSeries(o.pts,head,1).reverse(),after=widthSeries(ps,head,1);
  return riverWidths({...o,flowHead:head},ps,rs.map((r,i)=>r*after[i]/before[i]),'flow')
 }
 return {...o,pts:ps,radii:rs}
}
