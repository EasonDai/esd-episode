/* Request only the viewport's own art. Decode ahead during the cover so
   crossing a chapter boundary does not initiate a fresh download. */
(()=>{
  'use strict';
  const boot=window.EpisodeEntry;
  if(!boot)return;
  const root=document.documentElement,cover=document.getElementById('first-print');
  const output=document.getElementById('loaded');
  const canWait=root.classList.contains('unpacking');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const started=performance.now();
  let done=false,amount=0,shown=0,frame=0;
  function finish(skip){
    if(done)return;
    done=true;cancelAnimationFrame(frame);clearTimeout(boot.guard);boot.unbind?.();
    const show=!skip&&canWait&&!reduced.matches&&root.classList.contains('unpacking');
    if(show){
      // The sheet may also split early after the cover is ready. Do
      // not claim a slow model or image has finished in that case.
      root.classList.add('first-turn');
      setTimeout(()=>root.classList.remove('first-turn'),620);
      try{sessionStorage.setItem('episode.cover.v2','1')}catch{}
    }
    root.classList.remove('unpacking');
  }
  boot.skip=()=>finish(true);
  function paint(){
    frame=0;
    if(done)return;
    shown=Math.min(amount,shown+Math.max(1,Math.ceil((amount-shown)*.22)));
    output.textContent=shown+'%';cover.style.setProperty('--fill',shown+'%');
    if(shown>=100)finish(false);
    else if(shown<amount)frame=requestAnimationFrame(paint);
  }
  function add(n){
    if(done||!canWait)return;
    amount=Math.min(100,amount+n);
    if(!frame)frame=requestAnimationFrame(paint);
  }
  function counted(task,units){Promise.resolve(task).catch(()=>null).then(()=>add(units))}
  function image(src){
    const im=new Image();im.decoding='async';im.fetchPriority='low';im.src=src;
    return im.decode?.()||Promise.resolve();
  }
  // The runtime starts even with missing fonts or a dropped connection.
  // Progress reflects milestones, never a timer or an invented byte count.
  const portrait=matchMedia('(orientation:portrait)').matches;
  const saved=boot.save||!boot.cover||reduced.matches;
  const mobileAssets=!saved&&/^https?:$/.test(location.protocol)&&'DecompressionStream' in window;
  if(mobileAssets){
    boot.model=fetch('art/flex-mobile.bin',{priority:'low'})
      .then(r=>{if(!r.ok)throw Error('Model request');return r.arrayBuffer()})
      .catch(()=>null);
  }
  boot.takeModel=()=>{const data=boot.model;boot.model=null;return data};
  let once=false;
  boot.coverReady=()=>{
    if(once)return;
    once=true;add(27);
    if(saved||document.hidden)return;
    // Decode a single subsequent poster per idle period. Avoid retaining
    // a second DOM surface or making desktop and mobile download both sets.
    const later=['art/cover-2'+(portrait?'-m':'')+'.webp','art/cover-3'+(portrait?'-m':'')+'.webp',
      'art/rgsg-nanjing.png','art/chrome.webp','art/mesh.webp','art/flight.webp'];
    function warm(){
      if(!later.length||document.hidden)return;
      const step=()=>image(later.shift()).catch(()=>null).then(warm);
      if(window.requestIdleCallback)requestIdleCallback(step,{timeout:1350});
      else setTimeout(step,135);
    }
    warm();
  };
  if(saved||!canWait){finish(true);return}
  add(6);
  counted(document.fonts.load('615 52px Outfit','ESD_Episode'),6);
  counted(document.fonts.load('520 16px "Noto Sans SC"','关于我'),6);
  counted(document.querySelector('.playground img')?.decode?.(),5);
  counted(boot.model,28);
  counted(image('art/arena-start.webp'),4);
  counted(image('art/cover-0'+(portrait?'-m':'')+'.webp'),4);
  counted(image('art/cover-1'+(portrait?'-m':'')+'.webp'),4);
  const ready=()=>add(10);
  if(document.readyState==='complete')ready();
  else document.addEventListener('DOMContentLoaded',ready,{once:true});
  // If the rest of a mobile network is slow, yield control and let it fill
  // in behind the first visible page. Nothing locks the document scroll.
  setTimeout(()=>{if(!done&&performance.now()-started>=2000&&once)finish(false)},2700);
})();
