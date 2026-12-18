'use strict';
const $=id=>document.getElementById(id),canvas=$('scene'),hud=$('hud'),ctx=canvas.getContext('2d'),hctx=hud.getContext('2d'),stage=$('stage');
const host=window.chrome?.webview||window.atlasMac;
const names={land:'陆地与海岸',region:'政区填色',elevation:'数字高程',pattern:'自然地表',ridge:'山脉',river:'河道',lake:'湖泊',border:'边界线',marker:'符号与城市',label:'地名',legend:'图例',reference:'参考图'};
const icons={capital:'首都',city:'城镇',port:'港口',peak:'山峰',ruin:'遗址',star:'地标',dot:'圆点'};
const tools={
 select:['选择 / 移动','V','M5 3L19 13L12 14L9 20Z','单击选取 · 拖动标记和文字 · 双击进入政区'],
 node:['直接选择节点','A','M5 17L11 6L20 14M3 15H7V19H3ZM9 4H13V8H9ZM18 12H22V16H18Z','拖动节点 · 单击线段插点 · Delete 删点 · Shift 临时取消吸附'],
 box:['框选对象','Q','M3 9V4H8M16 4H21V9M21 15V20H16M8 20H3V15M7 12H17M12 7V17','拖框选择与矩形相交的对象 · Shift 追加 · F6 查看选择集'],
 pan:['平移','H','M6 12V6a1.5 1.5 0 013 0v5V4a1.5 1.5 0 013 0v7V5a1.5 1.5 0 013 0v7V8a1.5 1.5 0 013 0v7q0 6-6 6H9l-6-7q-1-3 2-2l2 2','拖动平移 · 滚轮缩放 · F 适合窗口'],
 land:['添加陆地','B','M3 18Q9 19 8 13L16 3Q20 1 21 5L12 15Q12 21 3 21ZM8 13L12 15','拖动围垦或点出岛屿 · Alt 单击吸取地理属性'],
 cut:['擦除陆地','E','M3 14L13 3L21 11L12 20H9ZM7 10L15 18M12 20H22','开凿海峡、切断陆桥 · 保留水系对象'],
 edge:['沿边描绘','P','M3 20L6 9L17 4L20 7L15 18ZM3 20L11 12M14 6L18 10M10 11h2v2h-2z','逐点勾边 · 双击或 Enter 闭合 · 退格回退一点'],
 warp:['推拉岸线','W','M3 4Q15 7 9 13T15 21M13 11H22L18 7M22 11L18 15','从岸边向内外拉动 · 笔径决定影响范围'],
 biome:['地表笔刷','J','M12 21V11M7 17L12 12L16 16M12 3Q1 6 5 15L8 17M12 3Q22 6 19 14L17 17','在陆地绘制森林、草原、荒漠等地表纹理 · Alt 取样 · E 擦除同类'],
 width:['河宽工具','Shift+W','M4 6Q14 3 20 8M4 18Q14 21 20 16M12 2V22M9 5L12 2L15 5M9 19L12 22L15 19','横拖河岸调宽 · Alt 收窄 · Shift 缩放整条 · 单击选择河流'],
 river:['绘制河流','R','M4 3Q16 3 9 10T19 21M10 12L18 6','从上游向下游画 · Shift 临时跳过吸附 · Shift+W 调整局部河宽'],
 lake:['绘制湖泊','L','M4 15Q1 11 6 9Q11 6 14 3Q20 3 19 9Q24 14 16 17Q13 24 9 18Z','画出湖面 · 也可选沿边描绘勾勒湖岸'],
 dry:['擦除水系','D','M13 3Q4 13 8 18T18 12M2 21L22 3','擦去湖面或河段，河道会在断口分段'],
 ridge:['绘制山脉','M','M1 19L10 4L16 14L19 9L23 19ZM7 9L11 11L13 9M10 11L7 17','拖动生成山脊纹理 · 点放独峰 · Alt 取样 · E 擦山'],
 region:['政区画笔','G','M4 6L11 3L17 6L21 4V17L15 21L9 18L3 20ZM11 3L9 18M17 6L15 21','先选政区 · 父区内绘制 · 同级重叠区自动改隶'],
 border:['边界线','N','M2 6H6L9 9M12 12L15 15H18M21 15H22','独立界线默认读取当前层级，可改为停火线或长城'],
 marker:['放置符号','S','M12 22Q4 13 4 9A8 8 0 0 1 20 9Q20 13 12 22ZM9 9a3 3 0 1 0 6 0a3 3 0 1 0-6 0','单击地图定位 · 图例随符号更新'],
 label:['文字标注','T','M4 7V4H20V7M12 4V20M7 20H17','单击定位 · 在属性面板修改文字'],
 point:['矢量点','1','M4 5H9V10H4ZM15 14H20V19H15ZM5 18H8M6.5 16.5V19.5M16 6H20M18 4V8','单击落点 · 图层样式、名称和数据字段可编辑'],
 line:['矢量线','2','M4 18L9 6L15 14L21 4M2 16H6V20H2ZM7 4H11V8H7ZM13 12H17V16H13Z','逐点绘制 · 双击或 Enter 完成 · Shift 临时取消吸附'],
 polygon:['矢量面','3','M4 8L12 3L20 9L17 20H7ZM4 8L17 20','逐点勾勒范围 · 双击或 Enter 闭合 · 图层可设填色和描边'],
 split:['沿线划分政区','X','M3 5H21V19H3ZM14 2L10 9L15 13L10 22','选择无下级的政区 · 从虚线框外开始，穿过政区到框外 · Enter 完成'],
 measure:['折线测距','I','M2 16L16 2L22 8L8 22ZM6 12L10 16M10 8L12 10M14 4L18 8','点选多段 · 退格回退 · Esc 清除'],
 acreage:['测面积','U','M3 19L5 7L17 3L21 16ZM7 14L13 8M11 16L17 10','逐点围合 · Enter 固定结果 · Esc 清除'],
 elevate:['雕刻高程','Y','M2 17L8 7L12 13L16 5L22 17ZM4 20H20M8 4V1M6 3L8 1L10 3','在有效格点上绘制 · Alt 取高程 · Shift+Alt 临时降低 · 顶部选择高度与平滑模式'],
 pour:['汇水出口','O','M3 4L8 11L12 13V21M12 13L17 6M18 10L21 8M8 17L12 21L16 17','点选出水口 · Shift 精确取点'],
 legend:['图例设置','K','M3 3H21V21H3ZM7 8H8M11 8H17M7 12H8M11 12H17M7 16H8M11 16H17','管理标题、符号、色块和位置']};
const palette=['#e9bb9b','#a3d6cb','#eacb84','#b3cfe7','#d6b7d8','#b8d79f','#efaba4','#e8d6ae'];
const defaultLayers=()=>Object.keys(names).reverse().map(id=>({id,visible:true,locked:false,opacity:id==='reference'?.45:id==='elevation'?.65:1}));
function blank(title='未命名地图',w=1600,h=1100,km=1){
 return {title,bounds:[0,0,w,h],km,format:'AtlasWorkshop/1',sea:'#b9dce6',land:'#f1e9d7',regions:[],features:[],rings:[],layers:defaultLayers(),bookmarks:[],legend:true,legendTitle:title}
}
let doc=blank(),selected='',regionId='',scope='',tab='regions',tool='select',layer='',dirty=false;
let view={x:0,y:0,s:1},W=100,H=100,dpr=1,gesture=null,vertices=[],cursor=null,space=false;
let past=[],future=[],nextSave=0,toastId=0,redraw=0;
let tablet={driver:'auto',enabled:true,low:.2,gamma:1,stabilize:.32},winPressure=0,winStamp=0,penStatus='等待笔输入';
let ink={icon:'city',color:'#234258',size:14,width:1.2,steep:.62,high:.72,side:0,style:'随层级',snap:true,rise:'middle'};
let smoothEdge=true,brushSize={elevate:65,biome:36,land:32,cut:26,region:32,lake:24,river:5,dry:16,ridge:32,unridge:20,warp:75,border:2};
function id(){return Math.random().toString(36).slice(2)+Date.now().toString(36)}
const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const reg=k=>doc.regions.find(r=>r.id===k),feature=k=>doc.features.find(f=>f.id===k),active=()=>reg(selected)||feature(selected);
const child=k=>doc.regions.filter(r=>r.parent===k);
function chain(k){let a=[],r=reg(k);while(r&&!a.includes(r)){a.unshift(r);r=reg(r.parent)}return a}
function currentRegions(){return child(scope).filter(r=>!r.hide)}
function toast(t,ms=3000){if($('gallery')?.open)window.atlasGallery?.status(t);$('notice').textContent=t;clearTimeout(toastId);toastId=setTimeout(()=>$('notice').textContent='',ms)}
function world(x,y){return pt(view.x+(x-W/2)/view.s,view.y+(y-H/2)/view.s)}
function screen(x,y){return [(x-view.x)*view.s+W/2,(y-view.y)*view.s+H/2]}
function around(b,pad=1.15){return [...center(b),Math.max(2,b[2]-b[0])*pad,Math.max(2,b[3]-b[1])*pad]}
function frame([x,y,w,h]){view={x,y,s:clamp(Math.min(W/w,H/h),.005,700)};requestPaint()}
function fit(){let r=reg(scope);let [x,y,w,h]=doc.bounds;frame(r?.rings.length?around(bounds(r.rings)):[x+w/2,y+h/2,w*1.05,h*1.05])}
function zoomAt(f,x=W/2,y=H/2){let [u,v]=world(x,y);view.s=clamp(view.s*f,.005,700);view.x=u-(x-W/2)/view.s;view.y=v-(y-H/2)/view.s;fastView()}
let actual=null,idleRedraw=0,viewTick=0;
function fastView(){
 if(!actual)return requestPaint();
 if(!viewTick&&!redraw)viewTick=requestAnimationFrame(()=>{
  viewTick=0;positionLesson();
  let n=view.s/actual.s;
  canvas.style.transform='translate('+((actual.x-view.x)*view.s+W/2*(1-n))+'px,'+((actual.y-view.y)*view.s+H/2*(1-n))+'px) scale('+n+')'
 });
 clearTimeout(idleRedraw);idleRedraw=setTimeout(requestPaint,90);queueOverlay()
}
function requestPaint(){
 if(redraw)return;
 if(viewTick){cancelAnimationFrame(viewTick);viewTick=0}
 if(overlayTick){cancelAnimationFrame(overlayTick);overlayTick=0}
 redraw=requestAnimationFrame(()=>{redraw=0;clearTimeout(idleRedraw);paint();overlay()})
}
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight,scale=Math.min(2,devicePixelRatio||1);
 if(W===w&&H===h&&dpr===scale)return;
 W=w;H=h;dpr=scale;
 for(let c of [canvas,hud]){c.width=W*dpr;c.height=H*dpr}requestPaint()}
const state=()=>({doc,selected,regionId,scope});
function change(data,title='修改',selection,localEdit){
 try{data=reconcileAreas(data,false,localEdit)}catch(e){toast(e.message,4800);return false}
 if(epochUI.playing)resetTimeline();
 if((data.features||data.rings||data.regions)&&isBrush())recordInk(title);
 past.push({...state(),title});while(past.length>prefs.undo)past.shift();future=[];doc={...doc,...data};
 if(selection!==undefined)selected=selection;if(reg(selected))regionId=selected;
 touched(title);
}
function touched(title){
 invalidateAnalysis();
 if(scope&&!reg(scope)?.rings.length)scope='';if(!reg(regionId))regionId=scope;
 if(!landDistrict())landOwner='';
 if(!surfaceKnown(biome))biome='针叶林';
 if(selected&&!active())selected='';
 dirty=true;$('status').textContent=title;refresh();scheduleSave();
 window.atlasSession?.changed(title);
}
function rewind(redo){
 let src=redo?future:past,dst=redo?past:future;
 if(!src.length)return;
 let previousEra=doc.era,a=src.pop();dst.push({...state(),title:a.title});({doc,selected,regionId,scope}=a);
 if(doc.era!==previousEra){resetTimeline();clearEraSelection()}
 vertices=[];undoPoints=[];gesture=null;touched((redo?'重做 · ':'撤销 · ')+a.title)
}
function setLayer(id,patch){change({layers:doc.layers.map(l=>l.id===id?{...l,...patch}:l)},'更新图层')}
function blocked(k){let a=doc.layers.find(l=>l.id===k);if(!a||!a.visible||a.locked){toast(layerName(k)+'图层已隐藏或锁定');return true}return false}
function swap(o,patch){let k=o.type?'features':'regions';if(blocked(keyOf(o)))return;
 change({[k]:doc[k].map(f=>f===o?{...o,...patch}:f)},'修改属性')}
function addObject(f){if(f.pts&&!validPath(f.pts))return;if(blocked(keyOf(f)))return;f.id=id();change({features:doc.features.concat(f)},'新建'+layerName(keyOf(f)),f.id)}
function enter(k,locate=true){if(k&&chain(k).some(r=>r.hide))return toast('请先显示该政区及其上级');
 if(k&&!reg(k)?.rings.length)return toast('请先给这个政区画出范围');
 for(const r of chain(k))foldedRegions.delete(r.id);
 selection.clear();$('editRange').value='local';scope=k;landOwner='';regionId=k;selected=k;layer='';tab='regions';$('search').value='';if(locate)fit();refresh()}
function highlight(o,locate=false,keepSet=false){
 if(!keepSet)selection.clear();
 if(!o)return;layer='';selected=o.id;
 if(reg(o.id))regionId=o.id;
 if(locate){
  if(reg(o.id))scope=o.parent;else if(scope&&(!reg(scope)||!withinScope(o)))scope='';
  if(o.rings?.length||o.pts?.length)frame(around(bounds(o.rings||o.pts),1.45));
  else if(o.extent)frame(around(o.extent));else if(Number.isFinite(o.x))frame([o.x,o.y,140,100]);
 }
 refresh()
}
function refresh(){
 syncRange();
 if(!symbolFor(ink.icon)){ink.icon='city';ink.stamp=false;if(tool==='marker')localOptions()}
 host?.postMessage({cmd:'dirty',value:dirty});
 $('fileTitle').textContent=doc.title+(currentEra()?' · '+currentEra().year:'')+(dirty?'  •':'');$('undo').disabled=!past.length;$('redo').disabled=!future.length;
 panels();syncWorkbench();requestPaint();window.atlasTouch?.sync()
}
