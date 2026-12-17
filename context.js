'use strict';
function contextAt(e,title,rows){
 e.preventDefault();
 const menu=$('menu');menu.dataset.key='panel';menu.hidden=false;menu.replaceChildren(el('div','menuHeader',title));
 commandList(menu,rows);
 const x=clamp(e.clientX,5,innerWidth-menu.offsetWidth-6),y=clamp(e.clientY,6,innerHeight-menu.offsetHeight-6);
 menu.style.left=x+'px';menu.style.top=y+'px'
}
function objectMenu(e,o,fromMap=false){
 const run=fn=>()=>{highlight(o);fn()};
 const l=layerBy(keyOf(o)),editable=l?.visible&&!l.locked;
 let rows=[['查看属性','',run(()=>revealPane('inspector'))],['定位到此处','',()=>highlight(o,true)]];
 if(!o.type){
  if(o.rings.length)rows.unshift(['进入此政区','双击',()=>enter(o.id)]);
  if(editable)rows.push(null,['画笔划入','G',run(()=>chooseTool('region'))],['沿边划入','P',run(()=>edgeMode(3))]);
  if(editable&&o.rings.length&&!child(o.id).length)rows.push(['沿线划分下级','X',run(()=>chooseTool('split'))])
 }else if(editable){
  if(o.type==='river'&&!o.canal)rows.push(null,['局部调宽','Shift+W',run(()=>chooseTool('width'))],['设置首尾宽度…','',run(()=>widthDialog(o))]);
  if((o.pts||o.rings)&&!o.path)rows.push(['编辑节点','A',run(()=>chooseTool('node'))]);
  if(o.pts?.length>=2&&!o.path){
   rows.push([o.type==='river'?'反转流向':'反转路径','',run(reverseLine)],['沿线排字…','C',run(()=>letteringDialog(o))]);
   if(selectedNode?.object===o&&!selectedNode.insert&&selectedNode.j>0&&selectedNode.j<o.pts.length-1)rows.push(['在所选节点断开','',splitAtNode])
  }
  if(o.type==='marker')rows.push(['取用此符号','',()=>chooseSign(o.icon,o.color)]);
  if(!o.path)rows.push(['复制对象','Ctrl+J',run(duplicateObjects)]);
  rows.push([o.hide?'显示对象':'隐藏对象','',()=>swap(o,{hide:!o.hide})])
 }
 if(!editable&&l)rows.push([l.locked?'解锁图层':'显示图层','',()=>setLayer(l.id,l.locked?{locked:false}:{visible:true})]);
 if(fromMap&&!o.type){const at=sample(e);rows.push(['在这里放置符号…','',()=>openSymbols(at)])}
 if(fromMap&&scope)rows.push(null,['返回上级地图','',()=>enter(reg(scope).parent)]);
 if(editable)rows.push(null,[o.type?'删除此对象':'移除政区…','Del',()=>discard(o)]);
 contextAt(e,geoName(o),rows)
}
function layerMenu(e,l){
 const rows=[['图层属性','',()=>{layer=l.id;selected='';revealPane('inspector');refresh()}],
  [l.visible?'隐藏图层':'显示图层','',()=>setLayer(l.id,{visible:!l.visible})],
  [l.locked?'解锁编辑':'锁定编辑','',()=>setLayer(l.id,{locked:!l.locked})]];
 if(l.kind&&l.visible&&!l.locked)rows.unshift(['在此图层绘制','',()=>{activeVector=l.id;chooseTool(l.kind)}]);
 else if(l.visible&&!l.locked&&(tools[l.id]||['pattern','elevation'].includes(l.id)))rows.unshift(['使用对应工具','',()=>chooseTool(({pattern:'biome',elevation:'elevate'})[l.id]||l.id)]);
 if(l.kind)rows.push(null,['打开属性表','F6',()=>{showTable(true);tableState.l=l.id;renderTable()}],['新建同类图层…','',()=>newLayerDialog(l.kind)]);
 if(l.kind&&!l.locked)rows.push(['移除图层…','',()=>deleteLayer(l)]);
 contextAt(e,layerName(l.id),rows)
}
function mapMenu(e){
 if(vertices.length||undoPoints.length)return contextAt(e,'当前路径 · '+vertices.length+' 点',[
  ['完成路径','Enter',()=>completeDrawing()],['撤销一点','Ctrl+Z',()=>undoDrawing(false)],['恢复一点','Ctrl+Shift+Z',()=>undoDrawing(true)],null,['取消路径','Esc',cancelPoints]]);
 const p=sample(e),[x,y]=screen(...p),b=legendBox;
 if(b&&doc.legend&&layerBy('legend')?.visible&&x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h)
  return contextAt(e,'图例',[['编辑图例','K',()=>chooseTool('legend')],['从符号库绘制…','S',()=>openSymbols()],['恢复角落位置','',()=>change({legendPos:null},'归位图例')]]);
 if(!$('compareBar').hidden&&x<epochUI.split*W)return toast('左侧仅供对照');
 const obj=pick(p);if(obj)return objectMenu(e,obj,true);
 const rows=[['在这里放置符号…','',()=>openSymbols(p)],['适合窗口','F',fit],['定位到此处','',()=>{view={...view,x:p[0],y:p[1]};requestPaint()}],['收藏当前视野','',clickId('mark')]];
 if(scope)rows.unshift(['返回上级地图','',()=>enter(reg(scope).parent)],['回到世界','',()=>enter('')],null);
 if(past.length)rows.push(null,['撤销 · '+past.at(-1).title,'Ctrl+Z',()=>undoDrawing(false)]);
 contextAt(e,coordReadout(p),rows)
}
const contextualTips={
 undo:'逐点画线时先撤销控制点，完成后再撤销整条路径。',redo:'恢复上次撤销的控制点或地图操作。',
 snapOn:'靠近可见对象时自动对齐到点或线。按住 Shift 临时跳过。',gridOn:'开关坐标格网。格网间距和导出可在「地图」中设置。',
 tablet:'调整压力曲线、平滑和输入驱动。触控默认平移画布。',columns:'在带名称的工具、双列图标与单列图标之间切换。此设置按工作区保存。',
 diam:'输入像素宽度，或用 [ 和 ] 调节。落笔时换算为地图单位。',smooth:'数值越高，手绘的抖动越少，笔尖跟随稍慢。',
 stylus:'开启后笔压影响笔画。固定宽度和逐点绘制使用数值宽度。',finish:'完成当前路径。双击最后一点或按 Enter 也可以。',cancelDrawing:'只丢弃尚未提交的点。按退格键可逐点回退。',
 copySpace:'复制当前窗口布局并作为新标签加入此工程。',spaceOptions:'重命名、重置或移除自定义工作区。保存工程后跟随文件。',
 save:'保存可继续编辑的 .atlas 文件，包括本文件的工作区和自定义符号。',export:'生成用于展示或排印的图稿。可编辑内容请保存为工程。'
};
function bootHelp(){
 const tip=el('aside','helpTip');tip.id='floatingHelp';tip.hidden=true;tip.setAttribute('role','tooltip');document.body.append(tip);
 let target=null,timer=0,original='';
 function clear(){
  clearTimeout(timer);tip.hidden=true;
  if(target){if(original&&!target.title)target.title=original;target.removeAttribute('aria-describedby')}
  original='';target=null
 }
 document.addEventListener('pointerover',e=>{
  if(prefs.tooltips===false||e.buttons||e.pointerType==='touch'||document.querySelector('dialog[open]'))return;
  const b=e.target.closest('button,select,input,.item,[data-tip]');if(b===target)return;clear();
  if(!b||b.closest('#menu'))return;
  const k=b.dataset.tool,t=tools[k],title=b.title||b.getAttribute('aria-label')||b.textContent;
  const message=b.dataset.tip||contextualTips[b.id]||t?.[3]||(k==='createRegion'?'在当前层级建立政区，随后可画笔划入或勾边。':k?'逐点绘制，首次完成时新建对应图层。双击或 Enter 收笔。':b.matches('.item')?'单击选取 · 双击定位或进入 · 右键查看操作':b.title||'');
  if(!title||!message)return;
  target=b;original=b.title;if(original)b.removeAttribute('title');
  timer=setTimeout(()=>{
   if(!b.isConnected||!b.matches(':hover')||!$('menu').hidden)return clear();
   const rect=b.getBoundingClientRect();
   const heading=el('strong','',t?.[0]||title.split('\n')[0]);if(t)heading.append(el('kbd','',t[1]));
   tip.replaceChildren(heading);if(message!==title)tip.append(el('div','',message));
   if(toolVariants[k])tip.append(el('small','','按住或右键打开其他画法'));
   tip.hidden=false;b.setAttribute('aria-describedby',tip.id);
   const left=b.closest('#rail')?$('rail').offsetWidth+6:rect.left;
   tip.style.left=clamp(left,5,innerWidth-tip.offsetWidth-5)+'px';
   tip.style.top=clamp(b.closest('#rail')?rect.top:rect.bottom+8,6,innerHeight-tip.offsetHeight-6)+'px'
  },440)
 });
 document.addEventListener('pointerout',e=>{if(target&&!target.contains(e.relatedTarget))clear()});
 for(let evt of ['pointerdown','wheel','keydown','scroll'])document.addEventListener(evt,clear,true);
 window.addEventListener('blur',clear)
}
