'use strict';
tools.recoast=['重画海岸','','M2 17Q5 7 11 12T22 7M3 20L5 17M18 5L21 3M7 7Q11 2 15 7','从岸边起笔，回到同段海岸松笔 · 只替换两端间较短的一段'];
toolVariants.warp=()=>[['推拉岸线','W',()=>chooseTool('warp')],['重画海岸','',()=>chooseTool('recoast')]];
pathModes.recoast='free';
const penModes={line:'straight',polygon:'straight',edge:'straight'};
const handles=new WeakMap();
function penEnabled(k=tool){return (pathModes[k]||penModes[k]||tips[k])==='bezier'}
function pullHandle(g,e){
 const p=sample(e);
 if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<3)handles.delete(g.anchor);
 else handles.set(g.anchor,[p[0]-g.anchor[0],p[1]-g.anchor[1]]);
 queueOverlay()
}
function handleOverlay(c){
 c.save();c.strokeStyle='#1764ad';c.fillStyle='#fff';c.lineWidth=1.15;
 for(const p of vertices){
  const d=handles.get(p);if(!d)continue;
  const a=screen(p[0]-d[0],p[1]-d[1]),b=screen(p[0]+d[0],p[1]+d[1]);
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
  for(const [x,y] of [a,b]){c.fillRect(x-3,y-3,6,6);c.strokeRect(x-3,y-3,6,6)}
 }
 c.restore()
}
// Adaptively flatten cubics to ordinary editable geometry at commit time.
function penPath(points,closed=false){
 if(!penEnabled()||points.length<2)return points;
 const out=[points[0]],mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],tol=.35/view.s;
 function segment(a,b,c,d,depth){
  if(depth>=10||Math.max(distance(b,nearest(b,a,d)),distance(c,nearest(c,a,d)))<=tol){
   if(distance(d,out.at(-1))>.0001)out.push(pt(...d));return
  }
  const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),u=mid(ab,bc),v=mid(bc,cd),m=mid(u,v);
  segment(a,ab,u,m,depth+1);segment(m,v,cd,d,depth+1)
 }
 for(let j=1;j<points.length+Number(closed);j++){
  const a=points[j-1],d=points[j%points.length],h=handles.get(a)||[0,0],i=handles.get(d)||[0,0];
  segment(a,[a[0]+h[0],a[1]+h[1]],[d[0]-i[0],d[1]-i[1]],d,0)
 }
 if(closed&&distance(out.at(-1),out[0])<.0001)out.pop();
 return out
}
function coastArc(r,a,b){
 const out=[a.p],n=r.length;
 if(a.j!==b.j||distance(r[a.j],a.p)<distance(r[b.j],b.p)){
  let j=a.j;
  do{out.push(r[j]);j=(j+1)%n}while(j!==b.j)
 }
 out.push(b.p);return out
}
function coastAnchors(points){
 const tol=15/view.s;
 return [points[0],points.at(-1)].map(p=>closestPath(p,doc.rings,true,tol))
}
function coastPreview(c,ps){
 if(!ps.length)return;
 const [a,b]=coastAnchors(ps);
 c.save();c.lineWidth=2;c.strokeStyle='#096ac2';c.beginPath();
 for(const p of ps)c.lineTo(...screen(...p));c.stroke();
 for(const [i,h] of [a,b].entries()){
  const [x,y]=screen(...(h?.p||ps[i?ps.length-1:0]));
  c.fillStyle=h&&(!i||a?.ring===b.ring)?'#008a60':'#bc3c30';c.strokeStyle='white';c.beginPath();c.arc(x,y,5,0,7);c.fill();c.stroke()
 }
 c.restore()
}
function replaceCoast(points){
 if(blocked('land')||!points.length)return;
 const [a,b]=coastAnchors(points);
 if(!a||!b||a.ring!==b.ring||distance(a.p,b.p)*view.s<3)return toast('两端需要落在同一条海岸附近，绿色圆点表示已吸附');
 const ring=doc.rings[a.ring],ab=coastArc(ring,a,b),ba=coastArc(ring,b,a);
 const reverse=sequenceLength(ab)>sequenceLength(ba),old=reverse?ba:ab,rest=reverse?ab:ba;
 const stroke=[a.p,...points.slice(1,-1),b.p];if(reverse)stroke.reverse();
 const fresh=stroke.concat(rest.slice(1,-1));
 const fixed=calc([fresh],[],'add');
 if(fixed.length!==1||Math.abs(area(fixed)-area([fresh]))>Math.max(.001,area(fixed)*1e-8))return toast('新岸线发生交叉，请缩短笔画再试');
 const delta=calc([stroke.concat(old.slice(1,-1).reverse())],[],'add');
 if(!delta.length)return toast('两端之间没有可替换的面积');
 const others=doc.rings.filter(r=>r!==ring&&overlaps(bounds(r),bounds(delta)));
 // The edit may sit inside a parent ring (an inland sea). Reject contact with a sibling island.
 for(const r of others){
  if(lineSection([...r,r[0]],delta).length||contains(delta,r[0]))return toast('这笔会碰到另一条岸线，已保留原图')
 }
 const cut=bool(doc.rings,delta,'keep'),added=bool(delta,doc.rings,'cut');
 if(localOnly()&&(bool(cut,reg(scope).rings,'cut').length||!old.every(inRegion)))return rangeWarning();
 const touched=doc.regions.filter(r=>r.rings.length&&overlaps(bounds(r.rings),bounds(delta)));
 if(touched.length&&blocked('region'))return;
 const gains=new Map();
 for(const piece of added){
  const p=interiorPoint([piece]),hit=closestPath(p,[old],false,Infinity);
  const owners=touched.filter(r=>closestPath(hit.p,r.rings,true,.001)||contains(r.rings,hit.p));
  // An ambiguous international border must not award the same new land to two siblings.
  if(new Set(owners.map(r=>r.parent)).size<owners.length)return toast('新岸线跨越区界，请分两笔重画');
  for(const r of owners){if(!gains.has(r))gains.set(r,[]);gains.get(r).push(piece)}
 }
 const regions=doc.regions.map(r=>{
  if(!touched.includes(r))return r;
  const rings=bool(bool(r.rings,cut,'cut'),gains.get(r)||[],'add');
  return {...r,rings}
 });
 change({rings:doc.rings.map(r=>r===ring?fixed[0]:r),regions},'局部重画海岸')
}
