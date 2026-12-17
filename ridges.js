// 原稿山形线。山脊在地图平面中定位，峰面保持向上，山带走势控制远近两排山峰错位。
function ridgeInk(s){
 const ps=s.pts,R=s.r,d=[0],digits=n=>Math.round(n*1000)/1000,xy=(x,y)=>digits(x)+','+digits(y)
 let state=(s.seed??(ps[0][0]*15477+ps[0][1]*86419+R*513))>>>0
 const luck=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296),jitter=()=>luck()-.5
 const grade=Math.min(1,Math.max(0,+s.steep||0)),side=Math.max(-1,Math.min(1,+s.side||0))
 let faces=[],current,result=['','',''],hi=Array.isArray(s.high)?s.high:[s.high??.68,s.high??.68]
 for(let j=1;j<ps.length;j++)d.push(d[j-1]+Math.hypot(ps[j][0]-ps[j-1][0],ps[j][1]-ps[j-1][1]))
 let len=d.at(-1)
 function at(dist){
  let i=1;while(i<d.length&&d[i]<dist)i++
  if(i===d.length)return ps[i-1]
  let t=Math.max(0,(dist-d[i-1])/(d[i]-d[i-1]||1))
  return ps[i-1].map((v,j)=>v+(ps[i][j]-v)*t)
 }
 function height(t){
  let u=Math.max(0,Math.min(1,(s.fromT??0)+t*((s.toT??1)-(s.fromT??0))))*(hi.length-1)
  let i=Math.floor(u);return hi[i]+((hi[i+1]??hi[i])-hi[i])*(u-i)
 }
 function line(layer,a){current.lines.push({layer,a})}
 // 对邻近山峰做线段遮挡。只留可见墨线，不在政区底色上涂白。
 function finish(){
  faces.sort((a,b)=>b.front-a.front)
  for(let [index,shape] of faces.entries()){
   let near=faces.slice(0,index).filter(z=>Math.abs(z.x-shape.x)<R*2.4&&Math.abs(z.y-shape.y)<R*1.9)
   function visible([x,y]){
    for(let z of near){
     if(y<z.y||y>z.base||x<z.left||x>z.right)continue
     let edge=x<z.x?z.l:z.r
     for(let j=1;j<edge.length;j++){
      let p=edge[j-1],q=edge[j]
      if((x-p[0])*(x-q[0])<=0&&y>p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0]||1e-7)-R*.047)return false
     }
    }
    return true
   }
   for(let {layer,a} of shape.lines){
    let run=[]
    function flush(){
     if(run.length>1&&Math.hypot(run.at(-1)[0]-run[0][0],run.at(-1)[1]-run[0][1])>R*.085){
      let s='M'+xy(...run[0])
      for(let j=1;j<run.length-1;j++){
       let p=run[j-1],q=run[j],r=run[j+1],f=layer===0?.13:.21
       s+='L'+xy(q[0]+(p[0]-q[0])*f,q[1]+(p[1]-q[1])*f)+'Q'+xy(...q)+' '+xy(q[0]+(r[0]-q[0])*f,q[1]+(r[1]-q[1])*f)
      }
      result[layer]+=s+'L'+xy(...run.at(-1))
     }
     run=[]
    }
    let prev=visible(a[0]);if(prev)run.push(a[0])
    for(let j=1;j<a.length;j++){
     let p=a[j-1],q=a[j],v=visible(q)
     if(prev!==v){
      let lo=0,hi=1,m
      for(let k=0;k<5;k++){
       let t=(lo+hi)/2;m=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
       if(visible(m)===prev)lo=t;else hi=t
      }
      run.push(m);if(!v)flush()
     }
     if(v)run.push(q);prev=v
    }
    flush()
   }
  }
  return result
 }
 function face(x,y,w,h,g,lean,minor=false){
  let asym=jitter()*.37,tip=x+w*asym
  current={x:tip,y,lines:[],front:y+h*.94,base:y+h*1.15};faces.push(current)
  // 两个坡面分别落笔。陡坡短而紧，缓坡下段逐渐展开，偶有山肩。
  for(let sign of [-1,1]){
   let steep=Math.min(1,Math.max(.01,g+sign*lean*.39+jitter()*.17))
   let foot=sign*w*(1.36-.84*steep+.24*jitter()),drop=h*(.96+.32*jitter())
   let t=.38+.14*jitter(),k=.66+.21*jitter(),sh=luck()>.54
   function P(u,v,shift=0){return [tip+foot*u+w*shift,y+drop*v]}
   let p=P(0,0),a=P(.17+.23*luck(),t+.17*jitter()),b=P(k*(.88+.15*steep),sh?.46:.73),c=P(.83,sh?.73:.9),end=P(1,.93+.23*jitter())
   if(steep<.34){a=P(.28,.28);b=P(.55,.64);c=P(.81,.88)}
   let rim=[p,a,b,c,end]
   if(!minor&&luck()<.43)rim.splice(1,0,P(.125,.08+.16*jitter()))
   if(sh&&!minor)rim.splice(-2,0,P(.73,.41+luck()*.23))
   if(sign===-1){current.l=rim;current.left=end[0]}else{current.r=rim;current.right=end[0]}
   let grp=minor?1:0
   let draw=rim.slice()
   if(!minor&&sign===1&&luck()<.28)draw[0]=P(.12,.13)
   if(!minor&&luck()<.22)draw.pop()
   line(grp,draw)
   if(minor)continue
   // 在陡面顺势加短皴。浅坡只保留一两条较长的等势弯线。
   if(steep>.56||sign===1&&luck()<.83||luck()<.15){
    let n=steep<.38?1:steep<.75?2:3
    for(let u=0;u<n;u++){
     let f=(u+1)/(n+1),start=.19+luck()*.26+.18*f,stop=.76+luck()*.24
     let q=sign>0?-.07:.07
     line(u===0?1:2,[P(start*(.66-f*.51),start,q*f),P((.42-f*.39)*stop,(start+stop)*.53,q*f),P((.76-.73*f)*stop,stop,q*f+.08*jitter())])
    }
   }
   if(steep<.61&&luck()<.54)line(2,[P(.52,.93),P(.78,1.02),P(1.04,1.04),P(1.23,1.01)])
  }
 }
 let verticalFlip=luck()>.5?1:-1,pos=len>R*1.5?R*.38:len/2,i=0
 do{
  let [x,y]=at(pos),[ax,ay]=at(pos-R*.75),[bx,by]=at(pos+R*.75)
  let v=Math.abs(by-ay)/(Math.hypot(bx-ax,by-ay)||1)
  let track=len?pos/len:.5,raw=height(track)
  let rise=({rise:.22+.78*track,fall:1-.78*track,middle:.18+.82*Math.sin(track*Math.PI),pass:1-.81*Math.sin(track*Math.PI)})[s.profile]??1
  let f=Math.max(.035,Math.min(1,raw*rise+jitter()*.26))
  let g=Math.max(.04,Math.min(1,grade+jitter()*.18))
  let h=R*(.25+f*1.03)*(.8+.35*luck()),w=R*(.45+f*.32),dx=(.37*jitter()+v*.24*verticalFlip)*R
  let px=x+dx,py=y-h*.57+R*.19*jitter()
  face(px,py,w,h,g,side)
  if(len>R*1.5&&luck()<.68){
   let sign=luck()>.45?1:-1
   let ox=v>.63?-verticalFlip*R*(.3+luck()*.14):R*.35*sign
   let oy=v>.63?R*.21*jitter():R*(.38+.25*luck())*(luck()>.22?1:-1)
   face(x+ox,y+oy-h*.29,w*(.51+luck()*.25),h*(.31+luck()*.27),g*.8,side*.55,true)
  }
  verticalFlip*=-1
  pos+=R*(1.42-.51*g-.12*v+.41*jitter())*(.83+.3*f)
  i++
 }while(pos<len-R*.14&&i<3000)
 return finish()
}
