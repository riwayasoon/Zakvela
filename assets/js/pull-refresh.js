/* Pull-to-Refresh مشترك بين index وcatalog — كان مكرراً في الصفحتين */
/* ── Pull-to-Refresh ── */
(function(){
  var THRESH=75;
  var el=document.getElementById('ptr-wrap');
  var sh=el.querySelector('.ptr-shape');
  var tx=el.querySelector('.ptr-text');
  var sy=0,raw=0,on=false,busy=false,raf=null;
  function resist(y){
    if(y<=50)return y*0.65;
    if(y<=120)return 50*0.65+(y-50)*0.40;
    return 50*0.65+70*0.40+(y-120)*0.20;
  }
  function lerp(a,b,t){return a+(b-a)*t;}
  function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v));}
  function morph(p){
    p=clamp(p,0,1.6);
    var w,h,br;
    if(p<0.28){var t=p/0.28,s=Math.round(lerp(16,19,t));w=s;h=s;br=(s/2)+'px';}
    else if(p<0.66){var t=(p-0.28)/0.38;w=18;h=Math.round(lerp(19,108,t));br='9px';}
    else{var t2=clamp((p-0.66)/0.54,0,1);w=18;h=Math.round(lerp(108,158,t2));br='9px';}
    sh.style.width=w+'px';sh.style.height=h+'px';sh.style.borderRadius=br;
  }
  function frame(){
    var vis=resist(raw),p=vis/THRESH;
    morph(p);sh.style.opacity=vis>3?'1':'0';
    if(p>=0.30){tx.style.opacity='1';tx.textContent=vis>=THRESH?'Release to refresh':'Pull down to refresh';}
    else{tx.style.opacity='0';}
    raf=null;
  }
  document.addEventListener('touchstart',function(e){if(busy||window.scrollY>0)return;sy=e.touches[0].clientY;on=true;raw=0;},{passive:true});
document.addEventListener('touchmove',function(e){if(on&&raw>0&&!busy)e.preventDefault();},{passive:false});
  document.addEventListener('touchmove',function(e){if(!on||busy)return;raw=Math.max(e.touches[0].clientY-sy-20,0);if(raw>0&&!raf)raf=requestAnimationFrame(frame);},{passive:true});
  document.addEventListener('touchend',function(){if(!on||busy)return;on=false;if(raf){cancelAnimationFrame(raf);raf=null;}resist(raw)>=THRESH?doRefresh():reset();raw=0;});
  function reset(){sh.style.transition='width .38s cubic-bezier(.22,1,.36,1),height .38s cubic-bezier(.22,1,.36,1),border-radius .35s ease,opacity .22s ease';sh.style.width='16px';sh.style.height='16px';sh.style.borderRadius='8px';sh.style.opacity='0';tx.style.opacity='0';tx.textContent='Pull down to refresh';setTimeout(function(){sh.style.transition='';},450);}
  function doRefresh(){busy=true;sh.style.transition='all .28s cubic-bezier(.22,1,.36,1)';sh.style.width='24px';sh.style.height='24px';sh.style.borderRadius='12px';sh.style.opacity='1';tx.textContent='Refreshing...';tx.style.opacity='1';el.classList.add('ptr-active');setTimeout(function(){location.reload();},1500);}
})();
