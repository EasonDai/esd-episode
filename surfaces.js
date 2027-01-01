/* The pointer field continues underneath printed objects. Occlusion happens
   only at composition, along the visible outline of each foreground object. */
(()=>{
  'use strict';
  const all=(selector,host=document)=>Array.from(host.querySelectorAll(selector));
  const visible=(r,w,h)=>r.width>0&&r.height>0&&r.bottom>0&&r.top<h&&r.right>0&&r.left<w;
  const $=s=>document.querySelector(s);
  function weight(event){
    const el=event.target;
    if(!el?.closest||el.closest('dialog,[data-dry]'))return 0;
    // A pointer crossing an image still has a velocity on the far side.
    if(el.closest('.capture,.play-work img'))return .32;
    if(el.closest('.replay input,.proof input,.views button,.row-answers button'))return .35;
    if(el.closest('.specimen'))return event.buttons?.21:.76;
    if(el.closest('.circuit'))return event.buttons?.29:.86;
    if(el.closest('header,.controls,button,a,.description')&&!el.closest('.pass,.school-plate,.robot'))return .57;
    if(el.closest('#work,#vex,#magic'))return .86;
    if(el.closest('.lockup,.playground,.flight-view'))return 1;
    return .96;
  }
  function stock(ctx,r,color){
    ctx.clearRect(r.left,r.top,r.width,r.height);
    ctx.globalAlpha=.5;
    ctx.fillStyle=color;
    ctx.fillRect(r.left,r.top,r.width,r.height);
    ctx.globalAlpha=1;
  }
  // Round off the light just outside the printed edge. No blur/filter on
  // the entire screen and no per-frame image reads on the CPU.
  function shield(ctx,path,feather){
    ctx.save();ctx.globalCompositeOperation='destination-out';
    ctx.fillStyle=ctx.strokeStyle='#000';ctx.lineJoin='round';
    if(feather){
      ctx.globalAlpha=.13;ctx.lineWidth=feather*1.9;ctx.stroke(path);
      ctx.globalAlpha=.24;ctx.lineWidth=feather*1.12;ctx.stroke(path);
      ctx.globalAlpha=.39;ctx.lineWidth=feather*.52;ctx.stroke(path);
    }
    ctx.globalAlpha=1;ctx.fill(path);ctx.restore();
  }
  function round(ctx,r,radius,feather=4){
    const p=new Path2D();p.roundRect(r.left,r.top,r.width,r.height,radius);
    shield(ctx,p,feather);
  }
  function printOutline(ctx,el,r){
    const css=getComputedStyle(el);
    const radius=parseFloat(css.borderTopLeftRadius)||0;
    const feather=Math.min(16,r.width*.065);
    if(css.transform==='none'){round(ctx,r,radius,feather);return}
    // A hovering thumbnail rotates about its inner left edge. A transformed
    // rectangle's centre still projects to the centre of its bounding box.
    const m=new DOMMatrixReadOnly(css.transform);
    const w=parseFloat(css.width),h=parseFloat(css.height);
    if(!m.is2D||!w||!h){round(ctx,r,radius,feather);return}
    const scale=r.width/(Math.abs(m.a)*w+Math.abs(m.c)*h);
    ctx.save();
    ctx.translate(r.left+r.width*.5,r.top+r.height*.5);
    ctx.scale(scale,scale);ctx.transform(m.a,m.b,m.c,m.d,0,0);
    round(ctx,{left:-w*.5,top:-h*.5,width:w,height:h},radius,feather);
    ctx.restore();
  }
  const projected=new WeakMap();
  // A perspective transform cannot be recovered from an axis-aligned
  // bounding box. These zero-size points inherit the actual CSS projection.
  function corners(el){
    if(!el)return null;
    if(projected.has(el))return projected.get(el);
    const points=[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>{
      const a=document.createElement('span');
      a.setAttribute('aria-hidden','true');
      a.style.cssText='position:absolute;display:block;pointer-events:none;width:0;height:0;left:'+100*x+'%;top:'+100*y+'%';
      el.append(a);return a;
    });
    const draw=(ctx,w,h,radius)=>{
      if(!visible(el.getBoundingClientRect(),w,h)||getComputedStyle(el).visibility==='hidden')return;
      const q=points.map(a=>a.getBoundingClientRect());
      const path=new Path2D();
      for(let i=0;i<4;i++){
        const c=q[i],before=q[(i+3)%4],after=q[(i+1)%4];
        const u=radius*(i%2?1:.717),v=radius*(i%2?.717:1);
        const x=c.x+(before.x-c.x)*u,y=c.y+(before.y-c.y)*u;
        if(i)path.lineTo(x,y);else path.moveTo(x,y);
        path.quadraticCurveTo(c.x,c.y,c.x+(after.x-c.x)*v,c.y+(after.y-c.y)*v);
      }
      path.closePath();shield(ctx,path,6);
    };
    projected.set(el,draw);
    return draw;
  }
  function createMap(){
    const zones=all('#studio,#vex,.spread,#magic,#learning,.math-stage,#process,#flight,#end,.achievement').map(el=>{
      const id=el.id;
      const color=id==='studio'?'#e2e1d9':id==='vex'?'#1b3bdf':id==='magic'?'#095544':
        id==='learning'?'#f4f1e8':el.matches('.spread')?getComputedStyle(el).getPropertyValue('--ground').trim()||'#081827':
        el.matches('.achievement')?'#1734ce':'#f2f2ee';
      return {el,color};
    });
    const photos=all('.play-work img,.capture,[data-dry]');
    const pass=corners($('.plastic')),school=corners($('.school-plate'));
    const arena=$('#trace-map'),rig=$('.replay'),lens=$('.cut span');
    const magic=$('#magic'),strap=$('.strap'),ribbon=strap?.querySelector('.ribbon');
    const cardTable=$('.felt'),layout=$('#studio');
    function prepare(ctx,w,h,accent){
      stock(ctx,{left:0,top:0,width:w,height:h},'#f2f2ee');
      for(const {el,color}of zones){
        const r=el.getBoundingClientRect();
        if(!visible(r,w,h))continue;
        const ground=el.classList.contains('math-stage')?['#f4f1e8','#060f25','#f4eadc','#092820'][el.dataset.scene]:null;
        stock(ctx,r,el.id==='process'?accent:ground||color);
      }
    }
    function mask(ctx,w,h){
      for(const el of photos){
        const r=el.getBoundingClientRect();
        if(!visible(r,w,h))continue;
        printOutline(ctx,el,r);
      }
      pass?.(ctx,w,h,.058);school?.(ctx,w,h,.078);
      if(arena&&rig?.dataset.engine==='live'){
        const r=arena.getBoundingClientRect();
        if(visible(r,w,h)){
          // Only the field's actual pixels mask the light, including after
          // camera rotation and zoom. The air around it remains responsive.
          ctx.save();ctx.globalCompositeOperation='destination-out';
          ctx.drawImage(arena,r.left,r.top,r.width,r.height);ctx.restore();
        }
      }
      if(lens){
        const r=lens.getBoundingClientRect();
        if(visible(r,w,h))round(ctx,r,r.width*.5,2);
      }
      if(magic&&visible(magic.getBoundingClientRect(),w,h)&&!magic.hasAttribute('data-dealing')){
        for(const card of cardTable.querySelectorAll('.hands .playing-card,.prediction .playing-card,.proof .playing-card')){
          const r=card.getBoundingClientRect();
          if(!visible(r,w,h)||card.closest('.trading .hands'))continue;
          if(!card.closest('#found')){round(ctx,r,r.width*.077,2.2);continue}
          const a=parseFloat(getComputedStyle(card.parentElement).rotate)||0;
          const rw=card.offsetWidth,rh=card.offsetHeight;
          ctx.save();ctx.translate(r.left+r.width*.5,r.top+r.height*.5);
          ctx.rotate(a*Math.PI/180);
          round(ctx,{left:-rw*.5,top:-rh*.5,width:rw,height:rh},rw*.077,3);
          ctx.restore();
        }
      }
      if(ribbon&&visible(layout.getBoundingClientRect(),w,h)){
        const r=strap.getBoundingClientRect();
        ctx.save();
        ctx.translate(r.left,r.top);ctx.scale(r.width/500,r.height/700);
        ctx.globalCompositeOperation='destination-out';
        ctx.lineWidth=19;ctx.lineCap='round';ctx.lineJoin='round';
        ctx.stroke(new Path2D(ribbon.getAttribute('d')));ctx.restore();
      }
    }
    return {prepare,mask};
  }
  // Every page feeds the same surface. Native scrolling can cancel pointer
  // events on touch screens, so follow a single finger passively instead.
  function connect(move,leave,reset){
    let previous=scrollY;
    let startX=0,startY=0,startScroll=0,panning=false;
    const passive={passive:true};
    const point=e=>{if(e.isPrimary&&e.pointerType!=='touch')move(e)};
    function touch(e){
      if(e.touches.length!==1){reset();return}
      const {clientX,clientY}=e.touches[0];
      // Browsers also cancel pointer events during horizontal glides.
      // Only a vertical gesture or a moving page hands off to scrolling.
      if(e.type==='touchstart'){
        startX=clientX;startY=clientY;startScroll=scrollY;panning=false;
      }else{
        if(panning)return;
        const dy=Math.abs(clientY-startY);
        if(Math.abs(startScroll-scrollY)>3||(dy>7&&dy>Math.abs(clientX-startX))){
          panning=true;reset();return;
        }
      }
      move({clientX,clientY,timeStamp:e.timeStamp,isPrimary:true,buttons:1,
            target:document.elementFromPoint(clientX,clientY),pointerType:'touch'});
    }
    for(const name of ['pointerdown','pointermove'])addEventListener(name,point,passive);
    for(const name of ['touchstart','touchmove'])addEventListener(name,touch,passive);
    addEventListener('touchend',leave,passive);
    addEventListener('touchcancel',reset,passive);
    document.documentElement.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')leave()});
    addEventListener('scroll',()=>{
      if(Math.abs(scrollY-previous)>innerHeight*.41)reset();
      previous=scrollY;
    },passive);
    addEventListener('blur',reset);
    addEventListener('keydown',reset);
  }
  window.EpisodeWater={createMap,weight,connect};
})();
