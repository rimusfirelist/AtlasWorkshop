'use strict';
// Produce one offline document. Keep the inline scripts pinned by hash.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),web=path.join(root,'web');
const read=file=>fs.readFileSync(path.join(web,file),'utf8').replace(/\r\n?/g,'\n');
const version=require('./macos/package.json').version;
const asset=(file,mime)=>'data:image/'+mime+';base64,'+fs.readFileSync(path.join(web,file)).toString('base64');
const css=file=>read(file).replace(/@import url\("([^"]+)"\);/g,(_,other)=>css(other));
const images={};
for(const name of fs.readdirSync(path.join(web,'guide'))){
 if(name.endsWith('.webp'))images[name]=asset('guide/'+name,'webp')
}
const guide=read('guide/index.html').replace(/src="([^"]+\.webp)"/g,(_,file)=>{
 if(!images[file])throw Error(file);
 return 'src="'+images[file]+'"'
});
const hashes=[];
function inline(body){
 body=body.replace(/<\/script/gi,'<\\/script');
 hashes.push("'sha256-"+crypto.createHash('sha256').update(body).digest('base64')+"'");
 return '<script>'+body+'</script>'
}
const logo=asset('atlas.svg','svg+xml');
let html=read('index.html')
 .replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/,'')
 .replace(/<link rel="manifest"[^>]+>/,'')
 .replaceAll('href="atlas-tab.svg"','href="'+asset('atlas-tab.svg','svg+xml')+'"')
 .replaceAll('href="icon-180.png"','href="'+asset('icon-180.png','png')+'"')
 .replaceAll('src="atlas.svg"','src="'+logo+'"')
 .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,name)=>'<style>'+css(name)+'</style>')
 .replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>{
  let body=read(name);
  if(name==='device.js')body='const atlasOfflineImages='+JSON.stringify(images)+';\n'+body;
  // srcdoc resolves fragment URLs against the outer file. Keep guide navigation in its own document.
  if(name==='lessons.js')body=body.replace("frame.src='guide/index.html'",()=> `frame.addEventListener('load',()=>{
   const page=frame.contentDocument;
   page?.addEventListener('click',event=>{
    const link=event.target.closest('a[href^="#"]');
    if(!link)return;
    event.preventDefault();
    page.getElementById(link.hash.slice(1))?.scrollIntoView()
   })
  });frame.srcdoc=`+JSON.stringify(guide))
   .replace("'guide/'+key+'.webp'","atlasOfflineImages[key+'.webp']");
  if(name==='gallery.js')body=body.replace("'guide/'+key+'-map.webp'","atlasOfflineImages[key+'-map.webp']");
  if(name==='touch.js')body=body.replace("'atlas.svg'",()=>JSON.stringify(logo));
  return inline(body)
 });
const csp="default-src 'none'; script-src "+hashes.join(' ')+"; img-src data: blob:; style-src 'unsafe-inline'; frame-src 'self' about:; base-uri 'none'; object-src 'none'";
html=html.replace('<meta charset="UTF-8">',()=>'<meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="'+csp+'">');
if(/<script src=|<link rel="stylesheet"|@import url|frame.src='guide\//.test(html))throw Error('External files remain');
for(const file of ['Boost','JSBN']){
 const text=fs.readFileSync(path.join(root,'notices',file+'.txt'),'utf8');
 html+='\n<!-- '+file+'\n'+text.replaceAll('--','- -')+'\n-->';
}
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
const out=path.join(root,'dist','AtlasWorkshop-v'+version+'.html');
fs.writeFileSync(out,html);
console.log(path.basename(out),fs.statSync(out).size,'bytes',hashes.length,'scripts');
