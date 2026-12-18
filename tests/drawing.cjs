// Exercise complete drawing gestures, not only the width formula.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const fs=require('node:fs'),out=path.resolve(__dirname,'../dist');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
 const p=await b.newPage({offline:true,viewport:{width:1480,height:910}}),errors=[];
 p.setDefaultTimeout(4000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../web/index.html')).href);await p.locator('#galleryQuick').click();
 const ev=fn=>p.evaluate(fn),ck=s=>p.locator(s).first().click(),tool=k=>ck('[data-tool="'+k+'"]');
 const shot=async name=>{await p.waitForTimeout(140);await p.screenshot({path:path.join(out,name+'.png')})};
 await ev(()=>{
  const o=blank('海湾测绘',1000,680);o.legend=false;o.rings=[[[0,0],[1000,0],[1000,680],[0,680]]];
  o.regions=[{id:'west',name:'河西',parent:'',x:245,y:125,color:'#ebd4ae',rings:[[[0,0],[500,0],[500,680],[0,680]]]},
  {id:'east',name:'河东',parent:'',x:780,y:130,color:'#d5bcd5',rings:[[[500,0],[1000,0],[1000,680],[500,680]]]}];
  loadProject(o);view={x:W/2,y:H/2,s:1};requestPaint()
 });
 const rect=await p.locator('#hud').boundingBox(),point=(x,y)=>[rect.x+x,rect.y+y];
 const click=(x,y)=>p.mouse.click(...point(x,y));
 async function drag(x,y,u,v,steps=28){await p.mouse.move(...point(x,y));await p.mouse.down();await p.mouse.move(...point(u,v),{steps});await p.mouse.up()}
 assert.equal(await p.locator('#tools [data-tool]').count(),32);
 await p.hover('[data-tool=river]');await p.waitForSelector('#floatingHelp:visible');
 assert((await p.textContent('#floatingHelp')).includes('从上游'));
 await tool('river');await p.fill('#diamVal','22');await p.press('#diamVal','Enter');
 await drag(100,300,860,300);
 const widths=await ev(async()=>{
  const o=active(),w=W,h=H,c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});
  drawMap(g,w,h,view,false,true,true);
  function sample(){
   return [120,320,630,840].map(x=>{
    const col=g.getImageData(x,0,1,h).data;let n=0;
    for(let j=0;j<h;j++)if(col[4*j]===37&&col[4*j+1]===126&&col[4*j+2]===167)n++;
    return n
   })
  }
  const original=sample(),svg=drawMap(null,w,h,view,true,true,true);
  const im=new Image();im.src=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));await im.decode();
  g.clearRect(0,0,w,h);g.drawImage(im,0,0);URL.revokeObjectURL(im.src);
  return {original,svg:sample(),first:o.radii[0],last:o.radii.at(-1)}
 });
 console.log('River / canvas and rasterized SVG',widths);
 for(let ns of [widths.original,widths.svg])assert(ns[0]>=3&&ns[0]<ns[1]&&ns[1]<ns[2]&&ns[2]<ns[3]&&ns[3]<=22);
 assert(Math.abs(widths.first/widths.last-.22)<1e-6);
 await p.mouse.click(...point(420,300),{button:'right'});
 await p.locator('#menu button').filter({hasText:'局部调宽'}).click();
 assert(await ev(()=>tool==='width'));await drag(410,300,410,320);
 assert(await ev(()=>active().radii.some(n=>n>20)&&active().radii.at(-1)===11));
 await ck('#undo');assert(await ev(()=>active().radii.every(n=>n<=11)));
 await ck('#redo');await p.mouse.move(...point(410,302));await shot('width-tool');
 await p.locator('#localOpts button').filter({hasText:'首尾宽度'}).click();
 await p.locator('#fields input').nth(0).fill('3');await p.locator('#fields input').nth(1).fill('16');await ck('#accept');
 assert(await ev(()=>Math.abs(active().radii[0]-1.5)<.001&&Math.abs(active().radii.at(-1)-8)<.001));
 await ck('#paintErase');await p.selectOption('[aria-label="擦除范围"]','water');await drag(570,264,570,337);
 assert(await ev(()=>{const [a,z]=doc.features;return doc.features.length===2&&a.pts.at(-1)[0]<z.pts[0][0]&&z.radii[0]>a.radii.at(-1)&&a.radii[0]===1.5&&z.radii.at(-1)===8}));
 await tool('river');await p.selectOption('select[title="河宽模式"]','flat');await drag(90,400,380,420);
 assert(await ev(()=>active().radii.every(v=>v===11)));
 await p.locator('[data-tool=river]').click({button:'right'});
 await p.locator('#menu button').filter({hasText:'曲线'}).click();
 await p.selectOption('select[title="河宽模式"]','flow');
 await click(130,510);await click(310,460);await click(410,565);await click(645,490);
 await ck('#undo');assert.equal(await ev(()=>vertices.length),3);await ck('#redo');await ck('#finish');
 assert(await ev(()=>active().pts.length>4&&active().radii.length===active().pts.length));
 await tool('road');await click(60,90);await click(110,130);await tool('rail');
 assert(await ev(()=>drawPreset==='road'&&vertices.length===2));await ck('#cancelDrawing');
 assert(await ev(()=>!doc.layers.some(l=>l.style==='road')));
 await click(100,180);await click(280,150);await click(890,200);await p.keyboard.press('Enter');
 assert(await ev(()=>layerBy(active().layerId).style==='road'));await tool('rail');
 await click(100,200);await click(450,250);await ck('#finish');
 assert(await ev(()=>layerBy(active().layerId).style==='rail'));
 await ck('#undo');assert(await ev(()=>!doc.layers.some(l=>l.style==='rail')));await ck('#redo');
 await tool('marker');await ck('.signPicker');await shot('sign-library');
 console.log('Available symbols',await ev(()=>[Object.keys(signsByKey).length,signTools.length]));
 assert(await ev(()=>Object.values(signsByKey).every(s=>CSS.supports('offset-path','path("'+s.d+'")'))));
 await p.locator('.signSide button').filter({hasText:'线和面'}).click();
 await ck('[data-sign=province]');await click(220,60);await click(460,80);await ck('#finish');
 assert(await ev(()=>layerBy(active().layerId).style==='province'&&layerDashes('province').length===6));
 await tool('marker');await ck('.signPicker');
 await p.fill('.signSearch input','灯塔');await ck('[data-sign=lighthouse]');await click(770,90);await click(810,130);
 assert(await ev(()=>doc.features.filter(o=>o.icon==='lighthouse').length===2));
 await ck('.signPicker');await ck('.newSign');await p.fill('#fields input[type=text]','港务局');
 const sketch=await p.locator('.sketch canvas').boundingBox();await p.mouse.move(sketch.x+20,sketch.y+140);await p.mouse.down();await p.mouse.move(sketch.x+100,sketch.y+25,{steps:12});await p.mouse.move(sketch.x+168,sketch.y+155,{steps:12});await p.mouse.up();await ck('#accept');
 assert(await ev(()=>doc.symbols?.length===1));await click(360,190);
 assert(await ev(()=>active().icon===doc.symbols[0].key));
 await ev(()=>{doc={...doc,legend:true};requestPaint()});await shot('drawing-board');
 await ev(()=>{enter('west',false);view={x:W/2,y:H/2,s:1};requestPaint()});await shot('area-map');
 const scoped=await ev(()=>{
  const im=document.createElement('canvas');im.width=W;im.height=H;const c=im.getContext('2d');
  drawMap(c,W,H,view,false,true,true);
  const svg=drawMap(null,W,H,view,true,true,true);
  return [Array.from(c.getImageData(650,300,1,1).data),Array.from(c.getImageData(180,300,1,1).data),!svg.includes('河东')&&!svg.includes('灯塔'),svg.includes('港务局'),svg.includes('clipPath')]
 });
 console.log('Unmarked neighbouring land / clipped labels',scoped);
 assert.deepEqual(scoped[0],[255,255,255,255]);assert.deepEqual(scoped[1],[37,126,167,255]);assert(scoped.slice(2).every(Boolean));
 await ev(()=>{dirty=false});await ck('#copySpace');await p.fill('#fields input','海湾标绘');await ck('#accept');await ck('#columns');assert(await ev(()=>dirty));
 const checks=await ev(()=>{
  const save=JSON.stringify(snapshot());loadProject(blank('另一个工程'));
  const isolated=!spaceCatalog.some(s=>s.label==='海湾标绘');loadProject(JSON.parse(save));
  const restore=spaceCatalog.some(s=>s.label==='海湾标绘'&&workspaceName===s.key)&&panes.compact&&scope==='west'&&symbolFor(doc.symbols[0].key).name==='港务局';
  let denied=false;try{let bad=JSON.parse(save);bad.symbols[0].d='M2 4"/><script>';checkDocument(bad)}catch{denied=true}
  const r={type:'river',id:'main',pts:[[1,1],[1,20],[1,50],[1,80],[1,100]],width:1},t={...r,id:'branch',pts:[[40,20],[1,50]]},canal={...r,canal:true,id:'canal'};
  doc={...doc,features:[r,canal]};const plain=riverRadii(r);doc={...doc,features:[r,canal,t]};const flow=riverRadii(r);
  const legacy=flow[0]===plain[0]&&flow.at(-1)>plain.at(-1)&&riverRadii(canal).every(v=>v===.5)&&!r.radii;
  setLayer('river',{taperLegacy:false});
  return {isolated,restore,denied,legacy,toggle:riverRadii(r).every(v=>v===.5)}
 });
 console.log(checks);assert(Object.values(checks).every(Boolean));
 await tool('marker');await ck('.signPicker');await ck('.newSign');
 await p.locator('#fields input[type=file]').setInputFiles({name:'outline.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M2 20L12 4L22 20Z"/></svg>')});
 await p.waitForFunction(()=>$('fields').querySelector('textarea').value.includes('M2 20'));await ck('#accept');
 assert(await ev(()=>doc.symbols.at(-1).name==='outline'));
 await p.setViewportSize({width:960,height:650});await tool('river');await shot('compact');
 assert(await ev(()=>!!W&&$('options').scrollWidth<=$('options').clientWidth&&$('save').getBoundingClientRect().right<innerWidth));
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
