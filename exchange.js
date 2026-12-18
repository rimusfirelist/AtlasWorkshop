'use strict';
// Native coordinates use a downward Y axis. Geographic interchange is opt-in.
const defaultGeo=()=>({x:doc.bounds[0]+doc.bounds[2]/2,y:doc.bounds[1]+doc.bounds[3]/2,lon:0,lat:0});
function projectCoord(p,inverse=false,ref=doc.geo){
 if(!ref)throw Error('请先在「地图 → 坐标与比例」中设置经纬度锚点');
 const scale=Math.PI*6371.0088/(180*doc.km),east=scale*Math.cos(Math.PI*ref.lat/180);
 const valid=([x,y])=>{if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>180||Math.abs(y)>90)throw Error('经纬度越界，请检查配准或使用本地坐标')};
 if(inverse){let q=[ref.lon+(p[0]-ref.x)/east,ref.lat-(p[1]-ref.y)/scale];valid(q);return q}
 valid(p);return pt(ref.x+(p[0]-ref.lon)*east,ref.y-(p[1]-ref.lat)*scale)
}
function coordReadout(p){
 if(doc.geo)try{return projectCoord(p,true).map((v,i)=>v.toFixed(4)+'°'+(i?' φ':' λ')).join('  ')}catch{}
 return 'X '+nice(p[0],2)+'   Y '+nice(p[1],2)
}
function coordsDialog(){
 modal('坐标与比例',a=>{
  const g=doc.geo||defaultGeo(),km=field(a,'千米 / 单位',doc.km,'number',null,{min:.00001,max:10000,step:'any'}),
  use=field(a,'地理配准',!!doc.geo,'checkbox'),f={};
  note(a,'默认采用虚构世界的平面坐标。启用后，以给定锚点和比例做局部等距圆柱近似转换，供小范围 WGS 84 数据交换。');
  for(let [k,t,n] of [['x','锚点 X',1e7],['y','锚点 Y',1e7],['lon','经度 λ',180],['lat','纬度 φ',89.9]])f[k]=field(a,t,g[k],'number',null,{min:-n,max:n,step:'any'});
  button(a,'用当前视野中心作锚点',()=>{f.x.value=round(view.x);f.y.value=round(view.y)});
  note(a,'更改配准不会移动已有图形。面积与距离始终使用平面比例计算。');
  return()=>change({km:km.read(),geo:use.checked?Object.fromEntries(Object.entries(f).map(([k,n])=>[k,n.read()])):null},'设置坐标与比例')
 })
}
function csvValue(v){
 let s=String(v??'');
 if(typeof v==='string'&&/^[\s]*[=+@-]/.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"'
}
function csvError(row,...columns){
 const location=columns.map(n=>'第 '+n+' 列').join('和');
 return Error('CSV 文件中的数据有误，请检查第 '+row+' 行的'+location+'。')
}
function parseCSV(str,source={}){
 const rows=[],rowNumbers=[];
 let row=[],s='',quoted=false,line=1;
 // Count blank spreadsheet rows, but keep quoted line breaks inside their cell.
 function finishRow(){
  if(row.length||s){rows.push([...row,s]);rowNumbers.push(line)}
  line++;s='';row=[]
 }
 for(let i=0;i<str.length;i++){
  let ch=str[i];
  if(ch==='"'){if(quoted&&str[i+1]==='"'){s+='"';i++}else quoted=!quoted}
  else if(!quoted&&ch===','){row.push(s);s=''}
  else if(!quoted&&(ch==='\n'||ch==='\r')){
   if(ch==='\r'&&str[i+1]==='\n')i++;
   finishRow()
  }else s+=ch
 }
 if(quoted)throw csvError(line,row.length+1);
 finishRow();
 if(!rows.length)throw csvError(1,1);
 const [rawHeader,...body]=rows,headerRow=rowNumbers.shift();
 const header=rawHeader.map(k=>k.trim()),firstColumn=new Map();
 for(const [i,key] of header.entries()){
  const column=i+1;
  if(!key)throw csvError(headerRow,column);
  if(firstColumn.has(key))throw csvError(headerRow,firstColumn.get(key),column);
  firstColumn.set(key,column)
 }
 if(!body.length)throw csvError(headerRow+1,1);
 source.columns=firstColumn;source.rows=rowNumbers;
 return body.map((values,i)=>{
  if(values.length!==header.length)throw csvError(source.rows[i],Math.min(values.length,header.length)+1);
  return Object.fromEntries(header.map((key,j)=>[key,values[j]]))
 })
}
function spatialData(raw,geographic){
 let features=[];
 const coord=p=>{
  if(!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1]))throw Error('坐标格式不正确');
  const q=geographic?projectCoord(p):pt(p[0],p[1]);if(q.some(n=>Math.abs(n)>1e7))throw Error('超出了坐标精度范围');return q
 };
 function add(geom,properties={}){
  if(!geom)throw Error('数据包含空几何');
  let {type,coordinates:coords}=geom;
  if(type==='GeometryCollection'){for(let g of geom.geometries)add(g,properties);return}
  if(['MultiPoint','MultiLineString'].includes(type)){for(let c of coords)add({type:type.slice(5),coordinates:c},properties);return}
  const name=String(properties.name??properties['名称']??properties.text??'').slice(0,300);
  const attrs=Object.fromEntries(Object.entries(properties).filter(([k])=>!['name','名称','__proto__','constructor','prototype'].includes(k))
   .map(([k,v])=>[k,v==null?'':typeof v==='object'?JSON.stringify(v):v]));
  const o={type:'vector',id:id(),attrs,name};
  if(type==='Point'){[o.x,o.y]=coord(coords)}
  else if(type==='LineString'){
   o.pts=coords.map(coord);if(o.pts.length<2)throw Error('线至少需要两点')
  }else if(type==='Polygon'||type==='MultiPolygon'){
   o.rings=(type==='Polygon'?coords:coords.flat()).map(points=>{
    let a=points.map(coord);if(a.length&&distance(a[0],a.at(-1))===0)a.pop();
    if(a.length<3)throw Error('多边形轮廓无效');return a
   });
   if(!o.rings.length)throw Error('多边形为空')
  }else throw Error('不支持的几何类型 '+type);
  features.push(o)
 }
 if(raw.type==='FeatureCollection')for(let f of raw.features)add(f.geometry,f.properties||{});
 else if(raw.type==='Feature')add(raw.geometry,raw.properties||{});
 else add(raw);
 if(!features.length)throw Error('没有可用对象');
 return features
}
function ingestVectors(features,baseName){
 let layers=[],pos=doc.layers.findIndex(l=>!['legend','reference','label','marker'].includes(l.id));
 for(let [kind,items] of Object.entries(Object.groupBy(features,o=>o.rings?'polygon':o.pts?'line':'point'))){
  const fields=[...new Set(items.flatMap(o=>Object.keys(o.attrs||{})))].map(name=>({name,type:items.filter(o=>o.attrs[name]!=null).every(o=>typeof o.attrs[name]==='number')?'number':'text'}));
  const l=vectorLayer(baseName+' · '+vectorKinds[kind],kind,{fields});
  items.forEach(o=>o.layerId=l.id);layers.push(l)
 }
 layers.sort((a,b)=>['point','line','polygon'].indexOf(a.kind)-['point','line','polygon'].indexOf(b.kind));
 const next=[...doc.layers];next.splice(Math.max(0,pos),0,...layers);
 const data={layers:next,features:doc.features.concat(features)};
 checkDocument({...doc,...data});tab='layers';scope=regionId='';layer=activeVector=layers[0].id;selection.clear();
 change(data,'导入 '+features.length+' 个对象','');
 frame(around(bounds(features.flatMap(o=>{const [x,y,r,b]=boxOf(o);return [[x,y],[r,b]]})),1.25));toast('已导入 '+features.length+' 个对象')
}
$('dataFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const csv=/\.csv$/i.test(file.name)?{}:null;
 try{
  const str=(await file.text()).replace(/^\uFEFF/,'');
  const raw=csv?parseCSV(str,csv):JSON.parse(str);
  modal('导入矢量数据',a=>{
   let label=field(a,'图层前缀',file.name.replace(/\.[^.]+$/,''),'text');
   let coordMode=field(a,'坐标类型',raw.atlasPlanar||csv?'local':'geo','select',null,{local:'本地 X / Y',geo:'WGS 84 · 经度 / 纬度'});
   let x,y,n;
   if(csv){
    let keys=[...csv.columns.keys()],options=Object.fromEntries(keys.map(k=>[k,k]));
    x=field(a,'X 或经度',keys.find(k=>/^(x|lon|longitude|经度)$/i.test(k))||keys[0],'select',null,options);
    y=field(a,'Y 或纬度',keys.find(k=>/^(y|lat|latitude|纬度)$/i.test(k))||keys[1],'select',null,options);
    n=field(a,'点名称',keys.find(k=>/^(name|名称)$/i.test(k))||keys[0],'select',null,options)
   }
   note(a,'按点、线、面分层，保留属性字段。经纬度导入需要先设置配准。CSV 按 UTF-8 读取为点。');
   return()=>{
    let data=raw,geographic=coordMode.value==='geo';
    if(csv){
     if(!x.value||!y.value||x.value===y.value)throw Error('请选不同的横纵坐标字段');
     const keys=[x.value,y.value];
     data={type:'FeatureCollection',features:raw.map((r,i)=>{
      const point=keys.map((key,axis)=>{
       const v=+r[key];
       if(!r[key].trim()||!Number.isFinite(v)||geographic&&Math.abs(v)>(axis?90:180))
        throw csvError(csv.rows[i],csv.columns.get(key));
       return v
      });
      const coordinates=geographic?projectCoord(point):pt(...point);
      const bad=coordinates.findIndex(v=>Math.abs(v)>1e7);
      if(bad!==-1)throw csvError(csv.rows[i],csv.columns.get(keys[bad]));
      return {type:'Feature',properties:{...r,name:r[n.value]},geometry:{type:'Point',coordinates}}
     })};
     geographic=false
    }
    ingestVectors(spatialData(data,geographic),label.value)
   }
  },'导入')
 }catch(err){
  if(!csv)return toast('无法导入 · '+err.message);
  modal('CSV 导入失败',a=>{
   const message=el('p','',err.message);
   message.style.userSelect='text';a.append(message);
   $('accept').hidden=true;$('cancel').textContent='关闭';
   return()=>{}
  })
 }
};
function polygonCoords(rs,fn){
 const sorted=rs.map(r=>({r,a:area([r]),parent:null,depth:0})).sort((a,b)=>b.a-a.a);
 let result=[];
 for(let [i,q] of sorted.entries()){
  for(let j=i-1;j>=0;j--){let prev=sorted[j];if(overlaps(bounds(q.r),bounds(prev.r))&&contains([prev.r],q.r[0])){q.parent=prev;q.depth=prev.depth+1;break}}
  const outer=q.depth%2===0,coords=q.r.map(fn);
  if(C.Clipper.Orientation(convert([coords])[0])!==outer)coords.reverse();coords.push(coords[0]);
  if(outer){q.poly=[coords];result.push(q.poly)}else q.parent.poly.push(coords)
 }
 return result
}
function exportGeometry(items,geographic){
 const conv=p=>geographic?projectCoord(p,true):p;
 const features=items.map(o=>{
  let geometry;
  if(o.rings?.length){
   let parts=polygonCoords(o.rings,conv);
   geometry=parts.length===1?{type:'Polygon',coordinates:parts[0]}:{type:'MultiPolygon',coordinates:parts}
  }else if(o.pts?.length>1)geometry={type:'LineString',coordinates:o.pts.map(conv)};
  else if(pointObject(o)||o.pts?.length===1)geometry={type:'Point',coordinates:conv(o.pts?.[0]||[o.x,o.y])};
  else return null;
  return {type:'Feature',id:o.id,properties:{...o.attrs,name:o.name??o.text??o.role??'',atlas_layer:layerName(keyOf(o)),atlas_info:o.info||'',atlas_parent:o.parent||''},geometry}
 }).filter(Boolean);
 if(!features.length)throw Error('没有可以导出的几何');
 return {type:'FeatureCollection',...(!geographic?{atlasPlanar:{km:doc.km,yDown:true}}:{}),features}
}
function csvFor(items){
 const keys=[...new Set(items.flatMap(o=>Object.keys(o.attrs||{})))];
 const rows=[['ID','图层','名称','X','Y','长度_km','面积_km²','说明',...keys.map(k=>'属性_'+k)]];
 for(let o of items){
  let m=geoMetrics(o),p=pointObject(o)?[o.x,o.y]:['',''];
  rows.push([o.id,layerName(keyOf(o)),geoName(o),...p,m.length!=null?round(m.length*doc.km):'',m.area!=null?round(m.area*doc.km**2):'',o.info||'',...keys.map(k=>o.attrs?.[k])])
 }
 return '\uFEFF'+rows.map(row=>row.map(csvValue).join(',')).join('\r\n')
}
function exportData(){
 modal('导出要素与属性',a=>{
  const choice=field(a,'范围',selectionObjects().length?'selection':layer||'all','select',null,{all:'全部对象及所有级别政区',selection:'当前选择',filtered:'属性表筛选结果',coast:'海陆轮廓',...Object.fromEntries(doc.layers.filter(l=>!['land','reference','legend'].includes(l.id)).map(l=>[l.id,layerName(l.id)]))});
  const fmt=field(a,'格式','local','select',null,{local:'本地坐标 · JSON',geo:'经纬度 · GeoJSON',csv:'属性表 · CSV'});
  note(a,'包括所选范围内的隐藏对象及属性，不含参考图。旧版装饰路径和空政区仅能导出属性。导出完整工程请使用保存。');
  return()=>{
   let k=choice.value,items=k==='all'?allObjects():k==='coast'?[{id:'land',type:'land',name:'陆地',rings:doc.rings}]:k==='selection'?selectionObjects():k==='filtered'?tableRows():allObjects().filter(o=>keyOf(o)===k);
   if(!items.length)throw Error('没有匹配的对象');
   if(fmt.value==='csv')return download(csvFor(items),'text/csv;charset=utf-8',titleSafe()+'.csv');
   let geo=fmt.value==='geo',output=exportGeometry(items,geo);
   if(items.length>output.features.length)toast('已跳过 '+(items.length-output.features.length)+' 个空范围或装饰路径');
   download(JSON.stringify(output),geo?'application/geo+json':'application/json',titleSafe()+(geo?'.geojson':'.local.json'))
  }
 },'导出')
}
