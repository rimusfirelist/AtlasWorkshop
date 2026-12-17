'use strict';
// Original, monochrome, 24-unit glyphs. Geometry is shared by map, palette and legend.
const signsByKey={},signTools=[],nsSign='http://www.w3.org/2000/svg';
const ringD=(x=12,y=12,r=8)=>'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0Z';
const ring=ringD(),tinyDot=ringD(12,12,1.2),boxD='M4 4H20V20H4Z',waveD='M2 17Q4 14 7 17T12 17T17 17T22 17';
function signSet(group,color,defs){
 for(let [key,name,d,fill='none'] of defs){
  signsByKey[key]={key,name,group,color,d,fill};icons[key]=name
 }
}
signSet('聚落与行政','#263d48',[
 ['capital','首都',ring+tinyDot,'white'],['city','城镇',ring,'white'],['dot','圆点',ringD(12,12,5),'solid'],
 ['prov','省会',ring+ringD(12,12,4),'white'],['county','县城',boxD+tinyDot,'white'],['town','镇',boxD,'white'],
 ['village','村庄',ringD(12,12,5),'white'],['hamlet','村落群','M2 4H9V11H2ZM13 12H21V20H13Z','solid'],
 ['building','建筑物','M4 7H20V17H4Z','solid'],['house','独立房屋','M2 11L12 3L22 11H19V21H5V11ZM10 21V14H14V21'],
 ['office','行政机关','M2 9L12 3L22 9ZM5 12V18M10 12V18M14 12V18M19 12V18M2 21H22'],
 ['post','邮局','M2 5H22V19H2ZM2 5L12 14L22 5M2 19L9 12M22 19L15 12'],
 ['court','法院','M12 3V20M6 21H18M3 7H21M6 7L2 15Q6 19 10 15L6 7M18 7L14 15Q18 19 22 15L18 7'],
 ['borderPost','边检站','M3 20V4H8V20M8 9L21 4L22 8L8 13M12 8L15 11M17 6L20 9'],
 ['survey','三角点','M12 2L22 21H2Z'+ringD(12,14,1)],['level','水准点','M3 16H21M12 16V5M6 11L12 5L18 11M6 20H18'],
 ['benchmark','界桩','M7 20V6L12 3L17 6V20M2 20H22M9 10H15M12 8V14'],
 ['star','地标','M12 1L15 9L23 12L15 15L12 23L9 15L1 12L9 9Z','solid']
]);
signSet('交通与口岸','#42444a',[
 ['airport','机场','M11 3Q12 1 13 3L14 9L22 14V16L14 13L13 19L16 21V22L12 21L8 22V21L11 19L10 13L2 16V14L10 9Z','solid'],
 ['airfield','简易机场',ring+'M12 2V22M2 12H22'],['heli','直升机场',ring+'M9 8V16M15 8V16M9 12H15'],
 ['station','火车站','M5 5Q12 1 19 5V17H5ZM5 12H19M8 17L5 21M16 17L19 21M8 14H9M15 14H16'],
 ['metro','地铁站',ring+'M7 16V8L12 14L17 8V16'],['bus','汽车站','M4 19V6Q4 3 8 3H16Q20 3 20 6V19ZM4 13H20M7 16H8M16 16H17M7 19V22M17 19V22'],
 ['crossing','铁路道口','M4 4L20 20M4 20L20 4M8 2L22 16M2 16L16 2'],
 ['passage','公路隧道','M3 21V12A9 9 0 0 1 21 12V21M7 21V12A5 5 0 0 1 17 12V21M12 17V20'],
 ['bridge','桥梁','M2 4L6 8H18L22 4M2 20L6 16H18L22 20M6 8V16M18 8V16'],
 ['viaduct','高架桥','M2 7H22M2 11H22M5 11V19M19 11V19M10 11V19M14 11V19'],
 ['junction','互通立交',ring+'M12 1V23M1 12H23'],['parkCar','停车场',boxD+'M10 17V7H14A3 3 0 1 1 14 13H10'],
 ['petrol','加油站','M4 21V3H14V21M3 21H15M4 10H14M14 12Q17 10 17 15V17Q20 21 21 17V8L17 4M18 6V10H21'],
 ['charge','充电站','M4 21V3H16V21M3 21H17M11 6L8 12H12L9 17M16 14H21V7M19 5V8H23V5'],
 ['tram','有轨电车','M4 7H20V18H4ZM4 13H20M12 7L8 4L12 1L16 4L12 7M8 18L6 21M16 18L18 21'],
 ['cable','索道站','M2 6L22 2M12 4V9M4 10H20V20H4ZM4 15H20M12 10V15']
]);
signSet('水文与海岸','#206e97',[
 ['port','港口',ringD(12,5,2)+'M12 7V21M6 10H18M3 14Q12 27 21 14M3 18V14H7M17 14H21V18'],
 ['marina','游艇港','M3 16H21L18 20H6ZM12 3V13H4ZM15 6V13H20Z'],
 ['ferry','渡口','M2 10H22L18 15H6ZM7 10V6H17V10M2 20Q4 17 7 20T12 20T17 20T22 20'],
 ['ford','浅滩渡涉','M2 5H22M2 19H22M6 22L9 16M10 14L14 8M15 6L17 2'],
 ['pier','码头','M2 4H22M9 4V20H15V4M3 11H6M18 11H21M3 15H6M18 15H21'],
 ['lighthouse','灯塔','M6 22L9 10H15L18 22ZM8 10V6L12 3L16 6V10M3 3L5 5M2 9H5M19 5L21 3M19 9H22'],
 ['buoy','浮标',ringD(12,7,3)+'M12 10V16M8 14L12 10L16 14'+waveD],
 ['beacon','立标','M12 3V20M6 20H18M6 9L12 3L18 9Z'],
 ['reef','礁石','M12 2V14M6 8H18M8 4L16 12M16 4L8 12'+waveD],
 ['wreck','沉船','M2 12H22L17 17H7ZM8 12L5 5M15 12L18 5M3 21H21'],
 ['well','水井',ring+tinyDot],['spring','泉眼',ringD(7,9,4)+'M11 9Q21 9 15 16T22 21'],
 ['hotSpring','温泉','M3 15Q3 23 12 21Q21 22 21 15M7 13C12 9 3 7 8 3M12 13C17 9 8 7 13 3M17 13C22 9 13 7 18 3'],
 ['falls','瀑布','M2 6H22M4 6V12M8 6V17M12 6V20M16 6V15M20 6V10'],
 ['rapids','急流','M2 4L8 9L14 4L20 9M2 10L8 15L14 10L20 15M2 16L8 21L14 16L20 21'],
 ['dam','水坝','M2 8H22M2 12H22M5 12V19M10 12V19M15 12V19M20 12V19'],
 ['lockGate','船闸','M3 3V21M21 3V21M3 6L12 11L21 6M3 13L12 18L21 13'],
 ['gauge','水文站','M6 4V20M6 4H14M6 8H10M6 12H14'+waveD],
 ['tank','蓄水池',boxD+'M7 10Q10 7 12 10T17 10M7 15Q10 12 12 15T17 15'],
 ['waterTower','水塔','M4 4H20L16 12H8ZM8 12L6 21M16 12L18 21M7 17H17'],
 ['sink','落水洞',ring+'M12 6V17M7 12L12 17L17 12'],
 ['canalHead','引水口','M3 5H21M3 10H9V21M21 10H15V21M12 3V12M9 9L12 12L15 9']
]);
signSet('地貌与植被','#56684a',[
 ['peak','山峰','M12 3L22 20H2Z','solid'],['volcano','火山','M2 20L9 9L12 12L15 9L22 20ZM12 7V2M7 6L5 3M17 6L19 3'],
 ['saddle','山口','M3 3Q17 12 3 21M21 3Q7 12 21 21'],
 ['cave','洞穴','M2 19Q12 -9 22 19H16Q12 5 8 19Z','solid'],
 ['cliff','陡崖','M2 6Q12 12 22 6M4 8L2 15M8 10L7 18M12 10V19M16 10L17 18M20 8L22 15'],
 ['stone','独立岩石','M2 18L6 9L12 5L19 8L22 18ZM6 9L13 11L19 8M13 11L15 18'],
 ['dunes','沙丘群','M2 17Q8 5 14 17M10 12Q16 1 22 12M8 11L7 16M16 6L15 11'],
 ['ice','冰川','M12 2V22M3 7L21 17M21 7L3 17M9 4L12 7L15 4M9 20L12 17L15 20'],
 ['tree','独立树',ringD(12,9,6)+'M12 15V22'],['pine','针叶树','M12 2L5 13H8L3 18H21L16 13H19ZM12 18V22'],
 ['palm','棕榈树','M9 22L13 7Q5 2 2 12M13 7Q8 10 7 14M13 7Q18 1 22 9M13 7Q21 8 20 14M13 7Q10 4 11 2'],
 ['marsh','沼泽','M2 19H22M12 19V5M12 18L5 10M12 18L19 10M9 4H15'],
 ['orchard','果园',ringD(6,6,3)+ringD(18,6,3)+ringD(6,18,3)+ringD(18,18,3)],
 ['vine','葡萄园','M4 4L9 11L14 4M10 13L15 20L20 13M9 11V16M15 20V22'],
 ['parkSite','公园','M8 2L2 13H14ZM8 13V21M14 15H22M16 15V21M20 15V21'],
 ['reserve','自然保护地','M5 20L16 8M7 18Q0 7 21 3Q22 21 7 18M11 14V10M11 14H16']
]);
signSet('公共服务与文化','#644b6e',[
 ['hospital','医院',boxD+'M8 8V16M16 8V16M8 12H16'],['clinic','诊所','M3 21V8L12 3L21 8V21ZM8 14H16M12 10V18'],
 ['school','学校','M2 9L12 4L22 9L12 14ZM6 12V17Q12 21 18 17V12M22 9V17'],
 ['library','图书馆','M2 5Q8 4 12 8Q17 4 22 5V19Q16 18 12 21Q8 18 2 19ZM12 8V21'],
 ['museum','博物馆','M2 20H22M5 17V7L12 14L19 7V17M3 6L12 2L21 6'],
 ['church','教堂','M12 2V22M4 8H20'],['mosque','清真寺','M16 3A10 10 0 1 0 21 15A8 8 0 1 1 16 3Z'],
 ['temple','寺庙','M2 7L12 3L22 7H2ZM4 12L12 8L20 12ZM6 13V20M18 13V20M3 20H21M12 14V20'],
 ['pagoda','塔','M12 1V4M5 8L12 4L19 8H5M4 14L12 9L20 14H4M3 20L12 15L21 20H3'],
 ['cemetery','墓地',boxD+'M12 7V17M8 10H16'],
 ['ruin','遗址','M3 11V3H11M16 3H21V11M21 16V21H3V16M8 15V10H15V7'],
 ['fort','城堡','M3 20V4H7V8H10V4H14V8H17V4H21V20H15V16A3 3 0 0 0 9 16V20Z'],
 ['monument','纪念碑','M8 17L10 5L12 2L14 5L16 17ZM6 18H18M3 21H21'],
 ['theatre','剧场','M3 5Q12 8 21 5V12Q19 20 12 22Q5 20 3 12ZM7 11H9M15 11H17M8 15Q12 19 16 15'],
 ['fireStation','消防站','M11 2Q11 9 6 10C0 17 11 26 18 19Q24 13 16 7L15 11Z'],
 ['police','警务站','M3 5L12 2L21 5Q22 17 12 22Q2 17 3 5ZM8 9H16M12 9V16'],
 ['phone','电话','M3 4L7 2L11 8L8 11Q9 15 14 16L17 13L22 17L20 21Q6 22 3 4Z'],
 ['restroom','卫生间','M12 3V21M3 7H9L6 17ZM15 7H21V17H15ZM5 4H7M17 4H19'],
 ['clock','钟楼',ring+'M12 6V12L16 15']
]);
signSet('工业与能源','#634934',[
 ['factory','工厂','M2 21V10L8 6V11L15 6V11L18 3H21V21ZM6 16H8M12 16H14M18 16H19'],
 ['mine','矿井','M5 3L21 19M19 3L3 19M2 9Q4 3 10 2M14 2Q20 3 22 9'],
 ['quarry','采石场','M3 4V20H21V4M6 9H11V13H16V17H19'],
 ['oil','油井','M4 21L11 3H13L20 21M6 16H18M9 10H15M7 16L15 10M7 21L17 16M7 4H17'],
 ['gas','天然气井',ring+'M16 10Q12 5 8 10Q6 17 16 16V13H13'],
 ['refinery','储油罐',ringD(7,8,5)+ringD(17,8,5)+ringD(12,17,5)],
 ['power','发电站',ring+'M14 5L8 13H15L10 20'],
 ['substation','变电站',boxD+ringD(9,12,4)+ringD(15,12,4)],
 ['pylon','高压线塔','M6 22L12 2L18 22M5 6H19M2 11H22M8 18L15 11M16 18L9 11'],
 ['wind','风力机','M12 12V22M12 12L10 2L14 5ZM12 12L22 14L18 17ZM12 12L3 17L4 12Z'],
 ['solar','光伏电站','M6 4H18L22 16H2ZM12 4V21M7 21H17M4 10H20'],
 ['mill','风车','M3 3L21 21M21 3L3 21M5 21L8 12M19 21L16 12M8 21H16'],
 ['chimney','烟囱','M7 21L9 8H15L17 21ZM12 5Q16 1 20 4'],
 ['tower','通信塔','M8 22L12 8L16 22M8 5Q4 9 8 13M16 5Q20 9 16 13M5 2Q-1 9 5 16M19 2Q25 9 19 16'],
 ['meteo','气象站','M11 21V6M11 7L20 4V12ZM5 20H17M7 3H15'],
 ['observatory','天文台','M4 19V14A8 8 0 0 1 20 14V19ZM4 14H20M13 9L19 2L22 5L16 11'],
 ['storage','仓库','M3 20V9L12 3L21 9V20ZM7 20V11H17V20M7 15H17'],
 ['waste','废物处理场','M4 6H20M8 3H16M6 7L8 21H16L18 7M12 10V17']
]);
signSet('旅游与户外','#346455',[
 ['info','信息中心',ring+'M10 10H12V17M9 17H15M12 7V7.4'],
 ['hotel','旅馆','M3 4V21M21 21V12H3M3 17H21M10 11V7H18L21 12'+ringD(7,9,2)],
 ['camp','露营地','M3 20L15 3M21 20L9 3M3 20H21M12 11V20'],
 ['hut','山屋','M2 15L12 3L22 15M5 13V21H19V13M10 21V15H14V21'],
 ['picnic','野餐地','M5 8H19M2 14H22M9 8L5 20M15 8L19 20'],
 ['food','餐饮','M3 3V9Q6 14 9 9V3M6 3V21M18 21V3Q12 8 13 14H18'],
 ['cafe','咖啡馆','M3 7H17V12Q17 18 10 18Q3 18 3 12ZM17 9H19Q24 12 17 14M2 21H20M8 2V4M12 2V4'],
 ['viewpoint','观景点','M2 12Q12 -1 22 12Q12 25 2 12Z'+ringD(12,12,3)],
 ['lookout','瞭望塔','M4 3H20V10H4ZM6 22L9 10M18 22L15 10M8 17L15 11M16 17L9 11'],
 ['ski','滑雪场','M2 12L22 21M9 11L12 6L18 9M11 11L16 14L13 17M18 9L21 16'+ringD(14,3,1.5)],
 ['beach','海滩','M3 10Q12 -4 21 10ZM12 10V18'+waveD],
 ['pool','游泳场',ringD(17,9,2.5)+'M4 14L10 9L15 14M10 9L5 5H10'+waveD],
 ['bicycle','自行车点',ringD(6,16,4)+ringD(18,16,4)+'M6 16L10 8L14 16H6M18 16L15 5H19M7 8H12'],
 ['stadium','体育场','M7 3H17Q23 3 22 12Q23 21 17 21H7Q1 21 2 12Q1 3 7 3ZM7 8H17V16H7Z'],
 ['waterPoint','饮用水','M6 12L12 3L18 12A7 7 0 1 1 6 12ZM9 15Q9 18 12 18'],
 ['flag','旗标','M5 22V3Q9 1 13 4T21 4V13Q17 15 13 12T5 12']
]);
function symbolFor(k){return Object.hasOwn(signsByKey,k)?signsByKey[k]:doc.symbols?.find(s=>s.key===k)}
function iconNames(){return {...icons,...Object.fromEntries((doc.symbols||[]).map(s=>[s.key,s.name]))}}
function validSign(s){
 return !!s&&/^u_[a-z0-9]{1,72}$/.test(s.key)&&typeof s.name==='string'&&!!s.name&&s.name.length<=36&&
  /^#[0-9a-f]{6}$/i.test(s.color)&&['none','solid','white'].includes(s.fill)&&typeof s.d==='string'&&s.d.length<=32000&&
  /^[Mm][MmZzLlHhVvCcSsQqTtAaEe0-9+.,\s-]+$/.test(s.d)&&s.d.match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)?.every(x=>Math.abs(+x)<=4096)
}
function signPath(s,color){
 const fill=s.fill==='white'?'#ffffff':s.fill==='solid'?color:'none';
 return {fill,color,d:s.d}
}
function signIcon(s,colour='currentColor'){
 const svg=document.createElementNS(nsSign,'svg'),path=document.createElementNS(nsSign,'path');
 svg.setAttribute('viewBox','0 0 24 24');
 const {d,fill,color}=signPath(s,colour);path.setAttribute('d',d);path.setAttribute('stroke',color);path.setAttribute('stroke-width','1.8');path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');path.setAttribute('fill',s.key==='capital'?'none':fill==='none'?'none':s.fill==='white'?'none':fill);path.setAttribute('fill-rule','evenodd');
 svg.append(path);return svg
}
function placeSign(p){
 if(blocked('marker'))return;
 if(localOnly()&&!inRegion(p))return toast('请选择当前政区内的位置');
 addObject({type:'marker',x:p[0],y:p[1],size:ink.size/view.s,icon:ink.icon,color:ink.color,text:'',custom:true,stamp:true})
}
function chooseSign(key,color,at=null){
 if(!chooseTool('marker'))return;
 const s=symbolFor(key);ink.icon=key;ink.stamp=true;ink.color=color||s.color;localOptions();properties();
 if(at)placeSign(at)
}

function mapSign(c,svg,out,x,y,s,r,color){
 const spec=signPath(s,color),zoom=r/9;
 if(svg){
  out.push('<g transform="translate('+x+' '+y+') scale('+zoom+') translate(-12 -12)"><path d="'+spec.d+'" fill="'+spec.fill+'" stroke="'+color+'" stroke-width="1.9" fill-rule="evenodd"/></g>');return
 }
 const path=memo(s,'sign',()=>new Path2D(spec.d));
 c.save();c.translate(x,y);c.scale(zoom,zoom);c.translate(-12,-12);c.setLineDash([]);c.lineWidth=1.9;c.lineJoin=c.lineCap='round';
 if(spec.fill!=='none'){c.fillStyle=spec.fill;c.fill(path,'evenodd')}
 c.strokeStyle=color;c.stroke(path);c.restore()
}
for(let key of ['road','rail','route','line','estate','park','polygon','border','river','lake','ridge'])signTools.push({key,name:presets[key]?.[0]||({river:'河流',lake:'湖面',border:'国界',ridge:'山脉'})[key],group:'线和面',use:()=>choosePreset(key)});
for(let name of ['停火线','长城'])signTools.push({key:'border',name,group:'线和面',use:()=>{if(chooseTool('border'))ink.style=$('operation').value=name}});
for(let name of Object.keys(biomes))signTools.push({key:'biome',name,group:'线和面',use:()=>{if(chooseTool('biome')){biome=name;localOptions()}}});
function signToolIcon(s){
 if(s.sample)return layerSignPreview(s);
 const svg=svgIcon(s.key),p=svg.firstChild;
 const d=({road:'M2 9H22M2 15H22M2 12H6M10 12H14M18 12H22',rail:'M2 9H22M2 15H22M5 6V18M12 6V18M19 6V18',route:'M1 12H8M11 12H12M15 12H22',line:'M1 12H23',border:s.name==='停火线'?'M1 12H23M8 8L16 16M16 8L8 16':s.name==='长城'?'M1 12H6V7H10V12H14V7H18V12H23':'M1 12H6M9 12H11M14 12H19M22 12H23'})[s.key];
 if(d)p.setAttribute('d',d);
 if(s.key==='biome'){p.setAttribute('d','M5 6'+surfaceMarks[s.name]+'M11 6'+surfaceMarks[s.name]+'M8 10'+surfaceMarks[s.name]);p.setAttribute('transform','scale(1.5)');p.setAttribute('stroke-width','1')}
 if(s.key==='estate'||s.key==='park'){p.setAttribute('d',boxD);p.setAttribute('fill',presets[s.key][2].color)}
 return svg
}
function symbolOptions(bar){
 const s=symbolFor(ink.icon)||symbolFor('city');
 const b=button(bar,s.name+'  ▾',()=>openSymbols(),'signPicker');b.prepend(signIcon(s));b.title='打开图例符号库 · 选择后连续盖印';
 dropdown(bar,{named:'落点命名',stamp:'连续盖印'},ink.stamp?'stamp':'named',v=>{ink.stamp=v==='stamp';properties()},'放置方式')
}
function symbolPanel(p){
 const r=panelRow(p);button(r,'图例符号库…',()=>openSymbols(),'action');button(r,'新建图标…',()=>editSign());
 const recent=el('div','quickSigns');p.append(recent);
 const used=[...new Set([ink.icon,...doc.features.filter(f=>f.type==='marker').map(f=>f.icon).reverse(),'capital','city','village','port','station','airport','peak','bridge','spring','hospital','mine','temple'])];
 for(let k of used.slice(0,12)){
  const s=symbolFor(k);if(!s)continue;
  let b=button(recent,'',()=>chooseSign(k),k===ink.icon?'on':'');b.title=s.name;b.append(signIcon(s))
 }
 note(p,ink.stamp?'单击连续放置，选中后可补名称。按住 Shift 单次命名。':'单击放置并命名。在上方切换连续盖印，省去逐个确认。')
}
function openSymbols(at=null){
 if(vertices.length||gesture)return toast('请先完成当前路径，或按 Esc 取消');
 let choice=null;
 modal('图例符号库',root=>{
  const wrap=el('div','signLibrary'),side=el('div','signSide'),main=el('div','signMain'),head=el('div','signSearch'),search=el('input'),counter=el('span'),grid=el('div','signGallery');
  root.append(wrap);wrap.append(side,main);main.append(head,grid);
  const signs=[...Object.values(signsByKey),...(doc.symbols||[]).map(s=>({...s,group:'自定义'})),...(at?[]:signTools)];
  let category='全部',cats=['全部',...new Set(signs.map(s=>s.group).concat('自定义'))];
  search.type='search';search.placeholder='搜索名称或分类，例如  灯塔、渡口、交通';search.setAttribute('aria-label','搜索图例符号');head.append(search,counter);
  const pick=s=>{
   $('modal').close();if(s.use)s.use();else chooseSign(s.key,s.color,at)
  };
  function render(){
   const q=search.value.toLowerCase().trim();grid.replaceChildren();choice=null;
   const shown=signs.filter(s=>(category==='全部'||s.group===category)&&[s.name,s.key,s.group].some(t=>t.toLowerCase().includes(q)));
   for(const s of shown){
    let b=button(grid,'',()=>pick(s),s.key===ink.icon?'on':'');
    b.dataset.sign=s.key;b.title=s.name+(s.use?' · 切换到绘制工具':' · '+s.group);
    b.append(s.use?signToolIcon(s):signIcon(s),el('span','',s.name));
    if(s.use)b.append(el('small','','↗'));
    if(!choice)choice=s
   }
   const n=shown.filter(s=>!s.use).length;counter.textContent=n+' 个点符号'+(n<shown.length?' · '+(shown.length-n)+' 种线面画法':'');
   if(!shown.length)note(grid,category==='自定义'?'可以手绘一个新图标，或导入 SVG 路径。':'没有匹配的符号。');
   for(let b of side.children)b.classList.toggle('on',b.textContent===category);
   $('accept').disabled=!choice
  }
  for(let g of cats)button(side,g,()=>{category=g;search.value='';render()});
  button(side,'＋ 自定义',()=>{$('modal').close();editSign(at)},'newSign');
  search.oninput=()=>{category='全部';render()};search.onkeydown=e=>{if(e.key==='Enter'&&choice){e.preventDefault();pick(choice)}};
  note(main,at?'单击符号，在刚才右键的位置放置。':'点符号可连续盖印，带 ↗ 的图例切换到对应画法。常用制图示意，非航行用图。');
  render();return()=>{if(!choice)return false;pick(choice)}
 },'使用');
 $('accept').hidden=true;$('cancel').textContent='关闭';$('fields').querySelector('input[type=search]')?.focus()
}
function editSign(at=null){
 modal('自定义图标',p=>{
  const name=field(p,'名称','','text',null,{maxLength:36}),color=field(p,'默认颜色','#315674','color'),fill=field(p,'内部填充','none','select',null,{none:'空心',solid:'实心',white:'白底'});
  const box=el('div','sketch'),canvas=el('canvas');canvas.width=canvas.height=384;box.append(canvas);p.append(box);
  canvas.style.cursor=mapCursors.precise;
  const text=field(p,'SVG 路径 d','','textarea',null,{maxLength:32000,placeholder:'在上方画图或粘贴 0 0 24 24 坐标的路径'});
  const row=panelRow(p),parts=[],status=el('p');let down=null,preview='';
  function refresh(){
   const c=canvas.getContext('2d');c.setTransform(16,0,0,16,0,0);c.clearRect(0,0,24,24);
   const d=(parts.join('')+preview).trim();text.value=d;
   if(!d)return;
   if(validSign({key:'u_preview',d,color:color.value,fill:fill.value,name:'preview'}))mapSign(c,false,null,12,12,{d,fill:fill.value},9,color.value)
  }
  function coord(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.x,e.clientY-r.y].map(n=>Math.round(10*clamp(n/r.width*24,1,23))/10)}
  canvas.onpointerdown=e=>{if(down!==null)return;down=e.pointerId;canvas.setPointerCapture(down);preview='M'+coord(e);refresh()};
  canvas.onpointermove=e=>{if(down!==e.pointerId||text.value.length>31800)return;preview+='L'+coord(e);refresh()};
  canvas.onpointerup=canvas.onpointercancel=e=>{if(e.pointerId!==down)return;if(preview.includes('L'))parts.push(preview);preview='';down=null;refresh()};
  text.oninput=()=>{parts.splice(0,parts.length,text.value.trim());refresh()};
  color.oninput=fill.onchange=refresh;
  button(row,'撤销一笔',()=>{parts.pop();refresh()});button(row,'清空',()=>{parts.length=0;refresh()});
  const input=el('input');input.type='file';input.accept='.svg';input.hidden=true;row.append(input);
  button(row,'导入 SVG…',()=>input.click());
  input.onchange=async()=>{
   const file=input.files[0];if(!file)return;
   try{
    if(file.size>150000)throw Error('文件过大');
    const xml=new DOMParser().parseFromString(await file.text(),'image/svg+xml'),svg=xml.documentElement;
    if(svg.localName!=='svg'||!/^0[ ,]+0[ ,]+24[ ,]+24$/.test(svg.getAttribute('viewBox')||'')||svg.querySelector('[transform],use,image,circle,rect,polygon,line,polyline,ellipse,text,defs,script,style'))throw Error('请转为 24 × 24、无变换的纯路径 SVG');
    const d=[...svg.querySelectorAll('path')].map(n=>n.getAttribute('d')||'');
    if(!d.length||d.some(v=>!/^M/.test(v))||!validSign({key:'u_preview',d:d.join(''),color:color.value,fill:fill.value,name:'preview'}))throw Error('需要以 M 开头的简单路径');
    parts.splice(0,parts.length,...d);if(!name.value)name.value=file.name.replace(/\.svg$/i,'').slice(0,36);refresh();status.textContent='已导入几何轮廓，使用上方的颜色和填充。'
   }catch(err){status.textContent=err.message}
  };
  p.append(status);note(p,'使用笔或鼠标绘制。SVG 仅提取 24 × 24 画框中的单色路径，颜色由上方设置。图标保存在本工程。');
  return()=>{
   const s={key:'u_'+id(),name:name.value.trim(),color:color.value,fill:fill.value,d:text.value.trim()};
   if(!validSign(s)||!CSS.supports('offset-path','path("'+s.d+'")'))throw Error('请填写名称和有效的 SVG 图形路径');
   if((doc.symbols?.length||0)>=512)throw Error('自定义符号已达 512 个');
   change({symbols:[...(doc.symbols||[]),s]},'创建自定义图标');chooseSign(s.key,s.color,at)
  }
 },'保存并绘制')
}

// These thematic presets create editable vector layers. They never change regional topology or water flow.
const dashPatterns={dash:[7,4],dot:[.5,4],route:[10,4,2,4],province:[10,3,1.5,3,1.5,3],county:[6,3,1,3],disputed:[4,4],seasonal:[7,2,2,2],pipe:[13,3,2,3],track:[3,3],powerLine:[12,3,1,3],contour:[2,2]};
Object.assign(strokeNames,{province:'省级界线',county:'县级界线',disputed:'争议界线',seasonal:'季节河',pipe:'管线',track:'小路',powerLine:'输电线',contour:'间曲线'});
function layerDashes(style,t=1){return Object.hasOwn(dashPatterns,style)?dashPatterns[style].map(n=>n*t):[]}
function registerSignLayer(k,name,kind,opts){
 presets[k]=[name,kind,opts];glyphs[k]=kind==='polygon'?tools.polygon[2]:tools.line[2];
 signTools.push({key:k,name,group:'线和面',sample:opts,use:()=>choosePreset(k)})
}
for(let [k,n,s,c,w,stroke] of [
 ['province','省界','province','#73435d',1.6],['county','县界','county','#72536d',1.3],['townEdge','乡界','dot','#77596f',1],
 ['disputed','争议线','disputed','#a3444a',2],['reserveEdge','保护区界','route','#30784e',1.4],
 ['freeway','高速公路','road','#ffb872',4,'#a8583a'],['arterial','干线公路','road','#ffd79c',3.2,'#985b37'],
 ['localRoad','支路','road','#fffdf6',1.8,'#a9957d'],['trail','小径','track','#805a38',1.4],
 ['cycleway','自行车道','dash','#508768',1.6],['ferryWay','轮渡线','route','#467eae',1.4],
 ['electric','输电线','powerLine','#655e66',1.1],['pipeline','管线','pipe','#933e78',1.3],
 ['underPipe','地下管线','dot','#824d7c',1.5],['isohypse','等高线','solid','#966237',1.1],
 ['indexContour','计曲线','solid','#87522c',1.9],['supplement','间曲线','contour','#9f7651',1],
 ['isobath','等深线','solid','#5b9cb7',1.1],['waterway','运河','solid','#287fa2',2.8],
 ['seasonal','季节河','seasonal','#2e8abb',1.6],['watershed','分水岭','route','#6655a5',1.3],
 ['dike','堤防','solid','#796e54',1.7]
])registerSignLayer(k,n,'line',{style:s,color:c,width:w,...(stroke?{stroke}:{})});
for(let [k,n,c,stroke] of [
 ['built','建成区','#d79683','#956d61'],['industrial','工业区','#aaa4b1','#726c79'],['agri','耕地','#e3d673','#ad9c40'],
 ['forest','林地','#87bd7f','#58935e'],['shrub','灌木地','#b8c978','#85924e'],['meadow','牧草地','#c8dc92','#769159'],
 ['sand','沙地','#e8ce87','#b3a364'],['rock','裸岩','#bba997','#927967'],['glacier','冰川区','#d0eff6','#80bcca'],
 ['reservoir','水库','#83c7de','#2d79a0'],['tidal','潮间带','#9ad5c1','#529487'],['salt','盐田','#c7dcde','#64999f'],
 ['airportArea','机场用地','#cebbd8','#826589'],['harbourArea','港区','#abaed4','#737a9b'],['landfill','填埋场','#beb3aa','#917665'],
 ['buildingArea','建筑轮廓','#c9a692','#745744']
])registerSignLayer(k,n,'polygon',{color:c,stroke,fill:60,width:1});
function layerSignPreview(s){
 const a=s.sample,svg=document.createElementNS(nsSign,'svg');svg.setAttribute('viewBox','0 0 24 24');
 function path(d,fill,color,w,dash=[]){
  const p=document.createElementNS(nsSign,'path');p.setAttribute('d',d);p.setAttribute('stroke',color);p.setAttribute('stroke-width',w);
  p.setAttribute('stroke-dasharray',dash.join(' ')||'none');p.setAttribute('fill',fill);p.setAttribute('stroke-linecap','round');svg.append(p)
 }
 if(a.fill)path('M2 5H22V19H2Z',a.color,a.stroke,1.3);
 else{
  const d='M2 16L22 8';
  if(a.style==='road')path(d,'none',a.stroke,a.width+2);
  path(d,'none',a.color,Math.max(1.4,a.width),layerDashes(a.style,.63))
 }
 return svg
}
