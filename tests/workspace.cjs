// Exercise the real tab handles, menu entries, local preferences and document history.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1450,height:920},offline:true}),errors=[];
  p.setDefaultTimeout(4000);p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
  await p.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../web/index.html')).href);await p.locator('#galleryQuick').click();
  const ck=s=>p.locator(s).first().click(),ev=f=>p.evaluate(f);
  async function drag(s,x,y){
   const a=await p.locator(s).first().boundingBox();
   await p.mouse.move(a.x+a.width/2,a.y+14);await p.mouse.down();await p.mouse.move(x,y,{steps:10});await p.mouse.up();await p.waitForTimeout(100)
  }
  await ck('[data-pane=layers]');
  await p.hover('#layerList');await p.keyboard.press('Control+Space');
  assert.equal(await p.locator('.winGroup.expanded').count(),1);await p.keyboard.press('Escape');
  await p.locator('[data-pane=layers]').click({button:'right'});
  await p.locator('#menu button').filter({hasText:'浮动标签'}).click();
  assert(await ev(()=>groupFor('layers').place==='float'));
  const target=await p.locator('[data-pane=regions]').boundingBox();
  await drag('[data-pane=layers]',target.x+17,target.y+11);
  assert(await ev(()=>groupFor('layers')===groupFor('regions')));
  await p.keyboard.press('Shift+Tab');assert(await p.isVisible('#rail'));assert(!(await p.isVisible('#rightBank')));await p.keyboard.press('Shift+Tab');
  await ck('[data-pane=layers]');await p.fill('#layerSearch','河道');await ck('[data-pane=regions]');
  assert.equal(await p.inputValue('#search'),'');
  await drag('[data-pane=history]',735,162);
  assert.equal(await ev(()=>groupFor('history').place),'float');
  await drag('#floatBank .winHandle',85,185);
  assert.equal(await ev(()=>groupFor('history').place),'left');
  await p.keyboard.press('F8');assert(!(await p.isVisible('#inspector')));
  await p.keyboard.press('F8');assert.equal(await ev(()=>groupFor('inspector').place),'right');
  await ck('#copySpace');await p.fill('#fields input','精绘');await ck('#accept');
  const custom=await ev(()=>workspaceName);assert.match(custom,/^user_/);
  await ck('#leftBank .closePane');assert.equal(await ev(()=>!!groupFor('history')),false);
  await ck('[data-space=design]');assert.equal(await ev(()=>groupFor('history').place),'left');
  await ck('[data-space=data]');assert(await p.isVisible('#dock'));
  await ck('[data-space=design]');assert(!(await p.isVisible('#dock')));
  await p.keyboard.press('Tab');assert(!(await p.isVisible('#rightBank')));await p.keyboard.press('Tab');
  await p.keyboard.press('Control+k');await p.selectOption('.prefsBody select >> nth=0','ink');await ck('#cancel');
  assert.equal(await ev(()=>prefs.theme),'charcoal');
  await p.keyboard.press('Control+,');await p.selectOption('.prefsBody select >> nth=0','ink');await ck('#accept');
  assert(await ev(()=>prefs.theme==='ink'&&!dirty));
  await p.keyboard.press('Control+k');await p.getByRole('button',{name:'数位板',exact:true}).last().click();await p.selectOption('.prefsBody select >> nth=2','off');await ck('#cancel');assert.equal(await ev(()=>tablet.driver),'auto');
  await p.reload();await p.locator('#galleryQuick').click();assert(await ev(()=>prefs.theme==='ink'&&groupFor('history').place==='left'));
  await ck('#spaceOptions');await p.selectOption('#fields select','reset');await ck('#accept');
  assert.equal(await ev(()=>groupFor('history').place),'right');
  await ck('[data-space='+custom+']');await ck('#spaceOptions');await p.selectOption('#fields select','reset');await ck('#accept');
  assert.equal(await ev(()=>groupFor('history').place),'left');
  await ck('#spaceOptions');await p.selectOption('#fields select','remove');await ck('#accept');
  await ev(()=>{loadProject({...blank(),features:[{id:'a',type:'marker',x:5,y:8,text:'城市',icon:'city'}]});highlight(feature('a'))});
  const v=await ev(()=>({...view}));await ck('[data-space=network]');await ck('[data-space=design]');
  assert.deepEqual(await ev(()=>view),v);assert.equal(await ev(()=>selected),'a');
  await p.keyboard.press('Control+Alt+p');await p.fill('#fields input >> nth=0','新地图');await ck('#accept');
  assert.equal(await ev(()=>doc.title),'新地图');await p.keyboard.press('Control+z');assert.equal(await ev(()=>doc.title),'未命名地图');
  assert.deepEqual(errors,[]);console.log('Workspace, docking, reset, visibility, preferences, document undo and selection passed')
 }finally{await b.close()}
})()
