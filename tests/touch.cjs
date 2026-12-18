// Real Chromium touch events, no personal documents or external requests.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const web=path.resolve(__dirname,'../web'),out=path.resolve(__dirname,'output');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const page=await b.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:1,viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));page.setDefaultTimeout(4000);
  const p=page,cdp=await p.context().newCDPSession(p);
  const url=process.argv[2]||pathToFileURL(path.join(web,'index.html')).href+'?touch=1';
  await p.goto(url,{waitUntil:'load',timeout:45000});await p.locator('#galleryQuick').click();
  const check=fn=>p.evaluate(fn),tap=sel=>p.locator(sel).tap(),shot=name=>p.screenshot({path:path.join(out,name+'.png')});
  const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],n)=>({x,y,id:n+1,radiusX:3,radiusY:3,force:.6}))});
  const start=(...pts)=>touch('touchStart',pts),move=(...pts)=>touch('touchMove',pts),end=()=>touch('touchEnd',[]);
  assert(await check(()=>!!window.atlasTouch&&W>0&&H>0&&tool==='land'));
  await start([90,420]);await move([154,395]);await move([243,405]);await end();
  assert(await check(()=>doc.rings.length>0&&past.length===1&&dirty));
  await start([120,360],[218,450]);await end();assert(await check(()=>!doc.rings.length));
  await start([120,360],[218,450],[249,350]);await end();assert(await check(()=>doc.rings.length>0));
  const before=await check(()=>[view.s,view.x,past.length,JSON.stringify(doc.rings)]);
  await start([122,394],[220,415]);await move([90,360],[280,438]);await end();
  const after=await check(()=>[view.s,view.x,past.length,JSON.stringify(doc.rings)]);
  assert(after[0]>before[0]&&after[1]!==before[1]);assert.deepEqual(after.slice(2),before.slice(2));
  await tap('.padRail [data-pad=fit]');
  await tap('.padStrip [data-pad=river]');await start([124,410]);await move([140,430]);await move([190,433]);await end();
  assert(await check(()=>doc.features.some(f=>f.type==='river')));
  await tap('.padTop [data-pad=eraser]');assert(await check(()=>tool==='eraser'&&eraseTarget==='river'));
  await tap('.padDock [data-pad=adjust]');assert(await p.locator('#brushSettings').isVisible());
  await p.locator('#brushSettings .brushRow button').first().tap();
  await tap('.padTop [data-pad=pile]');await p.getByText('图层',{exact:true}).filter({visible:true}).first().tap();
  assert(await p.locator('.padBody #layerList').isVisible());await shot('mobile-layers');
  await tap('.padSheet [data-pad=closePad]');
  await tap('.padDock [data-pad=cards]');await shot('tool-grid');await p.locator('.padTools button').filter({hasText:'道路'}).tap();
  assert(await check(()=>drawPreset==='road'&&freeVector()));
  await start([157,348]);await move([161,378]);await move([230,400]);await end();
  assert(await check(()=>doc.features.some(f=>f.type==='vector')));
  await tap('.padFile');
  async function download(label,trigger){
   const result=p.waitForEvent('download',{timeout:8000});
   await trigger();const d=await result;assert(d.suggestedFilename().endsWith(label));return fs.readFileSync(await d.path())
  }
  await check(()=>{window.showSaveFilePicker=undefined});
  const data=await download('.atlas',()=>p.locator('.padAction').filter({hasText:'保存工程'}).tap());
  assert(JSON.parse(data).rings.length>0);
  await tap('.padFile');await p.locator('.padAction').filter({hasText:'导出地图'}).tap();
  const svg=await download('.svg',()=>tap('#accept'));assert(svg.toString().includes('<svg'));
  await tap('.padFile');await p.locator('.padAction').filter({hasText:'导出地图'}).tap();
  await p.locator('#fields select').first().selectOption('png');
  const png=await download('.png',()=>tap('#accept'));assert.equal(png.toString('ascii',1,4),'PNG');
  await p.reload({timeout:45000});await p.locator('#choose').setInputFiles({name:'练习.atlas',mimeType:'application/json',buffer:data});
  await p.waitForFunction(()=>doc.features.some(f=>f.type==='river'));
  await tap('.padFile');await p.locator('.padAction').filter({hasText:'示例工程'}).tap();await tap('[data-example=coast]');
  assert(await check(()=>doc.lesson.key==='coast'));await tap('.lessonHead button');await shot('phone-portrait');
  const state=await check(()=>[JSON.stringify(doc),view.x,view.y,view.s]);
  for(const [width,height,name] of [[844,390,'phone-landscape'],[768,1024,'tablet-portrait'],[1194,834,'tablet-landscape'],[320,568,'phone-small']]){
   await p.setViewportSize({width,height});
   await p.waitForFunction(w=>W===w,width);await p.waitForTimeout(200);
   assert.deepEqual(await check(()=>[JSON.stringify(doc),view.x,view.y,view.s]),state);
   assert(await check(()=>[...document.querySelectorAll('.padTop button,.padRail button,.padDock>button')].every(el=>{
    const r=el.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0
   })));
   await shot(name)
  }
  assert.deepEqual(errors,[]);
  console.log('PASS touch painting, 2/3-finger undo/redo, pinch/pan, eraser, layers, roads, .atlas round-trip, SVG/PNG and 5 screen layouts')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
