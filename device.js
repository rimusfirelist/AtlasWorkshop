'use strict';
const atlasDevice=(()=>{
 const query=new URLSearchParams(location.search);
 const android=location.origin==='https://appassets.androidplatform.net'&&!!window.AtlasFiles;
 const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>1&&(navigator.platform==='MacIntel'||matchMedia('(pointer: coarse)').matches));
 const touch=android||query.get('touch')==='1'||(mobile&&query.get('touch')!=='0');
 document.documentElement.classList.toggle('touch',touch);
 return {touch,android};
})();
