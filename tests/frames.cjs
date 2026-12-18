// Count canvas operations instead of relying on machine-specific FPS.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  for(const motion of ['no-preference','reduce']){
   const page=await b.newPage({reducedMotion:motion,viewport:{width:1280,height:800}});
   await page.goto(pathToFileURL(path.join(__dirname,'../web/index.html')).href+'?touch=1');await page.locator('#galleryQuick').click();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   const counts=await page.evaluate(async()=>{
    let clears=0,frames=0,resets=0;
    const clear=hctx.clearRect.bind(hctx),draw=paint;
    hctx.clearRect=(...args)=>{clears++;clear(...args)};
    paint=()=>{frames++;draw()};
    const observer=new MutationObserver(items=>resets+=items.length);
    observer.observe(canvas,{attributes:true,attributeFilter:['width','height']});
    const scale=view.s;
    for(let i=0;i<100;i++){resize();zoomAt(1.001)}
    const until=performance.now()+5000;
    while((!frames||redraw||overlayTick)&&performance.now()<until)await new Promise(r=>requestAnimationFrame(r));
    await new Promise(r=>requestAnimationFrame(r));
    return [clears,frames,resets,Math.abs(actual.s-scale*1.001**100)<1e-8];
   });
   assert.deepEqual(counts.slice(1),[1,0,true]);assert(counts[0]<=2);
   await page.locator('.padFile').click();
   const animation=await page.locator('.padSheet').evaluate(n=>getComputedStyle(n).animationName);
   assert.equal(animation,motion==='reduce'?'none':'atlasSheet');
   console.log('PASS',motion,'100 zoom events: overlay clears, full paints, canvas resets, final scale',counts);
   await page.close();
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
