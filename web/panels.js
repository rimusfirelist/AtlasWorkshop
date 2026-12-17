// Inspector builders bind to immutable document snapshots.
const el=(tag,cl='',label='')=>{let n=document.createElement(tag);n.className=cl;n.textContent=label;return n};
function button(parent,title,go,cl=''){let b=el('button',cl,title);b.onclick=e=>{e.stopPropagation();go(e)};parent.append(b);return b}
function note(a,t){a.append(el('p','',t))}
function field(a,label,value,type,fn,extra={}){
 let line=el('label','row'),input=el(type==='select'?'select':type==='textarea'?'textarea':'input');
 line.append(el('span','',label));if(input.tagName==='INPUT')input.type=type;
 if(type==='select')for(let [k,t] of Object.entries(extra))input.add(new Option(t,k));else Object.assign(input,extra);
 if(type==='checkbox')input.checked=Boolean(value);else input.value=value??'';
 line.append(input);a.append(line);
 const read=()=>type==='checkbox'?input.checked:['range','number'].includes(type)?clamp(+input.value,+(extra.min??-1e6),+(extra.max??1e6)):input.value;
 if(type==='range'){let val=el('output','',value);line.append(val);input.oninput=()=>val.textContent=input.value}
 input.onchange=()=>fn?.(read());input.read=read;return input
}
function modal(title,make,caption='确定'){
 let root=$('fields');root.replaceChildren();$('caption').textContent=title;$('accept').textContent=caption;$('accept').disabled=false;$('accept').hidden=false;$('cancel').textContent='取消';
 const submit=make(root);$('cancel').onclick=()=>$('modal').close();
 $('accept').onclick=()=>{try{if(submit()!==false)$('modal').close()}catch(e){let t=$('dialogError')||el('p');t.id='dialogError';t.style.color='#ffaf98';t.textContent=e.message;root.prepend(t)}};
 $('modal').showModal();
}
function chooseTool(k,preset=''){
 if(k==='dry')return useEraser('water');
 if(gesture||vertices.length&&!['measure','acreage'].includes(tool)){toast('请先完成当前笔画，或按 Esc 取消');return false}
 drawPreset=preset;undoPoints=[];widthHover=null;
 tool=k;vertices=[];gesture=null;layer='';selectedNode=null;measureFixed=false;
 if(!['box','select','node'].includes(k))selection.clear();$('pointer').hidden=true;$('modeName').textContent=tools[k][0];
 if(k==='split'){let r=reg(regionId);if(r?.rings.length&&!child(r.id).length){selected=r.id;frame(around(bounds(r.rings),1.35))}else toast('请选择尚未细分的政区，再按 X')}

 for(let g of document.querySelectorAll('.brush'))g.hidden=!brushSize[k];
 $('curved').hidden=k!=='edge';$('finish').hidden=!['edge','polygon','line','acreage','measure','split'].includes(k);$('finish').textContent=['edge','polygon'].includes(k)?'闭合':'完成';
 $('hint').textContent=tools[k][3];$('diam').value=brushSize[k]||1;
 $('operation').hidden=!['edge','border'].includes(k);
 $('operation').replaceChildren();
 if(k==='region')for(let s of ['划入','划出'])$('operation').add(new Option(s));
 if(k==='edge')for(let s of ['增加陆地','填入海洋','勾画湖岸','划入政区','划出政区','湿地','旱区'])$('operation').add(new Option(s));
 if(k==='border'){for(let [v,s] of Object.entries(manualChoices()))$('operation').add(new Option(s,v));$('operation').value=ink.style}
 hud.style.cursor=k==='pan'?'grab':k==='select'?'default':'crosshair';
 if(['river','lake','ridge','border','label','marker','legend','land','cut','dry','eraser','warp','edge','region','biome','point','line','polygon'].includes(k)){selected=['region','edge'].includes(k)?regionId:''}
 if(k==='elevate'||k==='pour'){selected='';revealPane('reliefPanel')}
 if(k==='marker'&&groupFor('inkPanel')?.active!=='inkPanel')revealPane('inspector');
 if(k==='legend'){tab='layers';layer='legend';revealPane('inspector')}
 localOptions();settings();refresh();return true
}
function settings(){
 $('diamVal').value=$('diam').value;$('stylus').classList.toggle('on',tablet.enabled);$('curved').classList.toggle('on',smoothEdge);
 $('smooth').value=tablet.stabilize*100
}
$('diam').oninput=()=>{brushSize[tool]=+$('diam').value;settings();if($('propDiameter'))$('propDiameter').value=$('diam').value}
$('smooth').oninput=()=>tablet.stabilize=+$('smooth').value/100;
$('smooth').onchange=()=>savePrefs();
$('operation').onchange=()=>{if(tool==='border')ink.style=$('operation').value;if(tool==='edge')localOptions();syncDrawBar();syncBrush()};
$('stylus').onclick=()=>{tablet.enabled=!tablet.enabled;savePrefs();settings()};
$('curved').onclick=()=>{smoothEdge=!smoothEdge;if(vertices.length)notePath();settings();overlay()};
function tabletFields(a){
 let opts={auto:'自动 · 标准笔与鼠标',ink:'Windows Ink / 标准笔',off:'鼠标 · 固定笔径'};
 if(host)opts.wintab='WinTab · 仅本次运行';
 let driver=field(a,'输入来源',tablet.driver,'select',null,opts),min=field(a,'最细比例',tablet.low,'range',null,{min:.03,max:1,step:.01}),pow=field(a,'压感曲线',tablet.gamma,'range',null,{min:.25,max:2.5,step:.05});
 note(a,'压感曲线小于 1 时，轻笔更容易变粗。将笔悬停或轻压在下方测试区内。');
 let bar=el('meter');bar.id='probe';bar.style.width='100%';a.append(bar);
 let p=el('p','',penStatus);a.append(p);let test=el('div','','轻压或拖动测试');test.style.cssText='height:90px;background:#17232b;border:1px dashed #537477;text-align:center;padding:30px;touch-action:none';a.append(test);
 let probe=e=>{e.preventDefault();let v=readPressure(e,driver.value);bar.value=v;p.textContent=e.pointerType+' · '+Math.round(v*100)+'% · '+penStatus};test.onpointermove=probe;test.onpointerdown=probe;
 note(a,host?'自动模式使用 Windows 标准笔输入。若没有压感，可手动选 WinTab，确认后生效，再打开此处测试。下次启动恢复标准笔输入。':'浏览器版使用标准笔事件。桌面版可切换 WinTab。');
 return {
  reset(){driver.value='auto';min.value=.2;pow.value=1;min.oninput();pow.oninput()},
  commit(){
   if(tablet.driver!==driver.value){
    tablet.enabled=driver.value!=='off';tablet.driver=driver.value;winPressure=winStamp=0;
    host?.postMessage({cmd:'driver',value:tablet.driver})
   }
   tablet.low=min.read();tablet.gamma=pow.read();savePrefs();settings()
  }
 }
}
$('tablet').onclick=()=>modal('数位板与笔刷',a=>tabletFields(a).commit);
$('addRegion').onclick=()=>modal('添加政区',a=>{
 const par=field(a,'上级范围',scope,'select',null,{'':'世界层',...Object.fromEntries(doc.regions.map(r=>[r.id,chain(r.id).map(t=>t.name).join(' / ')]))});
 const name=field(a,'名称','','text',null,{maxLength:50,placeholder:'输入政区名称'}),kind=field(a,'级别名称',scope?'辖区':'国家','text'),color=field(a,'地图填色',palette[doc.regions.length%palette.length],'color');
 const all=field(a,'填满余地',false,'checkbox');note(a,'不勾选时，创建后可用画笔划入领土，也可用沿边描绘逐点闭合。填满余地将收纳上级范围内的全部未划分陆地。');
 return ()=>{
  if(!name.value.trim()){name.focus();return false}
  if(par.value&&protectedRegion(reg(par.value))){toast('请先解锁并显示上级政区');return false}
  if(blocked('region'))return false;
  const parent=par.value,base=reg(parent)?.rings||doc.rings;
  if(parent&&!base.length){toast('上级政区还没有范围');return false}
  let rings=all.checked?child(parent).reduce((r,o)=>bool(r,o.rings,'cut'),base):[];
  const r={id:id(),name:name.value.trim(),kind:kind.value,color:color.value,parent,rings};
  if(rings.length)[r.x,r.y]=interiorPoint(rings);
  tab='regions';$('search').value='';scope=parent;
  for(const t of chain(parent))foldedRegions.delete(t.id);
  change({regions:[...doc.regions,r]},'新建政区',r.id);if(tool==='edge'&&vertices.length)localOptions();else chooseTool('region')
 }
},'创建并绘制');
$('isolate').onclick=()=>enter(regionId);
function discard(o){
 if(!o||blocked(keyOf(o)))return;
 if(o.type){change({features:doc.features.filter(t=>t!==o)},'删除对象','');return}
 const remove=doc.regions.filter(r=>chain(r.id).includes(o));
 modal('移除政区',a=>{note(a,'将移除 '+o.name+' 及 '+(remove.length-1)+' 个下级政区。保留陆地和标记。可撤销。');return ()=>change({regions:doc.regions.filter(t=>!remove.includes(t))},'移除政区',o.parent)},'移除')
}
function legendPanel(p){
 button(p,'从图例符号库绘制…',()=>openSymbols(),'action');
 field(p,'地图图例',doc.legend,'checkbox',v=>change({legend:v},'切换图例'));
 field(p,'标题',doc.legendTitle,'text',v=>change({legendTitle:v},'修改图例'));
 field(p,'位置',doc.legendPos?'free':doc.corner||'bl','select',v=>change(v==='free'?{legendPos:[.1,.7]}:{corner:v,legendPos:null},'移动图例'),{bl:'左下',br:'右下',tl:'左上',tr:'右上',free:'自由定位'});
 note(p,'用选择工具或图例工具在画布上拖动图例。');
 field(p,'政区色块',doc.swatches,'checkbox',v=>change({swatches:v},'政区图例'));
 field(p,'补充图注',doc.legendNotes,'textarea',v=>change({legendNotes:v},'修改图注'),{placeholder:'每行一条，随图导出'});
 note(p,'随当前视野和可见图层生成。图例过长时请使用较大的导出尺寸。')
}
function properties(){
 const p=$('properties'),title=$('inspector').querySelector('h3');p.replaceChildren();title.textContent='属性';
 const o=active(),l=doc.layers.find(l=>l.id===layer);
 if(l){
  title.textContent=layerName(layer)+' · 图层';
  field(p,'不透明度',Math.round(l.opacity*100),'range',v=>setLayer(layer,{opacity:v/100}),{min:0,max:100});
  if(l.kind)return layerProperties(p,l);
  if(layer==='elevation')button(p,'高程与水文…',()=>revealPane('reliefPanel'));
  if(layer==='legend')legendPanel(p);
  if(layer==='region')button(p,'政区交界…',()=>boundaryDialog());
  if(layer==='label')field(p,'自动避让',doc.declutter!==false,'checkbox',v=>change({declutter:v},'切换标注避让'));
  if(layer==='river'){
   field(p,'流向箭头',doc.arrows,'checkbox',v=>change({arrows:v},'切换河流方向'));
   field(p,'旧河流渐宽',l.taperLegacy!==false,'checkbox',v=>setLayer('river',{taperLegacy:v}));
   note(p,'按河程和交汇位置推算旧线条的宽度。已有逐点宽度与人工水道保持原样。')
  }
  if(layer==='reference'){
   button(p,'导入参考图…',()=>$('imageFile').click(),'action');
   if(doc.reference){
    let r=doc.reference;
    ['左上 X','左上 Y','宽度','高度'].forEach((name,i)=>field(p,name,r.rect[i],'number',v=>{let rect=[...r.rect];rect[i]=v;change({reference:{...r,rect}},'调整参考图')},{min:i>1?1:-1e6}));
    button(p,'移除参考图',()=>change({reference:null},'移除参考图'))
   }
  }
  if(layer==='land'){field(p,'陆地',doc.land,'color',v=>change({land:v},'调整陆地颜色'));button(p,'文档设置…',documentDialog)}
  return
 }
 if(selection.size>1){multiProperties(p,title);return}
 if(o){
  title.textContent=(o.type?layerName(keyOf(o)):o.kind||'政区')+' · 属性';
  const prop=(title,k,type='text',def='',params)=>field(p,title,o[k]??def,type,v=>swap(o,{[k]:v}),params);
  if(o.type==='river')riverProperties(p,o);
  geometryProperties(p,o);
  prop('text' in o?'标注':'名称','text' in o?'text':'name');
  if(o.type!=='ridge'&&o.type!=='vector')prop('颜色','color','color',o.type==='river'?'#2e85ae':o.type==='lake'?'#99cee3':'#234258');
  if(!o.type){
   if(o.rings.length)note(p,'下辖 '+child(o.id).length+' 区');
   else note(p,'尚无范围。用政区笔刷或沿边描绘添加范围。');
   const row=el('div','row');p.append(row);button(row,'绘制区界',()=>{edgeMode(3)});button(row,'单独查看',()=>enter(o.id));
   if(o.rings.length&&!child(o.id).length)button(p,'沿线划成两个下级  X',()=>chooseTool('split'));
   button(p,'下级交界…',()=>boundaryDialog(boundaryDepth(o.id),o.id));
   prop('级别','kind');prop('治所','seat');button(p,'更改上级…',()=>moveDistrict(o));
  }
  if(o.type==='pattern'){
   field(p,'纹理',surfaceKey(o),'select',v=>swap(o,surfacePatch(v)),surfaceOptions());
   prop('纹理间距','spacing','number',5,{min:.5,max:200,step:.5})
  }
  if(o.type==='marker'){prop('图形','icon','select','city',iconNames());if(tool==='marker')symbolPanel(p)}
  if(!o.type||['marker','label'].includes(o.type)){prop('字号','size','number',o.type?10:13,{min:.1,max:800,step:.5});if(o.type!=='marker')prop('旋转角','angle','number',0,{min:-180,max:180})}
  if(o.type==='ridge'){prop('山宽','r','number',8,{min:.1,max:800,step:.5});ridgeParams(p,o,(k,v)=>swap(o,{[k]:v}))}
  if(o.type==='river')prop('人工水道','canal','checkbox',false);
  if(o.type==='border'&&!o.path)prop('线型','role','select','国界',manualBorders);
  if(o.type==='border')field(p,'线宽',round(o.width||1),'number',v=>{
   if(o.radii){const k=v/o.width;swap(o,rebuildLine(o,o.pts,o.radii.map(x=>x*k)))}else swap(o,{width:v})
  },{min:.001,max:800,step:.01});
  attributeFields(p,o);
  prop('说明','info','textarea');
  button(p,o.type?'删除对象':'删除政区',()=>discard(o),'danger');return
 }
 title.textContent=$('modeName').textContent+' · 设置';
 if(Object.hasOwn(vectorKinds,tool)){
  let l=chooseVector(tool);if(l)return layerProperties(p,l);note(p,doc.layers.some(l=>matchesTool(l,tool))?'目标图层已隐藏或锁定，请先显示并解锁。':'完成第一笔时自动新建'+(presets[drawPreset]?.[0]||vectorKinds[tool])+'图层。');button(p,'新建图层…',()=>newLayerDialog(drawPreset||tool));return
 }
 if(tool==='land'){note(p,'新陆地默认无政治归属，编辑时显示棋盘格。Alt 单击政区吸取归属。绘制只补空地，改隶请用 G。');return}
 if(tool==='biome'){note(p,'新群系替换旧群系。Alt 取样，E 擦除当前群系。');return}
 if(tool==='ridge'){ridgeParams(p,ink,(k,v)=>{ink[k]=v;localOptions()});note(p,'Alt 取样，E 擦山。压感控制峰高和山带宽度。')}
 else if(['marker','label'].includes(tool)){
  if(tool==='marker')symbolPanel(p);
  field(p,'标注颜色',ink.color,'color',v=>{ink.color=v;localOptions()});field(p,'字号 px',ink.size,'number',v=>{ink.size=v;localOptions()},{min:6,max:120})
 }else if(tool==='river')riverToolPanel(p);
 else if(tool==='legend')legendPanel(p);
 else if(tool==='select'||tool==='pan')documentProperties(p);
 else{note(p,tools[tool][3]);if(brushSize[tool])toolProperties(p)}
}
function ridgeParams(p,o,fn){
 field(p,'相对山高',Array.isArray(o.high)?.65:o.high,'range',v=>fn('high',v),{min:.05,max:1,step:.01});
 field(p,'坡度',o.steep,'range',v=>fn('steep',v),{min:.05,max:1,step:.01});
 field(p,'陡坡朝向',o.side>0?'1':o.side<0?'-1':'0','select',v=>fn('side',+v),{'-1':'西陡东缓',0:'两侧接近',1:'东陡西缓'});
 field(p,'峰形',o.profile||o.rise||'even','select',v=>fn('profile',v),{even:'自然起伏',middle:'中段高峰',rise:'逐渐升高',pass:'中间山口',fall:'逐渐降低'})
}
function panels(){
 let c=$('crumb');c.replaceChildren();button(c,'世界',()=>enter(''));
 for(let r of chain(scope)){c.append('›');button(c,r.name,()=>enter(r.id))}
 $('goto').replaceChildren(new Option('视野书签',''));doc.bookmarks.forEach(([s],i)=>$('goto').add(new Option(s,i)));
 syncRecordPanels();
 $('isolate').disabled=regionId===scope||!(reg(regionId)?.rings.length);
 properties()
}
function fillPane(tab,lst,q){
 let pos=lst.scrollTop;lst.replaceChildren();
 const append=(txt,color,cls,small)=>{
  const div=el('div','item'+(cls?' on':''));if(color){let spec=el('i');spec.style.backgroundColor=color;div.append(spec)}
  div.append(el('span','',txt));if(small)div.append(el('small','',small));lst.append(div);return div
 };
 $('isolate').disabled=regionId===scope||!(reg(regionId)?.rings.length);
 if(tab==='layers'){
  for(let [i,l] of doc.layers.entries()){
   if(q&&!layerName(l.id).toLowerCase().includes(q.toLowerCase()))continue;
   const div=append(layerName(l.id),l.color,layer===l.id,Math.round(l.opacity*100)+'%');
   div.onclick=()=>{layer=l.id;if(l.kind)activeVector=l.id;selection.clear();selected='';localOptions();refresh()};
   div.oncontextmenu=e=>layerMenu(e,l);layerRow(div,l,i);
  }
 }else{
  if(tab==='regions')showRegionTree(lst,q);
  if(tab==='items'){
   let items=doc.features.filter(f=>q?matchesQuery(f,q):true).slice().reverse();
   let count=0;function batch(){
    let sub=items.slice(count,count+100);count+=sub.length;
    for(let f of sub){
     let div=append(geoName(f),f.color||layerBy(keyOf(f))?.color,f.id===selected||selection.has(f.id),layerName(keyOf(f)));
     div.oncontextmenu=e=>objectMenu(e,f);div.onclick=()=>highlight(f,!!q);div.ondblclick=()=>highlight(f,true);
     iconButton(div,f.hide?'eyeOff':'eye','显示或隐藏',()=>swap(f,{hide:!f.hide}))
    }if(count<items.length){const b=button(lst,'显示更多…',()=>{b.remove();batch()})}
   }batch()
  }
 }
 if(!lst.childElementCount)note(lst,q?'没有匹配的条目。':'还没有下级政区。点「添加政区」后绘制。');
 lst.scrollTop=pos
}
$('goto').onchange=e=>{if(e.target.value==='')return;selection.clear();let b=doc.bookmarks[+e.target.value];if(!b)return;scope=reg(b[5])?.id||'';selected=regionId=scope;frame(b.slice(1));refresh()};
$('mark').onclick=()=>modal('收藏当前视野',a=>{let t=field(a,'名称','视野 '+(doc.bookmarks.length+1),'text');return()=>change({bookmarks:[...doc.bookmarks,[t.value,view.x,view.y,W/view.s,H/view.s,scope]]},'收藏视野')});
$('fit').onclick=fit;$('out').onclick=()=>zoomAt(1/1.35);$('in').onclick=()=>zoomAt(1.35);$('zoom').onclick=()=>zoomAt(1/view.s);
$('undo').onclick=()=>undoDrawing(false);$('redo').onclick=()=>undoDrawing(true);
