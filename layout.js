'use strict';
// The sheet is stored in 1/4 mm. Pan and zoom are defined separately for each map frame.
const paperPresets={a4:[1188,840],a4p:[840,1188],a3:[1680,1188],a3p:[1188,1680]};
const paperNames={a4:'A4 横向',a4p:'A4 纵向',a3:'A3 横向',a3p:'A3 纵向'};
const itemNames={map:'地图框',legend:'图例',text:'文字'};
let printJob=null;
function mapItem(x,y,w,h,camera,root=''){
 return {id:id(),kind:'map',x,y,w,h,cam:camera,root,era:'',north:true,scale:true,outline:true}
}
function newSheet(){
 const [x,y,w,h]=doc.bounds,frame=mapItem(40,102,1108,690,[x+w/2,y+h/2,Math.min(1072/w,654/h)]);
 return {paper:'a4',color:'#fcfbf8',items:[frame,
  {id:id(),kind:'text',text:doc.title,x:42,y:25,w:1080,h:60,size:31,color:'#233c4d',align:'start'},
  {id:id(),kind:'legend',x:66,y:480,w:184,h:282,link:frame.id}]}
}
function validSheet(s){
 return s&&Object.hasOwn(paperPresets,s.paper)&&/^#[0-9a-f]{6}$/i.test(s.color)&&Array.isArray(s.items)&&s.items.length<=64&&
  new Set(s.items.map(i=>i.id)).size===s.items.length&&s.items.every(i=>typeof i.id==='string'&&/^[a-z0-9_]+$/.test(i.id)&&
   [i.x,i.y,i.w,i.h].every(v=>Number.isFinite(v)&&v>=0&&v<=2000)&&i.w>0&&i.h>0&&
   (i.kind==='map'?Array.isArray(i.cam)&&i.cam.length===3&&i.cam.every(Number.isFinite)&&i.cam[2]>0&&i.cam[2]<=5000&&typeof i.root==='string'&&typeof i.era==='string':
    i.kind==='text'?typeof i.text==='string'&&Number.isFinite(i.size)&&i.size>0&&i.size<=400&&['start','middle','end'].includes(i.align)&&/^#[0-9a-f]{6}$/i.test(i.color):i.kind==='legend'))
}
function constrainItem(item,paper){
 const [w,h]=paperPresets[paper];
 item.w=clamp(Math.round(item.w),28,w);item.h=clamp(Math.round(item.h),16,h);
 item.x=clamp(Math.round(item.x),0,w-item.w);item.y=clamp(Math.round(item.y),0,h-item.h);
 if(item.cam)item.cam[2]=clamp(item.cam[2],.00001,5000)
}
function sheetArt(item,sheet,prefix){
 const {w,h}=item;
 if(item.kind==='text'){
  const x={start:0,middle:w/2,end:w}[item.align],lines=item.text.split('\n');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><text fill="'+item.color+'" font-family="Microsoft YaHei, sans-serif" text-anchor="'+item.align+'" font-size="'+item.size+'" font-weight="600">'+lines.map((t,i)=>'<tspan x="'+x+'" y="'+(item.size*(1+i*1.3))+'">'+esc(t)+'</tspan>').join('')+'</text></svg>'
 }
 const legend=item.kind==='legend',frames=sheet.items.filter(i=>i.kind==='map'),f=legend?(frames.find(i=>i.id===item.link)||frames[0]):item;
 if(!f)return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>';
 const model=eraMap(doc,f.era),[x,y,s]=f.cam;
 const data={...model,legend,page:{north:f.north,scale:f.scale},legendPos:null,corner:'bl',layers:legend?model.layers.map(l=>l.id==='legend'?{...l,visible:true}:l):model.layers};
 // Build the legend from the linked frame's view; nested SVG IDs must be unique on the page.
 const svg=asMap(data,f.root,()=>drawMap(null,f.w,f.h,{x,y,s},true,true,true,legend?item:false));
 return svg.replace(/ id="/g,' id="'+prefix+'_').replaceAll('url(#','url(#'+prefix+'_')
}
function sheetSVG(sheet){
 if(!validSheet(sheet))throw Error('版面尺寸或图框无效');
 const [w,h]=paperPresets[sheet.paper];
 const arts=sheet.items.map((o,i)=>{
  const start='<svg x="'+o.x+'" y="'+o.y+'" width="'+o.w+'" height="'+o.h+'" overflow="hidden" preserveAspectRatio="xMinYMin meet" ';
  let svg=sheetArt(o,sheet,'frame'+i).replace(/<svg [^>]*?viewBox=/,start+'viewBox=').replace(/(viewBox="[^"]+") width="[^"]+" height="[^"]+"/,'$1');
  const rect=o.outline?'<rect x="'+o.x+'" y="'+o.y+'" width="'+o.w+'" height="'+o.h+'" fill="none" stroke="#49636c" stroke-width="1.4"/>':'';
  return svg+rect
 });
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w/4+'mm" height="'+h/4+'mm" viewBox="0 0 '+w+' '+h+'"><rect width="100%" height="100%" fill="'+sheet.color+'"/>'+arts.join('')+'</svg>'
}
async function renderSheetBitmap(sheet,dpi){
 const svg=sheetSVG(sheet),u=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
 try{
  const image=new Image();image.src=u;await image.decode();
  const c=el('canvas'),[w,h]=paperPresets[sheet.paper];c.width=Math.round(w*dpi/101.6);c.height=Math.round(h*dpi/101.6);
  c.getContext('2d').drawImage(image,0,0,c.width,c.height);
  return await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('无法编码 PNG，请降低输出尺寸'))))
 }finally{URL.revokeObjectURL(u)}
}
async function exportSheet(sheet,fmt,dpi=300){
 const filename=titleSafe()+'-'+paperNames[sheet.paper]+'.'+fmt;
 try{
  const blob=fmt==='svg'?new Blob([sheetSVG(sheet)],{type:'image/svg+xml'}):await renderSheetBitmap(sheet,dpi);
  download(blob,blob.type,filename)
 }catch(e){if(printJob)$('sheetInfo').textContent=e.message;else toast(e.message)}
}
function viewItem(item,b){
 let [x,y,w,h,root]=b;item.cam=[x,y,Math.min(item.w/w,item.h/h)];item.root=root||''
}
function sheetUndo(redo=false){
 const j=printJob,from=redo?j.future:j.past,to=redo?j.past:j.future;if(!from.length)return;
 to.push(j.s);j.s=from.pop();
 if(!j.s.items.some(o=>o.id===j.key))j.key=j.s.items.at(-1)?.id||'';
 refreshSheet()
}
function sheetEdit(fn){
 const j=printJob;j.past.push(j.s);if(j.past.length>60)j.past.shift();j.future=[];
 j.s=structuredClone(j.s);fn(j.s,j.s.items.find(o=>o.id===j.key));for(let o of j.s.items)constrainItem(o,j.s.paper);refreshSheet()
}
function sheetAdd(kind){
 sheetEdit((s,item)=>{
  if(s.items.length>=64){$('sheetInfo').textContent='每张纸最多 64 个对象';return}
  let r=36+s.items.length*12,o;
  if(kind==='map'||kind==='inset'){
   const inset=kind==='inset',zoom=inset?3:1;
   const frame=s.items.find(z=>z.id===printJob.key&&z.kind==='map')||s.items.find(z=>z.kind==='map');
   const c=inset&&frame?frame.cam:[view.x,view.y,view.s];
   o=mapItem(r,r,inset?330:550,inset?250:370,[c[0],c[1],c[2]*zoom],inset&&frame?frame.root:scope);
   if(inset){o.north=false;o.era=frame?.era||'';if(frame){o.x=frame.x+20;o.y=frame.y+20}}
  }else if(kind==='text')o={id:id(),kind,x:r,y:r,w:375,h:60,text:'地图注记',color:'#203a49',size:22,align:'start'};
  else o={id:id(),kind,x:r,y:r,w:184,h:280,link:(item?.kind==='map'?item:s.items.find(i=>i.kind==='map'))?.id||''};
  s.items.push(o);printJob.key=o.id
 })
}
function sheetSelect(key){
 printJob.key=key;for(let n of $('paper').children)n.classList.toggle('chosen',n.dataset.item===key);sheetProps()
}
function placeItem(n,o,s){
 let [w,h]=paperPresets[s.paper];
 Object.assign(n.style,{left:o.x/w*100+'%',top:o.y/h*100+'%',width:o.w/w*100+'%',height:o.h/h*100+'%'})
}
function dragPaper(e,n,o){
 if(e.button!==0)return;
 e.preventDefault();sheetSelect(o.id);
 let j=printJob,b=$('paper').getBoundingClientRect(),k=paperPresets[j.s.paper][0]/b.width,resize=e.target.classList.contains('itemGrip'),pan=o.kind==='map'&&!resize&&(e.altKey||j.pan);
 const temp=structuredClone(o),pic=n.firstElementChild;
 const move=a=>{
  let dx=(a.clientX-e.clientX)*k,dy=(a.clientY-e.clientY)*k;
  if(pan){temp.cam=[o.cam[0]-dx/o.cam[2],o.cam[1]-dy/o.cam[2],o.cam[2]];pic.style.transform='translate('+dx/k+'px,'+dy/k+'px)'}
  else if(resize){temp.w=o.w+dx;temp.h=o.h+dy}
  else{
   const grid=a.shiftKey?20:1;temp.x=Math.round((o.x+dx)/grid)*grid;temp.y=Math.round((o.y+dy)/grid)*grid
  }
  constrainItem(temp,j.s.paper);placeItem(n,temp,j.s);
  $('sheetInfo').textContent=[temp.x,temp.y,temp.w,temp.h].map(z=>z/4).join('  ·  ')+' mm'
 };
 function done(a){
  window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',done);window.removeEventListener('pointercancel',done);
  if(printJob!==j)return;
  if(a.type==='pointercancel'){refreshSheet();return}
  if(Math.hypot(a.clientX-e.clientX,a.clientY-e.clientY)>1)sheetEdit((s,r)=>Object.assign(r,temp));
  else{pic.style.transform='';placeItem(n,o,j.s)}
 }
 window.addEventListener('pointermove',move);window.addEventListener('pointerup',done);window.addEventListener('pointercancel',done)
}
function sizingSheet(){
 if(!printJob)return;
 const [w,h]=paperPresets[printJob.s.paper],a=$('paperArea'),f=Math.min((a.clientWidth-56)/w,(a.clientHeight-56)/h);
 Object.assign($('paper').style,{width:Math.round(f*w)+'px',height:Math.round(f*h)+'px'})
}
function refreshSheet(){
 const j=printJob,s=j.s;
 $('sheetSize').value=s.paper;$('paper').style.background=s.color;$('paper').replaceChildren();
 $('sheetUndo').disabled=!j.past.length;$('sheetRedo').disabled=!j.future.length;
 $('sheetInfo').textContent='拖动移动 · 右下角缩放 · Alt 拖动平移图内地图 · 滚轮调比例 · Shift 对齐 5 mm';
 sizingSheet();
 const used=new Set();
 for(let [i,o] of s.items.entries()){
  const n=el('div','paperItem'),pic=el('img'),grip=el('span','itemGrip');n.dataset.item=o.id;
  const key=JSON.stringify([o.kind==='legend'?s.items.filter(t=>t.kind==='map'):null,{...o,x:0,y:0}]);
  if(!j.cache.has(key))j.cache.set(key,URL.createObjectURL(new Blob([sheetArt(o,s,'preview'+i)],{type:'image/svg+xml'})));
  pic.src=j.cache.get(key);pic.draggable=false;used.add(key);
  n.classList.toggle('bordered',!!o.outline);n.append(pic,grip);placeItem(n,o,s);$('paper').append(n);
  n.onpointerdown=e=>dragPaper(e,n,o);n.onwheel=e=>{
   if(o.kind!=='map')return;e.preventDefault();j.key=o.id;
   const z=e.deltaY>0?1/1.18:1.18,b=n.getBoundingClientRect();
   sheetEdit((s,r)=>{
    r.cam[0]+=((e.clientX-b.left)/b.width-.5)*o.w/o.cam[2]*(1-1/z);r.cam[1]+=((e.clientY-b.top)/b.height-.5)*o.h/o.cam[2]*(1-1/z);r.cam[2]*=z
   })
  }
 }
 for(let [k,url] of j.cache)if(!used.has(k)){URL.revokeObjectURL(url);j.cache.delete(k)}
 sheetSelect(j.key)
}
function sheetDelete(){
 if(!printJob.key)return;
 sheetEdit((s,o)=>{
  const remaining=s.items.filter(t=>t!==o);
  if(o.kind==='map'&&!remaining.some(i=>i.kind==='map')){$('sheetInfo').textContent='保留至少一个地图框';return}
  s.items=remaining;printJob.key=s.items.at(-1)?.id||'';
  for(let i of s.items)if(i.link===o.id)i.link=s.items.find(t=>t.kind==='map')?.id||''
 })
}
function sheetProps(){
 const j=printJob,s=j.s,a=$('sheetProps');a.replaceChildren();
 const item=s.items.find(o=>o.id===j.key);
 const opts=Object.fromEntries(s.items.map((i,k)=>[i.id,(k+1)+'  ·  '+itemNames[i.kind]+(i.kind==='text'?' · '+i.text.slice(0,12):'')]));
 panelTitle(a,'纸张');
 field(a,'纸色',s.color,'color',v=>sheetEdit(r=>r.color=v));
 panelTitle(a,'版面对象');
 field(a,'当前对象',j.key,'select',v=>sheetSelect(v),opts);
 if(!item)return;
 let row=panelRow(a);
 for(let [t,d] of [['下移',-1],['上移',1]])button(row,t,()=>sheetEdit((s,r)=>{
  let i=s.items.indexOf(r);s.items.splice(i,1);s.items.splice(i+d,0,r)
 })).disabled=!s.items[s.items.indexOf(item)+d];
 button(row,'复制',()=>sheetEdit((s,r)=>{if(s.items.length>=64)return;let c=structuredClone(r);c.id=id();c.x+=20;c.y+=20;j.key=c.id;s.items.push(c)}));
 button(row,'删除',sheetDelete,'danger');
 for(let [k,t] of Object.entries({x:'X · mm',y:'Y · mm',w:'宽 · mm',h:'高 · mm'}))field(a,t,item[k]/4,'number',v=>sheetEdit((s,r)=>r[k]=v*4),{min:0,max:440,step:.25});
 const edit=(t,k,type,opt)=>field(a,t,item[k],type,v=>sheetEdit((s,r)=>r[k]=v),opt);
 const frames=Object.fromEntries(s.items.filter(z=>z.kind==='map').map(z=>[z.id,opts[z.id]]));
 if(item.kind==='text'){
  edit('内容','text','textarea',{rows:3});edit('字号','size','number',{min:3,max:120});edit('颜色','color','color');edit('对齐','align','select',{start:'左',middle:'中',end:'右'})
 }else if(item.kind==='legend'){
  edit('关联图框','link','select',frames);note(a,'跟随关联图框的年代、可见要素及专题色。拖动角点调整图例大小。')
 }else{
  panelTitle(a,'图框内容');
  if(doc.epochs?.length)field(a,'年代',item.era,'select',v=>sheetEdit((s,r)=>{
   r.era=v;if(!eraMap(doc,v).regions.some(t=>t.id===r.root))r.root=''
  }),{'':'当前年代',...Object.fromEntries(doc.epochs.map(e=>[e.id,timestamp(e)]))});
  const model=eraMap(doc,item.era);
  field(a,'视野','manual','select',v=>sheetEdit((s,r)=>{
   const [x,y,w,h]=model.bounds;
   if(v==='world')viewItem(r,[x+w/2,y+h/2,w*1.02,h*1.02]);
   if(v==='current')viewItem(r,[view.x,view.y,W/view.s,H/view.s,scope]);
   if(v.startsWith('b'))viewItem(r,doc.bookmarks[+v.slice(1)].slice(1))
  }),{manual:'自定义',world:'完整世界',current:'使用画布当前视野',...Object.fromEntries(doc.bookmarks.map(([n],i)=>['b'+i,n]))});
  field(a,'隔离政区',item.root,'select',v=>sheetEdit((s,r)=>{
   r.root=v;let z=model.regions.find(t=>t.id===v);if(z?.rings.length)viewItem(r,[...around(bounds(z.rings)),v])
  }),{'':'全部',...Object.fromEntries(model.regions.filter(t=>t.rings.length).map(o=>[o.id,o.name]))});
  for(let i=0;i<3;i++)field(a,['中心 X','中心 Y','倍率'][i],round(item.cam[i]),'number',v=>sheetEdit((s,r)=>r.cam[i]=v),{min:i===2?.00001:-1e7,max:i===2?5000:1e7,step:'any'});
  edit('指北针','north','checkbox');edit('比例尺','scale','checkbox');
  note(a,'比例约 1 ∶ '+nice(doc.km*4e6/item.cam[2],0))
 }
 edit('边框','outline','checkbox')
}

function openSheet(){
 const s=doc.sheet||newSheet();
 printJob={s,past:[],future:[],key:s.items[0]?.id||'',pan:false,cache:new Map()};
 $('sheetPan').classList.remove('on');$('sheetDialog').showModal();refreshSheet()
}
function initSheet(){
 let d=el('dialog'),bar=el('div','sheetBar'),body=el('div','paperBody'),area=el('div'),paper=el('div'),panel=el('div','special'),foot=el('div','sheetBar');
 d.id='sheetDialog';area.id='paperArea';paper.id='paper';panel.id='sheetProps';d.append(bar,body,foot);body.append(area,panel);area.append(paper);document.body.append(d);
 bar.append(el('strong','','页面排版'));
 dropdown(bar,paperNames,'a4',v=>sheetEdit(s=>{
  const [w,h]=paperPresets[s.paper],[u,a]=paperPresets[v];s.paper=v;
  for(let i of s.items){i.x*=u/w;i.w*=u/w;i.y*=a/h;i.h*=a/h;if(i.cam)i.cam[2]*=Math.min(u/w,a/h)}
 }),'纸张与方向').id='sheetSize';
 for(let [k,t] of Object.entries({...itemNames,inset:'局部放大'}))button(bar,'＋ '+t,()=>sheetAdd(k));
 let pan=button(bar,'平移图内地图',()=>{printJob.pan=!printJob.pan;pan.classList.toggle('on',printJob.pan)});pan.id='sheetPan';
 bar.append(el('div','space'));
 button(bar,'撤销',()=>sheetUndo()).id='sheetUndo';button(bar,'重做',()=>sheetUndo(true)).id='sheetRedo';
 let info=el('span','muted');info.id='sheetInfo';foot.append(info,el('div','space'));
 button(foot,'导出 SVG',()=>exportSheet(printJob.s,'svg'));
 button(foot,'导出 PNG',()=>exportSheet(printJob.s,'png',300)).title='按 300 dpi 计算像素尺寸';
 button(foot,'取消',()=>d.close());button(foot,'应用版面',()=>{
  if(!validSheet(printJob.s))return info.textContent='请检查版面参数';
  change({sheet:printJob.s},'应用页面排版');d.close()
 },'action');
 d.onclose=()=>{for(let url of printJob.cache.values())URL.revokeObjectURL(url);printJob=null;$('paper').replaceChildren()};
 d.onkeydown=e=>{
  if(e.target.matches('input,textarea,select'))return;
  if(e.key==='Delete')sheetDelete();
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();sheetUndo(e.shiftKey)}
  if(e.key.startsWith('Arrow')&&printJob.key){
   const [x,y]={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
   e.preventDefault();sheetEdit((s,r)=>{r.x+=x*(e.shiftKey?20:1);r.y+=y*(e.shiftKey?20:1)})
  }
 };
 new ResizeObserver(sizingSheet).observe(area)
}
panelBuilders.layoutPanel=p=>{
 panelTitle(p,'页面排版');
 const s=doc.sheet;
 if(s)note(p,paperNames[s.paper]+' · '+s.items.filter(t=>t.kind==='map').length+' 个图框 · '+s.items.length+' 个对象');
 button(p,s?'编辑版面…':'创建版面…',openSheet,'action');
 if(s){
  let row=panelRow(p);button(row,'导出 SVG',()=>exportSheet(s,'svg'));button(row,'PNG · 300 dpi',()=>exportSheet(s,'png'))
 }
 note(p,'独立设置各图框的比例、年代和范围。添加局部放大框、标题、说明和关联图例。');
 panelTitle(p,'画布与标注');
 let r=panelRow(p);button(r,'图面整饰…',pageDialog);button(r,'图例设置',()=>chooseTool('legend'));
 field(p,'自动避让',doc.declutter!==false,'checkbox',v=>change({declutter:v},'切换标注避让'));
 const o=active();
 if(o&&!o.path&&(o.pts?.length>=2||!o.type||pointObject(o)))button(p,o.pts?'沿线排字…':'标注位置…',()=>letteringDialog(o));
 else note(p,'先选中河道、山脊或矢量线，可设置沿线排字。选中城镇、点和地名可指定文字偏移。');
 button(p,'收藏当前视野…',clickId('mark'))
};
initSheet();
