const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  fs.mkdirSync('dist',{recursive:true});
  const p=await b.newPage({offline:true,viewport:{width:1540,height:960}}),errors=[];
  p.on('pageerror',e=>{console.error(e.message,e.stack);errors.push(e.message)});
  p.setDefaultTimeout(6500);
  await p.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../web/index.html')).href);await p.locator('#galleryQuick').click();
  const ev=f=>p.evaluate(f),btn=name=>p.getByRole('button',{name,exact:true}).first().click(),area=name=>p.click('[data-space='+name+']');
  const shot=async n=>{await p.waitForTimeout(210);await p.screenshot({path:'dist/'+n+'.png'})};
  await btn('文件');await btn('打开示例工程…');await p.locator('[data-example="eras"]').click();await ev(()=>{$('notice').textContent=''});
  assert(await ev(()=>doc.epochs?.length===3));await shot('example');
  const data=await ev(()=>JSON.stringify(snapshot()));fs.writeFileSync('dist/sample.atlas',data);
  const v=await ev(()=>{const o=checkDocument(JSON.parse(JSON.stringify(snapshot())));return [o.epochs[0].scene.rings===o.rings,o.epochs[0].scene.dem===o.dem,o.epochs[0].scene.regions!==o.regions]});
  assert(v.every(Boolean));await area('network');await btn('计算路径');
  assert(await ev(()=>travel.result.path.km>0&&travel.result.path.time>0));await shot('network');
  await btn('分析可达范围');assert(await ev(()=>travel.result.cities.length>=2));await btn('写入城市');await p.keyboard.press('Control+z');
  await area('time');await p.selectOption('#timePanel select','founding');await shot('time');
  assert(await p.isVisible('#compareBar'));
  await btn('复制为…');await p.fill('#fields input[type=number]','1920');await p.click('#accept');
  assert(await ev(()=>doc.epochs.length===4&&currentEra().year===1920));
  await ev(()=>swap(feature('town2'),{text:'新渡桥'}));
  await p.click('#prevEra');assert.equal(await ev(()=>feature('town2').text),'渡桥');
  await ev(()=>{switchEra('founding');loadProject(JSON.parse(JSON.stringify(snapshot())))});
  assert.equal(await ev(()=>feature('town2').text),'石渡');
  await p.click('#prevEra');assert.equal(await ev(()=>feature('town2').text),'新渡桥');
  await ev(()=>switchEra('rail'));await area('layout');await btn('编辑版面…');
  await p.waitForFunction(()=>[...document.querySelectorAll('.paperItem img')].every(n=>n.naturalWidth>0));await shot('sheet');
  const download=p.waitForEvent('download');await btn('导出 PNG');
  await (await download).saveAs('dist/page-300.png');
  const dims=await ev(async()=>{
   const s=sheetSVG(printJob.s),a=new DOMParser().parseFromString(s,'image/svg+xml'),ids=[...a.querySelectorAll('[id]')].map(o=>o.id);
   let f=await renderSheetBitmap(printJob.s,150);const img=await createImageBitmap(f);
   return [!a.querySelector('parsererror'),a.querySelectorAll('svg').length,ids.length===new Set(ids).size,img.width,img.height,s.includes('石渡'),s.includes('渡桥'),s.includes('转义测试')===false]
  });
  console.log('Sheet XML, frames, IDs, pixels, labels',dims);
  assert(dims[0]&&dims[1]>5&&dims[2]&&dims[3]===1754&&dims[4]===1240&&dims[5]&&dims[6]);
  await btn('＋ 局部放大');const rect=await p.locator('.paperItem.chosen').boundingBox();
  await p.mouse.move(rect.x+35,rect.y+35);await p.mouse.down();await p.mouse.move(rect.x+85,rect.y+152,{steps:10});await p.mouse.up();
  assert(await ev(()=>printJob.past.length===2));
  await p.keyboard.press('Control+z');await btn('应用版面');assert(await ev(()=>doc.sheet.items.length===7));
  await p.keyboard.press('Control+z');assert(await ev(()=>doc.sheet.items.length===6));
  await area('design');await p.click('[data-tool=select]');await p.waitForTimeout(200);
  const r=await p.locator('#hud').boundingBox(),box=await ev(()=>legendBox);
  await p.mouse.move(r.x+box.x+12,r.y+box.y+15);await p.mouse.down();await p.mouse.move(r.x+172,r.y+126,{steps:8});await p.mouse.up();
  assert(await ev(()=>doc.legendPos?.length===2&&validSheet(doc.sheet)));
  await ev(()=>{highlight(doc.features.find(o=>o.type==='river'));letteringDialog(active())});
  await p.fill('#fields input[type=text]','弯曲河道');await p.click('#accept');
  assert(await ev(()=>pathGlyphs(active(),1).length===4));
  await p.setViewportSize({width:960,height:685});await area('data');await shot('compact');
  await ev(()=>{checkDocument(JSON.parse(JSON.stringify(snapshot())))});
  await p.setViewportSize({width:1380,height:910});
  if(process.argv[2]){
   await p.locator('#choose').setInputFiles(path.resolve(process.argv[2]));await p.waitForFunction(()=>doc.features.length>500);
   await area('layout');await btn('创建版面…');await btn('＋ 局部放大');
   await p.waitForFunction(()=>[...document.querySelectorAll('.paperItem img')].every(n=>n.naturalWidth>0));
   await shot('real-sheet');
   let stats=await ev(()=>{const svg=sheetSVG(printJob.s);return [svg.length,!!(new DOMParser().parseFromString(svg,'image/svg+xml')).querySelector('parsererror')]});
   console.log('Full atlas multi-frame SVG bytes and XML error',stats);assert(!stats[1]);await btn('取消')
  }
  assert.deepEqual(errors,[]);console.log('Timelines, temporal comparison, sheet drags, legend, labels, export and analysis passed')
 }finally{await b.close()}
})()
