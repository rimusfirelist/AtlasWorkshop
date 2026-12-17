'use strict';
const comparison={view:null,drag:null,tick:0,cache:null};
function localOnly(){return !!scope&&$('editRange').value!=='linked'}
function syncRange(){
 const menu=$('editRange');
 menu.hidden=!scope;
 if(!scope||menu.dataset.region!==scope)menu.value='local';
 menu.dataset.region=scope;
 menu.classList.toggle('linked',menu.value==='linked')
}
function inRegion(p){
 const rings=reg(scope).rings;
 return contains(rings,p)||!!closestPath(p,rings,true,.00016)
}
function rangeWarning(){toast('超出当前政区 · 可在画布上方切换「跨区绘制」');return false}
function validPath(ps,closed=false){
 if(!localOnly())return true;
 const rs=reg(scope).rings;
 if(!ps.length||!inRegion(ps[0])||!inRegion(ps.at(-1)))return rangeWarning();
 if(closed?bool([ps],rs,'cut').length:ps.length>1&&lineSection(ps,rs,2).some(part=>part.some(p=>!inRegion(p))||!inRegion(pointAlong(part,sequenceLength(part,false)/2))))return rangeWarning();
 return true
}
function validGeometry(o){
 if(!localOnly())return true;
 if(o.rings)return !bool(o.rings,reg(scope).rings,'cut').length||rangeWarning();
 return validPath(o.pts||[[o.x,o.y]])
}
function viewWorld(c,w,h,v){
 asMap({...doc,legend:false,page:{north:false,scale:false},grid:null},'',()=>drawMap(c,w,h,v,false,false,true))
}
function paintNeighbours(c){
 if(!scope||$('editRange').value==='local')return;
 const inverse=new Path2D(),m=new DOMMatrix().translate(W/2-view.x*view.s,H/2-view.y*view.s).scale(view.s);
 inverse.rect(0,0,W,H);inverse.addPath(new Path2D(polygonD(reg(scope).rings)),m);
 c.save();c.clip(inverse,'evenodd');
 // Composite once so layer opacity inside the world renderer cannot erase the tint.
 const ref=el('canvas');ref.width=canvas.width;ref.height=canvas.height;
 const g=ref.getContext('2d');g.scale(dpr,dpr);viewWorld(g,W,H,view);
 c.globalAlpha=localOnly()?.34:1;c.drawImage(ref,0,0,W,H);c.restore()
}
function queueOther(){
 if(atlasDevice.touch||$('companion').hidden||comparison.tick)return;
 comparison.tick=requestAnimationFrame(()=>{comparison.tick=0;drawOther()})
}
function drawOther(){
 const node=$('otherMap'),w=node.clientWidth,h=node.clientHeight;
 if(!w||!h)return;
 const [a,b,u,v]=doc.bounds;
 const cam=comparison.view||{x:a+u/2,y:b+v/2,s:.92*Math.min(w/u,h/v)};
 const cache=comparison.cache;
 if(!cache||cache.doc!==doc||cache.w!==w||cache.h!==h||cache.dpr!==dpr||cache.view!==comparison.view){
  const off=el('canvas');off.width=node.width=Math.round(w*dpr);off.height=node.height=Math.round(h*dpr);
  const g=off.getContext('2d');g.scale(dpr,dpr);viewWorld(g,w,h,cam);
  comparison.cache={doc,w,h,dpr,view:comparison.view,cam,off}
 }
 const c=node.getContext('2d');c.setTransform(1,0,0,1,0,0);c.drawImage(comparison.cache.off,0,0);c.scale(dpr,dpr);
 const x=w/2+(view.x-cam.x-W/2/view.s)*cam.s,y=h/2+(view.y-cam.y-H/2/view.s)*cam.s;
 for(const [size,color] of [[3,'#ffffffc4'],[1.4,'#1261b1']]){
  c.lineWidth=size;c.strokeStyle=color;c.strokeRect(x,y,W*cam.s/view.s,H*cam.s/view.s)
 }
}
function comparisonState(){
 return $('companion').hidden?undefined:{open:true,camera:comparison.view&&{...comparison.view}}
}
function resetViews(state){
 oneShot=null;$('oneShot').hidden=true;
 $('editRange').value='local';comparison.cache=comparison.view=comparison.drag=null;
 const v=state?.camera;
 if(state?.open===true&&v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Math.abs(v.x)<=1e7&&Math.abs(v.y)<=1e7&&Number.isFinite(v.s))comparison.view={x:v.x,y:v.y,s:clamp(v.s,.0001,700)};
 setComparison(state?.open===true)
}
function setComparison(on){
 const b=$('second');
 $('companion').hidden=!on;
 b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.title=on?'关闭世界对照视口':'打开世界对照视口';
 if(!on)comparison.cache=null
}
function bootViews(){
 const b=$('second'),node=$('otherMap');
 glyphs.second='M3 4H21V20H3ZM13 4V20';b.append(svgIcon('second'));
 $('editRange').onchange=()=>{syncRange();refresh();toast(localOnly()?'编辑限制在当前政区':'允许跨区编辑 · 导出仍按本区裁切')};
 b.onclick=()=>{
  setComparison($('companion').hidden);resize();queueOther()
 };
 $('closeOther').onclick=b.onclick;$('frameOther').onclick=()=>{comparison.view=null;queueOther()};
 new ResizeObserver(queueOther).observe(node);
 node.onpointerdown=e=>{
  if(!comparison.cache)return;
  comparison.drag={x:e.clientX,y:e.clientY,cam:comparison.cache.cam};node.setPointerCapture(e.pointerId)
 };
 node.onpointermove=e=>{
  const d=comparison.drag;if(!d)return;
  const {x,y,s}=d.cam;comparison.view={x:x-(e.clientX-d.x)/s,y:y-(e.clientY-d.y)/s,s};queueOther()
 };
 node.onlostpointercapture=node.onpointercancel=()=>comparison.drag=null;
 node.onwheel=e=>{
  e.preventDefault();const cam=comparison.view||comparison.cache?.cam;if(!cam)return;
  const s=clamp(cam.s*Math.exp(-clamp(e.deltaY,-240,240)*.002),.0001,700);
  const k=1/cam.s-1/s;comparison.view={s,x:cam.x+(e.offsetX-node.clientWidth/2)*k,y:cam.y+(e.offsetY-node.clientHeight/2)*k};queueOther()
 };
 node.ondblclick=e=>{
  const cam=comparison.cache?.cam;if(!cam)return;
  view={s:view.s,x:cam.x+(e.offsetX-node.clientWidth/2)/cam.s,y:cam.y+(e.offsetY-node.clientHeight/2)/cam.s};requestPaint()
 }
}
