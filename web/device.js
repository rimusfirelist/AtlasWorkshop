'use strict';
const atlasDevice=(()=>{
 const query=new URLSearchParams(location.search);
 const android=location.origin==='https://appassets.androidplatform.net'&&!!window.AtlasFiles;
 const web=/^https?:$/.test(location.protocol)&&location.hostname!=='workshop.invalid'&&!android;
 const apple=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const mobile=apple||/Android/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>0&&(navigator.platform==='MacIntel'||matchMedia('(pointer: coarse)').matches));
 // A desktop window can have a coarse pointer or become short on high-DPI screens.
 // Keep the tablet controls in that window, independent of its last input device.
 const desktopHost=!!window.atlasMac||location.hostname==='workshop.invalid'||(!web&&!android&&!mobile);
 const browser=web||(location.protocol==='file:'&&!window.atlasMac);
 const canSwitch=!android,layoutKey=web?'atlas.web.interface':'atlas.local.interface';
 let layout;
 if(canSwitch)try{layout=localStorage.getItem(layoutKey)}catch{}
 const defaultTouch=!desktopHost&&(web||mobile);
 const preferred=layout==='touch'||(layout!=='desktop'&&defaultTouch);
 const touch=android||query.get('touch')==='1'||(query.get('touch')!=='0'&&preferred);
 document.documentElement.classList.toggle('touch',touch);
 const tabletSize=matchMedia('(min-width:700px) and (min-height:600px),(min-width:960px) and (min-height:540px)');
 const tabletLayout=()=>desktopHost||tabletSize.matches;
 function measure(){
  document.documentElement.classList.toggle('tabletLayout',tabletLayout());
  const vp=window.visualViewport;
  const height=vp&&Math.abs(vp.scale-1)<.01?vp.height:innerHeight;
  document.documentElement.style.setProperty('--viewport',height+'px')
 }
 measure();
 window.addEventListener('resize',measure);
 window.visualViewport?.addEventListener('resize',measure);
 return {touch,android,web,browser,apple,desktopHost,canSwitch,layoutKey,defaultTouch,tabletLayout};
})();
