// Run with Node.js and Playwright. The tests use a new offline browser context.
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
 const p=await browser.newPage({offline:true,viewport:{width:1480,height:960}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const wait=n=>p.waitForTimeout(n);
 await p.goto(pathToFileURL(path.join(__dirname,'../web/index.html')).href);await p.locator('#galleryQuick').click();
 p.setDefaultTimeout(4500);
const hi=async k=>p.click('[data-tool="'+k+'"]'),field=async(t,v)=>{let input=p.locator('#fields .row').filter({hasText:t}).locator('input').first();await input.fill(v)};
let r=await p.locator('#hud').boundingBox();
let draw=async(k,...pts)=>{await hi(k);let [x,y]=pts.shift();await p.mouse.move(x+r.x,y+r.y);await p.mouse.down();for(let [u,v] of pts)await p.mouse.move(u+r.x,v+r.y,{steps:14});await p.mouse.up();await wait(65)};
await hi('edge');await p.selectOption('#operation',{index:0});for(let [x,y] of [[110,120],[985,110],[981,705],[130,704]])await p.mouse.click(r.x+x,r.y+y);
await p.click('#finish');
assert(await p.evaluate(()=>contains(doc.rings,world(515,410))));
await draw('cut',[500,120],[500,210]);assert(!await p.evaluate(()=>contains(doc.rings,world(500,188))));
await p.click('#undo');assert(await p.evaluate(()=>contains(doc.rings,world(500,188))));await p.click('#redo');
await draw('land',[510,194],[530,218]);await draw('lake',[350,335],[425,358]);await draw('river',[364,266],[379,305],[381,341]);await draw('ridge',[240,265],[330,240],[412,251]);
await p.click('#paintErase');await p.selectOption('[aria-label="擦除范围"]','water');
await p.mouse.move(r.x+369,r.y+312);await p.mouse.down();await p.mouse.move(r.x+389,r.y+309,{steps:14});await p.mouse.up();await wait(65);
console.log('water split',await p.evaluate(()=>doc.features.map(f=>f.type)));assert(await p.evaluate(()=>doc.features.filter(f=>f.type==='river').length===2));
await hi('marker');await p.mouse.click(r.x+680,r.y+465);await field('名称','东岸');await p.click('#accept');
async function zone(n,fill){await p.click('#addRegion');await field('名称',n);if(fill)await p.check('#fields input[type=checkbox]');await p.click('#accept')}
await zone('甲',true);await p.click('#isolate');await zone('乙',false);
await p.click('[data-tool="edge"]');await p.selectOption('#operation',{index:3});
for(let [x,y] of [[0,0],[704,0],[704,810],[0,810]])await p.mouse.click(r.x+x+5,r.y+Math.min(y+2,760));await p.click('#finish');
console.log('regions',await p.evaluate(()=>doc.regions.map(z=>[z.name,z.rings.length,Math.round(area(z.rings))])));
await p.click('#isolate');await zone('丙',true);
assert.equal(await p.evaluate(()=>chain(regionId).length),3);
await p.evaluate(()=>enter(''));await p.evaluate(()=>{const b=JSON.stringify(snapshot());loadProject(JSON.parse(b));if(doc.regions.length!==3)throw new Error('save');});

 const tests=await p.evaluate(()=>{
  const a=doc.regions[0], b=doc.regions[1],c=doc.regions[2];
  const clipOk=Math.abs(area(bool(a.rings,b.rings,'keep'))-area(b.rings))<.1;
  const nestingOk=Math.abs(area(c.rings)-area(b.rings))<.1;
  const base=doc;
  const d={...b,id:'sibling',rings:[],name:'sibling'};doc={...doc,regions:doc.regions.concat(d)};
  regionId=d.id;scope=a.id;
  territory([[[0,0],[950,0],[950,1100],[0,1100]]],false);
  const sibling=reg(d.id),updated=reg(b.id);
  const separate=Math.abs(area(bool(updated.rings,sibling.rings,'keep')))<.1;
  const parentOk=Math.abs(area(bool(reg(c.id).rings,sibling.rings,'keep')))<.1;
  rewind(false);loadProject(base);
  const svg=outputScene('svg','all',1200);
  const svgOk=!new DOMParser().parseFromString(svg,'image/svg+xml').querySelector('parsererror');
  const pngOk=outputScene('png','all',900).toDataURL().startsWith('data:image/png;base64,');
  const handler=hud.setPointerCapture;hud.setPointerCapture=()=>{};
  let rect=hud.getBoundingClientRect();
  const event=(t,x,y,p)=>hud.dispatchEvent(new PointerEvent('pointer'+t,{pointerType:'pen',pointerId:2,buttons:t==='up'?0:1,clientX:rect.x+x,clientY:rect.y+y,pressure:p,bubbles:true}));
  chooseTool('river');event('down',350,465,.06);for(let j=1;j<36;j++)event('move',350+j*3,465+j*.7,j/36);event('up',455,490,0);
  const rad=doc.features.at(-1).radii, pen=rad.at(-1)>2*rad[0];
  rewind(false);hud.setPointerCapture=handler;
  const reference=doc;
  let rejected=false;
  try{loadProject({...doc,regions:[{...a,parent:a.id}]})}catch{rejected=true}
  return {clipOk,nestingOk,separate,parentOk,svgOk,pngOk,pen,rejected:rejected&&doc===reference}
 });
 console.log(tests);for(let [key,ok] of Object.entries(tests))assert(ok,key);
 assert.deepEqual(errors,[]);
 console.log('All checks passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
