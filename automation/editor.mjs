// Installed by the local driver in the same JS realm as the editor.
// Every call uses a detached document. asMap restores the UI even if a tool fails.
export function installBridge(){
 const same=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
 const requireOk=(pass,message)=>{if(!pass)throw Error(message)};
 const rect=([x,y,w,h])=>[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]];
 const index=model=>new Map([...model.features,...model.regions].map(o=>[o.id,o]));
 const slice=(rows,a)=>({total:rows.length,items:rows.slice(a.offset||0,(a.offset||0)+(a.limit??100))});
 const kind=o=>o.type||'region';
 function checkLayer(k){
  const l=layerBy(k);
  requireOk(l?.visible&&!l.locked,'图层已锁定、隐藏或不存在 · '+k)
 }
 function locate(k){
  const o=feature(k)||reg(k);
  requireOk(o,'找不到对象 · '+k);
  return o
 }
 function inspect(){
  const counts=Object.create(null);
  for(const o of doc.features)counts[o.type]=(counts[o.type]||0)+1;
  const d=doc.dem;
  return {title:doc.title,format:doc.format,bounds:doc.bounds,km:doc.km,era:doc.era,eras:doc.epochs?.map(({id,year,name})=>({id,year,name})),
   landKm2:area(doc.rings)*doc.km**2,coastRings:doc.rings.length,counts,
   elevation:d?{cell:d.cell,source:d.source,...gridStats(d)}:null,
   regions:doc.regions.map(r=>({id:r.id,parent:r.parent,name:r.name,locked:protectedRegion(r),box:boxOf(r)})),
   layers:doc.layers.map(l=>({id:l.id,name:l.name||names[l.id],kind:l.kind,locked:l.locked,visible:l.visible,style:l.style})),
   symbols:{...icons,...Object.fromEntries((doc.symbols||[]).map(s=>[s.key,s.name]))},biomes:Object.keys(biomes)}
 }
 function query(a){
  if(a.id==='@land')return slice(doc.rings,a);
  const mask=a.box&&rect(a.box);
  const list=allObjects().filter(o=>(!a.id||o.id===a.id)&&(!a.type||kind(o)===a.type)&&
   (!a.layer||keyOf(o)===a.layer)&&(!a.name||geoName(o).includes(a.name))&&(!mask||intersects(o,mask))&&
   (!a.at||objectHit(o,a.at,Math.max(.01,(o.r||o.width||1)/2))));
  const result=slice(list,a);
  result.items=result.items.map(o=>{
   const m=geoMetrics(o);
   return {id:o.id,type:kind(o),name:geoName(o),layer:keyOf(o),parent:o.parent,box:boxOf(o),
    nodes:m.nodes,lengthKm:m.length==null?undefined:m.length*doc.km,areaKm2:m.area==null?undefined:m.area*doc.km**2,
    ...(a.geometry?{object:o}:{})}
  });
  if(a.at){
   const layers=new Map(doc.layers.map(l=>[l.id,l]));
   result.sample={surface:!contains(doc.rings,a.at)?'sea':list.some(o=>coverageOf(o,layers)==='water')?'lake':'land',
    elevation:doc.dem?.z[cellAt(doc.dem,a.at)]??null,
    regions:doc.regions.filter(r=>contains(r.rings,a.at)).map(r=>r.id)}
  }
  return result
 }
 function audit(a){
  const problems=auditMap().map(({o,t})=>({id:o.id,issue:t}));
  const d=doc.dem;
  let sampled=0,unmeasured=0;
  for(const r of doc.regions){
   if(r.rings.length&&!r.parent&&bool(r.rings,doc.rings,'cut').length)problems.push({id:r.id,issue:'政区越出海岸'})
  }
  for(const river of doc.features.filter(f=>f.type==='river'&&!f.canal)){
   const ps=river.pts;
   if(!contains(doc.rings,ps[0]))problems.push({id:river.id,issue:'河源位于海面'});
   if(!d){unmeasured++;continue}
   let last=null,low=null,rise=0,at,measured=false,budget=50000;
   for(let i=1;i<ps.length&&budget>0;i++){
    const p=ps[i-1],q=ps[i],steps=Math.max(1,Math.ceil(distance(p,q)*2/d.cell));
    for(let j=0;j<=steps&&budget-->0;j++){
     const v=pt(p[0]+(q[0]-p[0])*j/steps,p[1]+(q[1]-p[1])*j/steps);
     const k=cellAt(d,v),z=d.z[k];
     if(k===last)continue;
     last=k;
     if(!Number.isFinite(z)){low=null;continue}
     if(low!==null)measured=true;
     if(low===null||z<low)low=z;
     if(z-low>rise){rise=z-low;at=v}
    }
   }
   if(budget<=0)problems.push({id:river.id,issue:'长河段采样达到上限，仅检查部分路径'});
   if(measured)sampled++;else unmeasured++;
   if(rise>(a.riseMetres??5))problems.push({id:river.id,issue:'下游高程回升，需复核',riseMetres:rise,at})
  }
  return {...slice(problems,a),sampled,unmeasured,terrain:d?.source|| (d?'DEM':'没有高程，不能判断逆流')}
 }
 function render({box,pixels=1200,focus},svg=false){
  requireOk(!focus||reg(focus)?.rings.length,'找不到要聚焦的政区');
  return asMap(doc,focus,()=>{
   const [x,y,w,h]=box||doc.bounds;
   const s=pixels/Math.max(w,h),width=Math.max(1,Math.round(w*s)),height=Math.max(1,Math.round(h*s));
   const camera={x:x+w/2,y:y+h/2,s};
   if(svg)return drawMap(null,width,height,camera,true,true,true);
   const out=document.createElement('canvas');out.width=width;out.height=height;
   drawMap(out.getContext('2d'),width,height,camera,false,true,true);
   return out.toDataURL('image/png').split(',')[1]
  })
 }
 // Protect both the old and the new geometries, including edits caused by clipping.
 function guard(next,locks,restore=false){
  const current=index(doc),updated=index(next);
  const masks=locks.map(l=>({...l,mask:rect(l.box)}));
  const reject=l=>{throw Error('触及受保护区域 · '+l.name)};
  const diffMask=(a,b,m)=>!geometryEqual(bool(a,m,'keep'),bool(b,m,'keep'));
  if(!same(doc.rings,next.rings)){
   checkLayer('land');
   for(const l of masks)if(diffMask(doc.rings,next.rings,l.mask))reject(l)
  }
  if(!same(doc.dem,next.dem)){
   checkLayer('elevation');if(masks.length)reject(masks[0])
  }
  if(restore){
   // A human save can include global styles, other eras or lock changes.
   requireOk(same(doc.epochs,next.epochs)&&doc.era===next.era,'当前年代与快照不同，请手动恢复');
   for(const l of doc.layers){
    const after=next.layers.find(n=>n.id===l.id);
    if(!same(l,after)&&(!l.visible||l.locked||masks.length))throw Error('快照涉及受保护的图层')
   }
   if(masks.length)for(const k of ['symbols','annotationBrushes','land','sea','theme','boundaryStyles','reference','layers'])
    requireOk(same(doc[k],next[k]),'快照会改变保护区的全局样式')
  }
  for(const k of new Set([...current.keys(),...updated.keys()])){
   const old=current.get(k),now=updated.get(k);
   if(same(old,now))continue;
   if(old){
    checkLayer(keyOf(old));
    requireOk(!old.locked&&!old.hide&&(old.type||!protectedRegion(old)),'对象或上级区域已锁定 · '+k)
   }
   if(now&&layerBy(keyOf(now)))checkLayer(keyOf(now));
   for(const l of masks){
    if(old?.rings&&now?.rings){
     const {rings:a,...left}=old,{rings:b,...right}=now;
     if(same(left,right)){if(diffMask(a,b,l.mask))reject(l);continue}
    }
    for(const o of [old,now])if(o){
    if(intersects(o,l.mask)||o.pts&&overlaps(expand(boxOf(o),o.r||o.width||0),bounds(l.mask))||
      Number.isFinite(o.x)&&contains(l.mask,[o.x,o.y]))reject(l)
    }
   }
  }
 }
 function pathData(base,p){
  const pts=p.pts.map(v=>pt(...v));
  requireOk(pts.every((v,i)=>!i||distance(v,pts[i-1])>.00005),'相邻节点重复');
  if(base.type==='river'){
   const rs=p.radii||sampledRiver(pts,null,(p.width??base.width??3)/2,'flow',22);
   return riverWidths(base,pts,rs,p.radii?'sampled':'flow')
  }
  requireOk(!p.radii,'只有河流可设置半径序列');
  return rebuildLine({...base,...(p.width?{width:p.width}:{})},pts)
 }
 function operation(p){
  const make=type=>{
   const key=p.id??id();
   requireOk(key!=='@land'&&!feature(key)&&!reg(key),'对象 ID 已存在 · '+key);
   return {id:key,type,name:p.name??'',...(p.color?{color:p.color}:{}),...(p.attrs?{attrs:p.attrs}:{})}
  };
  const shape=()=>{
   const rs=calc(p.rings,[],'add');
   requireOk(rs.length,'没有有效面积');return rs
  };
  const add=f=>{
   if(!f.type)delete f.type;
   const key=f.type?'features':'regions';
   return {[key]:doc[key].concat(f)}
  };
  const replace=(o,v)=>{
   const key=o.type?'features':'regions';
   return {[key]:v?doc[key].map(q=>q===o?v:q):doc[key].filter(q=>q!==o)}
  };
  const withLayer=l=>{
   const layers=doc.layers.slice();layers.splice(Math.max(0,layers.findIndex(v=>v.id==='border')),0,l);return layers
  };
  switch(p.op){
   case 'land':case 'sea':{
    checkLayer('land');const mask=shape(),fill=p.op==='land';
    return {rings:bool(doc.rings,mask,fill?'add':'cut'),...(fill?{features:fillInlandWater(mask)}:{})}
   }
   case 'warp':{
    checkLayer('land');
    const rings=calc(dragCoast(doc.rings,p.from,p.to,p.radius),[],'add');
    requireOk(!geometryEqual(doc.rings,rings),'推岸笔刷没有碰到海岸线');
    return {rings}
   }
   case 'region':{
    const parent=p.parent||'';
    requireOk(!parent||reg(parent),'上级政区不存在');
    const rs=bool(shape(),reg(parent)?.rings||doc.rings,'keep');
    requireOk(rs.length,'新政区必须落在上级或陆地范围内');
    return add(regionWithShape({...make(),parent,kind:p.kind||'',color:p.color||palette[doc.regions.length%palette.length]},rs))
   }
   case 'area':{
    const o=locate(p.id);requireOk(o.rings,'对象不是面');
    const mask=shape(),rs=!p.mode||p.mode==='replace'?mask:bool(o.rings,mask,p.mode);
    requireOk(rs.length,'结果为空，请改用 delete');
    return replace(o,o.type?{...o,rings:rs}:regionWithShape(o,rs))
   }
   case 'lake':return add({...make('lake'),rings:shape()});
   case 'biome':return add({...make('pattern'),style:p.style,color:p.color||biomes[p.style],rings:shape()});
   case 'river':return add(pathData({...make('river'),color:p.color||'#257ea7'},p));
   case 'ridge':return add(pathData({...make('ridge'),r:p.r??18,high:p.high??.75,steep:p.steep??.6,side:p.side??0},p));
   case 'border':{
    const role=p.role||'国界';requireOk(Object.hasOwn(manualBorders,role),'未知界线类型');
    return add(pathData({...make('border'),role,width:p.width||1.5,color:p.color||boundaryKinds[role]?.[0]||'#514157'},p))
   }
   case 'marker':case 'label':return add({...make(p.op),text:p.text,x:p.at[0],y:p.at[1],size:p.size??12,
    color:p.color??'#234258',...(p.op==='marker'?{icon:p.icon??'city'}:{})});
   case 'layer':{
    requireOk(!layerBy(p.id),'图层已存在');
    const {op,name,kind,...rest}=p;return {layers:withLayer(vectorLayer(name,kind,rest))}
   }
   case 'vector':{
    const l=layerBy(p.layerId);
    requireOk(l?.kind&&[p.at,p.rings,p.pts].filter(Boolean).length===1,'指定一个有效图层和一组几何');
    return add({...make('vector'),layerId:l.id,...(p.at?{x:p.at[0],y:p.at[1]}:p.pts?{pts:p.pts}:{rings:shape()})})
   }
   case 'road':{
    const style=p.style||'road';
    let l=doc.layers.find(l=>l.kind==='line'&&l.style===style),layers=doc.layers;
    if(!l){
     l=vectorLayer(strokeNames[style],'line',{...presets[style]?.[2],style,preset:style,labels:false,...(p.width?{width:p.width}:{}),...(p.color?{color:p.color}:{})});
     layers=withLayer(l)
    }else requireOk((!p.width||p.width===l.width)&&(!p.color||p.color===l.color),'已有交通图层共用线宽和颜色，请新建独立图层');
    return {layers,...add(pathData({...make('vector'),layerId:l.id},p))}
   }
   case 'path':{
    const o=locate(p.id);requireOk(o.pts,'对象不含可编辑路径');
    if(o.type==='river'&&!p.radii&&!p.width&&o.radii?.length===p.pts.length)p={...p,radii:o.radii};
    return replace(o,pathData(o,p))
   }
   case 'move':{
    const o=locate(p.id);requireOk(!o.path,'旧装饰路径不支持平移');
    return replace(o,translateObject(o,...p.delta))
   }
   case 'properties':{
    const o=locate(p.id);
    const keys=['name','attrs','color',...(!o.type?['size']:o.type==='ridge'?['r','high','steep','side']:
     o.type==='marker'?['text','size','icon']:o.type==='label'?['text','size']:[])];
    requireOk(Object.keys(p.patch).every(k=>keys.includes(k)),'属性不适用于该对象');
    return replace(o,{...o,...p.patch})
   }
   case 'delete':{
    const o=locate(p.id);requireOk(o.type||!child(o.id).length,'请先处理下级政区');return replace(o,null)
   }
   case 'legend':checkLayer('legend');return {legend:p.visible,legendTitle:p.title??doc.legendTitle,legendNotes:p.notes??doc.legendNotes};
   case 'elevation':return {dem:generatedGrid(doc,p.resolution??160,p.peak,p.seed)};
   case 'streams':{
    requireOk(doc.dem,'请先提供或推演高程');
    const d=doc.dem,lines=streamLines(d,p.minCells);
    requireOk(lines.length&&lines.length<=2000,'生成数量必须在 1 至 2000 之间，请调整汇水阈值');
    const add=lines.map(({pts,upstream},i)=>riverWidths({id:id(),type:'river',name:'支流 '+(i+1),color:'#287ea9',generated:'d8'},
     pts,upstream.map(n=>d.cell*.46*(1-Math.exp(-.145*Math.sqrt(n/p.minCells)))),'d8'));
    return {features:doc.features.concat(add)}
   }
   default:throw Error('未知操作')
  }
 }

 function apply(a,locks){
  const results=[];
  for(const [i,p] of a.operations.entries()){
   try{
    const patch=operation(p),next={...doc,...reconcileAreas(patch)};
    guard(next,locks);
    const prev=index(doc),current=index(next);
    const changed=[...current.keys()].filter(k=>!same(prev.get(k),current.get(k)));
    const removed=[...prev.keys()].filter(k=>!current.has(k));
    requireOk(Object.keys(patch).some(k=>!same(doc[k],next[k])),'没有有效变更');
    if(p.op==='area'||p.op==='move')requireOk(current.has(p.id)&&(!current.get(p.id).rings||current.get(p.id).rings.length),'修改会清空对象，请改用 delete');
    if(next.focus&&!next.regions.some(r=>r.id===next.focus))next.focus='';
    doc=next;
    results.push({op:p.op,changed,removed})
   }catch(e){throw Error('第 '+(i+1)+' 步 '+p.op+' · '+e.message)}
  }
  checkDocument(doc);
  return results
 }
 window.atlasRun=({method,a,model,locks,restored})=>{
  if(method==='create'){
   const m=a.example?lessonMap(a.example):blank(a.title,a.width,a.height,a.km);
   if(a.title)m.title=m.legendTitle=a.title;
   m.projectId=id();m.format='AtlasWorkshop/3';
   return {model:packEpochs(checkDocument(m))}
  }
  return asMap(checkDocument(model),'',()=>{
   switch(method){
    case 'inspect':return inspect();
    case 'query':return query(a);
    case 'audit':return audit(a);
    case 'render':return {image:render(a,!!a.output?.toLowerCase().endsWith('.svg'))};
    case 'restore':guard(checkDocument(restored),locks,true);return {};
    case 'apply':case 'preview':{
     const steps=apply(a,locks);
     const report=audit({limit:30});
     return method==='preview'?{steps,report,image:render(a)}:{steps,report,model:packEpochs(doc)}
    }
    default:throw Error('Unknown command')
   }
  })
 }
}
