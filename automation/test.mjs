import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,existsSync,linkSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {Atlas} from './runtime.mjs';
import {Folder} from './store.mjs';
const root=mkdtempSync(path.join(tmpdir(),'atlas-test-')),file='群岛.atlas';
const a=new Atlas(root);
const call=(method,params={})=>a.run(method,{file,...params});
const map=()=>JSON.parse(readFileSync(path.join(root,file)));
const polygon=(x,y,w,h)=>[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]];
const ops=[
 {op:'land',rings:polygon(30,30,840,550)},
 {op:'region',id:'a',name:'岭北',rings:polygon(10,10,590,600)},
 {op:'region',id:'b',name:'海东',rings:polygon(500,10,450,600)},
 {op:'region',id:'child',name:'南郡',parent:'a',rings:polygon(100,150,700,200)},
 {op:'biome',style:'阔叶林',id:'trees',rings:polygon(300,60,120,180)},
 {op:'lake',id:'water',rings:polygon(290,130,60,60)},
 {op:'river',id:'flow',pts:[[130,150],[220,145],[295,161]],width:8},
 {op:'ridge',id:'r',pts:[[100,140],[260,75]],r:27,high:[.4,.9]},
 {op:'road',pts:[[130,400],[410,300],[650,370]]},
 {op:'border',pts:[[450,40],[450,100]],role:'停火线'},
 {op:'layer',id:'v_ship',name:'航线',kind:'line',style:'route'},
 {op:'vector',layerId:'v_ship',pts:[[100,600],[700,600]]},
 {op:'marker',id:'m',at:[360,100],icon:'capital',text:'州府'},
 {op:'label',at:[460,380],text:'古道'},
 {op:'legend',visible:true,title:'北岸水系'},
 {op:'elevation',resolution:48,seed:11}
];
async function native(){
 const {revision:initial}=await call('create',{title:'北岸',width:900,height:650,km:1});
 const batch={operations:ops,revision:initial,label:'铺设河谷'};
 const preview=await call('preview',{...batch,pixels:512});
 assert.equal(Buffer.from(preview.image,'base64').readUInt32BE(16),512);
 assert.equal((await call('inspect')).revision,initial);
 const committed=await call('apply',batch),revision=committed.revision;
 assert.equal(map().regions.length,3);
 assert.equal((await call('query',{id:'a'})).items[0].areaKm2,470*550);
 assert.equal((await call('query',{id:'child'})).items[0].areaKm2,400*200);
 assert.equal((await call('query',{at:[320,155]})).sample.surface,'lake');
 assert.equal((await call('query',{at:[320,155]})).items.some(x=>x.id==='trees'),false);
 const river=map().features.find(f=>f.id==='flow');
 assert.ok(river.radii[0]<river.radii.at(-1));
 assert.equal((await call('audit')).sampled,1);
 assert.equal((await call('query',{id:'@land'})).total,1);
 const edit=(...operations)=>call('apply',{revision,label:'调整',operations});
 await assert.rejects(call('apply',batch),/conflict/);
 await assert.rejects(edit({op:'sea',rings:polygon(600,200,50,70)},{op:'delete',id:'a'}),/下级/);
 assert.equal((await call('history')).total,2);
 assert.equal((await call('inspect')).revision,revision);
 await call('protect',{add:{name:'城区',box:[300,50,100,180]}});
 await assert.rejects(edit({op:'move',id:'m',delta:[300,100]}),/受保护/);
 await assert.rejects(edit({op:'sea',rings:polygon(315,70,20,20)}),/受保护/);
 await assert.rejects(edit({op:'river',pts:[[100,80],[550,80]]}),/受保护/);
 await assert.rejects(call('restore',{revision}),/受保护/);
 await call('protect',{remove:'城区'});
 const result=await edit({op:'properties',id:'m',patch:{text:'山城'}},{op:'move',id:'m',delta:[8,9]},
  {op:'area',id:'water',mode:'cut',rings:polygon(290,130,20,45)},
  {op:'land',rings:polygon(290,130,25,60)},
  {op:'path',id:'flow',pts:[[105,160],[190,165],[340,158]]},
  {op:'warp',from:[30,180],to:[50,170],radius:60},{op:'streams',minCells:75});
 assert.equal((await call('query',{at:[310,155]})).sample.surface,'land');
 assert.ok(map().features.some(f=>f.generated==='d8'));
 const snap=await call('restore',{revision:result.revision});
 assert.equal(snap.revision,revision);
 assert.equal((await call('restore',{revision})).revision,initial);
 await call('restore',{revision:initial,target:revision});
 const bad=map();bad.layers.find(l=>l.id==='river').locked=true;
 bad.dem={x:0,y:0,nx:4,ny:2,z:[0,99,130,165,0,0,0,0],cell:200};
 bad.regions[1].rings=polygon(300,20,400,350);
 bad.features.find(o=>o.id==='flow').pts=[[100,150],[260,150],[500,150]];
 writeFileSync(path.join(root,'locked.atlas'),JSON.stringify(bad));
 const locked=await call('audit',{file:'locked.atlas'});
 assert.ok(locked.items.some(x=>x.riseMetres===130));
 assert.ok(locked.items.some(x=>x.issue.includes('重叠')));
 await assert.rejects(call('apply',{file:'locked.atlas',revision:locked.revision,label:'locked',operations:[{op:'delete',id:'flow'}]}),/锁定/);
 await call('render',{output:'coast.svg'});
 assert.match(readFileSync(path.join(root,'coast.svg'),'utf8'),/<svg/);
 await assert.rejects(call('render',{output:'coast.svg'}),/EEXIST/);
 await assert.rejects(call('inspect',{file:'../x.atlas'}));
 await assert.rejects(call('render',{output:'../unsafe.svg'}));
 linkSync(path.join(root,'locked.atlas'),path.join(root,'alias.atlas'));
 await assert.rejects(call('inspect',{file:'alias.atlas'}),/Links/);
 assert.ok(!existsSync(path.join(root,'..','unsafe.svg')));
 const dir=new Folder(root).project(file);
 await dir.exclusive(async()=>assert.rejects(call('restore',{revision}),/busy/));
 console.log('PASS geometry / hydrology / preview / atomic rollback / history / locks / path restrictions');
}
async function protocol(ro){
 const client=new Client({name:'atlas-test',version:'1.0'});
 const transport=new StdioClientTransport({command:process.execPath,args:[path.resolve(import.meta.dirname,'atlas.mjs'),'mcp','--root',root,...(ro?['--readonly']:[])]});
 try{
  await client.connect(transport);
  const list=await client.listTools(), names=list.tools.map(t=>t.name);
  assert.ok(!names.includes('atlas_protect'));assert.equal(names.includes('atlas_apply'),!ro);
  const request=async(name,args={})=>client.callTool({name:'atlas_'+name,arguments:args});
  assert.ok(JSON.parse((await request('projects')).content[0].text).files.includes(file));
  const png=await request('render',{file,box:[60,80,230,200],pixels:384});
  assert.equal(png.content[1]?.type,'image',png.content[0].text);
  assert.equal(Buffer.from(png.content[1].data,'base64').readUInt32BE(16),384);
  const {revision}=JSON.parse(png.content[0].text);
  const req={file,revision,operations:[{op:'label',text:'测试',at:[120,55]}],label:'第二轮'};
  const result=await request('apply',req);
  assert.equal(!!result.isError,ro);
  if(ro)assert.ok((await request('render',{file,output:'no.png'})).isError);
  else{
   assert.ok((await request('apply',req)).isError);
   const undo=await request('restore',{file,revision:JSON.parse(result.content[0].text).revision});
   assert.equal(JSON.parse(undo.content[0].text).revision,revision)
  }
  console.log('PASS MCP stdio:',names.length,'tools',ro?'read-only':'read/write')
 }finally{await client.close()}
}
try{await native()}finally{await a.close()}
await protocol(false);await protocol(true);
