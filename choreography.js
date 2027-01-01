/* DOM choreography. The WebGL stages own their own matrices and clocks.
   Only time-based events use a free-running timeline. */
(() => {
  'use strict';
  function createChoreography({menu,paused,measure}) {
    const gsap=window.gsap, ST=window.ScrollTrigger;
    if(!gsap || !ST)return null;
    gsap.registerPlugin(ST);
    if(window.EpisodeEntry)ST.config({ignoreMobileResize:true});
    const $=s=>document.querySelector(s);
    const all=(s,parent=document)=>[...parent.querySelectorAll(s)];
    const root=document.documentElement;
    const controls=new AbortController();
    const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:controls.signal});
    const fine=matchMedia('(pointer:fine) and (hover:hover)');
    let scroll,opening,drawer,refreshId=0;
    const resets=[];
    const magnets=[];
    function magnet(hit,child,reach,scale=1) {
      const options={duration:.42,ease:'power3.out',overwrite:'auto'};
      const x=gsap.quickTo(child,'x',options);
      const y=gsap.quickTo(child,'y',options);
      const zoomX=gsap.quickTo(child,'scaleX',options);
      const zoomY=gsap.quickTo(child,'scaleY',options);
      function reset(instant=false){
        if(instant){
          x.tween.pause(); y.tween.pause(); zoomX.tween.pause(); zoomY.tween.pause();
          gsap.set(child,{x:0,y:0,scale:1});
        } else {x(0);y(0);zoomX(1);zoomY(1)}
      }
      listen(hit,'pointermove',event=>{
        if(paused() || !fine.matches || event.pointerType==='touch')return;
        const r=hit.getBoundingClientRect();
        const dx=(event.clientX-r.left)/r.width-.5,dy=(event.clientY-r.top)/r.height-.5;
        x(dx*2*reach);y(dy*2*reach);zoomX(scale);zoomY(scale);
      });
      for(const type of ['pointerleave','pointercancel','blur'])listen(hit,type,()=>reset(paused()));
      resets.push(reset);
      magnets.push(x.tween,y.tween,zoomX.tween,zoomY.tween);
    }
    magnet($('.menu-button'),$('.menu-button span'),3.8);
    magnet($('.wordmark'),$('.empty-set'),5.3);
    for(const btn of all('.colors button'))magnet(btn,btn.querySelector('i'),3.5,1.18);
    for(const el of all('#menu a'))magnet(el,el.querySelector('i'),6,1.08);

    function refresh(){
      cancelAnimationFrame(refreshId);
      refreshId=requestAnimationFrame(()=>{
        if(scroll)ST.refresh();
        measure();
      });
    }
    function resetScroll(){
      scroll?.revert();scroll=null;
      if(paused()){
        opening?.progress(1);
        drawer?.progress(1);
        for(const reset of resets)reset(true);
        return;
      }
      scroll=gsap.context(()=>{
        for (const heading of all('.reveal')){
          const lines=all('b',heading);
          gsap.timeline({
            scrollTrigger:{trigger:heading,start:'top 98%',end:()=>'+='+Math.min(innerHeight*.52,heading.clientHeight*.73+innerHeight*.26),
              scrub:true,invalidateOnRefresh:true}
          }).fromTo(lines,{
            yPercent:118, rotation:2.6, scaleY:1.19, transformOrigin:'0 90%'
          },{
            yPercent:0,rotation:0,scaleY:1,duration:.87,ease:'power2.out',
            stagger:.205,force3D:true
          },0);
        }
        // Keep the hero controls and name on native scroll. Only the mark
        // and type have a short, reversible counter-motion against the lens.
        gsap.timeline({
          scrollTrigger:{trigger:$('.opening'),start:'top top',end:'bottom top',scrub:true}
        }).to($('.lockup h1'),{yPercent:-26,rotation:-2,transformOrigin:'left bottom',ease:'none',duration:1},0)
          .to($('.lockup p'),{yPercent:-24,ease:'none',duration:1},0)
          .to($('.lockup .cover-actions'),{yPercent:-12,ease:'none',duration:1},0);
      });
      refresh();
    }
    function enter(){
      opening?.kill();
      if (paused() || scrollY>innerHeight*.05)return;
      const clear='transform,opacity,visibility';
      opening=gsap.timeline({defaults:{ease:'power3.out'}})
        .fromTo($('.lockup h1 span'),{yPercent:7,scale:.965},{scale:1,yPercent:0,duration:.96,clearProps:clear},0)
        .fromTo([$('.lockup p'),$('.lockup .cover-actions')],{opacity:.42},{opacity:1,stagger:.055,duration:.72,clearProps:'opacity'},.06)
        .fromTo($('.empty-set'),{rotation:-50},{rotation:0,duration:1.08,ease:'power4.out',clearProps:'rotation'},0);
    }
    function menuOpen(){
      if(paused())return;
      if(drawer)drawer.kill();
      const links=all('nav a > span, nav a > i',menu);
      drawer=gsap.timeline({defaults:{ease:'power3.out'}})
        .fromTo(menu,{clipPath:'inset(0% 0% 92% 78% round 38px)'},{clipPath:'inset(0% 0% 0% 0% round 22px)',duration:.52,clearProps:'clipPath'},0)
        .fromTo(links,{yPercent:123,rotation:4},{yPercent:0,rotation:0,duration:.55,stagger:.026,clearProps:'transform'},.075)
        .fromTo($('.menu-actions'),{y:15,opacity:.2},{y:0,opacity:1,duration:.44,clearProps:'transform,opacity'},.18);
    }
    listen(menu,'close',()=>{drawer?.progress(1);drawer?.kill();drawer=null});
    listen(window,'blur',()=>resets.forEach(reset=>reset(true)));
    function dispose(){
      cancelAnimationFrame(refreshId);
      controls.abort();
      scroll?.revert(); drawer?.kill(); opening?.kill();
      magnets.forEach(t=>t.kill());
    }
    resetScroll();
    enter();
    root.classList.add('choreographed');
    return {refresh,resetScroll,menuOpen,dispose};
  }
  window.createChoreography=createChoreography;
})();
