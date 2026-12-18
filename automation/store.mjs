import fs from 'node:fs';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';

const hash=data=>createHash('sha256').update(data).digest('hex');
const exists=p=>fs.lstatSync(p,{throwIfNoEntry:false});
const digest=/^[a-f0-9]{64}$/;
function directory(p,create){
 if(!exists(p)&&create)fs.mkdirSync(p,{mode:0o700});
 const stat=exists(p);
 if(stat&&(!stat.isDirectory()||stat.isSymbolicLink()||path.relative(p,fs.realpathSync.native(p))))throw Error('Unsafe directory');
 return !!stat
}
function file(p){
 const s=exists(p);
 if(!s)return false;
 if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||path.relative(p,fs.realpathSync.native(p)))throw Error('Links and non-regular files are not accepted');
 return true
}
function safe(name,ext){
 if(!ext.test(name)||/[\\/:*?"<>|\u0000-\u001f]/.test(name)||/^[. ]|^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.| )/i.test(name)||Buffer.byteLength(name)>240)
  throw Error('Use a simple file name with the correct extension inside the selected directory');
 return name
}
function writeNew(p,data){
 const fd=fs.openSync(p,'wx',0o600);
 try{fs.writeFileSync(fd,data);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
}
function replace(p,data,beforeRename){
 const tmp=path.join(path.dirname(p),'.atlas-'+randomUUID()+'.tmp');
 try{
  writeNew(tmp,data);beforeRename?.();fs.renameSync(tmp,p)
 }finally{if(exists(tmp))fs.unlinkSync(tmp)}
}
const parse=data=>JSON.parse(data.toString().replace(/^\uFEFF/,''));
export class Folder{
 constructor(root){
  this.root=fs.realpathSync.native(root);
  if(!directory(this.root,false))throw Error('Select an existing folder')
 }
 projects(){
  return fs.readdirSync(this.root).filter(n=>{
   try{return file(this.resolve(n))}catch{return false}
  }).sort()
 }
 resolve(n){return path.join(this.root,safe(n,/\.atlas$/i))}
 export(name,data){
  const p=path.join(this.root,safe(name,/\.(png|svg)$/i));
  writeNew(p,data)
 }
 project(n){return new Project(this,n)}
}
class Project{
 constructor(folder,name){
  this.path=folder.resolve(name);
  this.base=path.join(folder.root,'.atlas-history');
  this.dir=path.join(this.base,hash(process.platform==='win32'?name.toLowerCase():name));
 }
 historyDir(create=false){return directory(this.base,create)&&directory(this.dir,create)}
 read(){
  if(!file(this.path))throw Error('Project not found');
  const bytes=fs.readFileSync(this.path);
  return {bytes,revision:hash(bytes),model:parse(bytes)}
 }
 meta(){
  if(!this.historyDir())return {locks:[],entries:[]};
  const p=path.join(this.dir,'index.json');
  const meta=file(p)?parse(fs.readFileSync(p)):{locks:[],entries:[]};
  // A crash between the project rename and the index update is recoverable.
  if(meta.pending&&file(this.path)&&hash(fs.readFileSync(this.path))===meta.pending.after)meta.entries.unshift(meta.pending);
  delete meta.pending;
  return meta
 }
 readSnapshot(key){
  if(!digest.test(key))throw Error('Invalid snapshot id');
  const p=path.join(this.dir,key+'.atlas');
  if(!file(p))throw Error('Snapshot missing');
  const bytes=fs.readFileSync(p);
  if(hash(bytes)!==key)throw Error('Snapshot checksum mismatch');
  return bytes
 }
 target(meta,current,target){
  const {entries}=meta;
  if(!target){
   let i=0;
   // Consecutive undo requests walk back through the original edits.
   while(entries[i]?.kind==='undo')i++;
   const prev=entries.find((e,j)=>j>=i&&e.after===current&&e.before);
   if(!prev)throw Error('No matching edit to undo. Inspect history before restoring.');
   target=prev.before
  }
  if(!entries.some(e=>e.after===target||e.before===target))throw Error('Revision not in project history');
  return this.readSnapshot(target)
 }
 async exclusive(fn){
  this.historyDir(true);
  const p=path.join(this.dir,'writing.lock');
  try{writeNew(p,JSON.stringify({pid:process.pid,time:new Date().toISOString()}))}
  catch(e){if(e.code==='EEXIST')throw Error('Project busy. Retry after the other writer finishes.');throw e}
  try{return await fn(this.meta())}finally{fs.unlinkSync(p)}
 }
 protect(meta,{add,remove}){
  const i=meta.locks.findIndex(l=>l.name===(add?.name??remove));
  if(add){
   if(i>=0)throw Error('Protection name already used');
   meta.locks.push(add)
  }else{
   if(i<0)throw Error('Unknown protection');
   meta.locks.splice(i,1)
  }
  replace(path.join(this.dir,'index.json'),JSON.stringify(meta));
  return {locks:meta.locks}
 }
 commit(meta,old,bytes,label,kind){
  const before=old?.revision??null,after=hash(bytes);
  if(before===after)throw Error('No changes to commit');
  const check=()=>{
   if(before===null?exists(this.path):!file(this.path)||hash(fs.readFileSync(this.path))!==before)
    throw Error('Project changed on disk. Re-read before editing.')
  };
  check();
  for(const [key,data] of [[before,old?.bytes],[after,bytes]]){
   if(!key)continue;
   const p=path.join(this.dir,key+'.atlas');
   if(file(p))this.readSnapshot(key);else writeNew(p,data)
  }
  const entry={at:new Date().toISOString(),kind,label,before,after};
  const index=path.join(this.dir,'index.json');
  replace(index,JSON.stringify({...meta,pending:entry}));
  if(before===null){
   const tmp=path.join(path.dirname(this.path),'.atlas-'+randomUUID()+'.tmp');
   try{
    writeNew(tmp,bytes);
    // Publish a complete new file with an atomic no-overwrite operation.
    fs.linkSync(tmp,this.path)
   }finally{if(exists(tmp))fs.unlinkSync(tmp)}
  }else replace(this.path,bytes,check);
  meta.entries.unshift(entry);
  replace(index,JSON.stringify(meta));
  return {revision:after,previous:before,label}
 }
}
export const encode=model=>Buffer.from(JSON.stringify(model));
