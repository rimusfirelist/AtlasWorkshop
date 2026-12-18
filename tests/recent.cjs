// Node.js + Playwright, isolated storage and no access to user projects.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const pageUrl='https://workshop.invalid/index.html';
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 const errors=[];
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1360,height:860}});
  p.setDefaultTimeout(4500);
  p.on('pageerror',e=>errors.push(e.message));
  // A secure origin permits browser-private file handles without a disk picker.
  await p.route('https://workshop.invalid/**',route=>{
   const name=new URL(route.request().url()).pathname;
   return /^\/(guide\/)?[a-z0-9_.-]+$/i.test(name)
    ?route.fulfill({path:path.join(__dirname,'../web',name)}):route.abort()
  });
  await p.goto(pageUrl);await p.locator('#galleryQuick').click();
  const history=()=>p.keyboard.press('Control+Shift+o');
  const rows=p.locator('dialog[open] .recentPick');
  await p.locator('#menus button').filter({hasText:'文件'}).click();
  await p.locator('#menu button').filter({hasText:'打开最近文件'}).click();
  await p.getByText(/还没有最近文件/).waitFor();
  await p.keyboard.press('Escape');
  await p.evaluate(async()=>{
   const root=await navigator.storage.getDirectory();
   const handle=await root.getFileHandle('试绘.atlas',{create:true});
   const update=async title=>{
    const writer=await handle.createWritable();
    await writer.write(JSON.stringify({...snapshot(),title}));await writer.close()
   };
   await update('试绘');window.showOpenFilePicker=async()=>[handle];await recentFiles.choose();
   await update('文件更新后的地图')
  });
  await history();await rows.first().waitFor();
  assert.equal(await rows.count(),1);await p.keyboard.press('Escape');
  await p.reload();await p.locator('#galleryQuick').click();await history();await rows.first().click();
  await p.waitForFunction(()=>doc.title==='文件更新后的地图');
  await p.evaluate(async()=>{
   const root=await navigator.storage.getDirectory();
   window.showSaveFilePicker=async()=>root.getFileHandle('另存.atlas',{create:true});
   await $('save').onclick()
  });
  await history();await rows.first().waitFor();assert.equal(await rows.count(),2);
  assert.equal(await rows.first().locator('strong').innerText(),'另存.atlas');
  await p.keyboard.press('Escape');
  await p.evaluate(async()=>{
   await openFile(new File(['{}'],'损坏.atlas'));
   for(let n=0;n<11;n++)await openFile(new File([JSON.stringify({...snapshot(),title:'海图'+n})],'海图'+n+'.atlas'));
  });
  await history();await rows.first().waitFor();assert.equal(await rows.count(),10);
  assert.equal(await rows.first().locator('strong').innerText(),'海图10.atlas');
  await p.locator('dialog[open] .recentRemove').first().click();
  await p.waitForFunction(()=>document.querySelectorAll('dialog[open] .recentPick').length===9);
  await p.getByText('清空记录…').click();await p.click('#cancel');assert.equal(await rows.count(),9);
  await p.getByText('清空记录…').click();await p.click('#accept');await p.getByText(/还没有最近文件/).waitFor();
  assert(await p.evaluate(async()=>!!await (await navigator.storage.getDirectory()).getFileHandle('另存.atlas')));
  await p.keyboard.press('Escape');
  await p.addInitScript(()=>{
   const bridge=new EventTarget();window.sent=[];
   window.reply=data=>bridge.dispatchEvent(new MessageEvent('message',{data}));
   bridge.postMessage=m=>{
    sent.push(m);
    if(m.cmd==='recentList')reply({type:'recent',items:[
     {name:'海岸线修订.atlas',folder:'F:\\地图工程\\北方列岛',id:'north'},
     {name:'海岸线修订.atlas',folder:'F:\\地图工程\\南部海湾',id:'south'},
     {name:'雾松河谷 · 水文.atlas',folder:'F:\\地图工程\\水系',id:'water'},
     {name:'三港联运.atlas',folder:'F:\\地图工程\\交通',id:'trains'}
    ].map((x,i)=>({...x,time:Date.now()-i*7200000}))})
   };
   bridge.postMessageWithAdditionalObjects=(m,[file])=>sent.push({...m,file:file.name});
   window.chrome??={};Object.defineProperty(window.chrome,'webview',{value:bridge})
  });
  await p.reload();await p.locator('#galleryQuick').click();
  await p.evaluate(async()=>{
   await openFile(new File([JSON.stringify(snapshot())],'河湾.atlas'));
   await openFile(new File(['{}'],'损坏.atlas'));
   reply({type:'loaded',token:'wrong',data:'{}'});
   reply({type:'loaded',token:'startup',data:JSON.stringify({...snapshot(),title:'启动文件'})});
   dirty=true
  });
  assert.deepEqual(await p.evaluate(()=>sent.filter(m=>m.cmd==='projectOpened')),
   [{cmd:'projectOpened',file:'河湾.atlas'},{cmd:'projectOpened',token:'startup'}]);
  await history();await rows.first().waitFor();assert.equal(await rows.count(),4);
  if(process.argv[2])await p.locator('dialog.recentWindow[open]').screenshot({path:process.argv[2]});
  await rows.nth(1).click();await p.click('#cancel');
  assert(!await p.evaluate(()=>sent.some(m=>m.cmd==='recentOpen')));
  await history();await rows.nth(1).click();await p.click('#accept');
  const request=await p.evaluate(()=>sent.find(m=>m.cmd==='recentOpen'));
  assert.equal(request.id,'south');assert(!JSON.stringify(request).includes('海湾'));
  await p.evaluate(request=>reply({type:'loaded',token:'open',request,data:JSON.stringify({...snapshot(),title:'已打开南部海湾'})}),request.request);
  assert.equal(await p.evaluate(()=>doc.title),'已打开南部海湾');
  assert(!await p.evaluate(()=>JSON.stringify(snapshot()).includes('地图工程')));
  await history();await rows.first().click();
  await p.evaluate(()=>reply({type:'error',text:'找不到原文件'}));
  assert.equal(await p.evaluate(()=>doc.title),'已打开南部海湾');
  await history();await rows.first().click();
  await p.evaluate(()=>{
   const {request}=sent.filter(m=>m.cmd==='recentOpen').at(-1);
   change({title:'读取时的编辑'},'修改标题');
   reply({type:'loaded',token:'late',request,data:JSON.stringify({...snapshot(),title:'不应覆盖'})})
  });
  assert.equal(await p.evaluate(()=>doc.title),'读取时的编辑');
  assert(!await p.evaluate(()=>sent.some(m=>m.token==='late')));
  assert.deepEqual(errors,[]);
  console.log('PASS browser persistence, reread, save, pruning, clear, desktop bridge, validation, unsaved edits, missing file')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
