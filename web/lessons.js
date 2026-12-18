'use strict';
// The editor overlays one map-anchored note at a time. The notes travel with a saved
// practice project but never enter the feature index, the legend or export renderers.
const tutorials={
 coast:{title:'潮门列岛',topic:'海岸与笔刷',space:'paint',steps:[
  [517,522,'画一座无归属小岛','南岛的棋盘格表示尚无归属。按 B，在地理笔刷里选「陆地」，到南岛东侧的海面点一下，造一座小岛。','新岛会显示同样的格子。'],
  [322,287,'吸取西潮的归属','保持陆地笔刷，按住 Alt，用吸管尖端的小圈点西潮的橙色平地。松开 Alt，回到南岛涂一笔。','笔刷显示「西潮」，涂过的格子变成橙色。'],
  [455,256,'从林地里擦出空隙','按 J 切到群系，按住 Alt 点这片针叶林。往外补一笔，再按住 E 在林间擦出一条小径。','地表纹理消失，海岸和归属保留。松开 E 可以接着画。']
 ]},
 district:{title:'岭北三郡',topic:'政区与交界',space:'design',steps:[
  [679,309,'先认国界','在右侧「政区」面板底部点「交界」，为第一级选停火线，点「应用」。','只有两国共边变成停火线，海岸保持原样。'],
  [435,285,'进入岭北','在政区树点「岭北」最右的 ›。再打开「交界」，查看第二级的省界设置。','三郡各有底色，榆川只保留白色轮廓。'],
  [379,228,'把一段边界推向东边','在岭北内部单击「栖山郡」，按 G。沿东部边缘向松原郡涂一小笔。','两郡共用的新边界会一起移动。按 Ctrl+Z 可撤销。']
 ]},
 river:{title:'雾松河谷',topic:'河流与高程',space:'relief',steps:[
  [572,388,'调整中游河宽','放大雾松河中游，按 Shift+W。看见横断面后，从河心向岸外拖动，再按住 Alt 拖动试试。','只改变局部宽度。按住 Shift 拖动可调整整条河。'],
  [542,231,'给上游接一条支流','按 R，从望月湖西北侧山脚起笔，顺坡画到湖边松开。保持顶部的吸附开关打开。','靠近湖岸时，蓝色空心菱形预告河口落点。'],
  [684,354,'查看上游集水范围','在「地形」工作区将显示模式改为「地形晕渲」。按 O 点坡脚，到「高程与水文」面板点「生成汇水区」。','汇水由高程网格推演，和手绘河线可以不同。']
 ]},
 trains:{title:'三港联运',topic:'交通与可达性',space:'network',steps:[
  [225,342,'西浦去东港','在「交通网络」面板选起点「西浦」、终点「东港」。网络选「全部可见线路」，优化目标选「最短时间」，点「计算路径」。','北环铁路绕得远，车速却更高。'],
  [545,413,'换一条更短的路','把优化目标切到「最短距离」，再点「计算路径」。比较结果里的千米和分钟。','经过湾口的公路里程更短，用时更长。'],
  [635,547,'南渡能在一小时内到达吗','把起点设为「湾口」，时限填 60，点「分析可达范围」。把网络改成「道路」再算一次。','南渡要靠客轮接入。只走公路时，岛上没有可达城镇。']
 ]},
 eras:{title:'双湾群岛',topic:'年代与排版',space:'time',steps:[
  [486,382,'渡桥以前叫什么','在「年代」工作区选 1702 年作对照。拖动画面中间的分隔条，让它越过渡桥。','左侧旧地名是石渡，右侧是渡桥。'],
  [606,393,'找出新增的铁路','让分隔条扫过南部河谷。对照结束后，在年代面板把对照项切回关闭。','1894 年的山麓快线连通鹿野和南浦。'],
  [849,350,'把两段历史放上同一页','切到「排版」工作区，点「编辑版面…」。打开预设的 A4 页面，检查主图和右上角小图。','主图展示 1894 年，小图保留 1702 年。可导出 PNG 或 SVG。']
 ]}
};
// Touch instructions are view-only. Copies retain the original desktop steps.
const touchLesson={
 coast:['在常用画笔中点「陆地」，在西潮岛东面的海面点一下。','点顶部吸管，在西潮岛内取样，再到南岛补一笔。','选「群系」，长按针叶林取样。补一笔，再点顶部橡皮擦出一条小路。'],
 district:['点「政区」，在画笔设置中打开交界，试着把第一级改为停火线。','点顶栏叠层图标，在政区面板点岭北右侧的 ›，再查看第二级交界。','在政区面板点栖山郡，收起后用政区笔刷向松原郡涂一笔。双指轻点可撤销。'],
 river:['双指放大河道。打开四格工具菜单，选「河宽」，从河心向岸边拖动。','点「河流」，从望月湖西北侧山脚起笔，顺坡画到湖边松开。','点叠层图标进入高程面板，选地形晕渲。在四格工具菜单中选汇水，点山坡后生成汇水区。'],
 trains:['打开叠层菜单里的交通，选择西浦到东港，计算最短时间。','把方案切到最短距离，比较两次结果的千米和时间。','在交通面板里从湾口分析 60 分钟可达范围，再选择仅公路比较。'],
 eras:['打开叠层菜单里的年代，选择 1702 年作为对照，拖动分隔线比较两岸。','先关闭年代对照，再进入交通面板，计算松津至望湾的路线。','在叠层菜单里打开排版，查看示例版面中引用的不同年代。']
};
function lessonMap(key){
 const spec=tutorials[key],m=key==='eras'?exampleMap():practiceMap(key);
 m.lesson={key,steps:structuredClone(spec.steps)};
 return m
}
function lessonDialog(title,cl){
 const d=el('dialog',cl),top=el('div','lessonHead');
 d.setAttribute('aria-label',title);d.append(top);top.append(el('h2','',title));
 button(top,'关闭',()=>d.close()).title='关闭  Esc';
 document.body.append(d);d.onclose=()=>d.remove();return d
}
function openGuide(){
 const d=lessonDialog('图文使用说明','manualWindow'),frame=el('iframe');
 frame.title='Atlas Workshop 图文使用说明';frame.src='guide/index.html';
 d.append(frame);d.showModal()
}
function startExample(key){
 guard(()=>{
  loadProject(lessonMap(key));loadWorkspace(tutorials[key].space);resize();fit();
  if(key==='coast')choosePreset('land')
 })
}
function openExample(){
 const d=lessonDialog('打开示例工程','examplesWindow');
 const list=el('div','exampleList');
 d.append(el('p','','选择一张地图，跟着图上的提示动手。每次打开都是一份新副本，可用 Ctrl+S 另存。'),list);
 for(const [key,s] of Object.entries(tutorials)){
  const b=button(list,'',()=>{
   d.close();
   startExample(key)
  },'exampleCard');
  b.dataset.example=key;
  const img=el('img');img.alt='';img.src='guide/'+key+'.webp';
  b.append(img,el('strong','',s.title),el('span','',s.topic),el('small','','从「'+s.steps[0][2]+'」开始  ›'))
 }
 const guide=button(list,'',()=>{d.close();openGuide()},'exampleGuide');
 guide.append(el('strong','','图文使用说明  ↗'),el('span','','查看工具、快捷键和操作截图'));
 d.showModal()
}
let lessonUI=null;
function mountLesson(){
 lessonUI?.root.remove();lessonUI=null;
 const data=doc.lesson;
 if(!data||typeof data.key!=='string'||!Object.hasOwn(tutorials,data.key))return;
 const steps=data.steps;
 if(!Array.isArray(steps)||!steps.length||steps.length>30||!steps.every(a=>Array.isArray(a)&&a.length===5&&a.slice(0,2).every(Number.isFinite)&&a.slice(2).every(t=>typeof t==='string'&&t.length<=300)))return;
 const root=el('div','mapLesson'),card=el('section','lessonNote'),line=el('div','lessonLine'),dot=el('div','lessonDot');
 const mini=button(root,'地图讲解',()=>{mini.hidden=true;card.hidden=false;positionLesson()},'lessonMini');
 mini.hidden=true;stage.append(root);root.append(line,dot,card);card.setAttribute('aria-label','地图讲解');
 const top=el('div','lessonHead'),n=el('b'),title=el('strong'),text=el('p'),check=el('p'),nav=el('div','lessonNav');
 card.append(top,title,text,check,nav);top.append(n);
 button(top,'收起',()=>{mini.hidden=false;card.hidden=true;positionLesson()});
 const locate=button(nav,'定位',()=>{
  const [x,y]=steps[lessonUI.index];frame([x,y,580,390])
 });
 locate.title='将讲解位置移到画布中央';
 const back=button(nav,'上一步',()=>show(lessonUI.index-1));
 const next=button(nav,'下一步',()=>{if(lessonUI.index===steps.length-1){show(0);top.lastChild.click()}else show(lessonUI.index+1)},'action');
 lessonUI={root,card,line,dot,index:0,steps,refreshText:()=>show(lessonUI.index,true)};
 function show(i,keepView=false){
  lessonUI.index=i;
  n.textContent=tutorials[data.key].topic+'   ·   '+(i+1)+' / '+steps.length;
  const [x,y,h,t,v]=steps[i];title.textContent=h;text.textContent=atlasDevice.touch&&t===tutorials[data.key].steps[i]?.[3]?touchLesson[data.key]?.[i]||t:t;check.textContent=v;
  back.disabled=i===0;next.textContent=i===steps.length-1?'完成':'下一步';
  if(i>0&&!keepView){
   const [a,b]=screen(x,y);
   if(a<20||b<20||a>W-20||b>H-20)locate.click()
  }
  positionLesson()
 }
 show(0)
}
function positionLesson(){
 if(!lessonUI)return;
 const {card,line,dot,index,steps}=lessonUI;
 if(card.hidden){line.hidden=dot.hidden=true;return}
 const [x,y]=screen(...steps[index]),w=card.offsetWidth,h=card.offsetHeight;
 const left=x>W*.5?14:W-w-14,top=y>H*.5?14:Math.max(14,H-h-18);
 card.style.left=left+'px';card.style.top=top+'px';
 const a=clamp(x,left,left+w),b=clamp(y,top,top+h),d=Math.hypot(x-a,y-b);
 line.hidden=dot.hidden=x<0||x>W||y<0||y>H||d<9;
 if(line.hidden)return;
 Object.assign(line.style,{left:a+'px',top:b+'px',width:d-7+'px',transform:'rotate('+Math.atan2(y-b,x-a)+'rad)'});
 dot.style.left=x+'px';dot.style.top=y+'px'
}
