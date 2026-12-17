'use strict';
// Shared administrative edges are derived geometry. No border features are appended by G.
const boundaryKinds={
 国界:['#514157',1.9,[9,3,1.6,3]],省界:['#785973',1.45,[8,3,2,3,2,3]],
 市界:['#805f70',1.2,[5,2.6,1,2.6]],县界:['#827076',1,[4,3]],
 乡镇界:['#86767a',.9,[.7,2.6]],争议界:['#a56250',1.55,[4,4]],
 停火线:['#a33e55',1.75,[10,3,3,3]],实线:['#485564',1.15,[]],隐藏:['#485564',1,[]]
};
const linkedBorder='随层级';
const boundaryNames=Object.fromEntries(Object.keys(boundaryKinds).map(k=>[k,k]));
const manualBorders={...boundaryNames,长城:'长城'};
delete manualBorders.隐藏;
function manualChoices(){
 return {[linkedBorder]:linkedBorder+' · '+boundaryStyle().kind,...manualBorders}
}
function boundaryDepth(parent=scope){return chain(parent).length+1}
function presetBoundary(kind){
 const [color,width]=boundaryKinds[kind];return {kind,color,width}
}
function defaultBoundary(depth){
 return presetBoundary(['国界','省界','市界','县界','乡镇界'][Math.min(4,depth-1)])
}
function boundaryStyle(parent=scope){
 const depth=boundaryDepth(parent);
 return reg(parent)?.childBorder||doc.boundaryStyles?.[depth]||defaultBoundary(depth)
}
function borderRole(){return ink.style===linkedBorder?boundaryStyle().kind:ink.style}
function borderDash(kind,scale=1){
 return Object.hasOwn(boundaryKinds,kind)?boundaryKinds[kind][2].map(n=>n*scale):[]
}
function validateBoundaryStyles(model,ok){
 const valid=s=>s&&typeof s.kind==='string'&&Object.hasOwn(boundaryKinds,s.kind)&&typeof s.color==='string'&&/^#[a-f0-9]{6}$/i.test(s.color)&&Number.isFinite(s.width)&&s.width>=.25&&s.width<=8;
 if(model.boundaryStyles!==undefined){
  ok(model.boundaryStyles&&typeof model.boundaryStyles==='object'&&!Array.isArray(model.boundaryStyles));
  for(const [k,v] of Object.entries(model.boundaryStyles))ok(/^[1-9]\d{0,5}$/.test(k)&&valid(v))
 }
 for(const r of model.regions)if(r.childBorder!==undefined)ok(valid(r.childBorder))
}
function boundaryDialog(depth=boundaryDepth(),parent=scope){
 const here=reg(parent);
 modal('政区交界',p=>{
  const drafts={...doc.boundaryStyles};
  const max=doc.regions.reduce((n,r)=>Math.max(n,chain(r.id).length),Math.max(5,depth,...Object.keys(drafts).map(Number)));
  const choices=Object.fromEntries(Array.from({length:Math.min(max,256)},(_,i)=>[i+1,'第 '+(i+1)+' 级 · '+(drafts[i+1]||defaultBoundary(i+1)).kind]));
  if(depth>256)choices[depth]='第 '+depth+' 级';
  if(here)choices.local='仅「'+here.name+'」的下级';
  const level=field(p,'适用范围',here?.childBorder?'local':String(depth),'select',null,choices);
  const inherit=field(p,'跟随同级设置',!here?.childBorder,'checkbox');
  const kind=field(p,'交界类型','','select',null,boundaryNames);
  const color=field(p,'颜色','#514157','color');
  const width=field(p,'线宽 / px',1.9,'range',null,{min:.25,max:8,step:.05});
  const sample=el('canvas','boundaryPreview');sample.width=720;sample.height=98;p.append(sample);
  const reset=button(p,'恢复本级默认值',()=>{
   if(level.value==='local')local=undefined;else delete drafts[level.value];
   load()
  });
  let local=here?.childBorder;
  const setting=()=>level.value==='local'?local||drafts[depth]||defaultBoundary(depth):drafts[level.value]||defaultBoundary(+level.value);
  function refresh(){
   const ctx=sample.getContext('2d'),s=setting();
   ctx.fillStyle='#ecdbb9';ctx.fillRect(0,0,720,49);ctx.fillStyle='#d9dcc0';ctx.fillRect(0,49,720,49);
   ctx.lineCap='round';ctx.lineWidth=s.width*2;ctx.strokeStyle=s.color;ctx.setLineDash(borderDash(s.kind,2));ctx.beginPath();ctx.moveTo(0,49);ctx.lineTo(720,49);
   if(s.kind!=='隐藏')ctx.stroke()
  }
  function load(){
   const override=level.value==='local',s=setting();
   if(!override)level.selectedOptions[0].text='第 '+level.value+' 级 · '+s.kind;
   inherit.parentElement.hidden=!override;inherit.checked=!local;
   kind.value=s.kind;kind.disabled=override&&!local;
   color.value=s.color;width.value=s.width;width.oninput();
   color.disabled=width.disabled=kind.disabled||s.kind==='隐藏';
   reset.textContent=override?'恢复跟随同级':'恢复本级默认值';refresh()
  }
  function write(value){
   if(level.value==='local')local=value;else drafts[level.value]=value;refresh()
  }
  level.onchange=load;inherit.onchange=()=>{local=inherit.checked?undefined:{...setting()};load()};
  kind.onchange=()=>{write(presetBoundary(kind.value));load()};
  color.oninput=()=>write({...setting(),color:color.value});
  width.addEventListener('input',()=>write({...setting(),width:width.read()}));
  load();note(p,'政区画笔和切分工具按相邻政区的公共边生成界线。海岸、未分配的空地和上级外框不计为同级交界。手工绘制的独立界线保留。');
  return ()=>{
   const patch={boundaryStyles:drafts};
   if(here&&local!==here.childBorder){
    if(protectedRegion(here)||blocked('region'))throw Error('请先显示并解锁上级政区');
    patch.regions=doc.regions.map(r=>r===here?{...r,childBorder:local}:r)
   }
   return change(patch,'设置政区交界')!==false
  }
 },'应用')
}

// Compare spans on integer supporting lines, not vertex counts. One long side can
// meet several shorter sides. Intersections at a single point never create a border.
function sharedBorders(peers){
 const lines=new Map(),edges=[],graph=new Map();
 function gcd(a,b){while(b){const t=a%b;a=b;b=t}return a}
 for(let i=0;i<peers.length;i++){
  const rs=peers[i].rings;
  const neighbours=peers.filter((r,j)=>i!==j&&r.rings.length&&overlaps(bounds(rs),bounds(r.rings))).map(r=>bounds(r.rings));
  if(!neighbours.length)continue;
  for(const ring of rs){
   const near=neighbours.filter(box=>overlaps(box,bounds(ring)));
   if(!near.length)continue;
   for(let j=0;j<ring.length;j++){
    const a=ring[j],b=ring[(j+1)%ring.length];
    if(!near.some(box=>Math.max(a[0],b[0])>=box[0]&&Math.min(a[0],b[0])<=box[2]&&Math.max(a[1],b[1])>=box[1]&&Math.min(a[1],b[1])<=box[3]))continue;
    const x=Math.round(a[0]*K),y=Math.round(a[1]*K),u=Math.round(b[0]*K),v=Math.round(b[1]*K);
    let dx=u-x,dy=v-y;if(!dx&&!dy)continue;
    const g=gcd(Math.abs(dx),Math.abs(dy))*(dx<0||!dx&&dy<0?-1:1);dx/=g;dy/=g;
    const n=dx*y-dy*x;
    const key=dx+','+dy+','+(Number.isSafeInteger(n)&&Number.isSafeInteger(dx*y)&&Number.isSafeInteger(dy*x)?n:BigInt(dx)*BigInt(y)-BigInt(dy)*BigInt(x));
    const s=dx?x:y,e=dx?u:v;
    const side={i,start:Math.min(s,e),end:Math.max(s,e),a:s<e?a:b,b:s<e?b:a};
    const other=lines.get(key);
    if(!other)lines.set(key,side);
    else if(Array.isArray(other))other.push(side);
    else lines.set(key,[other,side])
   }
  }
 }
 function attach(p,i){
  const k=p.join(',');if(!graph.has(k))graph.set(k,[]);
  graph.get(k).push(i);return k
 }
 for(const group of lines.values()){
  if(!Array.isArray(group))continue;
  const events=group.flatMap(s=>[[s.start,1,s.i,s.a],[s.end,-1,s.i,s.b]]).sort((a,b)=>a[0]-b[0]);
  const owners=new Map();let last=null;
  for(const ev of events){
   const [pos,add,i,p]=ev;
   if(owners.size>1&&last&&last[0]<pos){
    const a=last[3],id=edges.length;
    edges.push({pts:[a,p],key:[attach(a,id),attach(p,id)]})
   }
   const count=(owners.get(i)||0)+add;
   if(count)owners.set(i,count);else owners.delete(i);
   last=ev
  }
 }
 // Stitch degree-two junctions so dashes continue across control points.
 const paths=[];
 function trace(index,start){
  const path=[];
  while(index!==undefined&&!edges[index].used){
   const e=edges[index],dir=e.key[0]===start?0:1;
   e.used=true;if(!path.length)path.push(e.pts[dir]);path.push(e.pts[1-dir]);
   start=e.key[1-dir];const next=graph.get(start);if(next.length!==2)break;
   index=next[0]===index?next[1]:next[0]
  }
  if(path.length>1)paths.push(path)
 }
 for(const [k,list] of graph)if(list.length!==2)for(const i of list)trace(i,k);
 for(let i=0;i<edges.length;i++)if(!edges[i].used)trace(i,edges[i].key[0]);
 return paths
}
function boundaryPaths(peers,parent){
 return memo(doc.regions,'shared:'+parent,()=>sharedBorders(peers))
}
