const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const p=await b.newPage({offline:true}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../web/index.html')).href);await p.locator('#galleryQuick').click();
  const result=await p.evaluate(()=>{
   const places=[{x:1,y:1,id:'a'},{x:5,y:5,id:'b'},{x:10,y:0,id:'c'}];
   let road=(pts,opts={})=>({pts,grade:0,speed:60,one:'both',...opts});
   const a=road([[0,0],[10,0]]),b=road([[5,-5],[5,5]]),c=road([[0,0],[5,-4],[10,0]],{speed:180});
   const run=(lines,key='a',mode='time')=>journeys(transportGraph(lines,places,1,1),key,mode).path;
   return [run([a,b])('b').time===9,run([a,b])('b').offset===1,!run([a,{...b,grade:1}])('b'),!run([{...a,one:'forward'}], 'c')('a'),
    !run([a,{...b,closed:true}])('b'),run([a,c])('c').km>9,run([a,c],'a','km')('c').km===9,
    run([a,road([[5,-5],[5,5]],{one:'forward'})])('b').km===9]
  });console.log('Crossing, projection, bridge, one way, closure, time, distance, transfer',result);assert(result.every(Boolean));assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
