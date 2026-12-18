const surfaceMarks={'湿地':'h2m-1 0v-1.6m-.55 1.6l-.55 -.85m1.68 .85l.6 -.85','旱区':'h.11','针叶林':'m0 1v-3m-1.4 2l1.4 -2.8 1.4 2.8m-2.3 -1.4l.9 -1.5 .9 1.5','阔叶林':'v1.1m0 -1.1a1.4 1.4 0 1 0 -.01 0','草原':'m-1 -1l1 1 .8 -1.5m-.8 1.5v-2','冰原':'h2m-1 -1v2m-2 1h4','沙丘':'m-1 0q1.6 -2.6 3.4 0m-1.8 -.7l1 .7'};
function gridStep(t){let d=doc.grid?.step||0;return d>0?Math.max(d,12/t):scaleUnits(t)[0]/doc.km}
const caches=new WeakMap(), refImages=new Map();
function memo(item,key,build){
 let m=caches.get(item);if(!m)caches.set(item,m=new Map());
 if(!m.has(key))m.set(key,build());return m.get(key)
}
function polygonD(rings,detail=0){
 return memo(rings,detail,()=>rings.map(r=>{
  if(!r.length)return '';
  const b=bounds(r);if(detail&&Math.max(b[2]-b[0],b[3]-b[1])<detail)return '';
  const z=abbr(r,detail);return 'M'+z.join(' ')+'Z'
 }).join(''))
}
function lineD(f){
 return memo(f,'line',()=>f.path||'M'+f.pts.join(' '))
}
function fitLegend(n,sw,w,h){
 // Minimise columns at full size. When the sheet is too small, fit every row together.
 let best={scale:0};
 for(let cols=1;cols<=Math.max(n,1);cols++){
  const rows=Math.ceil(n/cols),scale=Math.min(1,Math.max(1,w-32)/(cols*sw),h*.72/(41+rows*19));
  if(scale>best.scale)best={cols,rows,scale};
  if(scale===1||cols*sw*best.scale>w)break
 }
 return best
}
// Editor only. A world map without an owner has land geometry, never transparent pixels.
let vacantTile;
function vacantFill(c,t){
 if(!vacantTile){
  vacantTile=document.createElement('canvas');vacantTile.width=vacantTile.height=16;
  const q=vacantTile.getContext('2d');
  q.fillStyle='#f4f2ed';q.fillRect(0,0,16,16);q.fillStyle='#d8d6d1';
  q.fillRect(0,0,8,8);q.fillRect(8,8,8,8)
 }
 const pattern=c.createPattern(vacantTile,'repeat');
 pattern.setTransform(new DOMMatrix().scale(1/t));return pattern
}
function drawMap(c,w,h,v,svg=false,quality=false,hideUI=false,legendOnly=false,metrics=null){
 const clipIds=new Map();let out=[],defs=[],serial=0,t=v.s,ratio=1/t;
 const dx=w/2-v.x*t,dy=h/2-v.y*t,box=[-dx/t,-dy/t,(w-dx)/t,(h-dy)/t];
 const level=quality||svg?0:t<.75?1.1:t<1.8?.48:t<4?.18:0;
 function begin(){if(svg)out.push('<g>');else c.save()}
 function end(){if(svg)out.push('</g>');else c.restore()}
 function clip(rs){
  const val=polygonD(rs,level);
  if(svg){let uid=clipIds.get(rs);if(!uid){uid='clip'+serial++;clipIds.set(rs,uid);defs.push('<clipPath id="'+uid+'"><path clip-rule="evenodd" d="'+val+'"/></clipPath>')}out.push('<g clip-path="url(#'+uid+')">')}
  else{c.save();c.clip(memo(rs,'p'+level,()=>new Path2D(val)),'evenodd')}
 }
 function line(d,fill,stroke,sw=0,dash=[],key=null,code='p'){
  if(!d)return;
  if(svg){out.push('<path d="'+d+'" fill-rule="evenodd" fill="'+(fill||'none')+'"'+(stroke?' stroke="'+stroke+'" stroke-width="'+sw+'"':'')+(dash.length?' stroke-dasharray="'+dash.join(' ')+'"':'')+'/>');return}
  let p=key?memo(key,code,()=>new Path2D(d)):new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(p,'evenodd')}
  if(stroke&&sw>0){c.lineWidth=sw;c.strokeStyle=stroke;c.setLineDash(dash);c.stroke(p)}
 }
 function shape(rs,fill,stroke,sw,dash=[]){if(!rs.length||!overlaps(bounds(rs),box))return;
 line(polygonD(rs,level),fill,stroke,sw,dash,rs,'p'+level)}
 function text(x,y,msg,size,color='#193847',weight=500,angle=0,align='middle',halo='#fffefa',pad=.19){
  if(msg==null||msg==='')return;
  if(svg){out.push('<text x="'+x+'" y="'+y+'" transform="rotate('+angle+' '+x+' '+y+')" font-size="'+size+'" text-anchor="'+align+'" dominant-baseline="central" fill="'+color+'" font-weight="'+weight+'" paint-order="stroke" stroke="'+(halo||'none')+'" stroke-width="'+size*pad+'">'+esc(msg)+'</text>');return}
  c.save();c.translate(x,y);c.rotate(angle*Math.PI/180);c.font=weight+' '+size+'px "Microsoft YaHei UI",sans-serif';c.textAlign=align==='middle'?'center':align==='start'?'left':'right';c.textBaseline='middle';c.setLineDash([]);
  if(halo){c.lineWidth=size*pad;c.strokeStyle=halo;c.strokeText(msg,0,0)}
  c.fillStyle=color;c.fillText(msg,0,0);c.restore()
 }
 function mark(x,y,k,r,color){
  const spec=symbolFor(k);
  if(spec?.d&&(spec.key.startsWith('u_')||!['city','capital','dot','port','peak','ruin','star'].includes(k)))return mapSign(c,svg,out,x,y,spec,r,color);
  let unit={port:'M0 -1V1M-.6 -.35H.6M-1 .2Q0 1.7 1 .2',peak:'M0 -1L1 .8H-1Z',ruin:'M-1 .1V-1H.15M.6 -1H1V.45M1 .8V1H-1V.52M-.45 .4H0V-.46',star:'M0 -1.4L.36 -.4L1.4 0L.36 .38L0 1.4L-.4 .4L-1.4 0L-.4 -.4Z'}[k];
  if(unit){
   const d=unit.replace(/(-?(?:\d*\.)?\d+)\s+(-?(?:\d*\.)?\d+)/g,(_,a,b)=>pt(x+a*r,y+b*r).join(' ')).replace(/([HV])(-?(?:\d*\.)?\d+)/g,(_,s,n)=>s+round((s==='H'?x:y)+n*r));
   line(d,k==='peak'||k==='star'?color:null,color,r*.3);return
  }
  function circle(r,fill,col){line('M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0',fill,col,r*.38)}
  circle(r,k==='dot'?color:'#fcfbf7',color);if(k==='capital')circle(r*.47,color,null)
 }
 function near(f){if(f.rings)return f.rings.length&&overlaps(bounds(f.rings),box);if(f.pts)return overlaps(expand(bounds(f.pts),f.r||3),box);
  return f.x===undefined||overlaps(expand([f.x,f.y,f.x,f.y],(f.size||9)*10),box)}
 function font(z,low=10,high=23){return clamp(z*t,low,high)*ratio}
 const base=doc.rings,inside=reg(scope),rs=currentRegions(),primary=inside?inside.rings:base;
 const size=doc.km,fill=inside?inside.color:doc.land;
 const borderStyle=boundaryStyle();
 const shared=rs.length>=2&&layerBy('region')?.visible&&borderStyle.kind!=='隐藏'?boundaryPaths(rs,scope):[];
 const bordersHere=shared.filter(path=>overlaps(bounds(path),box));
 if(svg)out.push('<rect width="100%" height="100%" fill="'+doc.sea+'"/><g transform="translate('+dx+' '+dy+') scale('+t+')">');
 else{c.save();c.fillStyle=doc.sea;c.fillRect(0,0,w,h);c.translate(dx,dy);c.scale(t,t);c.lineCap=c.lineJoin='round'}
 let list=doc.layers.slice().reverse().filter(l=>l.visible);
 const layers=new Map(list.map(l=>[l.id,l]));
 const eligible=f=>!(inside&&f.worldOnly)&&!f.hide&&near(f)&&(!f.extent||overlaps(f.extent,box)&&(!inside||overlaps(f.extent,bounds(primary))))&&(!inside||f.path||intersectsScope(f,primary));
 const groups=groupsFor(doc.features),inView=new Map();
 const of=k=>{if(!inView.has(k))inView.set(k,(groups.get(k)||[]).filter(eligible));return inView.get(k)};
 const selectedRegion=reg(selected);
 // Reserve administrative labels before placing towns. Offsets are in screen space.
 const occupied=[],adminLabels=[];
 // Text may overhang open water. Avoid neighbouring land without slicing glyphs at the coastline.
 const probe=inside?memo(primary,'labelProbe',()=>document.createElement('canvas').getContext('2d')):null;
 const inLand=(rs,x,y)=>probe.isPointInPath(memo(rs,'p'+level,()=>new Path2D(polygonD(rs,level))),x,y,'evenodd');
 function crossesNeighbour(rect){
  if(!inside)return false;
  const [x,y,r,b]=rect;
  for(let a of [x,(x+r)/2,r])for(let v of [y,(y+b)/2,b])
   if(!inLand(primary,a,v)&&inLand(base,a,v))return true;
  return false
 }
 function labelBox(x,y,msg,size,align='middle'){
  const half=Array.from(String(msg)).reduce((n,ch)=>n+(/^[ -~]$/.test(ch)?.59:1),0)*size*.53;
  const cx=x+(align==='start'?half:align==='end'?-half:0);
  return [cx-half-1.7*ratio,y-size*.66,cx+half+1.7*ratio,y+size*.66]
 }
 function labelAt(x,y,msg,size,mode,draw,forced=false,style){
  if(style?.mode==='off')return;
  if(style){x+=style.x*ratio;y+=style.y*ratio;forced=style.force||style.mode==='fixed'}
  if(!msg||!Number.isFinite(x)||!Number.isFinite(y))return;
  const shifts=style?.mode==='fixed'?[[0,0]]:mode==='town'?[[.56,0,'start'],[-.56,0,'end'],[0,1.34],[0,-1.34],[.6,1.3,'start'],[-.6,-1.3,'end']]:
   [[0,0],[0,-1.28],[0,1.28],[1.3,0],[-1.3,0],[0,-2.55],[0,2.55]];
  let first;
  for(let [a,b,align='middle'] of shifts){
   const xx=x+a*size,yy=y+b*size,rect=expand(labelBox(xx,yy,msg,size,align),(style?.pad||0)*ratio);if(crossesNeighbour(rect))continue;if(!first)first=[xx,yy,align,rect];
   if(doc.declutter!==false&&occupied.some(r=>overlaps(r,rect)))continue;
   occupied.push(rect);draw(xx,yy,align);return
  }
  if(forced&&first){occupied.push(first[3]);draw(...first)}
 }
 if(!legendOnly&&layers.has('region')&&layers.has('label')){
  for(let r of rs.filter(r=>r.rings.length&&r.x!=null&&overlaps(box,bounds(r.rings)))){
   const b=bounds(r.rings);
   let fs=font(r.size||clamp(Math.sqrt((b[2]-b[0])*(b[3]-b[1]))*.065,8,28),10,25);
   labelAt(r.x,r.y,r.name,fs,'region',(x,y)=>adminLabels.push({x,y,r,fs}),true,r.letter)
  }
 }
 if(!legendOnly&&layers.has('label')){
  for(let l of list)for(let o of of(l.id))if(o.letter?.mode==='path'&&o.pts){
   const a=o.letter,glyphs=pathGlyphs(o,t),rects=glyphs.map(g=>expand([g.x,g.y,g.x,g.y],g.size*.66+a.pad*ratio));
   if(inside&&(glyphs.some(g=>!inLand(primary,g.x,g.y))||rects.some(crossesNeighbour)))continue;
   if(!a.force&&doc.declutter!==false&&rects.some(b=>occupied.some(r=>overlaps(r,b))))continue;
   occupied.push(...rects);adminLabels.push({glyphs,a})
  }
 }
 // Keep coastlines for orientation. Neighbouring land has no themes, borders or labels.
 if(!legendOnly&&inside&&layers.has('land'))shape(base,'#ffffff','#86a5b0',.9*ratio);
 for(const l of legendOnly?[]:list){
  let k=l.id;if(k==='legend')continue;
  if(svg)out.push('<g id="'+k+'" opacity="'+l.opacity+'">');
  else{c.save();c.globalAlpha=l.opacity}
  let clampLand=['region','pattern','lake','river','ridge','border'].includes(k);
  if(inside&&(l.kind||k==='reference'))clampLand=true;
  if(clampLand)clip(primary);
  if(l.kind){
   for(let o of of(k)){
    let col=themeColor(o,o.color||l.color),sw=(o.width||l.width)*ratio;
    if(o.rings)shape(o.rings,col+Math.round(l.fill*2.55).toString(16).padStart(2,'0'),l.stroke,sw);
    else if(o.pts){
     if(Number.isFinite(l.contourStep)&&l.contourStep>0&&Number.isFinite(o.attrs?.高程_m)&&Math.round(o.attrs.高程_m/l.contourStep)%5!==0){
      const size=(doc.dem?.cell||1)*t;if(size<5)continue;sw*=.55
     }
     const d=lineD(o);
     if(l.style==='road'||l.style==='rail')line(d,null,l.stroke,sw+ratio*1.7,[],o);
     if(l.style==='rail')line(d,null,l.stroke,sw+ratio*5,[ratio,ratio*5],o);
     const dash=layerDashes(l.style,ratio);
     line(d,null,col,sw,dash,o)
    }else mark(o.x,o.y,l.icon||'city',sw,col);
    if(l.labels&&o.name&&o.letter?.mode!=='path'&&o.letter?.mode!=='off'){
     let [x,y]=o.pts?o.pts[Math.floor(o.pts.length/2)]:locOf(o);
     const s=(l.font||12)*ratio;labelAt(x,y,o.name,s,pointObject(o)?'town':'place',(u,v,a)=>text(u,v,o.name,s,o.letter?.color||l.stroke,500,o.angle||0,a,o.letter?.halo===false?null:undefined),false,o.letter)
    }
   }
  }
  if(k==='reference'&&doc.reference){
   const ref=doc.reference,[x,y,r,b]=ref.rect;
   if(svg)out.push('<image href="'+ref.src+'" x="'+x+'" y="'+y+'" width="'+r+'" height="'+b+'" preserveAspectRatio="none"/>');
   else{
    let im=refImages.get(ref.src);if(!im){im=new Image();im.onload=requestPaint;im.src=ref.src;refImages.clear();refImages.set(ref.src,im)}
    if(im.naturalWidth)c.drawImage(im,x,y,r,b)
   }
  }
  if(k==='land'){
   const checks=!svg&&!hideUI&&!inside&&layers.has('region');
   shape(primary,checks?vacantFill(c,t):fill,'#6893a2',clamp(t*.85,.85,2.6)*ratio);
   // Keep the underlying land colour under hidden and translucent districts.
   if(checks)for(const r of child(''))if(r.hide||layers.get('region').opacity<1)shape(r.rings,fill,null,0)
  }
  if(k==='region'){
   for(let r of rs)shape(r.rings,themeColor(r,r.color),null,0);
   if(bordersHere.length){
    const {kind,color,width}=borderStyle;
    if(svg)out.push('<g data-boundary-level="'+boundaryDepth()+'" data-boundary-kind="'+kind+'">');
    for(const path of bordersHere){
     const d=memo(path,'shared',()=> 'M'+path.join(' '));
     line(d,null,color,width*ratio,borderDash(kind,ratio),path,'boundary')
    }
    if(svg)out.push('</g>')
   }
  }
  if(k==='elevation'&&doc.dem){
   const d=doc.dem,a=terrainSurface(d,doc.km),w=d.cell*d.nx,h=d.cell*d.ny;
   if(inside)clip(primary);
   if(svg)out.push('<image href="'+a.toDataURL()+'" x="'+d.x+'" y="'+d.y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="none"/>');
   else c.drawImage(a,d.x,d.y,w,h);
   if(inside)end()
  }
  if(k==='pattern')for(let f of of(k)){
   const tip=annotation(f.brushId),wet=f.style==='湿地',col=f.color||surfaceColor(surfaceKey(f)),mark=tip?surfacePath(tip):surfaceMarks[f.style]||'h.11';
   const box=bounds(f.rings),step=Math.max((f.spacing||(['湿地','旱区'].includes(f.style)?wet?4:3:6)), Math.sqrt((box[2]-box[0])*(box[3]-box[1])/11000));
   const d=memo(f,'texture',()=>{
    let data='',row=0;for(let y=box[1];y<box[3];y+=step*.84){
     for(let x=box[0]+(row%2)*step*.5;x<box[2];x+=step){
      data+='M'+round(x)+' '+round(y)+mark
     }row++
    }return data
   });
   clip(f.rings);line(d,null,col,wet?.22:.41,[],f,'ink');end()
  }
  if(k==='ridge'){
   for(let r of of(k)){
    const paths=memo(r,'peaks',()=>ridgeInk(r));
    for(let j=0;j<(t>1.7||quality?3:2);j++)line(paths[j],null,['#69594a','#8f7763','#a28a74'][j],Math.max(.32*ratio,[.53,.37,.24][j]*r.r/7),[],r,'ridge'+j)
   }
  }
  if(k==='river'||k==='border'){
   for(let r of of(k)){
    const wid=Math.max((k==='border'?.78:.62)*ratio,r.width||.7),col=themeColor(r,r.color||(k==='border'?'#614759':'#2e85ae'));
    if(!hideUI&&gesture?.k==='width'&&gesture.h.o===r)continue;
    if(k==='river'&&!r.canal&&!r.path&&r.pts.length>1&&(r.radii||legacyFlow(r)))drawRiver(c,r,t,col,svg,out);
    else if(r.band&&!r.canal)shape(r.band,col,null,0);else line(lineD(r),null,col,wid,r.canal?[wid*2,wid]:k==='border'?borderDash(r.role,wid/1.6):[],r);
    if(k==='river'&&doc.arrows&&!r.canal&&r.pts?.length>1){
     let len=0;const ps=r.pts,sz=clamp(Math.max(wid*2,4*ratio),2*ratio,8*ratio);
     for(let j=1;j<ps.length;j++){
      const a=ps[j-1],b=ps[j],dist=distance(a,b);
      len+=dist;
      if(!dist||len<Math.max(24*ratio,dist*.25)&&j<ps.length-1)continue;
      if(len*t<10)continue;
      let x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,u=(b[0]-a[0])/dist*sz,v=(b[1]-a[1])/dist*sz;
      line('M'+pt(x+u,y+v)+'L'+pt(x-u*.72+v*.7,y-v*.72-u*.7)+' '+pt(x-u*.72-v*.7,y-v*.72+u*.7)+'Z','#075a7a',null);len=-85*ratio
     }
    }
    if(!r.path&&k==='border'&&['停火线','长城'].includes(r.role)){
     let step=wid*6,len=0,ps=r.pts;
     for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i],d=distance(a,b);if(!d)continue;
      while(len<d){const x=a[0]+len/d*(b[0]-a[0]),y=a[1]+len/d*(b[1]-a[1]),z=wid*1.4;
       line('M'+(x-z)+' '+(y-z)+(r.role==='长城'?'h'+z*2+'v'+z*2+'h'+(-z*2)+'Z':'l'+2*z+' '+2*z+'m0 '+(-2*z)+'l'+(-2*z)+' '+2*z),null,col,wid);len+=step}len-=d}
    }
   }
  }
  if(k==='lake')for(let f of of(k))shape(f.rings,themeColor(f,f.color||'#99cee3'),'#3a87a8',Math.max(.54,.65*ratio));
  if(k==='marker'){
   for(let r of of(k)){
    let a=font(r.size||7,9,r.stamp?60:17);if(t<.42&&r.icon==='city')continue;
    mark(r.x,r.y,r.icon,a*(r.stamp?.44:.31),themeColor(r,r.color||'#24404a'));
    if(t>=.57||r.icon==='capital'){
     labelAt(r.x,r.y,r.text,a,'town',(x,y,align)=>text(x,y,r.text,a,r.letter?.color||r.color,500,0,align,r.letter?.halo===false?null:undefined),r.icon==='capital'||r.custom,r.letter)
    }
   }
   for(let r of rs)if(r.seat&&Number.isFinite(r.sx)&&t>.55){
    if(!of('marker').some(f=>f.text===r.seat)){mark(r.sx,r.sy,'city',font(2.2,2.5,5),'#344652');const fs=font(6,9,14);labelAt(r.sx,r.sy,r.seat,fs,'town',(x,y,align)=>text(x,y,r.seat,fs,'#243645',400,0,align))}
   }
  }
  if(k==='label'){
   for(let f of of('label'))if(f.size*t>=6.8||f.custom||f.size>=11&&t>.45){
    let size=font(f.size,10,24),show=(x,y)=>text(x,y,f.text,size,f.letter?.color||themeColor(f,f.color),500,f.angle||0,'middle',f.letter?.halo===false?null:undefined);
    labelAt(f.x,f.y,f.text,size,'place',show,!!f.custom,f.letter|| (f.custom?{x:0,y:0,mode:'fixed'}:null))
   }
   if(t>2.25)for(let r of of('lake'))if(r.name&&r.x!=null&&(!inside||inLand(primary,r.x,r.y))){
    let z=font(5,10,16),y=r.y;for(let q of [...rs,...of('label')])if(Math.abs(q.x-r.x)*t<65&&Math.abs(q.y-y)*t<20)y+=20*ratio;
    labelAt(r.x,y,r.name,z,'place',(x,v)=>text(x,v,r.name,z,'#186186'),true)
   }
  }
  if(clampLand)end();
  if(k==='label'){
   if(layers.has('region')&&inside&&!rs.length)text(inside.x,inside.y,inside.name,font(14,12,21),'#183e4b',700);
   for(let {x,y,r,fs,glyphs,a} of adminLabels){
    if(glyphs){for(let g of glyphs)text(g.x,g.y,g.ch,g.size,a.color,500,g.angle,'middle',a.halo?'#fffefa':null);continue}
    text(x,y,r.name,fs,r.letter?.color||'#183e4b',700,r.angle||0,'middle',r.letter?.halo===false?null:'#fffdf6',.25)
   }
  }
  end()
 }
 if(inside&&!legendOnly)clip(primary);
 if(!hideUI&&selection.size){
  for(let o of selectionObjects()){
   if(!visibleObject(o))continue;
   if(o.rings)shape(o.rings,'#4691ff26','#1667db',1.8*ratio);
   else if(o.pts)line(lineD(o),null,'#146de1',2*ratio,[],o);
   else if(pointObject(o))mark(o.x,o.y,'city',6*ratio,'#146de1')
  }
 }
 if(!hideUI&&layers.has('region')&&selectedRegion?.parent===scope&&selectedRegion?.id!==scope&&selectedRegion?.rings?.length)shape(selectedRegion.rings,'#fff3b42e','#036455',2*ratio,[6*ratio,3*ratio]);
 let f=feature(selected);
 if(!hideUI&&f&&visibleObject(f)&&!(f.type==='river'&&(tool==='river'||tool==='width'))){
  if(f.rings)shape(f.rings,null,'#006652',2*ratio);
  else if(f.pts)line(lineD(f),null,'#0e7766',1.4*ratio,[5*ratio,3*ratio]);
  else if(f.x!=null)mark(f.x,f.y,'city',6*ratio,'#008968')
 }
 if(inside&&!legendOnly)end();
 end();

 if(c===ctx&&!hideUI)paintNeighbours(c);
 if(doc.grid?.show&&(!hideUI||doc.grid.export)){
  let step=gridStep(t),x0=Math.ceil(box[0]/step),y0=Math.ceil(box[1]/step);
  for(let i=x0;i*step<box[2]&&i<x0+500;i++){
   let x=dx+i*step*t;
   line('M'+x+' 0V'+h,null,'#273e544d',.7,[4,3]);
   text(x+3,12,round(i*step),10,'#35516b',500,0,'start','#ffffffcb')
  }
  for(let j=y0;j*step<box[3]&&j<y0+500;j++){
   let y=dy+j*step*t;
   line('M0 '+y+'H'+w,null,'#273e544d',.7,[4,3]);
   text(5,y-7,String(round(j*step)),10,'#35516b',500,0,'start','#ffffffcb')
  }
 }
 if(doc.page?.frame)line('M8 8H'+(w-8)+'V'+(h-8)+'H8Z',null,'#344b5a',1);
 if(doc.page?.title){
  text(w/2,29,doc.page.title,clamp(w/54,15,27),'#1d384c',700);
  text(w/2,55,doc.page.subtitle,12,'#345568')
 }
 if(legendOnly)out=[];
 if(layers.has('legend')&&doc.legend&&(!atlasDevice.touch||hideUI||svg||legendOnly||atlasDevice.legend)){
  begin();const legendOpacity=layers.get('legend').opacity;
  if(svg)out.push('<g opacity="'+legendOpacity+'">');else c.globalAlpha=legendOpacity;
  const corner=doc.corner||'bl',compact=w<700||h<530,sw=legendOnly?184:compact?138:184;
  const signs=new Map();
  for(const f of of('marker'))if(!inside||contains(primary,[f.x,f.y]))signs.set(f.icon+'|'+(f.color||'#214452').toLowerCase(),f);
  let arr=[];const topic=getTheme();
  if(topic&&layers.has(topic.layer)){
   arr.push(['note','',layerName(topic.layer)+' · '+topic.title]);
   const short=n=>Math.abs(n)>=10000?nice(n/10000,2)+'万':nice(n,2);
   for(let [i,b] of topic.bins.entries())arr.push(['color',b.color,short(i?topic.bins[i-1].limit:topic.min)+' – '+short(b.limit)])
  }
  for(let l of list)if(l.kind&&l.id!==topic?.layer&&of(l.id).length&&l.legend!==false){arr.push([l.kind==='polygon'?'color':l.kind==='line'?'vline':'vpoint',l.color,l.name,l])}
  if(layers.has('marker'))for(let f of signs.values())arr.push(['mark',f.icon,symbolFor(f.icon)?.name,f.color]);
  if(bordersHere.length)arr.push(['autoBorder',borderStyle.color,borderStyle.kind,borderStyle]);
  if(layers.has('border'))for(let [s,val]of new Map(of('border').filter(f=>!f.extent||overlaps(f.extent,box)&&(!inside||overlaps(f.extent,bounds(primary)))).map(f=>[f.role,f.color])))if(!bordersHere.length||s!==borderStyle.kind)arr.push(['border',val,s]);
  if(layers.has('pattern'))for(const key of new Set(of('pattern').filter(f=>overlaps(bounds(f.rings),box)&&(!inside||overlaps(bounds(f.rings),bounds(primary)))).map(surfaceKey))){
   arr.push(['pattern',surfaceColor(key),surfaceName(key),annotation(key)])
  }
  if(layers.has('ridge')&&of('ridge').length)arr.push(['m','#725e50','山脉']);
  if((layers.has('river')&&of('river').length)||(layers.has('lake')&&of('lake').length))arr.push(['r','#2684ac','河流与湖泊']);
  if(doc.swatches&&layers.has('region'))for(let r of rs)arr.push(['color',themeColor(r,r.color),r.name]);
  if(doc.legendNotes)for(let n of doc.legendNotes.split('\n').filter(Boolean))arr.push(['note','',n]);
  let {cols,rows:cap,scale}=fitLegend(arr.length,sw,w,h);
  if(legendOnly){
   cols=Math.min(Math.max(1,arr.length),Math.max(1,Math.round(Math.sqrt(19*arr.length*legendOnly.w/(sw*legendOnly.h)))));
   cap=Math.max(1,Math.ceil(arr.length/cols));scale=1
  }
  if(metrics)Object.assign(metrics,{entries:arr.length,font:scale*11,cols});
  let bh=41+cap*19,bw=sw*cols;
  let x=corner.endsWith('l')?16:w-bw*scale-16,y=corner.startsWith('t')?15:h-bh*scale-18;
  if(legendOnly){x=y=0;w=bw;h=bh}
  else if(doc.legendPos){x=doc.legendPos[0]*Math.max(0,w-bw*scale);y=doc.legendPos[1]*Math.max(0,h-bh*scale)}
  if(c===ctx&&!hideUI)legendBox={x,y,w:bw*scale,h:bh*scale};
  if(svg)out.push('<g transform="scale('+scale+')">');else c.scale(scale,scale);
  x/=scale;y/=scale;
  line('M'+x+' '+y+'h'+bw+'v'+bh+'h'+(-bw)+'Z','#fffef5ed','#728d95',.6);
  text(x+12,y+18,(doc.legendTitle||'图例').slice(0,Math.floor(bw/14)-1),13,'#183949',700,0,'start',null);
  for(const [i,[kind,col,n,style]]of arr.entries()){
   const a=x+15+Math.floor(i/cap)*sw,b=y+42+(i%cap)*19;
   if(kind==='vline'){
    const d='M'+a+' '+b+'h17';
    if(['road','rail'].includes(style.style))line(d,null,style.stroke,3.8);
    if(style.style==='rail')line(d,null,style.stroke,6,[1,4]);
    line(d,null,col,style.style==='rail'?1.3:2.3,layerDashes(style.style,.68))
   }
   if(kind==='vpoint')mark(a+7,b,style.icon||'city',4,col);
   if(kind==='mark')mark(a+7,b,col,5.6,style||'#214452');
   if(kind==='color')line('M'+a+' '+(b-5)+'h16v10h-16Z',col,'#546e79',.65);
   if(kind==='m')line('M'+a+' '+(b+3)+'l6 -8 4 5 3 -4 4 7m-11 -8l1 6',null,col,1.3);
   if(kind==='pattern'&&style)line('M'+(a+4)+' '+b+surfacePath(style)+'M'+(a+12)+' '+b+surfacePath(style),null,col,1.45);
   else if(kind==='pattern')line('M'+a+' '+b+(n==='湿地'?'h16m-8 0v-5m0 5l-4 -3m4 3l4 -3':n==='旱区'?'h.1m6 0h.1m6 0h.1m-8 -4h.1m6 0h.1':'m2 1'+(surfaceMarks[n]||'h1')+'M'+(a+10)+' '+(b+1)+(surfaceMarks[n]||'h1')),null,col,1.6);
   if(kind==='r')line('M'+a+' '+b+'q4 -5 8 0t9 0',null,col,2);
   if(kind==='autoBorder'||kind==='border'&&Object.hasOwn(boundaryKinds,n))line('M'+a+' '+b+'h18',null,col,Math.min(2.7,style?.width||1.45),borderDash(n,.55));
   else if(kind==='border')line('M'+a+' '+b+'h18'+(n==='停火线'?'m-13 -3l6 6m0 -6l-6 6':n==='长城'?'m-14 0v-4h4v4':''),null,col,1.35,n==='国界'?[6,2,2,2]:[]);
   text(a+(kind==='note'?0:27),b,(n||'').slice(0,30),Math.min(11,(sw-30)/Math.max(1,Array.from(n||'').reduce((v,c)=>v+(/^[ -~]$/.test(c)?.56:1),0))),'#273947',500,0,'start',null)
  }
  if(svg)out.push('</g></g>');end()
 }
 if(!legendOnly&&doc.page?.north!==false){
  const inset=atlasDevice.touch&&!hideUI&&!svg&&!atlasDevice.tabletLayout()&&matchMedia('(orientation:landscape) and (max-width:959.98px) and (max-height:599.98px),(orientation:landscape) and (max-height:420px)').matches?62:0;
  const northX=doc.corner==='tr'&&doc.legend&&layers.has('legend')?37:w-37-inset;
  text(northX,28,'N',13,'#1b4250',700);line('M'+northX+' 39l-8 34 8 -8 8 8Z','#244859','#fafafa',.9)
 }
 if(!legendOnly&&hideUI&&doc.page?.scale!==false){
  let [n,len]=scaleUnits(t),x=doc.corner==='br'?18:w-len-30;
  line('M'+x+' '+(h-28)+'v6h'+len+'v-6',null,'#1a3e47',2);
  text(x+len/2,h-40,n+' km',12,'#183d45')
 }
 if(svg)return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" font-family="Microsoft YaHei, sans-serif" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs.join('')+'</defs>'+out.join('')+'</svg>'
}
function scaleUnits(s){
 let target=128*doc.km/s,exp=10**Math.floor(Math.log10(target));
 let n=[5,2,1].find(k=>exp*k<=target)*exp;
 return [Number(n.toPrecision(4)),n*s/doc.km]
}
function paint(){
 legendBox=null;const st=performance.now();canvas.style.transform='';ctx.setTransform(dpr,0,0,dpr,0,0);drawMap(ctx,W,H,view);paintCompare(ctx);actual={...view};
 let [n,len]=scaleUnits(view.s);
 $('scale').innerHTML=n+' km<i style="width:'+len+'px"></i>';$('scale').style.right=doc.corner==='br'?'auto':'18px';$('scale').style.left=doc.corner==='br'?'18px':'auto';
 $('scale').hidden=doc.page?.scale===false;
 $('docZoom').textContent=' @ '+nice(view.s*100,1)+'%';
 if(!atlasDevice.touch){updateNavigator();queueOther()}positionLesson();
 $('load').textContent=Math.round(performance.now()-st)+' ms';$('zoom').textContent=+(view.s*100).toFixed(1)+'%';
}
