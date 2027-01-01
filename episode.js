/* Magazine-specific controls. Native scrolling stays under the reader. */
(() => {
  'use strict';
  const $=(s,r=document)=>r.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const html=document.documentElement,cn=()=>html.lang==='zh-CN';
  const still=()=>html.classList.contains('paused');
  const {gsap:g,Draggable,InertiaPlugin,Flip,ScrambleTextPlugin,ScrollTrigger}=window;
  const pass=$('.pass'),hinge=$('.plastic'),space=$('.lanyard'),mount=$('.pass-locator');
  const strap=all('.strap path');
  const sight=$('.sight'),board=$('.shooting .spread');
  let drag,throwTween,flip,turned=false,rest=0,lastPause=still(),active=false,magazine;
  // A missing animation extension should never take the other pages or
  // the click/keyboard controls down with it.
  if(g)g.registerPlugin(...[Draggable,InertiaPlugin,Flip,ScrambleTextPlugin,ScrollTrigger].filter(Boolean));
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  function drawStrap(){
    const w=space.clientWidth||1,h=space.clientHeight||1;
    const tx=Number(g.getProperty(pass,'x'))||0,ty=Number(g.getProperty(pass,'y'))||0;
    const tw=pass.offsetWidth;
    const angle=(+g.getProperty(pass,'rotation')||0)*Math.PI/180;
    const x=250+(tx+Math.sin(angle)*tw*.18)/w*500;
    const y=700*(mount.offsetTop+ty-tw*.11)/h;
    const r=tx/w*140;
    const line='M101 -100 Q'+(144+r)+' '+(y*.5)+' '+x+' '+y+' Q'+(353+r*.35)+' '+(y*.49)+' 398 -100';
    for(const path of strap)path.setAttribute('d',line);
    pass.style.setProperty('--shine',(58+clamp(tx/w,-.38,.38)*112)+'%');
  }
  function settle(){
    if(!g)return;
    throwTween?.kill();
    const stopped=still();
    throwTween=g.to(pass,{x:0,y:0,rotation:stopped?0:-8,duration:stopped?0:1.48,
      ease:'elastic.out(1,.49)',onUpdate:drawStrap,overwrite:true});
    if(!stopped)g.to(hinge,{rotationX:0,duration:.37,overwrite:'auto'});
    drag?.update();
  }
  const touch=!!window.EpisodeEntry;
  function face(){
    if(!touch)return;
    const angle=g?Number(g.getProperty(hinge,'rotationY')):(turned?180:0);
    const side=Math.cos(angle*Math.PI/180)<0?'back':'front';
    if(pass.dataset.side!==side)pass.dataset.side=side;
  }
  face();
  function togglePass(){
    turned=!turned;
    pass.setAttribute('aria-pressed',String(turned));
    if(g){
      flip?.kill();
      flip=g.to(hinge,{rotationY:turned?180:0,rotationZ:0,duration:still()?0:.78,ease:'power3.inOut',onUpdate:face,onComplete:face});
    }else{hinge.style.transform='rotateY('+(turned?180:0)+'deg)';face()}
  }
  // The hand-made transfer lands on the same object that can be dragged or flipped.
  document.addEventListener('episode:front',()=>{
    if(turned){
      turned=false;flip?.kill();
      pass.setAttribute('aria-pressed','false');
      if(g)g.set(hinge,{rotationY:0});else hinge.style.transform='';
      face();
    }
    clearTimeout(rest);settle();
  });
  if(g&&Draggable&&InertiaPlugin){
    function fling(){
      if(still()){settle();return}
      const v=InertiaPlugin.getVelocity(pass,'x');
      const dy=InertiaPlugin.getVelocity(pass,'y');
      const r=+g.getProperty(pass,'rotation')||0;
      const x=+g.getProperty(pass,'x')||0,y=+g.getProperty(pass,'y')||0;
      const dx=clamp(v*.052,-.095*space.clientWidth,.095*space.clientWidth);
      throwTween?.kill();
      throwTween=g.to(pass,{x:clamp(x+dx,-space.clientWidth*.37,space.clientWidth*.37),
        y:clamp(y+dy*.029,-.127*space.clientHeight,.185*space.clientHeight),
        rotation:clamp(r+dx*.23,-44,44),duration:.155,ease:'power1.out',onUpdate:drawStrap,onComplete:settle});
    }
    InertiaPlugin.track(pass,'x,y');
    drag=Draggable.create(pass,{
      type:touch?'x':'x,y',minimumMovement:touch?8:4,edgeResistance:.84,dragClickables:true,allowNativeTouchScrolling:touch,
      onPress(){
        clearTimeout(rest);
        this.applyBounds({minX:-space.clientWidth*.34,maxX:space.clientWidth*.34,minY:-space.clientHeight*.12,maxY:space.clientHeight*.18});
        throwTween?.kill();
      },
      onDrag(){
        const rotation=clamp(this.x/space.clientWidth*82-7,-40,38);
        g.set(pass,{rotation});
        g.set(hinge,{rotationX:touch?clamp(-this.x/space.clientWidth*17,-7,7):clamp(this.y/space.clientHeight*43,-15,18)});
        drawStrap();
      },
      onDragEnd:fling,
      onClick(){togglePass();settle()}
    })[0];
    // When enabled Draggable dispatches onClick for taps and keyboard
    // activations, including its synthesized touch click. Never handle both.
    pass.addEventListener('click',()=>{if(still())togglePass()});
    g.set(pass,{rotation:still()?0:-8});
    drawStrap();
  }else pass.addEventListener('click',togglePass);
  const ro=new ResizeObserver(()=>{if(g)drawStrap()});ro.observe(space);ro.observe(pass);

  // Preserve the original diagonal cover transitions between the four games.
  function compose(){
    magazine?.revert();
    if(!g||!ScrollTrigger||still())return;
    magazine=g.context(()=>{
      all('.issue').forEach((page,i)=>{
        const sheet=$('.spread',page),headline=$('h2',sheet),folio=$('.folio',sheet);
        const start=i%2?'polygon(0 0,100% 30%,100% 100%,0 100%)':'polygon(0 26%,100% 0,100% 100%,0 100%)';
        const enter=g.timeline({scrollTrigger:{trigger:page,start:'top bottom',end:'top top',scrub:true,invalidateOnRefresh:true}});
        enter.fromTo(sheet,{clipPath:start},{clipPath:'polygon(0 0%,100% 0%,100% 100%,0 100%)',duration:.87,ease:'power2.out'},0)
          .fromTo(headline,{yPercent:100,xPercent:i===1?15:-5,rotation:i===1?-4:4,opacity:i?.16:1},
            {yPercent:0,xPercent:0,rotation:0,opacity:1,duration:.82,ease:'power3.out'},.18)
          .fromTo(folio,{opacity:i?0:1,xPercent:4},{opacity:1,xPercent:0,duration:.47,ease:'power3.out'},.43)
          .fromTo($('.play-work',sheet),{opacity:i?0:1,yPercent:53},{opacity:1,yPercent:0,duration:.39,ease:'power2.out'},.61);
        g.to(headline,{yPercent:-15,scrollTrigger:{trigger:page,start:'top top',end:()=>'+='+innerHeight*.45,scrub:true,invalidateOnRefresh:true},ease:'none',immediateRender:false});
      });
      g.fromTo($('.trick-copy'),{yPercent:18},{yPercent:0,scrollTrigger:{trigger:'#magic',start:'top bottom',end:'top 25%',scrub:true},ease:'power1.out'});
      g.fromTo($('.end-lead h2'),{yPercent:30},{yPercent:0,scrollTrigger:{trigger:'#end',start:'top bottom',end:'bottom bottom',scrub:true},ease:'power1.out'});
    });
  }
  const fx=g?.quickTo(sight,'x',{duration:.25,ease:'power3.out'}),fy=g?.quickTo(sight,'y',{duration:.25,ease:'power3.out'});
  function aim(e){
    if(still()||!g||e.target.closest('a'))return;
    const r=board.getBoundingClientRect();fx(e.clientX-r.left);fy(e.clientY-r.top);
  }
  function home(){
    if(!g)return;
    g.set(sight,{x:board.clientWidth*.33,y:board.clientHeight*.43});
  }
  home();
  board.addEventListener('pointermove',aim,{passive:true});
  board.addEventListener('pointerdown',e=>{
    if(still()||!g||e.target.closest('a'))return;
    aim(e);g.fromTo(sight,{scale:.68,opacity:1},{scale:1,opacity:.9,duration:.75,ease:'elastic.out(1,.5)',overwrite:'auto'});
  },{passive:true});
  board.addEventListener('pointerleave',()=>{if(g){fx(board.clientWidth*.33);fy(board.clientHeight*.43)}});
  const passArea=new IntersectionObserver(([e])=>{
    const visible=e.intersectionRatio>.24;
    if(visible&&!active&&!still()&&g&&!drag?.isPressed&&!mount.hasAttribute('data-carrying')){
      throwTween?.kill();
      throwTween=g.fromTo(pass,{rotation:14,x:-space.clientWidth*.086,y:-23},
        {rotation:-8,x:0,y:0,duration:1.68,ease:'elastic.out(1,.52)',onUpdate:drawStrap});
    }
    active=visible;
  },{threshold:[.24]});
  passArea.observe(space);
  const copy=$('#copy'),mail=$('#mail');
  let copied;
  copy.addEventListener('click',async()=>{
    let ok=false;
    const value=mail.getAttribute('href').slice(7);
    try{await navigator.clipboard.writeText(value);ok=true}catch{
      const box=document.createElement('textarea');box.value=value;
      box.style.cssText='position:fixed;left:-4000px;top:0';document.body.append(box);box.select();
      try{ok=document.execCommand('copy')}catch{}
      box.remove();copy.focus({preventScroll:true});
    }
    if(!ok){
      const range=document.createRange();range.selectNodeContents(mail);
      getSelection().removeAllRanges();getSelection().addRange(range);
    }
    const message=ok?(cn()?'已复制':'Copied'):(cn()?'已选中，请复制':'Select & copy');
    if(still()||!g||!ScrambleTextPlugin)copy.textContent=message;
    else g.to(copy,{duration:.42,scrambleText:{text:message,chars:'01/<>∅_'}})
    clearTimeout(copied);
    copied=setTimeout(()=>{copy.textContent=cn()?'复制邮箱':'Copy email'},2400);
  });
  const watch=new MutationObserver(()=>{
    if(lastPause===still())return;
    lastPause=still();
    if(g){
      if(lastPause){drag?.disable();flip?.progress(1);settle()}
      else{drag?.enable();settle()}
    }
    compose();
  });
  watch.observe(html,{attributeFilter:['class']});
  addEventListener('resize',home,{passive:true});
  if(still())drag?.disable();
  compose();
  addEventListener('pagehide',e=>{
    if(e.persisted)return;
    clearTimeout(copied);watch.disconnect();passArea.disconnect();ro.disconnect();
    drag?.kill();throwTween?.kill();flip?.kill();magazine?.revert();
    if(drag)InertiaPlugin.untrack(pass,'x,y');
  });
})();
