(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const buttons=[...document.querySelectorAll('.records button')];
  const plates=[...document.querySelectorAll('.panel')];
  const project=$('.project'),dot=document.createElement('i');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const g=window.gsap,F=window.Flip;
  if(g&&F)g.registerPlugin(F);
  const animated=()=>g&&!reduced.matches&&!document.hidden;
  const find=()=>Math.max(0,buttons.findIndex(b=>b.dataset.key===location.hash.slice(1)));
  dot.className='signal';dot.setAttribute('aria-hidden','true');
  const accents=['#e94a15','#d54817','#377531','#1e67cc'];
  let current=-1,tl,move,gesture,swiped=false;
  function select(index,record=false,focus=false){
    const n=(index+buttons.length)%buttons.length;
    if(n===current)return;
    const old=current,next=plates[n],row=buttons[n],play=animated();
    const dir=old===buttons.length-1&&n===0?1:old===0&&n===buttons.length-1?-1:n>old?1:-1;
    tl?.progress(1);tl?.kill();move?.progress(1);
    const pose=old>=0&&play&&F?F.getState(dot):null;
    current=n;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
    row.append(dot);
    dot.style.background=accents[n];
    if(pose)move=F.from(pose,{duration:.52,ease:'power3.out',absolute:false});
    plates.forEach((el,i)=>{el.hidden=i!==n});
    if(record){
      try{history.replaceState(null,'','#'+row.dataset.key)}catch{}
    }
    if(focus)row.focus({preventScroll:true});
    if(!play)return;
    const image=next.querySelector('.capture');
    const start=dir>0?'inset(0 0 100% 0)':'inset(100% 0 0 0)';
    const elements=next.querySelectorAll('.caption p,.go,.edition');
    tl=g.timeline({defaults:{ease:'power3.out'}});
    tl.fromTo(image,{clipPath:start},{clipPath:'inset(0 0 0% 0)',duration:.61,clearProps:'clipPath'},0)
      .fromTo(image.firstElementChild,{scale:1.095,yPercent:dir*3},{scale:1,yPercent:0,duration:.84,clearProps:'transform'},0)
      .fromTo(elements,{opacity:0,y:14},{opacity:1,y:0,duration:.48,stagger:.048,clearProps:'opacity,transform'},.09);
  }
  buttons.forEach((b,i)=>{
    b.addEventListener('click',()=>select(i,true));
  });
  addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.defaultPrevented)return;
    const step=({ArrowDown:1,ArrowUp:-1,ArrowLeft:-1,ArrowRight:1})[e.key];
    if(!step)return;
    e.preventDefault();select(current+step,true,true);
  });
  project.addEventListener('pointerdown',e=>{
    swiped=false;
    if(!e.isPrimary||e.pointerType==='mouse'||!e.target.closest('.capture'))return;
    gesture=[e.clientX,e.clientY];
  },{passive:true});
  project.addEventListener('pointercancel',()=>{gesture=null});
  project.addEventListener('pointerup',e=>{
    if(!gesture||!e.isPrimary)return;
    const dx=e.clientX-gesture[0],dy=e.clientY-gesture[1];gesture=null;
    if(Math.abs(dx)>39&&Math.abs(dx)>1.4*Math.abs(dy)){
      swiped=true;select(current+(dx<0?1:-1),true);
    }
  });
  project.addEventListener('click',e=>{if(swiped&&e.detail){e.preventDefault();swiped=false}},true);
  reduced.addEventListener('change',()=>{tl?.progress(1);move?.progress(1)});
  addEventListener('hashchange',()=>select(find()));
  addEventListener('pagehide',()=>{tl?.progress(1);move?.progress(1)});
  select(find());
  if(location.hash)requestAnimationFrame(()=>scrollTo({left:0,top:0,behavior:'instant'}));
})();
