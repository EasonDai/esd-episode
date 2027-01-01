/* Bilingual companion pages work both on localhost and when opened as files. */
(() => {
  const html=document.documentElement,body=document.body;
  const lang=document.getElementById('language');
  document.getElementById('print')?.addEventListener('click',()=>window.print());
  // Keep private filesystem paths and loopback addresses out of print links.
  const saved=new Map();
  addEventListener('beforeprint',()=>{
    for(const a of document.querySelectorAll('a[data-local][href]')){
      saved.set(a,a.getAttribute('href'));a.removeAttribute('href');
    }
  });
  addEventListener('afterprint',()=>{saved.forEach((href,a)=>a.setAttribute('href',href));saved.clear()});
  const copy=[...document.querySelectorAll('[data-cn]')].map(el=>[el,el.textContent,el.dataset.cn]);
  const names=[...document.querySelectorAll('[data-label]')].map(el=>[el,el.getAttribute('aria-label'),el.dataset.label]);
  function stored(){try{return localStorage.getItem('episode.language')}catch{return null}}
  function apply(cn){
    html.lang=cn?'zh-CN':'en';
    for(const [el,en,zh]of copy){
      const text=cn?zh:en;
      if(window.episodeName&&text.includes('EasonDai'))episodeName(el,text);
      else el.textContent=text;
    }
    for(const [el,en,zh]of names)el.setAttribute('aria-label',cn?zh:en);
    if(lang){
      lang.textContent=cn?'EN':'中文';
      lang.setAttribute('aria-label',cn?'Switch to English':'切换为中文');
    }
    document.title=(cn?body.dataset.titleCn:body.dataset.titleEn)+' — ESD_Episode';
    document.querySelectorAll('[data-local]').forEach(el=>{
      const u=new URL(el.href);u.searchParams.set('lang',html.lang);el.href=u.href;
    });
  }
  lang?.addEventListener('click',()=>{
    apply(html.lang==='en');
    try{localStorage.setItem('episode.language',html.lang)}catch{}
    try{const u=new URL(location.href);u.searchParams.set('lang',html.lang);history.replaceState(null,'',u.href)}catch{}
  });
  apply((new URLSearchParams(location.search).get('lang')||stored())!=='en');

  // Text and links remain available without a renderer.
  // Only actual pointer movement requests the same local optics as the cover.
  if(!window.EpisodeWater||!window.createWake)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const surface=EpisodeWater.createMap();
  const water=document.createElement('canvas');
  water.id='wake';water.setAttribute('aria-hidden','true');
  let engine=null,started=false,retired=false,job=0,last=0,point=null;
  const frame=(now)=>{
    job=0;
    if(!engine||reduce.matches||document.hidden)return;
    const dt=last?Math.min(.065,(now-last)/1000):1/60;
    last=now;
    if(point){engine.move(...point);point=null}
    if(engine.render(dt))schedule();
    else last=0;
  };
  const schedule=()=>{if(!job&&engine&&!document.hidden&&!reduce.matches)job=requestAnimationFrame(frame)};
  function resize(){engine?.resize(water.clientWidth,water.clientHeight)}
  function reset(){
    point=null;last=0;
    cancelAnimationFrame(job);job=0;
    engine?.leave(true);
  }
  function attach(){
    if(retired||!window.THREE)return;
    try{
      engine=window.createWake(water,(ctx,w,h)=>{
        surface.prepare(ctx,w,h);
        surface.mask(ctx,w,h);
        return true;
      });
      if(engine){body.append(water);resize();schedule()}
    }catch{water.remove();engine=null}
  }
  function move(e){
    if(reduce.matches||document.hidden||!e.isPrimary)return;
    const weight=EpisodeWater.weight(e);
    if(!weight){leave();return}
    point=[e.clientX,e.clientY,e.timeStamp,weight*(e.pointerType==='touch'?.8:1)];
    if(!started){
      started=true;
      if(window.THREE)attach();
      else{
        const renderer=document.createElement('script');
        renderer.src='vendor/three.js';
        renderer.onload=attach;
        document.head.append(renderer);
      }
    }
    schedule();
  }
  function leave(){point=null;engine?.leave();schedule()}
  EpisodeWater.connect(move,leave,reset);
  addEventListener('beforeprint',reset);
  addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',reset);
  reduce.addEventListener('change',()=>{reset();if(!reduce.matches)resize()});
  water.addEventListener('webglcontextlost',e=>{
    e.preventDefault();cancelAnimationFrame(job);job=0;point=null;
    engine?.dispose();engine=null;
  });
  water.addEventListener('webglcontextrestored',attach);
  addEventListener('pagehide',e=>{
    reset();if(e.persisted)return;
    retired=true;engine?.dispose();engine=null;
  });
})();
