/* One responsive proof, three details from the magazine. Each study owns
   its input, but timing, geometry, artwork and optics come from the site. */
(()=>{
  'use strict';
  const $=(selector,root=document)=>root.querySelector(selector);
  const all=(selector,root=document)=>Array.from(root.querySelectorAll(selector));
  const g=window.gsap,{clamp,smooth,mix,damp,cardTurn}=ScrollMotion;
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const bench=$('.bench'),tabs=all('[role=tab]'),notes=all('[role=tabpanel]');
  const plates=all('.plate'),hints=all('.hint span'),legends=all('.legend');
  const slider=$('#adjust'),cells=$('#cell'),again=$('.repeat');
  const chinese=()=>document.documentElement.lang==='zh-CN';
  const state=[.74,.74,.48];
  let selected=-1,width=0,height=0,frameId=0,last=0,visible=true;
  let swap,run,moved=0,drag=null;
  const visibleStudy=()=>visible&&!document.hidden;
  const schedule=()=>{if(!frameId&&visibleStudy())frameId=requestAnimationFrame(frame)};
  const geometry=$('#sculpture'),ghost=$('.paper-model');
  let model,failed=false,pitch=0,yaw=0,xAim=0,yAim=0;

  // Separate the surface, body and construction lines along the normal
  // of the original solid. No 2D bitmap rotation or substitute glyph.
  function build(){
    if(failed||model)return;
    if(!window.THREE||!geometry.getContext('webgl2',{alpha:true,antialias:true})){
      failed=true;return;
    }
    try{
      const renderer=new THREE.WebGLRenderer({canvas:geometry,alpha:true,antialias:true});
      const camera=new THREE.PerspectiveCamera(29,1,.1,20);
      camera.position.z=5;
      const group=new THREE.Group(),shape=laminaObjects.rotorGeometry();
      const wire=createFinish.material(),metal=createFinish.material(.94);
      wire.uniforms.cut.value=1;
      metal.uniforms.cut.value=0;
      wire.uniforms.ground.value.set('#6aa5ff');
      metal.uniforms.ground.value.set('#233ace');
      const enamel=new THREE.ShaderMaterial({
        uniforms:{space:{value:0}},vertexShader:`
          attribute float cavity;
          varying vec3 normalW,pos;
          varying float shade;
          void main(){
            vec4 p=modelMatrix*vec4(position,1.);
            normalW=normalize(normalMatrix*normal);
            pos=p.xyz;
            shade=cavity;
            gl_Position=projectionMatrix*viewMatrix*p;
          }`,
        fragmentShader:`
          varying vec3 normalW,pos;
          varying float shade;
          uniform float space;
          void main(){
            vec3 n=normalize(normalW);
            vec3 eye=normalize(cameraPosition-pos);
            vec3 r=reflect(-eye,n);
            float facing=max(0.,dot(n,eye));
            float a=pow(1.-facing,3.);
            float sun=.5+.5*dot(n,normalize(vec3(-.42,.88,.43)));
            vec3 color=mix(vec3(.31,.006,.0015),vec3(1.4,.12,.006),pow(sun,1.8));
            float ribbon=1.-smoothstep(.06,.13,abs(r.y+.2*r.x-.33));
            float panel=1.-smoothstep(.12,.17,abs(r.x+.67));
            float highlight=ribbon*.42+panel*.67;
            color+=vec3(1.,.81,.62)*(.092*highlight+highlight*a);
            color+=vec3(.53,.68,1.)*a*.36;
            color*=shade*(.48+.52*smoothstep(.0,.38,space));
            gl_FragColor=vec4(color,1.);
            #include <colorspace_fragment>
          }`
      });
      const parts=[wire,enamel,metal].map(mat=>{
        const o=new THREE.Mesh(shape,mat);group.add(o);return o;
      });
      wire.uniforms.depth.value=.2;
      parts[1].scale.z=.6;
      metal.uniforms.depth.value=.2;
      const outline=[],attr=shape.attributes.position;
      for(let i=0;i<attr.count;i++){
        if(attr.getZ(i)>0&&shape.attributes.course.getX(i)===0){
          outline.push(attr.getX(i),attr.getY(i));
        }
      }
      model={renderer,camera,group,shape,parts,wire,enamel,metal,outline};
      sizeModel();
    }catch{failed=true;ghost.hidden=false}
  }
  function sizeModel(){
    if(!model||!width||!height)return;
    const {renderer,wire,metal,camera}=model;
    const d=Math.min(2,devicePixelRatio,Math.sqrt(1770000/(width*height)));
    renderer.setSize(Math.round(width*d),Math.round(height*d),false);
    camera.aspect=width/height;camera.updateProjectionMatrix();
    metal.uniforms.width.value=wire.uniforms.width.value=geometry.width;
  }
  // Fit the projected outer loop, including both tips of the slash. Bound
  // the lens shift too, so the object can still move as the pointer moves.
  function frameModel(z){
    const {group,camera,outline}=model;
    group.updateMatrix();
    const m=group.matrix.elements;
    let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
    const lens=1/Math.tan(camera.fov*Math.PI/360);
    for(let side=-1;side<=1;side+=2){
      const depth=z*side;
      for(let i=0;i<outline.length;i+=2){
        const x=outline[i],y=outline[i+1];
        const q=lens/(camera.position.z-(m[2]*x+m[6]*y+m[10]*depth));
        const u=q*(m[0]*x+m[4]*y+m[8]*depth)/camera.aspect;
        const v=q*(m[1]*x+m[5]*y+m[9]*depth);
        left=Math.min(left,u);right=Math.max(right,u);
        top=Math.max(top,v);bottom=Math.min(bottom,v);
      }
    }
    const fit=Math.min(1,1.76/(right-left),1.51/(top-bottom));
    camera.zoom=fit;camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=fit*(left+right)*.5;
    camera.projectionMatrix.elements[9]=fit*(top+bottom)*.5-.017;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function renderModel(){
    const p=state[0];
    if(!model)build();
    if(!model){plates[0].style.setProperty('--spread',p);return}
    const {group,renderer,camera,parts,enamel,metal}=model;
    const gap=.1416+.87*p;
    parts[0].position.z=-gap;
    parts[2].position.z=gap;
    enamel.uniforms.space.value=p;
    metal.uniforms.light.value=mix(-1,1,p)+yaw*.66;
    group.rotation.set(-.22-.36*p+pitch*.23,.13+.73*p+yaw*.31,-.09-.126*p+pitch*.09);
    group.scale.setScalar(Math.min(1,camera.aspect*1.04)*(1.134-.255*p));
    frameModel(gap+.0354);
    renderer.render(group,camera);ghost.hidden=true;
  }
  function dropModel(){
    if(!model)return;
    model.parts.forEach(o=>o.material.dispose());
    model.shape.dispose();model.renderer.dispose();
    model=null;ghost.hidden=false;
  }
  geometry.addEventListener('webglcontextlost',e=>{e.preventDefault();dropModel();failed=true});
  geometry.addEventListener('webglcontextrestored',()=>{failed=false;schedule()});

  // Letterpress artwork is also the input texture. Sampling this canvas
  // lets the ink itself bend and split under the moving water.
  const print=$('#type-print'),wave=$('#wave-print'),ctx=print.getContext('2d');
  let engine,fallback=false,brush=null,lastStroke,disturbed=null;
  const cleanInk=document.createElement('canvas');
  function printSheet(){
    if(!width||!height)return;
    const d=Math.min(2,devicePixelRatio,Math.sqrt(2073600/(width*height)));
    print.width=Math.round(width*d);print.height=Math.round(height*d);
    ctx.setTransform(print.width/width,0,0,print.height/height,0,0);
    const w=width,h=height,unit=Math.min(w,h);
    ctx.fillStyle='#fff2da';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#ff501f';ctx.beginPath();ctx.arc(w*.704,.385*h,.213*unit,0,Math.PI*2);ctx.fill();
    ctx.lineWidth=Math.max(.74,unit*.0022);ctx.strokeStyle='#173add';
    for(let i=0;i<65;i++){
      const t=i/64;ctx.beginPath();
      ctx.moveTo(-.03*w,h*(.22+.28*t));
      ctx.bezierCurveTo(.3*w,h*(.16-.29*t),.52*w,h*(.82+.28*t),1.12*w,h*(.26+.47*t));
      ctx.stroke();
    }
    ctx.save();
    const font=unit*.31;
    ctx.fillStyle='#111526';ctx.translate(w*.492,h*.535);ctx.rotate(-.115);
    ctx.font='675 '+font+'px "Instrument Sans",sans-serif';
    ctx.letterSpacing=(-.074*font)+'px';
    ctx.textBaseline='middle';ctx.textAlign='center';
    const glyph='Episode';
    const stretch=Math.min(.88*w/ctx.measureText(glyph).width,1.62);
    ctx.scale(stretch,1.145);ctx.fillText(glyph,0,0);ctx.restore();
    if(engine)engine.resize(width,height);
    else if(fallback){
      cleanInk.width=print.width;cleanInk.height=print.height;
      cleanInk.getContext('2d').drawImage(print,0,0);
    }
  }
  function water(){
    if(!engine&&!fallback){
      try{engine=window.createWake?.(wave,(c,w,h)=>c.drawImage(print,0,0,w,h))}catch{}
      fallback=!engine;
    }
    printSheet();
  }
  function moveOverInk(x,y,ms){
    const gain=.27+1.53*state[1];
    if(engine){engine.move(x,y,ms,gain);return}
    if(lastStroke){
      const dt=ms-lastStroke.ms;
      const v=Math.hypot(x-lastStroke.x,y-lastStroke.y)/Math.max(dt,2);
      if(dt<220&&v>.07)disturbed={x,y,force:Math.min(v*.6,1)*gain,start:performance.now()};
    }
    lastStroke={x,y,ms};
  }
  function releaseWater(clean=false){
    engine?.leave(clean);lastStroke=brush=null;
    if(clean&&disturbed){disturbed=null;printSheet()}
  }
  // A local strip displacement keeps the print interactive on 2D-only devices.
  function dryRipple(now){
    const hit=disturbed;if(!hit)return false;
    const p=clamp((now-hit.start)/990),r=Math.min(width,height)*(.08+.28*p);
    if(p>=1){
      printSheet();disturbed=null;return false;
    }
    const d=print.height/height;
    ctx.drawImage(cleanInk,0,0,width,height);
    ctx.save();ctx.beginPath();ctx.arc(hit.x,hit.y,r,0,Math.PI*2);ctx.clip();
    for(let n=-r;n<r;n+=2){
      const y=hit.y+n;
      const offset=hit.force*10*Math.sin(n*.153-p*13)*(1-p)*Math.pow(1-Math.abs(n/r),2);
      ctx.drawImage(cleanInk,0,y*d,print.width,2*d,offset,y,width,2);
    }
    ctx.restore();return true;
  }
  wave.addEventListener('webglcontextlost',e=>{
    e.preventDefault();engine?.dispose();engine=null;fallback=true;printSheet();
  });
  wave.addEventListener('webglcontextrestored',()=>{
    fallback=false;disturbed=null;if(selected===1)water();
  });

  const card=$('.flip'),sheet=$('.sheet'),ace=$('.ace'),crest=$('.crest');
  ace.innerHTML=EpisodeCards.print(3,'A');
  function turn(){
    const p=state[2],{t,u,yaw,pitch,exchange}=cardTurn(p);
    const change=smooth(.21,.78,p),edge=132-163*change;
    sheet.style.clipPath='polygon(0 '+(edge-16)+'%, 100% '+(edge+16)+'%, 100% 100%, 0 100%)';
    card.style.transform='translate3d('+(mix(-23,21,smooth(.0,1,p)))+'%,'+
      (5*Math.cos(p*Math.PI*2))+'%,0) rotate('+(mix(-12,-8,t)+15*u)+'deg) rotateX('+pitch+'deg) rotateY('+yaw+'deg) scale('+
      (.965+.136*Math.sin(p*Math.PI))+')';
    card.style.setProperty('--shine',(99-98*smooth(.23,.77,p))+'%');
    ace.hidden=exchange;crest.hidden=!exchange;
  }


  // A velocity-dependent crest behind a native range, after React Bits'
  // WakeSlider. The thumb always reports the actual position, even at rest.
  const teeth=$('.teeth');
  let bars=[],follow=0,velocity=0,previous=0;
  function sizeRuler(){
    const count=5*clamp(Math.round(teeth.clientWidth/40),5,19)+1;
    if(bars.length===count)return;
    bars=Array.from({length:count},()=>document.createElement('i'));
    teeth.replaceChildren(...bars);
  }
  function calibrate(dt){
    const target=state[selected];
    if(reduce.matches){follow=previous=target;velocity=0}
    else{
      follow=damp(follow,target,23,dt);
      velocity=damp(velocity,(follow-previous)/dt,22,dt);previous=follow;
    }
    const direction=velocity<0?-1:1,amp=smooth(.014,1.27,Math.abs(velocity));
    for(let i=0;i<bars.length;i++){
      const x=i/(bars.length-1),behind=(follow-x)*direction;
      const crest=1-smooth(.0,(behind>0?.165:.072)*(amp+.46),Math.abs(behind));
      bars[i].classList.toggle('struck',x<=target);
      bars[i].style.transform='scaleY('+(1+amp*crest*1.33).toFixed(3)+')';
    }
    return amp>0||Math.abs(follow-target)>.0005;
  }
  function labelling(){
    const cn=chinese(),n=selected;
    slider.setAttribute('aria-label',(cn?['标志拆开程度','水纹力度','纸牌转场进度']:['Layer separation','Ripple strength','Card turn'])[n]);
    slider.setAttribute('aria-valuetext',Math.round(state[n]*100)+'%');
  }
  function frame(now){
    frameId=0;
    if(!visibleStudy()||selected<0)return;
    const dt=last?clamp((now-last)/1000,.002,.061):1/60;
    last=now;
    let active=false;
    if(selected===0){
      const rate=reduce.matches?Infinity:12;
      yaw=damp(yaw,xAim,rate,dt);pitch=damp(pitch,yAim,rate,dt);
      renderModel();
      active=Math.abs(xAim-yaw)+Math.abs(yAim-pitch)>.001;
    }else if(selected===1){
      if(brush){moveOverInk(...brush);brush=null}
      active=engine?engine.render(dt):dryRipple(now);
    }else turn();
    if(calibrate(dt)||active)schedule();else last=0;
  }
  function change(value){
    state[selected]=clamp(value);
    slider.value=String(Math.round(100*state[selected]));
    labelling();schedule();
  }
  function stop(){
    run?.kill();run=null;
    if(selected===1)releaseWater();
  }
  function stroke(){
    if(selected!==1||!visibleStudy())return;
    stop();
    const pen={x:0};
    const duration=reduce.matches?.27:.79;
    run=g.to(pen,{x:1,duration,ease:'power1.inOut',onUpdate:()=>{
      const t=pen.x;
      brush=[(.08+.84*t)*width,(.53+.092*Math.sin(6.28*t))*height,performance.now()];
      schedule();
    }});
  }
  function replay(first=false){
    stop();
    if(selected===1){stroke();return}
    const cardStudy=selected===2,current={v:first?0:state[selected]};
    run=g.timeline({onUpdate:()=>change(current.v)});
    if(first)change(current.v);
    if(!first&&current.v>.001){
      run.to(current,{v:0,duration:reduce.matches?.21:.54,ease:'power2.inOut'});
    }
    if(cardStudy){
      run.to(current,{v:.48,duration:reduce.matches?.5:1.18,ease:'sine.inOut'},'+=.18')
        .to(current,{v:1,duration:reduce.matches?.5:1.24,ease:'sine.inOut'},'+=.36');
    }else{
      run.to(current,{v:.79,duration:reduce.matches?.3:1.22,ease:'power3.inOut'},first?.11:'+=.137');
    }
  }
  function size(){
    const w=bench.clientWidth,h=bench.clientHeight;
    if(!w||!h)return;
    sizeRuler();
    if(width!==w||height!==h){
      width=w;height=h;
      sizeModel();
      if(selected===1){releaseWater(true);printSheet()}
    }
    schedule();
  }
  function choose(idx,record=false,focus=false){
    const n=(idx+tabs.length)%tabs.length;
    if(n===selected)return;
    const old=selected,tab=tabs[n],key=tab.dataset.key;
    const first=old===-1,animate=!first&&!reduce.matches&&visibleStudy();
    stop();swap?.progress(1);swap?.kill();swap=null;
    if(drag&&bench.hasPointerCapture(drag.id))bench.releasePointerCapture(drag.id);
    drag=null;xAim=yAim=yaw=pitch=0;
    if(old===1)releaseWater(true);
    selected=n;
    if(record){
      try{history.replaceState(null,'','#'+key)}catch{}
    }
    tabs.forEach((b,i)=>{
      const on=i===n;
      b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;
      plates[i].hidden=!on&&!(animate&&i===old);
      notes[i].hidden=hints[i].hidden=!on;
      for(const legend of legends)legend.children[i].hidden=!on;
    });
    bench.dataset.study=key;
    cells.textContent='0'+(n+1);
    follow=previous=state[n];velocity=0;
    size();
    if(n===1)water();
    if(n===2)turn();
    change(state[n]);
    if(focus)tab.focus({preventScroll:true});
    const next=plates[n];
    if(animate){
      const forwards=old<n;
      next.style.zIndex='2';
      const edge={p:0};
      const reveal=()=>{
        const x=mix(-12,115,edge.p);
        const left=forwards?0:100,right=forwards?x:100-x;
        const lean=(forwards?1:-1)*(12-4*edge.p);
        next.style.clipPath='polygon('+left+'% 0,'+(right+lean)+'% 0,'+(right-lean)+'% 100%,'+left+'% 100%)';
      };
      reveal();
      swap=g.timeline({onComplete:()=>{
        next.style.clipPath=next.style.zIndex='';
        plates[old].hidden=true;
      }}).to(edge,{p:1,duration:.62,ease:'power3.inOut',onUpdate:reveal})
        .fromTo(notes[n].children,{y:13,clipPath:'inset(0 -5% 100% -5%)'},
          {y:0,clipPath:'inset(-6% -5% -6% -5%)',duration:.45,ease:'power2.out',stagger:.072,clearProps:'clipPath,transform'},.07);
    }
    if(!reduce.matches&&visibleStudy()&&!tab.hasAttribute('data-visited')){
      tab.setAttribute('data-visited','');
      replay(true);
    }
  }
  const locate=()=>Math.max(0,tabs.findIndex(b=>b.dataset.key===location.hash.slice(1)));
  tabs.forEach((b,i)=>b.addEventListener('click',()=>choose(i,true)));
  $('.contents').addEventListener('keydown',e=>{
    const jump={ArrowRight:selected+1,ArrowLeft:selected-1,ArrowDown:selected+1,ArrowUp:selected-1,Home:0,End:tabs.length-1};
    if(!(e.key in jump))return;
    e.preventDefault();choose(jump[e.key],true,true);
  });
  again.addEventListener('click',()=>replay());
  slider.addEventListener('pointerdown',stop);
  slider.addEventListener('input',()=>{
    stop();change(Number(slider.value)/100);
  });
  slider.addEventListener('change',()=>{if(selected===1&&!reduce.matches)stroke()});
  slider.addEventListener('keydown',e=>{if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(e.key))stop()});
  $('#language').addEventListener('click',()=>{labelling();size()});
  addEventListener('hashchange',()=>choose(locate()));


  function touch(e){
    if(!e.isPrimary||e.target.closest('button'))return;
    const r=bench.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    if(selected===1){
      if(reduce.matches&&!drag)return;
      if(run)stop();
      brush=[x,y,e.timeStamp];
    }else{
      if(drag&&drag.id===e.pointerId){
        const dx=x-drag.x;
        moved=Math.max(moved,Math.abs(dx));
        change(drag.start+dx/(.74*r.width));
      }
      if(!reduce.matches&&selected===0){
        xAim=clamp(2*x/r.width-1,-1,1);yAim=clamp(2*y/r.height-1,-1,1);
      }
    }
    schedule();
  }
  function release(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(bench.hasPointerCapture(e.pointerId))bench.releasePointerCapture(e.pointerId);
    if(e.type==='pointerup'&&moved<4&&selected!==1){
      const target=state[selected]<.47?1:0;
      if(reduce.matches)change(target);
      else{
        const slide={p:state[selected]};
        run=g.to(slide,{p:target,duration:selected===2?1.66:.73,ease:'power2.inOut',onUpdate:()=>change(slide.p)});
      }
    }
    drag=null;
    if(e.pointerType!=='mouse'){xAim=yAim=0;releaseWater();schedule()}
  }
  bench.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
    stop();
    bench.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX-bench.getBoundingClientRect().left,start:state[selected]};
    moved=0;touch(e);
  });
  bench.addEventListener('pointermove',touch);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])bench.addEventListener(type,release);
  bench.addEventListener('pointerleave',()=>{
    if(drag)return;
    xAim=yAim=0;
    if(selected===1&&!run?.isActive())releaseWater();
    schedule();
  });
  function pause(){
    stop();releaseWater(true);cancelAnimationFrame(frameId);
    last=frameId=0;xAim=yAim=0;
  }
  const visibility=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)schedule();else pause();
  });
  const measure=new ResizeObserver(size);
  reduce.addEventListener('change',()=>{
    pause();swap?.progress(1);yaw=pitch=0;schedule();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else schedule()});
  addEventListener('pagehide',e=>{
    pause();
    if(e.persisted)return;
    visibility.disconnect();measure.disconnect();dropModel();engine?.dispose();engine=null;
  });
  addEventListener('pageshow',size);
  choose(locate());measure.observe(bench);measure.observe(teeth);visibility.observe(bench);
  document.fonts?.ready.then(()=>{if(selected===1)printSheet();size()});
})();
