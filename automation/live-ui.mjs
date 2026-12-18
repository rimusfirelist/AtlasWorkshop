// This view only exists inside an explicitly linked desktop session.
export function attachSession({model,info,version}){
 loadProject(model);
 const pid=doc.projectId;
 document.title=doc.title+' · Atlas Workshop '+version+' · 本地协作';
 const css=el('style');
 css.textContent=`
 #syncButton,#syncPanel,#syncDraw,#syncMask{position:absolute;z-index:20;box-sizing:border-box}
 #syncButton,#syncPanel{right:14px;background:#24262a;color:#eee;border:1px solid #ffffff22;box-shadow:0 3px 14px #0003}
 #syncButton{bottom:56px;padding:6px 10px;border-radius:5px;gap:8px;font-size:12px;min-height:30px}
 #syncButton:before{content:"";background:#74ddaf;width:7px;height:7px;border-radius:50%}
 #syncButton[data-wait]:before{background:#ffc272}
 #syncButton:after{content:"";width:5px;height:5px;border:solid #ccc;border-width:0 1px 1px 0;transform:rotate(45deg);margin:0 1px 3px 4px}
 #syncPanel{bottom:94px;width:min(316px,92%);max-height:calc(100% - 110px);overflow:auto;padding:14px;border-radius:7px;font-size:12px;overscroll-behavior:contain}
 .touch #syncButton{bottom:110px}
 .touch #syncPanel{bottom:148px;max-height:calc(100% - 169px)}
 #syncButton:after{rotate:180deg}
 #syncPanel .syncTitle{display:flex;align-items:center;font-size:14px;margin-bottom:6px}
 #syncPanel small{color:#b6bec8;font-size:11px}
 #syncPanel p{line-height:1.55;margin:6px 0;color:#ccd1d7;overflow-wrap:anywhere}
 #syncPanel h4{font-size:12px;font-weight:500;color:#ddd;padding:13px 0 5px;margin:12px 0 0;border-top:1px solid #ffffff22}
 #syncPanel .syncRow{display:flex;gap:8px;align-items:center;padding:5px 0}
 .syncRow>span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 #syncPanel button{background:#393d42;color:#d8e4ee;padding:5px 9px;border:1px solid #ffffff15;border-radius:4px}
 #syncPanel button:hover{background:#475667}
 #syncPanel .syncAction{background:#255884;color:#eaf6ff;width:100%;margin-top:6px;padding:7px}
 #syncMask,#syncDraw{inset:0;overflow:hidden;pointer-events:none;z-index:12}
 #syncDraw:not([hidden]){pointer-events:auto;cursor:crosshair;touch-action:none;z-index:21}
 #syncMask>div{position:absolute;box-sizing:border-box;background:#ffb84016;outline:1px dashed #9d5f13;box-shadow:inset 0 0 0 1px #ffcf85}
 #syncMask b{position:absolute;top:0;left:0;background:#48321bed;color:#ffdfad;font-size:11px;padding:3px 6px;white-space:nowrap;pointer-events:none}
 #syncDraw span{position:absolute;top:15px;left:50%;transform:translateX(-50%);background:#222e;color:#fff;border-radius:5px;padding:7px 12px}
 #syncPanel [hidden],#syncPanel[hidden],#syncButton[hidden],#syncDraw[hidden]{display:none}
 `;
 document.head.append(css);
 const trigger=el('button'),panel=el('aside'),mask=el('div'),draw=el('div');
 trigger.id='syncButton';panel.id='syncPanel';draw.id='syncDraw';mask.id='syncMask';
 trigger.title='本地协作 · 保护区域与快照历史';panel.hidden=draw.hidden=true;
 stage.append(mask,trigger,panel,draw);
 let stopped=false,tracking=true,sequence=0,drag=null,draft=null,stamp='',latest='已同步',queue=[];
 let viewLocks=true;
 const row=root=>{const r=el('div','syncRow');root.append(r);return r};
 function header(){
  trigger.textContent=stopped?'同步已暂停':queue.length?'正在保存…':'本地协作 · '+(info.locks.length?info.locks.length+' 个保护区':'已同步');
  trigger.toggleAttribute('data-wait',!!queue.length||stopped);
  trigger.setAttribute('aria-expanded',String(!panel.hidden))
 }
 function send(data){
  if(stopped)return;
  queue.push({...data,seq:++sequence});header()
 }
 function confirmAction(btn,fn){
  btn.textContent='确认';btn.onclick=fn;
  setTimeout(()=>{if(btn.isConnected)renderPanel()},4000)
 }
 function renderPanel(){
  panel.replaceChildren();header();
  const top=el('div','syncTitle');
  top.append(el('strong','','本地协作'),el('span','space'));
  button(top,'×',()=>{panel.hidden=true;header()}).title='收起';
  panel.append(top,el('small','','快照 '+info.revision.slice(0,9)+'   /   '+version),el('p','',latest));
  if(stopped){panel.append(el('p','','原文件已停止同步。请用“文件 → 保存”将画布另存到新文件。'));return}
  panel.append(el('p','','每次完成编辑都会写入当前工程并保留快照。AI 提交后，按 Ctrl+Z 可整步撤销。'));
  const line=row(panel);line.append(el('span','','保护区 · '+info.locks.length));
  if(info.locks.length)button(line,viewLocks?'隐藏范围':'显示范围',()=>{viewLocks=!viewLocks;stamp='';renderPanel()});
  for(const lock of info.locks){
   const r=row(panel),s=el('span','',lock.name);s.title=lock.name;r.append(s);
   const del=button(r,'解除',()=>confirmAction(del,()=>send({type:'unlock',name:lock.name})))
  }
  button(panel,'＋  框选保护区',()=>{panel.hidden=true;draw.hidden=false;viewLocks=true;stamp='';header()},'syncAction');
  panel.append(el('h4','','最近快照 · '+info.total));
  for(const e of info.history){
   const r=row(panel),s=el('span','',e.label);
   s.title=e.label+' · '+e.after.slice(0,12);r.append(el('small','',new Date(e.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})),s);
   if(e.after===info.revision)r.append(el('small','','当前'));
   else{
    const restore=button(r,'还原',()=>confirmAction(restore,()=>send({type:'restore',target:e.after})))
   }
  }
 }
 trigger.onclick=()=>{panel.hidden=!panel.hidden;renderPanel()};
 draw.append(el('span','','拖动框选要保护的范围 · Esc 取消'));
 function showMasks(){
  if(!tracking)return;
  const sig=[view.x,view.y,view.s,W,H,viewLocks].join();
  if(sig!==stamp){
   stamp=sig;mask.replaceChildren();
   for(const item of [...(viewLocks?info.locks:[]),...(draft?[draft]:[])]){
    const [x,y,w,h]=item.box,[left,top]=screen(x,y),b=el('div');
    Object.assign(b.style,{left:left+'px',top:top+'px',width:w*view.s+'px',height:h*view.s+'px'});
    b.append(el('b','',item.name));mask.append(b)
   }
  }
  requestAnimationFrame(showMasks)
 }
 const location=e=>{const b=draw.getBoundingClientRect();return world(clamp(e.clientX-b.left,0,W),clamp(e.clientY-b.top,0,H))};
 function stopDraw(){draft=drag=null;draw.hidden=true;stamp=''}
 draw.onpointerdown=e=>{if(e.button!==0)return;drag=location(e);draw.setPointerCapture(e.pointerId)};
 draw.onpointermove=e=>{
  if(!drag)return;
  const [x,y]=location(e),[x0,y0]=drag;
  let n=1;while(info.locks.some(l=>l.name==='保护区 '+n))n++;
  draft={name:'保护区 '+n,box:[Math.min(x,x0),Math.min(y,y0),Math.abs(x-x0),Math.abs(y-y0)]};stamp=''
 };
 draw.onpointerup=e=>{
  draw.onpointermove(e);
  if(draft&&Math.min(...draft.box.slice(2))*view.s>3)send({type:'lock',add:draft});
  stopDraw()
 };
 draw.onpointercancel=stopDraw;
 function escape(e){
  if(e.key==='Escape'&&(!draw.hidden||!panel.hidden)){
   e.stopImmediatePropagation();e.preventDefault();stopDraw();panel.hidden=true;header()
  }
 }
 window.addEventListener('keydown',escape,true);
 window.atlasSession={
  changed(label){
   if(stopped||doc.projectId!==pid)return;
   send({type:'edit',label,model:snapshot()})
  },
  detach(){
   tracking=false;stopped=true;window.removeEventListener('keydown',escape,true);
   for(const node of [trigger,mask,draw,panel,css])node.remove();
   delete window.atlasSession
  },
  next(){return stopped?null:queue[0]||null},
  pause(text){stopped=true;latest=text;panel.hidden=false;renderPanel()},
  acknowledge({seq,detail,message}){
   if(seq&&seq===queue[0]?.seq){
    const last=queue.shift();
    if(!queue.length&&last.type==='edit'&&!vertices.length){dirty=false;refresh()}
   }
   latest=message;info=detail;stamp='';renderPanel()
  },
  incoming({model,detail}){
   if(stopped||queue.length||gesture||vertices.length||epochUI.playing||document.querySelector('dialog[open]')||!draw.hidden)return false;
   const {pendingPath,comparison,...next}=checkDocument(model);
   if(next.projectId&&next.projectId!==pid)throw Error('文件已经换成另一张地图');
   next.projectId=pid;
   const title=detail.history[0]?.after===detail.revision?detail.history[0].label:'外部更新';
   past.push({...state(),title});while(past.length>prefs.undo)past.shift();
   future=[];doc=next;scope=reg(scope)?.rings.length?scope:'';
   clearEraSelection();dirty=false;refresh();requestPaint();
   this.acknowledge({detail,message:title});toast('已同步 · '+title);return true
  }
 };
 renderPanel();showMasks()
}
