// Authoring space uses kilometres per map unit. Integer clipping is local to touched contours.
const C=ClipperLib,K=10000,boxes=new WeakMap(),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),round=x=>Math.round(x*K)/K;
const distance=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]),pt=(x,y)=>[round(x),round(y)];
const overlaps=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
function bounds(list){
 if(boxes.has(list))return boxes.get(list);
 let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity;
 for(const a of list){
  let [l,t,r,b]=Array.isArray(a[0])?bounds(a):[a[0],a[1],a[0],a[1]];
  x=Math.min(l,x);y=Math.min(t,y);u=Math.max(u,r);v=Math.max(v,b);
 }
 const z=[x,y,u,v];boxes.set(list,z);return z
}
const expand=(a,r)=>[a[0]-r,a[1]-r,a[2]+r,a[3]+r];
const center=a=>pt((a[0]+a[2])/2,(a[1]+a[3])/2)
function convert(a){return a.map(l=>l.map(([x,y])=>({X:Math.round(x*K),Y:Math.round(y*K)})))}
function calc(a,b,how,nonzero=false){
 const cp=new C.Clipper(),out=[];
 cp.AddPaths(convert(a),0,true);cp.AddPaths(convert(b),1,true);
 const op={add:1,cut:2,keep:0}[how];
 cp.Execute(op,out,nonzero?1:0,0);
 return out.filter(l=>l.length>=3&&Math.abs(C.Clipper.Area(l))>1).map(l=>l.map(p=>[p.X/K,p.Y/K]))
}
function bool(a,b,how){
 if(!b.length)return how==='keep'?[]:a;
 const bx=bounds(b),hit=[],out=[];
 for(const g of a)(overlaps(bx,bounds(g))?hit:out).push(g);
 if(!hit.length)return how==='cut'?a:how==='keep'?[]:out.concat(b);
 const r=calc(hit,b,how);return how==='keep'?r:out.concat(r)
}
function contains(rings,p){
 let c=false;const b=[...p,...p];
 for(const r of rings){
  if(!overlaps(bounds(r),b))continue;
  for(let i=0,j=r.length-1;i<r.length;j=i++){
   const [x,y]=r[i],[u,v]=r[j];if((y>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)c=!c;
  }
 }return c
}
function area(rs){
 let n=0;
 for(const r of rs){let a=0,q=r.at(-1);for(let p of r){a+=q[0]*p[1]-q[1]*p[0];q=p}
 let inHole=false;const b=bounds(r);
 for(const s of rs)if(s!==r&&overlaps(b,bounds(s))&&contains([s],r[0]))inHole=!inHole;
 n+=(inHole?-1:1)*Math.abs(a)/2}
 return n
}
function soften(passes,points,closed){
 let a=points;if(a.length<3)return a;
 for(let n=0;n<passes;n++){
  const b=closed?[]:[a[0]];
  for(let i=0;i<a.length-(closed?0:1);i++){
   const p=a[i],q=a[(i+1)%a.length];
   for(let t of [.18,.82])b.push(p.map((x,j)=>round(x*(1-t)+q[j]*t)))
  }if(!closed)b.push(a.at(-1));a=b
 }return a
}
function outline(pts,widths){
 // Each polygon winds in the same direction. The union avoids holes at self intersections.
 const shapes=[];
 for(let i=0;i<pts.length;i++){
  const [x,y]=pts[i],r=widths[i],k=pts.length>60?10:20;
  const circle=[];
  for(let j=0;j<k;j++){let t=j*2*Math.PI/k;circle.push(pt(x+r*Math.cos(t),y+r*Math.sin(t)))}
  shapes.push(circle);
  if(!i)continue;
  let [u,v]=pts[i-1],z=widths[i-1],l=Math.hypot(x-u,y-v)||1,dx=(y-v)/l,dy=(u-x)/l;
  shapes.push([pt(u+dx*z,v+dy*z),pt(x+dx*r,y+dy*r),pt(x-dx*r,y-dy*r),pt(u-dx*z,v-dy*z)])
 }
 return calc(shapes,[],'add',true)
}
function nearest(p,a,b){
 const u=b[0]-a[0],v=b[1]-a[1],t=clamp(((p[0]-a[0])*u+(p[1]-a[1])*v)/(u*u+v*v||1),0,1);
 return pt(a[0]+u*t,a[1]+v*t)
}
function abbr(r,epsilon){
 if(!epsilon||r.length<6)return r;
 const out=[r[0]];let last=r[0];
 for(let i=1;i<r.length-1;i++)if(distance(last,r[i])>epsilon){last=r[i];out.push(last)}
 out.push(r.at(-1));return out.length>2?out:r
}
function dragCoast(rs,from,to,reach){
 const box=expand([...from,...from],reach);
 return rs.map(r=>{
  if(!overlaps(bounds(r),box))return r;
  const q=[];let a=r.at(-1);
  for(let b of r){
   let hit=distance(nearest(from,a,b),from)<reach;
   let n=hit?Math.min(512,Math.ceil(distance(a,b)/reach*6)):1;
   for(let j=1;j<=n;j++){
    const p=j===n?b:pt(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n)
    const k=Math.max(0,1-(distance(p,from)/reach)**2)**2;
    q.push(k?pt(p[0]+(to[0]-from[0])*k,p[1]+(to[1]-from[1])*k):p)
   }a=b
  }return q
 })
}
