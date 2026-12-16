'use strict';
// Cell centres use document coordinates. Vertical distances are always metres.
const terrainUI={mode:'raise',strength:160,flat:300,threshold:0,probe:null};
function resetTerrainUI(){terrainUI.probe=null;terrainUI.threshold=0}
function validGrid(d){
 return d&&[d.nx,d.ny].every(n=>Number.isInteger(n)&&n>=2)&&d.nx*d.ny<=1048576&&
 [d.x,d.y,d.cell].every(Number.isFinite)&&d.cell>=.0001&&Math.max(Math.abs(d.x),Math.abs(d.y))+Math.max(d.nx,d.ny)*d.cell<=1e7&&
 Array.isArray(d.z)&&d.z.length===d.nx*d.ny&&d.z.some(Number.isFinite)&&d.z.every(z=>z===null||Number.isFinite(z)&&Math.abs(z)<=1e6)
}
function readASC(data,unit=1){
 const values=data.trim().split(/\s+/),head={};let k=0;
 while(/^(ncols|nrows|xllcorner|yllcorner|xllcenter|yllcenter|cellsize|nodata_value)$/i.test(values[k])){
  head[values[k++].toLowerCase()]=Number(values[k++])
 }
 const {ncols:nx,nrows:ny,cellsize:c,nodata_value:na=-9999}=head;
 if(nx*ny!==values.length-k||nx*ny>1048576)throw Error('请检查行列数。支持最多 1,048,576 个格点。');
 let d={nx,ny,cell:c/unit,x:(head.xllcorner??head.xllcenter-c/2)/unit,y:-((head.yllcorner??head.yllcenter-c/2)+ny*c)/unit,
  z:values.slice(k).map(v=>+v===na?null:+v),source:'ASC'};
 if(!validGrid(d))throw Error('无效高程网格，请检查原点、像元尺寸、单位和数据范围');return d
}
function writeASC(d,unit=1){
 const na=-9999999;
 const lines=['ncols '+d.nx,'nrows '+d.ny,'xllcorner '+d.x*unit,'yllcorner '+(-(d.y+d.ny*d.cell)*unit),'cellsize '+d.cell*unit,'NODATA_value '+na];
 for(let i=0;i<d.z.length;i+=d.nx)lines.push(d.z.slice(i,i+d.nx).map(v=>v??na).join(' '));
 return lines.join('\n')
}
function cellAt(d,[x,y]){
 const col=Math.floor((x-d.x)/d.cell),row=Math.floor((y-d.y)/d.cell);
 return col<0||col>=d.nx||row<0||row>=d.ny?-1:row*d.nx+col
}
function cellPoint(d,i){return pt(d.x+(i%d.nx+.5)*d.cell,d.y+(Math.floor(i/d.nx)+.5)*d.cell)}
function gridStats(d){return memo(d.z,'stats',()=>{
 let min=Infinity,max=-Infinity,n=0;for(let z of d.z)if(z!=null){n++;min=Math.min(min,z);max=Math.max(max,z)}
 return {min,max,n}
})}
// Even-odd scan conversion includes interior holes. No per-cell polygon lookups.
function landCells(d,rings){
 const {nx,ny,cell}=d,rows=Array.from({length:ny},()=>[]),mask=new Uint8Array(nx*ny);
 if(!rings.length)return mask.fill(1);
 for(let r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){
  let [x,y]=r[i],[u,v]=r[j];if(y===v)continue;
  let top=Math.max(0,Math.ceil((Math.min(y,v)-d.y)/cell-.5)),bottom=Math.min(ny,Math.ceil((Math.max(y,v)-d.y)/cell-.5));
  for(let t=top;t<bottom;t++)rows[t].push((x+(u-x)*(d.y+(t+.5)*cell-y)/(v-y)-d.x)/cell-.5)
 }
 rows.forEach((xs,row)=>{xs.sort((a,b)=>a-b);for(let i=1;i<xs.length;i+=2)mask.fill(1,row*nx+clamp(Math.ceil(xs[i-1]),0,nx),row*nx+clamp(Math.ceil(xs[i]),0,nx))});return mask
}
function generatedGrid(model,res=240,peak=3600,seed=1){
 const [x,y,w,h]=model.bounds,cell=Math.max(w,h)/res,nx=Math.max(2,Math.ceil(w/cell)),ny=Math.max(2,Math.ceil(h/cell)),n=nx*ny;
 const d={x,y,cell,nx,ny,source:'推演 · '+seed},land=landCells(d,model.rings);
 const dist=new Float32Array(n),ridge=new Float32Array(n);
 for(let i=0;i<n;i++)if(land[i])dist[i]=1+Math.min(i%nx?dist[i-1]:0,i>=nx?dist[i-nx]:0);
 for(let i=n-1;i>=0;i--)if(land[i])dist[i]=Math.min(dist[i],1+(i%nx<nx-1?dist[i+1]:0),1+(i<n-nx?dist[i+nx]:0));
 for(let f of model.features)if(f.type==='ridge'){
  let rad=clamp(f.r*2.5/cell,2,res*.14);
  for(let k=0;k<f.pts.length;k++){
   let a=f.pts[k-1]||f.pts[k],b=f.pts[k],steps=clamp(Math.ceil(distance(a,b)/cell),1,2*res);
   for(let t=1;t<=steps;t++){
    let u=(a[0]+t/steps*(b[0]-a[0])-x)/cell-.5,v=(a[1]+t/steps*(b[1]-a[1])-y)/cell-.5;
    let amp=Array.isArray(f.high)?f.high[k%f.high.length]:f.high??.75;
    for(let j=Math.max(0,Math.floor(v-rad));j<=Math.min(ny-1,v+rad);j++)for(let i=Math.max(0,Math.floor(u-rad));i<=Math.min(nx-1,u+rad);i++){
     let r=Math.hypot(i-u,j-v)/rad;
     if(r<1)ridge[j*nx+i]=Math.max(ridge[j*nx+i],amp*Math.pow(1-r,1.8-(f.steep||.5)))
    }
   }
  }
 }
 const hash=(i,j)=>{let a=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(seed,144269);a=Math.imul(a^a>>>13,1274126177);return ((a^a>>>16)>>>0)/4294967296};
 function noise(x,y,r){
  let i=Math.floor(x/=r),j=Math.floor(y/=r),u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
  return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))
 }
 d.z=Array.from(land,(m,i)=>{
  if(!m)return null;
  let x=i%nx,y=Math.floor(i/nx),f=0;
  for(let j=1;j<=5;j++)f+=noise(x,y,res/(3*2**j))*.46*.58**(j-1);
  const factor=1-Math.exp(-dist[i]*23/res);
  return Math.round(peak*clamp(factor*(.016+.55*f*f+.5*ridge[i])+.47*ridge[i]*(.5+f),0,1))
 });
 if(!validGrid(d))throw Error('图幅内没有足够的陆地。请检查文档范围或提高分辨率。');return d
}
function terrainSurface(d,km){
 return memo(d.z,'relief'+d.mode+km,()=>{
  const a=el('canvas');a.width=d.nx;a.height=d.ny;
  const c=a.getContext('2d'),im=c.createImageData(d.nx,d.ny),{min,max}=gridStats(d),z=d.z;
  for(let i=0;i<z.length;i++){
   if(z[i]===null)continue;
   const dx=((i%d.nx<d.nx-1?z[i+1]:null)??z[i])-((i%d.nx?z[i-1]:null)??z[i]),dy=(z[i+d.nx]??z[i])-(z[i-d.nx]??z[i]);
   const factor=1/Math.max(1,km*d.cell*200),u=dx*factor,v=dy*factor;
   const shade=clamp(140+105*(.52*u+.52*v+.38)/Math.hypot(1,u,v),28,255);
   const g=d.mode==='height'?30+213*(z[i]-min)/Math.max(1,max-min):shade;
   im.data.set([g,g,g,255],4*i)
  }
  c.putImageData(im,0,0);return a
 })
}
function sculptGrid(d,g){
 const {nx,ny,z,cell}=d,weights=new Float32Array(z.length);
 for(let k=0;k<g.pts.length;k++){
  let a=g.pts[k-1]||g.pts[k],b=g.pts[k],r=Math.max(.78,g.radii[k]/cell);
  let steps=clamp(Math.ceil(distance(a,b)/(cell*r*.45)),1,nx+ny);
  for(let t=1;t<=steps;t++){
   let x=(a[0]+t/steps*(b[0]-a[0])-d.x)/cell-.5,y=(a[1]+t/steps*(b[1]-a[1])-d.y)/cell-.5;
   for(let j=Math.max(0,Math.ceil(y-r));j<=Math.min(ny-1,y+r);j++)for(let i=Math.max(0,Math.ceil(x-r));i<=Math.min(nx-1,x+r);i++){
    let w=1-Math.hypot(x-i,y-j)/r;weights[j*nx+i]=Math.max(weights[j*nx+i],w)
   }
  }
 }
 const mode=g.lower?'lower':terrainUI.mode;
 let changed=false;
 const next=z.map((v,i)=>{
  if(v===null||!weights[i])return v;
  let dest=v+(mode==='lower'?-1:1)*terrainUI.strength;
  if(mode==='flat')dest=terrainUI.flat;
  if(mode==='smooth'){
   let sum=0,n=0;aroundCell(d,i,j=>{sum+=z[j];n++});dest=n?sum/n:v
  }
  changed=true;return clamp(Math.round((v+(dest-v)*weights[i])*10)/10,-1e6,1e6)
 });
 if(!changed)return toast('此处没有有效格点，尝试增大笔径');
 change({dem:{...d,z:next}},'雕刻高程 · 已生成的矢量成果保持原样')
}
// Deterministic binary min heap shared by the flood and shortest path solvers.
class AtlasHeap{
 a=[];
 add(i,h){
  const a=this.a;let k=a.length;
  while(k>0){let p=(k-1)>>1;if(a[p][1]<=h)break;a[k]=a[p];k=p}
  a[k]=[i,h]
 }
 pop(){
  const a=this.a,out=a[0],last=a.pop();if(a.length){
   let k=0;while(2*k+1<a.length){let p=2*k+1;if(p+1<a.length&&a[p+1][1]<a[p][1])p++;
    if(a[p][1]>=last[1])break;a[k]=a[p];k=p}a[k]=last
  }return out
 }
}
function aroundCell(d,i,fn){
 const col=i%d.nx;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dy||col+dx<0||col+dx>=d.nx)continue;
  const j=i+dx+d.nx*dy;if(d.z[j]!=null)fn(j,dx&&dy?Math.SQRT2:1)
 }
}
function drainage(d){
 return memo(d.z,'flow',()=>{
  const z=d.z,n=z.length,filled=new Float64Array(n),down=new Int32Array(n).fill(-1),seen=new Uint8Array(n),heap=new AtlasHeap();
  let raised=0;
  for(let i=0;i<n;i++)if(z[i]!=null){
   let count=0;aroundCell(d,i,()=>count++);
   if(count<8){seen[i]=1;filled[i]=z[i];heap.add(i,z[i])}
  }
  while(heap.a.length){
   const [i,h]=heap.pop();
   aroundCell(d,i,j=>{if(!seen[j]){
    seen[j]=1;filled[j]=Math.max(h,z[j]);down[j]=i;if(h>z[j])raised++;heap.add(j,filled[j])
   }})
  }
  // Follow steepest descent on the filled DEM. On flats keep the earlier flood parent.
  const indegree=new Uint8Array(n),acc=new Uint32Array(n),order=[];
  for(let i=0;i<n;i++)if(z[i]!=null){
   let best=0;aroundCell(d,i,(j,len)=>{let v=(filled[i]-filled[j])/len;if(v>best){best=v;down[i]=j}});
   if(down[i]>=0)indegree[down[i]]++;acc[i]=1
  }
  for(let i=0;i<n;i++)if(acc[i]&&!indegree[i])order.push(i);
  for(let i of order){let j=down[i];if(j>=0){acc[j]+=acc[i];if(!--indegree[j])order.push(j)}}
  if(order.length!==gridStats(d).n)throw Error('流向计算未能形成无环水系');
  return {down,acc,raised,order}
 })
}
function streamLines(d,threshold){
 const {acc,down,order}=drainage(d),up=new Uint8Array(d.z.length),paths=[];
 for(let i of order)if(acc[i]>=threshold&&down[i]>=0)up[down[i]]++;
 for(let i of order)if(acc[i]>=threshold&&up[i]!==1&&down[i]>=0){
  const pts=[cellPoint(d,i)],upstream=[acc[i]];let j=i;
  do{const prev=j;j=down[j];pts.push(cellPoint(d,j));upstream.push(up[j]>1?acc[prev]+1:acc[j])}while(up[j]===1&&down[j]>=0);
  paths.push({pts,cells:acc[i],upstream})
 }
 return paths
}
function catchment(d,outlet){
 const {down,order}=drainage(d),mask=new Uint8Array(d.z.length);mask[outlet]=1;
 for(let i=order.length-1;i>=0;i--){const j=order[i];if(down[j]>=0&&mask[down[j]])mask[j]=1}
 const parts=[],{nx,ny,x,y,cell:c}=d;
 for(let r=0;r<ny;r++)for(let a=0;a<nx;){
  if(!mask[r*nx+a]){a++;continue}
  let l=a;while(a<nx&&mask[r*nx+a])a++;
  let u=x+l*c,v=y+r*c,w=x+a*c;
  parts.push([[u,v],[w,v],[w,v+c],[u,v+c]])
 }
 return calc(parts,[],'add',true)
}

// Marching squares with a centre test for saddles. Join crossings by shared grid edges.
function contourPaths(d,step){
 if(!(step>0))throw Error('等高距必须为正');
 const {min,max}=gridStats(d),{nx,ny,z,cell}=d;
 if((max-min)/step>250)throw Error('请增大等高距，单次最多 250 级');
 const levels=new Map();let count=0;
 for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  const i=y*nx+x,a=[i,i+1,i+nx+1,i+nx],v=a.map(j=>z[j]);if(v.includes(null))continue;
  const first=Math.floor(Math.min(...v)/step)+1,last=Math.floor(Math.max(...v)/step);
  for(let k=first;k<=last;k++){
   let h=k*step,cross=[];
   for(let p=0;p<4;p++){
    let q=(p+1)%4;if((v[p]<h)===(v[q]<h))continue;
    let r=(h-v[p])/(v[q]-v[p]),u=a[p]%nx,t=Math.floor(a[p]/nx);
    let k1=2*Math.min(a[p],a[q])+(Math.abs(a[p]-a[q])===1?0:1);
    cross.push([k1,pt(d.x+(u+.5+r*(a[q]%nx-u))*cell,d.y+(t+.5+r*(Math.floor(a[q]/nx)-t))*cell)])
   }
   if(cross.length===4&&(v[0]<h)!==(v.reduce((a,b)=>a+b)/4<h))cross.unshift(cross.pop());
   if(!levels.has(h))levels.set(h,new Map());let m=levels.get(h);
   while(cross.length){
    if(++count>260000)throw Error('等高线过密，请增大等高距或降低栅格分辨率');
    const pair=cross.splice(0,2);
    pair.forEach(([key,p],idx)=>{if(!m.has(key))m.set(key,{p,edges:[]});m.get(key).edges.push(pair[1-idx][0])})
   }
  }
 }
 let result=[];
 for(let [h,m] of levels)for(let open of [true,false])for(let [key,f] of m){
  if(f.used||open&&f.edges.length!==1)continue;
  let pts=[],curr=key,prev=-1;
  while(curr!=null){
   const node=m.get(curr);if(!pts.length||distance(node.p,pts.at(-1)))pts.push(node.p);
   if(node.used)break;node.used=true;[prev,curr]=[curr,node.edges.find(t=>t!==prev)]
  }
  if(pts.length>1)result.push({pts,h:round(h)})
 }
 return result
}
function installDEM(d,title){
 if(layerBy('elevation').locked)throw Error('请先解锁高程图层');
 resetTerrainUI();
 const layers=doc.layers.map(l=>l.id==='elevation'?{...l,visible:true}:l);
 change({dem:d,layers},title)
}
function generateDEM(){
 modal('推演高程',a=>{
  const n=field(a,'长边格数',256,'number',null,{min:32,max:640}),peak=field(a,'高程上限 m',4500,'number',null,{min:10,max:30000}),seed=field(a,'随机种子',123,'number',null,{min:1,max:999999});
  note(a,'根据海陆、山脊、距岸距离和分形噪声建立模拟高程。无海岸时使用整个图幅。'+(doc.dem?'将替换本年代高程，可撤销。':''));
  return()=>installDEM(generatedGrid(doc,Math.round(n.read()),peak.read(),Math.round(seed.read())),'推演高程')
 })
}
$('heightFile').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 const base=doc;
 try{
  if(f.size>32000000)throw Error('请先裁切或重采样至 32 MB 以内');
  const raw=await f.text();if(doc!==base)return toast('工程发生变化，请重新导入');
  modal('导入高程网格',a=>{
   const mode=field(a,'定位','fit','select',null,{fit:'等比居中至图幅',map:'保留原点 · 地图单位',meter:'保留原点 · 米'});
   note(a,'ASC 左下角坐标以向北为正，导入后转换为屏幕向下为正。垂直单位为米。'+(doc.dem?'替换当前网格，可撤销。':''));
   return()=>{
    const d=readASC(raw,mode.value==='meter'?doc.km*1000:1);
    if(mode.value==='fit'){
     let [x,y,w,h]=doc.bounds;d.cell=Math.min(w/d.nx,h/d.ny);
     d.x=x+(w-d.nx*d.cell)/2;d.y=y+(h-d.ny*d.cell)/2;d.source='ASC · 图幅配准'
    }
    if(!validGrid(d))throw Error('网格坐标超出范围');
    installDEM(d,'导入高程');frame([d.x+d.cell*d.nx/2,d.y+d.cell*d.ny/2,d.nx*d.cell*1.04,d.ny*d.cell*1.04])
   }
  })
 }catch(err){toast(err.message)}
};
function contourDialog(){
 modal('提取等高线',a=>{
  const d=doc.dem,{min,max}=gridStats(d);
  const h=field(a,'等高距 m',Math.max(1,Math.ceil((max-min)/200)*10),'number',null,{min:.01,max:1e6,step:'any'});
  note(a,'取整倍数高程，结果写入可编辑的线图层。');
  return()=>{
   let list=contourPaths(d,h.read());if(!list.length)throw Error('当前间距内没有等高线');
   const l=vectorLayer('等高线 · '+h.read()+' m','line',{color:'#82654d',contourStep:h.read(),width:.8,opacity:.73,labels:false,fields:[{name:'高程_m',type:'number'}]});
   makeLayer(l,list.map(({pts,h})=>({type:'vector',layerId:l.id,id:id(),name:h+' m',pts,attrs:{高程_m:h}})),'生成等高线')
  }
 })
}
function cellArea(d){return (doc.km*d.cell)**2}
function waterThreshold(d){return terrainUI.threshold||Math.max(.000001,Number((cellArea(d)*Math.max(8,gridStats(d).n/300)).toPrecision(3)))}
function flowDialog(){
 const d=doc.dem;
 modal('从高程提取河网',a=>{
  let flow=drainage(d);
  let val=field(a,'起流面积 km²',waterThreshold(d),'number',null,{min:1e-8,max:1e16,step:'any'});
  let replace=field(a,'替换自动河道',true,'checkbox');
  note(a,'计算时填平 '+nice(flow.raised,0)+' 个洼地格点，沿八邻域向下游汇流。不修改原高程与手绘河道。');
  return()=>{
   if(blocked('river'))throw Error('请显示并解锁河道层');
   if(!doc.rings.length)throw Error('内置河道按海岸裁切，请先画出陆地');
   terrainUI.threshold=val.read();let list=streamLines(d,val.read()/cellArea(d));
   if(!list.length||list.length>8000)throw Error(list.length?'支流过多，请增大起流面积':'未找到河道，请减小起流面积');
   let add=list.map(({pts,cells,upstream},i)=>riverWidths({id:id(),type:'river',color:'#287ea9',name:'支流 '+(i+1),generated:'d8',attrs:{起点汇水面积:Number((cells*cellArea(d)).toPrecision(6))}},pts,upstream.map(n=>d.cell*.46*(1-Math.exp(-.145*Math.sqrt(n*cellArea(d)/val.read())))),'d8'));
   change({features:doc.features.filter(o=>!(replace.checked&&o.generated==='d8')).concat(add)},'生成 '+add.length+' 段河道')
  }
 })
}
function probeWater(p,exact=false){
 const d=doc.dem;if(!d)return toast('请先建立高程');
 let start=cellAt(d,p);if(d.z[start]==null)return toast('该处无高程数据');
 let {acc}=drainage(d),i=start;
 if(!exact){
  let [u,v]=cellPoint(d,i);
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
   let j=cellAt(d,[u+d.cell*x,v+d.cell*y]);if(acc[j]>acc[i])i=j
  }
 }
 terrainUI.probe=cellPoint(d,i);revealPane('reliefPanel');requestPaint()
}
function makeBasin(divide){
 const d=doc.dem,i=cellAt(d,terrainUI.probe),rings=catchment(d,i);
 if(!rings.length)return toast('没有有效汇水区');
 const v=Number((drainage(d).acc[i]*cellArea(d)).toPrecision(6)),title=divide?'分水界':'汇水区';
 let l=vectorLayer(title,divide?'line':'polygon',{color:divide?'#c05139':'#3a9dc3',labels:false,stroke:'#176381',width:1.6,style:divide?'dash':'solid'});
 let data=divide?rings.map(r=>({pts:r.concat([r[0]])})):[{rings}];
 makeLayer(l,data.map(g=>({...g,id:id(),type:'vector',layerId:l.id,name:title+' '+v+' km²',attrs:{'汇水面积_km²':v}})),'提取'+title)
}
function panelRow(p){let r=el('div','line');p.append(r);return r}
function panelTitle(p,title){p.append(el('h3','',title))}
function terrainControls(p){
 dropdown(p,{raise:'抬升',lower:'降低',flat:'定高',smooth:'平滑'},terrainUI.mode,v=>{terrainUI.mode=v;localOptions()},'雕刻方式');
 if(terrainUI.mode!=='smooth'){
  const k=terrainUI.mode==='flat'?'flat':'strength',a=el('input');a.type='number';a.value=terrainUI[k];a.title=k==='flat'?'目标高程 m':'单笔幅度 m';a.style.width='74px';
  a.onchange=()=>a.value=terrainUI[k]=clamp(+a.value,k==='flat'?-15000:1,50000);p.append(a,el('span','','m'))
 }
}
panelBuilders.reliefPanel=p=>{
 const d=doc.dem;
 panelTitle(p,'数字高程模型');let r=panelRow(p);
 button(r,'推演高程…',generateDEM);button(r,'导入 ASC…',clickId('heightFile'));
 if(!d){note(p,'先画陆地、山脊，再推演高程。也可直接导入高程网格。');return}
 const {min,max}=gridStats(d),visible=layerBy('elevation').visible;
 note(p,d.source+'   ·   '+d.nx+' × '+d.ny+'   ·   '+nice(d.cell*doc.km,3)+' km / 格\n'+nice(min)+' 至 '+nice(max)+' m');
 field(p,'显示模式',visible?d.mode||'shade':'off','select',v=>change({dem:{...d,mode:v==='off'?d.mode:v},layers:doc.layers.map(l=>l.id==='elevation'?{...l,visible:v!=='off'}:l)},'切换高程显示'),{off:'隐藏',shade:'地形晕渲',height:'高程灰度'});
 field(p,'不透明度',layerBy('elevation').opacity*100,'range',v=>setLayer('elevation',{opacity:v/100}),{min:0,max:100});
 r=panelRow(p);button(r,'雕刻高程  Y',()=>{if(!visible)setLayer('elevation',{visible:true});chooseTool('elevate')});button(r,'导出 ASC',()=>download(writeASC(d),'text/plain',titleSafe()+'.asc'));
 panelTitle(p,'地形与汇流');r=panelRow(p);
 button(r,'等高线…',contourDialog);button(r,'生成河网…',flowDialog);
 button(p,'在地图点选出水口',()=>chooseTool('pour'),'action');
 note(p,'自动取附近汇水量最大的格点。Shift 精确取点。');
 const i=terrainUI.probe?cellAt(d,terrainUI.probe):-1;
 if(i>=0&&d.z[i]!=null){
  note(p,'高程 '+nice(d.z[i])+' m · 上游 '+nice(drainage(d).acc[i]*cellArea(d))+' km²');
  r=panelRow(p);button(r,'生成汇水区',()=>makeBasin(false));button(r,'生成分水界',()=>makeBasin(true))
 }
 note(p,'水文结果是独立矢量。修改地形后可重新提取。')
};
