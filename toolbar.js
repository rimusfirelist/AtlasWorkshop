'use strict';
// The rail, command search and keyboard all dispatch the same drawing tools.
tools.pathText=['沿线排字','C','M3 18Q8 8 21 12M6 8V5H16V8M11 5V14','点选河道、道路、边界或山脊，按路径排字'];
Object.assign(glyphs,{
 road:'M3 20C4 12 14 10 11 3M13 21C11 14 24 10 17 3M8 20L9 17M12 14L14 11M15 8L14 5',
 rail:'M4 19L18 3M8 22L22 6M3 15L12 22M7 10L16 17M11 6L20 13M15 2L23 8',
 route:'M3 18Q8 0 21 10M3 18L2 14M3 18L8 16M18 6L21 10L17 12M6 21H9M13 21H16M20 21H22',
 createRegion:'M11 19L4 21V6L11 3L19 6V10M11 3V10M17 12V22M12 17H22',
 park:tools.biome[2],estate:tools.polygon[2]
});
const toolGroups=[
 ['选择与视图',{select:'选择',node:'节点',box:'框选',pan:'平移'}],
 ['地理笔刷 · 面',{land:'陆地',cut:'海洋',lake:'湖泊',region:'政区'}],
 ['地理笔刷 · 路径',{river:'河流',ridge:'山脉',road:'道路',rail:'铁路',route:'航路',border:'界线',line:'线',polygon:'面'}],
 ['标注笔刷',{biome:'群系',marker:'符号',label:'文字',pathText:'沿线',point:'点',legend:'图例'}],
 ['修整与高程',{edge:'勾边',recoast:'重画',warp:'推岸',width:'河宽',elevate:'高程',pour:'汇水'}],
 ['管理与量测',{createRegion:'建区',split:'分区',measure:'测距',acreage:'面积'}]
];
let drawPreset='',undoPoints=[],pathModes={river:'free',ridge:'free',border:'free'};
const pathChoices={free:'手绘',straight:'折线',curve:'曲线',bezier:'贝塞尔钢笔'};
const byPoints=(k=tool)=>!!pathModes[k]&&pathModes[k]!=='free';
const pathPoints=ps=>pathModes[tool]==='curve'?soften(2,ps,false):penPath(ps);
function choosePreset(k){
 if(k==='land'&&!gesture&&!vertices.length)landOwner='';
 if(k==='dry')return useEraser('water');
 if(k==='createRegion')return $('addRegion').click();
 if(tools[k])return chooseTool(k,['line','polygon'].includes(k)?k:'');
 chooseTool(presets[k][1],k)
}
function matchesTool(l,kind){
 if(l?.kind!==kind)return false;
 if(!drawPreset)return true;
 if(drawPreset===kind)return (!l.preset||l.preset===kind)&&!(kind==='line'&&Object.hasOwn(roadSpeed,l.style));
 if(kind==='line'&&Object.hasOwn(roadSpeed,drawPreset))return l.style===drawPreset&&(!l.preset||l.preset===drawPreset);
 return l.preset===drawPreset
}
function makeTarget(kind){
 const spec=presets[drawPreset];
 return spec?vectorLayer(spec[0],kind,{...spec[2],preset:drawPreset}):vectorLayer(vectorKinds[kind]+'图层 '+(doc.layers.filter(l=>l.kind===kind).length+1),kind)
}
function paletteExtras(){
 return ['road','rail','route','estate','park'].map(k=>['绘制'+presets[k][0],'',()=>choosePreset(k)])
}
function setPathMode(k,mode){
 if(vertices.length&&mode==='free'){toast('先完成当前路径，或按 Esc 取消');localOptions();return}
 if(k==='river'&&mode!=='free'&&riverInk.profile==='pressure')riverInk.profile='flow';
 pathModes[k]=mode;if(vertices.length)notePath();localOptions();settings();properties();overlay()
}
function edgeMode(i){
 if(!chooseTool('edge'))return;
 $('operation').selectedIndex=i;localOptions()
}
let lassoMode=false;
const toolVariants={
 box:()=>[['矩形框选','Q',()=>{lassoMode=false;chooseTool('box')}],['自由套索','',()=>{lassoMode=true;chooseTool('box')}]],
 edge:()=>['增加陆地','切去陆地','勾画湖岸','划入政区','划出政区','湿地','旱区'].map((s,i)=>[s,'',()=>edgeMode(i)]),
 lake:()=>[['湖泊笔刷','L',()=>chooseTool('lake')],['逐点勾画湖岸','',()=>edgeMode(2)]],
 region:()=>[['画笔划入','G',()=>chooseTool('region')],['橡皮划出','E',()=>{tips.eraser='free';useEraser('region')}],['勾画区界','',()=>edgeMode(3)],['围合擦除','',()=>{tips.eraser='straight';useEraser('region')}]],
 line:()=>[['普通线','2',()=>choosePreset('line')],...paletteExtras().slice(0,3)],
 polygon:()=>[['普通面','3',()=>choosePreset('polygon')],...paletteExtras().slice(3)],
 marker:()=>[['打开图例符号库…','',()=>openSymbols()],['新建自定义图标…','',()=>editSign()],null,...['capital','city','village','port','airport','peak','spring'].map(k=>[icons[k],'',()=>chooseSign(k)])],
 biome:()=>[['新建标注笔刷…','',()=>customBrushDialog()],null,...Object.entries(surfaceOptions()).map(([k,name])=>[name,'',()=>selectSurface(k)])],
 river:()=>[...pathVariants('river'),null,...Object.entries(riverModes).map(([k,v])=>[v,'',()=>{if(chooseTool('river')){riverInk.profile=k;if(k==='pressure')pathModes.river='free';localOptions();properties()}}]),null,['按高程生成河网…','',()=>doc.dem?flowDialog():toast('请先在地形工作区建立高程')]],
 ridge:()=>pathVariants('ridge'),
 border:()=>[...pathVariants('border'),null,...Object.keys(manualChoices()).map(v=>[v,'',()=>{if(chooseTool('border')){ink.style=$('operation').value=v;syncBrush()}}])],
 width:()=>[['局部调宽','Shift+W',()=>chooseTool('width')],['设置首尾宽度…','',()=>widthDialog()]]
};
function pathVariants(k){
 return Object.entries(pathChoices).map(([v,label])=>[label+' · '+tools[k][0],'',()=>{if(chooseTool(k))setPathMode(k,v)}])
}
function flyout(b,k){
 const n=$('menu');n.replaceChildren();n.dataset.key='panel';commandList(n,toolVariants[k]());
 n.hidden=false;const rect=b.getBoundingClientRect();n.style.left=rect.right+3+'px';n.style.top=clamp(rect.top,3,innerHeight-n.offsetHeight-5)+'px'
}
function railDisplay(){
 const rail=$('rail'),compact=panes.single||panes.compact;
 rail.classList.toggle('compact',!!compact);rail.classList.toggle('single',!!panes.single);
 const b=$('columns');b.replaceChildren(el('span','','工具'),el('span','',panes.single?'»':'«'));
 b.title='切换到'+(panes.single?'带名称的双列':compact?'单列图标':'双列图标');b.setAttribute('aria-label',b.title)
}
function cycleRail(){
 const mode=panes.single?0:panes.compact?2:1;
 panes.compact=mode>0;panes.single=mode===2;railDisplay();rememberWorkspace()
}
function bootToolbar(){
 for(const [group,items] of toolGroups){
  const header=el('div','groupTitle',group);$('tools').append(header);
  for(let [k,t] of Object.entries(items)){
   const name=tools[k]?.[0]|| (k==='createRegion'?'添加政区':'绘制'+presets[k][0]);
   const key=tools[k]?.[1],more=!!toolVariants[k];
   let timer=0,long=false;
   const b=button($('tools'),'',e=>{
    if(long){long=false;return}
    const r=b.getBoundingClientRect();
    if(more&&e.detail&&(e.clientX>r.right-12&&e.clientY>r.bottom-13))return flyout(b,k);
    choosePreset(k)
   });
   b.dataset.tool=k;b.title=name+(key?'   '+key:'')+(more?'\n长按或右键查看更多画法':'');
   b.setAttribute('aria-label',name);b.append(svgIcon(k),el('span','',t));
   if(more){
    b.className='variants';b.setAttribute('aria-haspopup','true');
    b.oncontextmenu=e=>{e.preventDefault();flyout(b,k)};
    b.onpointerdown=e=>{long=false;if(e.button===0)timer=setTimeout(()=>{long=true;flyout(b,k)},450)};
    b.onpointercancel=b.onpointerup=b.onpointerleave=()=>clearTimeout(timer);
    b.onkeydown=e=>{if(e.key==='ArrowRight'){e.preventDefault();flyout(b,k);$('menu').querySelector('button')?.focus()}}
   }
  }
 }
 $('cancelDrawing').onclick=cancelPoints;
 $('diamVal').onchange=()=>{$('diam').value=clamp(Math.round(+$('diamVal').value||1),1,220);$('diam').oninput()};
 $('diamVal').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('menu').hidden){$('menu').hidden=true;e.stopImmediatePropagation();e.preventDefault()}
 },true)
}
function syncPointActions(){
 window.atlasTouch?.sync();
 const pending=!!(vertices.length||undoPoints.length);
 $('undo').disabled=pending?!vertices.length:!past.length;$('redo').disabled=pending?!undoPoints.length:!future.length;
 $('undo').title=pending?'撤销上一个控制点  Ctrl+Z':'撤销  Ctrl+Z';
 $('redo').title=pending?'恢复控制点  Ctrl+Shift+Z':'重做  Ctrl+Shift+Z';
 $('cancelDrawing').hidden=!pending;
 $('finish').disabled=!vertices.length;
 $('finish').textContent=(areaOutline()||['edge','polygon'].includes(tool)?'闭合':'完成')+(vertices.length?' '+vertices.length:'')
}
function undoDrawing(redo){
 if(!vertices.length&&!undoPoints.length)return rewind(redo);
 const a=redo?undoPoints:vertices,b=redo?vertices:undoPoints;if(a.length){b.push(a.pop());notePath()}
 measureFixed=false;syncPointActions();overlay()
}
function cancelPoints(){
 cancelStamp();
 if(vertices.length)notePath();
 vertices=[];undoPoints=[];measureFixed=false;gesture=null;syncPointActions();overlay();requestPaint()
}
function quickNumber(bar,label,value,min,max,fn,unit='',title=label){
 const l=el('label','quickNumber',label),v=el('input');v.type='number';v.value=value;v.min=min;v.max=max;v.title=title;v.setAttribute('aria-label',title);
 v.onchange=()=>{v.value=clamp(Math.round(+v.value),min,max);fn(+v.value);overlay()};
 v.onkeydown=e=>{if(e.key==='Enter')v.blur()};l.append(v,el('span','',unit));bar.append(l);return v
}
function vectorOptions(bar){
 const matches=doc.layers.filter(l=>matchesTool(l,tool)),opts=matches.filter(l=>l.visible&&!l.locked),l=chooseVector(tool);
 const pending=matches.length?'图层不可写':'首笔新建 · '+(presets[drawPreset]?.[0]||vectorKinds[tool]);
 const choices=Object.fromEntries(opts.map(o=>[o.id,o.name]));
 dropdown(bar,opts.length?choices:{'':pending},l?.id||'',v=>{activeVector=layer=v;selected='';tab='layers';refresh()},'目标图层').disabled=!opts.length;
 button(bar,'＋ 图层',()=>newLayerDialog(drawPreset||tool)).title='新建目标图层';
 if(!l&&matches.length)button(bar,'查看图层',()=>revealPane('layers'));
 if(l)button(bar,'图层样式',()=>{layer=l.id;selected='';revealPane('inspector');refresh()})
}
function drawingOptions(bar){
 const name=drawPreset&&drawPreset!==tool?'绘制'+presets[drawPreset][0]:tools[tool][0];
 $('modeName').textContent=name;$('toolIcon').replaceChildren(svgIcon(drawPreset||tool));
 const b=$('tools').querySelector('.on');b?.classList.remove('on');b?.setAttribute('aria-pressed','false');
 const next=$('tools').querySelector('[data-tool="'+(['road','rail','route'].includes(drawPreset)?drawPreset:tool)+'"]');
 next?.classList.add('on');next?.setAttribute('aria-pressed','true');
 if(tool==='border'&&$('operation').options[0])$('operation').options[0].text=manualChoices()[linkedBorder];
 const plot=byPoints()||areaOutline();
 $('finish').hidden=freeVector()||!(plot||['edge','polygon','line','acreage','measure','split'].includes(tool));
 $('hint').textContent=plot?'逐点落笔 · Enter 或双击完成 · 退格回退 · Esc 取消':tools[tool][3];
 $('diamLabel').textContent=tool==='river'&&riverInk.profile==='flow'?'下游':tool==='border'||tool==='river'?'线宽':'直径';
 $('diamVal').title=tool==='river'?'下一笔的基准宽度，随当前缩放换算为地图单位':'画笔直径（屏幕像素）';
 $('smoothBox').hidden=!brushSize[tool]||plot;
 $('stylus').hidden=!brushSize[tool]||plot||tool==='river'&&riverInk.profile==='flat';
 brushOptions(bar);
 if(tool==='river'){
  dropdown(bar,plot?{flow:riverModes.flow,flat:riverModes.flat}:riverModes,riverInk.profile,v=>{riverInk.profile=v;localOptions();properties();overlay()},'河宽模式');
  if(riverInk.profile==='flow')quickNumber(bar,'上游',riverInk.head,1,100,v=>{riverInk.head=v;properties()},'%','上游占下游宽度的百分比');
  const col=el('input','inkColour');col.type='color';col.title='新河道颜色';col.value=riverInk.colour;col.onchange=()=>{riverInk.colour=col.value;overlay()};bar.append(col);
  const snap=button(bar,'吸附',()=>{ink.snap=!ink.snap;if(vertices.length)notePath();localOptions();properties()},ink.snap?'on':'');
  snap.title='河口吸附到河道、湖岸或海岸，需要同时开启智能吸附。Shift 临时跳过';
  snap.disabled=!snapping;
  button(bar,'流向',toggleArrows,doc.arrows?'on':'').title='在地图上显示流向箭头';
  if(active()?.type==='river'&&!active().canal)button(bar,'调宽',()=>chooseTool('width')).title='修改已画河流的局部宽度  Shift+W'
 }
 if(tool==='width'){
  quickNumber(bar,'影响半径',riverInk.reach,5,500,v=>riverInk.reach=v,'px');
  const target=active()?.type==='river'&&!active().canal;
  button(bar,'首尾宽度…',()=>widthDialog()).disabled=!target;
  button(bar,'流向',toggleArrows,doc.arrows?'on':'');
  bar.append(el('span','barHint',target?'横拖调整 · Alt 收窄 · Shift 整条':'单击选河 · 横拖调宽'))
 }
 if(tool==='ridge'){
  dropdown(bar,{even:'自然起伏',middle:'中段高峰',rise:'逐渐升高',pass:'中间山口',fall:'逐渐降低'},ink.profile||ink.rise,v=>{ink.profile=v;properties()},'峰形');
  for(let [s,k] of [['高度','high'],['坡度','steep']])quickNumber(bar,s,Math.round(100*ink[k]),5,100,v=>{ink[k]=v/100;properties()},'%')
 }
 if(penEnabled())$('hint').textContent='单击画折角 · 按住拖出曲线手柄 · Enter 完成 · 退格撤销节点';
 if(tool==='recoast'&&!penEnabled())bar.append(el('span','barHint','从岸边画回同一条岸线 · 绿色端点表示已吸附'));
 if(tool==='region'||tool==='eraser'&&eraseTarget==='region'||tool==='split'||tool==='edge'&&[3,4].includes($('operation').selectedIndex)){
  let regions=currentRegions();
  dropdown(bar,{'':'选择政区',...Object.fromEntries(regions.map(r=>[r.id,r.name]))},regions.some(r=>r.id===regionId)?regionId:'',v=>{
   if(v)highlight(reg(v));else{selected=regionId=scope;refresh()}
  },'目标政区');
  button(bar,'＋ 政区',()=>$('addRegion').click());
  button(bar,'交界 · '+boundaryStyle().kind,()=>boundaryDialog()).title='设置本级与其他层级的政区交界'
 }
 syncPointActions()
}
function riverToolPanel(p){
 panelTitle(p,'下一笔 · '+riverModes[riverInk.profile]);
 const box=el('div','widthPreview');p.append(box);
 widthPreview(box,sampledRiver(Array.from({length:32},(_,i)=>[i,0]),null,1));
 field(p,'河口吸附',ink.snap,'checkbox',v=>{ink.snap=v;localOptions()});
 note(p,'从上游画向下游。顶部设置作用于新笔画，已画河道可用河宽工具修改。');
 if(!snapping)note(p,'全局吸附已关闭。');
 toolProperties(p)
}
