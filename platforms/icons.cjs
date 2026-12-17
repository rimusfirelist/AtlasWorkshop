// Encode the original vector in each application's native icon container.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const root=path.join(__dirname,'..'),svg=fs.readFileSync(path.join(root,'web','atlas.svg'));
const kit=path.join(root,'dist','AtlasWorkshop-Logo');
fs.mkdirSync(kit,{recursive:true});
const write=(name,bytes)=>fs.writeFileSync(path.join(root,name),bytes);
// The original 30-unit drawing loses the gap around the compass at 16 px.
// Hint the baseline, apex and negative spaces on the final pixel grid.
function artwork(n){
 if(n>48)return Buffer.from(svg.toString().replaceAll('"1024"','"'+n+'"'));
 const x=Math.round(n*4/30),base=Math.round(n*23/30),top=Math.round(n/5);
 const c=n/2,w=Math.round(n*2/15),l=Math.round(n*11/30);
 const d='M'+x+' '+base+' '+(c-w/2)+' '+top+'h'+w+'L'+(n-x)+' '+base+'h-'+w+
  'L'+c+' '+Math.round(n*.30)+' '+(x+w)+' '+base+'zM'+l+' '+base+'L'+c+' '+c+
  ' '+(n-l)+' '+base+' '+c+' '+(base-Math.round(n/15))+'z';
 return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+' '+n+'" width="'+n+'" height="'+n+'">\n'+
  ' <rect width="'+n+'" height="'+n+'" rx="'+Math.round(n/5)+'" fill="#0c2038"/>\n <path d="'+d+'" fill="#7cbaff"/>\n</svg>\n');
}
(async()=>{
 const images={};
 const sizes=[16,20,24,28,32,36,40,44,48,56,64,72,80,88,96,128,256];
 for(const size of [...sizes,180,192,512,1024,2048,4096]){
  images[size]=await sharp(artwork(size)).png().toBuffer();
  fs.writeFileSync(path.join(kit,'AtlasWorkshop-'+size+'.png'),images[size]);
 }
 fs.writeFileSync(path.join(kit,'AtlasWorkshop.svg'),svg);
 write('web/atlas-tab.svg',artwork(16));
 for(const n of [180,192,512])write('web/icon-'+n+'.png',images[n]);
 const head=Buffer.alloc(6+16*sizes.length);
 head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4);
 let offset=head.length;
 sizes.forEach((n,i)=>{
  const p=6+16*i;head[p]=head[p+1]=n%256;
  head.writeUInt16LE(1,p+4);head.writeUInt16LE(32,p+6);
  head.writeUInt32LE(images[n].length,p+8);head.writeUInt32LE(offset,p+12);
  offset+=images[n].length;
 });
 write('desktop/AtlasWorkshop.ico',Buffer.concat([head,...sizes.map(n=>images[n])]));
 const chunk=(tag,content)=>{const h=Buffer.alloc(8);h.write(tag);h.writeUInt32BE(8+content.length,4);return Buffer.concat([h,content])};
 const table={icp4:16,icp5:32,icp6:64,ic07:128,ic08:256,ic09:512,ic10:1024,ic11:32,ic12:64,ic13:256,ic14:512};
 write('platforms/AtlasWorkshop.icns',chunk('icns',Buffer.concat(Object.entries(table).map(([k,n])=>chunk(k,images[n])))));
 for(const f of ['platforms/AtlasWorkshop.icns','desktop/AtlasWorkshop.ico','web/atlas-tab.svg'])
  fs.copyFileSync(path.join(root,f),path.join(kit,path.basename(f)));
})().catch(err=>{console.error(err);process.exitCode=1});
