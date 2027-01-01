/* The public site is shown here as published. Screen layouts and objects
   move independently. No live checkout or private accounts in the folio. */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const g=window.gsap,ST=window.ScrollTrigger,reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const stage=$('.counter'),windows=all('.window'),choices=all('.choices button'),underline=$('.choices i');
  const pile=$('.prints'),prints=all('.print'),titles=all('.entries button');
  const panels=all('.entries article>div'),arrows=all('.arrows button'),label=$('.arrows span');
  const slides={view:0,place:0},go=g?.utils.wrap(0,3)||((i)=>(i+30)%3);
  const {mix,smooth,clamp}=ScrollMotion;
  const dates=['collection','card','notes'];
  let tab=0,photo=0,stack,shot,keyline,sw=0,sh=0,pw=0,ph=0,scale=0;
  const transform=(el,x,y,z,rz,ry,rx,k=1)=>{
    el.style.transform='translate(-50%,-50%) translate3d('+x+'px,'+y+'px,'+z+'px) rotateZ('+rz+'deg) rotateY('+ry+'deg) rotateX('+rx+'deg) scale('+k+')';
  };
  function screens(){
    const u=slides.view;
    const poses=[
      [[-.064,-.039,.018,-2,6,1,.985],[.297,.164,.075,4,-5,1,.915],[.054,.03,-.16,3,-8,-4,.87]],
      [[.016,.017,-.25,4,14,-2,.862],[0,.001,.135,-1.2,-5,0,Math.min(1.505,sh/sw*1.512)],[.26,.11,-.18,1,0,0,.78]],
      [[-.084,-.015,-.23,-4,12,2,.84],[-.35,.084,-.16,-9,21,-5,.84],[.011,0,.043,.45,-3,1,1.056]]
    ];
    const a=Math.min(1,Math.floor(u)),f=u-a;
    windows.forEach((el,i)=>{
      const [x,y,z,rz,ry,rx,k]=poses[a][i].map((v,j)=>mix(v,poses[a+1][i][j],f));
      let route=Math.sin(f*Math.PI);
      const nx=(x+route*([-.15,.18,.14][i]))*sw,ny=(y+route*[.03,-.065,-.18][i])*sh;
      transform(el,nx,ny,sw*z,rz+route*(i===1?7:-4),ry,rx,k);
      el.style.zIndex=z>.03?3:1;
      el.style.filter=z<0?'brightness('+(1+.97*z)+')':'';
      if(i===2){
        el.style.visibility=u>1.105?'visible':'hidden';
        el.style.clipPath='inset('+(1-smooth(1.1,1.8,u))*100+'% 0 0)';
        el.style.zIndex=4;
      }
      if(i===1)el.style.clipPath='inset(0 0 0 '+smooth(1.36,1.85,u)*100+'%)';
    });
    const [start,end]=[keyline[a],keyline[a+1]];
    underline.style.width=mix(start[1],end[1],f)+'px';
    underline.style.translate=mix(start[0],end[0],f)+'px 0';
  }
  function page(n,instant=false){
    tab=go(n);shot?.kill();
    choices.forEach((e,i)=>e.setAttribute('aria-pressed',String(tab===i)));
    if(!g||reduce.matches||instant){slides.view=tab;screens();return}
    shot=g.timeline({onUpdate:screens}).to(slides,{view:tab,duration:.66+Math.abs(slides.view-tab)*.18,ease:'power3.inOut'});
  }
  // Same continuous distance/tilt relation as React Bits Depth Carousel,
  // mapped onto three loose photographic prints and their real aspect ratios.
  function layout(){
    const pos=slides.place;
    for(const [i,el]of prints.entries()){
      const d=((i-pos+16.5)%3)-1.5;
      const depth=Math.abs(d),front=Math.max(0,1-depth);
      const x=(.312*d-.048*Math.sin(Math.PI*d))*pw;
      const y=(.03*depth-.105*Math.sin(front*Math.PI))*ph;
      const z=-.285*depth*pw;
      const ry=-18.8*d;
      const tilt=[-2.5,2.7,-1.55][i]*front+7.8*d;
      transform(el,x,y,z,tilt,ry,1.3*depth,1-.2*depth);
      el.style.zIndex=String(Math.round(180-100*depth));
      el.style.filter='brightness('+(1-.155*depth)+')';
      el.style.visibility=depth>1.37?'hidden':'visible';
      el.style.opacity=1-smooth(1.04,1.36,depth);
    }
  }
  const labelNumber=n=>'0'+(n+1)+' / 03';
  function expand(k,instant){
    titles.forEach((e,i)=>{
      const open=i===k,el=panels[i];
      e.setAttribute('aria-expanded',String(open));
      if(g)g.killTweensOf(el);
      if(!g||instant||reduce.matches){el.hidden=!open;el.style.height='';return}
      if(!open&&el.hidden)return;
      const y=el.hidden?0:el.getBoundingClientRect().height;
      el.hidden=false;
      g.fromTo(el,{height:y},{height:open?el.scrollHeight:0,duration:.55,ease:'power3.inOut',onComplete(){
        el.hidden=!open;el.style.height='';
      }});
    });
  }
  function show(n,instant=false,record=true){
    const dest=go(n),delta=dest-photo;
    let travel=delta>1?delta-3:delta<-1?delta+3:delta;
    let end=Math.round((slides.place-photo)/3)*3+photo+travel;
    if(Math.abs(slides.place-end)>1.5)end+=slides.place<end?-3:3;
    photo=dest;stack?.kill();label.textContent=labelNumber(dest);
    expand(dest,instant);
    if(!g||reduce.matches||instant){slides.place=dest;layout()}
    else stack=g.to(slides,{place:end,duration:.8,ease:'power3.inOut',onUpdate:layout,onComplete(){
      slides.place=photo;layout();
    }});
    if(record){
      const url=new URL(location.href);
      url.hash=dates[dest];
      history.replaceState(null,'',url.href);
    }
  }
  function touch(node,get,set,select,unit){
    let hand=null;
    node.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      hand={x:e.clientX,y:e.clientY,t:e.timeStamp,pos:get(),id:e.pointerId};
      node.setPointerCapture(e.pointerId);
    });
    node.addEventListener('pointermove',e=>{
      if(hand?.id!==e.pointerId||reduce.matches)return;
      const travel=(hand.x-e.clientX)/unit();
      if(Math.abs(travel)<.02)return;
      node.classList.add('dragging');set(hand.pos+clamp(travel,-1,1));
    });
    function end(e){
      if(!hand||e.pointerId!==hand.id)return;
      const d=(hand.x-e.clientX)/unit(),ms=Math.max(16,e.timeStamp-hand.t);
      const moved=Math.abs(d)>.26||Math.abs(d)/ms>.00122;
      const tap=Math.abs(d)<.02&&Math.abs(e.clientY-hand.y)<7;
      const step=e.type!=='pointerup'?0:tap?1:moved?Math.sign(d):0;
      const origin=hand.pos;hand=null;node.classList.remove('dragging');
      if(node.hasPointerCapture(e.pointerId))node.releasePointerCapture(e.pointerId);
      select(Math.round(origin)+step);
    }
    for(const key of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(key,end);
  }
  function measure(){
    sw=stage.clientWidth;sh=stage.clientHeight;pw=pile.clientWidth;ph=pile.clientHeight;
    keyline=choices.map(e=>[e.offsetLeft,e.offsetWidth]);
    screens();layout();
  }
  function locationChange(){
    const n=dates.indexOf(location.hash.slice(1));
    if(n!==-1)show(n,true,false);
  }
  measure();page(0,true);show(0,true,false);locationChange();
  choices.forEach((el,i)=>el.addEventListener('click',()=>page(i)));
  titles.forEach((el,i)=>el.addEventListener('click',()=>show(i)));
  arrows.forEach((el,i)=>el.addEventListener('click',()=>show(photo+(i?1:-1))));
  touch(stage,()=>tab,v=>{shot?.kill();slides.view=clamp(v,0,2);screens()},n=>page(n),()=>sw*.51);
  touch(pile,()=>photo,v=>{stack?.kill();slides.place=v;layout()},n=>show(n),()=>pw*.49);
  function keys(e,here,change){
    const next={ArrowLeft:here-1,ArrowRight:here+1,Home:0,End:2}[e.key];
    if(next==null)return;
    e.preventDefault();change(next);
  }
  pile.addEventListener('keydown',e=>keys(e,photo,n=>show(n)));
  $('.entries').addEventListener('keydown',e=>keys(e,photo,n=>{show(n);titles[photo].focus({preventScroll:true})}));
  $('.choices').addEventListener('keydown',e=>keys(e,tab,n=>{page(n);choices[tab].focus({preventScroll:true})}));
  const obs=new ResizeObserver(measure);[stage,pile,$('.choices')].forEach(e=>obs.observe(e));
  if(g&&ST){
    g.registerPlugin(ST);
    const mm=g.matchMedia();
    mm.add('(prefers-reduced-motion:no-preference)',()=>{
      const tl=g.timeline({defaults:{ease:'power3.out'}});
      tl.from('.wide',{yPercent:12,clipPath:'inset(0 0 100% 0)',duration:1.03,clearProps:'clipPath'},0)
        .from('.sites',{rotateX:9,y:32,duration:.85,clearProps:'transform'},0)
        .from('.case-lead h1 em',{x:-40,clipPath:'inset(0 100% 0 0)',duration:.91,clearProps:'transform,clipPath'},.05);
      g.from('.prints',{yPercent:12,rotate:-5,ease:'none',scrollTrigger:{trigger:pile,start:'top bottom',end:'top 30%',scrub:true}});
    });
    addEventListener('pagehide',e=>{if(!e.persisted)mm.revert()});
  }
  $('#language').addEventListener('click',()=>{measure();expand(photo,true)});
  document.fonts.ready.then(measure);
  addEventListener('hashchange',locationChange);
  addEventListener('pagehide',e=>{if(!e.persisted){obs.disconnect();stack?.kill();shot?.kill()}});
})();
