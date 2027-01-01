/* Original letterpress faces. Keep pips as paths so Apple/Android emoji
   fonts cannot unexpectedly recolour a black suit. */
(() => {
  const symbols=[
    'M-6.1-1.6A6.2 6.2 0 1 1 5.3-2.3A6.12 6.12 0 1 1 1.34 5Q1.52 9.4 5 11H-5Q-1.5 9.5-1.34 5A6.12 6.12 0 1 1-6.1-1.6Z',
    'M0-12Q3-6 9.77 0Q3 6 0 12Q-3 6-9.77 0Q-3-6 0-12Z',
    'M0-12C-4.6-6.2-11.3-3.3-11.3 2.5C-11.3 9-3.9 10-1.27 5Q-1.5 9.5-5 11H5Q1.5 9.5 1.27 5C3.9 10 11.3 9 11.3 2.5C11.3-3.3 4.6-6.2 0-12Z',
    'M0 11.6C-4.8 5.9-11.2 1.72-11.2-4.35C-11.2-11.5-3.3-13.3 0-7.2C3.3-13.3 11.2-11.5 11.2-4.35C11.2 1.72 4.8 5.9 0 11.6Z'
  ];
  const pair=y=>[[34,y],[66,y]];
  const arrangements=[
    [],[[50,70]],[[50,33],[50,107]],[[50,28],[50,70],[50,112]],
    [...pair(31),...pair(109)],[...pair(31),[50,70],...pair(109)],
    [...pair(30),...pair(70),...pair(110)],
    [...pair(30),[50,49],...pair(70),...pair(110)],
    [...pair(30),[50,49],...pair(70),[50,91],...pair(110)],
    [...pair(26),...pair(55),[50,70],...pair(85),...pair(114)],
    [...pair(26),[50,41],...pair(55),...pair(85),[50,99],...pair(114)]
  ];
  function pip(s,x,y,scale=1,flip=false){
    return '<path fill="currentColor" transform="translate('+x+' '+y+') scale('+scale+(flip?' -'+scale:'')+')" d="'+symbols[s]+'"/>';
  }
  const rotate=v=>'<g transform="rotate(180 50 70)">'+v+'</g>';
  function court(n,s){
    const crown=n===13?'M38 29L33 11 44 20 51 9 58 20 67 11 62 29Z':
      n===12?'M36 29Q35 21 42 19Q42 12 50 15Q59 12 59 19Q69 21 63 29Z':
        'M38 29L26 16 58 17Q68 18 70 27L62 30Z';
    const half='<path d="M23 74V57L46 45H58L76 62V72Z" fill="#18395b"/>'+
      '<path d="M35 32L40 46 32 58 54 53 64 41 61 24Z" fill="#192941"/>'+
      '<path d="M45 29H61V34L65 40 60 41V48H54L46 43 40 37Z" fill="#fff1d8" stroke="#202333" stroke-width="1.25"/>'+
      '<path d="M51 34H60M59 44H55M38 48L64 71" stroke="#18223a" stroke-width="1.4"/>'+
      '<circle cx="56" cy="36" r="1.1" fill="#202333"/>'+
      '<path d="'+crown+'" fill="#e4ad4c" stroke="#192941" stroke-width="1.4"/>'+
      '<path d="M36 25H64L63 30H37Z" fill="#ba3528"/>'+
      '<path d="M48 50L73 71H55L30 54Z" fill="#d34027"/>'+
      '<path d="M37 57 53 70M50 59 64 70" stroke="#f4c054" stroke-width="3"/>'+
      '<path d="M22 57 34 60 49 77H34L22 67Z" fill="#e6ae46"/>'+
      pip(s,72,44,.43)+(n===13?'<path d="M49 43 56 47 61 48 53 56Z" fill="#151d38"/>':'');
    return half+rotate(half)+'<path d="M50 61 59 70 50 79 41 70Z" fill="#edbe65" stroke="#faf2d3"/>'+pip(s,50,70,.43);
  }
  function print(i,rank){
    const n=Math.floor(i/4)+1,s=i%4;
    const corner='<text x="13.5" y="23" text-anchor="middle" font-size="'+(n===10?17.5:21)+'" letter-spacing="-1.3" fill="currentColor">'+rank+'</text>'+pip(s,13.5,33,.51);
    const inside=n>10?court(n,s):arrangements[n].map(([x,y])=>pip(s,x,y,n===1?2.32:n<4?1.25:n<6?1:.83,y>70)).join('');
    const simple='<text x="7" y="34" font-size="35" letter-spacing="-2.2" fill="currentColor">'+rank+'</text>';
    return '<svg class="face-ink" viewBox="0 0 100 140" aria-hidden="true" focusable="false"><g class="full-face">'+corner+rotate(corner)+inside+'</g><g class="mini-face">'+simple+rotate(simple)+pip(s,50,70,2.13)+'</g></svg>';
  }
  function dealer(stage){
    const g=window.gsap,F=window.Flip;
    const layer=stage.querySelector('.sleight');
    const table=stage.querySelector('.hands');
    const paused=()=>document.documentElement.classList.contains('paused')||!g;
    let active=null,stop=null;
    function clear(){
      layer.replaceChildren();
      stage.classList.remove('trading');
      table.style.opacity='';
      stop=null;active=null;
    }
    function finish(){
      if(!active)return;
      const done=stop;active.kill();clear();done?.();
    }
    function clone(face,where=layer){
      const sheet=document.createElement('div');
      sheet.className='flight-card';
      sheet.innerHTML='<div class="turning"><div class="face-side"></div><div class="reverse-side"></div></div>';
      const copy=face.cloneNode(true);
      copy.removeAttribute('data-face');copy.removeAttribute('style');
      sheet.querySelector('.face-side').append(copy);
      where.append(sheet);
      return sheet;
    }
    const snapshot=els=>{
      const state=F?.getState(els,{simple:true});
      return els.map(el=>state?.getElementState(el)?.bounds||el.getBoundingClientRect());
    };
    // A physical packet opens around one pivot, fans out and is dealt by
    // columns. The scroll driver and a direct jump use the same choreography.
    // Keep the face DOM in place for the row-reading algorithm and keyboard.
    function fan({faces,host,origin,centre,targets,delay=0}){
      const cw=targets[0].width,ch=targets[0].height;
      const room=Math.min(stage.clientWidth,innerWidth*.92);
      const size=clamp(room/715,.43,1.35);
      const mid=centre,span=room*.398;
      const packetScale=Math.min(2.02,innerHeight*.255/ch,room*.28/cw);
      const opening=origin?origin.width/cw:1.36;
      const top=origin||{x:mid.x,y:mid.y+22*size};
      const rows=faces.map((face,i)=>{
        const sheet=clone(face,host),flip=sheet.firstChild,r=targets[i];
        const k=i-10,j=k/10,angle=j*1.13,depth=20-i;
        const q=depth*size*.52;
        const castX=mid.x+Math.sin(angle)*span;
        const castY=mid.y+.106*room-(Math.cos(angle)-.52)*.405*room;
        g.set(sheet,{xPercent:-50,yPercent:-50,width:cw,height:ch,zIndex:i+10,
          x:top.x-q*.1,y:top.y+q*.12,rotation:origin?9:-9,scale:opening,force3D:true});
        g.set(flip,{rotationY:-180,transformOrigin:'50% 50%'});
        return {i,j,k,sheet,flip,q,fx:castX,fy:castY,x:r.left+cw*.5,y:r.top+ch*.5};
      });
      const t=g.timeline({paused:true,defaults:{overwrite:false}});
      t.addLabel('lift',0).addLabel('spread',delay+.19).addLabel('break',delay+.687)
        .addLabel('land',delay+1.315);
      for(const {i,j,k,sheet,flip,q,fx,fy,x,y} of rows){
        const pull=.006*Math.abs(k),open=.0062*i;
        const pop=.0065*i+.018*(i%3);
        const float=delay+.688+pop;
        const length=.454+.033*(2-i%3);
        t.to(sheet,{x:mid.x+q*.35,y:mid.y+q*.41,z:i*size*.45,scale:packetScale,
            rotation:-9+j*.78,duration:delay+.284,ease:'power2.inOut'},pull)
          .to(sheet,{x:fx,y:fy,z:(18-Math.abs(k)*1.7)*size,scale:packetScale*.93,rotation:63*j,
            duration:.38,ease:'power3.inOut'},'spread+='+(.11+open))
          .to(flip,{rotationX:-13+j*7,duration:.38,ease:'power2.inOut'},'spread+='+(.11+open))
          .to(sheet,{x:x,y:y,rotation:0,scale:1,duration:length,ease:'power3.inOut'},float)
          .to(sheet,{z:(66+11*Math.cos(j*Math.PI))*size,duration:length*.43,ease:'sine.out'},float)
          .to(sheet,{z:0,duration:length*.57,ease:'power2.in'},float+length*.43)
          .to(flip,{rotationY:0,rotationX:0,duration:length*.82,ease:'power2.inOut'},float+.023)
          .fromTo(flip,{y:0},{y:-(11+Math.abs(k)*.83)*size,duration:length*.34,ease:'power2.out',repeat:1,yoyo:true,immediateRender:false},float+.055);
      }
      return t;
    }
    function openTable(faces,done){
      const box=stage.getBoundingClientRect();
      const targets=snapshot(faces).map(b=>({width:b.width,height:b.height,left:b.left-box.left,top:b.top-box.top}));
      const mid=targets[10];
      stop=done;
      const t=active=fan({faces,targets,centre:{x:mid.left+mid.width*.5,y:mid.top+mid.height*.5},host:layer});
      t.eventCallback('onComplete',()=>{clear();done()});t.play(0);
      return t;
    }
    // The card on the table remains the accessible source of truth. Ghosts
    // exist only during travel, in a common perspective outside the three
    // stacking contexts, and are removed atomically at the landing frame.
    function travel({faces,update,done,selected=-1,winner,first=false}){
      finish();
      if(paused()||!stage.clientWidth){update();done();return}
      const win=!!winner;
      const old=first?null:snapshot(faces);
      stage.classList.add('trading');
      update();
      if(first)return openTable(faces,done);
      const box=stage.getBoundingClientRect(),w=box.width,h=box.height;
      const targets=win?null:snapshot(faces);
      const answer=win?stage.querySelector('#found').getBoundingClientRect():null;
      const cw=old[0].width,ch=old[0].height;
      const size=clamp(w/710,.48,1.18);
      const states=faces.map((face,i)=>{
        const current=old[i];
        const to=targets?.[i];
        const row=i%3,col=Math.floor(i/3);
        const group=selected<0?0:(row-selected+4)%3-1;
        const depth=group*7+col;
        const sheet=clone(face);
        const flip=sheet.firstChild;
        const q=col-3;
        const stackX=w*.525+group*cw*1.35+q*1.8*size;
        const stackY=h*.5-.013*w+q*.8*size+Math.abs(group)*cw*.16;
        const piledX=w*.53+q*.8*size;
        const piledY=h*.5+depth*.7*size;
        g.set(sheet,{width:cw,height:ch,xPercent:-50,yPercent:-50,zIndex:win&&winner===face?55:depth+10,
          x:current.left+current.width/2-box.left,y:current.top+current.height/2-box.top,
          z:0,rotation:0});
        g.set(flip,{rotationY:0,transformOrigin:'50% 50%'});
        return {sheet,flip,q,group,col,face,i,stackX,stackY,piledX,piledY,
          toX:to?to.left+to.width/2-box.left:0,toY:to?to.top+to.height/2-box.top:0};
      });
      stop=done;
      const tl=active=g.timeline({onComplete:()=>{clear();done()}});
      tl.addLabel('take',0).addLabel('cut',.38).addLabel('deal',.595).addLabel('reveal',.725);
      for(const a of states){
        const {sheet,flip,q,group,col,face,i,stackX,stackY,piledX,piledY,toX,toY}=a;
        const start=.012*col+(group===0?0:.041);
        tl.to(sheet,{z:(group===0?55:30)*size,duration:.16,ease:'power2.out'},start)
          .to(sheet,{x:stackX,y:stackY,rotation:group*14-7+q*1.66,duration:.37,ease:'power3.inOut'},start)
          .to(flip,{rotationY:-180,rotationX:-9,rotationZ:-5*group,duration:.36,ease:'power2.inOut'},start+.02)
          .to(sheet,{z:(6-col+7*(group+1))*1.38*size,duration:.206,ease:'power2.in'},start+.16)
          .to(sheet,{x:piledX,y:piledY,rotation:-9+.38*q,duration:.245,ease:'power2.inOut'},'cut+='+(.017*(group+1)+.005*col))
          .to(flip,{rotationX:0,rotationZ:0,duration:.24,ease:'sine.out'},'cut');
        if(!win){
          // Deal in vertical columns. The rotation follows a shorter path
          // than the translation and the paper settles on contact.
          const idx=Math.round((toX/w)*6.3)*3+Math.round(toY/h*2);
          const cast=.0126*idx;
          const launch='deal+='+cast;
          tl.to(sheet,{x:toX,rotation:0,duration:.455,ease:'power3.out'},launch)
            .to(sheet,{y:toY,z:0,duration:.47,ease:'power2.out'},launch)
            .to(flip,{rotationY:0,rotationX:0,rotationZ:0,duration:.38,ease:'power2.inOut'},launch)
            .fromTo(sheet.firstChild,{y:0},{y:-(14+Math.abs(q)*2.8)*size,duration:.17,ease:'power2.out',yoyo:true,repeat:1,immediateRender:false},launch);
        }else if(face===winner){
          // The other twenty open into a fan under the suspended result.
          const ratio=answer.width/cw;
          const cx=answer.left+answer.width/2-box.left,cy=answer.top+answer.height/2-box.top;
          tl.to(sheet,{x:cx,y:cy,z:112*size,scale:ratio*.94,rotation:9,duration:.47,ease:'power3.inOut',zIndex:65},'reveal')
            .to(flip,{rotationY:0,rotationX:0,duration:.615,ease:'power3.inOut'},'reveal+=.235')
            .to(sheet,{z:0,scale:ratio,rotation:-7,duration:.52,ease:'back.out(1.33)'},'reveal+=.435');
        }else{
          const n=(i-10)/10;
          const dx=Math.sin(n*.93)*w*.454;
          const dy=(1-Math.cos(n*.93))*w*.353;
          tl.to(sheet,{x:w*.5+dx,y:h*.39+dy,z:0,rotation:n*51,duration:.51,ease:'power3.out'},'reveal+='+Math.abs(n)*.098)
            .to(sheet,{x:w*.5+dx*.62,y:h*.52+dy*.56,opacity:0,scale:.83,duration:.31,ease:'power2.in'},'reveal+=.605');
        }
      }
      return tl;
    }
    const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
    let width=0;
    new ResizeObserver(()=>{
      if(width && Math.abs(stage.clientWidth-width)>2)finish();
      width=stage.clientWidth;
    }).observe(stage);
    return {travel,finish,fan,snapshot,get active(){return !!active}};
  }
  window.EpisodeCards={print,dealer};
})();
