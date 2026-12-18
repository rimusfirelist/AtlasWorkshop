// Native WebView and Electron-like contexts use the same tablet editor as mobile.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const web=path.resolve(__dirname,'../web'),out=path.resolve(__dirname,'output');
fs.mkdirSync(out,{recursive:true});
async function run(b,mac){
 const p=await b.newPage({hasTouch:true,viewport:{width:1366,height:835}}),errors=[];
 p.setDefaultTimeout(5000);p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 await p.addInitScript(mac=>{
  const host=new EventTarget();host.postMessage=m=>{
   if(m.cmd==='save')window.saved=m.data;
   if(m.cmd==='backupExit')window.backupResult=m.ok
  };
  if(mac)window.atlasMac=host;
  else {window.chrome??={};Object.defineProperty(window.chrome,'webview',{value:host})}
 },mac);
 if(!mac)await p.route('https://workshop.invalid/**',r=>{
  const file=path.resolve(web,'.'+new URL(r.request().url()).pathname);
  return file.startsWith(web+path.sep)&&fs.existsSync(file)?r.fulfill({path:file}):r.abort()
 });
 const el=s=>p.locator(s),ev=fn=>p.evaluate(fn),click=s=>el(s).click(),key=k=>p.keyboard.press(k);
 const shot=name=>p.screenshot({path:path.join(out,'desktop-pad-'+name+'.png'),scale:'css'});
 await p.goto(mac?pathToFileURL(path.join(web,'index.html')).href:'https://workshop.invalid/index.html');
 await el('#galleryQuick').waitFor();
 assert(await ev(()=>atlasDevice.desktopHost&&!atlasDevice.touch&&!!host));
 await p.getByText('切换到触控布局',{exact:true}).click();
 await el('#galleryMore').waitFor();await p.reload();await el('#galleryQuick').waitFor();
 assert(await ev(()=>atlasDevice.touch&&!localStorage.getItem('atlas.web.interface')));
 await click('#galleryMore');await p.getByText('切换到桌面布局',{exact:true}).click();
 await click('[data-demo=coast]');await el('.toPad').waitFor();await click('.lessonHead button');
 const state=()=>ev(()=>[JSON.stringify(doc),view.x,view.y,view.s,past.length,dirty,workspaceName,JSON.stringify(saveProjectSpaces()),tool]);
 const before=await state();
 await click('.toPad');assert.deepEqual(await state(),before);
 await key('b');await p.keyboard.down('e');await p.waitForTimeout(300);
 assert.equal(await ev(()=>tool),'eraser');await p.keyboard.up('e');assert.equal(await ev(()=>tool),'land');
 await p.mouse.move(410,400);
 await key('F7');await el('.padBody #layerList').waitFor();
 for(const [width,height] of [[1366,835],[920,575],[810,540],[650,460],[1024,600]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(270);
  const [dockTop,railBottom,topEnd,railTop,panelEnd,topWidth]=await ev(()=>{
   const box=s=>document.querySelector(s).getBoundingClientRect();
   return [box('.padDock').top,box('.padRail').bottom,box('.padTop').bottom,box('.padRail').top,
    box('.padSheet').bottom,document.querySelector('.padTop').scrollWidth]
  });
  if(!mac)await shot(width);
  assert(await el('.padRail .padExtra[type=range]').isVisible());
  assert(await ev(()=>getComputedStyle(document.querySelector('.padStrip')).flexDirection==='row'));
  assert(dockTop>height*.72&&railBottom<=dockTop+1&&railTop>=topEnd-1&&topWidth<=width+1,
   JSON.stringify({width,height,dockTop,railBottom,topEnd,railTop,topWidth}));
  assert(Math.abs(panelEnd-.618*height)<1)
 }
 await key('F8');await el('.padBody #inspector').waitFor();await key('F8');assert(!await el('.padSheet').isVisible());
 await key('Tab');assert(!await el('.padDock').isVisible());await key('Escape');assert(await el('.padDock').isVisible());
 await click('.padFile');await key('Escape');assert(!await el('.padSheet').isVisible());
 await key('F7');await key('F5');await el('#brushSettings').waitFor();assert(!await el('.padSheet').isVisible());await key('Escape');
 await p.mouse.move(370,290);await p.mouse.down();await p.mouse.move(435,330,{steps:15});await p.mouse.up();
 assert(await ev(()=>dirty&&past.length===1));
 await key('Control+z');assert.equal(await ev(()=>past.length),0);await key('Control+Shift+z');
 assert.equal(await ev(()=>past.length),1);
 const cdp=await p.context().newCDPSession(p);
 const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],i)=>({id:i+1,x,y,force:.5}))});
 await touch('touchStart',[[330,350]]);await touch('touchMove',[[392,370]]);await touch('touchMove',[[422,385]]);await touch('touchEnd',[]);
 assert.equal(await ev(()=>past.length),2);
 const s=await ev(()=>view.s);
 await touch('touchStart',[[300,290],[510,290]]);await touch('touchMove',[[251,290],[552,290]]);await touch('touchEnd',[]);
 assert(await ev(()=>view.s)>s);assert.equal(await ev(()=>past.length),2);
 await key('Control+s');await p.waitForFunction(()=>JSON.parse(window.saved||'{}').title===doc.title);
 const current=await state();await click('.padFile');
 if(!mac){await p.waitForTimeout(230);await shot('menu')}
 await el('.padAction').filter({hasText:'切换到桌面布局'}).click();
 assert.deepEqual(await state(),current);
 await key('Control+k');await p.getByLabel('界面布局').selectOption('touch');await click('#cancel');assert(await el('.toPad').isVisible());
 await key('Control+k');await p.getByLabel('界面布局').selectOption('touch');await click('#accept');await el('.padDock').waitFor();
 assert.deepEqual(await state(),current);
 await click('.padHome');await click('#galleryMore');await p.getByText('切换到桌面布局',{exact:true}).click();
 await click('#galleryResume');
 await ev(()=>host.dispatchEvent(new MessageEvent('message',{data:{type:'saved',name:'file.atlas'}})));
 await p.waitForFunction(async()=>!!(await draftRead((await db()).transaction('versions').objectStore('versions').getAll())).find(v=>v.mode==='saved'));
 await p.reload();await el('#galleryQuick').waitFor();assert(await ev(()=>!atlasDevice.touch));
 await click('.galleryOpen');
 await ev(()=>change({title:'退出测试'}));
 if(mac)assert(await ev(()=>window.atlasBackupOnExit()));
 else{
  await ev(()=>host.dispatchEvent(new MessageEvent('message',{data:{type:'backupExit'}})));
  await p.waitForFunction(()=>window.backupResult===true)
 }
 assert.deepEqual(await ev(async()=>{
  const items=await draftRead((await db()).transaction('versions').objectStore('versions').getAll());
  return [items.filter(v=>v.mode==='saved').length,items.filter(v=>v.mode==='recovery').map(v=>v.title)]
 }),[1,['退出测试']]);
 assert.deepEqual(errors,[]);await p.close();console.log('PASS',mac?'mac bridge':'windows origin','tablet, touch, keyboard, mouse, layout, state, gallery, exit')
}
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{await run(b,false);await run(b,true)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
