import {chromium} from 'playwright-core';
import {existsSync,readFileSync} from 'node:fs';
import {installBridge} from './editor.mjs';
import {Folder,encode} from './store.mjs';
import {parse,writes} from './spec.mjs';

export const version=JSON.parse(readFileSync(new URL('./package.json',import.meta.url))).version;
export const url=new URL('../web/index.html',import.meta.url).href;
export const message=e=>e.message.split('\n    at ')[0].replace(/^page.evaluate: (Error: )?/,'');
export async function editor(headless=true){
 const macChrome=process.platform==='darwin'&&existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
 const channel=process.env.ATLAS_BROWSER??(process.platform==='win32'?'msedge':macChrome?'chrome':'chromium');
 const browser=await chromium.launch({headless,...(channel==='chromium'?{}:{channel})});
 try{
  const page=await browser.newPage({viewport:headless?{width:1440,height:920}:null,offline:true,acceptDownloads:!headless});
  await page.goto(url);
  await page.evaluate(installBridge);
  return {page,browser}
 }catch(e){await browser.close();throw e}
}
export class Atlas{
 constructor(root,readonly=false){
  this.folder=new Folder(root);
  this.readonly=readonly
 }
 async engine(payload){
  this.instance??=editor().catch(e=>{this.instance=null;throw e});
  const {page}=await this.instance;
  if(page.url()!==url)throw Error('Editor navigated away from its local page');
  return page.evaluate(request=>window.atlasRun(request),payload)
 }
 async close(){if(this.instance)await (await this.instance).browser.close()}
 async run(method,input){
  const a=parse(method,input);
  if(this.readonly&&(writes.has(method)||method==='protect'||a.output))throw Error('Read-only session');
  if(method==='projects')return {files:this.folder.projects()};
  const p=this.folder.project(a.file);
  const execute=async meta=>{
   if(method==='create'){
    if(a.example&&(a.width||a.height||a.km))throw Error('Lesson maps have fixed bounds and scale');
    const {model}=await this.engine({method,a});
    return p.commit(meta,null,encode(model),'创建 · '+model.title,'create')
   }
   const old=p.read(),{revision,model}=old,{locks}=meta;
   if(a.revision&&a.revision!==revision)throw Error('Revision conflict. Inspect the project again.');
   if(method==='history')return {revision,total:meta.entries.length,entries:meta.entries.slice(a.offset??0,(a.offset??0)+(a.limit??50))};
   if(method==='protect')return p.protect(meta,a);
   if(method==='restore'){
    const bytes=p.target(meta,revision,a.target);
    const restored=JSON.parse(bytes.toString().replace(/^\uFEFF/,''));
    await this.engine({method,a,model,locks,restored});
    return p.commit(meta,old,bytes,a.target?'还原历史快照':'撤销上次提交',a.target?'restore':'undo')
   }
   const result=await this.engine({method,a,model,locks});
   if(method==='apply'){
    const {model:next,...details}=result;
    return {...p.commit(meta,old,encode(next),a.label,'apply'),...details}
   }
   if(method==='render'&&a.output){
    const svg=/\.svg$/i.test(a.output);
    this.folder.export(a.output,svg?result.image:Buffer.from(result.image,'base64'));
    return {revision,output:a.output}
   }
   return {revision,...(method==='inspect'?{locks}:{}),...result}
  };
  return writes.has(method)||method==='protect'?p.exclusive(execute):execute(p.meta())
 }
}
