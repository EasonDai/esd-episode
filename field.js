/* Override choreography. Every object is evaluated from the requested time.
   Scrubbing backwards, jumping or replaying therefore needs no physics reset.
   The programme supplies timing and order. Pick/settle and drum curves are
   estimates between marks, not extra measurements or a scoring engine. */
((root,init)=>{
  if(typeof module==='object'&&module.exports)module.exports=init;
  else root.episodeRun=init(root.episodeDrive,root.episodeTrack);
})(globalThis,(drive,observations)=>{
  'use strict';
  const {poses,actions,loads,switches}=drive;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const mix=(a,b,u)=>a+(b-a)*u;
  function smooth(a,b,t){
    const f=clamp((t-a)/(b-a));
    return f*f*(3-2*f);
  }
  function index(array,t){
    let lo=0,hi=array.length;
    while(lo+1<hi){
      const mid=(lo+hi)>>1;
      if(array[mid][0]<=t)lo=mid;else hi=mid;
    }
    return lo;
  }
  function sample(t){
    const i=Math.min(index(poses,t),poses.length-2);
    const a=poses[i],b=poses[i+1],f=clamp((t-a[0])/(b[0]-a[0]));
    const k=index(observations,t),delta=(b[3]-a[3]+540)%360-180;
    return {index:i,fraction:f,x:mix(a[1],b[1],f)/1000,y:mix(a[2],b[2],f)/1000,
      heading:a[3]+f*delta,lift:mix(a[4],b[4],f),grip:mix(a[5],b[5],f),mark:k,
      action:observations[k][4]};
  }
  const sourceCup={W1:285,W2:300,W3:286,W4:289,W5:294,W6:297,W7:284,W8:276,
    D1:272,D2:274,D3:267,D4:271,R1:279,R2:287,R3:292,R4:283};
  const targets={A:357,J:2331,B:399,C:2169,K:2332,F:797,H:2178,M:459};
  const counts={YR:0,YB:0,Cup:0};
  const supplies=loads.map(([t,zone,kind,cup])=>({
    zone,t,pin:kind+'_'+(++counts[kind]),cup:cup?'Cup_'+(++counts.Cup):null
  }));
  function placements(m){
    const levels={};
    return actions.map(([source,goal,take,drop])=>{
      const stock=source[0]==='L'?supplies[Number(source.slice(1))-1]:null;
      const bare=source[0]==='R'||source==='W3'||source==='W5'||source==='pre'||(stock&&!stock.cup);
      const cup=stock?stock.cup:sourceCup[source];
      const pin=source==='pre'?'preload':stock?stock.pin:m.initial[cup];
      const ids=bare?[pin]:[cup,pin],slot=targets[goal],start=levels[slot]||0;
      if((start===0)!==!!bare)throw Error('Mismatched tower sequence');
      levels[slot]=start+ids.length;
      const goalPos=m.slots[slot];
      return {goal,source,slot,take,drop,stock,pieces:ids.map((id,i)=>{
        const dz=bare?m.gripBias:(i-.5)*m.pitch;
        const spawn=stock?[m.spawn[stock.zone][0],m.spawn[stock.zone][1],m.spawn[stock.zone][2]+i*m.pitch]:null;
        const placement=[goalPos[0],goalPos[1],goalPos[2]+(start+i)*m.pitch];
        const appear=stock?stock.t+(i||bare?44:0):0;
        return {id,dz,spawn,placement,appear,pin:i===ids.length-1};
      })};
    });
  }
  function state(move,t){
    if(t<move.take)return 'waiting';
    if(t<move.drop)return 'held';
    return t<move.drop+10?'settling':'placed';
  }
  // The two drum meshes face opposite directions. Their original UVs have
  // red next on L/B and blue next on R/T under the same local X rotation.
  function drums(t){
    return switches.map(([side,from,to])=>{
      const f=smooth(from,to,t);
      return {side,turn:-2*Math.PI/3*f,colour:f<.5?'Y':('LB'.includes(side)?'R':'B')};
    });
  }
  function tally(t){
    let pins=0,cups=0;
    for(const [id,,take,drop]of actions){
      if(t<drop+10)continue;
      pins++;if(id!=='pre'&&id!=='L1'&&id!=='W3'&&id!=='W5'&&id[0]!=='R')cups++;
    }
    return {pins,cups};
  }
  function setup(T,m,nodes,byId,setPose){
    const byName=new Map(nodes.map(n=>[n.name,n]));
    for(const name of m.stock)byName.get(name).visible=false;
    const hand=byId.get(1196);
    const holding=new T.Vector3().fromArray(m.holding);
    const spot=new T.Vector3(),axis=new T.Vector3(1,0,0);
    function grabAnchor(to){
      hand.updateWorldMatrix(true,false);
      return to.copy(holding).applyMatrix4(hand.matrixWorld);
    }
    const moves=placements(m);
    for(const move of moves){
      const pos=sample(move.drop);
      setPose(pos,false,pos.lift,pos.grip);
      move.release=grabAnchor(new T.Vector3());
      for(const p of move.pieces){
        const o=p.node=typeof p.id==='number'?byId.get(p.id):byName.get(p.id);
        if(!o)throw Error('Missing C3 visual');
        if(p.spawn)o.position.fromArray(p.spawn);
        p.rest=o.position.clone();p.goal=new T.Vector3().fromArray(p.placement);
        p.lip=move.release.clone();p.lip.z+=p.dz;
        o.traverse(child=>{if(child.isMesh)child.castShadow=true});
      }
    }
    const rollers=Object.entries(m.rollerAxes).map(([side,id])=>{
      const node=byId.get(id);
      return {side,node,base:node.quaternion.clone()};
    });
    const gates=['A','B'].map(z=>{
      const gate=byName.get('slider_'+z);
      // C3's exported assembly is Z-up. The side loader lifts vertically,
      // without changing its distance to the wall or to the waiting robot.
      return {gate,rest:gate.position.z,events:moves.filter(e=>e.stock?.zone===z)};
    });
    const carry=new T.Vector3();
    function apply(t){
      grabAnchor(spot);
      for(const e of moves){
        const phase=state(e,t);
        for(const p of e.pieces){
          const o=p.node;
          o.visible=t>=p.appear;
          if(!o.visible){o.position.copy(p.rest);continue}
          if(phase==='placed')o.position.copy(p.goal);
          else if(phase==='held'){
            carry.copy(spot);carry.z+=p.dz;
            if(e.take===0)o.position.copy(carry);
            else o.position.lerpVectors(p.rest,carry,smooth(e.take,e.take+6,t));
          }else if(phase==='settling'){
            const f=(t-e.drop)/10;
            o.position.lerpVectors(p.lip,p.goal,smooth(0,.88,f));
            // Settle under gravity, with a very small rebound on the rim.
            const s=f<.84?Math.pow(f/.84,2):1;
            o.position.z=mix(p.lip.z,p.goal.z,s)+(f<.84?0:.0025*Math.sin(Math.PI*(f-.84)/.16));
          }else{
            o.position.copy(p.rest);
            if(e.stock)o.position.z+=.065*(1-smooth(p.appear,p.appear+14,t));
          }
        }
      }
      const colors=drums(t);
      for(const {node,side,base} of rollers){
        node.quaternion.copy(base).multiply(spin.setFromAxisAngle(axis,colors.find(c=>c.side===side).turn));
      }
      for(const {gate,rest,events} of gates){
        let f=0;
        for(const e of events)f=Math.max(f,smooth(e.stock.t-15,e.stock.t+25,t)*(1-smooth(e.take+10,e.take+53,t)));
        gate.position.z=rest+m.gateTravel*f;
      }
    }
    const spin=new T.Quaternion();
    return {apply,moves,rollers,gates};
  }
  return {poses,switches,sample,placements,state,drums,setup,tally};
});
