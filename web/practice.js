'use strict';
// Synthetic, editable lesson maps. Distances, speeds and terrain are illustrative.
function practiceMap(topic){
 const titles={coast:'潮门列岛',district:'岭北三郡',river:'雾松河谷',trains:'三港联运'};
 const m=blank(titles[topic],1080,660,.24);
 m.sea='#b7dae5';m.land='#f6e8c9';m.legend=false;
 const feature=(type,attrs)=>{const f={type,id:id(),...attrs};m.features.push(f);return f};
 // Long sheltered arcs alternate with compact notches on the exposed headlands.
 function shore(points){
  const arc=soften(3,points,true),line=[];
  let s=0;
  for(const [i,[x,y]] of arc.entries()){
   const [u,v]=arc[(i+1)%arc.length],dx=u-x,dy=v-y,n=Math.hypot(dx,dy);
   const parts=Math.ceil(n/3);
   for(let j=0;j<parts;j++){
    const f=j/parts,t=s+f*n,exposure=.55+.45*Math.sin(t/46);
    const a=(Math.sin(t/17)*4+Math.cos(t/6)*3+Math.sin(t*.63)*2+Math.cos(t*1.7))*exposure/n;
    line.push(pt(x+dx*f-a*dy,y+dy*f+a*dx))
   }
   s+=n
  }
  return soften(1,line,true)
 }
 const land=(...rings)=>{m.rings=calc(rings.map(shore),[],'add')};
 const district=(id,name,rings,x,y,color,parent='')=>m.regions.push({id,parent,name,rings,x,y,color,size:parent?23:27,kind:parent?'郡':'国'});
 const town=(text,x,y,icon='city')=>feature('marker',{text,x,y,icon,size:17,color:'#183e52',custom:true});
 const ridge=(name,pts,r)=>feature('ridge',{name,pts:soften(1,pts,false),r,high:.8,steep:.68,side:1});
 const stream=(name,points,width)=>{
  const ps=soften(2,points,false);
  const rs=ps.map((_,i)=>width*(.17+.83*i/(ps.length-1))/2);
  const f=riverWidths({name,type:'river',id:id(),color:'#277da6',flowHead:.17},ps,rs,'flow');
  m.features.push(f);return f
 };
 const cover=(style,ring)=>feature('pattern',{name:style,style,rings:calc(m.rings,[soften(2,ring,true)],'keep')});
 const join=(main,points,width,name)=>{
  const last=points.at(-1);
  points[points.length-1]=closestPath(last,[main.pts],false,85).p;
  stream(name,points,width)
 };
 const mask=(base,points)=>calc(base,[points],'keep');
 if(topic==='coast'){
  land([[130,126],[229,55],[297,146],[346,57],[371,161],[456,98],[527,157],[475,205],[573,255],[516,289],[530,335],[448,310],[404,387],[350,330],[351,455],[275,491],[270,374],[184,404],[212,326],[89,334],[184,248],[105,225],[232,191]],
   [[719,224],[773,96],[831,153],[862,105],[913,141],[864,219],[1020,177],[921,266],[984,335],[866,321],[812,420],[828,310],[733,358],[769,282],[663,285]],
   [[377,565],[477,475],[550,495],[568,451],[633,489],[697,466],[720,533],[655,586],[565,558],[478,618],[492,552]],
   [[587,156],[629,110],[673,142],[614,191]],[[626,348],[685,333],[659,396],[602,408]],[[858,471],[919,404],[959,457],[886,520]]);
  const main=mask(m.rings,[[0,0],[580,0],[580,382],[304,533],[0,530]]);
  const east=m.rings.filter(r=>bounds(r)[0]>660&&bounds(r)[1]<200);
  district('tide','西潮',main,332,257,'#ecc090');
  district('mist','东岬',east,849,255,'#add0ae');
  ridge('风脊',[[208,148],[285,192],[345,177],[411,211],[448,262]],23);
  stream('松湾溪',[[310,194],[289,224],[301,242],[272,270],[259,316],[198,355]],5);
  cover('针叶林',[[363,213],[452,202],[529,259],[454,309],[386,346],[410,280]]);
  town('帆浦',430,301,'port');town('灯塔湾',787,291,'port');town('新滩',563,534);
  m.bookmarks=[['潮门水道',604,302,468,344,''],['南岛',565,520,443,250,'']]
 }
 if(topic==='district'){
  land([[128,135],[238,65],[369,109],[455,64],[500,133],[634,78],[749,121],[885,57],[959,140],[913,216],[1012,263],[964,330],[1000,413],[907,388],[933,485],[805,540],[713,461],[662,543],[530,605],[463,561],[399,610],[287,499],[117,516],[162,438],[70,351],[177,314],[119,285],[196,232]]);
  const a=mask(m.rings,[[0,0],[726,0],[710,171],[667,226],[718,267],[651,341],[669,392],[640,425],[696,530],[672,660],[0,660]]);
  district('north','岭北',a,438,303,'#ebca93');district('east','榆川',calc(m.rings,a,'cut'),835,292,'#accebd');
  const w=mask(a,[[0,0],[342,0],[330,169],[356,191],[352,212],[381,224],[363,257],[367,271],[333,300],[315,323],[365,380],[340,409],[351,424],[315,478],[374,660],[0,660]]);
  const rest=calc(a,w,'cut'),n=mask(rest,[[0,0],[760,0],[760,295],[646,297],[604,318],[586,352],[523,306],[459,331],[383,289],[333,300],[244,311]]);
  district('west','栖山郡',w,248,294,'#ceaaa8','north');
  district('upper','松原郡',n,521,219,'#adc6a0','north');
  district('bay','沙洲郡',calc(rest,n,'cut'),483,432,'#e8d298','north');
  ridge('北岭',[[207,143],[261,128],[389,178],[433,141],[504,182],[614,133]],21);
  stream('滩河',[[416,169],[393,234],[416,260],[407,317],[465,365],[446,425],[419,459],[380,467],[398,520],[373,588]],6);
  town('林关',329,240);town('台城',509,279,'capital');town('江浦',471,482,'port');town('榆津',797,370);
  m.bookmarks=[['岭北内政',411,332,716,578,'north'],['东部国界',681,305,340,401,'']]
 }
 if(topic==='river'){
  land([[-15,-15],[1100,-15],[1100,254],[965,280],[976,340],[913,322],[815,406],[949,372],[898,432],[989,493],[863,575],[811,520],[683,610],[506,548],[335,672],[-15,672]]);
  district('valley','松河流域',m.rings,297,368,'#e6dfb6');
  ridge('霜脊',[[53,195],[165,110],[260,161],[330,120],[408,171],[477,126],[585,95],[696,147],[791,137],[931,217]],42);
  ridge('西崖',[[78,266],[147,294],[153,377],[245,488],[339,505]],31);
  ridge('南屏',[[426,487],[553,447],[639,484],[705,471],[761,511]],21);
  const trunk=stream('雾松河',[[246,168],[313,200],[288,241],[379,270],[401,318],[506,324],[568,398],[670,362],[728,391],[781,376],[865,408]],10);
  join(trunk,[[576,145],[526,194],[561,219],[518,256],[520,283],[490,327]],5,'松溪');
  join(trunk,[[745,180],[689,204],[696,261],[633,302],[645,364]],4,'北涧');
  join(trunk,[[299,475],[351,434],[398,440],[423,393],[409,315]],4,'南涧');
  feature('lake',{name:'望月湖',rings:[soften(2,[[508,194],[531,207],[553,196],[582,208],[560,229],[567,254],[521,246],[535,224]],true)]});
  cover('针叶林',[[248,126],[368,151],[489,137],[465,231],[410,286],[330,223]]);
  cover('针叶林',[[736,167],[921,229],[803,314],[684,338],[750,271]]);
  cover('湿地',[[645,389],[709,409],[782,397],[822,434],[733,460],[677,429]]);
  town('松汀',367,302);town('雾渡',588,364);town('出海口',841,403,'port');
  m.dem=generatedGrid(m,220,3200,31);
  m.layers.find(l=>l.id==='elevation').visible=false;
  m.bookmarks=[['三水汇流',524,315,615,421,''],['雾松河口',791,405,327,215,'']]
 }
 if(topic==='trains'){
  land([[0,0],[1080,0],[1080,630],[976,533],[912,464],[874,366],[736,400],[636,340],[590,443],[504,452],[438,347],[297,390],[198,357],[125,431],[0,406]],
   [[394,561],[486,488],[614,545],[708,497],[730,579],[593,601],[508,572],[434,623]]);
  district('shore','北湾',mask(m.rings,[[0,0],[1080,0],[1080,660],[800,660],[742,473],[0,483]]),545,94,'#ede3c7');
  district('isle','岚屿',calc(m.rings,m.regions[0].rings,'cut'),517,551,'#c0d4af');
  ridge('青岩岭',[[237,104],[348,165],[435,191],[462,255],[564,239],[659,274],[746,225],[811,237]],25);
  const a=[225,342],b=[840,360],c=[545,413],d=[376,266],e=[599,155],f=[635,547];
  for(const [name,q,icon] of [['西浦',a,'port'],['东港',b,'port'],['湾口',c,'city'],['溪口',d,'city'],['山城',e,'capital'],['南渡',f,'port']])town(name,...q,icon);
  function route(k,title,speed,paths){
   const l=vectorLayer(title,'line',{...presets[k][2],labels:false,id:'v_'+k,preset:k});
   m.layers.splice(m.layers.findIndex(v=>v.id==='border'),0,l);
   for(const [name,...pts] of paths)feature('vector',{name,layerId:l.id,pts,traffic:{speed,grade:0,one:'both',closed:false}})
  }
  route('road','沿湾公路',50,[['西段',a,[290,301],d,[417,317],c],['东段',c,[610,318],[698,307],[711,353],b]]);
  route('rail','北环铁路',145,[['松岭线',a,[259,201],[377,95],e,[751,128],[877,250],b]]);
  route('route','岛际客轮',44,[['南渡线',c,[570,489],f],['东港线',f,[780,489],b]]);
  m.bookmarks=[['渡轮港区',662,475,587,351,'']]
 }
 return m
}
