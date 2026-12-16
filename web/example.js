'use strict';
// An original synthetic data set for exercising editing, transport and layout tools offline.
function exampleMap(){
 const m=blank('双湾群岛',1120,760,.45);
 const coast=[[105,305],[152,268],[190,242],[162,212],[242,196],[284,146],[349,127],[388,74],[450,87],[434,104],[465,144],[536,115],[512,99],[565,87],[642,106],[622,139],[687,173],[699,125],[758,123],[770,181],[862,163],[844,207],[803,229],[854,238],[897,205],[948,233],[933,289],[973,318],[912,355],[879,341],[851,407],[812,428],[856,442],[914,402],[968,409],[989,447],[952,470],[929,548],[869,576],[834,550],[802,609],[718,626],[669,592],[622,653],[560,698],[531,637],[452,670],[403,643],[430,604],[364,569],[356,516],[295,525],[250,493],[282,431],[333,415],[362,373],[336,348],[271,366],[243,308],[186,339],[145,350]];
 function island(points,amp=1){
  let pts=soften(1,points,true),result=[];
  for(let i=0;i<pts.length;i++){
   const a=pts[i],b=pts[(i+1)%pts.length],n=Math.ceil(distance(a,b)/4);
   for(let j=0;j<n;j++){let t=j/n,v=amp*Math.sin(t*Math.PI)*(Math.sin(i*7+j*1.7)*2.8+Math.sin(i*3+j*.8)*4.9);
    result.push(pt(a[0]+t*(b[0]-a[0])+v,a[1]+t*(b[1]-a[1])+v*Math.cos(i*17+j)))
   }
  }
  return soften(1,result,true)
 }
 m.rings=calc([island(coast),island([[934,102],[973,72],[1016,96],[1034,134],[1017,179],[972,168],[943,187],[955,150]],.75),
  island([[116,228],[124,168],[171,182],[173,211]],.5),island([[1022,322],[1060,280],[1070,344],[1045,373]],.6),
  island([[246,552],[295,542],[325,565],[292,608],[273,597]],.65)],[],'add');
 const layer=vectorLayer('环湾公路','line',{...presets.road[2],labels:false,id:'v_coast'}),train=vectorLayer('山麓铁路','line',{...presets.rail[2],labels:false,id:'v_train'});
 m.layers.splice(m.layers.findIndex(l=>l.id==='border'),0,train,layer);
 const ridge=(name,pts,r)=>({id:id(),name,pts:soften(1,pts,false),r,high:[.28,.7,.94,.77,.65,.8,.56,.27],steep:.6,side:1,type:'ridge'});
 const primary=ridge('中央山脉',[[304,221],[356,197],[437,215],[492,193],[580,194],[617,238],[680,264],[705,319],[755,336]],24);
 primary.letter={mode:'path',text:primary.name,size:14,x:52,y:-30,tracking:14,pad:2,color:'#674939',halo:true,force:true};
 const high=[primary,ridge('南岭',[[395,478],[452,511],[487,550],[551,582],[601,582],[653,553],[720,567]],16),
  ridge('西支',[[344,212],[401,261],[410,300],[383,336]],10),ridge('东岭',[[803,497],[822,530],[805,564],[762,582]],12)];
 const river=(name,pts,width)=>({id:id(),type:'river',name,pts:soften(2,pts,false),width,color:'#3388b5'});
 let rivers=[river('清涧河',[[523,218],[510,263],[535,282],[525,315],[556,329],[534,365],[568,393],[570,434],[632,442],[667,407],[719,429],[768,407],[815,417],[878,414]],3),
 river('南溪',[[536,553],[551,525],[530,496],[580,474],[570,434]],1.6),river('白溪',[[412,257],[467,286],[462,314],[506,339],[534,365]],1.35),
 river('鹿川',[[362,237],[321,260],[330,289],[305,306],[313,356],[262,390]],2)];
 rivers[0].letter={mode:'path',text:'清涧河',size:13,x:42,y:12,tracking:6,pad:1,color:'#1d6b98',halo:true,force:true};
 for(let r of rivers.slice(1,3)){
  const p=r.pts.at(-1),main=rivers[0].pts;
  let q=main[0];
  for(let i=1;i<main.length;i++){
   const z=nearest(p,main[i-1],main[i]);if(distance(p,z)<distance(p,q))q=z
  }
  r.pts[r.pts.length-1]=q
 }
 let cities=[['松津',216,271,'port'],['望湾',889,302,'port'],['渡桥',486,382,'capital'],['南浦',782,497,'city'],['鹿野',332,301,'city'],['青屿',984,130,'port'],['河口',755,411,'city']];
 let towns=cities.map(([text,x,y,icon],i)=>({text,x,y,icon,type:'marker',id:'town'+i,size:i===2?19:15,color:'#17384a',custom:true}));
 const road=(name,pts,speed,l=layer)=>({id:id(),type:'vector',layerId:l.id,name,pts,traffic:{speed,grade:0,one:'both',closed:false}});
 const roads=[road('西湾公路',[[216,271],[263,268],[332,301],[364,276],[432,344],[486,382]],55),
 road('东湾公路',[[486,382],[567,363],[641,376],[695,369],[755,411],[774,389],[794,327],[889,302]],45),
 road('南浦公路',[[486,382],[467,427],[528,479],[621,502],[701,496],[782,497],[755,411]],70),
 road('山麓快线',[[332,301],[455,397],[496,411],[606,393],[732,437],[782,497]],140,train)];
 function districts(delta){
  let west=calc(m.rings,[[[0,0],[455+delta,0],[501+delta,176],[455+delta,236],[459+delta,342],[405+delta,395],[436+delta,530],[401+delta,780],[0,780]]],'keep');
  let rest=calc(m.rings,west,'cut');
  let east=calc(rest,[[[698-delta,0],[635-delta,220],[690-delta,281],[659-delta,413],[735-delta,473],[675-delta,532],[712-delta,780],[1200,780],[1200,0]]],'keep');
  return [['松岬',west,275,229,'#eec9a7'],['礁岸',east,799,276,'#b2d4ba'],['中川',calc(rest,east,'cut'),573,304,'#efe0a9']].map(([name,rings,x,y,color],i)=>({id:'district'+i,parent:'',kind:'州',name,rings,x,y,color,size:22}))
 }
 m.regions=districts(0);m.features=[...high,...rivers,...towns,...roads];m.sea='#badce4';
 m.bookmarks=[['中央河谷',542,379,420,270,''],['东湾',849,350,356,248,'']];
 m.dem=generatedGrid(m,240,2800,55);m.layers=m.layers.map(l=>l.id==='elevation'?{...l,visible:false}:l);
 const original=captureScene(m);
 const past={...original,regions:districts(-44),features:[...high,...rivers,...towns.slice(0,5).map((o,i)=>i===2?{...o,text:'石渡'}:o),...roads.slice(0,2)]};
 const middle={...original,regions:districts(-20),features:[...high,...rivers,...towns,...roads.slice(0,3)]};
 m.epochs=[{id:'founding',year:1702,name:'渡口设镇',scene:past},{id:'coast',year:1808,name:'环湾通路',scene:middle},{id:'rail',year:1894,name:'铁路通车',scene:null}];
 m.era='rail';
 let frame=mapItem(36,105,837,696,[563,380,.76]);frame.era='rail';
 const inset=mapItem(895,105,257,223,[488,389,1.42]);inset.era='founding';inset.north=false;inset.scale=false;
 const title=(x,y,w,text,size)=>({id:id(),kind:'text',x,y,w,h:size*1.6,text,size,color:'#203c50',align:'start'});
 m.sheet={paper:'a4',color:'#fbfaf5',items:[frame,inset,title(38,30,540,'双湾群岛   /   1894',34),title(895,338,252,'1702 年的石渡',18),
  title(894,391,260,'图例与交通',20),{id:id(),kind:'legend',x:895,y:445,w:236,h:347,link:frame.id}]};
 return m
}
function openExample(){guard(()=>{loadProject(exampleMap());loadWorkspace('design');resize();fit();toast('示例地图 · 可自由编辑并另存')})}
