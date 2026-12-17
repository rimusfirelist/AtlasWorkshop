'use strict';
// Repack without extracting on Windows. Keep executable bits, framework links and licenses.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {promisify}=require('node:util'),{pipeline}=require('node:stream/promises');
const {execFileSync}=require('node:child_process');
const yauzl=require('yauzl'),yazl=require('yazl'),plist=require('plist');
const root=path.resolve(__dirname,'../..'),dist=path.join(root,'dist');
const info=require('./package.json'),app='Atlas Workshop.app/Contents/',res=app+'Resources/';
const hashes={
 arm64:'953b6663354bfe9cc51a2a75eb272d1f661a5c508bb0dab0f00cc94325d595ac',
 x64:'437f2d5572d70ba33109620f246045075849a2042bc2f3c487cf04adb1f5752f'
};
function metadata(data){
 const doc=plist.parse(data.toString('utf8'));
 for(const key of Object.keys(doc)){
  if(key==='ElectronAsarIntegrity'||key==='NSAppTransportSecurity'||key.endsWith('UsageDescription'))delete doc[key];
 }
 Object.assign(doc,{
  CFBundleIdentifier:'io.github.rimusfirelist.atlasworkshop.preview',CFBundleName:info.productName,
  CFBundleDisplayName:info.productName,CFBundleIconFile:'AtlasWorkshop.icns',
  CFBundleShortVersionString:info.version.split('-')[0],CFBundleVersion:'1010001',
  LSApplicationCategoryType:'public.app-category.graphics-design'
 });
 return Buffer.from(plist.build(doc));
}
async function bundle(arch){
 const runtime=path.join(dist,'cross','electron-v45.8.1-darwin-'+arch+'.zip');
 if(crypto.createHash('sha256').update(fs.readFileSync(runtime)).digest('hex')!==hashes[arch])
  throw Error('Electron archive checksum mismatch');
 const src=await promisify(yauzl.open)(runtime,{lazyEntries:true});
 const dest=path.join(dist,'AtlasWorkshop-'+info.version+'-macOS-'+arch+'.zip');
 const zip=new yazl.ZipFile();
 const writing=pipeline(zip.outputStream,fs.createWriteStream(dest));
 const open=promisify(src.openReadStream.bind(src));
 await new Promise((resolve,reject)=>{
  src.once('error',reject);src.once('end',resolve);
  src.on('entry',async e=>{
   try{
    const name=e.fileName.replace(/^Electron\.app\//,'Atlas Workshop.app/');
    if(name.endsWith('/')||[res+'electron.icns',res+'default_app.asar','version'].includes(name)){
     src.readEntry();return;
    }
    const mode=e.externalFileAttributes>>>16||0o100644;
    const input=await open(e);
    if(name===app+'Info.plist'){
     const parts=[];for await(const part of input)parts.push(part);
     zip.addBuffer(metadata(Buffer.concat(parts)),name,{mode});src.readEntry();
    }else{
     input.on('error',reject);
     input.once('end',()=>src.readEntry());
     zip.addReadStream(input,name,{mode,size:e.uncompressedSize,compress:(mode&0o170000)!==0o120000});
    }
   }catch(err){reject(err)}
  });
  src.readEntry();
 });
 const put=(file,name)=>zip.addFile(path.join(root,file),res+name,{mode:0o100644});
 put('platforms/AtlasWorkshop.icns','AtlasWorkshop.icns');
 for(const file of ['main.cjs','preload.cjs','package.json'])put('platforms/macos/'+file,'app/'+file);
 const files=execFileSync('git',['ls-files','-z','--','web','notices','THIRD_PARTY.md'],{cwd:root,encoding:'utf8'});
 for(const file of files.split('\0').filter(Boolean)){
  if(!/\.(js|webmanifest|css|html|svg|webp|png|md|txt)$/.test(file)||/startup\.txt$/i.test(file))
   throw Error('Unexpected payload '+file);
  put(file,'app/'+file);
 }
 zip.end();await writing;
 console.log(arch,path.basename(dest),fs.statSync(dest).size);
}
(async()=>{for(const arch of Object.keys(hashes))await bundle(arch)})().catch(err=>{console.error(err);process.exitCode=1});
