/* A three-deal, 21-card trick. The only input is a row number. */
((root,factory)=>{
  const play=factory();
  if(typeof module!=='undefined'&&module.exports){module.exports=play;return}
  const $=(s,parent=document)=>parent.querySelector(s);
  const floor=$('#magic'),table=$('.hands'),prediction=$('.prediction'),found=$('#found');
  const turn=$('#shuffle'),retry=$('#again-trick');
  const cn=()=>document.documentElement.lang==='zh-CN';
  const still=()=>document.documentElement.classList.contains('paused');
  const {gsap:g}=root;
  const felt=$('.felt'),dealer=root.EpisodeCards?.dealer(felt);
  let first=true,revealing=false;

  const suits=['♣','♦','♠','♥'];
  const names=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const icons=['clubs','diamonds','spades','hearts'],zh=['梅花','方块','黑桃','红桃'];
  const symbol=i=>suits[i%4];
  const value=i=>names[Math.floor(i/4)];
  const label=i=>cn()?zh[i%4]+value(i):value(i)+' of '+icons[i%4];
  const proof=$('.proof'),position=$('#position'),explain=$('#explain');
  const trace=Array.from({length:4},()=>{
    const line=document.createElement('div');
    line.innerHTML='<span></span><b>'+('<i></i>'.repeat(21))+'</b><em></em>';
    $('#trace').append(line);
    return line;
  });
  let cards=[],order=[],start=[],round=0,answer=-1,anim,locked=false;
  // Only an explicit action at the table can settle a partial entry. Never
  // recenter from passive scrolling, a delayed callback or a background tab.
  function atTable(){
    if(!window.episodeOffset||still())return;
    const top=episodeOffset(floor),end=top+Math.max(0,floor.offsetHeight-innerHeight);
    const y=Math.min(Math.max(top,scrollY),end);
    if(Math.abs(y-scrollY)<.51)return;
    scrollTo({top:y,behavior:'instant'});window.ScrollTrigger?.update();
  }
  function drawPath(){
    const n=Number(position.value);
    const steps=play.path(n);
    const names=cn()?['起始','第一次','第二次','第三次']:['Start','Deal 1','Deal 2','Deal 3'];
    const bounds=[[1,21],[8,14],[10,12],[11,11]];
    $('#origin').textContent=n+' / 21';
    $('#proof-path').textContent=steps.map((at,i)=>names[i]+' '+at).join(' → ');
    trace.forEach((line,i)=>{
      $('span',line).textContent=names[i];
      $('em',line).textContent=steps[i];
      line.querySelectorAll('i').forEach((dot,k)=>{
        dot.classList.toggle('possible',bounds[i][0]<=k+1 && k+1<=bounds[i][1]);
        dot.classList.toggle('actual',k+1===steps[i]);
      });
    });
  }
  function restorePosition(){position.value=start.indexOf(answer)+1;drawPath()}
  function toggleProof(open){
    if(round!==3)return;
    atTable();
    cancel();proof.hidden=!open;prediction.hidden=open;
    if(open)restorePosition();
    describe();
    (open?position:explain).focus({preventScroll:true});
    if(!still()&&g){
      if(open){
        anim=g.fromTo(trace.map(row=>$('b',row)),{clipPath:'inset(-10% 100% -10% 0)'},
          {clipPath:'inset(-10% 0% -10% 0)',duration:.34,stagger:.075,ease:'power2.inOut',clearProps:'clipPath'});
      }else anim=g.fromTo(found,{scale:.82,y:14},{scale:1,y:0,duration:.34,ease:'power3.out',clearProps:'scale,transform'});
    }
  }
  position.addEventListener('input',drawPath);
  explain.addEventListener('click',()=>toggleProof(true));
  $('#return-card').addEventListener('click',()=>toggleProof(false));
  $('#my-start').addEventListener('click',restorePosition);
  const answers=$('.row-answers'),choice=[...answers.querySelectorAll('[data-row]')];
  // Keep the response controls separate from the display. No card or
  // row is an action target. Only a row number enters the actual trick.
  const hands=[0,1,2].map(r=>{
    const el=document.createElement('div');
    el.setAttribute('role','listitem');el.className='hand';
    el.innerHTML='<b class="row-label">'+(r+1)+'</b><span class="range"></span>';
    table.append(el);return el;
  });
  function busy(value){
    locked=value;
    answers.setAttribute('aria-busy',String(value));
    choice.forEach(btn=>btn.setAttribute('aria-disabled',String(value)));
    table.setAttribute('aria-busy',String(value));
  }
  choice.forEach((btn,i)=>{
    btn.addEventListener('click',()=>pick(i));
    btn.addEventListener('pointerenter',()=>{if(!locked)hands[i].classList.add('indicated')});
    btn.addEventListener('pointerleave',()=>hands[i].classList.remove('indicated'));
    btn.addEventListener('focus',()=>{if(btn.matches(':focus-visible')&&!locked)hands[i].classList.add('indicated')});
    btn.addEventListener('blur',()=>hands[i].classList.remove('indicated'));
  });
  function card(i){
    const c=document.createElement('span');
    c.className='playing-card'+(i%2?' warm':'');
    c.dataset.face=String(i);c.setAttribute('aria-hidden','true');
    c.innerHTML=root.EpisodeCards?.print(i,value(i))||'<span class="pip">'+value(i)+'</span><i>'+symbol(i)+'</i><span class="pip">'+value(i)+'</span>';
    return c;
  }
  function describe(){
    const clue=$('#clue');
    const copy=cn()?[
      '挑一张牌，记在心里。别指给我看，只告诉我它在第几行。',
      '我换了顺序。刚才那张牌，现在在第几行？',
      '最后再报一次行号。牌名就留在心里。',
      '你刚才一直在想的，是'+(answer>=0?label(answer):'')+'，对吗？'
    ]:[
      'Think of any card. Don’t touch it. Tell me only the row number.',
      'Find the same card again. Which row is it in now?',
      'One last time. Choose its row and I’ll make a prediction.',
      'You were thinking of the '+(answer>=0?label(answer):'')+'. Did I get it?'
    ];
    clue.textContent=copy[round];
    $('#magic-title').textContent=cn()?['默记一张。','再找一遍。','最后一次。','是它吗？'][round]:
      ['Think of one.','Find it.','One last look.','This one?'][round];
    if(revealing){
      $('#magic-title').textContent=cn()?'猜一猜。':'Let me see.';
      clue.textContent=cn()?'别说出来，看看这张。':'Keep the card in mind.';
    }
    if(!proof.hidden){
      $('#magic-title').textContent=cn()?'第 11 张。':'Card eleven.';
      clue.textContent=cn()?'我按列从上往下发牌。每次收牌，都把你报的那一行夹在中间。这样一来，你的牌只能在第 8 到 14 张，再缩到第 10 到 12 张，最后只剩第 11 张。':'I deal down each column and tuck the row you name between the other two. Positions 8–14 become 10–12. One more deal leaves only position 11.';
      drawPath();
    }
    document.querySelectorAll('.phase i').forEach((el,i)=>el.classList.toggle('filled',i<=round));
    hands.forEach((hand,r)=>{
      const row=play.row(order,r);
      hand.setAttribute('aria-label',(cn()?'第 '+(r+1)+' 行，':'Row '+(r+1)+', ')+row.map(label).join(cn()?'、':', '));
    });
  }
  function layout(){
    hands.forEach((btn,r)=>$('.range',btn).replaceChildren(...play.row(order,r).map(i=>cards[i])));
    describe();
  }
  function cancel(){
    dealer?.finish();
    anim?.progress(1);anim?.kill();
    anim=null;busy(false);
  }
  function dealIn(){
    if(still()||!dealer||round!==0)return;
    busy(true);
    dealer.travel({faces:order.map(i=>cards[i]),first:true,update(){},done(){busy(false)}});
  }
  function shuffle(){
    cancel();round=0;answer=-1;revealing=false;
    order=play.shuffle();start=order.slice();cards=Array.from({length:52},(_,i)=>card(i));
    proof.hidden=prediction.hidden=true;table.hidden=false;answers.hidden=false;
    found.replaceChildren();layout();
    if(!first)dealIn();
  }
  function prepare(){
    table.hidden=true;prediction.hidden=false;answers.hidden=true;
    found.replaceChildren(card(answer));describe();
  }
  function show(){
    busy(false);revealing=false;describe();
    if(floor.contains(document.activeElement)||document.activeElement===document.body)
      retry.focus({preventScroll:true});
    if(still()||!g)return;
    anim=g.fromTo($('.trick-links',prediction),{clipPath:'inset(100% -1em -1em)'},
      {clipPath:'inset(-1em -1em -1em)',duration:.32,clearProps:'clipPath',ease:'power2.out'});
  }
  function pick(r){
    if(locked||round>=3)return;
    atTable();
    cancel();busy(true);
    hands.forEach(el=>el.classList.remove('indicated'));
    const faces=order.map(i=>cards[i]);
    order=play.collect(order,r);round++;
    const final=round===3;
    if(final)answer=order[10];
    revealing=!!(final&&!still()&&dealer);
    const update=final?prepare:layout;
    const done=final?show:()=>busy(false);
    if(still()||!dealer){update();done();return}
    dealer.travel({faces,update,done,selected:r,winner:final?cards[answer]:null});
  }
  turn.addEventListener('click',()=>{atTable();shuffle()});
  retry.addEventListener('click',()=>{atTable();shuffle();choice[0].focus({preventScroll:true})});
  floor.addEventListener('keydown',e=>{
    if(!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&/^[123]$/.test(e.key)&&round<3){
      e.preventDefault();pick(Number(e.key)-1);
    }
  });
  const watch=new MutationObserver(()=>{if(still())cancel();describe()});
  watch.observe(document.documentElement,{attributes:true,attributeFilter:['lang','class']});
  shuffle();
  const kickoff=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting&&entry.intersectionRatio>.18){
      if(floor.hasAttribute('data-dealing'))return;
      first=false;kickoff.disconnect();
      if(!locked)dealIn();
    }
  },{threshold:[.2]});
  kickoff.observe(felt);
  floor.finishDeal=()=>{
    if(first){first=false;kickoff.disconnect()}
    if(dealer?.active)dealer.finish();
  };
  // A slow scroll can stop on any single card. No new order is generated.
  // Directly visiting the chapter uses the dealer's independent timed intro.
  floor.openPacket=(host,origin,offset)=>{
    if(!dealer||!table||table.hidden||round!==0||still())return null;
    first=false;kickoff.disconnect();
    if(dealer.active)dealer.finish();
    const faces=order.map(i=>cards[i]);
    const targets=dealer.snapshot(faces).map(r=>({left:r.left,top:r.top-offset,width:r.width,height:r.height}));
    const a=targets[10];
    return dealer.fan({faces,host,origin,targets,centre:{x:a.left+a.width*.5,y:a.top+a.height*.5},delay:.21});
  };
  addEventListener('pagehide',e=>{if(!e.persisted){kickoff.disconnect();watch.disconnect();dealer?.finish()}});
})(globalThis,()=>{
  function shuffle(){
    const deck=Array.from({length:52},(_,i)=>i);
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck.slice(0,21);
  }
  function row(deck,r){return deck.filter((_,i)=>i%3===r)}
  function collect(deck,r){
    return [...row(deck,(r+1)%3),...row(deck,r),...row(deck,(r+2)%3)];
  }
  function path(n){
    const steps=[n];
    for(let i=0;i<3;i++){n=7+Math.ceil(n/3);steps.push(n)}
    return steps;
  }
  return {shuffle,row,collect,path};
});
