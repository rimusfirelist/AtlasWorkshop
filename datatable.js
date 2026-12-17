'use strict';
function geometryProperties(p,o){
 const m=geoMetrics(o),a=el('div','stats');
 const stat=(k,v)=>{let d=el('div','',k);d.append(el('b','',v));a.append(d)};
 if(m.area!=null)stat('面积 · km²',nice(m.area*doc.km**2,1));
 if(m.length!=null&&m.nodes>1)stat(o.rings?'周长 · km':'长度 · km',nice(m.length*doc.km));
 if(!o.rings&&o.pts)stat('节点',nice(m.nodes));
 if(a.childElementCount)p.append(a);
 const row=el('div','line');p.append(row);button(row,'定位',locateSelection);
 if(o.type&&(o.pts||o.rings))button(row,'编辑节点',()=>chooseTool('node'));
 if(!o.path)button(row,'缓冲区',bufferDialog);
 if(!o.type&&o.parent)button(row,'裁至上级',correctExtent);
 if(o.rings?.length)button(row,'区内统计',zonalDialog);
 if(o.type==='river')button(row,'反向',reverseLine);
 if(!o.path&&o.pts?.length>=2)button(row,'沿线排字…',()=>letteringDialog(o));
 if(['marker','label'].includes(o.type)||!o.type||o.type==='vector'&&pointObject(o))button(row,'标注位置…',()=>letteringDialog(o));
 if(o.type==='vector'){
  button(row,'图层样式',()=>{layer=activeVector=o.layerId;tab='layers';refresh()});
  if(transportLayer(layerBy(o.layerId)))travelAttributes(p,o,layerBy(o.layerId));
  if(o.color)button(row,'还原图层色',()=>swap(o,{color:undefined}));
  field(p,'单独着色',o.color||layerBy(o.layerId).color,'color',v=>swap(o,{color:v}))
 }
 if(pointObject(o))for(let key of ['x','y'])field(p,key.toUpperCase(),o[key],'number',v=>swap(o,{[key]:v}),{step:'any',min:-1e7,max:1e7});
 if(tool==='node'&&selectedNode?.object===o){
  for(let [j,key] of ['节点 X','节点 Y'].entries())field(p,key,selectedNode.p[j],'number',v=>{let q=[...selectedNode.p];q[j]=v;editNodeData(selectedNode,q)}, {step:'any',min:-1e7,max:1e7})
 }
}
function multiProperties(p,title){
 const a=selectionObjects();title.textContent='选择集 · '+a.length+' 项';
 note(p,'合计面积 '+nice(a.reduce((n,o)=>n+(geoMetrics(o).area||0),0)*doc.km**2)+' km²\n线长合计 '+nice(a.reduce((n,o)=>n+(o.pts?geoMetrics(o).length:0),0)*doc.km)+' km');
 const r=el('div','line');p.append(r);
 button(r,'定位',locateSelection);button(r,'属性表',()=>{tableState.picked=true;tableFor('all',true)});
 button(r,'缓冲区',bufferDialog);button(r,'叠加',overlayDialog);button(r,'统一赋值',batchDialog);button(r,'取消选择',highlightNone);
 field(p,'统一颜色','#4a95b9','color',v=>batchEdit(a.filter(o=>o.type!=='ridge'),o=>({...o,color:v}),'批量着色'));
 note(p,'重叠地块按各自面积计入。消除重叠请使用面合并。')
}
function attrSchema(o){
 let schema=layerBy(keyOf(o))?.fields||[];
 return schema.concat(Object.keys(o.attrs||{}).filter(k=>!schema.some(f=>f.name===k)).map(k=>({name:k,type:typeof o.attrs[k]==='number'?'number':'text'})))
}
const withAttr=(o,k,v)=>({...o,attrs:{...o.attrs,[k]:v}});
function attributeFields(p,o){
 for(let f of attrSchema(o))field(p,f.name,o.attrs?.[f.name]??'',f.type,v=>swap(o,withAttr(o,f.name,v)),{step:'any',min:-1e15,max:1e15});
 button(p,'＋ 字段',()=>addFieldDialog(layerBy(keyOf(o))))
}
function addFieldDialog(l){
 if(!l||blocked(l.id))return;
 modal('给「'+layerName(l.id)+'」添加字段',a=>{
  const name=field(a,'字段名','','text',null,{placeholder:'人口、海拔、交通等级…',maxLength:50});
  const type=field(a,'数据类型','text','select',null,{text:'文本',number:'数值'});
  return()=>{
   let n=name.value.trim();
   if(!n||['prototype','__proto__','constructor'].includes(n)||(l.fields||[]).some(o=>o.name===n))throw Error('字段名为空、重复或不可用');
   setLayer(l.id,{fields:[...l.fields||[],{name:n,type:type.value}]})
  }
 })
}
function batchDialog(){
 const a=selectionObjects();if(!a.length)return toast('请先框选或勾选对象');
 modal('批量写入属性',p=>{
  let shared=attrSchema(a[0]).filter(f=>a.every(o=>attrSchema(o).some(t=>t.name===f.name&&t.type===f.type)));
  let key=field(p,'共同字段','info','select',null,{info:'说明',...Object.fromEntries(shared.map((f,i)=>[i,f.name]))}),value=field(p,'写入值','','text');
  note(p,'将改写 '+a.length+' 个对象的同一字段，可撤销。');
  return()=>{
   let f=shared[+key.value],v=value.value;
   if(f?.type==='number'){if(!v.trim()||!Number.isFinite(+v))throw Error('请输入数值');v=+v}
   batchEdit(a,o=>f?withAttr(o,f.name,v):{...o,info:v},'批量赋值')
  }
 })
}
function matchesQuery(o,q){
 const s=q.toLowerCase();
 return [o.text,o.name,o.info,o.seat,o.kind,o.role,o.id,layerName(keyOf(o)),...Object.values(o.attrs||{})].some(v=>v!=null&&String(v).toLowerCase().includes(s))
}
let tableState={l:'all',q:'',sort:'',dir:1,picked:false,where:null,start:0};
let auditResults=null;
function invalidateAnalysis(){
 if(auditResults&&tableState.l==='audit'){$('status').textContent+=' · 检查结果已失效';tableState.l='all'}
 auditResults=null
}
function resetWorkspace(){
 vertices=[];undoPoints=[];gesture=null;
 selection.clear();activeVector='';selectedNode=null;miniCache=null;measureFixed=false;
 tableState={l:'all',q:'',sort:'',dir:1,picked:false,where:null,start:0};auditResults=null;
 resetDocumentUI()
}
function tableValue(o,key){
 if(key==='name')return geoName(o);if(key==='layer')return layerName(keyOf(o));
 if(key==='group')return o.type?o.role||o.style||o.kind||'':reg(o.parent)?.name||o.kind||'世界';
 if(key==='info')return o.info||'';
 if(key==='length'||key==='area'){const n=geoMetrics(o)[key];return n==null?'':round(n*doc.km**(key==='area'?2:1))}
 if(key==='x'||key==='y')return o[key]??'';
 if(key==='audit')return auditResults?.get(o.id)||'';
 return o.attrs?.[key.slice(2)]??''
}
const localScopeCache=new WeakMap();
function inTableScope(o){
 if(!scope||tableState.global)return true;
 if(!o.type)return o.parent===scope;
 if(o.worldOnly)return false;
 const b=reg(scope).rings;
 if(!localScopeCache.has(b))localScopeCache.set(b,new WeakMap());
 let dict=localScopeCache.get(b);
 if(!dict.has(o))dict.set(o,intersects(o,b));
 return dict.get(o)
}
function tableRows(){
 const {l,q,sort,dir,picked,where}=tableState;
 const a=allObjects().filter(o=>{
  if(l==='audit'&&!auditResults?.has(o.id)||l!=='all'&&l!=='audit'&&keyOf(o)!==l||q&&!matchesQuery(o,q)||picked&&!selection.has(o.id)&&!(selection.size===0&&o.id===selected))return false;
  if(l!=='audit'&&!picked&&!inTableScope(o))return false;
  if(where){
   let v=tableValue(o,where.key),t=where.value;
   if(where.op==='has')return String(v).includes(t);
   if(where.op==='eq')return String(v)===t;
   if(where.op==='not')return String(v)!==t;
   if(v===''||!Number.isFinite(+v))return false;
   if(where.op==='gt')return +v>+t;
   if(where.op==='lt')return +v<+t
  }
  return true
 });
 if(sort)a.sort((o,p)=>{const x=tableValue(o,sort),y=tableValue(p,sort);return dir*(typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'zh'))});
 return a
}
function tableFields(){
 const base={name:'名称',layer:'图层',group:'上级 / 类型',area:'面积 km²',length:'长度 / 周长 km',x:'X',y:'Y',info:'说明'};
 const extra=new Set();
 for(let l of doc.layers)if(tableState.l==='all'||l.id===tableState.l)for(let f of l.fields||[])extra.add(f.name);
 for(let o of allObjects())if(tableState.l==='all'||keyOf(o)===tableState.l)for(let k of Object.keys(o.attrs||{}))extra.add(k);
 return {name:'名称',...(tableState.l==='audit'?{audit:'检查提示'}:{}),...Object.fromEntries([...extra].map(k=>['a:'+k,k])),...base}
}
function filterDialog(){
 modal('按字段筛选',a=>{
  const w=tableState.where,k=field(a,'字段',w?.key||'name','select',null,tableFields());
  const op=field(a,'条件',w?.op||'has','select',null,{has:'包含',eq:'等于',not:'不等于',gt:'大于',lt:'小于'}),v=field(a,'比较值',w?.value||'','text');
  button(a,'清除条件',()=>{tableState.where=null;tableState.start=0;renderTable();$('modal').close()});
  return()=>{if(['gt','lt'].includes(op.value)&&(!v.value.trim()||!Number.isFinite(+v.value)))throw Error('比较值必须是数字');tableState.where={key:k.value,op:op.value,value:v.value};tableState.start=0;renderTable()}
 },'筛选')
}
function tableFor(l,keep=false){
 Object.assign(tableState,{l,q:'',picked:keep,where:null,start:0,sort:'',global:false});showTable(true)
}
function showTable(on=$('dock').hidden){
 if(on&&hiddenWorkspace)hideWorkspace();
 if(panes&&!hiddenWorkspace&&panes.table!==on){panes.table=on;rememberWorkspace()}
 $('dock').hidden=!on;$('tableBtn').classList.toggle('on',on);
 if(on)renderTable()
}
$('tableBtn').onclick=()=>showTable();
function editCell(o,k){
 let attr=k.startsWith('a:'),key=k.slice(2);
 if(!attr&&!['name','info','x','y'].includes(k)||((k==='x'||k==='y')&&o.x==null))return highlight(o,true);
 if(blocked(keyOf(o)))return;
 const type=attr?attrSchema(o).find(t=>t.name===key)?.type||'text':k==='x'||k==='y'?'number':'text';
 if(attr&&layerBy(keyOf(o))?.fields?.every(f=>f.name!==key)&&!Object.hasOwn(o.attrs||{},key))return toast('当前图层没有这个字段');
 modal('修改「'+geoName(o)+'」',a=>{
  const input=field(a,tableFields()[k],tableValue(o,k),type,null,{step:'any',min:-1e15,max:1e15});
  return()=>{const v=input.read();if((k==='x'||k==='y')&&Math.abs(v)>1e7)throw Error('坐标超限');
   swap(o,attr?withAttr(o,key,v):{[k==='name'&&'text' in o?'text':k]:v})}
 })
}
function renderTable(){
 let bar=$('dockbar'),root=$('gridTable'),s=tableState;
 const typing=document.activeElement?.id==='tableQuery',offset=$('tableQuery')?.selectionStart;
 const old=[root.scrollLeft,root.scrollTop];
 bar.replaceChildren();root.replaceChildren();
 const opts={all:'所有图层',...(auditResults?{audit:'检查结果'}:{}),...Object.fromEntries(doc.layers.filter(l=>!['reference','legend','land','elevation'].includes(l.id)).map(l=>[l.id,layerName(l.id)]))};
 if(!Object.hasOwn(opts,s.l)){s.l='all';s.where=null}
 dropdown(bar,opts,s.l,v=>tableFor(v),'属性表图层');
 const search=el('input');search.id='tableQuery';search.placeholder='筛选属性…';search.value=s.q;search.type='search';bar.append(search);
 search.oninput=()=>{s.q=search.value;s.start=0;renderTable()};
 if(typing){search.focus();search.setSelectionRange(offset,offset)}
 const rows=tableRows(),fields=tableFields(),size=120;
 if(scope&&s.l!=='audit'&&!s.picked)button(bar,s.global?'全图':'本区',()=>{s.global=!s.global;s.start=0;renderTable()},s.global?'':'on').title='切换当前范围和全图';
 const filter=iconButton(bar,'filter','条件筛选',filterDialog);filter.classList.toggle('on',!!s.where);
 button(bar,'仅选中',()=>{s.picked=!s.picked;s.start=0;renderTable()},s.picked?'on':'');
 button(bar,'全选结果',()=>setSelection(rows));
 button(bar,'赋值',batchDialog);button(bar,'分级',themeDialog);button(bar,'导出',exportData);
 bar.append(el('div','space'));
 if(s.start>=rows.length)s.start=0;
 if(rows.length>size)button(bar,'‹',()=>{s.start-=size;renderTable()}).disabled=!s.start;
 bar.append(el('span','muted',(rows.length>size?(s.start+1)+'–'+Math.min(s.start+size,rows.length)+' / ':'')+rows.length+' 条'));
 if(rows.length>size)button(bar,'›',()=>{s.start+=size;renderTable()}).disabled=s.start+size>=rows.length;
 iconButton(bar,'cross','关闭属性表',()=>showTable(false));
 const t=el('table'),head=t.createTHead().insertRow();head.append(el('th','','选取'));
 for(let [k,name] of Object.entries(fields)){
  const th=el('th','',name+(s.sort===k?s.dir===1?' ↑':' ↓':''));th.onclick=()=>{s.dir=s.sort===k?-s.dir:1;s.sort=k;s.start=0;renderTable()};head.append(th)
 }
 const body=t.createTBody();
 for(let o of rows.slice(s.start,s.start+size)){
  const row=body.insertRow();row.classList.toggle('on',selection.has(o.id)||selected===o.id);
  const cell=row.insertCell(),tick=el('input');tick.type='checkbox';tick.checked=selection.has(o.id);tick.setAttribute('aria-label','勾选 '+geoName(o));cell.append(tick);
  tick.onclick=e=>{e.stopPropagation();if(tick.checked)selection.add(o.id);else selection.delete(o.id);selected=Array.from(selection).at(-1)||'';layer='';refresh()};
  const focus=iconButton(cell,'fit','居中定位',()=>highlight(o,true));focus.style.padding='0';
  for(let k in fields){
   const value=tableValue(o,k),td=row.insertCell();td.textContent=typeof value==='number'?nice(value,['area','length'].includes(k)?2:4):value;td.title=String(value);if(typeof value==='number')td.className='num';
   td.ondblclick=()=>editCell(o,k);td.onclick=()=>{if(layer)layer='';selected=o.id;if(!o.type)regionId=o.id;
    for(let r of body.rows)r.classList.toggle('on',r===row||r.querySelector('input').checked);
    panels();requestPaint()}
  }
 }
 root.append(t);root.scrollLeft=old[0];root.scrollTop=old[1]
}

// Themes are display overrides. Source colors stay intact.
const ramps={
 '湖蓝':['#e0f1f7','#b8dce9','#77b9d5','#4395b6','#3682a8','#2f709c','#28597e'],
 '金褐':['#fff1ce','#f9dfa8','#eaba78','#d59053','#ad6138','#82462b','#532418'],
 '松绿':['#ebf4df','#c8e5bf','#95c4a5','#62a988','#3e8469','#285f4d','#173e39'],
 '紫红':['#f9e8ed','#eeb9cf','#da8bad','#b6689d','#994a82','#74325d','#432343']
};
function themeItems(l){
 if(l.id==='region')return currentRegions();
 return (groupsFor(doc.features).get(l.id)||[]).filter(o=>!o.hide)
}
function themeValue(o,k){
 const v=tableValue(o,k);return v!==''&&v!=null&&Number.isFinite(+v)?+v:NaN
}
function getTheme(){
 const t=doc.theme;
 if(!t||t.scope!==scope)return null;
 return t
}
function themeColor(o,base){
 const t=getTheme();if(!t||keyOf(o)!==t.layer)return base;
 const v=themeValue(o,t.key);
 if(!Number.isFinite(v)||v<t.min||v>t.bins.at(-1)?.limit)return base;
 return t.bins.find(b=>v<=b.limit)?.color||base
}
function themeDialog(){
 const targets=doc.layers.filter(l=>l.visible&&['region','lake','river','marker','border','label'].includes(l.id)||l.visible&&l.kind).filter(l=>themeItems(l).length);
 if(!targets.length)return toast('请先添加有数据的对象');
 const def=[$('dock').hidden?'':tableState.l,layer,active()&&keyOf(active()),'region'].find(k=>targets.some(t=>t.id===k))||targets[0].id;
 modal('数值分级设色',a=>{
  const l=field(a,'图层',def,'select',null,Object.fromEntries(targets.map(l=>[l.id,layerName(l.id)])));
  const k=field(a,'数值项','','select',null,{}),method=field(a,'分级方式','quantile','select',null,{quantile:'等频分位数',equal:'等间距'});
  const n=field(a,'级数',5,'number',null,{min:2,max:7,step:1});
  const ramp=field(a,'配色','湖蓝','select',null,Object.fromEntries(Object.keys(ramps).map(s=>[s,s])));
  const preview=el('div','line');a.append(preview);
  function paintRamp(){preview.replaceChildren();for(let col of ramps[ramp.value]){let b=el('div');b.style.cssText='height:15px;flex:1;background:'+col;preview.append(b)}}
  ramp.onchange=paintRamp;paintRamp();
  function choices(){
   const layer=layerBy(l.value),items=themeItems(layer);k.replaceChildren();
   const keys=new Map([['area','面积 km²'],['length','长度 / 周长 km']]);
   for(let o of items)for(let key of Object.keys(o.attrs||{}))keys.set('a:'+key,key);
   for(let [code,label] of keys)if(items.some(o=>Number.isFinite(themeValue(o,code))))k.add(new Option(label,code))
  }
  l.onchange=choices;choices();
  note(a,'按当前政区层级或图层的有效数值分级，图例随成图导出。保留原始颜色。数据更新后需重新计算分级。');
  if(doc.theme)button(a,'移除当前专题设色',()=>{change({theme:null},'移除专题设色');$('modal').close()});
  return()=>{
   if(!k.value)throw Error('请先建立数值字段并赋值');
   const values=themeItems(layerBy(l.value)).map(o=>themeValue(o,k.value)).filter(Number.isFinite).sort((a,b)=>a-b);
   if(!values.length)throw Error('没有有效数值');
   const count=Math.round(n.read()),min=values[0],max=values.at(-1);
   const levels=[...new Set(Array.from({length:count},(_,j)=>j===count-1?max:method.value==='equal'?min+(max-min)*(j+1)/count:values[Math.ceil(values.length*(j+1)/count)-1]))];
   const bins=levels.map((limit,i)=>({limit,color:ramps[ramp.value][levels.length===1?3:Math.round(i*6/(levels.length-1))]}));
   change({theme:{layer:l.value,scope,key:k.value,title:k.selectedOptions[0].text,min,bins},legend:true},'应用数值分级')
  }
 },'应用')
}
function zoneStats(mask,items){
 let n=0,km=0,sq=0,pts=0;
 for(let o of items){
  if(!overlaps(boxOf(o),bounds(mask)))continue;
  if(o.rings){
   const intersection=bool(o.rings,mask,'keep');if(!intersection.length)continue;
   sq+=Math.abs(area(intersection))*doc.km**2
  }else if(o.pts?.length>1){
   const segments=lineSection(o.pts,mask);if(!segments.length)continue;
   km+=segments.reduce((total,s)=>total+sequenceLength(s)*doc.km,0)
  }else{
   const p=pointObject(o)?[o.x,o.y]:o.pts?.[0];if(!p||!contains(mask,p))continue;pts++
  }
  n++
 }
 return {n,km,sq,pts}
}
function zonalDialog(){
 const mask=active();if(!mask?.rings?.length)return toast('请选择有范围的政区或面');
 modal('区内统计 · '+geoName(mask),a=>{
  const options=Object.fromEntries(doc.layers.filter(l=>l.visible&&groupsFor(doc.features).has(l.id)).map(l=>[l.id,layerName(l.id)]));
  if(!Object.keys(options).length){note(a,'没有可供统计的可见图层');return()=>{}}
  const target=field(a,'图层',options.river?'river':Object.keys(options)[0],'select',null,options);
  const summary=el('p');a.append(summary);
  const metric=field(a,'回写项目','n','select',null,{n:'对象数量',km:'区内总长度 km',sq:'区内总面积 km²'});
  const name=field(a,'数值字段','','text');let result;
  function rename(){name.value=layerName(target.value)+({n:'数量',km:'长度_km',sq:'面积_km²'})[metric.value]}
  function show(){
   const a=groupsFor(doc.features).get(target.value).filter(o=>o!==mask&&!o.hide);
   result=zoneStats(mask.rings,a);rename();
   summary.textContent='相交对象 '+result.n+' 个（含 '+result.pts+' 个点）\n区内长度 '+nice(result.km)+' km\n区内面积 '+nice(result.sq)+' km²'
  }
  target.onchange=show;metric.onchange=rename;show();
  note(a,'跨界图形先裁切再合计，重叠区按对象分别计入。点击取消只查看，写入会更新同名字段。');
  return()=>{const key=name.value.trim();if(!key||['__proto__','prototype','constructor'].includes(key))throw Error('请输入有效的字段名');
   swap(mask,withAttr(mask,key,round(result[metric.value])))}
 },'写入属性')
}
