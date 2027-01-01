/* One source of truth for the Flex viewer, transport, field and still image.
   Only the recorded clock controls playback. Camera damping is independent. */
(() => {
  'use strict';
  const data=window.episodeTrack,run=window.episodeRun,series=run.poses;
  if(!data?.length)return;
  const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const canvas=$('#trace-map'),box=$('.circuit'),area=$('.replay'),dialog=$('#inspection'),expand=$('#expand');
  const slider=$('#route-seek'),play=$('#route-play'),output=$('#run-time'),stamp=$('.phase-read');
  const views=all('[data-view]'),marks=all('[data-stop]'),lift=$('#lift'),claw=$('#grip'),caption=$('#route-caption');
  const html=document.documentElement,cn=()=>html.lang==='zh-CN',still=()=>html.classList.contains('paused');
  const {clamp,damp,mix}=ScrollMotion;
  const end=data.at(-1)[0],stops=data.filter(p=>p[4].length===1);
  const defaults={robot:[44,23],arena:[210,40],follow:[167,44]};
  let point=0,mode='arena',playing=false,visible=false,fetched=false,closed=false,disposed=false;
  let automatic=!still(),inView=false,started=0,limit=end,basePoint=0;
  let replayTimer=0;
  const pinCount=$('#pin-total'),cupCount=$('#cup-total');
  const trace=['xy','yaw','arm','mark','at'].map(name=>$('#code-'+name));
  let codeTick=-1,codeEvent=-1;
  function readCode(a,t){
    // Refresh telemetry at 12.5 Hz. Markers change only on a logged event.
    const tick=Math.floor(t/8);
    if(codeTick!==tick||t===end||!playing){
      codeTick=tick;
      const pose=[Math.round(a.x*1000)+', '+Math.round(a.y*1000),
        (Math.round(a.heading)+360)%360+'°',Math.round(a.lift)+'°'];
      pose.forEach((v,i)=>{if(trace[i].textContent!==v)trace[i].textContent=v});
    }
    if(a.mark===codeEvent)return;
    codeEvent=a.mark;
    trace[3].textContent='"'+episodeDrive.marks[a.mark]+'"';
    trace[4].textContent=(data[a.mark][0]/100).toFixed(2)+' s';
    if(!still())window.gsap?.fromTo(trace[3],{opacity:.45},{opacity:1,overwrite:true,duration:.28,ease:'power2.out'});
  }
  let angle=210,pitch=40,zoom=1,yaw=210,up=40,scale=1,grip=.17;
  let model,raf=0,last=0,drag=null,manual=false,prevIdle=still();
  const slot=document.createElement('div');
  slot.className='replay-space';slot.setAttribute('aria-hidden','true');
  function blocked(){return document.hidden||!!$('#menu[open],#imprint[open]')||disposed}
  function wake(){
    if(!raf&&!blocked()&&(visible||dialog.open))raf=requestAnimationFrame(frame);
  }
  const sample=run.sample;
  function cancelLoop(){clearTimeout(replayTimer);replayTimer=0}
  function playAt(t,go,stop=end){
    cancelLoop();
    point=basePoint=clamp(t,0,end);playing=go;limit=stop;
    started=performance.now();last=0;buttonLabels();wake();
  }
  function tryAuto(){
    if(!automatic||blocked()||still()||!inView||canvas.approach<.88||!['live','still'].includes(area.dataset.engine))return;
    automatic=false;
    playAt(point>=end?0:point,true);
  }
  function buttonLabels(){
    const zh=cn();
    play.lastElementChild.textContent=zh?(playing?'暂停':point===end?'回放':'播放'):playing?'Pause':point===end?'Replay':'Play';
    play.dataset.playing=String(playing);
    play.setAttribute('aria-pressed',String(playing));
    claw.textContent=zh?(closed?'张开夹爪':'合拢夹爪'):(closed?'Open claw':'Close claw');
    expand.setAttribute('aria-expanded',String(dialog.open));
    expand.setAttribute('aria-label',dialog.open?(zh?'收起':'Close expanded view'):(zh?'放大查看':'Expand 3D view'));
    const solo=mode==='robot',poster=area.dataset.engine==='still';
    caption.textContent=solo?(poster?(zh?'Flex 模型静帧 · 点回放查看实测路径。':'Flex still · Replay the measured route on the field.'):
      zh?'拖动旋转 Flex，试试升降和抓取。点回放，跟着它跑完全程。':'Drag to turn Flex. Try the lift and claw, or replay the run.')
      :poster?(zh?'原速路线 · 使用场地静帧，标出机器人的实时位置。':'Real-time path on a still of the field.')
      :zh?'原速回放 · 按 72 个实测位置和比赛程序还原。点下方色块，重看四次翻色。':'Real time · Reconstructed from 72 positions and the robot program. Select a toggle to replay it.';
    for(const el of views)el.setAttribute('aria-pressed',String(el.dataset.view===mode));
    area.dataset.scene=mode;
  }
  function readTime(a){
    const t=Math.round(point);
    readCode(a,t);
    slider.value=t;slider.style.setProperty('--time',t*100/end+'%');
    const clock=(t/100).toFixed(2)+' s';
    output.value=clock;slider.setAttribute('aria-valuetext',clock);
    const lastSwitch=stops.findLastIndex(r=>r[0]<=t);
    const labels=cn()?['左侧翻红','下方翻红','右侧翻蓝','上方翻蓝']:['Left · red','Bottom · red','Right · blue','Top · blue'];
    const total=run.tally(point);
    if(+pinCount.textContent!==total.pins)pinCount.textContent=total.pins;
    if(+cupCount.textContent!==total.cups)cupCount.textContent=total.cups;
    run.drums(point).forEach(({colour},i)=>{
      if(marks[i].dataset.color!==colour)marks[i].dataset.color=colour;
      const marker=marks[i].querySelector('b');
      if(marker.textContent!==colour)marker.textContent=colour;
      if(marks[i].getAttribute('aria-label')!==labels[i])marks[i].setAttribute('aria-label',labels[i]);
    });
    const active=lastSwitch>=0&&t-stops[lastSwitch][0]<90?lastSwitch:-1;
    const label=mode==='robot'?(area.dataset.engine==='loading'?(cn()?'正在载入模型…':'Loading Flex…'):''):
      active>=0?labels[active]:cn()?({grip:'抓取',place:'放置',start:'出发',park:'中场停车'})[a.action]||'行进中':
      ({grip:'Grip',place:'Place',start:'Start',park:'Parked'})[a.action]||'In motion';
    if(stamp.textContent!==label)stamp.textContent=label;
    for(const [i,b] of marks.entries())if(b.getAttribute('aria-current')!==String(i===active))b.setAttribute('aria-current',String(i===active));
  }
  function view(next,instant=false){
    automatic=false;
    cancelLoop();
    if(next==='follow'&&area.dataset.engine==='still')next='arena';
    const changed=mode!==next;
    mode=next;manual=true;
    if(mode==='robot')playing=false;
    [yaw,up]=defaults[mode];scale=1;
    if(changed||instant||still()){angle=yaw;pitch=up;zoom=1}
    buttonLabels();last=0;wake();
    if(changed&&!still()&&window.gsap){
      gsap.fromTo(box,{opacity:.54,scale:.974},{opacity:1,scale:1,duration:.34,ease:'power3.out',overwrite:true,clearProps:'opacity,transform'});
    }
  }
  function seek(t,go=false){
    automatic=false;
    if(mode==='robot')view('arena');
    playAt(t,go);
  }
  function magnify(direction){
    manual=true;scale=clamp(scale*direction,.76,2.15);wake();
  }
  play.addEventListener('click',()=>seek(point>=end?0:point,!playing));
  slider.addEventListener('input',()=>seek(+slider.value));
  marks.forEach((b,i)=>b.addEventListener('click',()=>{
    const [,from,to]=run.switches[i];
    if(still()){seek(to);return}
    const resume=playing;
    automatic=false;
    if(mode==='robot')view('arena');
    playAt(from-63,true,resume?end:to+43);
  }));
  views.forEach(b=>b.addEventListener('click',()=>view(b.dataset.view)));
  lift.addEventListener('input',()=>{manual=true;lift.style.setProperty('--lift',lift.value/20+'%');wake()});
  claw.addEventListener('click',()=>{closed=!closed;buttonLabels();wake()});
  all('[data-lens]').forEach(b=>b.addEventListener('click',()=>b.dataset.lens==='home'?view(mode):magnify(b.dataset.lens==='in'?1.18:1/1.18)));
  canvas.addEventListener('pointerdown',e=>{
    if(!model||e.button!==0||!e.isPrimary)return;
    manual=true;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,up};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const gain=220/Math.max(240,canvas.clientWidth);
    yaw=drag.yaw+(e.clientX-drag.x)*gain;
    up=clamp(drag.up+(e.clientY-drag.y)*gain*.76,mode==='arena'?29:5,87);
    wake();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{drag=null});
  canvas.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const step=e.shiftKey?3:12;
    switch(e.key){
      case 'ArrowLeft':yaw-=step;break;
      case 'ArrowRight':yaw+=step;break;
      case 'ArrowUp':up=Math.min(87,up+step);break;
      case 'ArrowDown':up=Math.max(mode==='arena'?29:5,up-step);break;
      case '+':case '=':magnify(1.18);break;
      case '-':magnify(1/1.18);break;
      case 'Home':view(mode);break;
      default:return;
    }
    manual=true;e.preventDefault();wake();
  });
  expand.addEventListener('click',()=>{
    if(dialog.open){dialog.close();return}
    slot.style.height=area.offsetHeight+'px';
    area.before(slot);dialog.append(area);dialog.showModal();
    expand.focus({preventScroll:true});buttonLabels();wake();
  });
  dialog.addEventListener('close',()=>{
    slot.replaceWith(area);buttonLabels();expand.focus({preventScroll:true});wake();
    window.dispatchEvent(new Event('resize'));
  });
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  // Orthographic-looking top image exported by the same PerspectiveCamera
  // at (almost) 90 degrees. The fallback remains a functional route player.
  const px=450/(Math.tan(16*Math.PI/180)*(7.10+.05-.009));
  const project=(x,y)=>[510+px*x,450-px*y];
  const points=series.map(d=>project(d[1]/1000,d[2]/1000));
  const path=$('#still-route polyline'),dot=$('#still-route circle');
  function drawPoster(p){
    const xy=project(p.x,p.y);
    path.setAttribute('points',points.slice(0,p.index+1).concat([xy]).join(' '));
    dot.setAttribute('cx',xy[0]);dot.setAttribute('cy',xy[1]);
  }
  function fallback(){
    area.dataset.engine='still';canvas.tabIndex=-1;
    if(mode==='follow')mode='arena';
    if(model){model.dispose();model=null}
    buttonLabels();wake();tryAuto();
  }
  function frame(now){
    raf=0;
    if(blocked()||(!visible&&!dialog.open))return;
    const dt=last?Math.min(.125,(now-last)/1000):0;last=now;
    if(playing){
      point=Math.min(limit,basePoint+Math.max(0,now-started)*.1);
      if(point>=limit){
        playing=false;buttonLabels();
        // Leave enough time to read the finished board. A paused, scrubbed
        // or backgrounded view must never kick itself back into motion.
        if(limit===end&&!still())replayTimer=setTimeout(()=>{
          replayTimer=0;
          if(!blocked()&&(inView||dialog.open)&&!still()&&mode!=='robot'&&point>=end)playAt(0,true);
        },2450);
      }
    }
    const p=sample(point);
    readTime(p);
    if(!model){
      if(mode!=='robot')drawPoster(p);
      if(playing)wake();
      return;
    }
    const rate=drag?32:14,goal=closed?.96:.17;
    const ease=(a,b)=>still()||Math.abs(a-b)<.0002?b:damp(a,b,rate,dt);
    angle=ease(angle,yaw);pitch=ease(pitch,up);zoom=ease(zoom,scale);grip=ease(grip,goal);
    const value=mode==='robot'?Number(lift.value):p.lift;
    try{
      model.draw({mode,angle,pitch,zoom,sample:p,time:point,lift:value,grip:mode==='robot'?grip:p.grip});
      if(area.dataset.engine!=='live'){
        area.dataset.engine='live';canvas.tabIndex=0;
        buttonLabels();readTime(p);tryAuto();
      }
    }catch(error){console.warn('Flex rendering unavailable',error.message);fallback();return}
    if(playing||angle!==yaw||pitch!==up||zoom!==scale||grip!==goal)wake();
  }
  async function load(){
    if(fetched||disposed)return;
    fetched=true;area.dataset.engine='loading';
    try{
      const rig=await window.makeFlex(canvas,series);
      if(disposed){rig?.dispose();return}
      if(!rig)return fallback();
      model=rig;area.dataset.parts=String(rig.parts);wake();
    }catch(error){console.warn('Using Flex stills.',error.message||'3D file unavailable');fallback()}
  }
  // The reverse side of the pass looks through the same camera as the
  // viewer. Loading can start early, the run clock waits for a clear view.
  canvas.approach=1;
  canvas.frameField=(value,prepare)=>{
    if(prepare&&!fetched)load();
    if(canvas.approach===value)return;
    canvas.approach=value;
    if(value>=.88)tryAuto();
    wake();
  };
  function onScroll(){
    if(!visible||manual||still()||mode!=='robot'||dialog.open)return;
    const b=box.getBoundingClientRect();
    yaw=44+clamp((b.top+b.height/2-innerHeight*.5)/innerHeight,-.56,.64)*48;
    wake();
  }
  const boot=window.EpisodeEntry;
  const near=new IntersectionObserver(([e])=>{if(e.isIntersecting){near.disconnect();load()}},
    {rootMargin:boot?'115% 0px':'38% 0px'});
  // Allow a slow network to finish while the cover is already playable.
  // Preparation never starts the timed run until the field enters view.
  if(boot?.model&&!still()){
    boot.model.then(bytes=>{
      if(!bytes||disposed||document.hidden||still())return;
      const prime=()=>{if(!disposed&&!document.hidden&&!still())load()};
      if(window.requestIdleCallback)requestIdleCallback(prime,{timeout:1800});
      else setTimeout(prime,600);
    });
  }
  const watch=new IntersectionObserver(([e])=>{
    visible=e.isIntersecting;last=0;
    inView=visible&&e.intersectionRatio>=.52;
    if(!visible&&!dialog.open){
      cancelLoop();
      if(playing||point>=end)automatic=!still()&&mode!=='robot';
      playing=false;buttonLabels();return
    }
    tryAuto();onScroll();wake();
  },{threshold:[0,.52,.85]});
  const changes=new MutationObserver(()=>{
    if(still()&&!prevIdle){playing=false;automatic=false;cancelLoop()}
    if(blocked()&&playing){playing=false;automatic=!still()}
    if(!still()&&prevIdle&&point===0&&mode!=='robot')automatic=true;
    tryAuto();
    prevIdle=still();buttonLabels();wake();
  });
  changes.observe(html,{attributeFilter:['lang','class']});
  for(const d of all('dialog'))changes.observe(d,{attributeFilter:['open']});
  const resize=new ResizeObserver(wake);
  resize.observe(canvas);buttonLabels();readTime(sample(0));near.observe(box);watch.observe(box);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
  document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){if(playing)automatic=!still();playing=false;buttonLabels()}else{tryAuto();wake()}});
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    disposed=true;cancelLoop();cancelAnimationFrame(raf);model?.dispose();
    near.disconnect();watch.disconnect();changes.disconnect();resize.disconnect();
  });
})();
