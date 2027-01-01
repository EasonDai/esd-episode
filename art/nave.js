/* ECHO, EasonDai. Visual geometry and shaders supplied by the author. */
(()=>{var Be=Object.create;var Ce=Object.defineProperty;var Re=Object.getOwnPropertyDescriptor;var De=Object.getOwnPropertyNames;var Oe=Object.getPrototypeOf,Ue=Object.prototype.hasOwnProperty;var qe=(c,a)=>()=>(a||c((a={exports:{}}).exports,a),a.exports);var Ne=(c,a,f,p)=>{if(a&&typeof a=="object"||typeof a=="function")for(let l of De(a))!Ue.call(c,l)&&l!==f&&Ce(c,l,{get:()=>a[l],enumerable:!(p=Re(a,l))||p.enumerable});return c};var fe=(c,a,f)=>(f=c!=null?Be(Oe(c)):{},Ne(a||!c||!c.__esModule?Ce(f,"default",{value:c,enumerable:!0}):f,c));var te=qe((it,Pe)=>{Pe.exports=window.THREE});var m=fe(te());var Z=fe(te()),C=(c=0,a=0,f=0)=>new Z.Vector3(c,a,f),U=Math.PI,oe=U*2,re=(c,a=0,f=1)=>Math.max(a,Math.min(f,c)),pe=(c,a,f)=>c+(a-c)*f;function ne(c){return()=>(c=Math.imul(c,1664525)+1013904223>>>0)/4294967296}function B(c,a,f,p=0,l=0,s=0){let v=new Z.Mesh(a,f);return v.position.set(p,l,s),c.add(v),v}function J(c,a=0,f=0,p=0){let l=new Z.Group;return l.position.set(a,f,p),c.add(l),l}var H={width:12.8,length:25,aisles:[-5.55,5.55],bays:[18,11,4,-3,-10,-17,-24],bells:[C(0,0,10),C(-9,0,-3),C(9,0,-14)],door:C(0,0,-24),spawn:C(0,0,21)};function Ge(){let c=[];for(let a of H.aisles)for(let f of H.bays)c.push({x:a,z:f,w:.88,d:.88,kind:"column"});for(let a of[-1,1]){for(let f of[15.2,13.2,7.6,5.6,.55,-6.3,-8.3,-15.8,-19.4])c.push({x:3.47*a,z:f,w:1.61,d:.38,kind:"pew"});for(let f of[15,6.8,-8.2,-19])c.push({x:a*11.55,z:f,w:1.25,d:.62,kind:"tomb"})}return c}var I=fe(te());var K=`
uniform float clock,preview,doorOpen,threat,storm;
uniform vec4 pulse[10],style[10];
uniform vec3 bells[3];
uniform vec2 resolution;
varying vec3 wp,wn;
varying vec2 tex;
`,We=K+`
#ifdef USE_INSTANCING
varying vec3 tint;
#endif
void main(){
  tex=uv;
  #ifdef USE_INSTANCING
    mat4 m=modelMatrix*instanceMatrix;
    tint=instanceColor;
  #else
    mat4 m=modelMatrix;
  #endif
  wp=(m*vec4(position,1.)).xyz;
  wn=normalize(mat3(m)*normal);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,He=`
float hash(vec2 p){
  vec3 p3=fract(p.xyx*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float rand3(vec3 p){
  p=fract(p*.1031);
  p+=dot(p,p.zyx+31.32);
  return fract((p.x+p.y)*p.z);
}
float fb(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float sat(float x){return clamp(x,0.,1.);}
float power(float x,float y){return pow(max(x,0.),y);}
`,Xe=`
vec3 illuminate(vec3 p){
  vec3 result=vec3(0.);
  for(int i=0;i<10;i++){
    vec4 w=pulse[i];
    vec4 s=style[i];
    if(s.x==0.)continue;
    float r=distance(p,w.xyz);
    float behind=w.w-r;
    float front=1.-smoothstep(.0,s.y,abs(behind));
    float thick=1.-smoothstep(.0,s.y*4.,abs(behind));
    float fade=1.-smoothstep(s.z*.68,s.z,r);
    float tail=exp(-abs(behind)*s.w)*smoothstep(-.39,.42,behind);
    float energy=abs(s.x)*fade;
    if(s.x<0.) result.z+=energy*(front+.55*tail);
    else result.xy+=energy*vec2(tail+.25*thick,front);
  }
  return min(result,vec3(1.45,1.7,1.3));
}
vec3 tintEcho(vec3 energy){
  vec3 c=vec3(.125,.66,.93)*energy.x+vec3(.44,.92,1.)*energy.y;
  return c+vec3(1.,.095,.065)*energy.z;
}
float lampLight(vec3 p){
  float a=0.;
  for(int i=0;i<3;i++){
    vec3 delta=bells[i]-p;
    a+=exp(-length(delta)*1.04);
  }
  return a;
}`,Ye=`
varying vec3 tint;
void main(){
  vec3 v=normalize(cameraPosition-wp),n=normalize(wn);
  float dist=distance(cameraPosition,wp);
  float fres=power(1.-abs(dot(v,n)),3.);
  vec3 absN=abs(n);
  vec2 plane=absN.y>.82?wp.xz:(absN.x>.68?wp.zy:wp.xy);
  float m=fb(plane*6.);
  float chips=fb(plane*37.);
  float grit=rand3(floor(wp*94.));
  vec2 tile=plane*vec2(.86,1.96);
  tile.x+=.5*mod(floor(tile.y),2.);
  vec2 border=abs(fract(tile)-.5);
  float joint=smoothstep(.464,.499,max(border.x,border.y));
  float variation=.62+.22*chips+.20*m+.25*grit;
  float trim=tint.g;
  vec2 edge=abs(tex-.5);
  float line=smoothstep(.47,.498,max(edge.x,edge.y));
  float grain=step(.941,grit)*(.21+.68*m);
  float mask=.27+max(dot(n,normalize(vec3(.47,.61,.58))),0.)*.49;
  float stone=tint.r*mask*variation;
  if(tint.b==1.)stone*=.78+.21*sin(plane.x*89.+m*13.);
  if(tint.b==0.&&tint.r<.69)stone*=1.-joint*.51;
  float filigree=trim*(fres*.55+line*.42+.15)+grain;
  float scatter=.18+.82*exp(-dist*.021);
  vec3 light=illuminate(wp);
  float title=.18+.81*preview;
  float overhead=smoothstep(2.2,10.,wp.y);
  vec3 color=vec3(.034,.133,.21)*title*(stone+filigree);
  color+=vec3(.019,.054,.096)*overhead*preview;
  color+=tintEcho(light)*(stone*.91+filigree*.84);
  color+=vec3(.27,.84,1.)*grain*trim*(preview*.67+.12+light.x);
  color+=vec3(.082,.32,.46)*(.2+.8*preview)*power(1.-abs(n.x),2.)*overhead*stone;
  if(tint.b==2.){
    vec2 glassUV=plane*vec2(4.,3.);
    float cell=fb(floor(glassUV)*.49);
    float lead=smoothstep(.013,.09,min(fract(glassUV.x),fract(glassUV.y)));
    float glimmer=.8+.16*sin(wp.y*.86-clock*.39+cell);
    float emission=(.6+.54*cell)*(.59+.41*lead)*glimmer*tint.r;
    color=emission*mix(vec3(.041,.27,.50),vec3(.54,.94,1.23),cell*cell)*(.19+.84*preview+.72*light.x);
    color+=vec3(.44,.78,1.)*grain*preview;
    color+=tintEcho(light)*.24;
  }
  color*=scatter;
  color+=storm*vec3(.125,.263,.344)*grain*trim;
  color+=vec3(.083,.34,.53)*storm*power(1.-abs(n.y),2.)*filigree*max(.2,overhead);
  color+=vec3(.86,.43,.117)*lampLight(wp)*(stone+filigree*.6);
  float gate=length((wp-vec3(0.,1.,-24.4))*vec3(.76,.55,1.));
  color+=vec3(.48,.74,.79)*exp(-gate*.51)*doorOpen;
  vec3 fog=vec3(.034,.11,.173)*(.21+.72*preview+.29*light.x);
  fog+=vec3(.04,.11,.18)*preview*exp(-abs(wp.x)*.28);
  color+=fog*(1.-exp(-dist*.046))*(.54+.46*exp(-wp.y*.4));
  color*=.71+.29*smoothstep(.02,1.25,wp.y);
  gl_FragColor=vec4(color,1.);
}`,Ze=`
uniform sampler2D mirror;
void main(){
  vec2 p=wp.xz;
  vec3 v=normalize(cameraPosition-wp);
  vec2 screen=gl_FragCoord.xy/resolution;
  float a=fb(p*vec2(3.,14.)+clock*vec2(.25,.61));
  float b=fb(p*vec2(1.1,5.)-clock*vec2(.15,.34));
  float fine=fb(p*vec2(22.,72.)+clock*.94);
  float h=(.53*a+.28*b+.19*fine)-.5;
  float d=distance(wp,cameraPosition);
  vec2 wobble=vec2(.009*(a-.5),.14*h)*(.54+.46*sat(10./d));
  float droplet=0.;
  if(storm>.001){
    vec2 cell=p*1.87;
    float seed=hash(floor(cell));
    float age=fract(clock*1.9+seed*24.);
    vec2 delta=fract(cell)-.5;
    droplet=(1.-smoothstep(.01,.05,abs(length(delta)-age*.485)))*(1.-age)*storm;
    wobble+=droplet*delta*.097;
  }
  vec2 screenUV=vec2(screen.x,1.-screen.y)+wobble;
  vec3 reflection=texture2D(mirror,clamp(screenUV,.002,.998)).rgb;
  vec3 light=illuminate(wp);
  float wave=0.;
  for(int i=0;i<10;i++){
    if(style[i].x<=0.)continue;
    float r=distance(p,pulse[i].xz);
    float diff=pulse[i].w-r;
    float amp=(1.-smoothstep(.68*style[i].z,style[i].z,r))*style[i].x;
    wave+=amp*(exp(-abs(diff+h*.23)*18.)+.47*exp(-abs(diff-.18+h*.17)*26.)+.26*exp(-abs(diff-.64)*22.));
  }
  float seam=max(abs(fract(p.x*.71)-.5),abs(fract(p.y*.64)-.5));
  float joints=smoothstep(.481,.5,seam);
  float lines=exp(-abs(abs(p.x)-1.64)*62.)+.74*exp(-abs(abs(p.x)-1.54)*68.);
  vec3 c=reflection*vec3(.56,.73,.85)*(.66+.33*pow(1.-abs(v.y),3.));
  c+=vec3(.006,.021,.031)*(.5+preview);
  c+=tintEcho(light)*(.045+.09*a+.14*joints+.47*lines);
  c+=vec3(.09,.39,.48)*lines*(.2+preview);
  c+=vec3(.52,1.,1.26)*wave;
  c+=vec3(.15,.68,1.)*droplet;
  c+=vec3(.045,.206,.284)*step(.77,fine)*(.34+light.x+preview)*b;
  for(int i=0;i<3;i++){
    vec2 delta=p-bells[i].xz;
    float ring=length(delta);
    float w=mod(clock*.71+float(i)*.63,2.36);
    float contact=(1.-smoothstep(.04,.076,abs(ring-w+h*.18)))*(1.-w/2.36);
    c+=vec3(1.,.62,.19)*(contact*.74+exp(-ring*2.5)*(.43+fine));
  }
  gl_FragColor=vec4(c,1.);
}`,Je=`
void main(){
  vec3 n=normalize(wn),v=normalize(cameraPosition-wp);
  vec3 r=reflect(-v,n);
  float edge=power(1.-abs(dot(n,v)),2.);
  float stripe=power(.5+.5*sin(atan(r.x,r.z)*5.+.3*sin(wp.y*8.)),6.);
  float light=.19+.27*n.y+.87*stripe+.43*edge+.1*rand3(floor(wp*151.));
  vec3 c=mix(vec3(.34,.104,.015),vec3(1.,.64,.21),light);
  c+=vec3(.87,.77,.43)*power(dot(r,normalize(vec3(.5,.52,.81))),9.);
  gl_FragColor=vec4(c,1.);
}`;function je(){let c={clock:{value:0},storm:{value:0},preview:{value:1},doorOpen:{value:0},threat:{value:0},pulse:{value:Array.from({length:10},()=>new I.Vector4)},style:{value:Array.from({length:10},()=>new I.Vector4)},bells:{value:Array.from({length:3},()=>C())},resolution:{value:new I.Vector2},mirror:{value:null}};function a(p,l={},s={}){return new I.ShaderMaterial({uniforms:{...c,...s},vertexShader:We,fragmentShader:K+He+Xe+p,...l})}let f=(p,l,s)=>new I.MeshBasicMaterial({color:new I.Color(p,l,s)});return{uniforms:c,shader:a,plain:f,hall:a(Ye,{side:I.DoubleSide}),water:a(Ze),gold:a(Je,{side:I.DoubleSide}),spark:f(1,.78,.3)}}var y=fe(te());var E=[.47,.32,0],T=[.8,.95,0],k=[.72,.64,0],ie=[.18,.26,0],se=[.28,.43,1],Q=[1.12,1.4,0],Ke=[.73,.18,2],Qe=[.44,.2,2];function $e(c,a){let f={block:new y.BoxGeometry,shaft:new y.CylinderGeometry(1,1,1,12),round:new y.SphereGeometry(1,8,6),rod:new y.CylinderGeometry(1,1,1,6,1,!0),point:new y.ConeGeometry(1,1,8),disc:new y.CircleGeometry(1,48)},p={},l=new y.Object3D,s=C(0,1,0);function v(e,r,o,t,n,u,h,d,M=0){let S=p[e]??={transforms:[],colors:[]};l.position.set(r,o,t),l.scale.set(n,u,h),typeof M=="number"?l.rotation.set(0,M,0):l.quaternion.setFromUnitVectors(s,M),l.updateMatrix(),S.transforms.push(l.matrix.clone()),S.colors.push(...d)}let x=(e,r,o,t,n,u,h=E,d=0)=>v("block",e,r,o,t,n,u,h,d),w=(e,r,o,t,n,u=E)=>v("shaft",e,r,o,t,n,t,u),G=(e,r,o,t,n=T)=>v("round",e,r,o,t,t,t,n);function P(e,r,o,t=k){let n=r.clone().sub(e),u=n.length();if(u<1e-5)return;let h=e.clone().lerp(r,.5);v("rod",h.x,h.y,h.z,o,u+o*.23,o,t,n.normalize())}function b(e,r,o){for(let t=1;t<e.length;t++)P(e[t-1],e[t],r,o)}function R(e,r,o,t=T,n=!1,u=40){let h=[];for(let d=0;d<=u;d++){let M=oe*d/u;h.push(C(e.x+(n?0:Math.cos(M)*r),e.y+Math.sin(M)*r,e.z+(n?Math.cos(M)*r:0)))}b(h,o,t)}function q(e,r,o,t,n,u,h,d=!1,M=13){let S=(n*n+t*t)/(2*t),j=Math.acos((S-t)/S);for(let N of[-1,1]){let D=[];for(let A=0;A<=M;A++){let _=j*A/M,L=N*(t-S+S*Math.cos(_));D.push(C(e+(d?0:L),r+S*Math.sin(_),o+(d?L:0)))}b(D,u,h)}}function i(){for(let[e,{transforms:r,colors:o}]of Object.entries(p)){let t=new y.InstancedMesh(f[e],a,r.length);r.forEach((n,u)=>t.setMatrixAt(u,n)),t.instanceColor=new y.InstancedBufferAttribute(new Float32Array(o),3),c.add(t)}}return{add:v,box:x,post:w,ball:G,bar:P,line:b,ring:R,lancet:q,finish:i}}function Ae(c,a,f){let p=ne(71412),{add:l,box:s,post:v,ball:x,bar:w,line:G,ring:P,lancet:b,finish:R}=$e(c,a);for(let i of[-1,1]){s(12.98*i,9,0,.36,18,51,ie),s(0,9,i*25.34,26,18,.45,ie),s(5.72*i,14.6,0,.32,6.8,50,ie),s(9.1*i,12.68,0,7,.3,50,ie);for(let e of[.24,.52,4.9,5.3,11.9])s(12.62*i,e,0,.25,.15,50,k);for(let e of[11.66,11.9,15.54,15.81])s(5.43*i,e,0,.32,.14,50,k);for(let e of H.bays){s(12.45*i,6,e,.6,12,.81,E),v(12.08*i,5.9,e,.235,11.8,k);let r=i*5.55;v(r,4,e,.488,8,E);for(let[o,t,n,u]of[[.14,.97,.28,E],[.34,.86,.13,k],[.57,.745,.34,E],[.78,.77,.1,T],[.94,.67,.19,k],[1.1,.695,.07,T],[6.52,.68,.082,k],[6.68,.73,.14,T],[6.94,.794,.36,k],[7.2,.91,.17,T],[7.37,.927,.105,E]])v(r,o,e,t,n,u);for(let o=0;o<12;o++){let t=o*U/6,n=Math.cos(t),u=Math.sin(t),h=r+.466*n,d=e+.466*u;v(h,3.84,d,o%3?.101:.148,5.65,o%3?E:T),w(C(h,6.7,d),C(r+.79*n,7.13,e+.79*u),.095,k),x(r+.744*n,7.09,e+.744*u,.12,T)}v(r,11.28,e,.358,7.95,k);for(let o=-1;o<=1;o++)v(r-.36*i,11.36,e+o*.205,.123,8.14,T);if(b(9.06*i,7.26,e,3.5,4.8,.23,k),b(9.06*i,7.23,e,3.27,4.48,.071,T),e<18){for(let[o,t,n,u]of[[0,0,.35,E],[-.23,.06,.12,T],[.25,.14,.094,k]])b(r+o*i,7.28,e+3.5,3.5-t,4.3-t,n,u,!0);for(let o of[!0,!1]){let t=(o?5.515:12.684)*i,n=e+3.5,u=o?12.13:1.8,h=o?14.58:6.62,d=o?1.76:2.18,M=o?2.21:3.32,S=o?5:7;for(let j=0;j<S;j++){let N=(j+.5)/S*2-1,D=h-u+M*Math.sqrt(1-Math.abs(N)*.76-N*N*.24),A=n+N*d,_=j%3===0?Qe:Ke;s(t,u+.5*D,A,.054,D,2*d/S-.052,_),v(t-.09*i,u+.5*D,A+d/S,.054,D,E)}for(let j of[-1,1])v(t-.21*i,(u+h)/2,n+j*d,.148,h-u,k);b(t-.16*i,h,n,d,M,.149,T,!0),b(t-.12*i,h,n,d+.23,M+.26,.084,k,!0);for(let j=1;j<=4;j++)s(t-.111*i,u+j*(h-u)/4,n,.126,.064,2*d,E);P(C(t-.177*i,h+M*.32,n),d*.327,.083,k,!0,16)}}}}s(0,18.33,0,12,.44,50.4,ie);for(let i of H.bays){for(let[e,r,o,t]of[[5.55,7.26,.24,E],[5.31,6.87,.088,T],[5.68,7.52,.092,T]])b(0,10.49,i,e,r,o,t);for(let e of[-1,1]){v(e*5.37,9,i,.217,3.6,k);for(let r of[-3.5,3.5]){let o=[];for(let t=0;t<=15;t++){let n=t/15;o.push(C(e*5.32*(1-n*n),10.51+7.18*Math.sin(n*U*.5),i+r*n*n))}G(o,.11,T)}}x(0,17.59,i,.31,Q)}function q(i,e,r){let o=i<0?1:-1,t=C(0,e,i);l("disc",0,e,i-.122*o,r,r,1,[1.3,.32,2],i<0?0:U);for(let[n,u,h]of[[1.121,.16,E],[1.056,.056,Q],[1,.103,k],[.934,.042,Q],[.48,.084,k],[.41,.042,Q],[.155,.076,T]])P(t,n*r,u,h,!1,64);for(let n=0;n<16;n++){let u=n*oe/16,h=(d,M,S=.09)=>C(r*d*Math.cos(M),e+r*d*Math.sin(M),i+o*S);w(h(.157,u),h(.98,u),.05,E);for(let d of[-1,1]){let M=[];for(let S=0;S<=12;S++){let j=S/12;M.push(h(.48+j*.445,u+U/16+d*Math.sin(j*U)*.159,.12))}G(M,.036,T)}P(h(.33,u+U/16),r*.061,.027,k,!1,12),x(...h(1.1,u).toArray(),.12,Q)}}q(-24.78,10.76,3.71),q(24.76,10.91,3.48);for(let i of[-24.71,24.72]){for(let e of[-1,1]){for(let o=0;o<5;o++){let t=e*(2.02+.25*o);v(t,1.64,i,.11,3.31,T),b(0,3.25,i,Math.abs(t),2.89+.23*o,.109,o%2?E:T)}let r=e*3.7;v(r,2.2,i,.26,4.4,k),l("point",r,5.49,i,.4,2.37,.4,T);for(let o of[-1,1])v(r+o*.23,2.3,i+.23,.064,4.6,T)}for(let e=-7;e<=7;e++){let r=6.14-Math.abs(e)*.34;s(.256*e,r*.5,i,.241,r,.17,se),e%2===0&&s(.256*e,r*.5,i+.103,.023,r,.041,T)}for(let e of[.75,2.63])s(0,e,i+.113,3.8,.14,.078,k)}for(let{x:i,z:e,w:r,d:o,kind:t}of f)if(t==="pew"){s(i,.456,e,2*r,.113,o*1.78,se),s(i,.793,e+.303,2*r,.632,.096,se),s(i,1.124,e+.314,2*r,.073,.157,k);for(let n=-1;n<=1;n++)s(i+n*r*.92,.221,e,.124,.442,.644,se);for(let n of[-1,1]){let u=i+n*(r-.086);s(u,.663,e,.144,.58,.73,se),x(u,1.134,e+.302,.105,T)}}else if(t==="tomb"){s(i,.53,e,2*r,1.06,2*o,E),s(i,1.09,e,2*r+.12,.115,2*o+.14,T),s(i,1.21,e,r*1.84,.166,o*1.73,k);for(let n of[-.94,0,.94])v(i+n,.53,e+o,.092,.95,T)}for(let i=0;i<5;i++)s(0,.032+i*.041,-22.66-i*.5,7.1-i*.3,.076,.51,E);for(let i=0;i<380;i++){let e=(p()-.5)*24,r=p()*49-24.5;if(Math.abs(e)<2&&p()<.83)continue;let o=.035+.32*p()**3;s(e,.021,r,o,.032+o*.23,o*.74,E,oe*p())}for(let i of[-1,1])for(let e of[14.5,.5,-13.5]){let r=i*4.89,o=7.54+p()*1.5;for(let t=0;t<3;t++){let n=t*.215;w(C(r+n,15,e),C(r+n,o,e),.014,k),v(r+n,o-.43,e,.048,.851,T),x(r+n,o-.89,e,.084,Q)}}R()}function Ee(c,a,f){let p=J(c),l=J(p),s=[[0,.54],[.135,.548],[.224,.514],[.26,.43],[.277,.29],[.296,.09],[.33,-.056],[.39,-.181],[.48,-.26],[.481,-.308],[.422,-.319],[.32,-.22],[.245,.07],[.189,.443],[0,.459]];B(l,new y.LatheGeometry(s.map(w=>new y.Vector2(...w)),64),a);let v=(w,G,P,b)=>{let R=B(l,new y.TorusGeometry(w,G,8,56),b,0,P,0);R.rotation.x=U/2};for(let[w,G]of[[.268,.41],[.277,.34],[.285,.21],[.365,-.119],[.394,-.18],[.466,-.251],[.48,-.3]])v(w,.009,G,f);for(let w=0;w<20;w++){let G=oe*w/20,P=B(l,new y.OctahedronGeometry(.035),f,.313*Math.sin(G),.034,.313*Math.cos(G));P.scale.y=w%2?1.47:2.71}B(l,new y.TorusGeometry(.09,.026,8,24),a,0,.598,0);let x=J(l);return B(x,new y.CylinderGeometry(.025,.029,.47,10),a,0,-.157,0),B(x,new y.SphereGeometry(.078,20,16),f,0,-.405,0),{root:p,shell:l,clapper:x}}var Fe=new m.PlaneGeometry(2,2),ue={transparent:!0,depthWrite:!1,blending:m.AdditiveBlending};function xe(c,a,f,p,l=0,s=0,v=0,x=.6){let w=a.shader(`
    uniform vec3 hue;
    uniform float gain;
    void main(){
      vec2 p=tex*2.-1.;
      float d=length(p);
      gl_FragColor=vec4(hue,gain*(exp(-d*4.)+.118*exp(-d*1.86))*(1.-smoothstep(.71,1.,d)));
    }`,{...ue,vertexShader:K+`
      uniform float radius;
      void main(){
        tex=uv;
        vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(v+vec4(position.xy*radius,0.,0.));
      }`},{radius:{value:p},gain:{value:x},hue:{value:C(...f)}}),G=B(c,Fe,w,l,s,v);return G.frustumCulled=!1,w.uniforms.gain}function et(c,a){let f=new m.BufferGeometry,p=[],l=[],s=ne(54251);for(let x=0;x<23e3;x++)p.push((s()-.5)*25,s()**1.48*17,s()*49-24.5),l.push(s(),s(),s());f.setAttribute("position",new m.Float32BufferAttribute(p,3)),f.setAttribute("seed",new m.Float32BufferAttribute(l,3));let v=a.shader(`
    varying float brightness;
    void main(){
      vec3 s=illuminate(wp);
      float r=length(gl_PointCoord-.5)*2.;
      vec3 c=vec3(.22,.72,1.)*(.078+preview*.56)+tintEcho(s);
      gl_FragColor=vec4(c,brightness*exp(-r*r*3.9));
    }`,{...ue,vertexShader:K+`
      attribute vec3 seed;
      varying float brightness;
      void main(){
        wp=position;
        wp.x+=sin(clock*.29+seed.x*52.)*.28;
        wp.y+=sin(clock*.56+seed.y*53.)*.19;
        wp.z+=cos(clock*.39+seed.z*47.)*.32;
        vec4 v=modelViewMatrix*vec4(wp,1.);
        gl_Position=projectionMatrix*v;
        float d=max(.01,-v.z);
        brightness=(.2+.81*seed.y)*(.73+.27*sin(clock+55.*seed.x))*smoothstep(.03,1.,d);
        gl_PointSize=clamp(resolution.y*(.006+.028*pow(seed.z,7.))/d,1.,8.);
      }`});c.add(new m.Points(f,v))}function tt(c,a){let f=a.shader(`
    void main(){
      float band=.34+.58*fb(vec2(tex.x*16.,.41))+.36*fb(vec2(tex.x*66.,clock*.025));
      float mask=pow(sin(tex.x*3.14159),1.65)*sin(tex.y*3.14159);
      vec3 e=illuminate(wp);
      gl_FragColor=vec4(.22,.68,1.,band*mask*(preview*.158+.012+.058*e.x));
    }`,{...ue,side:m.DoubleSide});for(let p of[-1,1])for(let l of[-20,-13,-6,1,8,15]){let s=new m.PlaneGeometry(1,1),v=s.attributes.position;for(let x=0;x<4;x++){let w=v.getY(x)+.5;v.setXYZ(x,pe(-2.8,5.49,w)*p,pe(-1.2,15.2,w),l+v.getX(x)*pe(6,3,w))}B(c,s,f)}}function ot(c,a,f,p){let l=J(c,f.x,0,f.z),{root:s,shell:v,clapper:x}=Ee(l,a.gold,a.spark),w=xe(s,a,[1,.5,.083],2.32,0,.08,0,.84),G=xe(l,a,[1,.51,.102],1.91,0,.095,0,.43),P=B(l,new m.CylinderGeometry(.009,.014,15.6,8),a.spark,0,9.96,0),b=new m.BufferGeometry,R=[],q=ne(1860+p);for(let e=0;e<404;e++)R.push(q(),q(),q());b.setAttribute("position",new m.Float32BufferAttribute(R,3));let i=new m.Points(b,a.shader(`
    varying float alpha;
    void main(){
      gl_FragColor=vec4(1.,.72,.19,alpha*(1.-smoothstep(.02,.5,length(gl_PointCoord-.5))));
    }`,{...ue,vertexShader:K+`
      varying float alpha;
      void main(){
        float u=fract(position.x+.11*clock);
        float a=position.y*6.283+u*3.9;
        float r=(.34+.64*position.z)*(.65+.38*sin(u*6.28));
        vec3 p=vec3(r*cos(a),u*u*5.4,r*sin(a));
        vec4 v=modelViewMatrix*vec4(p,1.);
        alpha=sin(u*3.1415)*.96;
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(resolution.y*.04/max(.1,-v.z),1.,7.);
      }`}));return i.frustumCulled=!1,l.add(i),(e,r,o)=>{let t=re(r/1.08);l.visible=t<1;let n=a.uniforms.bells.value[p];n.copy(f),n.y=1.3+t*42,l.visible&&(s.position.y=1.61+.074*Math.sin(1.6*e+p)+t*t*6,s.rotation.y=e*.25+p,v.rotation.z=.07*Math.sin(1.8*e+p)+Math.sin(r*14)*.4*(1-t),x.rotation.z=-v.rotation.z*1.8,s.scale.setScalar((1-t*t)*(o?1.19:1)),P.scale.set(1-t,1,1-t),P.position.y=s.position.y+8.37,w.value=(.65+.13*Math.sin(2.9*e)+3*Math.sin(t*U))*(1-t),G.value=(.43+.076*Math.sin(3*e))*(1-t),i.rotation.y=e*.29)}}var Le="varying vec2 uvScreen;void main(){uvScreen=uv;gl_Position=vec4(position,1.);}",rt=`
  varying vec2 uvScreen;
  uniform sampler2D image,blurMap;
  uniform vec2 size;
  uniform float danger,time,hit,flash,preview;
  float hash(vec2 p){return fract(sin(dot(p,vec2(41.47,59.69)))*4358.42);}
  void main(){
    vec2 p=uvScreen-.5;
    float r=length(p);
    vec2 d=p*pow(r,2.)*(.004+.015*danger);
    vec3 c=texture2D(image,uvScreen).rgb;
    c.r=texture2D(image,uvScreen+d).r;
    c.b=texture2D(image,uvScreen-d).b;
    vec3 bloom=texture2D(blurMap,uvScreen).rgb;
    c+=bloom*.47;
    c=mix(c,vec3(.72,.91,1.),flash*.36);
    c*=1.-.69*dot(p,p)-.18*smoothstep(.38,.75,r);
    c*=1.-preview*.77*(1.-smoothstep(.0,.49,uvScreen.x));
    c+=vec3(.46,.012,.008)*(danger*(.65+.21*sin(time*6.))*smoothstep(.26,.7,r)+hit*.71);
    c+=vec3(.006,.011,.019);
    c+=(hash(floor(uvScreen*size)+.05*time)-.5)*.022;
    gl_FragColor=vec4(c,1.);
  }`;function _e(c,a){let f=new m.Scene;return B(f,Fe,c).frustumCulled=!1,{scene:f,rt:a}}window.createEpisodeNave=function(c){let a=c.closest(".spread"),f=window.gsap,p=new m.WebGLRenderer({canvas:c,alpha:!1,antialias:!1,powerPreference:"high-performance"}),l=new m.Scene,s=new m.PerspectiveCamera(62,1,.044,95),v=s.clone(),x=new m.WebGLRenderTarget(1,1),w=new m.WebGLRenderTarget(1,1),G=new m.WebGLRenderTarget(1,1,{depthBuffer:!1}),P=je(),b=P.uniforms;b.mirror.value=x.texture,l.background=new m.Color(.003,.011,.026),Ae(l,P.hall,Ge());let R=B(l,new m.PlaneGeometry(68,82),P.water);R.rotation.x=-U/2,et(l,P),tt(l,P);let q=H.bells.map((g,z)=>ot(l,P,g,z)),i=xe(l,P,[.09,.45,.91],11.2,0,10.76,-24.37,.5),e={image:{value:w.texture},blurMap:{value:G.texture},time:b.clock,size:b.resolution,danger:b.threat,hit:{value:0},flash:{value:0},preview:b.preview},r=new m.Camera,o=_e(new m.ShaderMaterial({uniforms:e,vertexShader:Le,fragmentShader:`
    varying vec2 uvScreen;uniform sampler2D image;uniform vec2 size;
    void main(){
      vec3 c=vec3(0.);vec2 ray=vec2(1.,0.);
      for(int i=0;i<13;i++){
        ray=mat2(-.737,.676,-.676,-.737)*ray;
        vec3 s=texture2D(image,uvScreen+ray*(1.+float(i)*1.49)/size).rgb;
        c+=s*max(.18,max(s.r,s.g));
      }
      gl_FragColor=vec4(c/11.,1.);
    }`}),G),t=_e(new m.ShaderMaterial({uniforms:e,vertexShader:Le,fragmentShader:rt}),null),n=C(),u=new m.Raycaster,h=new m.Plane(C(0,1,0),0),d={x:0,y:0,push:0,ring:0,iris:0,turn:0},M=f.quickTo(d,"x",{duration:.82,ease:"power3.out"}),S=f.quickTo(d,"y",{duration:.89,ease:"power3.out"}),j={depth:0},N=f.fromTo(j,{depth:-2.1},{depth:2.3,ease:"none",scrollTrigger:{trigger:a.closest(".issue"),start:"top bottom",end:"bottom top",scrub:!0,invalidateOnRefresh:!0}}),D=Array.from({length:5},()=>({born:-100,x:0,y:1,z:18,speed:12,power:.8})),A=0,_=0,L=0,X=0,$=0,ae=-50,Ve=0,de=!0,be=!1,ee=!0,ve=!1,ye=-10,ce,Y=0,me=1,Te=new ResizeObserver(()=>he());function he(){let g=c.clientWidth,z=c.clientHeight;if(!g||!z)return;let V=window.EpisodeEntry?46e4:g<720?74e4:128e4,F=Math.min(window.EpisodeEntry?1.13:1.8,devicePixelRatio*1.12,Math.sqrt(V/(g*z)))*me,O=Math.max(1,Math.round(g*F)),W=Math.max(1,Math.round(z*F));O===A&&W===_||(A=O,_=W,s.aspect=A/_,p.setSize(A,_,!1),w.setSize(A,_),x.setSize(Math.ceil(A*.475),Math.ceil(_*.45)),G.setSize(Math.ceil(A*.235),Math.ceil(_*.235)),b.resolution.value.set(A,_))}function le(g,z,V,F,O=14){let W=D[Ve++%D.length];Object.assign(W,{x:g,y:z,z:V,power:F,speed:O,born:L})}function Me(g){if(!(!de||!ee)&&!(g?.target?.closest("a")||g?.target?.closest("button:not(.echo-call)"))&&!(L-ye<.24)){if(ye=L,ae=L,n.set(0,.8,16),g?.target&&!g.target.closest(".echo-call")){let z=c.getBoundingClientRect();u.setFromCamera({x:2*(g.clientX-z.left)/z.width-1,y:1-2*(g.clientY-z.top)/z.height},s),u.ray.intersectPlane(h,n)?n.set(re(n.x,-10,10),.8,re(n.z,-17,19.5)):n.set(0,1,16)}le(n.x,.76,n.z,1.12,13.8),ce?.kill(),ce=f.timeline({defaults:{overwrite:"auto"}}),ce.addLabel("touch",0).addLabel("bell",.35).addLabel("fade",1.05).to(d,{push:.47,ring:1,duration:.42,ease:"power2.out"},"touch").to(d,{iris:1,duration:.59,ease:"sine.inOut"},"touch").call(()=>le(0,1.6,10,.53,11.2),[],"bell").to(d,{turn:1,duration:.45,ease:"power2.out"},"bell").to(d,{turn:0,duration:1.75,ease:"elastic.out(1,.35)"},.8).to(d,{push:0,ring:0,duration:1.9,ease:"sine.inOut"},.55).to(d,{iris:0,duration:2,ease:"power2.out"},"fade")}}function ze(g){if(!g.isPrimary||g.pointerType==="touch")return;let z=c.getBoundingClientRect();M((g.clientX-z.left)/z.width-.5),S((g.clientY-z.top)/z.height-.5)}function ke(){M(0),S(0)}function ge(g){if(X=0,!ee||!ve||!de||document.hidden)return;if(g-$<1e3/45-1){X=requestAnimationFrame(ge);return}if((!A||!_)&&(he(),!A||!_))return;let z=$?(g-$)*.001:0;z>.062&&z<.45&&me>.65?(Y+=1,Y>14&&(me*=.83,Y=0,he())):Y>0&&(Y=Math.max(0,Y-.28)),$=g,L+=Math.min(.105,z);let V=A/_<1.08;be||(le(0,.8,18,.89,10.2),be=!0,ae=L),L-ae>6.4&&(ae=L,le(0,1.1,14.9,.61,10.9)),s.position.set(-.5+.14*Math.sin(L*.23)+d.x*1.63,1.44+.046*Math.sin(L*.71)-d.y*.32,(V?21.5:19.26)-j.depth-d.push),s.rotation.order="YXZ",s.rotation.set((V?-.01:.152)-d.y*.095,.013*Math.sin(L*.132)+d.x*.047,0),s.fov=(V?74:63)-d.push*3.4,s.updateProjectionMatrix(),s.projectionMatrix.elements[8]=V?-.01:-.34,s.projectionMatrixInverse.copy(s.projectionMatrix).invert(),v.position.copy(s.position),v.position.y*=-1,v.rotation.copy(s.rotation),v.rotation.x*=-1,v.projectionMatrix.copy(s.projectionMatrix),b.clock.value=L,b.preview.value=.82+.18*d.iris,i.value=.59+d.iris*.47+d.turn*.26;for(let F=0;F<D.length;F++){let O=D[F],W=L-O.born;if(W>5.35){b.style.value[F].x=0;continue}b.pulse.value[F].set(O.x,O.y,O.z,W*O.speed),b.style.value[F].set(O.power*re((5.35-W)/1.35),.54,55,.083)}q.forEach((F,O)=>F(L,0,!0)),R.visible=!1,p.setRenderTarget(x),p.render(l,v),R.visible=!0,p.setRenderTarget(w),p.render(l,s);for(let F of[o,t])p.setRenderTarget(F.rt),p.render(F.scene,r);c.classList.contains("ready")||c.classList.add("ready"),X=requestAnimationFrame(ge)}function we(){!X&&ee&&de&&ve&&!document.hidden&&($=0,X=requestAnimationFrame(ge))}let Se=new IntersectionObserver(([g])=>{ve=g.isIntersecting,we()});Te.observe(c),Se.observe(c),a.addEventListener("pointermove",ze,{passive:!0}),a.addEventListener("pointerleave",ke),a.addEventListener("click",Me),document.addEventListener("visibilitychange",we);function Ie(){if(!ee)return;ee=!1,cancelAnimationFrame(X),Te.disconnect(),Se.disconnect(),ce?.kill(),M.tween.kill(),S.tween.kill(),N.scrollTrigger?.kill(),N.kill(),a.removeEventListener("pointermove",ze),a.removeEventListener("pointerleave",ke),a.removeEventListener("click",Me),document.removeEventListener("visibilitychange",we);let g=new Set([w,G,x]);for(let z of[l,t.scene,o.scene])z.traverse(V=>{V.material&&g.add(V.material),V.geometry&&g.add(V.geometry),V.isInstancedMesh&&g.add(V)});for(let z of g)z.dispose();p.dispose(),p.forceContextLoss()}return Ie};})();
