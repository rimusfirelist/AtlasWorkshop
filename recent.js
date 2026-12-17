'use strict';
// File history is local to this computer/browser. Never put a file handle, host
// token or path into a project, a workspace preset or an automatic draft.
const recentFiles=(()=>{
 let dialog,render,pending,work=Promise.resolve();
 function browserStore(change){
  // Separate storage so existing draft databases and older editors remain usable.
  const task=work.then(async()=>{
   const request=indexedDB.open('atlas-recent',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('files');
   const base=await draftRead(request);
   try{
    const items=await draftRead(base.transaction('files').objectStore('files').get('list'))||[];
    if(!change)return items;
    const next=await change(items);
    await new Promise((done,fail)=>{
     const tx=base.transaction('files','readwrite');
     tx.oncomplete=done;tx.onabort=()=>fail(tx.error);
     tx.objectStore('files').put(next,'list')
    });
    return next
   }finally{base.close()}
  });
  work=task.catch(()=>{});
  return task
 }
 function remember(file,handle){
  if(host){
   try{host.postMessageWithAdditionalObjects({cmd:'projectOpened'},[file])}
   catch{toast('当前 WebView2 无法记录此文件的位置')}
   return
  }
  browserStore(async items=>{
   const next=[{id:id(),name:file.name,time:Date.now(),handle}];
   for(const item of items){
    if(item.name===file.name){
     if(!handle&&!item.handle)continue;
     if(handle&&item.handle&&await item.handle.isSameEntry(handle))continue
    }
    next.push(item)
   }
   return next.slice(0,10)
  }).catch(()=>toast('无法在此浏览器中保留最近文件记录'))
 }
 async function choose(){
  if(host||atlasDevice.android||!window.showOpenFilePicker)return $('choose').click();
  try{
   const [handle]=await window.showOpenFilePicker({types:[{description:'地图工程',accept:{'application/json':['.atlas','.json']}}]});
   await fromHandle(handle)
  }catch(err){if(err.name!=='AbortError')$('choose').click()}
 }
 async function fromHandle(handle){
  const revision=nextSave;
  try{
   if(handle.requestPermission&&await handle.requestPermission({mode:'read'})!=='granted')throw Error();
   const file=await handle.getFile();
   await openFile(file,handle,revision)
  }catch{toast('无法读取原文件，请用「打开工程」重新选择')}
 }
 function reopen(item){
  dialog.close();
  guard(()=>{
   if(host){
    pending={request:id(),revision:nextSave};
    host.postMessage({cmd:'recentOpen',id:item.id,request:pending.request})
   }else if(item.handle)fromHandle(item.handle);
   else{toast('请重新选择 '+item.name);$('choose').click()}
  })
 }
 function loaded(m){
  if(m.request){
   if(m.request!==pending?.request)return;
   const revision=pending.revision;pending=null;
   if(revision!==nextSave||gesture)return toast('读取期间画布已变化，请重新打开')
  }else if(dirty)return toast('画布已修改，已取消自动打开');
  try{
   loadProject(JSON.parse(m.data));
   if(m.paintWorkspace===true)loadWorkspace('paint');
   if(m.token)host.postMessage({cmd:'projectOpened',token:m.token});
   if(m.request)toast('打开 · '+doc.title)
  }catch(err){toast('无法打开此文件 · '+err.message)}
 }
 function refreshList(cmd='recentList',key){
  if(host)return host.postMessage({cmd,id:key});
  const edit=cmd==='recentClear'?()=>[]:cmd==='recentRemove'?items=>items.filter(x=>x.id!==key):null;
  browserStore(edit).then(receive).catch(()=>error('浏览器无法访问本机文件记录。'))
 }
 function receive(items){if(dialog?.open)render(items)}
 function error(text){if(dialog?.open){render([],text);return true}return false}
 function show(){
  if(dialog?.open)return;
  const d=dialog=lessonDialog('打开最近文件','recentWindow'),list=el('div','recentList'),foot=el('div','recentFoot');
  d.append(list,foot);
  const clear=button(foot,'清空记录…',()=>{
   modal('清空最近文件',a=>{
    note(a,'仅清空此处的文件记录，磁盘上的地图和自动草稿都会保留。');
    return()=>refreshList('recentClear')
   },'清空记录')
  });
  clear.disabled=true;
  button(foot,'打开其他工程…',()=>{d.close();$('open').click()},'action');
  render=(items,message)=>{
   list.replaceChildren();clear.disabled=!items.length;
   if(!items.length)list.append(el('p','',message||'还没有最近文件。打开或保存工程后，最近的 10 份记录会出现在这里。'));
   for(const item of items){
    const row=el('div','recentRow');list.append(row);
    const pick=button(row,'',()=>reopen(item),'recentPick');
    const name=el('strong','',item.name);
    const folder=el('span','',item.folder||(item.handle?'本机文件':'浏览器需要重新选择原文件'));
    const time=new Date(item.time);
    const stamp=el('time','',time.toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}));
    stamp.title=time.toLocaleString();stamp.dateTime=time.toISOString();
    pick.append(name,folder,stamp);
    pick.title=item.folder?item.folder+(item.folder.endsWith('\\')?'':'\\')+item.name:item.name;
    const remove=button(row,'移除',()=>refreshList('recentRemove',item.id),'recentRemove');
    remove.title='只移除这条记录，保留原文件';remove.setAttribute('aria-label','移除 '+item.name+' 的记录')
   }
  };
  render([],'正在读取最近文件…');d.showModal();refreshList()
 }
 return {show,choose,remember,receive,error,loaded}
})();
