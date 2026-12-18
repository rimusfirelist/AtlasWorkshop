// Simulate the desktop bridge without loading a vendor driver or using a real stylus.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const page=await browser.newPage({offline:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.driverRequests=[];
   const bridge=new EventTarget();
   bridge.postMessage=m=>{if(m.cmd==='driver')window.driverRequests.push(m.value)};
   window.chrome??={};Object.defineProperty(window.chrome,'webview',{value:bridge});
   if(!localStorage.getItem('atelier.preferences'))localStorage.setItem('atelier.preferences',JSON.stringify({driver:'wintab',gamma:1.25}))
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'../web/index.html')).href);await page.locator('#galleryQuick').click();
  const requests=()=>page.evaluate(()=>window.driverRequests);
  const choose=mode=>page.locator('#fields select').first().selectOption(mode);
  assert.deepEqual(await requests(),['auto']);
  assert.equal(await page.evaluate(()=>tablet.gamma),1.25);
  for(let i=0;i<5;i++){
   await page.click('#tablet');await choose('wintab');await page.click('#cancel');
   await page.click('#tablet');await page.click('#accept');
   await page.keyboard.press('Control+k');await page.click('#cancel')
  }
  assert.deepEqual(await requests(),['auto']);
  const sample=()=>page.evaluate(()=>{
   host.dispatchEvent(new MessageEvent('message',{data:{type:'pressure',value:.95}}));
   return [readPressure({pointerType:'pen',pressure:.5}),readPressure({pointerType:'mouse',pressure:.5})]
  });
  assert.deepEqual(await sample(),[.5,1]);
  await page.click('#tablet');await choose('wintab');await page.click('#accept');
  assert.deepEqual(await requests(),['auto','wintab']);assert.deepEqual(await sample(),[.95,.95]);
  await page.click('#tablet');await page.click('#accept');
  assert.deepEqual(await requests(),['auto','wintab']);
  await page.click('#tablet');await choose('ink');await page.click('#accept');
  assert.deepEqual(await requests(),['auto','wintab','ink']);assert.deepEqual(await sample(),[.5,1]);
  await page.click('#tablet');await choose('wintab');await page.click('#accept');
  await page.reload();await page.locator('#galleryQuick').click();assert.deepEqual(await requests(),['auto']);
  assert.deepEqual(errors,[]);console.log('Automatic input, legacy preference, cancel, repeated settings, opt-in WinTab and restart passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
