'use strict';
const roadSpeed={road:60,rail:110,route:32};
const travel={start:'',end:'',cost:'time',minutes:90,reach:5,mode:'all',result:null};
function trafficDefaults(l,o){
 return {speed:o.traffic?.speed??l.speed??roadSpeed[l.style]??40,one:o.traffic?.one||'both',grade:o.traffic?.grade||0,closed:!!o.traffic?.closed}
}
function transportLayer(l){return l?.kind==='line'&&(Object.hasOwn(roadSpeed,l.style)||l.network)&&!l.analysisResult}
function travelAttributes(p,o,l){
 const t=trafficDefaults(l,o);
 panelTitle(p,'通行规则');
 const edit=(s,k,type,opts)=>field(p,s,t[k],type,v=>swap(o,{traffic:{...t,[k]:v}}),opts);
 edit('车速 km/h','speed','number',{min:1,max:2000,step:'any'});
 edit('方向','one','select',{both:'双向',forward:'仅沿绘制方向',back:'仅逆绘制方向'});
 edit('层级','grade','number',{min:-20,max:20});
 edit('封闭','closed','checkbox');
 note(p,'跨层交叉不连通。桥、隧道与地面道路通过共同端点接驳。')
}
function transportGraph(lines,places,km,tolerance){
 const segs=[],nodes=[],ids=new Map(),stops=new Map();
 const node=(p,group)=>{
  let key=group+':'+pt(...p).join(',');
  if(!ids.has(key)){ids.set(key,nodes.length);nodes.push({p:pt(...p),edges:[]})}
  return ids.get(key)
 };
 const terminals=new Map();
 function terminal(p,key){
  const a=node(p,key),sig=pt(...p).join(',');
  if(!terminals.has(sig))terminals.set(sig,new Set());terminals.get(sig).add(a)
 }
 for(let r of lines){
  if(r.closed||r.pts.length<2)continue;
  terminal(r.pts[0],r.grade);terminal(r.pts.at(-1),r.grade);
  for(let i=1;i<r.pts.length;i++){
   const a=r.pts[i-1],b=r.pts[i],length=distance(a,b);if(length<.00005)continue;
   segs.push({a,b,r,length,x:Math.min(a[0],b[0]),max:Math.max(a[0],b[0]),y:Math.min(a[1],b[1]),bottom:Math.max(a[1],b[1]),cuts:[0,1]})
  }
 }
 if(!segs.length)throw Error('没有可通行的可见线路。先创建道路、铁路或航路。');
 const project=(s,p)=>((p[0]-s.a[0])*(s.b[0]-s.a[0])+(p[1]-s.a[1])*(s.b[1]-s.a[1]))/s.length**2;
 const at=(s,t)=>[s.a[0]+t*(s.b[0]-s.a[0]),s.a[1]+t*(s.b[1]-s.a[1])];
 const cuts=(s,t)=>{if(t>1e-9&&t<1-1e-9)s.cuts.push(t)};
 // Sweep segment extents along X. Intersections split analysis edges, never source features.
 segs.sort((a,b)=>a.x-b.x);
 let checks=0;
 for(let i=0;i<segs.length;i++){
  let a=segs[i],u=a.b[0]-a.a[0],v=a.b[1]-a.a[1];
  for(let j=i+1;j<segs.length&&segs[j].x<=a.max;j++){
   if(++checks>12000000)throw Error('交叉点过密，请隐藏无关线路后重试');
   let b=segs[j];if(a.r.grade!==b.r.grade||a.y>b.bottom||a.bottom<b.y)continue;
   let x=b.b[0]-b.a[0],y=b.b[1]-b.a[1],dx=b.a[0]-a.a[0],dy=b.a[1]-a.a[1],det=u*y-v*x;
   if(Math.abs(det)<1e-12){
    if(Math.abs(dx*v-dy*u)<1e-9){for(let p of [a.a,a.b])cuts(b,project(b,p));for(let p of [b.a,b.b])cuts(a,project(a,p))}
   }else{
    let t=(dx*y-dy*x)/det,h=(dx*v-dy*u)/det;
    if(t>=-1e-9&&h>=-1e-9&&t<=1+1e-9&&h<=1+1e-9){cuts(a,t);cuts(b,h)}
   }
  }
 }
 if(places.length*segs.length>24000000)throw Error('城镇与线路过多。请隐藏无关图层后重试。');
 for(let o of places){
  let p=[o.x,o.y],best=tolerance/km+1e-9,hit;
  for(let s of segs){
   if(s.x>p[0]+best)break;
   if(s.max<p[0]-best||s.y>p[1]+best||s.bottom<p[1]-best)continue;
   const t=clamp(project(s,p),0,1),q=at(s,t),d=distance(p,q);
   if(d<best){best=d;hit={s,t,q}}
  }
  if(hit){
   const {s,t,q}=hit;cuts(s,t);
   stops.set(o.id,{id:node(q,s.r.grade),offset:best*km,o})
  }
 }
 function edge(i,j,len,speed=1,name=''){
  nodes[i].edges.push({to:j,km:len,time:len*60/speed,name})
 }
 for(let group of terminals.values())if(group.size>1){
  const [a,...rest]=group;for(let b of rest){edge(a,b,0);edge(b,a,0)}
 }
 for(let s of segs){
  const r=s.r;s.cuts.sort((a,b)=>a-b);
  let i=node(s.a,r.grade);
  for(let t of s.cuts.slice(1)){
   const j=node(at(s,t),r.grade);if(i===j)continue;
   const len=distance(nodes[i].p,nodes[j].p)*km;
   if(r.one!=='back')edge(i,j,len,r.speed,r.name);
   if(r.one!=='forward')edge(j,i,len,r.speed,r.name);
   i=j
  }
 }
 return {nodes,stops}
}
function journeys(graph,start,cost='time'){
 const {nodes,stops}=graph,origin=stops.get(start);
 if(!origin)throw Error('起点超出接入距离，请检查路线或增大接入范围');
 const best=new Float64Array(nodes.length).fill(Infinity),prev=new Int32Array(nodes.length).fill(-1),via=[],heap=new AtlasHeap();
 heap.add(origin.id,0);best[origin.id]=0;
 while(heap.a.length){
  const [i,v]=heap.pop();if(v>best[i])continue;
  for(let e of nodes[i].edges){
   const z=v+e[cost];if(z>=best[e.to])continue;
   best[e.to]=z;prev[e.to]=i;via[e.to]=e;heap.add(e.to,z)
  }
 }
 function path(id){
  const dest=stops.get(id);if(!dest||!Number.isFinite(best[dest.id]))return null;
  let pts=[],roads=[],km=0,time=0;
  for(let j=dest.id;j!==-1;j=prev[j]){
   const e=via[j];if(e){km+=e.km;time+=e.time;if(e.name&&roads.at(-1)!==e.name)roads.push(e.name)}
   const p=nodes[j].p;if(!pts.length||distance(p,pts.at(-1)))pts.push(p)
  }
  return {pts:pts.reverse(),roads:roads.reverse(),km,time,offset:origin.offset+dest.offset}
 }
 return {best,path}
}
function travelPlaces(){
 return doc.features.filter(o=>(o.type==='marker'&&['city','capital','port','dot','star'].includes(o.icon)||o.type==='vector'&&pointObject(o))&&!o.hide&&layerBy(keyOf(o))?.visible&&!layerBy(keyOf(o)).analysisResult)
}
function updateTrip(action){
 const places=travelPlaces(),options={...travel};travel.result=null;
 try{
  const lines=doc.features.flatMap(o=>{
   const l=layerBy(o.layerId);return o.pts&&transportLayer(l)&&l.visible&&!o.hide&&(options.mode==='all'||l.style===options.mode)?[{pts:o.pts,name:geoName(o),...trafficDefaults(l,o)}]:[]
  });
  const graph=transportGraph(lines,places,doc.km,options.reach);
  const result={doc,action,n:graph.nodes.length,missing:places.length-graph.stops.size,lines:[],cities:[]};
  if(action==='path'){
   result.path=journeys(graph,options.start,options.cost).path(options.end);
   if(!result.path)throw Error(graph.stops.has(options.end)?'两地无法通行。请检查单行、封闭与立交层级。':'终点未接入路网');
   result.lines=[result.path.pts]
  }else{
   const best=journeys(graph,options.start).best;
   for(let [k,s] of graph.stops)if(best[s.id]<=options.minutes)result.cities.push({o:s.o,time:best[s.id]});
   result.cities.sort((a,b)=>a.time-b.time);
   for(let [i,n] of graph.nodes.entries())if(best[i]<options.minutes)for(let edge of n.edges){
    if(!edge.time)continue;
    const f=clamp((options.minutes-best[i])/edge.time,0,1),q=graph.nodes[edge.to].p;
    if(f===1&&edge.to<i&&graph.nodes[edge.to].edges.some(o=>o.to===i&&best[edge.to]+o.time<=options.minutes))continue;
    result.lines.push([n.p,pt(n.p[0]+(q[0]-n.p[0])*f,n.p[1]+(q[1]-n.p[1])*f)])
   }
  }
  travel.result=result
 }catch(e){travel.result={doc,error:e.message}}
 updateSpecialPanel('networkPanel');requestPaint()
}
function showTrip(c){
 const r=travel.result;if(!r||r.doc!==doc||r.error||$('networkPanel').hidden||hiddenWorkspace)return;
 c.save();c.strokeStyle='#0669db';c.fillStyle='#0062ca';c.lineWidth=5;c.globalAlpha=.78;c.lineJoin=c.lineCap='round';c.beginPath();
 for(let pts of r.lines){c.moveTo(...screen(...pts[0]));for(let i=1;i<pts.length;i++)c.lineTo(...screen(...pts[i]))}c.stroke();
 for(let {o} of r.cities){c.beginPath();c.arc(...screen(o.x,o.y),6,0,7);c.fill()}
 c.restore()
}
function tripLayer(r,points=false){
 const l=vectorLayer(points?'可达城市':r.path?'规划线路':'可达路段',points?'point':'line',{color:'#1671c4',width:points?5:4,labels:false,analysisResult:true});
 const base=()=>({type:'vector',layerId:l.id,id:id()});
 const fs=points?r.cities.map(({o,time})=>({...base(),name:geoName(o),x:o.x,y:o.y,attrs:{分钟:round(time)}})):
  r.lines.filter(p=>p.length>1).map((pts,i)=>({...base(),name:l.name+' '+(i+1),pts,attrs:r.path?{分钟:round(r.path.time),千米:round(r.path.km)}:{时限:travel.minutes}}));
 if(!fs.length)return toast('没有可写入的路段');
 makeLayer(l,fs,'保存'+l.name)
}
panelBuilders.networkPanel=p=>{
 const a=travelPlaces();
 const r=panelRow(p);for(let k of ['road','rail','route'])button(r,'＋ '+presets[k][0],()=>newLayerDialog(k));
 panelTitle(p,'起点与终点');
 if(!a.length){note(p,'用 S 标记城镇，或导入矢量点。选中线路可调整速度、方向、封闭与立交关系。');return}
 const choices=Object.fromEntries(a.map((o,i)=>[o.id,(i+1)+' · '+geoName(o)]));
 if(!Object.hasOwn(choices,travel.start))travel.start=a[0].id;
 if(!Object.hasOwn(choices,travel.end))travel.end=(a[1]||a[0]).id;
 function clear(){travel.result=null;updateSpecialPanel('networkPanel');requestPaint()}
 const opt=(s,k,v,type='select')=>field(p,s,travel[k],type,x=>{travel[k]=x;clear()},v);
 opt('起点','start',choices);opt('终点','end',choices);
 const z=panelRow(p);
 button(z,'交换两地',()=>{[travel.start,travel.end]=[travel.end,travel.start];clear()});
 for(let [s,k] of [['选中作起点','start'],['选中作终点','end']])button(z,s,()=>{travel[k]=selected;clear()}).disabled=!Object.hasOwn(choices,selected);
 opt('网络','mode',{all:'全部可见线路',road:'道路',rail:'铁路',route:'航路'});
 opt('接入 km','reach',{min:0,max:1e6,step:'any'},'number');
 opt('优化目标','cost',{time:'最短时间',km:'最短距离'});
 button(p,'计算路径',()=>updateTrip('path'),'action').disabled=travel.start===travel.end;
 panelTitle(p,'可达性');opt('时限 min','minutes',{min:1,max:1e7},'number');button(p,'分析可达范围',()=>updateTrip('reach'));
 const v=travel.result;
 if(v?.doc===doc){
  if(v.error)note(p,v.error);
  else{
   panelTitle(p,'分析结果');
   note(p,v.n+' 个路网节点 · '+v.missing+' 个地点未接入');
   if(v.path){
    note(p,nice(v.path.km)+' km  ·  '+nice(v.path.time)+' min\n'+v.path.roads.join(' → ')+'\n两端接入距离共 '+nice(v.path.offset)+' km');
   }else note(p,'可达 '+v.cities.length+' 处（含起点）');
   const row=panelRow(p);button(row,'写入线路',()=>tripLayer(v));if(!v.path)button(row,'写入城市',()=>tripLayer(v,true));button(row,'清除',clear);
   for(let {o,time} of v.cities.slice(0,100))button(p,geoName(o)+' · '+nice(time,1)+' min',()=>highlight(o,true))
  }
 }
 note(p,'按平面比例和定速估算。接入点投影至最近线路。接驳与换乘耗时未计入。同层交点连通，跨层需共用端点。')
};
