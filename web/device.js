'use strict';
const atlasDevice=(()=>{
 const query=new URLSearchParams(location.search);
 const android=location.origin==='https://appassets.androidplatform.net'&&!!window.AtlasFiles;
 const web=/^https?:$/.test(location.protocol)&&location.hostname!=='workshop.invalid'&&!android;
 const apple=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const mobile=apple||/Android/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>1&&(navigator.platform==='MacIntel'||matchMedia('(pointer: coarse)').matches));
 let desktop=false;
 if(web)try{desktop=localStorage.getItem('atlas.web.interface')==='desktop'}catch{}
 const touch=android||query.get('touch')==='1'||(query.get('touch')!=='0'&&(web?!desktop:mobile));
 document.documentElement.classList.toggle('touch',touch);
 function measure(){
  const vp=window.visualViewport;
  const height=vp&&Math.abs(vp.scale-1)<.01?vp.height:innerHeight;
  document.documentElement.style.setProperty('--viewport',height+'px')
 }
 measure();
 window.addEventListener('resize',measure);
 window.visualViewport?.addEventListener('resize',measure);
 return {touch,android,web,apple};
})();
