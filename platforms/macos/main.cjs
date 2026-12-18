'use strict';
const {app,BrowserWindow,Menu,dialog,ipcMain,session,clipboard}=require('electron');
const {spawn}=require('node:child_process');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),{randomUUID}=require('node:crypto');
const editor=pathToFileURL(path.join(__dirname,'web','index.html')).href;
const entry=path.join(__dirname,'automation','atlas.mjs');
const node=['/opt/homebrew/bin/node','/usr/local/bin/node'].find(file=>fs.existsSync(file));
const collaboration=node&&fs.existsSync(entry);
const isProject=file=>typeof file==='string'&&path.isAbsolute(file)&&/\.(atlas|json)$/i.test(file);
app.setName('Atlas Workshop');
let win,dirty=false,saving=false,recent=[],pending,history;
function allowed(event){
 return win&&!win.isDestroyed()&&event.sender===win.webContents&&
  event.senderFrame===event.sender.mainFrame&&event.senderFrame?.url===editor;
}
function send(data){if(win&&!win.isDestroyed())win.webContents.send('atlas-reply',data)}
function list(){
 send({type:'recent',items:recent.map(({id,file,time})=>({id,name:path.basename(file),folder:path.dirname(file),time}))});
}
function store(items){
 const tmp=history+'.tmp';
 fs.writeFileSync(tmp,JSON.stringify(items),{mode:0o600});
 fs.renameSync(tmp,history);
 recent=items;
}
function remember(file){
 if(!isProject(file))return;
 try{store([{file,time:Date.now(),id:randomUUID()},...recent.filter(i=>i.file!==file)].slice(0,10))}
 catch{send({type:'error',text:'无法更新最近文件记录'})}
}
ipcMain.on('picked',(e,file)=>{if(allowed(e))remember(file)});
async function save(m){
 if(saving||typeof m.data!=='string'||typeof m.name!=='string'||!m.name.endsWith('.atlas'))return;
 saving=true;
 let tmp;
 try{
  const result=await dialog.showSaveDialog(win,{title:'保存工程',defaultPath:path.basename(m.name),
   filters:[{name:'Atlas Workshop',extensions:['atlas']}]});
  if(result.canceled)return;
  const file=result.filePath;
  if(!/\.atlas$/i.test(file))throw Error();
  tmp=path.join(path.dirname(file),'.atlas-'+randomUUID()+'.tmp');
  await fs.promises.writeFile(tmp,m.data,{flag:'wx',mode:0o600});
  await fs.promises.rename(tmp,file);
  tmp=null;remember(file);send({type:'saved',name:path.basename(file)});
 }catch{
  if(tmp)await fs.promises.unlink(tmp).catch(()=>{});
  send({type:'error',text:'工程写入失败，请检查保存位置与磁盘空间'})
 }finally{saving=false}
}
async function collaborate(action){
 if(!collaboration||!['readonly','config','live'].includes(action))return;
 const live=action==='live';
 const result=await dialog.showOpenDialog(win,live?{
  title:'选择要实时编辑的工程',properties:['openFile'],filters:[{name:'Atlas Workshop',extensions:['atlas']}]
 }:{title:'仅选择允许 AI 访问的地图目录',properties:['openDirectory']});
 const target=result.filePaths[0];
 if(result.canceled||!target||!path.isAbsolute(target))return;
 if(!live){
  const args=[entry,'mcp','--root',target];
  if(action==='readonly')args.push('--readonly');
  clipboard.writeText(JSON.stringify({mcpServers:{atlas:{command:node,args}}},null,2));
  send({type:'collaborationResult',text:action==='readonly'?'已复制只读 MCP 配置':'已复制读写 MCP 配置'});
 }else if(/\.atlas$/i.test(target)){
  const child=spawn(node,[entry,'live',target],{cwd:__dirname,stdio:'ignore'});
  child.on('error',()=>send({type:'error',text:'无法启动 Node.js'}));
  child.on('exit',code=>send({type:'collaborationResult',text:code===0?'协作窗口已关闭':'协作启动或写入失败，请检查工程、Node.js 版本和浏览器'}));
 }
}
ipcMain.on('atlas',async(e,m)=>{
 if(!allowed(e)||!m)return;
 try{
  switch(m.cmd){
   case 'ready': if(collaboration)send({type:'collaboration',version:require('./package.json').version});break;
   case 'collaboration': await collaborate(m.action);break;
   case 'dirty': dirty=m.value===true;break;
   case 'save': await save(m);break;
   case 'recentClear': store([]);list();break;
   case 'recentRemove': store(recent.filter(i=>i.id!==m.id));list();break;
   case 'recentList': list();break;
   case 'recentOpen': {
    const item=recent.find(i=>i.id===m.id);
    if(!item||typeof m.request!=='string')throw Error();
    const file=item.file;
    const stat=await fs.promises.stat(file);
    if(!stat.isFile()||stat.size>512*1024*1024)throw Error();
    const data=await fs.promises.readFile(file,'utf8');
    if(!allowed(e))return;
    pending={token:randomUUID(),file};
    send({type:'loaded',request:m.request,token:pending.token,data:data.replace(/^\uFEFF/,'')});break;
   }
   case 'projectOpened':
    if(pending&&pending.token===m.token){remember(pending.file);pending=null}
  }
 }catch{send({type:'error',text:'无法读取本机记录或工程，请重新选择文件'})}
});
function create(){
 dirty=false;pending=null;
 win=new BrowserWindow({width:1440,height:930,minWidth:960,minHeight:620,
  title:'Atlas Workshop',backgroundColor:'#171a20',show:false,
  webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,
   sandbox:true,contextIsolation:true,webviewTag:false,webSecurity:true}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',event=>event.preventDefault());
 win.once('ready-to-show',()=>win.show());
 let backingUp=false,approved=false;
 win.on('close',async event=>{
  if(approved)return;
  if(saving||backingUp){event.preventDefault();return}
  if(!dirty)return;
  event.preventDefault();
  if(dialog.showMessageBoxSync(win,{message:'将未保存的修改备份到「恢复的」后关闭？已保存作品不受影响。',
   buttons:['继续编辑','备份并关闭'],defaultId:0,cancelId:0,type:'question'})!==1)return;
  backingUp=true;
  try{approved=await win.webContents.executeJavaScript('window.atlasBackupOnExit()')===true}
  catch{approved=false}
  finally{backingUp=false}
  if(!win||win.isDestroyed())return;
  if(approved)win.close();
  else dialog.showMessageBoxSync(win,{message:'备份未完成，画布仍然打开。请先另存工程。',type:'warning'})
 });
 win.on('closed',()=>{win=null});
 win.loadURL(editor);
}
app.whenReady().then(()=>{
 history=path.join(app.getPath('userData'),'recent-files.json');
 try{recent=JSON.parse(fs.readFileSync(history,'utf8')).filter(i=>isProject(i.file)&&
  typeof i.id==='string'&&Number.isFinite(i.time)).slice(0,10)}catch{}
 const s=session.defaultSession;
 s.setPermissionRequestHandler((_,__,cb)=>cb(false));
 s.setPermissionCheckHandler(()=>false);
 s.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_,cb)=>cb({cancel:true}));
 s.on('will-download',(e,item,source)=>{
  const name=path.basename(item.getFilename());
  if(!win||source!==win.webContents||!item.getURL().startsWith('blob:')||!/\.(atlas|png|svg|json|geojson|csv|asc)$/i.test(name)){
   e.preventDefault();return;
  }
  item.setSaveDialogOptions({title:'导出地图',defaultPath:name});
  item.once('done',(_,state)=>{if(state==='interrupted')send({type:'error',text:'导出未完成，请重试'})});
 });
 const cmd=(label,id,accelerator)=>({label,accelerator,click:()=>win?.webContents.send('menu',id)});
 Menu.setApplicationMenu(Menu.buildFromTemplate([
  {role:'appMenu'},
  {label:'文件',submenu:[cmd('新建地图…','new','Cmd+N'),cmd('打开工程…','open','Cmd+O'),
   cmd('保存工程…','save','Cmd+S'),cmd('导出地图…','export','Cmd+E'),{type:'separator'},{role:'close'}]},
  {label:'编辑',submenu:[cmd('撤销','undo','Cmd+Z'),cmd('重做','redo','Shift+Cmd+Z'),
   {type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
  {label:'视图',submenu:[cmd('适合窗口','fit'),{role:'togglefullscreen'}]},
  {role:'windowMenu'},{label:'帮助',submenu:[cmd('使用说明','help')]}
 ]));
 create();
 app.on('activate',()=>{if(!win)create()});
});
app.on('window-all-closed',()=>app.quit());
