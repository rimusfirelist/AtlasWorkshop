// Offline fixtures only. A blank context must always land in the library.
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../web/index.html')).href;
const out=path.resolve(__dirname,'output');
fs.mkdirSync(out,{recursive:true});
async function test(engine,mode,options){
 const b=await engine.launch(engine===chromium?{channel:process.env.BROWSER_CHANNEL||'msedge'}:{});
 try{
  const touch=mode!=='desktop',p=await b.newPage({...options,offline:engine===chromium}),errors=[];
  if(engine===webkit)await p.route('https://atlas.test/**',route=>{
   const base=path.resolve(__dirname,'../web'),file=path.resolve(base,'.'+new URL(route.request().url()).pathname);
   return file.startsWith(base+path.sep)?route.fulfill({path:file}):route.abort()
  });
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.setDefaultTimeout(6500);
  const l=s=>p.locator(s),click=s=>touch?l(s).tap():l(s).click();
  const action=(s,name)=>l(s).getByRole('button',{name,exact:true}).click();
  const home=async()=>{await click(touch?'.padHome':'.homeKey');await l('#galleryQuick').waitFor()};
  const count=n=>p.waitForFunction(n=>document.querySelectorAll('.galleryCard').length===n,n);
  const shot=async id=>{
   await p.waitForTimeout(350);
   assert(await p.evaluate(()=>$('gallery').scrollWidth<=innerWidth+1&&$('gallery').getBoundingClientRect().height<=innerHeight+1));
   await p.screenshot({path:path.join(out,'gallery-'+mode+'-'+id+'.png'),scale:'css'})
  };
  await p.goto(engine===webkit?'https://atlas.test/index.html':url+(touch?'?touch=1':''));
  await l('#galleryQuick').waitFor();await p.keyboard.press('Escape');
  assert(await l('#gallery').isVisible());assert.equal(await l('.galleryDemo').count(),5);
  await shot('start');
  await click('#galleryNew');await l('#fields input').first().fill('群岛图稿');await click('#accept');
  assert(await p.evaluate(()=>!$('gallery').open&&doc.title==='群岛图稿'));
  await p.evaluate(()=>change({title:'群岛草稿'},'编辑'));
  await home();await count(0);
  await action('#galleryFilters','恢复的');await count(1);await shot('recovery');
  await click('.galleryOpen');assert(await p.evaluate(()=>!$('gallery').open&&past.length>0));
  await home();await action('#galleryFilters','恢复的');await count(1);
  assert.equal(await p.evaluate(async()=>draftRead((await db()).transaction('versions').objectStore('versions').count())),1);
  await p.reload();await action('#galleryFilters','恢复的');await l('.galleryOpen').waitFor();await click('.galleryOpen');
  await p.waitForFunction(()=>!$('gallery').open&&doc.title==='群岛草稿');
  await home();await count(0);
  if(touch){await click('#galleryMore');await action('.galleryOptions','保存到作品库')}else await click('#gallerySave');
  await count(1);await action('#galleryFilters','恢复的');await count(0);
  await action('#galleryFilters','全部作品');await click('.galleryDots');await action('.galleryOptions','重命名');
  await l('#fields input').fill('群岛初稿');await click('#accept');
  await l('[aria-label="管理 群岛初稿"]').waitFor();
  await click('#galleryResume');assert(await p.evaluate(()=>doc.title==='群岛初稿'));
  await home();await click('.galleryDots');await action('.galleryOptions','复制副本');await count(2);
  assert.equal(new Set(await l('.galleryCard').evaluateAll(a=>a.map(c=>c.dataset.project))).size,2);
  await click('#gallerySelect');await action('#galleryBatch','全选');await action('#galleryBatch','分组');
  await l('#fields input').fill('海岸线');await click('#accept');await action('#galleryFilters','海岸线');await count(2);
  await click('#gallerySelect');await click('.galleryCard:first-child .galleryOpen');
  await action('#galleryBatch','收藏');await action('#galleryFilters','收藏');await count(1);
  await click('.galleryDots');await action('.galleryOptions','归档');await count(0);
  await action('#galleryFilters','已归档');await count(1);await click('.galleryDots');await action('.galleryOptions','从归档恢复');
  await action('#galleryFilters','全部作品');await count(2);
  await click('#galleryView');assert(await l('#galleryGrid.asList').isVisible());await click('#galleryView');
  // Bulk import keeps the current project's id and revisions independent.
  const raw=await p.evaluate(()=>JSON.stringify({...lessonMap('coast'),title:'测试导入',projectId:doc.projectId}));
  const file=(name,text)=>({name,mimeType:'application/json',buffer:Buffer.from(text)});
  await l('#galleryFiles').setInputFiles([file('1.atlas',raw),file('2.json',raw),file('3.atlas','{}')]);
  await count(4);assert.match(await l('.galleryStatus').innerText(),/导入 2 .*1 份读取失败/);
  await l('#gallerySearch').fill('测试');await count(2);
  await l('#gallerySearch').fill('');await count(4);
  await l('#gallerySort').selectOption('old');
  await p.waitForFunction(()=>[...document.querySelectorAll('.galleryThumb img')].every(i=>i.naturalWidth));
  await shot('works');
  await p.reload();await count(4);await action('#galleryFilters','海岸线');await count(2);
  await action('#galleryFilters','全部作品');await click('[data-demo=coast]');await home();await count(4);
  await click('#galleryResume');await p.evaluate(()=>$('saveLibrary').click());await p.waitForFunction(()=>!dirty&&backupStamp===nextSave);
  await home();await count(5);
  if(!touch){
   const download=p.waitForEvent('download');
   await click('[aria-label="管理 潮门列岛"]');await action('.galleryOptions','导出工程副本');
   const f=await download;assert.equal(f.suggestedFilename(),'潮门列岛.atlas');
   assert.equal(JSON.parse(fs.readFileSync(await f.path(),'utf8')).title,'潮门列岛');
   // An older file opened from disk must not replace the latest local revision.
   await click('#galleryResume');
   await p.evaluate(()=>loadProject({...snapshot(),title:'旧磁盘文件'}));
   await home();await count(5);
   await click('[aria-label="打开 潮门列岛"]');
   await p.waitForFunction(()=>!$('gallery').open&&doc.title==='潮门列岛');
  }
  if(!touch)await home();
  await click('[aria-label="管理 潮门列岛"]');await action('.galleryOptions','永久删除…');
  await click('#cancel');await count(5);
  await click('[aria-label="管理 潮门列岛"]');await action('.galleryOptions','永久删除…');
  await shot('delete');await click('#accept');await count(4);
  await click('#gallerySelect');await action('#galleryBatch','全选');await action('#galleryBatch','永久删除…');
  await click('#accept');await count(0);
  await p.reload();await l('#galleryQuick').waitFor();await count(0);
  await action('#galleryFilters','恢复的');await count(0);
  assert.deepEqual(errors,[]);console.log('PASS gallery',mode)
 }finally{await b.close()}
}
(async()=>{
 await test(chromium,'desktop',{viewport:{width:1440,height:900}});
 await test(chromium,'tablet',{hasTouch:true,isMobile:true,viewport:{width:1024,height:600}});
 await test(webkit,'phone',{...devices['iPhone 13']})
})().catch(e=>{console.error(e);process.exitCode=1})
