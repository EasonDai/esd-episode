/* The browser owns the whole vertical gesture, including momentum. Size the
   artwork independently of the position the reader chooses to stop at. */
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

  // A fixed probe in stable viewport units follows rotation, unfolding
  // and split view. Safari's moving toolbars do not resize this box.
  const probe=document.createElement('div');
  probe.setAttribute('aria-hidden','true');
  probe.style.cssText='position:fixed;inset:0 auto auto 0;width:100vw;height:100vh;height:100svh;contain:strict;pointer-events:none;visibility:hidden';
  document.body.append(probe);
  let width=probe.offsetWidth,height=probe.offsetHeight,delay=0;
  const chapters=Array.from(document.querySelectorAll('main>.opening,#studio,#vex,#work .issue,#magic,#learning,#process,#math,#flight,#end'));
  function fit(){
    const w=probe.offsetWidth,h=probe.offsetHeight;
    if(!w||h<240||document.hidden||doc.querySelector('dialog[open]'))return;
    if(w===width&&Math.abs(h-height)<2)return;
    width=w;height=h;
    // Only a physical layout resize can reach this code. Preserve the
    // exact fraction through the current scene, even during a transition.
    const next=Math.round((view&&Math.abs(view.scale-1)<.02&&view.height>=h-1?view.height:h));
    const old=entry.height,y=scrollY;
    const top=el=>el?episodeOffset(el):doc.scrollHeight;
    const i=chapters.findLastIndex(el=>top(el)<=y);
    const anchor=chapters[i],after=chapters[i+1];
    const progress=anchor?(y-top(anchor))/Math.max(1,top(after)-top(anchor)):0;
    doc.dispatchEvent(new Event('episode:beforefit'));
    entry.height=next;
    doc.style.setProperty('--leaf-h',next+'px');
    if(anchor&&y>0){
      const origin=top(anchor);
      const target=origin+progress*(top(after)-origin);
      if(Math.abs(scrollY-target)>.5)scrollTo({top:target,behavior:'instant'});
    }
    doc.dispatchEvent(new CustomEvent('episode:fit',{detail:{old,next}}));
    window.ScrollTrigger?.update();
  }
  function resized(){clearTimeout(delay);delay=setTimeout(fit,130)}
  const observer=new ResizeObserver(resized);
  observer.observe(probe);
  document.addEventListener('close',resized,true);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resized()});
  addEventListener('pageshow',resized);
  addEventListener('pagehide',e=>{
    if(!e.persisted){clearTimeout(delay);observer.disconnect()}
  });
})();
