// Desktop web smoke test and a simulated offline Android document provider.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const web=path.resolve(__dirname,'../web');
const url=process.argv[2]||pathToFileURL(path.join(web,'index.html')).href;
const output=path.resolve(__dirname,'output');
fs.mkdirSync(output,{recursive:true});
async function draw(p){
 const box=await p.locator('#hud').boundingBox();
 const [x,y]=[box.x+box.width/2,box.y+box.height/2];
 await p.mouse.move(x-70,y);await p.mouse.down();await p.mouse.move(x+60,y+28,{steps:12});await p.mouse.up();
 assert(await p.evaluate(()=>dirty&&doc.rings.length>0));
}
async function desktop(b){
 const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 p.on('request',req=>{if(req.method()!=='GET')errors.push(req.method())});
 p.on('response',res=>{if(res.status()>=400)errors.push(res.url())});
 p.setDefaultTimeout(12000);
 const response=await p.goto(url,{timeout:60000});await p.locator('#galleryQuick').click();
 if(url.startsWith('https:'))assert.equal(response.status(),200);
 if(await p.evaluate(()=>atlasDevice.web)){
  assert(await p.evaluate(()=>atlasDevice.touch));
  await p.locator('.padFile').click();
  await p.locator('.padAction').filter({hasText:'切换到桌面端界面'}).click();
  await p.locator('.toPad').waitFor()
 }
 assert(await p.evaluate(()=>!atlasDevice.touch&&document.querySelector('.brand img').naturalWidth===1024));
 await draw(p);
 await p.evaluate(()=>{window.showSaveFilePicker=undefined});
 async function download(fn){
  const waiting=p.waitForEvent('download');await fn();
  const d=await waiting;
  return fs.readFileSync(await d.path());
 }
 const data=await download(()=>p.locator('#save').click());
 const doc1=JSON.parse(data);
 assert.equal(doc1.format,'AtlasWorkshop/3');
 for(const kind of ['svg','png']){
  await p.keyboard.press('Control+e');
  await p.locator('#fields select').first().selectOption(kind);
  const image=await download(()=>p.locator('#accept').click());
  assert(kind==='png'?image.toString('ascii',1,4)==='PNG':image.toString().includes('<svg'));
  console.log(kind,image.length);
 }
 await p.reload({timeout:60000});
 await p.locator('#choose').setInputFiles({name:'demo.atlas',mimeType:'application/json',buffer:data});
 await p.waitForFunction(()=>doc.rings.length>0);
 assert.deepEqual(await p.evaluate(()=>doc.rings),doc1.rings);
 await p.screenshot({path:path.join(output,'web-desktop.png')});
 assert.deepEqual(errors,[]);
 console.log('PASS desktop',url,'saved, downloaded, reopened:',data.length);
}
async function android(b){
 const p=await b.newPage({offline:true,viewport:{width:412,height:900},hasTouch:true,isMobile:true});
 const origin='https://appassets.androidplatform.net';
 await p.route(origin+'/**',route=>{
  const file=new URL(route.request().url()).pathname;
  if(!/^\/(guide\/)?[\w.-]+$/.test(file))return route.abort();
  return route.fulfill({path:path.join(web,file)});
 });
 await p.addInitScript(()=>{
  window.AtlasFiles={
   setDirty(value){this.changed=value},
   begin(name,size){this.parts=[];this.size=size;this.name=name;return true},
   part(str){this.parts.push(atob(str));return str.length<=262144},
   finish(){this.done=true;return true},
   abort(){this.parts=[]}
  };
 });
 await p.goto(origin+'/index.html');await p.locator('#galleryQuick').click();
 assert(await p.evaluate(()=>atlasDevice.android&&atlasDevice.touch));
 await draw(p);
 await p.evaluate(()=>{doc.title='三角洲';$('save').click()});
 await p.waitForFunction(()=>AtlasFiles.done);
 assert.equal(await p.evaluate(()=>AtlasFiles.name),'三角洲.atlas');
 await p.evaluate(()=>{AtlasFiles.done=false;atlasWriteResult(false)});
 assert(await p.evaluate(()=>dirty));
 assert.equal(await p.evaluate(async()=>draftRead((await db()).transaction('versions').objectStore('versions').count())),0);
 await p.evaluate(()=>$('save').click());
 await p.waitForFunction(()=>AtlasFiles.done);
 await p.evaluate(()=>atlasWriteResult(true));
 await p.waitForFunction(()=>!dirty&&!AtlasFiles.changed,null,{timeout:5000});
 assert(await p.evaluate(()=>!dirty&&!AtlasFiles.changed));
 assert.deepEqual(await p.evaluate(async()=>{
  const versions=(await db()).transaction('versions').objectStore('versions');
  return (await draftRead(versions.getAll())).map(v=>[v.mode,v.title])
 }),[['saved','三角洲']]);
 const result=await p.evaluate(async()=>{
  AtlasFiles.done=false;
  const bytes=Uint8Array.from({length:480321},(_,i)=>i%251);
  const saving=androidSave(new Blob([bytes]),'三角洲.png');
  while(!AtlasFiles.done)await new Promise(r=>setTimeout(r,5));
  atlasWriteResult(true);
  const data=AtlasFiles.parts.join('');
  return [await saving,AtlasFiles.size,AtlasFiles.parts.length,data.length,bytes.every((v,i)=>v===data.charCodeAt(i))];
 });
 assert.deepEqual(result,[true,480321,3,480321,true]);
 console.log('PASS Android origin, cancel, save and byte-exact chunk transfer');
}
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{await android(b);await desktop(b)}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
