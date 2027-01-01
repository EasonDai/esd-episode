/* A native sticky spread. ScrollTrigger samples the same track in both
   directions. Each mathematical curve keeps its place as the paper turns. */
(()=>{
  'use strict';
  const g=window.gsap,ST=window.ScrollTrigger;
  if(!g||!ST||!window.ScrollMotion)return;
  g.registerPlugin(ST);
  const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const root=document.documentElement,track=$('#math'),stage=$('.math-stage'),canvas=$('#curves');
  const pages=all('.math-leaf'),text=all('.math-copy'),sky=$('.math-sky'),shadow=$('.math-focus');
  const names=all('.math-figure>div>span'),num=$('.math-figure b');
  const links=all('.math-index a'),rail=$('.math-index i'),index=$('.math-index');
  const {clamp,smooth,mix,damp}=ScrollMotion;
  const stock=pages.map(el=>getComputedStyle(el).getPropertyValue('--page').trim());
  const ink=pages.map(el=>getComputedStyle(el).getPropertyValue('--ink').trim());
  const targets=pages.slice(1).map(el=>{
    const mark=document.createElement('span');
    mark.className='math-stop';
    mark.setAttribute('aria-hidden','true');track.append(mark);
    return {el,mark,name:el.id};
  });
  let engine,aborted=false,visible=false,primed=false,active=false;
  let w=0,h=0,span=1,timer=0,raf=0,last=0,position=-1,shown=-1,prev=-1;
  let vx=0,vy=0,ax=0,ay=0,speed=0,trigger,request=0,arrival=null,departure=null;
  let guides=[],anchors=[],focusWidth=0,focusHeight=0,pose;
  const narrow=()=>w<h||(w<=780&&h>=600);
  const schedule=()=>{if(active&&visible&&!document.hidden&&!raf)raf=requestAnimationFrame(frame)};
  const reset=()=>{cancelAnimationFrame(raf);last=raf=0};
  const stopped=()=>document.querySelector('dialog[open]')||document.hidden;
  function fail(){
    aborted=true;engine?.dispose();engine=null;stage.classList.remove('live-curves');
  }
  function prepare(){
    if(!active||aborted||engine||!primed)return;
    try{
      engine=window.EpisodeCurves?.create(canvas);
      if(!engine)return fail();
      engine.size();schedule();
    }catch(e){fail()}
  }
  function frame(now){
    raf=0;
    if(!active||!visible||!pose||!engine||stopped()){last=0;return}
    const dt=last?Math.max(.002,Math.min((now-last)*.001,.074)):.016;
    last=now;timer+=dt;
    vx=damp(vx,ax,5.7,dt);vy=damp(vy,ay,5.7,dt);
    speed=damp(speed,0,4.6,dt);
    const {value,x,y,diameter}=pose;
    const k=arrival?.k??1,travel=departure?smooth(.0,.43,departure.progress):0;
    const u=arrival?mix(arrival.x,x,k):mix(x,w*.5,travel);
    const v=arrival?mix(arrival.y,y,k):mix(y,h*.5,travel);
    const size=arrival?diameter*(.87+smooth(.284,.672,arrival.progress)*.38-.25*k)
      :mix(diameter,Math.min(w,h)*1.04,travel);
    try{
      engine.draw({value:arrival?0:departure?3:value,x:u,y:v,diameter:size,time:timer,
        ry:.205*vx+(1-k)*1.52,rx:.135*vy,velocity:speed,exit:departure});
      stage.classList.add('live-curves');
    }catch(e){fail();return}
    schedule();
  }
  canvas.addEventListener('webglcontextlost',()=>{reset();fail()});
  stage.addEventListener('pointermove',e=>{
    if(!active||e.pointerType==='touch')return;
    ax=2*e.clientX/w-1;ay=2*e.clientY/h-1;
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{ax=ay=0});
  // Each cut goes through the centre of the object. Its two successive
  // poses share the same GPU instances, including their per-fin phase.
  function seek(pos,force=false){
    if(!active||!w||!h)return;
    pos=clamp(pos);
    if(!force&&pos===position)return;
    speed=position<0?0:Math.max(speed,Math.min(1,Math.abs(pos-position)*85));
    position=pos;
    const unit=pos*3,from=Math.min(2,Math.floor(unit)),to=from+1;
    const f=unit-from,p=smooth(.164,.836,f);
    const air=Math.sin(Math.PI*p),dive=air*air;
    const i=f<.5?from:to;
    const a=anchors[from],b=anchors[to];
    const x=mix(mix(a.x,b.x,p),w*.5,dive);
    const y=mix(mix(a.y,b.y,p),h*.5,dive);
    const diameter=mix(a.d,b.d,p)*(1+1.19*dive);
    pose={value:from+p,x,y,diameter};
    if(i!==shown||force){
      pages.forEach((el,k)=>{
        el.classList.toggle('is-current',i===k);el.inert=i!==k;
        names[k].classList.toggle('shown',i===k);
        if(i===k)links[k].setAttribute('aria-current','step');
        else links[k].removeAttribute('aria-current');
      });
      stage.style.setProperty('--type',ink[i]);
      stage.style.color=ink[i];num.textContent='0'+(i+1);
      stage.dataset.scene=String(i);
      shown=i;
    }
    if(from!==prev||force){
      stage.style.setProperty('--room',stock[from]);stage.style.setProperty('--next',stock[to]);
      prev=from;
    }
    const cover=smooth(.31,.68,f);
    sky.style.clipPath=cover===1?'none':'circle('+Math.hypot(w,h)*.88*cover+'px at '+x+'px '+y+'px)';
    const rolled=i===from?smooth(.125,.401,f):1-smooth(.595,.875,f);
    const sign=i===from?-1:1;
    const printed=text[i];
    printed.style.transform=rolled?'translate3d(0,'+sign*rolled*18+'svh,0) rotate('+sign*rolled*4+'deg)':'';
    printed.style.setProperty('--page-crop',rolled?'inset('+(sign===1?rolled*100:0)+'% -6% '+(sign===1?0:rolled*100)+'% -6%)':'');
    const plate=pages[i].querySelector('.curve-print');
    plate.style.transform='rotate('+sign*rolled*85+'deg) scale('+(1+rolled*.63)+')';
    const k=(1-dive)*(i===1||i===3?0:.61);
    shadow.style.opacity=k;
    shadow.style.transform='translate3d('+(x-focusWidth*.5)+'px,'+(y+diameter*.465-focusHeight*.4)+'px,0) scaleX('+(diameter*.68/focusWidth)+')';
    const travel=smooth(.1,.9,f);
    const left=mix(guides[from].x,guides[to].x,travel);
    const length=mix(guides[from].width,guides[to].width,travel)+air*20;
    rail.style.width=length+'px';rail.style.transform='translateX('+(left-air*10)+'px)';
    schedule();
  }
  function measure(){
    request=0;if(!active)return;
    w=stage.offsetWidth;h=stage.offsetHeight;span=track.offsetHeight-h;
    targets.forEach(({mark},i)=>{mark.style.top=(i+1)*span/3+'px'});
    guides=links.map(link=>({x:link.offsetLeft,width:link.offsetWidth}));
    focusWidth=shadow.offsetWidth||1;focusHeight=shadow.offsetHeight;
    anchors=narrow()?
      [[.5,.613,.91,.477],[.5,.629,.913,.475],[.5,.632,.89,.466],[.5,.197,.53,.292]]:
      [[.713,.465,.522,.788],[.297,.455,.506,.803],[.72,.459,.493,.779],[.281,.463,.477,.761]];
    anchors=anchors.map(([x,y,d,k])=>({x:x*w,y:y*h,d:Math.min(d*w,k*h)}));
    engine?.size();
    seek(-track.getBoundingClientRect().top/Math.max(1,span),true);
  }
  function queue(){if(!request)request=requestAnimationFrame(measure)}
  function enable(on){
    if(on===active)return;
    active=on;root.classList.toggle('math-on',on);
    targets.forEach(({el,mark,name})=>{
      (on?el:mark).removeAttribute('id');(on?mark:el).id=name;
    });
    if(!on){
      reset();trigger?.kill();stage.classList.remove('live-curves');
      pages.forEach((el,i)=>{el.inert=false;text[i].style.cssText='';el.querySelector('.curve-print').style.transform=''});
      return;
    }
    measure();prepare();
    trigger=ST.create({trigger:track,start:'top top',end:()=>'+='+Math.max(1,track.offsetHeight-stage.offsetHeight),
      invalidateOnRefresh:true,onUpdate:self=>seek(self.progress),onRefresh:measure});
    schedule();
  }
  const wake=new IntersectionObserver(([entry])=>{
    primed=entry.isIntersecting;if(primed)prepare();
  },{rootMargin:'65% 0px'});
  const seen=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible){primed=true;prepare();measure();schedule()}else reset();
  });
  wake.observe(track);seen.observe(track);
  const resize=new ResizeObserver(queue);resize.observe(track);resize.observe(index);
  const changes=new MutationObserver(records=>{
    enable(!root.classList.contains('paused'));
    if(records.some(r=>r.attributeName==='lang'))queue();
  });
  changes.observe(root,{attributeFilter:['class','lang']});
  document.addEventListener('visibilitychange',()=>document.hidden?reset():schedule());
  document.addEventListener('close',schedule,true);
  document.fonts.ready.then(queue);
  addEventListener('pageshow',queue);
  addEventListener('pagehide',e=>{
    reset();
    if(e.persisted)return;
    if(request)cancelAnimationFrame(request);
    trigger?.kill();engine?.dispose();wake.disconnect();seen.disconnect();resize.disconnect();changes.disconnect();
  });
  window.EpisodeMath={
    enter(position){arrival=position;schedule()},
    depart(next){
      departure=next;
      if(!engine){
        const lastPrint=pages[3].querySelector('.curve-print');
        if(!next){lastPrint.style.transform='';return}
        const {progress,edge,width:W,height:H}=next;
        const t=smooth(0,.44,progress),fly=smooth(.30,.943,progress);
        const mid=narrow()?[W*.5,H*.19]:[W*.295,H*.49];
        const cx=mix(mid[0],W*.5,t),cy=mix(mid[1],H*.5,t),r=Math.hypot(W,H)*.64*fly;
        edge.setAttribute('d','M0 0H'+W+'V'+H+'H0ZM'+(cx-r)+' '+cy+'a'+r+' '+r+' 0 1 0 '+(2*r)+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0Z');
        lastPrint.style.transform='translate('+(cx-mid[0])+'px,'+(cy-mid[1])+'px) scale('+(1+19*fly)+') rotate('+(-56*fly)+'deg)';
      }
      schedule();
    },
    get snapshot(){return engine&&visible&&active&&stage.classList.contains('live-curves')&&canvas}
  };
  enable(!root.classList.contains('paused'));
})();
