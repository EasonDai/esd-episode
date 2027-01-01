/* Each pair has one subject in viewport coordinates. ScrollTrigger owns
   progress, Flip measures the two places where the subject belongs. The
   intermediate stage is ephemeral and never takes over scrolling. */
(()=>{
  'use strict';
  const g=window.gsap,ST=window.ScrollTrigger;
  if(!g||!ST)return;
  const $=(s,base=document)=>base.querySelector(s);
  const html=document.documentElement,{mix,smooth,clamp,chapterProgress}=ScrollMotion;
  const issues=Array.from(document.querySelectorAll('.issue'));
  const samples=issues.map((el,i)=>{
    if(i!==3)return null;
    const sample=document.createElement('span');
    sample.className='next-sample';sample.setAttribute('aria-hidden','true');
    $('.tail a',el).append(sample);return sample;
  });
  const node=(tag,attr={},parent=null)=>{
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const k in attr)n.setAttribute(k,attr[k]);
    parent?.append(n);return n;
  };
  const lip=node('svg',{'aria-hidden':'true',class:'turn-line',preserveAspectRatio:'none'});
  const defs=node('defs',{},lip);
  const light=node('linearGradient',{id:'paper-glint',x1:0,y1:0,x2:1,y2:0},defs);
  for(const [offset,a]of [[0,.1],[.27,.9],[.5,.25],[.69,.1],[.97,.53],[1,.08]]){
    node('stop',{offset,'stop-color':'white','stop-opacity':a},light);
  }
  const lee=node('path',{fill:'none',stroke:'#000727','stroke-opacity':.082},lip);
  const line=node('path',{fill:'none',stroke:'url(#paper-glint)'},lip);
  const F=window.Flip;
  if(F)g.registerPlugin(ST,F);else g.registerPlugin(ST);
  const stage=document.body.appendChild(document.createElement('div'));
  stage.className='travel-stage';stage.setAttribute('aria-hidden','true');
  const px=n=>n.toFixed(2)+'px',xy=(x,y)=>px(x)+' '+px(y);
  const phone=window.EpisodeEntry;
  // Sticky boxes report a different offsetTop as the page moves. Always
  // navigate to the measured flow position, including nested math stops.
  const anchors=new Map();
  function absolute(el){
    let y=0;
    for(let n=el;n;n=n.offsetParent){
      if(anchors.has(n))return y+anchors.get(n);
      y+=n.offsetTop;
    }
    return y;
  }
  window.episodeOffset=absolute;
  const spread=i=>$('.spread',issues[i]);
  const folds=[
    ['studio',$('.opening'),$('#studio'),0],
    ['vex',$('#studio'),$('#vex'),0],
    ['downhill',$('#vex'),spread(0),0],
    ['shooting',spread(0),spread(1),0,0],
    ['infinity',spread(1),spread(2),0,1],
    ['echo',spread(2),spread(3),0,2],
    ['magic',spread(3),$('#magic'),1],
    ['learning',$('#magic'),$('#learning'),-1],
    ['process',$('#learning'),$('#process'),0],
    ['math',$('#process'),$('.math-stage'),0],
    ['flight',$('.math-stage'),$('#flight'),0],
    ['end',$('#flight'),$('#end'),1]
  ].map(([id,old,page,edge,index])=>({id,old,page,edge,index,base:$('#'+id)}));
  let w,h,active,enabled=false,scroll,frame=0,saved=new Map(),carry,dispose,reading=false;
  function put(el,key,value){
    if(!el)return;
    let p=saved.get(el);
    if(!p)saved.set(el,p=new Map());
    if(!p.has(key))p.set(key,el.style[key]);
    el.style[key]=value;
  }
  function box(el,top=0){
    // Read layout anchors without allowing GSAP to fold their independent
    // translate/rotate into the same transform the choreography will write.
    // Actual layout changes, like dealing the cards, are measured by Flip.
    const b=el.getBoundingClientRect();
    return {x:b.left+b.width*.5,y:b.top+b.height*.5-top,width:el.offsetWidth,height:el.offsetHeight};
  }
  function create(name,host=stage){
    const obj=document.createElement('div');obj.className=name;host.append(obj);return obj;
  }
  function transit(width,height=width*1.4){
    const el=create('in-transit');
    el.style.width=px(width);el.style.height=px(height);
    return el;
  }
  function project(el,x,y,s,angle=0,flip=0,tilt=0){
    el.style.transform='translate3d('+px(x)+','+px(y)+',0) translate(-50%,-50%) perspective(1350px) rotate('+angle+'deg) rotateX('+tilt+'deg) rotateY('+flip+'deg) scale('+s+')';
  }
  function copy(el){
    const n=el.cloneNode(true);
    n.removeAttribute('id');n.removeAttribute('data-face');n.removeAttribute('style');
    for(const c of n.querySelectorAll('[id],[data-face]')){c.removeAttribute('id');c.removeAttribute('data-face')}
    for(const c of n.querySelectorAll('a,button,input'))c.tabIndex=-1;
    return n;
  }
  // A row clears its own baseline. Its ink stays solid all the way in.
  function rows(els,progress,stagger=.075){
    const length=1+stagger*Math.max(0,els.length-1);
    for(let i=0;i<els.length;i++){
      const q=smooth(0,1,progress*length-i*stagger),el=els[i];
      put(el,'translate',q===1?'':xy(0,(1-q)*Math.min(54,h*.059)));
      put(el,'clipPath',q===1?'':'inset(0 -9% '+(100-100*q)+'% -9%)');
    }
  }
  function pinPage(el,amount,incoming=false){
    if(!phone){put(el,'translate',xy(0,amount));return}
    // Let the compositor hold the surface, without chasing the browser's
    // scroll with a translate on the following animation frame.
    const layer=el.matches('.math-stage,.flight-view')?el.parentElement:el;
    if(layer.style.position==='sticky')return;
    const offset=Math.min(0,h-layer.offsetHeight);
    put(layer,'position','sticky');
    put(layer,'top',incoming?'auto':px(offset));
    put(layer,'bottom',incoming?px(offset):'auto');
  }
  function pinBoth(r,d){
    pinPage(r.old,h-d);
    pinPage(r.page,-d,true);
  }
  function holdOpening(r,dy){
    const hero=$('.playground'),toy=$('#toys'),print=$('.pass-logo'),pass=$('.pass');
    const mobile=w<h||w<=780,spot=box(print,dy);
    const height=hero.offsetHeight,top=height-h,x=mobile?w*.734:spot.x,y=clamp(spot.y,h*.19,h*.757);
    const bio=Array.from($('.bio').children),controls=$('.controls');
    const paper=transit(print.offsetWidth,print.offsetHeight),seal=copy(print);
    paper.append(seal);
    hero.classList.add('is-pinned');
    dispose=()=>{hero.classList.remove('is-pinned');toy.transfer=null};
    return (p,d)=>{
      const land=smooth(.666,.98,p),live=land?print.getBoundingClientRect():null;
      const sy=live?mix(y,live.top+live.height*.5,land):y;
      const sx=live?mix(x,live.left+live.width*.5,land):x;
      const angle=mix(-19,Number(g.getProperty(pass,'rotation'))||0,smooth(.44,.923,p));
      const turn=pass.getAttribute('aria-pressed')==='true';
      const sticker=print.classList.contains('stamped');
      const clear=smooth(.565,.795,p),scale=mix(1.13,turn?.012:1,land);
      const ready=toy.classList.contains('ready');
      const surface=ready&&!sticker;
      if(!phone)put(hero,'translate',xy(0,h-d));
      if(mobile){
        put(controls,'translate',xy(0,-h*.32*smooth(.043,.31,p)));
        put(controls,'clipPath','inset(0 0 '+(100*smooth(.055,.21,p))+'% 0)');
        rows(bio,smooth(.391,.899,p),.58);
      }
      // A lacquered ring is compressed by the shader and arrives as the
      // printed emblem. The badge and the bodies keep their own state.
      toy.transfer={x:sx/w,y:(sy+top)/height,size:scale*print.offsetHeight/height,angle,p};
      put(print,'visibility',p<.987?'hidden':'');
      if(!surface){
        const radius=ready?Math.min(w,h)*.29:Math.hypot(w,height);
        const collapse=ready?clear:smooth(.078,.69,p);
        put(hero,'clipPath','circle('+px(radius*(1-collapse))+' at '+xy(sx,sy+top)+')');
        project(paper,sx,sy,scale,angle);
        paper.style.clipPath='inset(0 0 '+(100*(1-smooth(.49,.691,p)))+'% 0)';
      }else put(hero,'clipPath','');
      paper.hidden=surface||p>.986;
      put(hero,'visibility',p>=.987?'hidden':'');
    };
  }
  // The entire incoming chapter is the reverse face. The crop grows from
  // the actual pass, and the same 3D camera pulls back to the whole board.
  function passToField(r,dy){
    if($('#inspection').open)return ()=>{};
    const pass=$('.pass'),holder=$('.pass-locator'),strap=$('.strap'),tip=$('.hold-tip');
    const board=$('.circuit'),lens=$('#trace-map'),page=r.page;
    const a=box(holder,dy-h),b=box(board,dy),height=page.offsetHeight;
    const mobile=w<=h||w<=780,bio=$('.bio');
    const story=$('#vex .run-story'),group=Array.from(story.children);
    const score=group.slice(0,2),details=group.slice(2);
    // On narrow screens the heading and placing are independent grid items
    // above the board. Scale them together about the page's upper left.
    const print=mobile?group.slice(0,3):[story];
    const origins=print.map(el=>mobile?px(-el.offsetLeft)+' '+px(-el.offsetTop):'0 0');
    print.forEach((el,i)=>put(el,'transformOrigin',origins[i]));
    const tools=Array.from(document.querySelectorAll('#vex .replay>:not(.circuit),#vex .circuit>:not(canvas,.still-model)'));
    const x=clamp(a.x,.24*w,.79*w),y=clamp(a.y,h*.345,h*.61);
    const angle=parseFloat(g.getProperty(pass,'rotation'))||0;
    const pivot=xy(x,y);
    put(page,'transformOrigin',pivot);
    put(holder,'pointerEvents','none');
    put(holder,'transformOrigin','50% 4%');
    holder.dataset.carrying='';
    dispose=()=>{delete holder.dataset.carrying;lens.frameField?.(1,false)};
    return (p,d)=>{
      const lift=smooth(.016,.225,p),turn=smooth(.153,.564,p);
      const open=smooth(.467,.901,p),align=smooth(.56,.907,p);
      const side=turn<.5,tx=mix(a.x,x,lift),ty=mix(a.y,y,lift);
      const rise=1+.077*lift;
      const cx=mix(x,b.x,align),cy=mix(y,b.y,align);
      const radius=.058*a.width*rise*(1-open);
      const left=(x-a.width*rise*.5)*(1-open);
      const top=(y-a.height*rise*.5)*(1-open);
      const right=(w-x-a.width*rise*.5)*(1-open);
      const bottom=(height-y-a.height*rise*.5)*(1-open);
      pinBoth(r,d);
      put(holder,'transform','translate('+px(tx-a.x)+','+px(ty-a.y-.46*a.height*(rise-1))+') perspective(1450px) rotateY('+(turn*180)+'deg) scale('+rise+') rotate('+(-angle*lift)+'deg)');
      put(holder,'visibility',side?'':'hidden');
      put(strap,'clipPath','inset(0 0 '+(100*lift)+'% 0)');
      put(tip,'clipPath','inset(0 0 '+lift*100+'% 0)');
      put(bio,'translate',mobile?xy(0,-h*.41*smooth(.52,.777,p)):xy(-w*.56*smooth(.51,.816,p),0));
      put(page,'visibility',side?'hidden':'');
      put(page,'pointerEvents',open<.954?'none':'');
      put(page,'transform',!side&&turn<1?'perspective(1450px) rotateY('+(turn*180-180)+'deg)':'');
      put(page,'clipPath','inset('+[top,right,bottom,left].map(px).join(' ')+' round '+px(radius)+')');
      put(board,'translate',xy(cx-b.x,cy-b.y));
      put(board,'scale',String(mix(Math.min(.93,a.width*1.17/b.width),1,align)));
      // The timing print belongs to the back of the pass. Keep it inside
      // that moving corner until the paper has opened to the full spread.
      const printScale=mobile?Math.max(.47,1-(left+right)/w):.6+.4*open;
      for(const region of print){
        put(region,'transform','translate('+px(left)+','+px(top*.87)+') scale('+printScale+')');
      }
      rows(score,smooth(mobile?.661:.601,.817,p),.137);
      rows(details,smooth(mobile?.765:.772,.976,p),.131);
      rows(tools,smooth(.829,.982,p),.046);
      lens.frameField?.(smooth(.514,.908,p),p>.05);
    };
  }
  // A quieter change of pace. The game cover rises over the still-playing
  // field, using the original diagonal cut of the four illustrated covers.
  function mapToTrail(r){
    if($('#inspection').open)return ()=>{};
    const stage3d=$('.replay'),story=$('.run-story');
    // A credit on the actual page. Draw the controller, hold the title,
    // then typeset it into the same running head as the other three games.
    const folio=$('.folio',r.page),credit=$('a',folio),text=$('span',credit);
    const lead=$('.lead',credit),shell=$('.shell',credit),controls=$('.buttons',credit);
    const end=$('.index-arrow',credit),rule=$('i',folio),number=folio.lastElementChild;
    const amplitude=Math.min(3.45,w*.80/credit.offsetWidth,h*.073/Math.max(1,text.offsetHeight));
    const orientation=Math.max(1,amplitude);
    const cue={ink:0,letter:0,lock:0,step:0};
    const creditLine=g.timeline({paused:true})
      .addLabel('draw',.105).to(cue,{ink:1,duration:.292,ease:'power1.inOut'},'draw')
      .to(cue,{letter:1,duration:.247,ease:'power2.out'},'draw+=.11')
      .addLabel('bind',.514).to(cue,{lock:1,duration:.344,ease:'power2.inOut'},'bind')
      .to(cue,{step:1,duration:.237,ease:'power2.inOut'},'bind+=.22')
      .to({},{duration:.029},.971);
    dispose=()=>creditLine.kill();
    return (p,d)=>{
      creditLine.progress(p,true);
      const {ink,letter,lock,step}=cue;
      const size=mix(orientation,1,lock);
      put(credit,'transform','translateY('+px((1-lock)*h*.059)+') scale('+size+')');
      put(lead,'strokeDashoffset',String(clamp(1-ink*5)));
      put(shell,'strokeDashoffset',String(1-clamp((ink-.18)/.82)));
      put(controls,'transform','scale('+smooth(.55,.92,ink)+')');
      put(text,'clipPath','inset(-20% '+100*(1-letter)+'% -20% 0)');
      put(text,'translate',xy(0,(1-letter)*7));
      put(end,'scale',String(smooth(.54,1,lock)));
      put(rule,'scale',step+' 1');
      put(number,'clipPath','inset(0 0 '+100*(1-step)+'% 0)');
      put(number,'translate',xy(0,13*(1-step)));
      const depth=smooth(0,.967,p);
      pinPage(r.old,h-d);
      put(stage3d,'scale',String(1-.112*depth));
      put(story,'translate',xy(-depth*.026*w,-depth*h*.041));
      put(stage3d,'translate',xy(0,-h*depth*.058));
      put(r.old,'pointerEvents',p>.78?'none':'');
    };
  }
  function fixedFolio(r){
    const a=$('.folio',r.old),b=$('.folio',r.page);
    const bar=copy(a),next=copy(b),oldNum=bar.lastElementChild;
    stage.removeAttribute('aria-hidden');stage.append(bar);bar.querySelector('a').removeAttribute('tabindex');
    dispose=()=>stage.setAttribute('aria-hidden','true');
    const nextNum=next.lastElementChild,high=bar.firstElementChild;
    const holder=document.createElement('span');
    holder.style.display='grid';holder.style.overflow='hidden';holder.style.position='relative';
    oldNum.replaceWith(holder);holder.append(oldNum,nextNum);
    for(const n of [oldNum,nextNum]){n.style.gridArea='1/1';n.style.fontWeight='inherit'}
    put(a,'visibility','hidden');put(b,'visibility','hidden');
    return p=>{
      const t=smooth(.465,.74,p);
      oldNum.style.translate=xy(0,-t*35);nextNum.style.translate=xy(0,(1-t)*35);
      const which=p<.59?r.old:r.page;
      high.href=$('.folio a',which).href;
    };
  }
  function toTable(r,dy){
    const board=r.page,chip=samples[3],a=box(chip,dy-h);
    const host=create('air-deal');
    const packet=board.openPacket?.(host,a,dy);
    const answers=$('.row-answers'),table=$('.hands');
    const prompt=Array.from($('.trick-copy').children);
    const fan=Array.from(prompt[0].querySelectorAll('.pocket i'));
    if(!packet){
      // When revisiting a completed game keep the answer, proof and
      // selection intact. Pull the table into the sheet in one piece.
      host.remove();
      const felt=$('.felt');
      return p=>put(felt,'translate',xy(0,(1-smooth(.161,.78,p))*h*.093));
    }
    put(chip,'visibility','hidden');
    const stow=state=>{
      board.toggleAttribute('data-dealing',state);
      host.hidden=!state;
    };
    dispose=()=>{packet.kill();stow(false)};
    return (p,d)=>{
      if(table.hidden){stow(false);return}
      packet.progress(clamp(p*1.017),true);
      host.style.setProperty('--shine',(100-p*140)+'%');
      host.style.translate=xy(0,d*smooth(.797,.982,p));
      stow(p<=.983);
      rows([answers],smooth(.834,.973,p));
      const introduce=smooth(w/h<.92?.667:.205,w/h<.92?.865:.714,p);
      rows(prompt,introduce,.152);
      const open=smooth(.12,.84,introduce);
      fan.forEach((card,i)=>{
        put(card,'transform','rotate('+((i-1)*29*open-12*(1-open))+'deg)');
      });
      put(fan[2],'rotate','y '+(165*(1-smooth(.48,.94,introduce)))+'deg');
    };
  }
  function schoolTurn(r,dy){
    r.old.finishDeal?.();
    const lead=$('.school-plate'),stamp=$('.college-print');
    const winner=$('#found .playing-card'),visibleCard=winner||$('.hand:nth-child(2) .playing-card:nth-child(4)');
    // In the optional proof view the same card lives at slot eleven.
    const origin=visibleCard?.offsetWidth?visibleCard:$('#trace>div:last-child .actual');
    const a=box(origin||$('.felt'),dy-h);
    const b=box(lead,dy),angle=Number.parseFloat(getComputedStyle(lead).rotate)||0;
    const receipt=transit(b.width,b.height);
    const front=create('traveller-side',receipt),back=create('traveller-side back',receipt);
    const face=copy(visibleCard||$('.playing-card')),card=copy(stamp);
    front.append(face,card);
    // Preserve the original two turns and hold. Only the specular line
    // and the gilding move while the printed back faces the reader.
    receipt.classList.add('card-stock');
    const foil=create('empty-set foil',back);
    const gold=node('svg',{viewBox:'0 0 200 280',class:'seal-rim'},back);
    const outline=node('circle',{cx:100,cy:140,r:46.7,pathLength:1},gold);
    const inside=node('circle',{cx:100,cy:140,r:42.9,pathLength:1},gold);
    const finish=g.timeline({paused:true,defaults:{ease:'sine.inOut'}});
    finish.addLabel('edge',.258).addLabel('seal',.431).addLabel('crest',.718)
      .fromTo(back,{'--shine':'96%'},{'--shine':'4%',duration:.47},'edge')
      .fromTo(foil,{backgroundPosition:'97% 50%'},{backgroundPosition:'3% 50%',duration:.354},'seal-=.112')
      .fromTo(outline,{attr:{'stroke-dashoffset':.21}},{attr:{'stroke-dashoffset':-1},duration:.373},'seal-=.106')
      .fromTo(inside,{attr:{'stroke-dashoffset':-.93}},{attr:{'stroke-dashoffset':.08},duration:.308},'seal-=.045')
      .fromTo(front,{'--gloss':'95%'},{'--gloss':'2%',duration:.282},'crest');
    const lines=[$('#learning-title'),...document.querySelectorAll('.study-lines>div')];
    dispose=()=>finish.kill();
    const x=clamp(a.x,.24*w,.798*w),y=clamp(a.y,h*.27,h*.65);
    put(lead,'visibility','hidden');
    if(origin)put(origin,'visibility','hidden');
    const init=origin?a.width/b.width:.38;
    const base=origin&&origin===winner?-7:0;
    return p=>{
      const from=smooth(0,.155,p),to=smooth(.712,.995,p);
      const {t,u,exchange,yaw,pitch}=ScrollMotion.cardTurn(p);
      const scale=mix(init,.86,smooth(0,.392,p))+.14*u;
      face.style.display=exchange?'none':'block';card.style.display=exchange?'grid':'none';
      project(receipt,mix(mix(a.x,x,from),b.x,to),mix(mix(a.y,y,from),b.y,to),
        scale,mix(base,-8,t)+(angle+8)*u,yaw,pitch);
      finish.progress(p,true);
      if(w<h)rows(lines,smooth(.642,.951,p),.139);
    };
  }
  // Take the actual corner print out of the school card. The sheet moves
  // underneath the lifted mark. It never divides the outgoing page in two.
  function crestToMark(r,dy){
    const plate=$('.school-plate'),stamp=$('.college-print .empty-set:last-child',plate);
    const specimen=$('.specimen'),figure=$('.finish-figure'),canvas=$('#finish');
    const cut=$('.cut'),knob=$('span',cut),labels=$('.bench-labels'),still=$('.finish-static');
    const story=$('.bench-copy'),lines=Array.from(story.children);
    const oldText=[$('#learning-title'),$('.study-lines'),$('#learning>.profile-link')];
    const a=box(stamp,dy-h),b=box(specimen,dy),words=box(story,dy);
    const narrow=words.y+words.height*.5<=b.y-b.height*.5+4;
    const angle=parseFloat(getComputedStyle(plate).rotate)||0;
    // Projection of the flat mark, from the 30° camera in finish.js.
    const width=Math.min(b.width,b.height)*.759;
    const start=.98*a.width/width;
    const backing=node('svg',{'aria-hidden':true,class:'rising-stock',viewBox:'0 0 '+w+' '+h,preserveAspectRatio:'none'});
    const fibre=node('path',{fill:'var(--color)'},backing);
    r.page.prepend(backing);
    const paper=copy(stamp);
    paper.classList.add('corner-proof');
    paper.style.width=px(width/.98);
    figure.append(paper);
    const pose={angle:angle*Math.PI/180,depth:0,turn:0,arc:0,develop:0,scan:0};
    const track={lift:0,land:0,leave:0,stock:0,copy:0,settle:0};
    const tl=g.timeline({paused:true,defaults:{ease:'sine.inOut'}});
    tl.addLabel('pick',.036).addLabel('polish',.21).addLabel('inspect',.652)
      .to(track,{leave:1,duration:.76},0)
      .to(track,{lift:1,duration:.682},'pick')
      .to(track,{land:1,duration:narrow?.599:.697},narrow?.193:.08)
      .to(track,{stock:1,duration:narrow?.69:.777},narrow?.064:.088)
      .to(pose,{depth:1,duration:.403},'pick+=.068')
      .to(pose,{turn:1,duration:.682},'pick+=.092')
      .to(pose,{develop:1,duration:.347},'polish')
      .to(track,{copy:1,duration:narrow?.406:.55},narrow?.534:.433)
      .to(pose,{scan:1,duration:.324},'inspect')
      .to(track,{settle:1,duration:.181},.819);
    put(r.page,'backgroundColor','transparent');
    put(stamp,'visibility','hidden');
    put(knob,'transition','none');
    canvas.printPose=pose;
    dispose=()=>{
      tl.kill();backing.remove();paper.remove();delete canvas.printPose;
    };
    return (p,d)=>{
      tl.progress(p,true);
      pinBoth(r,d);
      const {lift,land,leave,stock,settle}=track,arc=Math.sin(Math.PI*lift);
      const rise=h*(narrow?.122:.209)*leave;
      const x=mix(a.x,b.x,lift)+arc*w*(narrow?.094:.041);
      const y=mix(a.y-rise,b.y,lift)-arc*h*(narrow?.112:.053);
      const scale=mix(start,1,land)+.035*Math.sin(land*Math.PI);
      const swing=angle*(1-pose.turn)-13*arc;
      pose.arc=arc;
      const live=canvas.classList.contains('ready');
      const flip=live?0:180*smooth(.275,.547,p);
      const face=!live&&flip<90;
      const slip=smooth(.151,.653,p);
      put(plate,'translate',xy(narrow?0:-slip*w*.05,-rise-(narrow?.049:.236)*h*slip));
      // The card's rotate property belongs to hover. Use a separate
      // transform so a refresh cannot include the previous slip twice.
      put(plate,'transform','rotate('+(-slip*(narrow?5:10))+'deg)');
      for(const text of oldText){
        const shift=narrow&&text===oldText[0]?rise+h*.066*slip:rise*(narrow?.58:1.72);
        put(text,'translate',xy(0,-shift));
      }
      put(r.old,'pointerEvents',p>.37?'none':'');
      put(r.page,'pointerEvents',p<.88?'none':'');
      // A single continuous edge is pulled up underneath the print.
      const edge=mix(h+3,-3,stock),bow=Math.sin(Math.PI*stock)*Math.min(w*.181,h*.132);
      fibre.setAttribute('d','M-2 '+(edge+bow*.32)+' C'+w*.31+' '+(edge+bow*.16)+' '+w*.53+' '+(edge-bow*1.76)+' '+(w+2)+' '+(edge-.21*bow)+' V'+(h+2)+' H-2Z');
      put(specimen,'transform','translate('+px(x-b.x)+','+px(y-b.y)+') scale('+scale+')');
      put(figure,'transform',live?'':'perspective(1500px) rotate('+swing+'deg) rotateY('+(face?flip:flip-180)+'deg)');
      put(still,'visibility',face?'hidden':'');
      paper.hidden=!face;
      put(cut,'scale','1 '+smooth(.665,.873,p));
      put(knob,'scale',String(settle));
      put(labels,'clipPath',settle===1?'':'inset(0 0 '+(1-settle)*100+'% 0)');
      put(story,'visibility',track.copy===0?'hidden':'');
      if(narrow)rows(lines,track.copy,.18);
      else put(story,'translate',xy(0,(h-words.y+words.height*.5+12)*(1-track.copy)));
    };
  }
  // No interlude or added distances. The existing tunnel comes into view
  // a little ahead of the natural scroll, then rests on its sticky origin.
  // The material divider is the only edge in this turn. Move its intact
  // model to the lens, split through it, and let the camera travel between
  // the two polished sections. All poses are functions of scroll position.
  function markToCurves(r,dy){
    const arrival={k:0,x:w*.5,y:h*.5,progress:0};
    const maths=$('.math-cover .math-copy'),legend=$('.math-foot'),shadow=$('.math-focus');
    const view=$('.math-stage'),table=$('.bench'),story=$('.bench-copy');
    const specimen=$('.specimen'),figure=$('.finish-figure'),canvas=$('#finish');
    const cut=$('.cut'),knob=$('span',cut),labels=$('.bench-labels'),input=$('#compare');
    const a=box(specimen,dy-h),left=a.x-a.width*.5,top=a.y-a.height*.5;
    const printed=$('.finish-static');
    const still=Array.from(figure.querySelectorAll('.finish-static img'));
    const doors=create('seam-leaves',table),A=create('seam-half left-edge',doors),B=create('seam-half right-edge',doors);
    const small=a.y-a.height*.5>box(story,dy-h).y;
    const pose={w,h,base:Math.min(a.width,a.height),figureWidth:a.width,cx:a.x,cy:a.y,
      align:0,part:0,gap:0,travel:0,progress:0};
    doors.style.cssText='height:'+h+'px;top:'+px(table.offsetHeight-h);
    put(r.old,'backgroundColor','transparent');put(r.old,'zIndex','3');
    put(r.old,'pointerEvents','none');put(input,'pointerEvents','none');
    put(table,'isolation','isolate');put(specimen,'zIndex','2');
    put(view,'backgroundColor','#f4f1e8');
    put(knob,'transition','none');
    // Lay the larger projection over the previous viewport with an identical
    // pixel-to-world scale. Keep no-WebGL images in their original frame.
    put(figure,'left',px(-left));put(figure,'top',px(-top));
    put(figure,'width',px(w));put(figure,'height',px(h));
    put(printed,'left',px(left));put(printed,'top',px(top));
    put(printed,'width',px(a.width));put(printed,'height',px(a.height));
    canvas.gatePose=pose;
    const guide=specimen.userCut??.16;
    dispose=()=>{
      doors.remove();delete canvas.gatePose;window.EpisodeMath?.enter(null);
    };
    return (progress,d)=>{
      const align=smooth(.006,.258,progress),part=smooth(.265,.999,progress),travel=part*part;
      const gap=(w*.516+Math.min(w,h)*.222)*(.37*part+.63*travel);
      const l=mix(a.x,w*.5,align),k=mix(a.y,h*.5,align);
      Object.assign(pose,{align,part,travel,gap,cx:l,cy:k,progress});
      pinPage(r.old,h-d);
      pinPage(view,-d,true);
      const ready=smooth(.67,.972,progress);
      put(maths,'translate',xy(0,h*.13*(1-ready)));
      put(maths,'clipPath',ready===1?'':'inset(0 -8% '+100*(1-ready)+'% -8%)');
      put(legend,'translate',xy(0,h*.18*(1-smooth(.73,.998,progress))));
      put(shadow,'visibility',progress<.845?'hidden':'');
      arrival.progress=progress;arrival.k=smooth(.461,.956,progress);
      window.EpisodeMath?.enter(arrival);
      const retreat=smooth(.0,.215,progress);
      put(story,'translate',small?xy(0,-h*.67*retreat):xy(-w*.476*retreat,0));
      put(labels,'translate',xy(0,h*.29*retreat));
      put(cut,'top',px(k-top-mix(a.height,h,align)*.5));
      put(cut,'height',px(mix(a.height,h,align)));
      put(cut,'left',px(l-left+(guide-.5)*a.width*(1-align)));
      put(cut,'visibility',part>0?'hidden':'visible');
      put(knob,'scale',String(1-smooth(.062,.212,progress)));
      A.style.transform='translate3d('+px(-gap)+',0,0)';
      B.style.transform='translate3d('+px(gap)+',0,0)';
      doors.style.setProperty('--lit',String(smooth(.155,.31,progress)*(1-smooth(.68,.937,progress))));
      if(!canvas.classList.contains('ready')){
        const amount=mix(guide,.5,align)*100,scale=1+align*.19+travel*1.43;
        for(const [i,img] of still.entries()){
          const sign=i?-1:1;
          put(img,'clipPath',i?'inset(0 '+(100-amount)+'% 0 0)':'inset(0 0 0 '+amount+'%)');
          put(img,'transform','translate('+px(l-a.x+sign*gap)+','+px(k-a.y)+') perspective(950px) rotateY('+sign*part*48+'deg) scale('+scale+')');
        }
      }
    };
  }
  function curvesToLight(r,dy){
    const view=$('.flight-view'),stage=r.old,stageBG=$('.math-sky');
    const root=$('#math'),last=$('.math-sign'),legend=$('.math-foot');
    const list=[$('.awards h3'),...document.querySelectorAll('.gold li'),$('.bpa')];
    // On narrow screens the bottom row must lead a downward exit. This
    // preserves line spacing at every scroll position, in either direction.
    const down=w<=h||(w<=780&&h>=600);
    if(down)list.reverse();
    const backing=node('svg',{'aria-hidden':'true',class:'iris-field',viewBox:'0 0 '+w+' '+h,preserveAspectRatio:'none'});
    const edge=node('path',{fill:'#092820','fill-rule':'evenodd',d:'M0 0H'+w+'V'+h+'H0Z'},backing);
    stage.prepend(backing);
    const shot={progress:0,edge,width:w,height:h};
    view.gatePose=shot;
    put(root,'backgroundColor','transparent');put(root,'zIndex','3');
    put(root,'pointerEvents','none');put(stage,'pointerEvents','none');
    put(stage,'backgroundColor','transparent');put(stageBG,'visibility','hidden');
    put(view,'backgroundColor','#070a18');
    dispose=()=>{
      window.EpisodeMath?.depart(null);delete view.gatePose;backing.remove();
    };
    return(p,d)=>{
      const exit=smooth(0,.358,p);
      pinPage(stage,h-d);pinPage(view,-d,true);
      put(last,'translate',xy(-w*.18*exit,0));
      put(legend,'translate',xy(0,h*.18*exit));
      for(const [i,line] of list.entries()){
        const leave=smooth(.01+i*.012,.278+i*.013,p);
        put(line,'translate',down?xy(0,h*.73*leave):xy(w*.55*leave,0));
      }
      shot.progress=p;
      window.EpisodeMath?.depart(shot);
    };
  }
  function through(r,dy){
    const dest=$('.end-lead .wordmark'),b=box(dest,dy),source=$('.exit-sign');
    const still=html.classList.contains('still-flight'),width=source.offsetWidth;
    const held=transit(b.width,b.height);
    create('held-mark',held).append(copy($('.empty-set',dest)));
    const hello=$('.again'),heading=$('.end-lead h2');
    put(dest,'visibility','hidden');put(source,'display','none');
    return (p,d)=>{
      // Keep the tunnel depth suspended as the final page comes up past it.
      const land=smooth(.391,.946,p);
      const angle=17*Math.sin(Math.PI*land);
      const x=mix(w*.5,b.x,smooth(.242,.754,p)),y=mix(h*.5,b.y+d,smooth(.486,.956,p));
      put(r.old,'translate',xy(0,(h-d)*.834));
      put(hello,'translate',xy(0,-h*.061*smooth(0,.26,p)));
      project(held,x,y,mix(width/b.width,1,land)*(still?smooth(.001,.29,p):1),angle);
      put(heading,'translate',xy(0,h*.078*(1-smooth(.418,.872,p))));
    };
  }
  const functions={studio:holdOpening,vex:passToField,downhill:mapToTrail,magic:toTable,learning:schoolTurn,math:markToCurves,process:crestToMark,flight:curvesToLight,end:through};
  function rest(){
    if(!active)return;
    dispose?.();dispose=carry=null;
    for(const [el,rules]of saved)for(const [k,v]of rules)el.style[k]=v;
    saved.clear();stage.replaceChildren();stage.removeAttribute('data-for');
    lip.remove();active=null;
  }
  function begin(r,dy){
    active=r;stage.dataset.for=r.id;
    if(r.edge){
      lip.dataset.turn=r.id;
      lip.setAttribute('viewBox','0 0 '+w+' '+h);
      lip.style.height=px(h);r.page.append(lip);
    }
    carry=(functions[r.id]||fixedFolio)(r,dy);
  }
  function seam(r,p){
    const a=Math.sin(Math.PI*p)*Math.min(w,h),dir=r.edge>0?p:1-p;
    const mx=w*(.25+.5*dir),y=a*.081;
    const path='M0 '+(.069*a*dir)+' C'+w*.16+' '+a*.117+' '+(mx-w*.144)+' '+y+' '+mx+' '+y+' S'+w*.93+' '+a*.151+' '+w+' '+a*.079*(1-dir);
    // Keep each natural anchor fixed. Only the outgoing background trails
    // the edge. The actor does not inherit this displacement.
    put(r.old,'translate',xy(0,a*.134));
    put(r.page,'clipPath','path("'+path+' L'+w+' '+(r.height+3)+' L0 '+(r.height+3)+' Z")');
    lee.setAttribute('d',path);lee.setAttribute('stroke-width',String(.028*a));
    line.setAttribute('d',path);line.setAttribute('stroke-width',String(Math.min(3,a*.005)));
    lip.style.opacity=String(.79*Math.sin(p*Math.PI));
  }
  function paint(){
    if(!enabled||!h||reading)return;
    const y=scrollY;
    const r=folds.find(s=>s.top>y+.49&&s.top<y+h-.49);
    if(r!==active)rest();
    if(!r)return;
    const dy=r.top-y,p=chapterProgress(r.top,y,h);
    if(!active)begin(r,dy);
    if(r.edge)seam(r,p);
    carry?.(p,dy);
  }
  function measure(){
    if(!enabled)return;
    reading=true;rest();anchors.clear();
    w=document.documentElement.clientWidth;h=phone?.height||innerHeight;
    for(const r of folds){
      r.top=absolute(r.base);r.height=r.page.offsetHeight;
      if(phone)anchors.set(r.base,r.top);
    }
    reading=false;paint();
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;measure()});
  }
  function toggle(){
    const next=!html.classList.contains('paused');
    if(next===enabled)return;
    enabled=next;html.classList.toggle('bound',next);
    scroll?.kill();rest();
    if(!next){anchors.clear();return}
    measure();
    scroll=ST.create({trigger:$('main'),start:0,end:'max',onUpdate:paint,onRefresh:measure,invalidateOnRefresh:true});
  }
  const ro=new ResizeObserver(schedule);
  for(const r of folds)ro.observe(r.base);
  ro.observe($('#flight'));ro.observe($('.opening'));ro.observe($('#studio'));
  const changes=new MutationObserver(records=>{
    toggle();
    if(records.some(r=>r.attributeName!=='class'||(r.oldValue||'').includes('still-flight')!==html.classList.contains('still-flight')))schedule();
  });
  changes.observe(html,{attributeFilter:['lang','class'],attributeOldValue:true});
  changes.observe($('#inspection'),{attributeFilter:['open']});
  if(phone){
    html.addEventListener('episode:beforefit',()=>{
      if(!enabled)return;
      reading=true;rest();anchors.clear();
    });
    html.addEventListener('episode:fit',measure);
  }
  else addEventListener('resize',schedule,{passive:true});
  addEventListener('pageshow',schedule);
  document.fonts.ready.then(schedule);
  addEventListener('pagehide',e=>{
    if(e.persisted)return;
    enabled=false;scroll?.kill();ro.disconnect();changes.disconnect();rest();stage.remove();
    cancelAnimationFrame(frame);removeEventListener('resize',schedule);removeEventListener('pageshow',schedule);
  });
  toggle();
})();
