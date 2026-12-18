const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1410,height:910}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,90))});
  p.setDefaultTimeout(5000);
  await p.goto(require('node:url').pathToFileURL(path.resolve(process.argv[2]||'web/index.html')).href);await p.locator('#galleryQuick').click();
  const ev=fn=>p.evaluate(fn),btn=name=>p.getByRole('button',{name,exact:true}).first().click();
  async function gallery(k){
   await btn('文件');await btn('打开示例工程…');
   await p.waitForFunction(()=>Array.from(document.querySelectorAll('.exampleCard img')).every(i=>i.naturalWidth>0));
   assert.equal(await p.locator('.exampleCard').count(),5);
   await p.locator('[data-example='+k+']').click()
  }
  for(const k of ['coast','district','river','trains','eras']){
   await gallery(k);await p.waitForSelector('.lessonNote');
   const s=await ev(()=>[doc.lesson.key,workspaceName===tutorials[doc.lesson.key].space,dirty]);
   assert.deepEqual(s,[k,true,false]);
   for(let i=0;i<3;i++){
    const check=await ev(()=>{
     const {card,dot,steps,index}=lessonUI,[x,y,title]=steps[index];
     const a=screen(x,y),r=dot.getBoundingClientRect(),b=stage.getBoundingClientRect();
     return [index,!dot.hidden,card.innerText.includes(title),Math.hypot(r.left+r.width/2-b.left-a[0],r.top+r.height/2-b.top-a[1])<1]
    });
    assert.deepEqual(check,[i,true,true,true]);await btn(i===2?'完成':'下一步')
   }
   await btn('地图讲解');await btn('收起');
   const roundtrip=await ev(()=>{
    const o=checkDocument(JSON.parse(JSON.stringify(snapshot()))),first=o.lesson.steps[0][2];
    const svg=drawMap(null,1024,768,view,true,true,true);
    loadProject(o);
    return [!svg.includes(first),!!document.querySelector('.lessonNote'),doc.lesson.steps.length]
   });assert.deepEqual(roundtrip,[true,true,3]);
   if(k==='coast')assert(await ev(()=>doc.regions.every(r=>r.rings.length>0)&&!doc.regions.some(r=>contains(r.rings,[563,534]))&&contains(reg('tide').rings,[322,287])));
   if(k==='district'){
    const check=await ev(()=>{
     const a=child('north'),shared=sharedBorders(a);
     return [a.length,shared.length,a.every((r,i)=>a.every((q,j)=>j===i||!overlappingArea(r.rings,q.rings))),a.map(r=>r.name)]
    });console.log('Districts',check);assert.deepEqual(check.slice(0,3),[3,3,true])
   }
   if(k==='river')assert(await ev(()=>doc.dem.z[cellAt(doc.dem,[684,354])]!=null&&widthTarget([572,388])!==null));
   if(k==='trains'){
    const route=await ev(()=>{
     const places=travelPlaces();
     Object.assign(travel,{start:places[0].id,end:places[1].id,mode:'all',cost:'time'});updateTrip('path');
     const f=travel.result.path;travel.cost='km';updateTrip('path');const s=travel.result.path;
     travel.start=places[2].id;travel.minutes=60;updateTrip('reach');const a=travel.result.cities.map(v=>v.o.text);
     travel.mode='road';updateTrip('reach');const b=travel.result.cities.map(v=>v.o.text);
     return [f.km,f.time,s.km,s.time,a,b]
    });
    console.log('Trips',route);assert(route[0]>route[2]&&route[1]<route[3]&&route[4].includes('南渡')&&!route[5].includes('南渡'))
   }
   if(k==='eras')assert(await ev(()=>doc.epochs.length===3&&doc.sheet.items.length>0));
   console.log('PASS',k)
  }
  await ev(()=>change({title:'练习中的工程'},'更名'));await gallery('district');await p.click('#cancel');
  assert.equal(await ev(()=>doc.title),'练习中的工程');await gallery('district');await p.click('#accept');
  assert.equal(await ev(()=>doc.title),'岭北三郡');
  await ev(()=>loadProject(blank()));assert.equal(await p.locator('.mapLesson').count(),0);
  await btn('帮助');await btn('图文使用说明');
  const manual=p.frameLocator('.manualWindow iframe');
  await manual.locator('h1').waitFor();
  const imgs=manual.locator('img');assert(await imgs.count()>=7);
  for(const img of await imgs.all())await img.evaluate(i=>i.decode());
  await manual.locator('nav a[href="#river"]').click();
  assert(await manual.locator('#river h2').evaluate(n=>n.getBoundingClientRect().y<200));
  await p.locator('.manualWindow .lessonHead button').click();
  assert.deepEqual(errors,[]);console.log('Guide, map notes, saved copies and unsaved project guard passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
