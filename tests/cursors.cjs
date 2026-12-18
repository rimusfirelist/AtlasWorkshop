const assert=require('node:assert/strict');
const {chromium}=require('playwright'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
 for(const scale of [1,1.5,2]){
  const p=await browser.newPage({offline:true,deviceScaleFactor:scale,viewport:{width:1380,height:880}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.setDefaultTimeout(4500);
  await p.goto(require('node:url').pathToFileURL(path.resolve('web/index.html')).href);await p.locator('#galleryQuick').click();
  const ev=fn=>p.evaluate(fn),tool=k=>p.evaluate(k=>choosePreset(k),k);
  const icon=async name=>assert.equal(await ev(()=>hud.dataset.icon),name);
  const key=p.keyboard,mouse=p.mouse,ring=()=>ev(()=>!$('pointer').hidden);
  const frame=()=>ev(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  await ev(()=>{
   const map=blank('双岸',900,600);map.legend=false;map.rings=[[[0,0],[900,0],[900,600],[0,600]]];
   map.regions=[0,1].map(i=>({id:'r'+i,parent:'',name:i?'右岸':'左岸',color:'#abd5bb',x:150+i*450,y:110,rings:[[[i*450,0],[450+i*450,0],[450+i*450,600],[i*450,600]]]}));
   loadProject(map);choosePreset('land');view={x:450,y:300,s:1.25};requestPaint()
  });
  await frame();
  const box=await p.locator('#hud').boundingBox(),x=Math.floor(box.x+box.width/2),y=Math.floor(box.y+box.height/2);
  await mouse.move(x-1,y);await icon('brush');assert(await ring());
  const center=await ev(()=>{const r=$('pointer').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});
  assert(Math.hypot(center[0]-x+1,center[1]-y)<.1);
  await key.down('Alt');await icon('sample');assert(!await ring());
  assert.match(await ev(()=>getComputedStyle(hud).cursor),/ 6 26, crosshair$/);
  await p.waitForSelector('.sampleTip:not([hidden])');
  assert.match(await p.textContent('.sampleTip'),/左岸/);
  await mouse.click(x-1,y);assert.equal(await ev(()=>landOwner),'r0');
  await mouse.click(x+1,y);assert.equal(await ev(()=>landOwner),'r1');
  assert.equal(await ev(()=>dirty),false);
  await key.up('Alt');await icon('brush');assert(await ring());
  assert(await ev(()=>sampleTip.hidden));
  // Compare the raw, unsnapped coordinates with what is actually stored.
  await tool('point');await icon('point');await mouse.move(x+6,y);
  await p.waitForSelector('#snapMark:not([hidden])');
  const snap=await ev(()=>{const r=snapMark.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});
  assert(Math.abs(snap[0]-box.x-box.width/2)<.1);
  await key.down('Shift');await frame();assert(await ev(()=>snapMark.hidden));
  await mouse.click(x+6,y);
  assert(await ev(()=>Math.abs(doc.features.at(-1).x-sample(mapPointer)[0])<.0001));
  await key.up('Shift');await mouse.move(x+6,y+50);await frame();
  await mouse.click(x+6,y+50);assert.equal(await ev(()=>doc.features.at(-1).x),450);
  await tool('measure');await icon('measure');
  await key.down('Space');await icon('pan');await mouse.down();await icon('drag');
  await key.up('Space');await icon('drag');await mouse.up();await icon('measure');
  await key.down('e');await icon('erase');await p.waitForTimeout(270);await key.up('e');await icon('measure');
  await ev(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'CapsLock',bubbles:true,modifierCapsLock:true})));
  await icon('precise');assert.match(await ev(()=>getComputedStyle(hud).cursor),/ 16 16, crosshair$/);
  await ev(()=>document.body.dispatchEvent(new KeyboardEvent('keyup',{key:'CapsLock',bubbles:true})));await icon('measure');
  if(scale===1){
   const shapes=await ev(async()=>{
    const bad=[],c=document.createElement('canvas');c.width=c.height=33;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    for(const [k,css] of Object.entries(mapCursors)){
     if(!css.startsWith('url('))continue;
     const [,url,x,y]=css.match(/url\("([^"]+)"\) (\d+) (\d+)/);
     const im=new Image();im.src=url;await im.decode();
     ctx.clearRect(0,0,33,33);ctx.drawImage(im,0,0);
     const alpha=ctx.getImageData(+x,+y,1,1).data[3];
     if(im.width!==33||im.height!==33||!ctx.getImageData(0,0,33,33).data.some(n=>n)||(k==='pen'?alpha<220:alpha>16))bad.push([k,alpha]);
    }
    return bad
   });
   assert.deepEqual(shapes,[]);
   const missing=await ev(()=>Object.keys(tools).filter(k=>{chooseTool(k);return !mapCursors[hud.dataset.icon]}));
   assert.deepEqual(missing,[]);
   await tool('land');await ev(()=>setTip('fill'));await icon('fill');assert(!await ring());
   await ev(()=>setTip('bezier'));await icon('pen');await mouse.down();await icon('precise');
   await mouse.up();await icon('pen');await key.press('Escape');
   await tool('box');await icon('box');await ev(()=>{lassoMode=true;localOptions()});await icon('lasso');
   await tool('width');await key.down('Alt');await icon('narrow');await key.up('Alt');await icon('width');
   await tool('elevate');await key.down('Alt');await icon('sample');await key.down('Shift');await icon('lower');assert(await ring());assert(await ev(()=>sampleTip.hidden));
   await key.up('Shift');await icon('sample');await key.up('Alt');
   await tool('land');await ev(()=>setTip('free'));await key.down('Alt');await icon('sample');
   await mouse.move(4,4);await frame();assert(!await ring());assert(await ev(()=>sampleTip.hidden));
   await mouse.move(x,y);await icon('sample');await ev(()=>window.dispatchEvent(new Event('blur')));
   assert(!await ring());assert(await ev(()=>sampleTip.hidden));await key.up('Alt');
   await key.press('Control+k');await p.getByText('选择与显示',{exact:true}).click();
   await p.getByLabel('始终使用精确十字').check();await p.locator('#accept').click();
   await mouse.move(x,y);await icon('precise');assert(!await ring());
   await key.down('Alt');await icon('precise');await p.waitForSelector('.sampleTip:not([hidden])');await key.up('Alt');
   await p.reload();await p.locator('#galleryQuick').click();await mouse.move(x,y);await icon('precise');
  }
  assert.deepEqual(errors,[]);
  console.log('Cursor hotspots, sampling and snapping passed at '+scale+'x');
  await p.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
