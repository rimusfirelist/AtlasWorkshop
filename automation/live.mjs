import path from 'node:path';
import {statSync,copyFileSync,constants} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {Atlas,editor,version,message,url} from './runtime.mjs';
import {encode} from './store.mjs';
import {attachSession} from './live-ui.mjs';

function info(meta,revision){
 const history=meta.entries.slice(0,20);
 if(history.length&&history.length===meta.entries.length&&history.at(-1).before)
  history.push({at:history.at(-1).at,label:'首次修改前',after:history.at(-1).before});
 return {revision,history,total:meta.entries.length,locks:meta.locks}
}
function stamp(file){
 const s=statSync(file,{bigint:true,throwIfNoEntry:false});
 return s?[s.ino,s.size,s.mtimeNs].join('-'):''
}
export async function connect(file,headless=false){
 const root=path.dirname(file),name=path.basename(file);
 const atlas=new Atlas(root),p=atlas.folder.project(name);
 const marker=path.join(p.dir,'index.json');
 let last=stamp(file),index=stamp(marker);
 const {model,revision:base}=p.read();
 let revision=base;
 const {browser,page}=await editor(headless);
 const close=async()=>{await atlas.close();await browser.close()};
 const acknowledge=(seq,label)=>page.evaluate(data=>window.atlasSession?.acknowledge(data),
  {seq,detail:info(p.meta(),revision),message:label});
 try{
  page.on('download',async d=>{
   try{
    const filename=path.basename(d.suggestedFilename());
    if(!/^[^\\/:*?"<>|\u0000-\u001f]+\.(atlas|svg|png|csv|json|geojson|asc)$/i.test(filename))throw Error('Unsupported export');
    const dest=path.join(root,Date.now()+'-'+filename);
    copyFileSync(await d.path(),dest,constants.COPYFILE_EXCL);
    await page.evaluate(n=>toast('已导出到工程目录 · '+n,6000),path.basename(dest))
   }catch{if(!page.isClosed())await page.evaluate(()=>toast('导出失败，请另存到新文件'))}
  });
  await page.evaluate(attachSession,{model,info:info(p.meta(),revision),version})
 }catch(e){await close();throw e}
 async function tick(){
  if(page.url()!==url)return false;
  const item=await page.evaluate(()=>window.atlasSession?window.atlasSession.next():false);
  if(item===false)return false;
  if(item){
   const {seq,type}=item;
   if(type==='edit'){
    const label='手绘 · '+item.label;
    const result=await p.exclusive(meta=>{
     const old=p.read();
     if(old.revision!==revision)throw Error('磁盘与画布同时发生了修改。已停止写入，请将当前画布另存为新文件。');
     const bytes=encode(item.model);
     if(bytes.equals(old.bytes))return old;
     return p.commit(meta,old,bytes,label,'manual')
    });
    revision=result.revision;
    await acknowledge(seq,label)
   }else if(type==='lock'||type==='unlock'){
    await atlas.run('protect',{file:name,...(type==='lock'?{add:item.add}:{remove:item.name})});
    await acknowledge(seq,type==='lock'?'已保护 · '+item.add.name:'已解除 · '+item.name)
   }else if(type==='restore'){
    try{
     await atlas.run('restore',{file:name,revision,target:item.target});
     await acknowledge(seq,'快照已还原')
    }catch(e){await acknowledge(seq,message(e))}
   }
   return true
  }
  const current=stamp(file),metaStamp=stamp(marker);
  if(current!==last||metaStamp!==index){
   const meta=p.meta(),next=p.read();
   if(next.revision!==revision){
    const applied=await page.evaluate(data=>window.atlasSession?.incoming(data),
     {model:next.model,detail:info(meta,next.revision)});
    if(!applied)return false;
    revision=next.revision
   }else if(metaStamp!==index)await acknowledge(0,meta.entries[0]?.label||'已同步');
   last=current;index=metaStamp
  }
  return false
 }
 return {browser,page,tick,close}
}
export async function live(file){
 const {browser,page,tick,close}=await connect(file);
 console.error('Atlas Workshop · '+version+' · 本地协作已连接。完成的编辑将写入当前文件。');
 try{
  while(browser.isConnected()&&!page.isClosed()){
   try{if(!await tick())await sleep(300)}
   catch(e){
    if(!page.isClosed()){
     console.error(message(e));
     await page.evaluate(text=>window.atlasSession?.pause(text),message(e));
     await page.waitForEvent('close',{timeout:0})
    }
    break
   }
  }
 }finally{await close()}
}
