function readPressure(e,mode=tablet.driver){
 if(mode==='off')return 1;
 if((mode==='auto'||mode==='wintab')&&performance.now()-winStamp<110&&winPressure>0&&(mode==='wintab'||e.pointerType!=='pen'||e.pressure===.5))return winPressure;
 return e.pointerType==='pen'?clamp(e.pressure||.01,.01,1):1
}
function radius(e,k){
 const v=readPressure(e),pressure=tablet.enabled?tablet.low+(1-tablet.low)*Math.pow(v,tablet.gamma):1;
 return (brushSize[k]||1)*pressure/(view.s*2)
}
function sample(e){
 const b=stage.getBoundingClientRect();return world(e.clientX-b.left,e.clientY-b.top)
}
function pick(p){
 let tol=7/view.s;
 for(let f of doc.features.slice().reverse()){
  if(scope&&!contains(reg(scope).rings,p))continue;
  if(f.hide||!doc.layers.find(l=>l.id===f.type)?.visible)continue;
  if(f.x!=null&&distance(p,[f.x,f.y])<=tol*1.8)return f;
  if(f.rings&&contains(f.rings,p))return f;
  if(f.pts){
   let r=Math.max(tol,f.r||0);
   if(!overlaps(expand(bounds(f.pts),r),[...p,...p]))continue;
   if(distance(f.pts[0],p)<=r)return f;
   for(let j=1;j<f.pts.length;j++)if(distance(nearest(p,f.pts[j-1],f.pts[j]),p)<r)return f
  }
 }
 return currentRegions().find(f=>contains(f.rings,p))
}
function snap(p){
 let t=12/view.s,q=p;
 function test(ps,loop){
  if(!overlaps(bounds(ps),expand([...p,...p],t)))return;
  for(let i=loop?0:1;i<ps.length;i++){
   let z=nearest(p,ps[(i+ps.length-1)%ps.length],ps[i]),r=distance(p,z);
   if(r<t){q=z;t=r}
  }
 }
 for(let obj of doc.features){
  if(obj.type==='river')test(obj.pts,false);
  if(obj.type==='lake')obj.rings.forEach(l=>test(l,true))
 }
 doc.rings.forEach(l=>test(l,true));return q
}
function territory(shape,erase){
 const region=reg(regionId);
 if(!region||regionId===scope)return toast('请先选择或新建当前层的政区');
 if(blocked('region'))return;
 let mask=reg(region.parent)?.rings||doc.rings;
 let a=bool(mask,shape,'keep');
 if(!a.length)return toast('范围没有落在上级陆地内');
 let group=new Set(child(region.parent).filter(r=>erase?r===region:r!==region).map(r=>r.id));
 let regions=doc.regions.map(r=>{
  let rings;
  if(!erase&&r===region)rings=bool(r.rings,a,'add');
  else if(chain(r.id).some(t=>group.has(t.id)))rings=bool(r.rings,a,'cut');
  else return r;
  let z={...r,rings};
  if(rings.length&&(z.x==null||!contains(rings,[z.x,z.y])))[z.x,z.y]=center(bounds(rings));
  return z
 });
 change({regions},erase?'划出政区':'划入政区',regionId)
}
function splitRiver(f,mask){
 if(!overlaps(bounds(f.pts),bounds(mask)))return [f];
 let cp=new C.Clipper(),tree=new C.PolyTree();
 cp.AddPaths(convert([f.pts]),0,false);cp.AddPaths(convert(mask),1,true);cp.Execute(2,tree,0,0);
 return C.Clipper.OpenPathsFromPolyTree(tree).filter(o=>o.length>1).map((points,i)=>{
  let ps=points.map(v=>pt(v.X/K,v.Y/K)),w=f.width;
  if(distance(ps.at(-1),f.pts[0])<distance(ps[0],f.pts[0]))ps.reverse();
  let radii=f.radii?ps.map(p=>{let match=0,b=Infinity;f.pts.forEach((q,j)=>{let u=distance(p,q);if(u<b){b=u;match=j}});return f.radii[match]}):null;
  return {...f,info:'',pts:ps,radii,band:radii?outline(ps,radii):undefined,id:i?id():f.id}
 })
}
function applyShape(kind,mask){
 if(!mask.length)return;
 if(kind==='region'||kind==='subtract')return territory(mask,kind==='subtract');
 if(kind==='unridge'){
  if(blocked('ridge'))return;
  let features=doc.features.flatMap(f=>{
    if(f.type!=='ridge'||!overlaps(bounds(f.pts),bounds(mask)))return [f];
    if(f.pts.length===1)return contains(mask,f.pts[0])?[]:[f];
    return splitRiver(f,mask)
  });
  return change({features},'擦除山脉','')
 }
 if(kind==='wet'||kind==='arid'){
  let rings=bool(doc.rings,mask,'keep');
  if(rings.length)addObject({type:'pattern',name:kind==='wet'?'湿地':'旱区',style:kind==='wet'?'湿地':'旱区',rings});
  return
 }
 if(kind==='dry'){
  if(blocked('lake')||blocked('river'))return;
  const features=doc.features.flatMap(f=>{
   if(f.type==='river')return splitRiver(f,mask);
   if(f.type!=='lake')return [f];let rs=bool(f.rings,mask,'cut');return rs.length?[{...f,rings:rs}]:[]
  });change({features},'擦除水系','');return
 }
 if(kind==='lake'){
  const rings=bool(doc.rings,mask,'keep');if(!rings.length)return toast('请在陆地上绘制湖泊');
  addObject({type:'lake',name:'',rings});return
 }
 if(blocked('land'))return;
 const cut=kind==='cut';
 if(scope&&cut)mask=bool(reg(scope).rings,mask,'keep');
 const added=cut?[]:bool(mask,doc.rings,'cut');
 if(!cut&&!added.length)return;
 const touchedRegions=cut?doc.regions.filter(r=>r.rings.length&&overlaps(bounds(mask),bounds(r.rings))):chain(regionId||scope);
 if(touchedRegions.length&&blocked('region'))return;
 let regions=doc.regions.map(r=>{
  if(!touchedRegions.includes(r))return r;
  let rings=bool(r.rings,cut?mask:added,cut?'cut':'add'),z={...r,rings};if(z.x==null&&rings.length)[z.x,z.y]=center(bounds(rings));return z
 });
 change({rings:bool(doc.rings,mask,cut?'cut':'add'),regions},cut?'切去陆地':'添加陆地')
}
function closeOutline(){
 if(vertices.length<3)return toast('至少需要三个控制点');
 let ps=soften(smoothEdge?2:0,vertices,true);vertices=[];
 applyShape(['land','cut','lake','region','subtract','wet','arid'][$('operation').selectedIndex],calc([ps],[],'add'));overlay()
}
$('finish').onclick=closeOutline;
function commitStroke(g){
 let {pts,radii,k}=g;
 if(k==='warp'){
  if(blocked('land')||blocked('region'))return;
  let start=pts[0],end=pts.at(-1),r=Math.max(...radii);
  let shift=rs=>dragCoast(rs,start,end,r);
  change({rings:shift(doc.rings),regions:doc.regions.map(a=>({...a,rings:shift(a.rings)}))},'推拉岸线');return
 }
 if(k==='river'||k==='border'){
  if(pts.length<2)return;
  if(ink.snap&&k==='river')pts[pts.length-1]=snap(pts.at(-1));
  let width=2*radii.reduce((s,n)=>s+n,0)/radii.length;
  if(k==='river')addObject({type:k,pts,width,color:'#257ea7',radii,band:outline(pts,radii)});
  else addObject({type:k,pts,width,role:ink.style,color:ink.style==='停火线'?'#9c3346':'#56495b'});
 }else if(k==='ridge'){
  let r=brushSize.ridge*.5/view.s,high=radii.map(w=>Math.max(.1,ink.high*w/r));
  addObject({type:k,pts,r:Math.max(...radii),high,steep:ink.steep,side:ink.side,profile:ink.profile||ink.rise});
 }else applyShape(k==='region'&&$('operation').selectedIndex?'subtract':k,outline(pts,radii))
}
function overlay(){
 const c=hctx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
 if(vertices.length){
  let r=cursor?vertices.concat([cursor]):vertices;
  c.beginPath();for(let q of (tool==='edge'&&smoothEdge?soften(2,r,true):r))c.lineTo(...screen(...q));
  if(tool==='edge'){c.closePath();c.fillStyle='#29a78c38';c.fill('evenodd')}
  c.strokeStyle='#006756';c.lineWidth=1.8;c.stroke();
  c.fillStyle='#fdf9e9';for(let q of vertices){c.beginPath();c.arc(...screen(...q),3.2,0,7);c.fill();c.stroke()}
  if(tool==='measure'){
   let total=r.slice(1).reduce((n,a,i)=>n+distance(a,r[i]),0)*doc.km;
   $('status').textContent='累计约 '+total.toFixed(2)+' km · '+vertices.length+' 点'
  }
 }
 if(!gesture||!gesture.pts)return;
 let {k,pts,radii}=gesture;
 if(k==='select'||k==='warp'){
  let [x,y]=screen(...pts.at(-1));c.beginPath();c.moveTo(...screen(...pts[0]));c.lineTo(x,y);c.strokeStyle='#007a62';c.stroke();
  c.fillStyle='#173f48';c.font='bold 15px Microsoft YaHei';c.fillText(k==='select'?gesture.object?.text||gesture.object?.name||'移动':'推拉',x+6,y-6);return
 }
 c.save();c.globalAlpha=.72;c.lineJoin=c.lineCap='round';
 c.strokeStyle=c.fillStyle=({unridge:'#faebce',cut:doc.sea,land:reg(regionId)?.color||doc.land,dry:'#fff6e0',lake:'#5fafd7',river:'#16769d',region:reg(regionId)?.color,border:'#634152',ridge:'#756047'})[k]||'#15776a';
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
 $('point').textContent=p.map(n=>n.toFixed(1)).join(' , ');
 let k=gesture?.k||tool,r=radius(e,k)*view.s,b=$('pointer');b.hidden=!brushSize[k]||space;
 b.style.left=x+'px';b.style.top=y+'px';b.style.width=b.style.height=Math.max(3,(e.buttons?r*2:brushSize[k]||0))+'px'
}
function addSample(e,last=false){
 const g=gesture,p=sample(e),a=g.pts.at(-1),r=radius(e,g.k),s=view.s;
 if(g.k==='select'||g.k==='warp'){g.pts[1]=p;return}
 if(distance(a,p)*s<(last?.2:Math.max(.88,r*s*.15)))return;
 let f=last?1:1-tablet.stabilize*.81;
 g.pts.push(pt(a[0]+f*(p[0]-a[0]),a[1]+f*(p[1]-a[1])));g.radii.push(last?g.radii.at(-1):r)
}
hud.oncontextmenu=e=>e.preventDefault();
hud.onpointerdown=e=>{
 if(gesture)return;
 const p=sample(e);let k=space||e.button===1||e.button===2||e.pointerType==='touch'?'pan':tool;
 if(e.pointerType==='pen'&&(e.button===5||e.buttons===32))k=['river','lake'].includes(tool)?'dry':tool==='ridge'?'unridge':'cut';
 dot(e);document.activeElement?.blur();
 if(e.altKey&&k==='ridge')k='unridge';
 if(e.altKey&&k!=='pan'&&k!=='unridge'){let r=currentRegions().find(o=>contains(o.rings,p));if(r)highlight(r);else{regionId=scope;selected=scope;refresh()}return}
 if(k==='edge'||k==='measure'){if(!vertices.length||distance(p,vertices.at(-1))*view.s>1.5)vertices.push(p);overlay();return}
 if(k==='marker'||k==='label'){
  if(blocked(k))return;
  modal(k==='marker'?'添加地图符号':'添加文字',a=>{
   const name=field(a,'名称','','text',null,{maxLength:90,placeholder:k==='marker'?'可以只放符号':'填写地名'});
   const icon=k==='marker'?field(a,'图形',ink.icon,'select',null,icons):null;
   return()=>{if(k==='label'&&!name.value.trim())return false;
    addObject({type:k,x:p[0],y:p[1],size:ink.size/view.s,text:name.value,custom:true,color:ink.color,icon:icon?.value})
   }
  });return
 }
 let object=k==='select'?pick(p):null;
 gesture={k,object,pts:[p],radii:[radius(e,k)],id:e.pointerId,x:e.clientX,y:e.clientY,start:view};
 hud.setPointerCapture(e.pointerId);if(k==='pan')hud.style.cursor='grabbing';queueOverlay()
};
hud.onpointermove=e=>{
 dot(e);if(!gesture){if(vertices.length)queueOverlay();return}
 if(e.pointerId!==gesture.id)return;
 let g=gesture;
 if(g.k==='pan'){let s=g.start;view={...s,x:s.x+(g.x-e.clientX)/s.s,y:s.y+(g.y-e.clientY)/s.s};fastView();return}
 let events=e.getCoalescedEvents?.()||[];for(let v of events.length?events:[e])addSample(v);queueOverlay()
};
hud.onpointerup=e=>{
 if(!gesture||gesture.id!==e.pointerId)return;
 const g=gesture;
 if(g.k!=='pan')addSample(e,true);gesture=null;
 if(g.k==='pan'){hud.style.cursor=tool==='pan'?'grab':tool==='select'?'default':'crosshair';requestPaint()}
 else if(g.k==='select'){
  if(g.object){
   let o=g.object;highlight(o);
   if(g.pts.length>1&&distance(...g.pts)*view.s>3&&(o.text!=null||!o.type||o.name&&o.x!=null)){
    const [x,y]=g.pts[1];swap(o,{x,y})
   }
  }else{selected='';regionId=scope;layer='';refresh()}
 }else try{commitStroke(g)}catch(err){console.error(err);toast('笔画未提交，原数据已保留')}
 $('meter').value=0;overlay()
};
hud.onpointercancel=()=>{gesture=null;overlay();requestPaint()};
hud.onpointerleave=()=>$('pointer').hidden=true;
hud.ondblclick=e=>{if(tool==='edge')closeOutline();else if(tool==='select'){const r=currentRegions().find(r=>contains(r.rings,sample(e)));if(r)enter(r.id)}};
hud.onwheel=e=>{e.preventDefault();if(!gesture){let b=stage.getBoundingClientRect();zoomAt(Math.exp(-clamp(e.deltaY,-200,200)*.00195),e.clientX-b.left,e.clientY-b.top)}};
window.addEventListener('keydown',e=>{
 if($('modal').open||e.target.matches('input,textarea,select'))return;
 let key=e.key.toLowerCase();
 if(e.ctrlKey||e.metaKey){
  if(['s','o','n','z','y','e'].includes(key))e.preventDefault();
  if(key==='z'||key==='y'){if(vertices.length&&key==='z'&&!e.shiftKey){vertices.pop();overlay()}else rewind(e.shiftKey||key==='y')}
  else if(['s','o','n','e'].includes(key))$(({s:'save',o:'open',n:'new',e:'export'})[key]).click();
  return
 }
 if(key===' '){space=true;e.preventDefault();return}
 if(key==='escape'){gesture=null;vertices=[];overlay();requestPaint();return}
 if(key==='backspace'){vertices.pop();overlay();return}
 if(key==='enter'&&tool==='edge')closeOutline();
 if(key==='delete')discard(active());
 if(key==='f')fit();
 if(key==='['||key===']'){$('diam').value=+$('diam').value+(key==='['?-2:2);$('diam').oninput()}
 for(let [k,d]of Object.entries(tools))if(!e.repeat&&d[1].toLowerCase()===key)chooseTool(k)
});
window.addEventListener('keyup',e=>{if(e.key===' ')space=false});
window.addEventListener('blur',()=>{space=false;gesture=null;overlay()});
