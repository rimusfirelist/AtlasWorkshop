// Simulate a public host locally by default. Optional: pass the deployed site URL.
const {chromium,webkit,devices}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const url=process.argv[2]||'https://atlas.test/';
const web=path.resolve(__dirname,'../web'),out=path.resolve(__dirname,'output');
fs.mkdirSync(out,{recursive:true});
async function run(engine,options,name){
 const b=await engine.launch({headless:true,...(engine===chromium?{channel:process.env.BROWSER_CHANNEL||'msedge'}:{})});
 try{
  const p=await b.newPage({...options,acceptDownloads:true}),errors=[];
  p.on('pageerror',e=>{console.error(name,e.message);errors.push(e.message)});
  if(!process.argv[2])await p.route(url+'**',r=>{
   let file=new URL(r.request().url()).pathname.slice(1)||'index.html';
   return fs.existsSync(path.join(web,file))?r.fulfill({path:path.join(web,file)}):r.abort();
  });
  p.setDefaultTimeout(engine===webkit?24000:7500);
  await p.goto(url,{timeout:50000});await p.locator('#galleryQuick').click();
  const check=fn=>p.evaluate(fn),tap=sel=>options.hasTouch?p.locator(sel).tap():p.locator(sel).click();
  const shot=key=>p.screenshot({path:path.join(out,name+'-'+key+'.png'),scale:'css'});
  assert(await check(()=>atlasDevice.touch&&atlasDevice.web&&!!window.atlasTouch),'Web must default to touch');
  if(engine===webkit)assert(await check(()=>!$('choose').hasAttribute('accept')));
  const sizes=name==='ipad'?[[1194,834],[834,1194],[510,834]]:name==='iphone'?[[390,844],[844,390]]:name==='android-hd'?[[1280,800],[800,1280],[1024,599],[1024,601],[1024,600]]:[[1440,900]];
  await tap('.padFile');await p.locator('.padAction').filter({hasText:'示例工程'}).click();
  await tap('[data-example=coast]');await tap('.lessonHead button');
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height});await p.waitForFunction(x=>W===x,width);
   await tap('.padRail [data-pad=fit]');await tap('.padTop [data-pad=pile]');
   await p.locator('.padTabs button').filter({hasText:'图层'}).click();
   const wide=(width>=700&&height>=600)||(width>=960&&height>=540);
   await p.waitForFunction(()=>W===innerWidth&&!document.querySelector('.padSheet').getAnimations().length);
   assert.equal(await p.locator('.padVeil').isVisible(),false);
   const rect=await p.locator('.padSheet').boundingBox();
   assert(rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1);
   {
    const a=await p.locator('#hud').boundingBox();
    assert.equal(a.width,width);
    const dock=await p.locator('.padDock').boundingBox();
    assert(dock.height<96||dock.width<80,'Dock must leave the middle of the canvas accessible');
    if(wide)assert(dock.height<96&&dock.y>height*.72,'Tablet must have a horizontal dock');
    assert(Math.abs(rect.y+rect.height-height*.618)<1);
    const btn=await p.locator('.padTop [data-pad=pile]').boundingBox();
    const tip=await check(()=>{const n=$('padPopover');return n.getBoundingClientRect().right-parseFloat(getComputedStyle(n,'::before').right)-8});
    assert(Math.abs(tip-btn.x-btn.width/2)<2);
    const layers=p.locator('#layerList');
    const [pos,overflow]=await layers.evaluate(n=>{n.scrollTop=100;return [n.scrollTop,n.scrollHeight-n.clientHeight]});
    assert.equal(pos,Math.min(100,overflow));
    if(height<=900)assert(pos>0,'The full layer list must scroll inside short popovers');
    await tap('.padTop [data-pad=pile]');await p.locator('.padSheet').waitFor({state:'hidden'});
    await tap('.padTop [data-pad=pile]');
    await p.waitForFunction(()=>!document.querySelector('.padSheet').getAnimations().length);
    assert.equal(await layers.evaluate(n=>n.scrollTop),pos);
    await layers.evaluate(n=>n.scrollTop=0);
   }
   const key=width===1024&&height!==600?width+'x'+height:String(width);
   await shot(key+'-layers');await tap('.padSheet [data-pad=closePad]');
   await p.waitForFunction(()=>W===innerWidth);await tap('.padRail [data-pad=fit]');
   await shot(key);
  }
  await check(()=>{chooseTool('land')});
  const a=await p.locator('#hud').boundingBox();
  await p.mouse.move(a.width*.37,a.height*.4);await p.mouse.down();
  await p.mouse.move(a.width*.58,a.height*.46,{steps:10});await p.mouse.up();
  const state=()=>check(()=>[JSON.stringify(doc),dirty,past.length,view.x,view.y,view.s]);
  const before=await state();assert(before[1]&&before[2]>0);
  await tap('.padFile');await p.locator('.padAction').filter({hasText:'切换到桌面端界面'}).click();
  await p.locator('.toPad').waitFor();assert.deepEqual(await state(),before);
  await tap('.toPad');assert.deepEqual(await state(),before);
  await tap('.padRail [data-pad=undo]');assert.equal((await state())[2],before[2]-1);
  await tap('.padRail [data-pad=redo]');assert.equal((await state())[0],before[0]);
  if(name==='desktop'){
   await p.keyboard.press('Control+k');await p.getByLabel('网页界面').selectOption('desktop');await tap('#accept');
   await p.locator('.toPad').waitFor();await p.reload({timeout:50000});await p.locator('#galleryQuick').click();await p.locator('.toPad').waitFor();
   await tap('.toPad');await p.reload({timeout:50000});assert(await check(()=>atlasDevice.touch));
  }
  if(name==='iphone'){
   await check(()=>{
    const create=URL.createObjectURL.bind(URL);
    URL.createObjectURL=blob=>{const src=create(blob);window.exported={src,blob};return src}
   });
   const result=p.waitForEvent('download');
   await tap('.padFile');await p.locator('.padAction').filter({hasText:'保存工程'}).click();
   const d=await result;assert(d.suggestedFilename().endsWith('.atlas'));
   let buffer;
   const failure=await d.failure();
   if(!failure)buffer=fs.readFileSync(await d.path());
   else{
    // WebKit for Windows can cancel even a plain two-byte Blob download.
    // Still check the browser-generated payload and make the OS limitation explicit.
    assert.equal(failure,'Load request cancelled');
    console.warn('WebKit download not written by host:',failure);
    assert.equal(await check(()=>window.exported.src),d.url());
    buffer=Buffer.from(await check(()=>window.exported.blob.text()));
   }
   assert.equal(JSON.parse(buffer).format,'AtlasWorkshop/3');
   await p.reload({timeout:50000});await p.locator('#choose').setInputFiles({name:'demo.atlas',mimeType:'application/json',buffer});
   await p.waitForFunction(()=>doc.lesson?.key==='coast');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',name,sizes);
 }finally{await b.close()}
}
(async()=>{
 for(const [engine,options,name] of [
  [chromium,{viewport:{width:1440,height:900}},'desktop'],
  [chromium,{viewport:{width:1280,height:800},deviceScaleFactor:2,hasTouch:true,isMobile:true},'android-hd'],
  [webkit,{...devices['iPad Pro 11 landscape']},'ipad'],
  [webkit,{...devices['iPhone 13']},'iphone']
 ]){
  if(process.argv[3]&&process.argv[3]!==name)continue;
  try{await run(engine,options,name)}catch(err){console.error(name,err);process.exitCode=1}
 }
})();
