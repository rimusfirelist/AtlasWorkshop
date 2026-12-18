const assert=require('node:assert/strict');
const {chromium}=require('playwright'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
 const p=await b.newPage({offline:true,viewport:{width:1480,height:920},acceptDownloads:true});
 p.setDefaultTimeout(4000);const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto(require('node:url').pathToFileURL(path.resolve('web/index.html')).href);await p.locator('#galleryQuick').click();
 const ev=fn=>p.evaluate(fn),ck=s=>p.locator(s).first().click(),tool=k=>ck('[data-tool="'+k+'"]');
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

 const sample=async(x,y)=>{await p.keyboard.down('Alt');await click(x,y);await p.keyboard.up('Alt')};
 const brush=name=>ck('#inkPanel [aria-label="'+name+'"]');
 const render=async()=>ev(()=>drawMap(null,1000,680,{x:500,y:340,s:1},true,true,true));
 await ck('[data-space=paint]');
 await ck('#inkPanel [data-new-annotation]');
 await p.fill('#fields input[type=text]','雾林');
 await p.selectOption('#fields select','custom');
 await p.fill('#fields [type=color]','#296956');
 const r=await p.locator('.tipDesigner canvas').boundingBox();
 await p.mouse.move(r.x+30,r.y+120);await p.mouse.down();await p.mouse.move(r.x+80,r.y+36,{steps:7});
 await p.mouse.move(r.x+120,r.y+120,{steps:7});await p.mouse.up();await ck('#accept');
 const fog=await ev(()=>biome);
 assert.equal(await ev(()=>doc.annotationBrushes[0].tip.length),1);
 await drag(210,196,414,202);
 assert.equal(await ev(()=>surfaceKey(doc.features[0])),fog);
 await ev(()=>{doc={...doc,legend:true}});assert.match(await render(),/雾林/);assert.match(await render(),/#296956/i);
 await ev(()=>loadProject(JSON.parse(JSON.stringify(snapshot()))));
 assert.equal(await ev(()=>surfaceKey(doc.features[0])),fog);
 await ck('#markBrush');await brush('草原');await sample(256,198);
 assert.equal(await ev(()=>biome),fog);
 await ck('#inkPanel .tipEdit');await p.selectOption('#fields select','copy');await ck('#accept');
 await p.fill('#fields input[type=text]','密林');await ck('#accept');const dense=await ev(()=>biome);assert.notEqual(dense,fog);
 await drag(220,300,423,300);await p.keyboard.press('e');await drag(283,150,283,350);
 assert.deepEqual(await ev(()=>[198,300].map(y=>doc.features.some(f=>contains(f.rings,[283,y])))),[true,false]);
 await p.keyboard.press('b');await p.fill('#inkPanel [type=search]','雾林');
 assert.equal(await p.locator('#inkPanel [data-brush]').count(),1);
 await ck('#inkPanel .tipEdit');assert.equal(await p.locator('#fields option[value=remove]').count(),0);await ck('#accept');
 await p.fill('#fields input[type=text]','晨雾');await ck('#accept');
 assert.match(await render(),/晨雾/);assert.equal(await ev(()=>doc.annotationBrushes.length),2);
 await ev(()=>rewind(false));assert.match(await render(),/雾林/);
 await p.keyboard.press('F5');await ck('#brushSettings [aria-label="密林"]');assert.equal(await ev(()=>biome),dense);await p.keyboard.press('Escape');
 assert.equal(await ev(()=>{let o=structuredClone(snapshot());o.annotationBrushes[0].tip=[[[80,4]]];try{checkDocument(o)}catch{return true}return false}),true);
 await start();await ck('[data-space=paint]');await ev(()=>{highlight(reg('east'));brushSize.cut=68;brushSize.land=52});
 await tool('cut');await click(500,344);await tool('land');await click(500,344);
 const ownership=()=>ev(()=>[contains(doc.rings,[500,344]),...doc.regions.map(o=>contains(o.rings,[500,344]))]);
 assert.deepEqual(await ownership(),[true,false,false]);
 assert.equal(await ev(()=>{const c=document.createElement('canvas');c.width=1000;c.height=680;
  const g=c.getContext('2d'),pixel=x=>g.getImageData(x,344,1,1).data.join(',');
  drawMap(g,1000,680,{x:500,y:340,s:1});const checked=pixel(500)!==pixel(508);
  drawMap(g,1000,680,{x:500,y:340,s:1},false,true,true);return checked&&pixel(500)===pixel(508)}),true);
 await sample(340,344);assert.equal(await ev(()=>landOwner),'west');
 await drag(500,344,616,344);
 assert.deepEqual(await ownership(),[true,true,false]);assert.equal(await ev(()=>contains(reg('east').rings,[604,344])&&!overlappingArea(reg('west').rings,reg('east').rings)),true);
 await ev(()=>rewind(false));assert.deepEqual(await ownership(),[true,false,false]);
 await sample(500,344);assert.equal(await ev(()=>landOwner),'');
 await sample(340,344);await brush('陆地');assert.equal(await ev(()=>landOwner),'');
 await p.selectOption('#localOpts [aria-label="陆地归属"]','east');await click(500,344);assert.deepEqual(await ownership(),[true,false,true]);
 await ev(()=>loadProject(JSON.parse(JSON.stringify(snapshot()))));assert.deepEqual(await ownership(),[true,false,true]);
 assert.deepEqual(errors,[]);console.log('Brush folders, custom tips, preview, identity, editing, sampling, legend and unassigned land passed')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
