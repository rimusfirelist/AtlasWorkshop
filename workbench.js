'use strict';
const glyphs={
 cards:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 lines:'M3 5h2M9 5h12M3 12h2M9 12h12M3 19h2M9 19h12',
 archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
 openMap:'M3 18V5h7l2 3h8v3M3 18l3-7h16l-3 8H3z',
 tablet:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2zM10 17h4',
 morePane:'M3 6H21M3 12H21M3 18H21',
 search:'M17 10a7 7 0 1 1 -14 0a7 7 0 1 1 14 0M15 15L21 21',
 undo:'M9 4L3 10L9 16M4 10H14Q21 10 21 19',redo:'M15 4L21 10L15 16M20 10H10Q3 10 3 19',
 save:'M4 3H17L21 7V21H4ZM8 3V10H16V3M8 21V14H17V21',
 export:'M13 4H20V11M20 4L10 14M9 5H4V20H19V15',
 magnet:'M6 3H2V12A9 9 0 0 0 20 12V3H16V12A5 5 0 0 1 6 12ZM2 8H6M16 8H20',
 grid:'M3 3H21V21H3ZM3 9H21M3 15H21M9 3V21M15 3V21',
 pen:'M4 20L8 9L18 4L21 7L16 17ZM4 20L12 12M16 5L20 9M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0',
 stack:'M3 8L12 3L21 8L12 13ZM3 13L12 18L15 16.5M3 17L12 22M19 13V21M15 17H23',
 bin:'M3 6H21M10 3H14M6 6L7 21H17L18 6M10 10V17M14 10V17',
 table:'M3 4H21V20H3ZM3 9H21M3 14H21M10 9V20',
 fit:'M2 9V3H8M16 3H22V9M22 15V21H16M8 21H2V15M7 8H17V16H7Z',
 star:'M12 2L15 9L22 10L17 15L18.5 22L12 18L5.5 22L7 15L2 10L9 9Z',
 plus:'M5 12H19M12 5V19',minus:'M5 12H19',max:'M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16',
 eye:'M2 12Q12 -2 22 12Q12 26 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
 eyeOff:'M3 3L21 21M3 12Q5 8 7 8M10 6Q17 5 22 12L19 15M15 18Q8 20 3 12',
 lock:'M5 10H19V21H5ZM8 10V6a4 4 0 0 1 8 0V10M12 14V17',
 unlock:'M5 10H19V21H5ZM8 10V6a4 4 0 0 1 8 0M12 14V17',
 grip:'M6 8H18M6 12H18M6 16H18',cross:'M5 5L19 19M19 5L5 19',
 filter:'M3 4H21L14 12V19L10 21V12Z',layers:'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17',
 circle:'M22 12a10 10 0 1 1 -20 0a10 10 0 1 1 20 0M16 12a4 4 0 1 1 -8 0a4 4 0 1 1 8 0',
 overlap:'M2 3H15V16H2ZM9 9H22V22H9ZM10 12L12 10M11 15L14 12',
 check:'M3 12L9 18L21 5',flow:'M3 4Q13 5 9 12T19 19M12 15L18 8L20 8M15 8H20V13'
};
function svgIcon(key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.65');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
 path.setAttribute('d',glyphs[key]||tools[key]?.[2]||glyphs.layers);svg.append(path);return svg
}
function iconButton(a,k,t,fn){const b=button(a,'',fn);b.title=t;b.setAttribute('aria-label',t);b.append(svgIcon(k));return b}
document.querySelectorAll('[data-icon]').forEach(b=>{b.prepend(svgIcon(b.dataset.icon));if(b.title)b.setAttribute('aria-label',b.title)});
const biomeNames=Object.fromEntries(Object.keys(biomes).map(k=>[k,k]));
function dropdown(root,options,value,fn,title){
 let n=el('select');n.title=title;n.setAttribute('aria-label',title);
 for(let [key,label] of Object.entries(options))n.add(new Option(label,key));
 n.value=value;n.onchange=()=>{fn(n.value);if(root.id==='localOpts')n.blur()};root.append(n);return n
}
function localOptions(){
 syncDrawBar();
 $('toolIcon').replaceChildren(svgIcon(tool));
 const bar=$('localOpts');bar.replaceChildren();
 drawingOptions(bar);
 if(Object.hasOwn(vectorKinds,tool))vectorOptions(bar);
 if(tool==='split')button(bar,'定位政区',()=>{const r=reg(regionId);if(r?.rings.length)frame(around(bounds(r.rings),1.35))});
 if(['marker','label'].includes(tool)){
  if(tool==='marker')symbolOptions(bar);
  const size=el('input'),color=el('input');size.type='number';size.title='字号 px';size.min=6;size.max=120;size.value=ink.size;size.style.width='66px';
  color.title='标注颜色';color.type='color';color.value=ink.color;color.style.width='40px';
  color.onchange=()=>{ink.color=color.value;properties();syncBrush()};size.onchange=()=>{size.value=ink.size=clamp(+size.value,6,120);properties()};
  bar.append(color,el('span','','字号'),size,el('span','','px'))
 }
 if(tool==='biome'){
  dropdown(bar,surfaceOptions(),biome,selectSurface,'自然地表');
  button(bar,'＋ 标注笔刷',()=>customBrushDialog())
 }
 if(tool==='node'){
  button(bar,'删除节点',deleteVertex);button(bar,'断开',splitAtNode);button(bar,'反向',reverseLine)
 }
 if(tool==='box'){
  dropdown(bar,{box:'矩形框选',lasso:'自由套索'},lassoMode?'lasso':'box',v=>{lassoMode=v==='lasso';localOptions()},'选择方式');
  if(lassoMode)$('hint').textContent='沿目标外围画一圈 · Shift 追加到选择集'
 }
 if(tool==='select'||tool==='box'){
  button(bar,'属性表',()=>showTable()).prepend(svgIcon('table'));button(bar,'定位选择',locateSelection);
  button(bar,'取消选择',highlightNone)
 }
 if(tool==='measure'||tool==='acreage'){
  button(bar,'重测',cancelPoints);
  if(tool==='measure')button(bar,'校准比例',calibrate)
 }
 if(tool==='elevate')terrainControls(bar);
 syncBrush();

 if(tool==='legend'){button(bar,'图例符号库…',()=>openSymbols(),'action');button(bar,'图面整饰',pageDialog)}
 syncCursor()
}
function syncWorkbench(){
 for(let k of selection)if(!feature(k)&&!reg(k))selection.delete(k);
 if(selectedNode?.object!==active())selectedNode=null;
 if(layer&&!layerBy(layer))layer='';
 $('gridOn').classList.toggle('on',!!doc.grid?.show);
 $('snapOn').classList.toggle('on',snapping);
 $('coords').textContent=doc.geo?'等距圆柱 · λ φ':'本地平面 · km';
 $('paintchips').style.setProperty('--land',doc.land);$('paintchips').style.setProperty('--sea',doc.sea);
 $('regionRemove').disabled=!reg(selected);$('objectRemove').disabled=!feature(selected)&&!selection.size;
 $('deleteItem').disabled=!layerBy(layer)?.kind;
 syncTimeline();if(!$('history').hidden)drawHistory();
 for(let k of Object.keys(paneNodes))if(k.endsWith('Panel')&&!$(k).hidden)updateSpecialPanel(k);
 if(!$('dock').hidden)renderTable();
 if(Object.hasOwn(vectorKinds,tool)||['land','biome','river','width','region','edge','split','eraser','border'].includes(tool))localOptions();syncPointActions()
}
let miniCache=null,miniView=null;
function updateNavigator(){
 if($('overview').hidden||!$('mini').offsetWidth)return;
 const c=$('mini'),w=c.clientWidth,h=c.clientHeight;
 if(!h||!w)return;
 const [x,y,b,d]=doc.bounds,s=Math.min((w-10)/b,(h-8)/d);
 let ox=w/2-(x+b/2)*s,oy=h/2-(y+d/2)*s;
 miniView={ox,oy,s};
 const width=Math.floor(w*dpr),height=Math.floor(h*dpr);
 if(c.width!==width)c.width=width;if(c.height!==height)c.height=height;
 let cx=c.getContext('2d');cx.setTransform(dpr,0,0,dpr,0,0);
 if(!miniCache||miniCache.scope!==scope||miniCache.w!==w||miniCache.h!==h||miniCache.rings!==doc.rings||miniCache.regions!==doc.regions||miniCache.dpr!==dpr||miniCache.sea!==doc.sea||miniCache.land!==doc.land){
  let buf=el('canvas');buf.width=c.width;buf.height=c.height;
  let g=buf.getContext('2d');g.scale(dpr,dpr);g.fillStyle='#222426';g.fillRect(0,0,w,h);g.fillStyle=doc.sea;g.fillRect(ox+x*s,oy+y*s,b*s,d*s);g.translate(ox,oy);g.scale(s,s);
  const poly=(rs,col)=>{g.fillStyle=col;const p=memo(rs,'mini',()=>new Path2D(polygonD(rs,3.2)));g.fill(p,'evenodd');g.strokeStyle='#4a6679';g.lineWidth=.4/s;g.stroke(p)};
  poly(doc.rings,scope?'#ffffff':doc.land);if(scope)poly(reg(scope).rings,reg(scope).color);for(let r of child(scope))if(!r.hide)poly(r.rings,r.color);
  miniCache={w,h,scope,rings:doc.rings,regions:doc.regions,sea:doc.sea,land:doc.land,dpr,buf}
 }
 cx.drawImage(miniCache.buf,0,0,w,h);
 const a=ox+(view.x-W/view.s/2)*s,b0=oy+(view.y-H/view.s/2)*s,ww=W/view.s*s,hh=H/view.s*s;
 cx.beginPath();cx.rect(0,0,w,h);cx.rect(a,b0,ww,hh);cx.fillStyle='#10222c35';cx.fill('evenodd');cx.strokeStyle='#ff4d44';cx.lineWidth=1.6;cx.strokeRect(a,b0,ww,hh);
 $('magnification').value=Math.log2(view.s);$('scaleNum').textContent=nice(view.s*100,1)+'%'
}
function panMini(e){
 if(!miniView)return;
 const b=$('mini').getBoundingClientRect(),{ox,oy,s}=miniView;
 view={...view,x:(e.clientX-b.left-ox)/s,y:(e.clientY-b.top-oy)/s};requestPaint()
}
$('mini').onpointerdown=e=>{$('mini').setPointerCapture(e.pointerId);panMini(e)};
$('mini').onpointermove=e=>{if($('mini').hasPointerCapture(e.pointerId))panMini(e)};
$('magnification').oninput=e=>zoomAt(2**Number(e.target.value)/view.s);
$('more').onclick=()=>zoomAt(1.35);$('less').onclick=()=>zoomAt(1/1.35);
function drawHistory(){
 const a=$('history');a.replaceChildren();
 const list=['初始状态',...past.map(s=>s.title),...future.slice().reverse().map(s=>s.title)];
 for(let [i,t] of list.entries()){
  let b=button(a,t,()=>{let n=i-past.length;for(let j=0;j<Math.abs(n);j++)rewind(n>0)},i===past.length?'on':'');
  if(i>past.length)b.style.color='#aaa';b.prepend(svgIcon(i>past.length?'redo':'undo'))
 }
 a.querySelector('.on')?.scrollIntoView({block:'nearest'})
}
function pageTab(k){revealPane(k)}
function togglePanels(){hideWorkspace(true)}
$('hidePanels').onclick=togglePanels;
$('dockGrip').onpointerdown=e=>$('dockGrip').setPointerCapture(e.pointerId);
$('dockGrip').onpointermove=e=>{if($('dockGrip').hasPointerCapture(e.pointerId))document.documentElement.style.setProperty('--table',clamp($('middle').getBoundingClientRect().bottom-e.clientY,100,innerHeight/2)+'px')};
$('dockGrip').ondblclick=()=>document.documentElement.style.removeProperty('--table');
function layerRow(div,l,index){
 const eye=iconButton(div,l.visible?'eye':'eyeOff','显示或隐藏',()=>setLayer(l.id,{visible:!l.visible}));div.prepend(eye);
 iconButton(div,l.locked?'lock':'unlock','锁定编辑',()=>setLayer(l.id,{locked:!l.locked})).style.opacity=l.locked?'1':'.52';
 const grip=el('span','grip');grip.style.flex='none';grip.append(svgIcon('grip'));grip.title='拖动图层，或使用 Alt + 上下方向键';div.append(grip);
 div.draggable=true;div.tabIndex=0;
 const move=(from,to)=>{if(from<0||to<0||from===to||to>=doc.layers.length)return;const a=doc.layers.slice();a.splice(to,0,a.splice(from,1)[0]);change({layers:a},'调整图层顺序')};
 div.ondragstart=e=>e.dataTransfer.setData('application/atlaslayer',l.id);
 div.ondragover=e=>{if(e.dataTransfer.types.includes('application/atlaslayer')){e.preventDefault();div.classList.add('drag')}};
 div.ondragleave=()=>div.classList.remove('drag');
 div.ondrop=e=>{e.preventDefault();div.classList.remove('drag');move(doc.layers.findIndex(v=>v.id===e.dataTransfer.getData('application/atlaslayer')),index)};
 div.onkeydown=e=>{if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(index,index+(e.key==='ArrowUp'?-1:1))}};
 div.ondblclick=()=>{if(l.kind){activeVector=l.id;chooseTool(l.kind)}else if(l.id in tools)chooseTool(l.id)}
}
const presets={
 point:['地点','point',{color:'#a53d4b',icon:'dot'}],line:['路径','line',{}],polygon:['范围','polygon',{}],
 road:['道路','line',{color:'#fff2cf',stroke:'#926244',style:'road',width:3}],
 rail:['铁路','line',{color:'#f9f9f9',stroke:'#3c4557',style:'rail',width:1.5}],
 route:['航路','line',{color:'#276994',style:'route'}],
 estate:['用地','polygon',{color:'#d1a050',fill:45,stroke:'#8e643c'}],
 park:['保护区','polygon',{color:'#50976d',fill:30,stroke:'#276350'}]
};
function newLayerDialog(kind='line'){
 modal('新建矢量图层',a=>{
  const pre=field(a,'图层预设',kind,'select',null,Object.fromEntries(Object.entries(presets).map(([k,v])=>[k,v[0]+'  ·  '+vectorKinds[v[1]]])));
  const n=field(a,'名称',presets[kind][0],'text',null,{maxLength:64});
  pre.onchange=()=>n.value=presets[pre.value][0];
  note(a,'可单独设置符号、线型、线宽、填色和字段。线与面按 Enter 收笔。');
  return()=>{if(!n.value.trim())throw Error('请输入图层名称');const [,type,opts]=presets[pre.value],l=vectorLayer(n.value.trim(),type,{...opts,preset:pre.value});makeLayer(l);chooseTool(type,pre.value===type?'':pre.value);layer=l.id;refresh()}
 },'创建并绘制')
}
function layerProperties(p,l){
 const prop=(t,k,type,extra,def)=>field(p,t,l[k]??def,type,v=>{if(k==='name'&&!v.trim())return;setLayer(l.id,{[k]:v})},extra);
 const row=el('div','line');p.append(row);
 button(row,'绘制'+vectorKinds[l.kind],()=>{if(blocked(l.id))return;activeVector=l.id;chooseTool(l.kind)});
 button(row,'属性表',()=>tableFor(l.id));button(row,'添加字段',()=>addFieldDialog(l));
 prop('图层名','name','text',{maxLength:64});prop('主色','color','color');
 if(l.kind!=='point')prop('描边色','stroke','color');
 if(l.kind==='line'){
  prop('线型','style','select',strokeNames);
  if(!l.analysisResult){
   if(!Object.hasOwn(roadSpeed,l.style))prop('参与路网','network','checkbox',{},false);
   if(transportLayer(l))prop('默认 km/h','speed','number',{min:1,max:2000,step:'any'},roadSpeed[l.style]||40)
  }
 }
 if(l.kind==='point')prop('符号','icon','select',iconNames(),'city');
 if(l.kind==='polygon')prop('填色 %','fill','range',{min:0,max:100,step:1});
 prop(l.kind==='point'?'半径 px':'线宽 px','width','number',{min:.1,max:60,step:.1});
 prop('显示标注','labels','checkbox');prop('字号 px','font','number',{min:6,max:64,step:1},12);prop('列入图例','legend','checkbox',{},true);
 button(p,'删除图层…',()=>deleteLayer(l),'danger')
}
function deleteLayer(l){
 if(!l?.kind||blocked(l.id))return;
 modal('删除图层',a=>{note(a,'移除「'+l.name+'」及其中的 '+(groupsFor(doc.features).get(l.id)?.length||0)+' 个对象，操作可撤销。');
  return()=>{layer=activeVector='';selection.clear();change({theme:doc.theme?.layer===l.id?null:doc.theme,layers:doc.layers.filter(q=>q!==l),features:doc.features.filter(f=>keyOf(f)!==l.id)},'移除矢量图层','')}
 },'移除')
}
$('deleteItem').onclick=()=>deleteLayer(layerBy(layer));
$('newLayer').onclick=()=>newLayerDialog();
$('paintchips').onclick=()=>documentDialog();
$('snapOn').onclick=()=>{snapping=!snapping;prefs.snapEnabled=snapping;putLocal(prefKey,prefs);$('snapOn').classList.toggle('on',snapping);if(tool==='river'){localOptions();properties()}queueOverlay();toast('端点与线段吸附已'+(snapping?'开启':'关闭'))};
$('gridOn').onclick=()=>change({grid:{...doc.grid,show:!doc.grid?.show}},'切换格网');
function toggleArrows(){change({arrows:!doc.arrows},'切换河流流向')}
function locateSelection(){
 const objects=selectionObjects().filter(o=>!o.rings||o.rings.length);
 if(objects.length===1)return highlight(objects[0],true,true);
 if(!objects.length)return toast('请先选择对象');
 const pts=objects.flatMap(o=>{const [a,b,c,d]=boxOf(o);return [[a,b],[c,d]]});
 if(scope&&objects.some(o=>!withinScope(o)))scope='';
 frame(around(bounds(pts),1.3));refresh()
}

function bufferDialog(){
 const items=selectionObjects();if(!items.length)return toast('请选择地点、线或面');
 modal('建立缓冲区',a=>{
  const radius=field(a,'距离 km',10,'number',null,{min:-10000,max:10000,step:'any'});
  const title=field(a,'结果名称',geoName(items[0])+' · 缓冲区','text');
  note(a,'按平面直线距离计算。负值会向内部收缩面，多对象的结果将合并。');
  return()=>resultPolygon(title.value,items.reduce((r,o)=>bool(r,bufferShape(o,radius.read()),'add'),[]),'缓冲距离 '+radius.read()+' km')
 },'计算')
}
function overlayDialog(){
 const items=selectionObjects(),base=active()||items[0];
 if(!base?.rings?.length)return toast('请先选中政区、湖泊或矢量面');
 modal('面叠加分析',a=>{
  const op=field(a,'运算','add','select',null,{add:'合并 / 消除重叠',keep:'求交集',cut:'相减 · 从第一个面扣除其余面'});
  const options=Object.fromEntries(allObjects().filter(o=>o!==base&&o.rings?.length).map(o=>[o.id,layerName(keyOf(o))+' / '+geoName(o)]));
  note(a,'基准面为「'+geoName(base)+'」。结果将写入独立图层。');
  const second=field(a,'叠加对象',items.length>1?'all':Object.keys(options)[0]||'','select',null,{...(items.length>1?{all:'其余所选对象'}:{}),...options});
  const name=field(a,'新图层','叠加结果','text');
  return()=>{let others=second.value==='all'?items.filter(o=>o!==base):[feature(second.value)||reg(second.value)].filter(Boolean);resultPolygon(name.value,combine([base,...others],op.value))}
 },'计算')
}
function spatialQuery(){
 const mask=active();if(!mask?.rings?.length)return toast('请先选择一个有范围的政区或面');
 modal('按空间位置选择',a=>{
  const options=Object.fromEntries(doc.layers.filter(l=>!['land','reference','legend','elevation'].includes(l.id)).map(l=>[l.id,layerName(l.id)]));
  const target=field(a,'查找图层','marker','select',null,options);
  note(a,'查找位于「'+geoName(mask)+'」内的点，以及穿过或覆盖该范围的线和面。结果会显示在属性表中。');
  return()=>{const result=allObjects().filter(o=>o!==mask&&keyOf(o)===target.value&&intersects(o,mask.rings));
   setSelection(result);tableFor(target.value,true);toast('找到 '+result.length+' 个对象')}
 },'查找')
}
function auditDialog(){
 modal('地理检查',a=>{
  note(a,'检查下游端点、海面上的陆上符号、重复节点、空面以及政区越界和重叠。面积误差小于 0.1 km² 的政区碎片忽略。');
  note(a,'结果只供定位，内流河、特殊岛城等可能是有意设计。修改工程后请重新检查。');
  return inspectDocument
 },'运行检查')
}
function calibrate(){
 const total=sequenceLength(vertices,false);
 if(!(total>0))return toast('请先用 I 标出已知距离的两个或多个点');
 modal('用已知距离校准比例尺',a=>{
  const km=field(a,'实际距离 km',round(total*doc.km),'number',null,{min:.0001,max:1e8,step:'any'});
  note(a,'这会改变所有地物的距离和面积读数，几何形状保持原样。');
  return()=>{const n=km.read()/total;if(n<.00001||n>10000)throw Error('比例尺超出范围');change({km:n},'校准比例尺')}
 })
}
function simplifyDialog(){
 const o=active();if(!o?.pts||o.pts.length<3)return toast('请选择至少三个节点的线');
 modal('简化线段',a=>{
  const v=field(a,'容差 km',round(doc.km/view.s),'number',null,{min:.0001,max:1e5,step:'any'});
  note(a,'保留首尾端点，从 '+o.pts.length+' 个节点中移除偏离量小于容差的中间点。');
  return()=>swap(o,simplifyLine(o,v.read()/doc.km))
 })
}
function gridDialog(){
 modal('平面坐标格网',a=>{
  const visible=field(a,'显示格网',true,'checkbox'),step=field(a,'间隔 · 单位',doc.grid?.step||0,'number',null,{min:0,max:1e6,step:'any'}),exported=field(a,'随成图导出',!!doc.grid?.export,'checkbox');
  note(a,'间隔设为零时按缩放自动选择。过密时会限制最小间距。');
  return()=>change({grid:{show:visible.checked,step:step.read(),export:exported.checked}},'设置格网')
 })
}
function pageDialog(){
 modal('地图整饰',a=>{
  const title=field(a,'图名',doc.page?.title??doc.title,'text',null,{maxLength:100});
  const subtitle=field(a,'副标题',doc.page?.subtitle||'','text',null,{maxLength:120});
  const frame=field(a,'图框',doc.page?.frame??true,'checkbox'),north=field(a,'指北针',doc.page?.north!==false,'checkbox'),scale=field(a,'比例尺',doc.page?.scale!==false,'checkbox'),legend=field(a,'图例',doc.legend,'checkbox');
  note(a,'留空可隐藏图名。图例位于右上角时，指北针移到左上角。设置同时用于画布和成图。');
  return()=>change({page:{title:title.value,subtitle:subtitle.value,frame:frame.checked,north:north.checked,scale:scale.checked},legend:legend.checked},'调整成图')
 })
}
function toggleRulers(){change({rulers:!doc.rulers},'切换坐标标尺')}
function drawRulers(c){
 if(!doc.rulers)return;
 c.save();c.fillStyle='#303030ed';c.fillRect(0,0,W,17);c.fillRect(0,0,17,H);
 const step=scaleUnits(view.s)[0]/doc.km/5;
 c.strokeStyle='#999';c.fillStyle='#eee';c.font='10px Segoe UI';c.lineWidth=1;
 for(let j=0;j<2;j++){
  const n=world(0,0)[j],len=j?H:W,first=Math.ceil(n/step);
  for(let i=first;i<first+1600;i++){
   let pos=Math.round((step*i-n)*view.s)+.5;if(pos>len)break;if(pos<18)continue;
   const main=i%5===0;c.save();if(j){c.translate(0,pos);c.rotate(-Math.PI/2)}else c.translate(pos,0);
   c.beginPath();c.moveTo(0,17);c.lineTo(0,main?9:14);c.stroke();if(main)c.fillText(String(round(step*i)),3,11);c.restore()
  }
 }c.restore()
}
const clickId=k=>()=>$(k).click();
const menuSpec={
 '文件':[['作品库','',()=>window.atlasGallery.show()],['新建地图…','Ctrl+N',clickId('new')],['打开示例工程…','',()=>openExample()],['文档设置…','Ctrl+Alt+P',()=>documentDialog()],['打开工程…','Ctrl+O',clickId('open')],['打开最近文件…','Ctrl+Shift+O',()=>recentFiles.show()],['保存工程…','Ctrl+S',clickId('save')],['保存到作品库','',clickId('saveLibrary')],['恢复的…','',clickId('recover')],null,['置入参考图…','',clickId('imageFile')],['导入矢量或 CSV…','',clickId('dataFile')],['导出要素与属性…','',exportData],['页面排版…','',()=>openSheet()],['导出地图…','Ctrl+E',clickId('export')]],
 '编辑':[['撤销','Ctrl+Z',clickId('undo')],['重做','Ctrl+Shift+Z',clickId('redo')],null,['复制所选对象','Ctrl+J',duplicateObjects],['删除对象','Del',removeSelected],['取消选择','Ctrl+D',highlightNone],null,['直接选择节点','A',()=>chooseTool('node')],['断开线段','',splitAtNode],['反转方向','',reverseLine],['简化线段…','',simplifyDialog],['首选项…','Ctrl+K',()=>preferencesDialog()],['数位板与笔刷…','',clickId('tablet')]],
 '地图':[['坐标与比例…','',coordsDialog],['用测线校准…','',calibrate],['平面格网…','Ctrl+G',gridDialog],['显示河流方向','',toggleArrows],null,['图例设置','K',()=>chooseTool('legend')],['地图整饰…','',pageDialog],['添加视野书签…','',clickId('mark')]],
 '图层':[['新建矢量图层…','Ctrl+L',()=>newLayerDialog()],['添加政区…','',clickId('addRegion')],['沿线划分政区','X',()=>chooseTool('split')],['进入下级政区','',clickId('isolate')],['返回世界','',()=>enter('')],null,['打开属性表','F6',()=>showTable(true)],['按字段筛选…','',()=>{showTable(true);filterDialog()}],['批量赋值…','',batchDialog]],
 '分析':[['折线测距与方位','I',()=>chooseTool('measure')],['测量面积','U',()=>chooseTool('acreage')],['按空间位置选择…','',spatialQuery],['建立缓冲区…','',bufferDialog],['面叠加分析…','',overlayDialog],['地理检查…','',auditDialog],['区内统计…','',zonalDialog],['分级设色…','',themeDialog]],
 '制作':[['推演高程…','',()=>generateDEM()],['导入 ASC 高程…','',clickId('heightFile')],['雕刻高程','Y',()=>chooseTool('elevate')],['提取等高线…','',()=>doc.dem?contourDialog():toast('请先建立高程')],['生成河网…','',()=>doc.dem?flowDialog():toast('请先建立高程')],['汇水区与分水界','O',()=>chooseTool('pour')],null,['交通网络','',()=>revealPane('networkPanel')],['年代地图','',()=>revealPane('timePanel')],['沿线排字…','',()=>active()?.pts?.length>=2?letteringDialog(active()):toast('请先选中线对象')],['页面排版…','',()=>openSheet()]],
 '视图':[['适合窗口','F',fit],['定位所选对象','',locateSelection],['实际大小','100%',clickId('zoom')],['标尺','Ctrl+R',toggleRulers],['切换格网',"Ctrl+'",clickId('gridOn')],['智能吸附','',clickId('snapOn')]],
 '窗口':[],
 '帮助':[['图文使用说明','',()=>openGuide()],['打开示例工程…','',()=>openExample()],['操作指南','',clickId('help')],['查找命令…','Ctrl+F',()=>commandPalette()]]
};
function commandList(root,list,search=false){
 if(list===menuSpec['窗口'])list=windowCommands();
 for(let entry of list){
  if(!entry){root.append(el('hr'));continue}
  const [name,key,fn]=entry;
  const b=button(root,name,()=>{$('menu').hidden=true;if(search)$('modal').close();fn()});
  b.append(el('kbd','',key))
 }
}
for(let [name,list] of Object.entries(menuSpec)){
 const b=button($('menus'),name,()=>{
  let menu=$('menu');if(!menu.hidden&&menu.dataset.key===name){menu.hidden=true;return}
  menu.replaceChildren();menu.hidden=false;menu.dataset.key=name;menu.style.left=b.getBoundingClientRect().left+'px';menu.style.top='33px';commandList(menu,list)
 });
 b.onpointerenter=()=>{if(!$('menu').hidden&&$('menu').dataset.key!=='panel'&&$('menu').dataset.key!==name)b.click()}
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menu,#menus'))$('menu').hidden=true});
function commandPalette(){
 modal('查找命令',a=>{
  const search=el('input'),root=el('div','commands');search.placeholder='输入工具名称、菜单命令或快捷键';a.append(search,root);
  const list=[...windowCommands().filter(Boolean),...Object.values(menuSpec).flat().filter(Boolean),['图例符号库','',()=>openSymbols()],...drawCommands(),...Object.entries(tools).map(([k,[name,key]])=>[name,key,()=>choosePreset(k)])];
  search.oninput=()=>{root.replaceChildren();commandList(root,list.filter(row=>row.slice(0,2).join(' ').toLowerCase().includes(search.value.toLowerCase())),true)};
  search.oninput();search.onkeydown=e=>{if(e.key==='Enter')root.querySelector('button')?.click()};
  return()=>{root.querySelector('button')?.click();return false}
 },'执行')
}
$('command').onclick=commandPalette;
for(let [i,[name,,fn]] of menuSpec['分析'].entries()){
 const b=button($('analysis'),name,fn);b.prepend(svgIcon(['measure','acreage','filter','circle','overlap','check','table','layers'][i]))
}
