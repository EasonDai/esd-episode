/* Native finger scrolling. The address bar may change the visual viewport
   continuously; a sheet keeps its dimensions until the gesture finishes. */
(()=>{
  'use strict';
  const entry=window.EpisodeEntry;
  if(!entry)return;
  const doc=document.documentElement,view=window.visualViewport;
  const $=s=>document.querySelector(s);
  const book=$('#run-book'),notes=$('#run-book .notes-body'),open=$('#show-run');
  const print=Array.from(document.querySelectorAll('#vex .run-notes,#vex .code-tape,#vex .rank-link'));
  open.addEventListener('click',()=>{
    if(book.open)return;
    for(const part of print)notes.append(part);
    book.showModal();book.scrollTop=0;
  });
  book.addEventListener('close',()=>{
    for(const part of print)$('#vex .run-story').append(part);
    open.focus({preventScroll:true});
  });
  book.querySelector('button').addEventListener('click',()=>book.close());
  book.addEventListener('click',e=>{
    if(e.target!==book)return;
    const r=book.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)book.close();
  });

  let width=doc.clientWidth,wait=0,gesture=false,dirty=false,frame=0;
  const listener={passive:true};
  const height=()=>Math.round(view?.height||innerHeight);
  const rail=document.createElement('div');
  rail.className='reading-rail';rail.setAttribute('aria-hidden','true');
  document.body.append(rail);
  const mode=()=>!doc.classList.contains('paused');
  const nodes=Array.from(document.querySelectorAll('main>.opening,#studio,#vex,#work .issue,#magic,#learning,#process,#math,#flight,#end'));
  let stops=[];
  function mark(){
    frame=0;
    if(!mode()){
      doc.removeAttribute('data-stops');return;
    }
    const h=entry.height;
    const list=[];
    for(const part of nodes){
      const top=episodeOffset(part);
      if(part.id==='math'&&doc.classList.contains('math-on')){
        const span=part.offsetHeight-h;
        for(let i=0;i<4;i++)list.push([top+Math.round(span*i/3),1]);
      }else{
        // The lens and tunnel need room to scrub. A snap area taller
        // than the viewport lets both directions move freely inside.
        const size=part.classList.contains('issue')?h:part.offsetHeight;
        list.push([top,size>h+2?size:1]);
      }
    }
    if(!stops.length){
      stops=list.map(()=>{
        const n=document.createElement('i');rail.append(n);return n;
      });
    }
    list.forEach(([top,size],i)=>{
      const el=stops[i];
      if(!el)return;
      el.style.top=top+'px';el.style.height=size+'px';
    });
    doc.setAttribute('data-stops','');
  }
  function queue(){if(!frame)frame=requestAnimationFrame(mark)}
  function fit(){
    if(!dirty||gesture||document.hidden||entry.riding)return;
    if(view&&Math.abs(view.scale-1)>.02)return;
    if(document.querySelector('dialog[open]'))return;
    dirty=false;
    const next=height(),wide=doc.clientWidth;
    if(next<240||!wide||(Math.abs(next-entry.height)<2&&wide===width))return;
    // Keep the same point on the same sheet. Waiting even one animation
    // frame between sizing the pages and moving their snap stops can flash
    // an entirely different chapter, especially far down the magazine.
    const old=entry.height,y=scrollY;
    const offset=el=>parseFloat(el.style.top);
    const i=mode()?stops.reduce((best,el,k)=>offset(el)<=y+1?k:best,-1):-1;
    const anchor=stops[i],after=stops[i+1];
    const blend=anchor&&after?Math.max(0,(y-offset(anchor))/Math.max(1,offset(after)-offset(anchor))):0;
    doc.dispatchEvent(new Event('episode:beforefit'));
    entry.height=next;width=wide;
    doc.style.setProperty('--leaf-h',next+'px');
    cancelAnimationFrame(frame);mark();
    if(anchor){
      const target=offset(anchor)+(after?(offset(after)-offset(anchor))*blend:0);
      if(Math.abs(scrollY-target)>.5)scrollTo({top:target,left:0,behavior:'instant'});
    }
    doc.dispatchEvent(new CustomEvent('episode:fit',{detail:{old,next}}));
    window.ScrollTrigger?.update();
  }
  function settle(delay=175){
    clearTimeout(wait);
    if(!gesture&&dirty)wait=setTimeout(fit,delay);
  }
  function resized(){
    if(view&&Math.abs(view.scale-1)>.02)return;
    if(Math.abs(height()-entry.height)<2&&width===doc.clientWidth){dirty=false;return}
    dirty=true;settle(doc.clientWidth!==width?54:182);
  }
  addEventListener('touchstart',()=>{gesture=true;clearTimeout(wait)},listener);
  function release(e){gesture=e.touches?.length>0;settle()}
  addEventListener('touchend',release,listener);
  addEventListener('touchcancel',release,listener);
  addEventListener('scroll',()=>{if(dirty)settle()},listener);
  addEventListener('scrollend',()=>settle(45),listener);
  addEventListener('resize',resized,listener);
  view?.addEventListener('resize',resized,listener);
  addEventListener('pageshow',()=>{resized();queue()});
  document.addEventListener('close',()=>settle(50),true);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){gesture=false;resized()}});
  const ro=new ResizeObserver(queue);
  nodes.forEach(el=>ro.observe(el));
  let previous=mode();
  const changes=new MutationObserver(()=>{
    if(previous!==mode()){previous=mode();queue()}
  });
  changes.observe(doc,{attributeFilter:['class']});
  document.fonts.ready.then(queue);
  entry.ride=flag=>{
    entry.riding=flag;
    doc.toggleAttribute('data-riding',flag);
    if(!flag)settle();
  };
  resized();queue();
})();
