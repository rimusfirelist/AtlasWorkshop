'use strict';
// Independent maps of ownership. Shared edges have zero area. Lines are not area owners.
const coverPresets=new Set(['forest','shrub','meadow','sand','rock','glacier']);
const usePresets=new Set(['estate','built','industrial','agri','salt','airportArea','harbourArea','landfill']);
function coverageOf(f,layers){
 if(!f.rings)return '';
 if(f.type==='lake')return 'water';
 if(f.type==='pattern')return 'cover';
 if(f.type!=='vector')return '';
 const key=layers.get(f.layerId)?.preset;
 return key==='reservoir'?'water':coverPresets.has(key)?'cover':usePresets.has(key)?'use':''
}
function overlappingArea(a,b){
 return !!(a.length&&b.length&&overlaps(bounds(a),bounds(b))&&bool(a,b,'keep').length)
}
function fillInlandWater(fill){
 const layers=new Map(doc.layers.map(l=>[l.id,l]));
 const lakes=new Set(doc.features.filter(f=>coverageOf(f,layers)==='water'&&overlappingArea(f.rings,fill)));
 if(!lakes.size)return doc.features;
 return doc.features.flatMap(f=>{
  if(!lakes.has(f))return [f];
  const l=layers.get(keyOf(f));
  if(f.hide||f.locked||!l?.visible||l.locked)throw Error('请先显示并解锁相交的湖面');
  const rings=bool(f.rings,fill,'cut');return rings.length?[{...f,rings}]:[]
 })
}
function protectedRegion(r){return chain(r.id).some(q=>q.locked||q.hide)}
function geometryEqual(a,b){
 return a===b||(!bool(a,b,'cut').length&&!bool(b,a,'cut').length)
}
function regionWithShape(r,rings){
 const out={...r,rings};
 if(rings.length&&(out.x==null||!contains(rings,[out.x,out.y])))[out.x,out.y]=interiorPoint(rings);
 return out
}
function regionPatch(data,normalize=false){
 const rs=data.regions||doc.regions;
 const prev=new Map(doc.regions.map(r=>[r.id,r])),byParent=new Map(),out=new Map();
 for(const r of rs){
  if(!byParent.has(r.parent))byParent.set(r.parent,[]);
  byParent.get(r.parent).push(r)
 }
 const visit=(parent,mask,changed)=>{
  const peers=byParent.get(parent)||[],processed=[];
  // Changed or new siblings take ownership. Existing descendants follow the resulting parent mask.
  const revised=r=>r.rings!==prev.get(r.id)?.rings||r.parent!==prev.get(r.id)?.parent;
  const ordered=peers.filter(revised).concat(peers.filter(r=>!revised(r)));
  for(const r of ordered){
   const old=prev.get(r.id);
   if((!old||old.parent!==r.parent)&&prev.has(parent)&&protectedRegion(prev.get(parent)))throw Error('上级政区已锁定或隐藏');
   let rings=r.rings;
   const edit=normalize||changed||!old||old.rings!==rings||old.parent!==parent;
   if(edit&&rings.length){
    const localMask=mask.filter(a=>overlaps(bounds(a),bounds(rings)));
    if(bool(rings,localMask,'cut').length)rings=bool(rings,localMask,'keep')
   }
   for(const other of processed){
    if(overlappingArea(rings,other))rings=bool(rings,other,'cut')
   }
   if((normalize||!old||old.rings!==rings||old.parent!==parent)&&rings.length)processed.push(rings);
   const q=rings===r.rings?r:regionWithShape(r,rings);out.set(r.id,q);
   visit(r.id,rings,rings!==old?.rings)
  }
 };
 visit('',data.rings||doc.rings,data.rings!=null&&data.rings!==doc.rings);
 if(out.size!==rs.length)throw Error('上级政区不存在或形成循环');
 for(const old of doc.regions){
  const q=out.get(old.id);if(q===old)continue;
  const changed=!q||q.parent!==old.parent||!geometryEqual(old.rings,q.rings);
  if(changed&&(protectedRegion(old)||blocked('region')))throw Error('「'+old.name+'」或其上级隐藏或锁定，整笔已取消');
  if(q&&old.rings===q.rings&&old.parent===q.parent&&protectedRegion(old)&&
    Object.keys({...q,...old}).some(k=>!['hide','locked'].includes(k)&&q[k]!==old[k]))throw Error('请先解锁并显示「'+old.name+'」')
 }
 return rs.map(r=>out.get(r.id))
}
function areaPatch(data,normalize=false){
 const layers=new Map((data.layers||doc.layers).map(l=>[l.id,l]));
 const base=data.rings||doc.rings,previous=new Map(doc.features.map(f=>[f.id,f]));
 const all=data.features||doc.features,groups=new Map(),changed=new Map();
 for(const f of all){
  const k=coverageOf(f,layers);if(!k)continue;
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push(f)
 }
 const guard=f=>{
  const l=layers.get(keyOf(f));
  if(f.hide||f.locked||l?.locked||!l?.visible)throw Error('相交的「'+(l?.name||names[keyOf(f)]||'面')+'」已隐藏或锁定，整笔已取消')
 };
 for(const [group,items] of groups){
  const newer=f=>!previous.has(f.id)||previous.get(f.id).rings!==f.rings;
  const edits=items.filter(newer);
  const masks=[];
  const ranked=normalize?items.slice().reverse():edits.reverse().concat(items.filter(f=>!newer(f)));
  for(const f of ranked){
   let rings=f.rings;
   if((normalize||data.rings||newer(f))&&rings.length){
    const localBase=base.filter(r=>overlaps(bounds(r),bounds(rings)));
    if(bool(rings,localBase,'cut').length)rings=bool(rings,localBase,'keep')
   }
   for(const m of masks)if(overlappingArea(rings,m))rings=bool(rings,m,'cut');
   if(rings!==f.rings){
    if(previous.has(f.id))guard(f);
    else if(!rings.length)throw Error('请在陆地范围内绘制');
    changed.set(f,rings.length?{...f,rings}:null)
   }
   if((normalize||newer(f))&&rings.length)masks.push(rings)
  }
 }
 // Inland water occupies the dry surface, while administrative coverage can include lakes.
 const wet=(groups.get('water')||[]).map(f=>changed.has(f)?changed.get(f):f).filter(Boolean);
 for(const f of groups.get('cover')||[]){
  const z=changed.has(f)?changed.get(f):f;if(!z)continue;
  let rings=z.rings;
  for(const lake of wet){
   if(!normalize&&previous.get(f.id)?.rings===rings&&previous.get(lake.id)?.rings===lake.rings)continue;
   if(overlappingArea(rings,lake.rings))rings=bool(rings,lake.rings,'cut')
  }
  if(rings!==z.rings){guard(f);if(!rings.length&&!previous.has(f.id))throw Error('这里是湖面，请先用陆地笔刷填湖');
   changed.set(f,rings.length?{...z,rings}:null)}
 }
 return changed.size?all.map(f=>changed.has(f)?changed.get(f):f).filter(Boolean):all
}
// A local sea cut subtracts the same mask from every owner. A land addition only
// extends the selected ancestor chain into former sea. Neither can create a new
// sibling overlap. Keep untouched geometry by reference, including in old drafts.
function localCoverage(data,edit){
 const patch={...data};
 for(let i=0;i<doc.regions.length;i++){
  const old=doc.regions[i],r=data.regions[i];
  if(old===r)continue;
  if(protectedRegion(old))throw Error('「'+old.name+'」或其上级已锁定或隐藏，整笔已取消')
 }
 if(edit.sea){
  const layers=new Map(doc.layers.map(l=>[l.id,l]));
  patch.features=data.features.flatMap(f=>{
   if(!coverageOf(f,layers)||!overlappingArea(f.rings,edit.sea))return [f];
   const l=layers.get(keyOf(f));
   if(f.hide||f.locked||l?.locked||!l?.visible)throw Error('相交的面已锁定或隐藏，整笔已取消');
   const rings=bool(f.rings,edit.sea,'cut');
   return rings.length?[{...f,rings}]:[]
  })
 }
 return patch
}
function reconcileAreas(data,normalize=false,localEdit){
 if(localEdit)return localCoverage(data,localEdit);
 if(data.era!==undefined||data.epochs||(!data.rings&&!data.features&&!data.regions&&!normalize))return data;
 const patch={...data};
 if(data.regions||data.rings||normalize)patch.regions=regionPatch(data,normalize);
 if(data.features||data.rings||normalize)patch.features=areaPatch(data,normalize);
 return patch
}
function normalizeAreas(){
 modal('整理同类覆盖',root=>{
  note(root,'当前年代的同级政区按列表顺序保留重叠区。水面、地表和用地按后画优先处理，地表会避开湖面。隐藏或锁定的冲突会阻止提交。可整步撤销。');
  return ()=>{const patch=reconcileAreas({},true);change(patch,'整理同类覆盖')}
 },'整理当前地图')
}
