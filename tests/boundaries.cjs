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


 const svg=()=>ev(()=>drawMap(null,1000,680,{x:500,y:340,s:1},true,true,true));
 const options=async()=>{await ck('#boundaryOptions');return p.locator('#fields select')};
 const initial=await svg();
 assert.match(initial,/data-boundary-level="1" data-boundary-kind="国界"/);
 assert.match(initial,/data-boundary-kind="国界"><path d="M500,0 500,680"/);
 assert.deepEqual(await ev(()=>{
  const box=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const a=box(0,0,120,200),b=box(120,35,80,145);b.push([120,132],[120,75]);
  const paths=sharedBorders([{rings:[a]},{rings:[b]}]);
  return [paths.length,paths[0].length,Math.round(sequenceLength(paths[0])),sharedBorders([{rings:[a]},{rings:[box(120,200,15,16)]}]).length]
 }),[1,4,145,0]);
 await ev(()=>{
  const sub=(id,name,y)=>({id,name,color:'#ffecc4',parent:'west',rings:[[[0,y],[500,y],[500,y+340],[0,y+340]]],x:210,y:y+92});
  change({regions:doc.regions.concat(sub('north','北省',0),sub('south','南省',340))});
  enter('west',false)
 });
 assert.match(await svg(),/data-boundary-level="2" data-boundary-kind="省界"/);
 let choices=await options();await choices.nth(1).selectOption('县界');await p.fill('#fields input[type=color]','#9042ac');await ck('#accept');
 assert.deepEqual(await ev(()=>[boundaryStyle().kind,boundaryStyle().color,boundaryStyle('').kind]),['县界','#9042ac','国界']);
 choices=await options();await choices.first().selectOption('local');await p.uncheck('#fields input[type=checkbox]');await choices.nth(1).selectOption('争议界');await ck('#accept');
 assert.equal(await ev(()=>boundaryStyle().kind),'争议界');
 await ev(()=>{doc={...doc,legend:true};loadProject(JSON.parse(JSON.stringify(snapshot())))});
 assert.match(await svg(),/data-boundary-kind="争议界"/);
 assert.deepEqual(await ev(()=>[boundaryStyle().kind,doc.boundaryStyles[2].kind]),['争议界','县界']);
 await ev(()=>{highlight(reg('north'));territory([[[210,290],[280,290],[280,426],[210,426]]],false)});
 assert.equal(await ev(()=>boundaryPaths(currentRegions(),scope).flat().some(p=>p[1]===426)),true);
 await ev(()=>{regionToggle(reg('south'),'hide')});assert.doesNotMatch(await svg(),/data-boundary-level=/);
 await ev(()=>rewind(false));assert.match(await svg(),/data-boundary-level="2"/);
 choices=await options();await choices.nth(1).selectOption('隐藏');await ck('#accept');assert.doesNotMatch(await svg(),/data-boundary-kind=/);
 await ev(()=>rewind(false));assert.match(await svg(),/data-boundary-kind="争议界"/);
 await tool('border');await drag(180,195,362,195);assert.equal(await ev(()=>doc.features.at(-1)?.role),'争议界');
 await p.selectOption('#operation','停火线');await drag(160,216,300,216);
 await ev(()=>enter('',false));
 assert.equal(await ev(()=>doc.features.at(-1)?.role),'停火线');assert.match(await svg(),/data-boundary-kind="国界"/);
 assert.equal(await ev(()=>{const x=structuredClone(snapshot());x.boundaryStyles[1]={kind:'bad',width:4,color:'#222222'};try{checkDocument(x)}catch{return true}return false}),true);
 assert.deepEqual(errors,[]);console.log('Shared borders, uneven vertices, point contacts, presets, local overrides, hide, geometry, SVG, manual lines and round trip passed')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
