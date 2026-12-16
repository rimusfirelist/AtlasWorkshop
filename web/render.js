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
function drawMap(c,w,h,v,svg=false,quality=false,hideUI=false){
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
  if(!msg)return;
  if(svg){out.push('<text x="'+x+'" y="'+y+'" transform="rotate('+angle+' '+x+' '+y+')" font-size="'+size+'" text-anchor="'+align+'" dominant-baseline="central" fill="'+color+'" font-weight="'+weight+'" paint-order="stroke" stroke="'+(halo||'none')+'" stroke-width="'+size*pad+'">'+esc(msg)+'</text>');return}
  c.save();c.translate(x,y);c.rotate(angle*Math.PI/180);c.font=weight+' '+size+'px "Microsoft YaHei UI",sans-serif';c.textAlign=align==='middle'?'center':align==='start'?'left':'right';c.textBaseline='middle';c.setLineDash([]);
  if(halo){c.lineWidth=size*pad;c.strokeStyle=halo;c.strokeText(msg,0,0)}
  c.fillStyle=color;c.fillText(msg,0,0);c.restore()
 }
 function mark(x,y,k,r,color){
  let unit={port:'M0 -1V1M-.6 -.35H.6M-1 .2Q0 1.7 1 .2',peak:'M0 -1L1 .8H-1Z',ruin:'M-1 .1V-1H.15M.6 -1H1V.45M1 .8V1H-1V.52M-.45 .4H0V-.46',star:'M0 -1.4L.36 -.4L1.4 0L.36 .38L0 1.4L-.4 .4L-1.4 0L-.4 -.4Z'}[k];
  if(unit){
   const d=unit.replace(/(-?(?:\d*\.)?\d+)\s+(-?(?:\d*\.)?\d+)/g,(_,a,b)=>pt(x+a*r,y+b*r).join(' ')).replace(/([HV])(-?(?:\d*\.)?\d+)/g,(_,s,n)=>s+round((s==='H'?x:y)+n*r));
   line(d,k==='peak'||k==='star'?color:null,color,r*.3);return
  }
  function circle(r,fill,col){line('M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0',fill,col,r*.38)}
  circle(r,k==='dot'?color:'#fcfbf7',color);if(k==='capital')circle(r*.47,color,null)
 }
 function near(f){if(f.pts)return overlaps(expand(bounds(f.pts),f.r||3),box);
  return f.x===undefined||overlaps(expand([f.x,f.y,f.x,f.y],(f.size||9)*10),box)}
 function font(z,low=10,high=23){return clamp(z*t,low,high)*ratio}
 const base=doc.rings,inside=reg(scope),rs=currentRegions(),primary=inside&&focusMode?inside.rings:base;
 const size=doc.km,fill=inside?inside.color:doc.land;
 if(svg)out.push('<rect width="100%" height="100%" fill="'+doc.sea+'"/><g transform="translate('+dx+' '+dy+') scale('+t+')">');
 else{c.save();c.fillStyle=doc.sea;c.fillRect(0,0,w,h);c.translate(dx,dy);c.scale(t,t);c.lineCap=c.lineJoin='round'}
 let list=doc.layers.slice().reverse().filter(l=>l.visible);
 const layers=new Map(list.map(l=>[l.id,l]));
 const eligible=f=>!(inside&&f.worldOnly)&&!f.hide&&near(f)&&(!f.extent||overlaps(f.extent,box)&&(!inside||overlaps(f.extent,bounds(primary))))&&(!inside||f.x==null||contains(primary,[f.x,f.y]));
 const of=k=>doc.features.filter(f=>f.type===k&&eligible(f));
 const selectedRegion=reg(selected);
 for(const l of list){
  let k=l.id;if(k==='legend')continue;
  if(svg)out.push('<g id="'+k+'" opacity="'+l.opacity+'">');
  else{c.save();c.globalAlpha=l.opacity}
  let clampLand=['region','pattern','lake','river','ridge','border'].includes(k);
  if(clampLand)clip(primary);
  if(k==='reference'&&doc.reference){
   const ref=doc.reference,[x,y,r,b]=ref.rect;
   if(svg)out.push('<image href="'+ref.src+'" x="'+x+'" y="'+y+'" width="'+r+'" height="'+b+'" preserveAspectRatio="none"/>');
   else{
    let im=refImages.get(ref.src);if(!im){im=new Image();im.onload=requestPaint;im.src=ref.src;refImages.clear();refImages.set(ref.src,im)}
    if(im.naturalWidth)c.drawImage(im,x,y,r,b)
   }
  }
  if(k==='land')shape(primary,fill,'#6893a2',clamp(t*.85,.85,2.6)*ratio);
  if(k==='region'){
   for(let r of rs)shape(r.rings,r.color,'#445269',clamp(t*.5,.62,2.1)*ratio);
  }
  if(k==='pattern')for(let f of of(k)){
   const wet=f.style==='湿地',col=f.color||(wet?'#468579':'#a66830');
   const box=bounds(f.rings),step=Math.max(wet?4:3,Math.sqrt((box[2]-box[0])*(box[3]-box[1])/11000));
   const d=memo(f,'texture',()=>{
    let data='',row=0;for(let y=box[1];y<box[3];y+=step*.84){
     for(let x=box[0]+(row%2)*step*.5;x<box[2];x+=step){
      data+='M'+round(x)+' '+round(y)+(wet?'h2m-1 0v-1.6m-.55 1.6l-.55 -.85m1.68 .85l.6 -.85':'h.11')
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
    const wid=Math.max((k==='border'?.78:.62)*ratio,r.width||.7),col=r.color||(k==='border'?'#614759':'#2e85ae');
    if(r.band)shape(r.band,col,null,0);else line(lineD(r),null,col,wid,r.canal?[wid*2,wid]:k==='border'&&r.role==='国界'?[5*wid,1.4*wid,wid,1.4*wid]:[],r);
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
    if(!r.path&&k==='border'&&r.role!=='国界'){
     let step=wid*6,len=0,ps=r.pts;
     for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i],d=distance(a,b);if(!d)continue;
      while(len<d){const x=a[0]+len/d*(b[0]-a[0]),y=a[1]+len/d*(b[1]-a[1]),z=wid*1.4;
       line('M'+(x-z)+' '+(y-z)+(r.role==='长城'?'h'+z*2+'v'+z*2+'h'+(-z*2)+'Z':'l'+2*z+' '+2*z+'m0 '+(-2*z)+'l'+(-2*z)+' '+2*z),null,col,wid);len+=step}len-=d}
    }
   }
  }
  if(k==='lake')for(let f of of(k))shape(f.rings,f.color||'#99cee3','#3a87a8',Math.max(.54,.65*ratio));
  if(k==='marker'){
   for(let r of of(k)){
    let a=font(r.size||7,9,17);if(t<.42&&r.icon==='city')continue;
    mark(r.x,r.y,r.icon,a*.31,r.color||'#24404a');
    if(t>=.57||r.icon==='capital'){
     let dy=rs.some(q=>Math.abs(q.x-r.x)*t<50&&Math.abs(q.y-r.y)*t<17)?a*1.5:0;
     text(r.x+a*.52,r.y+dy,r.text,a,r.color,500,0,'start')
    }
   }
   for(let r of rs)if(r.seat&&Number.isFinite(r.sx)&&t>.55){
    if(!of('marker').some(f=>f.text===r.seat)){mark(r.sx,r.sy,'city',font(2.2,2.5,5),'#344652');text(r.sx+5*ratio,r.sy,r.seat,font(6,9,14),'#243645',400,0,'start')}
   }
  }
  if(k==='label'){
   for(let f of of('label'))if(f.size*t>=6.8||f.custom||f.size>=11&&t>.45)text(f.x,f.y,f.text,font(f.size,10,24),f.color,500,f.angle||0);
   if(t>2.25)for(let r of of('lake'))if(r.name&&r.x!=null){
    let z=font(5,10,16),y=r.y;for(let q of [...rs,...of('label')])if(Math.abs(q.x-r.x)*t<65&&Math.abs(q.y-y)*t<20)y+=20*ratio;
    text(r.x,y,r.name,z,'#186186')
   }
  }
  if(clampLand)end();
  if(k==='label'&&layers.has('region')){
   if(inside&&!rs.length)text(inside.x,inside.y,inside.name,font(14,12,21),'#183e4b',700);
   for(let r of rs)if(r.rings.length&&r.x!=null){
    const b=bounds(r.rings);if(!overlaps(box,b))continue;
    let fs=font(r.size||clamp(Math.sqrt((b[2]-b[0])*(b[3]-b[1]))*.065,8,28),10,25);
    let yy=r.y;
    if(!r.size&&r.name.length>6&&rs.some(q=>q!==r&&Math.abs(q.x-r.x)*t<80&&Math.abs(q.y-r.y)*t<18))yy-=18*ratio;
    text(r.x,yy,r.name,fs,'#183e4b',700,r.angle||0,'middle','#fffdf6',.25)
   }
  }
  end()
 }
 if(!hideUI&&selectedRegion?.id!==scope&&selectedRegion?.rings?.length)shape(selectedRegion.rings,'#fff3b42e','#036455',2*ratio,[6*ratio,3*ratio]);
 let f=feature(selected);
 if(!hideUI&&f){
  if(f.rings)shape(f.rings,null,'#006652',2*ratio);
  else if(f.pts)line(lineD(f),null,'#0e7766',1.4*ratio,[5*ratio,3*ratio]);
  else if(f.x!=null)mark(f.x,f.y,'city',6*ratio,'#008968')
 }
 end();

 if(layers.has('legend')&&doc.legend){
  const corner=doc.corner||'bl',compact=w<700||h<530,sw=compact?138:184;
  let signs=[...new Set(of('marker').filter(f=>!inside||contains(primary,[f.x,f.y])).map(f=>f.icon))];
  let arr=[];
  if(layers.has('marker'))for(let s of signs)arr.push(['mark',s,icons[s]]);
  if(layers.has('border'))for(let [s,val]of new Map(of('border').filter(f=>!f.extent||overlaps(f.extent,box)&&(!inside||overlaps(f.extent,bounds(primary)))).map(f=>[f.role,f.color])))arr.push(['border',val,s]);
  if(layers.has('pattern'))for(let style of new Set(of('pattern').filter(f=>overlaps(bounds(f.rings),box)&&(!inside||overlaps(bounds(f.rings),bounds(primary)))).map(f=>f.style)))arr.push(['pattern',style==='湿地'?'#468579':'#a66830',style]);
  if(layers.has('ridge')&&of('ridge').length)arr.push(['m','#725e50','山脉']);
  if((layers.has('river')&&of('river').length)||(layers.has('lake')&&of('lake').length))arr.push(['r','#2684ac','河流与湖泊']);
  if(doc.swatches&&layers.has('region'))for(let r of rs)arr.push(['color',r.color,r.name]);
  if(doc.legendNotes)for(let n of doc.legendNotes.split('\n').filter(Boolean))arr.push(['note','',n]);
  let cap=Math.max(1,Math.floor((h*.72-45)/19)),count=Math.min(cap,arr.length),cols=Math.max(1,Math.min(Math.floor((w-30)/sw),Math.ceil(arr.length/cap)));
  let bh=41+count*19,bw=sw*cols,x=corner.endsWith('l')?16:w-bw-16,y=corner.startsWith('t')?15:h-bh-18;
  line('M'+x+' '+y+'h'+bw+'v'+bh+'h'+(-bw)+'Z','#fffef5ed','#728d95',.6);
  text(x+12,y+18,(doc.legendTitle||'图例').slice(0,Math.floor(bw/14)-1),13,'#183949',700,0,'start',null);
  for(const [i,[kind,col,n]]of arr.slice(0,cap*cols).entries()){
   const a=x+15+Math.floor(i/cap)*sw,b=y+42+(i%cap)*19;
   if(kind==='mark')mark(a+7,b,col,4,'#214452');
   if(kind==='color')line('M'+a+' '+(b-5)+'h16v10h-16Z',col,'#546e79',.65);
   if(kind==='m')line('M'+a+' '+(b+3)+'l6 -8 4 5 3 -4 4 7m-11 -8l1 6',null,col,1.3);
   if(kind==='pattern')line('M'+a+' '+b+(n==='湿地'?'h16m-8 0v-5m0 5l-4 -3m4 3l4 -3':'h.1m6 0h.1m6 0h.1m-8 -4h.1m6 0h.1'),null,col,1.6);
   if(kind==='r')line('M'+a+' '+b+'q4 -5 8 0t9 0',null,col,2);
   if(kind==='border')line('M'+a+' '+b+'h18'+(n==='停火线'?'m-13 -3l6 6m0 -6l-6 6':n==='长城'?'m-14 0v-4h4v4':''),null,col,1.35,n==='国界'?[6,2,2,2]:[]);
   text(a+(kind==='note'?0:27),b,(n||'').slice(0,Math.floor((sw-40)/11)),11,'#273947',500,0,'start',null)
  }
 }
 if(!doc.corner?.includes('tr')){
  text(w-37,28,'N',13,'#1b4250',700);line('M'+(w-37)+' 39l-8 34 8 -8 8 8Z','#244859','#fafafa',.9)
 }
 if(hideUI){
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
 const st=performance.now();canvas.style.transform='';ctx.setTransform(dpr,0,0,dpr,0,0);drawMap(ctx,W,H,view);actual={...view};
 let [n,len]=scaleUnits(view.s);
 $('scale').innerHTML=n+' km<i style="width:'+len+'px"></i>';$('scale').style.right=doc.corner==='br'?'auto':'18px';$('scale').style.left=doc.corner==='br'?'18px':'auto';
 $('load').textContent=Math.round(performance.now()-st)+' ms';$('zoom').textContent=+(view.s*100).toFixed(1)+'%';
}
