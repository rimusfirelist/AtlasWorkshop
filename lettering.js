'use strict';
function letteringDialog(o){
 const along=o.pts?.length>=2;
 modal(along?'沿路径排字':'标注位置与避让',p=>{
  const v=o.letter||{};
  const show=field(p,'标注模式',v.mode||(along?'path':'auto'),'select',null,along?{path:'沿线排字',off:'关闭'}:{auto:'自动避让',fixed:'固定偏移',off:'隐藏标注'});
  const title=along?field(p,'文字',v.text??o.name??'','text',null,{maxLength:200}):null;
  const size=along?field(p,'字号 px',v.size||13,'number',null,{min:5,max:120}):null;
  const x=field(p,along?'中心位置 %':'水平偏移 px',v.x??(along?50:0),'number',null,{min:along?0:-1000,max:along?100:1000,step:'any'});
  const y=field(p,along?'法向偏移 px':'垂直偏移 px',v.y??(along?-8:0),'number',null,{min:-1000,max:1000,step:'any'});
  const tracking=along?field(p,'字距 px',v.tracking??2,'number',null,{min:0,max:70,step:.5}):null;
  const pad=field(p,'安全距离 px',v.pad??2,'number',null,{min:0,max:70,step:.5});
  const color=field(p,'文字颜色',v.color||o.color||'#194058','color');
  const halo=field(p,'白色描边',v.halo??true,'checkbox');
  const force=field(p,'强制显示',v.force??false,'checkbox');
  note(p,along?'由路径切线确定每个字的方向。路径容不下文字时自动隐藏，放大可见。':'偏移独立于点坐标。固定偏移会保留文字位置，自动模式尝试多个候选位置。');
  return()=>{
   if(along&&show.value==='path'&&!title.value.trim())throw Error('请填写沿线文字');
   swap(o,{letter:{mode:show.value,text:title?.value,size:size?.read(),x:x.read(),y:y.read(),tracking:tracking?.read(),pad:pad.read(),color:color.value,halo:halo.checked,force:force.checked}})
  }
 })
}
function pathGlyphs(o,t){
 const a=o.letter,pts=o.pts;
 const lengths=memo(pts,'chainage',()=>{
  const run=[0];for(let i=1;i<pts.length;i++)run.push(run.at(-1)+distance(pts[i],pts[i-1]));return run
 });
 const total=lengths.at(-1),size=a.size/t,gap=a.tracking/t;
 const chars=Array.from(a.text),widths=chars.map(s=>size*(/^[ -~]$/.test(s)?.6:1));
 const width=widths.reduce((sum,w)=>sum+w+gap,0)-gap;
 if(!chars.length||width>total)return [];
 function at(d){
  let l=1,r=lengths.length-1;
  while(l<r){let m=(l+r)>>1;if(lengths[m]<d)l=m+1;else r=m}
  const u=pts[l-1],v=pts[l],f=clamp((d-lengths[l-1])/(lengths[l]-lengths[l-1]||1),0,1);
  return [u[0]+(v[0]-u[0])*f,u[1]+(v[1]-u[1])*f]
 }
 const mid=clamp(total*a.x/100,width/2,total-width/2),p=at(mid-width/2),q=at(mid+width/2);
 const dir=q[0]<p[0]?-1:1,glyphs=[];let cursor=mid-dir*width/2;
 for(let [i,ch] of chars.entries()){
  const w=widths[i],d=cursor+dir*w/2,u=at(d-dir*w/2),v=at(d+dir*w/2),theta=Math.atan2(v[1]-u[1],v[0]-u[0]);
  const [x,y]=at(d);glyphs.push({x:x-Math.sin(theta)*a.y/t,y:y+Math.cos(theta)*a.y/t,angle:theta*180/Math.PI,ch,size});cursor+=dir*(w+gap)
 }
 return glyphs
}
function validLetter(o,hex){
 const a=o.letter;
 return ['path','fixed','auto','off'].includes(a.mode)&&[a.x,a.y,a.pad].every(n=>Number.isFinite(n)&&Math.abs(n)<=1000)&&hex(a.color)&&
  (a.mode!=='path'||o.pts?.length>1&&typeof a.text==='string'&&a.text.length<=200&&a.size>=5&&a.size<=120&&Number.isFinite(a.tracking))
}
let legendBox=null;
function legendHit(e){
 if(!legendBox||!['select','legend'].includes(tool)||!doc.legend||!layerBy('legend')?.visible)return false;
 const b=stage.getBoundingClientRect(),{x,y,w,h}=legendBox;
 const dx=e.clientX-b.left-x,dy=e.clientY-b.top-y;
 return dx>=0&&dy>=0&&dx<=w&&dy<=h
}
function moveLegend(e){
 if(e.button!==0||!legendHit(e))return false;
 const b=stage.getBoundingClientRect(),{x,y,w,h}=legendBox;
 const dx=e.clientX-b.left-x,dy=e.clientY-b.top-y;
 if(blocked('legend'))return true;
 const ghost=el('div','legendGhost');stage.append(ghost);
 Object.assign(ghost.style,{width:w+'px',height:h+'px',left:x+'px',top:y+'px'});
 let pos=null;
 const move=v=>{
  if(Math.hypot(v.clientX-e.clientX,v.clientY-e.clientY)<3)return;
  const a=clamp(v.clientX-b.left-dx,0,Math.max(0,W-w)),c=clamp(v.clientY-b.top-dy,0,Math.max(0,H-h));
  pos=[a/Math.max(1,W-w),c/Math.max(1,H-h)];ghost.style.left=a+'px';ghost.style.top=c+'px'
 };
 const end=v=>{
  ghost.remove();window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);
  if(pos&&v.type==='pointerup')change({legendPos:pos},'移动图例');else chooseTool('legend')
 };
 window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);return true
}
