const assert=require('node:assert/strict'),{chromium}=require('playwright'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
 require('node:fs').mkdirSync('dist',{recursive:true});
 const p=await b.newPage({viewport:{width:1430,height:920},offline:true}),errors=[];
 p.on('pageerror',e=>{console.log(e);errors.push(e.message)});p.setDefaultTimeout(7000);
 await p.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../web/index.html')).href);await p.locator('#galleryQuick').click();
 const ev=f=>p.evaluate(f),btn=name=>p.getByRole('button',{name,exact:true}).first().click();
 const tests=await ev(()=>{
  let d={nx:6,ny:6,x:-7,y:-6,cell:2,z:Array.from({length:36},(_,i)=>16-Math.floor(i/6)-i%6)};
  let flow=drainage(d),a=catchment(d,35),h=contourPaths(d,2),r=readASC(writeASC(d,1000),1000);
  const pit={...d,z:d.z.map((v,i)=>i===14?1:v)};
  return [flow.acc[35]===36,area(a)===144,h.length===4,h.every(l=>l.pts.length>=2),streamLines(d,2).length>0,drainage(pit).raised===1,
    JSON.stringify(r.z)===JSON.stringify(d.z),r.x===d.x&&r.y===d.y,r.cell===d.cell]
 });
 console.log('D8 catchment area, contours, river, depression and ASC',tests);assert(tests.every(Boolean));
 if(process.argv[2]){
  await p.locator('#choose').setInputFiles(path.resolve(process.argv[2]));await p.waitForFunction(()=>doc.features.length>500)
 }else await ev(()=>loadProject({...blank(),rings:[[[50,50],[1550,50],[1550,1050],[50,1050]]]}));
 await p.click('[data-space=relief]');await btn('推演高程…');await p.click('#accept');await ev(()=>fit());
 assert(await ev(()=>validGrid(doc.dem)&&drawMap(null,700,550,view,true).includes('data:image/png')));
 const start=await ev(()=>{let d=doc.dem;return screen(...cellPoint(d,d.z.indexOf(gridStats(d).max)))}),rect=await p.locator('#hud').boundingBox();
 await p.click('[data-tool=elevate]');
 await p.mouse.click(rect.x+start[0],rect.y+start[1]);
 assert(await ev(()=>past.length===2&&doc.dem.z!==past.at(-1).doc.dem.z));
 await p.keyboard.press('Control+z');await btn('等高线…');await p.click('#accept');await btn('生成河网…');await p.click('#accept');
 assert(await ev(()=>doc.features.some(o=>o.generated==='d8')&&doc.features.some(o=>o.attrs?.高程_m)));
 await p.click('[data-tool=pour]');await p.mouse.click(rect.x+start[0],rect.y+start[1]);await btn('生成汇水区');await btn('生成分水界');
 console.log(await ev(()=>[checkDocument(JSON.parse(JSON.stringify(snapshot()))).features.length,doc.layers.length,$('load').textContent]));
 await p.waitForTimeout(200);await p.screenshot({path:'dist/terrain.png'});assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
