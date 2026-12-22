// Run against the offline editor, including the real file picker and undo history.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

const message=(row,col)=>'CSV 文件中的数据有误，请检查第 '+row+' 行的第 '+col+' 列。';

async function grammar(page){
 const bad=[
  ['名称,X,Y\r\n长安,"120"0,300',2,2],['x,y\n12"0",3',2,1],
  ['x,y\n1, "2"',2,2],['x,y\n"1" ,2',2,1],['x,y\n1,"2""',2,2],
  ['x,"y"a\n1,2',1,2],['"x\n",y\n1,2',1,1],['x,y\n""',2,2],
  ['x,y\n1,2,',2,3],['x,y\n1,2\n3',3,2],['x,y\n\n"1\n2",3\n4,"5".',4,2],
  ['',1,1],['\n\r\n',1,1],['x\n1',1,2],['\nx,y\n',3,1],['x,y,\n1,2,3',1,3],
  ['x,y\n1,\0',2,2],['\uFEFF\uFEFFx,y\n1,2',1,1],['x,y\n1,\uFEFF2',2,2],
  ...['__proto__','constructor','prototype'].map(key=>['x, '+key+' ,y\n1,2,3',1,2])
 ];
 const actual=await page.evaluate(inputs=>inputs.map(s=>{
  try{parseCSV(s);return null}catch(e){return e.message}
 }),bad.map(([text])=>text));
 bad.forEach(([text,r,c],i)=>assert.equal(actual[i],message(r,c),JSON.stringify(text)));
 const parsed=await page.evaluate(()=>{
  const source={};
  const records=parseCSV('\uFEFF\r\n" x ",y,备注,编号\r1,2,"港\r\n湾,""南""",\n\n3,4,"", 001 \r\n',source);
  return {records,lines:source.rows,columns:[...source.columns]};
 });
 assert.deepEqual(parsed,{
  records:[{x:'1',y:'2',备注:'港\r\n湾,"南"',编号:''},{x:'3',y:'4',备注:'',编号:' 001 '}],
  lines:[3,5],columns:[['x',1],['y',2],['备注',3],['编号',4]]
 });
 const limits=await page.evaluate(async()=>{
  const wide=n=>Array.from({length:n},(_,i)=>'k'+i).join(',')+'\n'+','.repeat(n-1);
  const rejected=fn=>{try{fn()}catch(e){return e.message}};
  let size;
  try{await readCSV({size:16*1024*1024+1})}catch(e){size=e.message}
  return {
   size,fields:Object.keys(parseCSV(wide(256))[0]).length,
   columns:rejected(()=>parseCSV(wide(257))),
   rows:rejected(()=>parseCSV('x,y\n'+'1,2\n'.repeat(100001))),
   cells:rejected(()=>parseCSV('a,b,c,d,e,f,g,h,i,j,k\n'+',,,,,,,,,,\n'.repeat(90910)))
  }
 });
 assert.match(limits.size,/16 MiB/);
 assert.equal(limits.fields,256);
 assert.match(limits.columns,/256/);
 assert.match(limits.rows,/10 万行/);
 assert.match(limits.cells,/100 万个单元格/);
}

async function coordinates(page){
 const invalid=['',' ','\t','-','+1','1.','.5','1e2','0xff','0b11','0o10','1,200','１２','−1',
  'NaN','Infinity','--2',' 1 2 ','1\n','\r2','10000000.00001','-10000000.0000000000001','9'.repeat(400)];
 const actual=await page.evaluate(values=>values.map(value=>{
  try{return csvNumber(value,1e7,4,3)}catch(e){return e.message}
 }),invalid);
 invalid.forEach((s,i)=>assert.equal(actual[i],message(4,3),JSON.stringify(s)));
 assert.deepEqual(await page.evaluate(()=>['0','-001.50',' \t12.34 ','10000000.0','-10000000']
  .map(s=>csvNumber(s,1e7,1,1))),[0,-1.5,12.34,1e7,-1e7]);
 const geo=await page.evaluate(()=>{
  const original=doc;
  try{
   doc={...doc,km:1,geo:{lon:0,lat:0,x:0,y:0}};
   const point=(lon,lat)=>{
    const source={},rows=parseCSV('纬度,经度\n\n'+lat+','+lon,source);
    try{
     const [{x,y}]=csvPoints(rows,source,'经度','纬度','',true);
     return [x,y]
    }catch(e){return e.message}
   };
   const ends=[point(-180,90),point(180,-90)],expected=[projectCoord([-180,90]),projectCoord([180,-90])];
   const outside=[point('180.00000000000000001',0),point(0,'-90.00000001')];
   doc={...doc,km:0.00001};
   return {ends,expected,outside,projected:[point(1,0),point(0,-1)]}
  }finally{doc=original}
 });
 assert.deepEqual(geo.ends,geo.expected);
 assert.deepEqual(geo.outside,[message(3,2),message(3,1)]);
 assert.deepEqual(geo.projected,[message(3,2),message(3,1)]);
}

// Seeded round trips and mutations. Use an independent encoder, not the app's exporter.
async function randomized(page){
 let seed=0xC5A;
 const choose=a=>a[(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%a.length];
 const quote=s=>'"'+s.replace(/"/g,'""')+'"';
 const samples=[],mutations=[];
 for(let i=0;i<500;i++){
  const value=()=>Array.from({length:choose([0,1,3,9,20])},()=>choose(['长','安','0',' 🗺','\t',' ','"',',','\r','\n','\r\n'])).join('');
  const cells=[value(),value(),value()],eol=choose(['\n','\r\n','\r']);
  const encoded=cells.map(s=>/[,"\r\n]/.test(s)||choose([true,false])?quote(s):s);
  const header='a,b,c'+eol;
  samples.push([header+encoded.join(',')+choose(['',eol]),{a:cells[0],b:cells[1],c:cells[2]}]);
  const index=choose([0,1,2]),prefix=header+encoded.slice(0,index).map(s=>s+',').join('');
  for(const broken of [quote(cells[index])+choose(['0',' ','.','a']),'12"0"',quote(cells[index]).slice(0,-1)]){
   mutations.push([prefix+broken,index+1])
  }
 }
 const actual=await page.evaluate(inputs=>inputs.map(s=>parseCSV(s)),samples.map(([s])=>s));
 samples.forEach(([s,record],i)=>assert.deepEqual(actual[i],[record],JSON.stringify(s)));
 const rejected=await page.evaluate(inputs=>inputs.map(s=>{
  try{parseCSV(s);return null}catch(e){return e.message}
 }),mutations.map(([s])=>s));
 mutations.forEach(([s,c],i)=>assert.equal(rejected[i],message(2,c),JSON.stringify(s)));
 console.log('CSV randomized checks passed',samples.length,'round trips,',mutations.length,'mutations');
}

(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1450,height:940},offline:true});
  const errors=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(pathToFileURL(path.resolve(__dirname,'../web/index.html')).href);
  if(await page.locator('#galleryQuick').count())await page.click('#galleryQuick');
  const dialog=page.locator('#modal');
  const upload=async text=>{
   await page.locator('#dataFile').setInputFiles({name:'points.CSV',mimeType:'text/csv',buffer:Buffer.from(text)});
   await dialog.waitFor();
  };
  const snapshot=()=>page.evaluate(()=>({doc,past:past.length,future:future.length,layer,selection:[...selection]}));
  const initial=await snapshot();
  await upload('名称,X,Y\r\n长安,"120"0,300');
  assert.equal(await page.locator('#caption').innerText(),'CSV 导入失败');
  assert.equal(await page.locator('#fields').innerText(),message(2,2));
  assert.ok(await page.locator('#accept').isHidden());
  await dialog.getByRole('button',{name:'关闭',exact:true}).click();
  assert.deepEqual(await snapshot(),initial);
  await grammar(page);
  await coordinates(page);
  await randomized(page);

  await upload(Buffer.from([0x78,0x2c,0x79,0x0a,0x31,0x2c,0xc3,0x28]));
  assert.match(await page.locator('#fields').innerText(),/UTF-8/);
  await page.keyboard.press('Escape');
  await upload('名称,Y,X\n"港\n湾",3,4\n\n长安,300,0x78');
  await page.click('#accept');
  assert.equal(await page.locator('#dialogError').innerText(),message(4,3));
  await page.click('#cancel');
  assert.deepEqual(await snapshot(),initial);

  await upload('X,Y,经度,纬度\n1,2,3,4');
  const selects=page.locator('#fields select');
  assert.deepEqual(await selects.evaluateAll(list=>list.map(s=>s.value)),['local','','','']);
  await selects.nth(1).selectOption('X');
  await selects.nth(2).selectOption('X');
  await page.click('#accept');
  assert.match(await page.locator('#dialogError').innerText(),/不同/);
  await page.click('#cancel');
  assert.deepEqual(await snapshot(),initial);

  await upload('经度,纬度\n120,91');
  assert.deepEqual(await selects.evaluateAll(list=>list.map(s=>s.value)),['geo','经度','纬度','']);
  await page.click('#accept');
  assert.equal(await page.locator('#dialogError').innerText(),message(2,2));
  await page.click('#cancel');
  assert.deepEqual(await snapshot(),initial);

  await upload('\uFEFF名称,北,东,name,备注\r\n长安,300,"120",Chang’an,"城,门"\r\n洛阳,-3.5,001.123456,Luoyang,"南""门"');
  await selects.nth(1).selectOption('东');
  await selects.nth(2).selectOption('北');
  await selects.nth(3).selectOption('名称');
  await page.click('#accept');
  await dialog.waitFor({state:'hidden'});
  const result=await snapshot();
  assert.equal(result.doc.layers.length,initial.doc.layers.length+1);
  assert.equal(result.doc.features.length,initial.doc.features.length+2);
  assert.equal(result.past,initial.past+1);
  assert.deepEqual(result.doc.features.slice(-2).map(({x,y,name,attrs})=>({x,y,name,attrs})),[
   {x:120,y:300,name:'长安',attrs:{北:'300',东:'120',name:'Chang’an',备注:'城,门'}},
   {x:1.1235,y:-3.5,name:'洛阳',attrs:{北:'-3.5',东:'001.123456',name:'Luoyang',备注:'南"门'}}
  ]);
  const exported=await page.evaluate(()=>parseCSV(csvFor(doc.features.slice(-2))));
  assert.deepEqual(exported.map(r=>[r.名称,r.X,r.Y,r.属性_备注]),[['长安','120','300','城,门'],['洛阳','1.1235','-3.5','南"门']]);
  await page.keyboard.press('Control+z');
  assert.deepEqual((await snapshot()).doc,initial.doc);
  assert.deepEqual(errors,[]);
  console.log('CSV checks passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
