// Offline interactions, geometry and storage. Uses only synthetic documents.
const assert=require('node:assert/strict'),fs=require('node:fs');
fs.mkdirSync('dist',{recursive:true});
const {chromium}=require('playwright'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
 const p=await b.newPage({offline:true,viewport:{width:1480,height:920},acceptDownloads:true});
 const errors=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.goto(require('node:url').pathToFileURL(path.resolve('web/index.html')).href);await p.locator('#galleryQuick').click();
 const ev=fn=>p.evaluate(fn),ck=s=>p.locator(s).first().click(),tool=k=>ck('[data-tool="'+k+'"]'),shot=async n=>{await p.waitForTimeout(135);await p.screenshot({path:'dist/workflow-'+n+'.png'})};
 async function start(){
 await ev(()=>{
  const o=blank('双岸流域',1000,680);o.legend=false;o.rings=[[[0,0],[1000,0],[1000,680],[0,680]]];
  o.regions=[{id:'west',name:'河西',parent:'',x:245,y:125,color:'#ebd4ae',rings:[[[0,0],[500,0],[500,680],[0,680]]]},
  {id:'east',name:'河东',parent:'',x:780,y:130,color:'#d5bcd5',rings:[[[500,0],[1000,0],[1000,680],[500,680]]]}];
  loadProject(o);view={x:W/2,y:H/2,s:1};requestPaint();
 });
 }
 await start();
 const pos=async(x,y)=>{const box=await p.locator('#hud').boundingBox();const w=await p.evaluate(([x,y])=>screen(x,y),[x,y]);return [w[0]+box.x,w[1]+box.y]};
 const click=async(x,y)=>p.mouse.click(...await pos(x,y));
 const drag=async(x,y,u,v,steps=30)=>{await p.mouse.move(...await pos(x,y));await p.mouse.down();await p.mouse.move(...await pos(u,v),{steps});await p.mouse.up()};

 const family=k=>ck('[data-family="'+k+'"]'),draw=k=>ck('#samples [data-draw="'+k+'"]');
 assert(await ev(()=>signTools.every(s=>drawList().some(x=>x.id.split('.')[0]===s.key))&&Object.keys(signsByKey).every(k=>drawList().some(x=>x.id==='sign.'+k))));
 await family('traffic');await draw('road');await click(95,290);await click(215,280);
 await family('signs');await draw('sign.station');await click(215,280);
 assert.deepEqual(await ev(()=>[tool,drawPreset,vertices.length,doc.features.at(-1)?.icon,!!oneShot]),['line','road',2,'station',false]);
 await family('signs');await p.keyboard.press('Escape');assert(await ev(()=>vertices.length===2&&!oneShot));
 await click(365,320);await click(465,370);
 assert(await ev(()=>dirty&&vertices.length===4));
 await ev(()=>{window.showSaveFilePicker=undefined});
 const download=p.waitForEvent('download');await p.keyboard.press('Control+s');
 const data=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
 assert.equal(data.pendingPath.pts.length,4);await p.evaluate(data=>loadProject(data),data);
 assert.deepEqual(await ev(()=>[vertices.length,drawPreset,dirty]),[4,'road',false]);
 await ck('#finish');assert.equal(await ev(()=>layerBy(active().layerId).style),'road');
 await p.keyboard.press('2');await click(165,200);await click(365,210);await ck('#finish');
 assert.equal(await ev(()=>layerBy(active().layerId).style),'solid');
 await family('ground');await draw('biome.针叶林');await drag(290,150,465,124);
 assert.equal(await ev(()=>doc.features.at(-1).style),'针叶林');
 await p.locator('#samples [data-draw="biome.针叶林"]').click({button:'right'});await family('traffic');await family('stars');
 assert.equal(await ev(()=>activeDraw()),'biome.针叶林');
 await ck('#browseDraw');await p.fill('#drawSearch','灯塔');await p.keyboard.press('Enter');
 assert.equal(await ev(()=>symbolFor(ink.icon).name),'灯塔');await click(451,210);
 await tool('box');await p.selectOption('select[aria-label="选择方式"]','lasso');
 await p.mouse.move(...await pos(415,175));await p.mouse.down();
 for(const q of [[490,175],[490,250],[415,250],[415,175]])await p.mouse.move(...await pos(...q),{steps:5});
 await p.mouse.up();assert(await ev(()=>selection.has(doc.features.at(-1).id)));
 await start();await tool('edge');await p.selectOption('#operation',{index:3});
 for(const q of [[100,90],[224,90],[215,200],[105,184]])await click(...q);
 await ck('#finish');assert(await ev(()=>vertices.length===4&&!past.length));
 await p.selectOption('select[aria-label="目标政区"]','west');await ck('#finish');assert(await ev(()=>!vertices.length&&past.length===1));
 await start();await tool('road');await p.selectOption('#localOpts select[aria-label="绘制方式"]','bezier');
 await click(90,320);await drag(320,320,420,455);await click(640,300);
 const count=await ev(()=>penPath(vertices).length);assert(count>10);
 await ev(()=>loadProject(JSON.parse(JSON.stringify(snapshot()))));assert.equal(await ev(()=>penPath(vertices).length),count);
 await ck('#finish');assert.equal(await ev(()=>active().pts.length),count);
 await start();await ev(()=>enter('west',false));await tool('river');await drag(630,295,850,370);
 assert.equal(await ev(()=>doc.features.length),0);await tool('road');await click(160,370);await click(700,360);
 assert.equal(await ev(()=>vertices.length),1);await p.selectOption('#editRange','linked');await click(700,360);await ck('#finish');
 assert(await ev(()=>doc.features.length===1&&active().pts.at(-1)[0]>500));
 await p.selectOption('#editRange','ref');await ck('#second');await p.waitForFunction(()=>comparison.cache);
 const first=await ev(()=>view.s);await p.hover('#otherMap');await p.mouse.wheel(0,-280);
 await p.waitForFunction(()=>comparison.view);assert.equal(await ev(()=>view.s),first);
 assert(await ev(()=>{
  const v=comparison.view;loadProject(structuredClone(snapshot()));
  return !$('companion').hidden&&comparison.view.s===v.s&&$('editRange').value==='local'
 }));
 await ck('#closeOther');
 await start();await tool('river');await drag(150,220,820,220);await drag(470,375,470,222);
 assert(await ev(()=>{
  const [r,t]=doc.features,h=closestPath(t.pts.at(-1),[r.pts],false,.001);highlight(r);chooseTool('node');
  editNodeData({object:r,ring:0,j:h.j},[r.pts[h.j][0],120]);
  const [q,u]=doc.features,hit=closestPath(u.pts.at(-1),[q.pts],false,.001);
  rewind(false);const same=doc.features[1]===t;highlight(r);reverseLine();
  return same&&hit&&u!==t&&active().radii[0]<active().radii.at(-1)
 }));
 await start();await family('hydro');await draw('recoast');
 await p.mouse.move(...await pos(110,2));await p.mouse.down();await p.mouse.move(...await pos(220,90),{steps:9});
 await p.mouse.move(...await pos(310,1),{steps:9});await p.mouse.up();
 assert(await ev(()=>!contains(doc.rings,[220,35])&&area(reg('east').rings)===340000&&Math.abs(area(reg('west').rings)+340000-area(doc.rings))<.01));
 assert(await ev(()=>{
  rewind(false);const before=doc;replaceCoast([[110,0],[220,-70],[310,0]]);
  const ok=contains(doc.rings,[220,-35])&&contains(reg('west').rings,[220,-35]);
  rewind(false);const bad=doc;replaceCoast([[110,0],[220,80],[400,230]]);return ok&&doc===bad&&before===bad
 }));
 const counts=await ev(()=>{
  const o=blank('图例样图',1000,680);o.rings=doc.rings;
  const set=Object.keys(signsByKey).slice(0,64);
  o.features=set.map((icon,i)=>({type:'marker',id:id(),x:50+i%10*100,y:35+Math.floor(i/10)*94,icon,color:'#255058',text:'',size:26,stamp:true,custom:true}));
  o.features.push({...o.features.find(f=>f.icon==='port'),id:id(),color:'#d10e2b'});loadProject(o);
  return [400,600,1200].map(w=>{
   const raw=outputScene('svg','all',w),svg=new DOMParser().parseFromString(raw,'image/svg+xml'),names=[...svg.querySelectorAll('text')].map(n=>n.textContent);
   return [set.filter(k=>names.includes(icons[k])).length,names.filter(k=>k==='港口').length,svg.querySelectorAll('parsererror').length]
  })
 });
 for(const c of counts)assert.deepEqual(c,[64,2,0]);
 await ck('#export');await p.fill('#fields input[type=number]','400');await p.waitForFunction(()=>$('fields').textContent.includes('字号较小'));await ck('#cancel');
 const saved=await ev(async()=>{
  const first=snapshot();for(let i=0;i<7;i++)await writeDraft({...first,title:'版本 '+i},nextSave);
  const second={...first,title:'另一张图',projectId:id()};await writeDraft(second,nextSave);
  const store=(await db()).transaction('versions').objectStore('versions'),items=await draftRead(store.getAll());
  return [items.filter(v=>v.project===first.projectId).length,items.filter(v=>v.project===second.projectId).length]
 });
 assert.deepEqual(saved,[5,1]);await ev(()=>$('recover').click());await p.selectOption('#fields select',{label:await p.locator('#fields option').filter({hasText:'另一张图'}).textContent()});await ck('#accept');
 await p.waitForFunction(()=>doc.title==='另一张图'&&dirty);
 await ev(()=>{loadProject(exampleMap());fit()});await family('traffic');await draw('rail');await shot('traffic');
 await p.setViewportSize({width:970,height:630});await p.waitForTimeout(80);await ev(()=>fit());await family('ground');await draw('biome.草原');await shot('compact');
 assert(await ev(()=>Array.from($('families').children).every(n=>n.getBoundingClientRect().right<innerWidth)&&$('stage').clientHeight>325));
 assert.deepEqual(errors,[]);console.log('Presets, stamps, lasso, drafts, curves, scope, viewports, coast, confluences and legend passed');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
