// Rebuild the manual from the in-app, synthetic projects only. No profile or external input.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1410,height:910}}),errors=[];
  p.on('pageerror',e=>{console.error(e.message,e.stack);errors.push(e.message)});
  const out='web/guide';fs.mkdirSync(out,{recursive:true});fs.mkdirSync('dist',{recursive:true});
  p.setDefaultTimeout(5500);
  await p.goto(require('node:url').pathToFileURL(path.resolve('web/index.html')).href);await p.locator('#galleryQuick').click();
  const ev=fn=>p.evaluate(fn);
  const write=(k,data)=>fs.writeFileSync(path.join(out,k+'.webp'),Buffer.from(data.split(',')[1],'base64'));
  async function shot(k,sel){
   await p.waitForTimeout(250);
   const png=sel?await p.locator(sel).screenshot():await p.screenshot();
   fs.writeFileSync('dist/'+k+'063.png',png);
   const data=await p.evaluate(async src=>{
    const im=new Image();im.src=src;await im.decode();
    const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
    c.getContext('2d').drawImage(im,0,0);return c.toDataURL('image/webp',.87)
   },'data:image/png;base64,'+png.toString('base64'));
   write(k,data);console.log(k,Math.round(data.length*.75/1024)+' KB')
  }
  for(const key of await ev(()=>Object.keys(tutorials))){
   await p.evaluate(k=>{
    const o=lessonMap(k);loadProject(o);loadWorkspace(tutorials[k].space);resize();fit();
    if(k==='coast')choosePreset('land');
   },key);
   await p.waitForTimeout(350);
   const data=await ev(()=>{
    const c=document.createElement('canvas');c.width=425;c.height=250;
    const ctx=c.getContext('2d'),[x,y,w,h]=doc.bounds;
    asMap({...doc,legend:false},'',()=>drawMap(ctx,c.width,c.height,{x:x+w/2,y:y+h/2,s:Math.min(c.width/w,c.height/h)},false,true,true));
    return c.toDataURL('image/webp',.84)
   });
   write(key,data);
   if(key==='trains')await ev(()=>updateTrip('path'));
   if(key==='district')await ev(()=>{enter('north');document.querySelector('.lessonNav .action').click()});
   if(key==='eras')await p.selectOption('#timePanel select','founding');
   await shot(key+'-map');
   if(key==='coast'){
    await p.keyboard.press('F5');await shot('brushes','#brushSettings');await p.keyboard.press('Escape')
   }
  }
  await ev(()=>openExample());await shot('selection','.examplesWindow');
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
