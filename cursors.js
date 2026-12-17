'use strict';
// Coordinates are CSS pixels. The native pointer's hotspot is the centre of pixel (x,y).
// Leave the sampled pixel clear and draw both light and dark edges on every background.
const mapCursors=(()=>{
 const cursors={select:'default',move:'move',pan:'grab',drag:'grabbing',blocked:'not-allowed'};
 function shape(name,x,y,path,fill='none',fallback='crosshair'){
  const stroke=(color,width)=>'<path d="'+path+'" stroke="'+color+'" stroke-width="'+width+'" fill="'+fill+'"/>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="33" height="33" viewBox="0 0 33 33"><g transform="translate(.5 .5)" stroke-linecap="round" stroke-linejoin="round">'+stroke('#fff',3.3)+stroke('#101923',1.4)+'</g></svg>';
  cursors[name]='url("data:image/svg+xml,'+encodeURIComponent(svg)+'") '+x+' '+y+', '+fallback
 }
 const target='M1 25H4M10 25H13M7 19V22M7 28V31';
 const badge=(name,path)=>shape(name,7,25,target+path);
 shape('sample',6,26,'M8 24L10 20 20 10 22 12 12 22Z M17 8L24 15 M19 10L24 5Q28 1 30 5Q31 7 28 10L24 13Z M3.5 26H1.5M6 28.5V31 M6 23.5A2.5 2.5 0 1 0 8.5 26');
 shape('pen',5,27,'M5 27L9 13 21 8 24 11 19 23Z M5 27L13 19M13 19a2 2 0 1 1 3-3 2 2 0 0 1-3 3M19 8L24 3 29 8 24 13');
 shape('label',16,16,'M11 4Q16 4 16 8Q16 4 21 4M16 8V13M16 19V24M11 28Q16 28 16 24Q16 28 21 28M11 16H13M19 16H21','none','text');
 shape('precise',16,16,'M3 16H13M19 16H29M16 3V13M16 19V29');
 shape('brush',16,16,'M10.5 16H13.5M18.5 16H21.5M16 10.5V13.5M16 18.5V21.5');
 shape('erase',16,16,'M9 16H13M19 16H23M16 10V13M16 19V22M20 7H26');
 shape('warp',16,16,'M6 16H13M19 16H26M16 6V13M16 19V26M9 13L6 16 9 19M23 13L26 16 23 19M13 9L16 6 19 9M13 23L16 26 19 23');
 badge('node','M14 11H19V16H14ZM24 5H29V10H24ZM19 12L24 9M15 16L12 20M26 10L29 16');
 badge('box','M14 9V6H17M21 6H24M27 6H30V9M30 13V16M30 19V21H27M23 21H20M16 21H14V18M14 15V12');
 badge('lasso','M19 17C6 16 15 3 24 5S31 19 19 17Q14 23 20 21T18 15M20 20L25 24');
 badge('fill','M13 14L22 5 30 13 20 13M13 14L20 21 29 13M17 10V6Q17 1 21 5L23 9M29 17Q24 23 29 23T29 17Z');
 badge('width','M22 4V20M19 7L22 4 25 7M19 17L22 20 25 17M13 7L17 8M27 9L31 8M13 17L17 16M27 15L31 16');
 badge('narrow','M22 3V10M19 7L22 10 25 7M22 21V14M19 17L22 14 25 17M13 8H16M28 8H31M13 16H16M28 16H31');
 badge('measure','M12 16L25 3 31 9 18 22ZM16 12L19 15M19 9L21 11M22 6L25 9');
 badge('acreage','M13 17L16 7 27 5 30 18 19 21ZM18 17L26 9M23 18L28 13');
 badge('split','M19 6H13V19H18M25 6H30V19H24M23 3L19 12 24 12 20 22');
 badge('marker','M22 21Q9 8 18 5C24 1 34 8 22 21ZM22 8A2.5 2.5 0 1 0 22 13A2.5 2.5 0 0 0 22 8');
 badge('point','M14 6H19V11H14ZM24 14H29V19H24ZM14 16H19M16.5 13.5V18.5M24 7H29M26.5 4.5V9.5');
 badge('legend','M13 5H30V20H13ZM16 9H17M21 9H27M16 13H17M21 13H27M16 17H17M21 17H27');
 badge('pathText','M15 10V6H27V10M21 6V16M18 16H24M13 22Q22 17 31 19');
 badge('pour','M15 5L21 12 29 5M21 12V21M17 17L21 21 25 17M12 10L16 14M30 12L26 16');
 badge('line','M12 17L17 8 25 15 30 6M15 6H19V10H15ZM23 13H27V17H23Z');
 badge('polygon','M13 15L18 5 28 8 30 17 20 21Z');
 badge('curve','M12 18Q17 4 30 9M14 5H18V9H14ZM18 7H27');
 badge('recoast','M12 16Q14 10 20 14T31 10M15 10Q20 4 26 8M16 20L19 17M26 11L29 8');
 badge('erasePath','M13 14L23 4 30 11 21 20H19ZM17 10L25 16M19 20H30');
 badge('lower','M13 17L18 9 24 17 27 12 31 17M21 5H30');
 return cursors
})();

function samplingAction(k,e){
 return e.altKey&&!(k==='elevate'&&e.shiftKey)&&(isBrush(k)||k==='eraser')
}
function compareOnly(e){
 return !$('compareBar').hidden&&e.clientX-stage.getBoundingClientRect().left<epochUI.split*W
}
function cursorAction(e,keys){
 const g=gesture,k=g?.k||tool;
 if(g?.k==='pan')return 'drag';
 if(!g){
  if(space||k==='pan'||e?.pointerType==='touch')return 'pan';
  if(e&&compareOnly(e))return 'blocked';
  if(samplingAction(k,keys))return 'sample';
  if(oneShot)return 'marker';
  if(e&&legendHit(e))return layerBy('legend').locked?'blocked':'move';
  if(keys.altKey&&['select','warp','split','measure','acreage'].includes(k))return 'polygon'
 }
 if(k==='select'&&g?.object&&(!g.object.type||g.object.type==='vector'||g.object.x!=null))return 'move';
 if(k==='box'&&lassoMode)return 'lasso';
 if(k==='width'&&keys.altKey)return 'narrow';
 if(k==='handle')return 'precise';
 if(k==='elevate'&&(g?g.lower:keys.shiftKey&&keys.altKey))return 'lower';
 if(k==='eraser'&&g)return 'erase';
 if(tips[k]==='fill')return 'fill';
 if(penEnabled(k))return 'pen';
 if(areaOutline(k))return k==='eraser'?'erasePath':'polygon';
 if(byPoints(k))return pathModes[k]==='curve'?'curve':'line';
 if(k==='edge')return 'pen';
 if(k==='eraser')return 'erase';
 if(brushSize[k]||freeVector(k))return k==='warp'?'warp':'brush';
 return k
}

let mapPointer=null,sampleTip=null,tipFrame=0,snapMark=null;
const cursorKeys={altKey:false,shiftKey:false,caps:false};
function canSnapVertex(){
 return snapping&&(areaOutline()||tool==='point'||!freeVector()&&(tool==='line'||tool==='polygon'))
}
// Share the actual editing coordinates. Never move the raw hotspot or offset sampling.
function previewLanding(){
 if(!snapMark)return null;
 const g=gesture;
 let p=null,q=null;
 if(mapPointer&&!['pan','drag','blocked','sample'].includes(hud.dataset.action)){
  p=sample(mapPointer);
  if(g?.k==='node'&&g.which)q=nodePosition(g,cursorKeys.shiftKey);
  else if(g?.k==='river'&&g.pts.length>1&&ink.snap&&!cursorKeys.shiftKey){
   const target=snap(p);
   if(distance(target,g.pts.at(-1))>.0001)q=target
  }else if(!g){
   if(oneShot)q=stampPosition(p);
   else if(canSnapVertex())q=vertexPosition(tool,p,cursorKeys.shiftKey)
  }
 }
 snapMark.hidden=!q||distance(p,q)*view.s<.5;
 if(!snapMark.hidden){
  const [x,y]=screen(...q);
  snapMark.style.left=x+'px';snapMark.style.top=y+'px'
 }
 return q
}
function showSampleTip(){
 tipFrame=0;
 const e=mapPointer;
 if(!e||hud.dataset.action!=='sample'||$('modal').open)return;
 sampleTip.textContent=sampleBrush(sample(e),true);
 sampleTip.hidden=false;
 const w=sampleTip.offsetWidth,h=sampleTip.offsetHeight;
 // Keep the tooltip off the hotspot even against the bottom and right edges.
 const x=e.clientX+18+w<=innerWidth-5?e.clientX+18:e.clientX-18-w;
 const y=e.clientY+22+h<=innerHeight-5?e.clientY+22:e.clientY-30-h;
 sampleTip.style.left=Math.max(4,x)+'px';sampleTip.style.top=Math.max(4,y)+'px'
}
function syncCursor(){
 const e=mapPointer,action=cursorAction(e,cursorKeys);
 const exact=(cursorKeys.caps||prefs.preciseCursor)&&!['drag','pan','blocked','move'].includes(action);
 const icon=exact?'precise':action;
 if(hud.dataset.icon!==icon){
  hud.dataset.icon=icon;hud.style.cursor=mapCursors[icon]||'crosshair'
 }
 if(hud.dataset.action!==action)hud.dataset.action=action;
 const ring=$('pointer'),k=gesture?.k||tool;
 const circle=e&&e.pointerType!=='touch'&&!exact&&brushSize[k]&&['brush','erase','lower','warp'].includes(action);
 ring.hidden=!circle;
 if(circle){
  const [x,y]=screen(...sample(e)),size=gesture?radius(e,k)*view.s*2:brushSize[k];
  ring.style.left=x+'px';ring.style.top=y+'px';
  ring.style.width=ring.style.height=Math.max(3,size)+'px'
 }
 if(!sampleTip)return;
 if(action==='sample'&&e&&!$('modal').open){
  if(!tipFrame)tipFrame=requestAnimationFrame(showSampleTip)
 }else sampleTip.hidden=true
}
function bootCursors(){
 snapMark=el('div');snapMark.id='snapMark';snapMark.hidden=true;stage.append(snapMark);
 sampleTip=el('div','sampleTip');sampleTip.hidden=true;document.body.append(sampleTip);
 function modifiers(e){
  cursorKeys.altKey=e.altKey;cursorKeys.shiftKey=e.shiftKey;cursorKeys.caps=e.getModifierState('CapsLock')
 }
 function track(e){
  if(gesture&&gesture.id!==e.pointerId)return;
  modifiers(e);mapPointer=e;syncCursor();
  if(!gesture&&(canSnapVertex()||oneShot||!snapMark.hidden))queueOverlay()
 }
 function clear(){
  mapPointer=null;cursor=null;syncCursor();queueOverlay()
 }
 for(const name of ['pointerenter','pointerdown','pointermove','pointerup'])hud.addEventListener(name,track);
 for(const name of ['pointerleave','pointercancel'])hud.addEventListener(name,clear);
 for(const name of ['keydown','keyup'])window.addEventListener(name,e=>{
  if(e.repeat||!['Shift','Alt','CapsLock',' ','Escape'].includes(e.key))return;
  modifiers(e);syncCursor();if(mapPointer)queueOverlay()
 });
 window.addEventListener('blur',()=>{cursorKeys.altKey=cursorKeys.shiftKey=false;clear()});
 $('modal').addEventListener('close',syncCursor)
}
