// Run with an Electron binary. Exercise the real isolated preload and main process.
// Keep the test profile, chosen files and the app copy inside tests/output.
const {app,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),dir=path.join(__dirname,'output');
fs.mkdirSync(dir,{recursive:true});
const temp=fs.mkdtempSync(path.join(dir,'mac-bridge-'));
for(const file of ['main.cjs','preload.cjs','package.json'])fs.copyFileSync(path.join(root,'platforms/macos',file),path.join(temp,file));
fs.cpSync(path.join(root,'web'),path.join(temp,'web'),{recursive:true});
app.setPath('userData',temp);
const file=path.join(temp,'sample.atlas');
dialog.showSaveDialog=async()=>({canceled:false,filePath:file});
const timer=setTimeout(()=>{console.error('Timed out');app.exit(1)},26000);
app.on('browser-window-created',(_,w)=>{
 w.show=()=>{};
 const js=code=>w.webContents.executeJavaScript(code);
 w.webContents.once('did-finish-load',async()=>{
  try{
   const wait=async code=>{
    for(let n=0;n<80;n++){
     if(await js(code))return;
     await new Promise(r=>setTimeout(r,80));
    }
    throw Error('Check failed: '+code);
   };
   assert(await js("!!window.atlasMac&&!atlasDevice.touch&&!window.require&&typeof process==='undefined'&&W>0"));
   await wait("!!$('galleryQuick')&&$('gallery').open");
   await js("$('galleryQuick').click();change({title:'群岛'},'测试');$('save').click();true");
   await wait('!dirty');
   assert.equal(JSON.parse(fs.readFileSync(file,'utf8')).title,'群岛');
   await js('recentFiles.show();true');
   await wait("!!document.querySelector('.recentPick')");
   await js("document.querySelector('.recentPick').click();true");
   await wait("doc.title==='群岛'&&!document.querySelector('dialog[open]')");
   assert(await js("!window.open('https://example.invalid/')"));
   console.log('PASS Electron isolated preload, offline editor, project save and recent files');
   clearTimeout(timer);app.exit(0);
  }catch(error){console.error(error);app.exit(1)}
 });
});
require(path.join(temp,'main.cjs'));
