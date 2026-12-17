'use strict';
let foldedRegions=new Set(),movingRegion='';
function regionToggle(r,k){
 if(blocked('region'))return;
 if(k==='hide'&&chain(scope).includes(r)&&!r.hide)return toast('请先返回上级地图，再隐藏当前编辑范围');
 change({regions:doc.regions.map(o=>o===r?{...o,[k]:!r[k]}:o)},k==='hide'?'切换政区显示':'切换政区锁定')
}
function focusRegionRow(id){
 const row=Array.from($('list').querySelectorAll('[data-region]')).find(n=>n.dataset.region===id);
 row?.focus({preventScroll:true})
}
function shiftRegion(r,target){
 if(!target||r===target||blocked('region'))return;
 if(r.parent!==target.parent)return toast('只能拖动同级政区排序，改隶请用政区属性');
 if(protectedRegion(r))return toast('请先解锁并显示政区');
 const a=doc.regions.slice(),index=a.indexOf(target);a.splice(a.indexOf(r),1);a.splice(index,0,r);
 change({regions:a},'调整政区顺序');focusRegionRow(r.id)
}
function showRegionTree(lst,q){
 const matches=q?new Set(doc.regions.filter(r=>matchesQuery(r,q)).flatMap(r=>chain(r.id).map(o=>o.id))):null;
 const byParent=new Map();
 for(const r of doc.regions){
  if(matches&&!matches.has(r.id))continue;
  if(!byParent.has(r.parent))byParent.set(r.parent,[]);
  byParent.get(r.parent).push(r)
 }
 function rows(k,depth,inherited){
  for(const r of byParent.get(k)||[]){
   const kids=byParent.get(r.id)||[],folded=!matches&&foldedRegions.has(r.id);
   const row=el('div','item regionRow'+(r.id===selected?' on':'')+(inherited||r.hide?' muted':''));
   row.dataset.region=r.id;row.draggable=true;row.tabIndex=0;row.title=r.name+' · 双击进入 · 同级拖动排序 · F2 重命名';
   row.style.setProperty('--nest',Math.min(depth,6)*11+'px');
   const eye=iconButton(row,r.hide?'eyeOff':'eye',r.hide?'显示政区':'隐藏政区',()=>regionToggle(r,'hide'));eye.dataset.toggle='hide';
   const arrow=button(row,kids.length?(folded?'▸':'▾'):'',()=>{if(folded)foldedRegions.delete(r.id);else foldedRegions.add(r.id);refresh()},'regionFold');
   arrow.disabled=!kids.length||!!q;arrow.title=folded?'展开下级':'收起下级';
   if(kids.length)arrow.setAttribute('aria-expanded',String(!folded));
   const swatch=el('i');swatch.style.background=r.color;
   row.append(swatch,el('span','',r.name));
   if(kids.length)row.append(el('small','',String(kids.length)));
   const lock=iconButton(row,r.locked?'lock':'unlock',r.locked?'解锁政区':'锁定政区',()=>regionToggle(r,'locked'));
   lock.dataset.toggle='locked';lock.classList.toggle('active',!!r.locked);
   button(row,'+',()=>{if(protectedRegion(r))return toast('请先显示并解锁上级政区');$('addRegion').click();const parent=$('fields').querySelector('select');parent.value=r.id;$('fields').querySelectorAll('input')[1].value='辖区'},'regionAdd').title='添加下级政区';
   button(row,'›',()=>enter(r.id)).title='进入内部';
   row.onclick=()=>{
    if(chain(r.parent).some(q=>q.hide))return toast('请先显示上级政区');
    if(r.parent!==scope){if(vertices.length)return toast('请先完成当前路径');enter(r.parent,false)}
    highlight(r,!!q);focusRegionRow(r.id)
   };
   row.ondblclick=e=>{if(!e.target.closest('button'))enter(r.id)};
   row.oncontextmenu=e=>objectMenu(e,r);
   row.ondragstart=e=>{movingRegion=r.id;e.dataTransfer.setData('text/plain',r.id);e.dataTransfer.effectAllowed='move'};
   row.ondragover=e=>{if(movingRegion){e.preventDefault();row.classList.add('dropRegion')}};
   row.ondragleave=()=>row.classList.remove('dropRegion');
   row.ondrop=e=>{e.preventDefault();row.classList.remove('dropRegion');const source=reg(movingRegion);movingRegion='';if(source)shiftRegion(source,r)};
   row.ondragend=()=>movingRegion='';
   row.onkeydown=e=>{
    if(e.target!==row)return;
    if(e.key==='F2'){if(protectedRegion(r))return toast('请先解锁并显示政区');e.preventDefault();modal('重命名政区',a=>{const input=field(a,'名称',r.name,'text',null,{maxLength:80});return()=>input.value.trim()?swap(r,{name:input.value.trim()}):false})}
    if(e.key==='Enter')enter(r.id);
    if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){
     e.preventDefault();const siblings=child(k);shiftRegion(r,siblings[siblings.indexOf(r)+(e.key==='ArrowUp'?-1:1)])
    }
   };
   lst.append(row);
   if(!folded)rows(r.id,depth+1,inherited||r.hide||r.locked)
  }
 }
 rows('',0,false)
}
function bootRegionTree(){
 glyphs.unlock='M5 10H19V21H5ZM8 10V7a4 4 0 0 1 8 0M12 14V17';
 glyphs.lock='M5 10H19V21H5ZM8 10V7a4 4 0 0 1 8 0V10M12 14V17';
 const bar=$('regions').querySelector('.addrow');
 const borders=button(bar,'交界',()=>boundaryDialog());borders.id='boundaryOptions';borders.title='逐级设置国界、省界等公共边的线型、线宽和颜色';
 button(bar,'整理',normalizeAreas).title='检查并整理当前年代的同类面重叠';
 button(bar,'折叠',()=>{foldedRegions=foldedRegions.size?new Set():new Set(doc.regions.map(r=>r.id));refresh()}).title='折叠或展开全部政区'
}

function moveDistrict(r){
 if(protectedRegion(r)||blocked('region'))return toast('请先显示并解锁政区及其上级');
 const choices=doc.regions.filter(t=>!chain(t.id).includes(r)&&!protectedRegion(t)&&t.rings.length);
 modal('更改「'+r.name+'」的上级',root=>{
  const list=field(root,'新上级',r.parent,'select',null,{'':'世界层',...Object.fromEntries(choices.map(t=>[t.id,chain(t.id).map(a=>a.name).join(' / ')]))});
  note(root,'下级随本区移动。新上级必须能完整容纳本区，且本区与新同级无重叠。需要调整边界时，请先用政区笔刷处理。');
  return ()=>{
   const parent=list.value;if(parent===r.parent)return true;
   const mask=reg(parent)?.rings||doc.rings;
   if(bool(r.rings,mask,'cut').length)throw Error('新上级无法完整容纳此政区');
   const other=child(parent).find(t=>overlappingArea(r.rings,t.rings));
   if(other)throw Error('与「'+other.name+'」重叠，未更改归属');
   const regions=doc.regions.map(o=>o===r?{...o,parent}:o);
   if(change({regions},'更改上级',r.id)===false)return false;
   enter(parent,false);highlight(reg(r.id));return true
  }
 },'移动政区')
}
