/* ESD_Episode / A continuous sculpture, built from analytic curves.
   Each stop stores a moving orthonormal frame for the same set of fins.
   Scroll rearranges their positions and orientations in three dimensions. */
(()=>{
  'use strict';
  const tau=Math.PI*2, {cos,sin,pow}=Math;
  const point=(kind,t,j)=>{
    if(kind===0)return [sin(t)+2*sin(2*t),cos(t)-2*cos(2*t),-sin(3*t)];
    if(kind===1)return [2.14*cos(t),2.14*sin(t),0];
    if(kind===2){
      const a=t+tau*j/3,r=2.14+.86*cos(a);
      return [r*cos(t),r*sin(t),.86*sin(a)];
    }
    const r=2.05+.81*cos(7*t);
    return [r*cos(t),r*sin(t),.88*sin(7*t)];
  };
  function stops(T,count){
    const v=(...p)=>new T.Vector3(...p);
    return [0,1,2,3].map(kind=>Array.from({length:count},(_,i)=>{
      const n=kind===2?count/3:count,j=Math.floor(i/n),t=i/n*tau;
      const pos=v(...point(kind,t,j));
      const delta=v(...point(kind,t+.0001,j)).sub(v(...point(kind,t-.0001,j)));
      const pitch=delta.length()*tau/(n*.0002),dir=delta.normalize();
      const side=v(dir.y,-dir.x,0).normalize();
      // A half twist on one revolution joins both edges of the ribbon.
      const twist=[.48*sin(3*t)+t*1.5,.5*t+.14,t+.1*j,3.5*t][kind];
      side.applyAxisAngle(dir,twist);
      const up=dir.clone().cross(side);
      const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side,up,dir));
      const width=[.72,1.2,.52,.59][kind];
      const thickness=[.54,.109,.39,.29][kind];
      return {pos,q,scale:v(width,thickness,pitch*.408),j};
    }));
  }
  function washer(T,steps){
    // Round both edges of every plate. Flat tangent faces, two bevels, a
    // recessed open bore, and a thin rim are distinct surfaces in the light.
    const g=new T.BufferGeometry(),xyz=[],normals=[],meta=[],indices=[];
    const profile=[
      [.49,-.84,-1,0],[.51,-.98,-.52,-.86],[.554,-1,0,-1],[.95,-1,0,-1],
      [.985,-.86,.64,-.77],[1,-.52,1,0],[1,.52,1,0],[.985,.86,.64,.77],
      [.95,1,0,1],[.554,1,0,1],[.51,.98,-.52,.86],[.49,.84,-1,0]
    ];
    for(let i=0;i<steps;i++){
      const a=tau*i/steps,c=cos(a),s=sin(a);
      for(let k=0;k<profile.length;k++){
        const [r,z,n,m]=profile[k];
        xyz.push(r*c,r*s,z);normals.push(n*c,n*s,m);meta.push(r,z);
        const u=i*profile.length,v=((i+1)%steps)*profile.length,l=(k+1)%profile.length;
        indices.push(u+k,v+k,u+l,v+k,v+l,u+l);
      }
    }
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('section',new T.Float32BufferAttribute(meta,2));
    g.setIndex(indices);
    return g;
  }
  const vertex=`
    attribute vec2 section;
    attribute float sequence;
    varying vec3 N;
    varying vec3 P;
    varying vec3 local;
    varying vec3 data;
    void main(){
      mat3 axes=mat3(instanceMatrix);
      axes[0]=normalize(axes[0]);axes[1]=normalize(axes[1]);axes[2]=normalize(axes[2]);
      N=normalize(normalMatrix*axes*normal);
      local=normal;
      data=vec3(section,sequence);
      vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
      P=eye.xyz;
      gl_Position=projectionMatrix*eye;
    }`;
  const fragment=`
    varying vec3 N;
    varying vec3 P;
    varying vec3 local;
    varying vec3 data;
    uniform vec3 alloy,hot,room;
    uniform float tick,dawn,energy,season;
    float strip(float v,float left,float right,float soft){
      return smoothstep(left-soft,left+soft,v)*(1.-smoothstep(right-soft,right+soft,v));
    }
    float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){
      vec3 n=normalize(N),v=normalize(-P);
      n=faceforward(n,-v,n);
      vec3 r=reflect(-v,n);
      float t=data.z;
      float edge=smoothstep(.913,.99,data.x);
      float face=pow(abs(local.z),4.);
      float fres=pow(1.-clamp(dot(v,n),0.,1.),3.);
      float belt=cos(6.2831853*(t*3.-.039*tick+season*.6));
      float light=.625*r.y-.47*r.x+.29*r.z+.042*P.x+.02*P.y;
      float delta=sin(3.14159*(r.z*.57+r.x*.15+t*4.0+season*1.2)+tick*.31);
      float ceiling=strip(light,-.12,.48,.11);
      float panel=strip(light+.09*delta,.63,.89,.045);
      float seam=strip(light+.058*delta,.478,.505,.019);
      float striplight=strip(.76*r.x-.35*r.y+.27*r.z,-.76,-.47,.043);
      float warmth=smoothstep(-.71,.72,n.y-.2*n.x);
      float fill=.14+.26*warmth+.12*delta;
      float cut=1.-.73*face*(1.-smoothstep(.60,1.,data.x));
      float shade=clamp(.82+P.y*.07+.02*P.x,.5,1.);
      vec3 colour=alloy*(fill+.53*ceiling+.24*striplight)+.07*room;
      colour*=.51+.49*shade;
      colour=mix(colour,hot,.82*smoothstep(.865,.964,belt)*dawn);
      colour+=alloy*(.7*panel+.14*seam+.51*fres);
      colour+=vec3(1.,.985,.958)*(.52*panel+.35*striplight+.57*seam+.085*ceiling)*(.89-.25*face);
      float wash=pow(max(0.,cos(6.28318*(2.*t-season*.75)-tick*.48)),12.);
      colour=mix(colour,hot*(.65+.37*warmth),.73*(1.-smoothstep(.54,.73,data.x)));
      colour+=hot*(.18+.75*energy)*wash*(.36+.64*edge);
      colour*=cut;
      colour+=.031*(grain(gl_FragCoord.xy)-.5);
      gl_FragColor=vec4(colour,1.);
    }`;
  function create(canvas){
    const T=window.THREE;
    if(!T)return null;
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
    if(!gl)return null;
    const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setClearColor(0,0);
    const mobile=matchMedia('(any-pointer:coarse)').matches||innerWidth<810;
    const count=mobile?168:246;
    const field=stops(T,count);
    const g=washer(T,mobile?24:36);
    const indices=Float32Array.from({length:count},(_,i)=>i/count);
    g.setAttribute('sequence',new T.InstancedBufferAttribute(indices,1));
    const U={alloy:{value:new T.Vector3()},hot:{value:new T.Vector3()},room:{value:new T.Vector3()},
      tick:{value:0},season:{value:0},dawn:{value:0},energy:{value:0}};
    const metal=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:U});
    const stack=new T.InstancedMesh(g,metal,count);
    stack.instanceMatrix.setUsage(T.DynamicDrawUsage);
    stack.frustumCulled=false;
    const camera=new T.PerspectiveCamera(34,1,.1,48),scene=new T.Scene();
    stack.rotation.order='ZXY';
    camera.position.z=12;
    scene.add(stack);
    const q=new T.Quaternion(),s=new T.Vector3(),p=new T.Vector3(),mat=new T.Matrix4();
    const hues=[
      [[.80,.826,.857],[1.,.235,.048],[1.,.89,.75]],
      [[.29,.53,.978],[.22,.97,1.],[.15,.27,.64]],
      [[.995,.52,.21],[1.,.149,.027],[1.,.51,.32]],
      [[1.,.718,.275],[1.,.862,.46],[.97,.57,.166]]
    ].map(row=>row.map(v=>new T.Vector3(...v)));
    let w,h,prev=-1;
    function size(){
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(!width||!height||width===w&&height===h)return;
      w=width;h=height;
      const ratio=Math.min(mobile?1.58:2,devicePixelRatio,Math.sqrt((mobile?859000:1960000)/(w*h)));
      renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    }
    const {mix,smooth}=ScrollMotion;
    const rim=Array.from({length:140},(_,i)=>new T.Vector3(...point(3,tau*i/140,0)));
    const project=new T.Vector3();
    function aperture({edge,width,height,progress},centreX,centreY){
      const cut=smooth(.21,.535,progress);
      let path='M0 0H'+width+'V'+height+'H0Z';
      if(cut>0){
        // Project the actual centreline through this frame's camera. The
        // new field sits behind the gold, meeting each moving lobe in depth.
        for(let i=0;i<rim.length;i++){
          project.copy(rim[i]).applyMatrix4(stack.matrixWorld).project(camera);
          const x=mix(centreX,(.5+.5*project.x)*w,cut);
          const y=mix(centreY,(.5-.5*project.y)*h,cut);
          path+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
        }
        path+='Z';
      }
      edge.setAttribute('d',path);
    }
    function draw({value,x,y,diameter,time=0,rx=0,ry=0,velocity=0,exit=null}){
      size();
      if(!w||!h||!diameter)return;
      const a=Math.min(2,Math.floor(value)),b=a+1,f=value-a;
      const air=sin(f*Math.PI),power=air*air;
      if(prev!==value){
        const from=field[a],to=field[b];
        for(let i=0;i<count;i++){
          const u=i/count,phase=sin(tau*u+2.09*a),head=f+.127*phase*air;
          const A=from[i],B=to[i];
          p.lerpVectors(A.pos,B.pos,head);
          const curl=power*(1.41+.64*cos(tau*3*u));
          p.x+=curl*cos(tau*2*u+f*3.15);
          p.y+=curl*sin(tau*2*u+f*3.15);
          p.z+=power*sin(tau*4*u+f*5.6)*1.41;
          q.slerpQuaternions(A.q,B.q,head);
          s.lerpVectors(A.scale,B.scale,head);
          s.z*=1-.5*power;
          mat.compose(p,q,s);stack.setMatrixAt(i,mat);
        }
        stack.instanceMatrix.needsUpdate=true;prev=value;
      }
      [U.alloy,U.hot,U.room].forEach((u,i)=>u.value.lerpVectors(hues[a][i],hues[b][i],f));
      U.tick.value=time;U.season.value=value;
      U.dawn.value=mix([1,.22,.36,0][a],[1,.22,.36,0][b],f);
      U.energy.value=Math.min(1,power+velocity*.22);
      const tilt=[-.13,.68,.38,.4],yaw=[.21,-.28,-.15,.24],az=[-.28,.49,-.07,.15];
      stack.rotation.set(mix(tilt[a],tilt[b],f)+.078*sin(time*.47)+rx+power*.48,
        mix(yaw[a],yaw[b],f)+.18*sin(time*.29+.16)+ry+Math.PI*2*value,
        mix(az[a],az[b],f)+.093*cos(time*.37)+.67*power,'ZXY');
      const reference=mix([6.49,6.63,6.95,6.7][a],[6.49,6.63,6.95,6.7][b],f);
      const unit=2*camera.position.z*Math.tan(17*Math.PI/180)/h;
      stack.scale.setScalar(diameter*unit/reference);
      const fly=exit?smooth(.31,.943,exit.progress):0;
      if(exit){
        stack.rotation.x*=1-.96*fly;
        stack.rotation.y=(stack.rotation.y-3*tau)*(1-.94*fly);
        stack.rotation.z-=1.14*fly;
      }
      stack.position.z=fly*5.45;
      camera.zoom=1+fly*fly*(.34+2.91*Math.hypot(w,h)/diameter);
      camera.setViewOffset(w,h,w*.5-x,h*.5-y,w,h);
      renderer.render(scene,camera);
      if(exit)aperture(exit,x,y);
    }
    function dispose(){g.dispose();metal.dispose();stack.dispose();renderer.dispose()}
    return {draw,dispose,size};
  }
  window.EpisodeCurves={create,point};
})();
