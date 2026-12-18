'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
const commands=new Set(['new','open','save','export','fit','help','undo','redo']);
ipcRenderer.on('menu',(_,id)=>{
 if(document.querySelector('dialog[open]')||!commands.has(id))return;
 if(['undo','redo'].includes(id)&&document.activeElement.matches('input,textarea,[contenteditable]'))
  return document.execCommand(id);
 document.getElementById(id)?.click();
});
contextBridge.exposeInMainWorld('atlasMac',{
 postMessage(message){
  if(['ready','collaboration','dirty','save','recentList','recentOpen','recentRemove','recentClear','projectOpened'].includes(message?.cmd))
   ipcRenderer.send('atlas',message);
 },
 postMessageWithAdditionalObjects(message,files){
  if(message?.cmd!=='projectOpened'||!files?.length)return;
  const location=webUtils.getPathForFile(files[0]);
  if(location)ipcRenderer.send('picked',location);
 },
 addEventListener(type,fn){
  if(type==='message')ipcRenderer.on('atlas-reply',(_,data)=>fn({data}));
 }
});
