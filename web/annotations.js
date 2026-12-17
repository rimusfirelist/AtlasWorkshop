'use strict';
// Keep custom brushes on the project, shared by all eras. Geometry stays editable.
function surfaceKey(f){return f.brushId||f.style}
function annotation(key,model=doc){return model.annotationBrushes?.find(b=>b.id===key)}
function surfaceKnown(key,model=doc){return Object.hasOwn(biomes,key)||!!annotation(key,model)}
function surfaceName(key){return annotation(key)?.name||key}
function surfaceColor(key){return annotation(key)?.color||biomes[key]||'#417b72'}
function surfaceOptions(){
 return {...biomeNames,...Object.fromEntries((doc.annotationBrushes||[]).map(b=>[b.id,b.name]))}
}
function validateAnnotations(model,ok){
 const entries=model.annotationBrushes;
 if(entries===undefined)return;
 ok(Array.isArray(entries)&&entries.length<=256);
 const ids=new Set(),names=new Set(Object.keys(biomes));
 for(const b of entries){
  ok(b&&typeof b.id==='string'&&/^brush_[a-z0-9]{1,64}$/.test(b.id)&&!ids.has(b.id));
  ok(typeof b.name==='string'&&b.name.trim()&&b.name.length<=36&&!names.has(b.name));
  ids.add(b.id);names.add(b.name);
  ok(typeof b.style==='string'&&typeof b.color==='string'&&Object.hasOwn(biomes,b.style)&&/^#[a-f0-9]{6}$/i.test(b.color));
  ok(Number.isFinite(b.spacing)&&b.spacing>=2&&b.spacing<=50&&Number.isInteger(b.diam)&&b.diam>=1&&b.diam<=220);
  if(b.tip!==undefined)ok(Array.isArray(b.tip)&&b.tip.length>0&&b.tip.length<=24&&b.tip.every(s=>Array.isArray(s)&&s.length&&s.length<=80&&s.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isInteger(v)&&v>=0&&v<=32)))&&b.tip.flat().length<=80)
 }
}
function surfacePatch(key){
 const b=annotation(key);
 return b?{style:b.style,name:b.name,brushId:b.id,color:b.color,spacing:b.spacing}:{style:key,name:key,brushId:undefined,color:undefined,spacing:undefined}
}
function surfacePath(b){
 if(!b.tip)return surfaceMarks[b.style]||'h.11';
 let d='',x=16,y=16;
 for(const stroke of b.tip){
  for(let i=0;i<stroke.length;i++){
   const [u,v]=stroke[i];
   d+=(i?'l':'m')+(u-x)/8+' '+(v-y)/8;
   x=u;y=v
  }
  if(stroke.length===1){d+='h.12h-.12'}
 }
 return d
}
function surfacePreview(canvas,b){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 c.save();c.fillStyle='#f0eee7';c.fillRect(0,0,w,h);
 const scale=h>90?6:4,step=Math.max(2,b.spacing||6)*scale;
 const path=new Path2D('M0 0'+surfacePath(b));
 c.lineJoin=c.lineCap='round';c.strokeStyle=b.color;c.lineWidth=b.style==='湿地'&&!b.tip ? .26 : .39;
 for(let row=0,y=h/2%(.84*step);y<h+step*.4;y+=step*.84,row++){
  for(let x=w/2%step-(row%2)*step*.5;x<w+step*.5;x+=step){
   c.save();c.translate(x,y);c.scale(scale,scale);c.stroke(path);c.restore()
  }
 }
 c.restore()
}
function selectSurface(key){
 if(!surfaceKnown(key))return toast('该笔刷不属于当前工程');
 if(gesture||vertices.length)return toast('请先完成当前笔画');
 const b=annotation(key);biome=key;
 if(b)brushSize.biome=b.diam;
 chooseTool('biome')
}
function customBrushDialog(source=null,copy=false){
 if(gesture||vertices.length)return toast('请先完成当前笔画');
 const original=source&&!copy?source:null;
 const initial=source||annotation(biome)||{style:biome,color:surfaceColor(biome),spacing:6,diam:brushSize.biome};
 $('brushSettings').hidden=true;
 modal(original?'编辑标注笔刷':'新建标注笔刷',p=>{
  const name=field(p,'名称',source?source.name+(copy?' 副本':''):'','text',null,{maxLength:36,placeholder:'例如 雾林'});
  const style=field(p,'纹理',initial.tip?'custom':initial.style,'select',null,{...biomeNames,custom:'自绘笔尖'});
  const color=field(p,'颜色',initial.color,'color');
  const spacing=field(p,'纹理间距',initial.spacing,'range',null,{min:2,max:50,step:.5});
  const diam=field(p,'笔径 / px',initial.diam,'range',null,{min:1,max:220,step:1});
  const row=el('div','tipDesigner'),brush=el('canvas'),preview=el('canvas','tipPreview');
  brush.width=brush.height=160;brush.setAttribute('aria-label','绘制笔尖');preview.width=660;preview.height=164;
  brush.style.cursor=mapCursors.precise;
  const actions=el('div');row.append(brush,actions);p.append(row,preview);
  const strokes=structuredClone(initial.tip||[]);
  const data=()=>({id:original?.id||'brush_'+id(),name:name.value.trim(),style:style.value==='custom'?'草原':style.value,
   color:color.value,spacing:spacing.read(),diam:diam.read(),tip:style.value==='custom'?strokes:undefined});
  const refresh=()=>{
   const b=data();row.hidden=!b.tip;
   const c=brush.getContext('2d');c.clearRect(0,0,160,160);
   if(b.tip){
    c.strokeStyle=b.color;c.lineWidth=10;c.lineCap=c.lineJoin='round';
    if(strokes.length){c.save();c.scale(40,40);c.lineWidth=.39;c.stroke(new Path2D('M2 2'+surfacePath(b)));c.restore()}
   }
   surfacePreview(preview,b)
  };
  button(actions,'撤销一笔',()=>{strokes.pop();refresh()});
  button(actions,'清空',()=>{strokes.length=0;refresh()});
  note(actions,'使用鼠标或笔绘制重复的纹理单元。最多 24 笔、80 个采样点。');
  let pointer=null;
  function add(e){
   if(e.pointerId!==pointer)return;
   const r=brush.getBoundingClientRect(),x=clamp(Math.round((e.clientX-r.left)*32/r.width),1,31),y=clamp(Math.round((e.clientY-r.top)*32/r.height),1,31);
   const last=strokes.at(-1).at(-1);
   if(last&&distance(last,[x,y])<2||strokes.flat().length>=80)return;
   strokes.at(-1).push([x,y]);refresh()
  }
  brush.onpointerdown=e=>{
   if(pointer!==null||e.button!==0||strokes.length>=24||strokes.flat().length>=80)return;
   pointer=e.pointerId;brush.setPointerCapture(pointer);strokes.push([]);add(e)
  };
  brush.onpointermove=add;
  brush.onlostpointercapture=()=>pointer=null;
  for(const field of [style,color,spacing])field.addEventListener('input',refresh);
  refresh();
  note(p,original?'修改会更新本工程各年代使用该笔刷的地表。若只想改变下一笔，请先复制。':'新笔刷随地图保存，可从标注笔刷列表选取，也可在地图上按 Alt 取样。');
  return ()=>{
   const b=data(),list=doc.annotationBrushes||[];
   if(!b.name||Object.hasOwn(biomes,b.name)||list.some(z=>z.id!==b.id&&z.name===b.name))throw Error('请填写不重复的笔刷名称');
   if(b.tip&&!b.tip.length)throw Error('请先在方格内画出笔尖');
   if(!original&&list.length>=256)throw Error('本工程最多可保存 256 支标注笔刷');
   const patch={annotationBrushes:original?list.map(z=>z===original?b:z):[...list,b]};
   if(original){
    const update=scene=>{
     const layer=scene.layers.find(l=>l.id==='pattern');
     return scene.features.map(f=>{
      if(f.type!=='pattern'||f.brushId!==b.id)return f;
      if(layer?.locked||!layer?.visible||f.hide||f.locked)throw Error('请先显示并解锁使用这支笔刷的地表，或将笔刷另存为副本');
      return {...f,style:b.style,name:f.name===original.name?b.name:f.name,color:b.color,spacing:b.spacing}
     })
    };
    patch.features=update(doc);
    if(doc.epochs)patch.epochs=doc.epochs.map(e=>e.scene?{...e,scene:{...e.scene,features:update(e.scene)}}:e)
   }
   if(change(patch,original?'编辑标注笔刷':'创建标注笔刷')===false)return false;
   clearLibrary();selectSurface(b.id)
  }
 },original?'更新笔刷':'创建并使用')
}

function manageAnnotation(b){
 const used=[doc,...(doc.epochs||[]).map(e=>e.scene)].some(scene=>scene?.features.some(f=>f.brushId===b.id))||biome===b.id&&vertices.length;
 modal(b.name+' · 标注笔刷',p=>{
  const preview=el('canvas','tipPreview');preview.width=660;preview.height=164;surfacePreview(preview,b);p.append(preview);
  const options=field(p,'操作','edit','select',null,{edit:'编辑笔刷',copy:'复制为新笔刷',...(!used?{remove:'移除未使用的笔刷'}:{})});
  if(used)note(p,'工程中仍在使用这支笔刷。可以编辑或复制，移除前请先处理相关地表。');
  return ()=>{
   if(options.value==='remove'){
    change({annotationBrushes:doc.annotationBrushes.filter(a=>a!==b)},'移除标注笔刷');
    return true
   }
   $('modal').close();customBrushDialog(b,options.value==='copy');return false
  }
 },'继续')
}
