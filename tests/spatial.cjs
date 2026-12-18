// Offline regression tests. Optional command-line argument: a local .atlas file.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1450,height:940},offline:true});
  const errors=[];
  p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../web/index.html')).href);await p.locator('#galleryQuick').click();
  const ev=fn=>p.evaluate(fn),ck=s=>p.locator(s).first().click(),tool=k=>ck('[data-tool="'+k+'"]');
  for(const [csv,position] of [
   ['名称,X, X ,Y\r\n长安,120,350,300','第 1 行的第 2 列和第 3 列'],
   ['x,y,x\r\n1,2,99','第 1 行的第 1 列和第 3 列'],
   ['x,  ,y\r\n1,99,2','第 1 行的第 2 列'],
   ['x,y\r\n\r\n1','第 3 行的第 2 列'],
   ['name,x,y\n"港\n湾",1,2\n城,3','第 3 行的第 3 列'],
   ['x,y\n1,2,3','第 2 行的第 3 列'],
   ['x,y\n1,"2','第 2 行的第 2 列']
  ]){
   const message=await p.evaluate(s=>{try{parseCSV(s)}catch(e){return e.message}},csv);
   assert.equal(message,'CSV 文件中的数据有误，请检查'+position+'。',csv);
  }
  assert.deepEqual(await ev(()=>parseCSV(' x , y , name \r\n1,2, 港口 ')),[{x:'1',y:'2',name:' 港口 '}]);
  const test=await ev(()=>{
   const rectangle=(a,b,c,d)=>[[[a,b],[c,b],[c,d],[a,d]]];
   const poly={rings:rectangle(0,0,10,10)},poly2={rings:rectangle(5,0,15,10)};
   const line={pts:[[0,0],[10,0]]},point={x:0,y:0};
   const b1=bufferShape(poly,1),b2=bufferShape(poly,-1);
   const pieces=partitionRings(poly.rings,[[4,-1],[7,3],[5,11]]);
   const lakePieces=partitionRings([...poly.rings,...rectangle(1,1,3,3)],[[5,-1],[5,11]]);
   const shared=area(pieces[0])+area(pieces[1])===100&&area(combine(pieces.map(rings=>({rings})),'keep'))===0&&area(lakePieces[0])+area(lakePieces[1])===96;
   const within=zoneStats(rectangle(0,0,10,10),[{pts:[[-5,5],[12,5]]},poly2,{x:3,y:3},{x:22,y:2}]);
   const donut={rings:[...rectangle(0,0,100,100),...rectangle(20,20,80,80),...rectangle(40,40,60,60)]};
   let raw=exportGeometry([{...donut,id:'x',type:'lake',name:'a&b',attrs:{text:'A'}}],false);
   let geo=spatialData(raw,false)[0];
   const data=parseCSV('x,y,title\r\n-3,1,"a,b"\r\n2,3,"a""b\nc"\r\n');
   const g={x:100,y:200,lon:21,lat:40},p=[-7,5];
   return {shared,zone:within.km===10&&within.sq===50&&within.n===3,positive:Math.abs(area(b1)-143.14)<.2,negative:area(b2)===64,line:Math.abs(area(bufferShape(line,1))-23.14)<.2,disk:Math.abs(area(bufferShape(point,1))-3.14)<.01,
    cut:area(combine([poly,poly2],'cut'))===50,keep:area(combine([poly,poly2],'keep'))===50,merge:area(combine([poly,poly2],'add'))===150,
    polygon:raw.features[0].geometry.type==='MultiPolygon'&&area(geo.rings)===6800&&!contains(geo.rings,[25,25])&&contains(geo.rings,[51,51]),
    cells:data[0].title==='a,b'&&data[1].title==='a"b\nc',geo:distance(p,projectCoord(projectCoord(p,true,g),false,g))<.0001,
    intersection:intersects({pts:[[-1,4],[15,4]]},poly.rings)&&intersects({pts:[[-1,4],[4,-8]]},poly.rings)&&!intersects({pts:[[-1,4],[4,-21]]},poly.rings)}
  });
  console.log('Geometry and exchange',test);for(const [k,v] of Object.entries(test))assert.ok(v,k);
  await ck('[data-pane=layers]');await ck('#newLayer');await p.selectOption('#fields select','road');await ck('#accept');
  const r=await p.locator('#hud').boundingBox(),click=(x,y)=>p.mouse.click(x+r.x,y+r.y);
  const drag=async(x,y,u,v)=>{await p.mouse.move(x+r.x,y+r.y);await p.mouse.down();await p.mouse.move(u+r.x,v+r.y,{steps:6});await p.mouse.up()};
  await click(160,200);await click(370,200);await click(560,310);await p.keyboard.press('Enter');
  assert.ok(await ev(()=>active().pts.length===3&&layerBy(keyOf(active())).style==='road'));
  await tool('node');await click(240,200);assert.equal(await ev(()=>active().pts.length),4);
  await drag(240,200,245,258);assert.ok(await ev(()=>distance(active().pts[1],world(245,258))<1));
  await p.keyboard.press('Delete');assert.equal(await ev(()=>active().pts.length),3);
  await click(370,200);await p.getByRole('button',{name:'断开',exact:true}).click();assert.equal(await ev(()=>doc.features.length),2);
  await p.keyboard.press('Control+z');assert.equal(await ev(()=>doc.features.length),1);
  await tool('point');await click(430,310);await tool('polygon');await click(120,160);await click(750,140);await click(760,450);await click(162,420);await p.keyboard.press('Enter');
  await p.locator('#properties button').filter({hasText:'缓冲区'}).first().click();await ck('#accept');
  assert.equal(await ev(()=>doc.features.length),4);
  await tool('box');await drag(100,130,780,470);assert.equal(await ev(()=>selection.size),4);
  await p.keyboard.press('F6');await p.fill('#tableQuery','道路');assert.equal(await p.locator('tbody tr').count(),1);
  await p.locator('tbody td').nth(1).dblclick();await p.fill('#fields input','山间路');await ck('#accept');
  await p.fill('#tableQuery','山间路');assert.equal(await p.locator('tbody tr').count(),1);
  await p.keyboard.press('Escape');await ck('#tableBtn');
  const uploadCSV=csv=>p.locator('#dataFile').setInputFiles({name:'points.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await uploadCSV('name,X, X ,Y\r\n长安,120,350,300');
  const dialog=p.locator('#modal');
  await dialog.getByText('CSV 导入失败',{exact:true}).waitFor();
  assert.equal(await dialog.locator('#fields').innerText(),'CSV 文件中的数据有误，请检查第 1 行的第 2 列和第 3 列。');
  assert.equal(await ev(()=>doc.features.length),4);
  await dialog.getByRole('button',{name:'关闭',exact:true}).click();
  assert.ok(await dialog.isHidden());
  await uploadCSV('name,Y,X\r\n\r\n长安,300,abc');
  await ck('#accept');
  assert.equal(await dialog.locator('#dialogError').innerText(),'CSV 文件中的数据有误，请检查第 3 行的第 3 列。');
  await ck('#cancel');
  await uploadCSV('name,X,Y,pop\r\n"港,湾",120,300,10\r\n航站,124,310,30');
  await ck('#accept');assert.equal(await ev(()=>doc.features.length),6);
  const extra=await ev(()=>{
   const raw=JSON.stringify(snapshot());loadProject(JSON.parse(raw));
   const base=doc,svg=outputScene('svg','all',1000),dom=new DOMParser().parseFromString(svg,'image/svg+xml');
   let denied=false;try{checkDocument({...doc,features:doc.features.concat({...doc.features[0],id:'bad',layerId:'x'})})}catch{denied=true}
   const visible=doc.layers.filter(l=>l.kind).length;
   const v=doc.features.at(-1);setLayer(v.layerId,{locked:true});let was=active();swap(v,{name:'forbidden'});
   return {valid:!dom.querySelector('parsererror')&&svg.includes('山间路'),count:visible===5&&doc.features.length===6,locked:feature(v.id).name!=='forbidden',denied,
    csv:csvFor(doc.features).includes('港,湾'),escape:csvValue('=1+1').includes("'=")}
  });
  console.log('UI and project',extra);for(let [k,v] of Object.entries(extra))assert.ok(v,k);
  await p.keyboard.press('Control+f');await p.locator('#fields input').fill('分级设色');await p.keyboard.press('Enter');
  await p.selectOption('#fields select:first-of-type >> nth=0',{label:'points · 点'});
  await ck('#accept');
  assert.ok(await ev(()=>doc.theme?.bins.length===2&&themeColor(doc.features.at(-1),'#000000')!=='#000000'));
  await p.keyboard.press('Control+r');await ck('#gridOn');
  assert.ok(await ev(()=>checkDocument(JSON.parse(JSON.stringify(snapshot()))).grid.show&&doc.rulers));
  const territoryTest=await ev(()=>{
   const test=blank('Districts',150,150,1),sq=(x,y,w)=>[[[x,y],[x+w,y],[x+w,y+w],[x,y+w]]];
   const make=(id,parent,rings)=>({id,parent,rings,color:'#e6ab96',name:id});
   test.rings=sq(0,0,150);
   test.regions=[make('parent','',sq(0,0,100)),make('offspring','parent',sq(75,75,40))];
   loadProject(test);enter('parent');highlight(reg('offspring'));tableFor('region');
   const filtered=tableRows().length===1&&tableRows()[0].id==='offspring';
   const mismatch=auditMap().length>0;
   correctExtent();$('accept').click();
   const fixed=Math.abs(area(reg('offspring').rings)-625)<.0001;
   rewind(false);const undo=area(reg('offspring').rings)===1600;
   enter('');applyShape('biome',sq(50,50,24));applyShape('unbiome',sq(50,50,12));
   const brush=area(doc.features.at(-1).rings)===432;
   const a=doc.regions[0];highlight(a);
   chooseTool('river');riverInk.profile='pressure';commitStroke({k:'river',pts:[[5,1],[10,5],[15,5]],radii:[.1,.3,.5]});
   const river=active();chooseTool('node');editNodeData({object:river,ring:0,j:1},[10,8]);
   const edited=active().pts[1][1]===8&&ribbonPath(active().pts,active().radii).endsWith('Z')&&active().radii[1]===.3;
   reverseLine();const reversed=active().radii[0]===.5;
   highlight(reg('offspring'));chooseTool('split');
   vertices=[[90,65],[90,125]];completeDrawing();$('accept').click();
   const divided=child('offspring').length===2&&currentRegions().length===2&&currentRegions().every(r=>contains(r.rings,[r.x,r.y]));
   rewind(false);const splitUndo=!child('offspring').length;
   const reload=checkDocument(JSON.parse(JSON.stringify(snapshot()))).features.length===2;
   showTable(false);return {divided,splitUndo,filtered,mismatch,fixed,undo,brush,edited,reversed,reload}
  });
  console.log('Corrections',territoryTest);for(let [k,v] of Object.entries(territoryTest))assert.ok(v,k);
  if(process.argv[2]){
   await p.locator('#choose').setInputFiles(path.resolve(process.argv[2]));
   await p.waitForFunction(()=>doc.features.length>10);await p.waitForTimeout(1250);
   console.log('Real document',await ev(()=>{
    const start=performance.now();showTable(true);const rows=tableRows();showTable(false);let t=performance.now();const flags=auditMap();let t2=performance.now();
    const d=checkDocument(JSON.parse(JSON.stringify(snapshot())));
    return [d.features.length,d.regions.length,rows.length,flags.length,Math.round(t-start)+'ms table',Math.round(t2-t)+'ms audit',Math.round(performance.now()-t2)+'ms save/open']
   }));
  }
  assert.deepEqual(errors,[]);console.log('Spatial checks passed')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
