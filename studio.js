(() => {
  'use strict';
  const {clamp, mix, range, ease, smooth, damp, scrollState, pinned} = ScrollMotion;
  const $ = (selector, base = document) => base.querySelector(selector);
  const all = (selector, base = document) => [...base.querySelectorAll(selector)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = $('#motion');
  const menuMotion = $('#menu-motion');
  const menuButton = $('.menu-button');
  const menu = $('#menu');
  const manifesto = $('#studio');
  const bench = $('#process');
  const table = $('.bench');
  const specimen = $('.specimen');
  const compare = $('#compare');
  const flight = $('#flight');
  const flightView = $('.flight-view');
  const gate = $('.portal');
  const words = all('.flight-view h2 span');
  const dive = $('.dive');
  const again = $('.again');
  const exitSign = $('.exit-sign');
  const toys = $('#toys');
  const colors = all('.colors button');
  const hero = $('.playground');
  const lang = $('#language');
  const tracker = scrollState();
  const palette = ['#ff521c','#2444ff','#b9ef3a','#ff4898'];
  const sections = all('.reveal').map(el => ({el, lines:all('b',el)}));
  const translations = all('[data-cn]').map(el => [el,el.textContent,el.dataset.cn]);
  const names = all('[data-label]').map(el => [el,el.getAttribute('aria-label'),el.dataset.label]);
  let chinese = false,tiltControl;
  let paused = reduced.matches;
  let accent = 0;
  let frameId = 0, previous = 0, seconds = 0;
  let needsMeasure = true;
  let choreography;
  let navigation;
  let hoverX = 0, hoverY = 0, x = 0, y = 0;
  let lastThread = -1;
  const inspection = $('#inspection');
  const imprint=$('#imprint');
  const blocked = () => menu.open || inspection.open || imprint.open;
  inspection.addEventListener('close',()=>{previous=0;wake()});
  const label = (en,cn) => chinese ? cn : en;

  function wake() {
    if (!frameId && !document.hidden && !blocked()) frameId = requestAnimationFrame(frame);
  }
  function measure() {
    needsMeasure = true;
    previous = 0;
    wake();
  }
  function localValue(key) {
    try {return localStorage.getItem('episode.' + key)} catch {return null}
  }
  function remember(key,value) {
    try {localStorage.setItem('episode.' + key,value)} catch {}
  }
  function motionText() {
    const title = paused ? label('Play motion','开启动效') : label('Pause motion','暂停动效');
    $('span',motion).textContent = menuMotion.textContent = title;
    $('span',dive).textContent = paused ? label('Continue','继续浏览') : label('Scroll to fly','滚动穿越');
  }
  function language(cn) {
    chinese = cn;
    root.lang = cn ? 'zh-CN' : 'en';
    document.title = label('ESD_Episode — EasonDai','ESD_Episode — EasonDai 的个人杂志');
    lang.textContent = label('中文','EN');
    lang.setAttribute('aria-label',label('切换为中文','Switch to English'));
    for(const [el,en,zh] of translations){
      const word=label(en,zh);
      if(window.episodeName&&word.includes('EasonDai'))episodeName(el,word);
      else el.textContent=word;
    }
    for (const [el,en,zh] of names) el.setAttribute('aria-label',label(en,zh));
    for (const link of all('[data-local],[data-profile]')) {
      const dest=new URL(link.href);
      dest.searchParams.set('lang',cn?'zh-CN':'en');
      link.href=dest.href;
    }
    motionText();
    tiltControl?.refresh();
    measure();
    choreography?.refresh();

  }
  lang.addEventListener('click',()=> {
    language(!chinese);
    remember('language',root.lang);
    try {
      const url=new URL(location.href);
      url.searchParams.set('lang',root.lang);
      history.replaceState(history.state,'',url.href);
    }catch{}
  });

  function pause(value) {
    // When the sticky tracks collapse, keep the same section in view.
    const here = [$('#end'),flight,$('#math'),bench,$('#learning'),$('#magic'),...all('.issue').reverse(),$('#vex'),manifesto].find(el=>el.getBoundingClientRect().top <= 2);
    const before = here?.getBoundingClientRect();
    const stageSize = here === flight ? flightView.offsetHeight : table.offsetHeight;
    paused = value;
    navigation = null;
    root.classList.toggle('paused',paused);
    tiltControl?.refresh();
    choreography?.resetScroll();

    motionText();
    if (paused) resetPointer();
    if (here && before) {
      const track = here === flight || here === bench;
      const remaining = here.classList.contains('issue') ? 0 : track ? Math.max(0, -before.top - Math.max(0,before.height-stageSize)) : -before.top;
      const distance = track && !paused ? Math.max(0,here.offsetHeight-stageSize) : 0;
      scrollTo(0,scrollY+here.getBoundingClientRect().top + distance + remaining);
    }
    measure();
  }
  for (const el of [motion,menuMotion]) el.addEventListener('click',()=>pause(!paused));
  reduced.addEventListener('change',()=>pause(reduced.matches));

  function openDialog(dialog) {
    navigation = null;
    resetPointer();
    hideInput();
    dialog.showModal();
    dialog.scrollTop = 0;

  }
  menuButton.addEventListener('click',()=>{openDialog(menu);choreography?.menuOpen()});
  menu.addEventListener('click',event=>{
    if(event.target.closest('a[data-local]')&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){
      menu.close();
      return;
    }
    if (event.target !== menu) return;
    const box = menu.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) menu.close();
  });
  for(const el of all('[data-sculpt]'))el.addEventListener('click',()=>{
    if(imprint.open)return;
    openDialog(imprint);
    imprint.dispatchEvent(new Event('sculpt'));
  });
  for(const dialog of [menu,imprint]){
    $('[data-close]',dialog).addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{
      previous=0;
      wake();
    });
  }

  // A nearby page link plays the turn. Index jumps still land immediately.
  const turnTime={studio:950,magic:1260,process:1130,end:780};
  function navigate(target, ride = false, jump = false) {
    if (menu.open) menu.close();
    const top = (window.episodeOffset?.(target)??target.getBoundingClientRect().top + scrollY) - (parseFloat(getComputedStyle(target).scrollMarginTop)||0);
    const dest = clamp(top,0,Math.max(0,root.scrollHeight-innerHeight));
    const delta = dest-scrollY;
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({preventScroll:true});
    if (jump || (!ride && Math.abs(delta)>innerHeight*1.52) || Math.abs(delta)<4 || paused) {
      navigation = null;
      resetPointer();
      hideInput();
      scrollTo({left:0,top:dest,behavior:'instant'});
      tracker.sample(scrollY,0,innerHeight,true);
      window.ScrollTrigger?.update();
      previous=0;
    } else {
      const length=Math.abs(delta)/innerHeight;
      const duration=ride ? 6650 : turnTime[target.id]
        ? turnTime[target.id]*(.4+.6*Math.min(1,length))
        : clamp(310+length*100,340,485);
      window.EpisodeEntry?.ride?.(true);
      navigation={from:scrollY,delta,duration,start:performance.now(),ride};
    }
    wake();
  }
  for (const link of all('a[href^="#"]')) {
    link.addEventListener('click',event=>{
      if (event.metaKey||event.ctrlKey||event.altKey||event.shiftKey) return;
      event.preventDefault();
      const target = $(link.getAttribute('href'));
      if(!target)return;
      if(location.hash!==link.hash){
        try{history.pushState({episode:target.id},'',link.hash)}catch{}
      }
      navigate(target,link===dive,!!link.closest('header,#menu,.issue-links,.skip,.jump-index'));
    });
  }
  addEventListener('popstate',()=>{navigation=null;previous=0;wake()});
  function interrupt(event) {
    if(!event.defaultPrevented&&navigation){navigation=null;window.EpisodeEntry?.ride?.(false)}
  }
  for (const evt of ['wheel','pointerdown','touchstart','keydown']) window.addEventListener(evt,interrupt,{passive:true});

  // The canvases share a clock. Each stage is initialized near the viewport
  // and has an independent HTML fallback for a lost context or blocked WebGL.
  const stages = [];
  function layer(id,factory,onFallback = ()=>{}) {
    const canvas = $(id);
    const item = {canvas,instance:null,started:false,version:0};
    stages.push(item);
    item.size = () => item.instance?.resize(canvas.clientWidth,canvas.clientHeight);
    item.fallback = error=>{
      if (error) console.warn('Optional scene unavailable',id,error);
      item.version++;
      item.instance?.dispose();
      item.instance = null;
      canvas.classList.remove('ready');
      if(canvas===toys){tiltControl?.dispose();tiltControl=null}
      onFallback();
      wake();
    };
    item.start = ()=>{
      if (item.started) return;
      item.started=true;
      const version=++item.version;
      Promise.resolve().then(()=>factory(canvas)).then(instance=>{
        if (version!==item.version) {instance?.dispose();return}
        if (!instance) {item.fallback();return}
        item.instance=instance;
        if(canvas===toys&&instance.mobile)tiltControl=useGravity(instance);
        item.size();
        lastThread=-1;
        wake();
      }).catch(item.fallback);
    };
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();item.fallback()});
    canvas.addEventListener('webglcontextrestored',()=>{item.started=false;item.start()});
    return item;
  }
  const field = layer('#toys',canvas=>window.createPlayground?.(canvas),()=>{root.classList.add('still-hero');window.EpisodeEntry?.coverReady?.()});
  const tube = layer('#thread',canvas=>window.createThread?.(canvas));
  const tunnel = layer('#rings',canvas=>window.createFlight?.(canvas),()=>{
    root.classList.add('still-flight');
    choreography?.refresh();
  });
  const finish = layer('#finish',canvas=>window.createFinish?.(canvas));
  // Compose only artwork we own. Text, native buttons and focus rings stay
  // sharp in the document. A cutout in the backing texture means "let the
  // real page show through", including controls and inactive posters.
  let radius=18, passageClip;
  const glass=window.EpisodeWater?.createMap();
  // Limit occlusion to actual glyphs, even while the two title lines
  // move past a clipped portal. Empty line boxes carry no optical weight.
  const passageType=[...words,$('span',dive),$('span',again)];
  function protectGlyphs(ctx,el,gateRect){
    const r=el.getBoundingClientRect();
    if(!r.width||r.right<gateRect.left||r.left>gateRect.right||r.bottom<gateRect.top||r.top>gateRect.bottom)return;
    const style=getComputedStyle(el);
    if(style.visibility==='hidden')return;
    ctx.save();ctx.globalCompositeOperation='destination-out';
    ctx.filter='none';ctx.fillStyle=ctx.strokeStyle='#000';
    ctx.font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
    ctx.letterSpacing=style.letterSpacing;ctx.textAlign='center';
    const metrics=ctx.measureText(el.textContent);
    const mid=style.textAlign==='center'?r.width/2:metrics.width/2;
    const y=r.top+.5*r.height+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
    ctx.lineWidth=Math.max(1,parseFloat(style.fontSize)*.03);
    ctx.strokeText(el.textContent,r.left+mid,y);ctx.fillText(el.textContent,r.left+mid,y);
    ctx.restore();
  }
  const visibleMedia=(rect,h)=>rect.top<h && rect.bottom>0 && rect.width>0;
  function paintFrame(ctx,w,h) {
    const seam=$('.travel-stage')?.dataset.for;
    const cover=scrollY<.5&&!seam;
    if(cover||!glass){
      ctx.fillStyle='#f2f2ee';ctx.fillRect(0,0,w,h);
    }else glass.prepare(ctx,w,h,palette[accent]);
    const clip=(r,rad)=>{
      ctx.beginPath();
      ctx.roundRect(r.left,r.top,r.width,r.height,rad);
      ctx.clip();
    };
    const draw=(item,rad=0,shown=true)=>{
      const c=item.canvas,r=c.getBoundingClientRect();
      if (!visibleMedia(r,h)) return;
      if (!item.instance || !shown) return;
      ctx.save();
      if(rad)clip(r,rad);
      ctx.drawImage(c,r.left,r.top,r.width,r.height);
      ctx.restore();
    };
    // Sample only canvases rendered in the same frame. During a page
    // turn the underlying paper still takes the reflected light.
    if(cover)draw(field,radius);
    if(!seam&&!cover){
      if(tube.instance)draw(tube);
      draw(finish);
      const sculpture=window.EpisodeMath?.snapshot;
      if(sculpture)draw({canvas:sculpture,instance:true});
    }
    const r=gate.getBoundingClientRect();
    if (!seam && visibleMedia(r,h) && passageClip) {
      const [x,y,rad,repeat]=passageClip;
      ctx.save();
      clip({left:r.left+x*r.width,top:r.top+y*r.height,width:(1-2*x)*r.width,height:(1-2*y)*r.height},rad);
      if(repeat)ctx.filter='brightness('+(1-repeat*.53)+')';
      draw(tunnel);
      for(const el of passageType)protectGlyphs(ctx,el,r);
      ctx.restore();
    }
    if(!cover&&glass)glass.mask(ctx,w,h);
    return !cover&&!!glass;
  }
  const halo = layer('#wake',canvas=>window.createWake?.(canvas,paintFrame));
  let warmTimer=0;
  function primeWave(){
    if(!window.EpisodeEntry||paused||halo.started||document.hidden)return;
    warmTimer=setTimeout(()=>{
      if(!paused&&!document.hidden&&!blocked())halo.start();
    },430);
  }
  let latestInput = null;
  function drawInput(event) {
    if (paused || blocked() || !event.isPrimary) return;
    const weight=window.EpisodeWater?.weight(event)??1;
    if(!weight){
      if(latestInput||halo.instance?.active)endInput();
      return;
    }
    latestInput=[event.clientX,event.clientY,event.timeStamp,weight*(event.pointerType==='touch'?.8:1)];
    if (!halo.started) halo.start();
    halo.canvas.classList.add('lit');
    wake();
  }
  function endInput() {
    latestInput=null;
    halo.instance?.leave();
    wake();
  }
  function hideInput() {
    latestInput=null;
    halo.canvas.classList.remove('lit');
    halo.instance?.leave(true);
  }
  if(window.EpisodeWater)EpisodeWater.connect(drawInput,endInput,hideInput);
  else {
    for (const type of ['pointermove','pointerdown'])
      window.addEventListener(type,drawInput,{passive:true});
    root.addEventListener('pointerleave',endInput);
    window.addEventListener('blur',endInput);
    window.addEventListener('keydown',hideInput);
  }
  const observer = new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if (!isIntersecting) continue;
      if (target === hero) field.start();
      if (target === manifesto) tube.start();
      if (target === flight) tunnel.start();
      if (target === bench) finish.start();
      observer.unobserve(target);
    }
  },{rootMargin:'38% 0px'});
  for (const el of [manifesto,bench,flight]) observer.observe(el);
  function useGravity(engine) {
    const button=$('#tilt'),sensor=window.DeviceOrientationEvent;
    if(!button||!window.isSecureContext||!sensor||!navigator.maxTouchPoints)return;
    const text=$('span',button);
    let enabled=false,waiting=false,failed=false,live=false,anchor=null,seen=true;
    let timer=0,retry=0,disposed=false;
    function caption(){
      button.hidden=paused;
      button.setAttribute('aria-pressed',String(enabled));
      text.textContent=failed?label('Tap instead','请轻点拨动'):
        waiting?label('Connecting','正在连接'):
        enabled?label('Tilt on','感应已开'):label('Tilt to play','重力感应');
    }
    function reset(){anchor=null;engine.tilt(0,0)}
    const radians=Math.PI/180;
    function orientation(e){
      if(!live||!Number.isFinite(e.gamma)||!Number.isFinite(e.beta))return;
      const a=(window.screen.orientation?.angle??window.orientation??0)*radians;
      const b=e.beta*radians,g=e.gamma*radians;
      // Project gravity into display coordinates. The first sample is
      // neutral, including when the phone is held almost vertically.
      const gx=Math.cos(b)*Math.sin(g),gy=Math.sin(b);
      const x=gx*Math.cos(a)+gy*Math.sin(a),y=gx*Math.sin(a)-gy*Math.cos(a);
      if(!anchor||anchor.a!==a){
        anchor={x,y,b,g,a};clearTimeout(timer);waiting=false;caption();return;
      }
      const wrap=d=>Math.atan2(Math.sin(d),Math.cos(d));
      const localX=wrap(g-anchor.g),localY=wrap(b-anchor.b);
      const dx=localX*Math.cos(a)+localY*Math.sin(a);
      const dy=localX*Math.sin(a)-localY*Math.cos(a);
      const curve=v=>Math.sign(v)*Math.tanh(Math.max(0,Math.abs(v)-.017)*2.38);
      engine.tilt(curve(.53*(x-anchor.x)+.47*dx),curve(.53*(y-anchor.y)+.47*dy));
    }
    function update(){
      const run=enabled&&seen&&!paused&&!document.hidden&&!blocked()&&!disposed;
      if(live===run)return;
      live=run;clearTimeout(timer);reset();
      if(live){
        addEventListener('deviceorientation',orientation,{passive:true});
        timer=setTimeout(unavailable,2900);
      }else removeEventListener('deviceorientation',orientation);
    }
    function unavailable(){
      if(disposed)return;
      enabled=waiting=false;failed=true;update();caption();
      retry=setTimeout(()=>{failed=false;caption()},2850);
    }
    async function select(){
      if(disposed||paused)return;
      clearTimeout(retry);failed=false;
      if(enabled){enabled=waiting=false;update();caption();return}
      if(waiting)return;
      waiting=true;caption();
      try{
        // On Safari the prompt must originate inside this exact tap.
        if(typeof sensor.requestPermission==='function'&&await sensor.requestPermission()!=='granted'){
          unavailable();return;
        }
        if(disposed||paused){waiting=false;return}
        enabled=true;update();caption();
      }catch{unavailable()}
    }
    function refresh(){update();caption()}
    const area=new IntersectionObserver(([entry])=>{seen=entry.isIntersecting;update()});
    const dialogs=new MutationObserver(update);
    area.observe(hero);
    for(const box of [menu,inspection,imprint])dialogs.observe(box,{attributeFilter:['open']});
    document.addEventListener('visibilitychange',update);
    button.addEventListener('click',select);caption();
    return {refresh,dispose(){
      disposed=true;update();clearTimeout(retry);clearTimeout(timer);
      document.removeEventListener('visibilitychange',update);button.removeEventListener('click',select);
      area.disconnect();dialogs.disconnect();button.hidden=true;
    }};
  }
  if(window.EpisodeEntry&&!window.EpisodeEntry.cover)observer.observe(hero);
  else field.start();

  function scatter(u=.5,v=.5,choice) {
    accent = choice ?? (accent+1)%palette.length;
    field.instance?.scatter(u,v,!paused,accent,choice==null);
    root.style.setProperty('--color',palette[accent]);
    root.classList.toggle('cobalt',accent===1);
    root.style.setProperty('--hue',[0,217,70,312][accent]+'deg');
    colors.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===accent)));
    lastThread=-1;
    wake();
  }
  colors.forEach((button,i)=>button.addEventListener('click',()=>scatter(.5,.5,i)));
  const relative = (event,el)=>{
    const rect=el.getBoundingClientRect();
    return [clamp((event.clientX-rect.left)/rect.width),clamp(1-(event.clientY-rect.top)/rect.height)];
  };
  function resetPointer() {
    field.instance?.leave();
    hoverX=hoverY=0;
    if (paused || document.hidden || blocked()) hideInput();
  }
  function push(event) {
    if (paused || !event.isPrimary) return;
    const [u,v]=relative(event,toys);
    field.instance?.move(u,v);
    wake();
  }
  let contact=null,lastTap=-1000;
  toys.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'&&event.isPrimary){
      contact={x:event.clientX,y:event.clientY,id:event.pointerId};
    }
    push(event);
  },{passive:true});
  toys.addEventListener('pointermove',event=>{
    if(contact&&Math.hypot(event.clientX-contact.x,event.clientY-contact.y)>12)contact=null;
    push(event);
  },{passive:true});
  toys.addEventListener('pointerup',event=>{
    if(event.pointerType!=='touch')return;
    if(contact?.id===event.pointerId&&Math.hypot(event.clientX-contact.x,event.clientY-contact.y)<=12){
      lastTap=performance.now();
      scatter(...relative(event,toys));
    }
    contact=null;resetPointer();
  },{passive:true});
  toys.addEventListener('pointerleave',resetPointer);
  toys.addEventListener('pointercancel',()=>{contact=null;resetPointer()});
  toys.addEventListener('click',event=>{
    if(performance.now()-lastTap>580)scatter(...relative(event,toys));
  });
  toys.addEventListener('keydown',event=>{
    if (event.key==='Enter'||event.key===' ') {event.preventDefault();scatter()}
  });
  flightView.addEventListener('pointermove',event=>{
    if (paused || event.pointerType==='touch') return;
    const [u,v]=relative(event,flightView);
    hoverX=u*2-1;
    hoverY=v*2-1;
    wake();
  });
  flightView.addEventListener('pointerleave',()=>{hoverX=hoverY=0;wake()});
  function layout() {
    needsMeasure=false;
    radius=parseFloat(getComputedStyle(hero).borderTopLeftRadius)||0;
    if (!root.classList.contains('scrolled')) root.style.setProperty('--menu-width',menuButton.offsetWidth+'px');
    for(const item of stages) item.size();
    lastThread=-1;
  }
  const intersects = (rect,h) => rect.bottom>0 && rect.top<h;
  function headlines(height) {
    for(const section of sections) {
      const r=section.el.getBoundingClientRect();
      section.lines.forEach((line,i)=>{
        const start=.98*height;
        const t=paused?1:smooth(start,height*.54,r.top+i*r.height*.24);
        line.style.transform='translate3d(0,'+(1-t)*114+'%,0)';
      });
    }
  }
  let manualCut=null,cut=.55,previousBench=0,hoverU=0,hoverV=0,lensU=0,lensV=0;
  const inspectCut=()=>{
    manualCut=Number(compare.value)/100;
    specimen.userCut=manualCut;
    wake();
  };
  compare.addEventListener('input',inspectCut);
  compare.addEventListener('pointerdown',inspectCut);
  compare.addEventListener('pointermove',event=>{
    if (paused || event.pointerType==='touch')return;
    const [u,v]=relative(event,specimen);
    hoverU=u*2-1;hoverV=v*2-1;
    wake();
  });
  compare.addEventListener('pointerleave',()=>{hoverU=hoverV=0;wake()});
  function benchFrame(rect,dt){
    const p=paused?.44:pinned(rect,table.offsetHeight);
    if(Math.abs(p-previousBench)>.002&&!compare.matches(':active,:focus-visible'))manualCut=specimen.userCut=null;
    previousBench=p;
    const dest=manualCut??mix(.79,.16,smooth(.02,.96,p));
    cut=(paused||manualCut!==null||p===1||p===0)?dest:damp(cut,dest,16,dt);
    if(manualCut===null)compare.value=Math.round(cut*100);
    compare.setAttribute('aria-valuetext',label(Math.round(100*cut)+'% wireframe','线框占比 '+Math.round(100*cut)+'%'));
    const line=cut*(finish.canvas.printPose?.scan??1);
    specimen.style.setProperty('--cut',100*line+'%');
    if(finish.instance){
      lensU=paused?0:damp(lensU,hoverU,9.5,dt);
      lensV=paused?0:damp(lensV,hoverV,9.5,dt);
      try{
        finish.instance.render(p,paused?0:seconds,line,lensU,lensV,palette[accent]);
        finish.canvas.classList.add('ready');
      }catch(error){finish.fallback(error)}
    }
    return !paused&&(!!finish.instance || Math.abs(cut-dest)>.001);
  }
  function drawPassage(rect,dt,speed) {
    const still=paused || root.classList.contains('still-flight');
    const p=still ? 0 : pinned(rect,flightView.clientHeight);
    const entrance=flightView.gatePose?.progress??1;
    const lettering=smooth(.565,.981,entrance)*(still?1:1-smooth(.02,.137,p));
    const repeat=still ? 0 : smooth(.91,.992,p);
    const portrait=flightView.clientWidth<flightView.clientHeight;
    passageClip=[0,0,0,repeat];
    gate.style.clipPath='none';
    const distance=flightView.clientHeight*(portrait?.162:.197);
    words.forEach((line,i)=>{
      const dir=i?1:-1,trim=100*(1-lettering);
      line.style.clipPath='inset('+(i?trim:0)+'% -20% '+(i?0:trim)+'% -20%)';
      line.style.transform='translateY('+(still?0:dir*(distance+(1-lettering)*.29*innerHeight))+'px)';
    });
    dive.style.translate='0 '+(1-lettering)*innerHeight*.215+'px';
    dive.style.visibility=lettering>.036?'visible':'hidden';
    again.style.opacity='1';
    again.style.visibility=repeat>0?'visible':'hidden';
    again.style.transform='translateY('+(1-repeat)*innerHeight*.338+'px)';
    exitSign.style.opacity='1';
    exitSign.style.visibility=repeat>0?'visible':'hidden';
    exitSign.style.transform='scale('+repeat+') rotate('+(1-repeat)*65+'deg)';
    gate.style.filter=repeat?'brightness('+(1-repeat*.53)+')':'none';
    if (tunnel.instance) {
      x=paused?0:damp(x,hoverX,6,dt);
      y=paused?0:damp(y,hoverY,6,dt);
      const progress=paused?.32:.088*smooth(.247,1,entrance)+.912*range(0,.966,p);
      tunnel.instance.render(progress,seconds,Math.abs(speed),x,y);
      tunnel.canvas.classList.add('ready');
    }
  }

  function frame(now) {
    frameId=0;
    if (blocked() || document.hidden) return;
    if (needsMeasure) layout();
    const elapsed=previous?(now-previous)*.001:0;
    const dt=elapsed>0?Math.min(.065,elapsed):1/60;
    previous=now;
    if (!paused) seconds+=dt;
    if (navigation) {
      const {from,delta,duration,start,ride}=navigation;
      const t=range(0,duration,now-start);
      scrollTo(0,from+delta*(ride?mix(ease(t),t,.46):ease(t)));
      if (t>=1) {navigation=null;window.EpisodeEntry?.ride?.(false)}
    }
    const height=window.EpisodeEntry?.height||innerHeight;
    const velocity=tracker.sample(scrollY,elapsed,height,paused);
    const heroRect=hero.getBoundingClientRect();
    const titleRect=manifesto.getBoundingClientRect();
    const benchRect=bench.getBoundingClientRect();
    const flightRect=flight.getBoundingClientRect();
    const docked=scrollY>Math.max(104,height*.18);
    root.classList.toggle('scrolled',docked);
    let next=Boolean(navigation || velocity);
    if (latestInput && halo.instance && !paused) {
      halo.instance.move(...latestInput);
      latestInput=null;
    }
    if (field.instance && intersects(heroRect,height)) {
      try {
        field.instance.render(dt,paused?0:clamp(scrollY/height),!paused,elapsed);
        if(!toys.classList.contains('ready')){
          toys.classList.add('ready');window.EpisodeEntry?.coverReady?.();primeWave();
        }
        root.classList.remove('still-hero');
        if (!paused) next=true;
      } catch(error) {field.fallback(error)}
    }
    if(!choreography)headlines(height);
    if (tube.instance && intersects(titleRect,height)) {
      const p=paused?1:range(height*.9,-titleRect.height*.47,titleRect.top);
      if (p!==lastThread || halo.instance?.active) {
        tube.instance.render(p,palette[accent]);
        lastThread=p;
      }
    }
    if (intersects(benchRect,height)&&benchFrame(benchRect,dt))next=true;
    if (intersects(flightRect,height)) {
      drawPassage(flightRect,dt,velocity);
      if (tunnel.instance && !paused) next=true;
    }
    if (halo.instance && !paused) {
      try { if (halo.instance.render(dt)) next=true }
      catch (error) {halo.fallback(error);hideInput()}
    }
    if (next) wake();
  }

  window.addEventListener('scroll',wake,{passive:true});
  if(window.EpisodeEntry){
    root.addEventListener('episode:fit',()=>{measure();choreography?.refresh()});
  }else window.addEventListener('resize',measure,{passive:true});
  window.addEventListener('pageshow',measure);
  window.addEventListener('blur',resetPointer);
  document.addEventListener('visibilitychange',()=>{
    previous=0;
    if(document.hidden) {
      navigation=null;
      resetPointer();
    } else wake();
  });
  window.addEventListener('pagehide',event=>{
    if (event.persisted) return;
    observer.disconnect();
    clearTimeout(warmTimer);tiltControl?.dispose();
    choreography?.dispose();
    for(const item of stages) {
      item.version++;
      const instance = item.instance;
      item.instance = null;
      instance?.dispose();
    }
  });
  const resize=new ResizeObserver(measure);
  [hero,manifesto,flightView,menuButton,specimen].forEach(el=>resize.observe(el));
  language((new URLSearchParams(location.search).get('lang')||localValue('language'))!=='en');
  pause(paused);
  choreography=window.createChoreography?.({menu,paused:()=>paused,measure});
  document.fonts.ready.then(()=>{measure();choreography?.refresh()});
})();
