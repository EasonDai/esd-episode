/* A lit cross-section of the actual hero geometry. Surface lines are
   evaluated in mesh coordinates, so the wireframe stays registered as it turns. */
(() => {
  'use strict';
  const vertexShader=`
    attribute float course;
    attribute float cavity;
    uniform float depth;
    varying vec3 pos,normalW,local;
    varying float ring,ao;
    void main(){
      vec4 p=modelMatrix*vec4(position.xy,position.z*depth,1.);
      normalW=normalize(mat3(modelMatrix)*normal);
      ring=course;
      local=position;
      ao=cavity;
      pos=p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }
  `;
  const fragmentShader=`
    varying vec3 pos,normalW,local;
    varying float ring,ao;
    uniform float cut,width,light,develop,aperture;
    uniform vec3 ground,ink;

    float grid(float x){
      float d=abs(fract(x+.5)-.5);
      float aa=max(.00001,fwidth(x));
      return (1.-smoothstep(.15*aa,1.15*aa,d))*(1.-smoothstep(.32,.84,aa));
    }
    float panel(float p,float origin,float halfWidth,float softness){
      return 1.-smoothstep(halfWidth,halfWidth+softness,abs(p-origin));
    }
    vec3 room(vec3 r){
      float y=r.y+.135*r.x+.09*light;
      vec3 warm=mix(vec3(.023,.015,.012),ground,.67);
      vec3 base=mix(vec3(.009,.011,.017),vec3(1.2,1.23,1.26),smoothstep(-.145,.65,y));
      base=mix(base,warm,1.-smoothstep(-.56,-.45,y));
      base*=1.-.95*panel(r.x-r.z*.23,.35,.13,.021);
      base*=1.-.87*panel(r.x-.17*r.y,-.43,.17,.14)*smoothstep(0.,.33,r.z);
      float strip=panel(y,.27,.066,.07)*(1.-smoothstep(.45,.84,abs(r.x)));
      float sign=panel(r.x+.14*r.y,-.74,.042,.037)*panel(y,.3,.37,.17);
      float skylight=panel(r.z+.09*r.x,.53,.2,.042)*smoothstep(.36,.64,y);
      float bounce=panel(y,-.365,.035,.078);
      float edge=panel(y,.86,.013,.021);
      return base+vec3(1.,.98,.95)*(sign*2.2+strip*1.16+skylight+edge)+ground*bounce*1.15;
    }
    void main(){
      vec3 n=normalize(normalW);
      vec3 eye=normalize(cameraPosition-pos);
      vec3 ray=reflect(-eye,n);
      float grazing=pow(1.-max(0.,dot(eye,n)),3.);
      #ifdef STUDIO_TURN
        // On the proof table the face turns far past the original key.
        // Swing the same two soft boxes across this new viewing angle.
        float a=STUDIO_TURN,b=a*.63;
        ray.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*ray.xz;
        ray.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*ray.yz;
      #endif
      vec3 chrome=room(ray)*(.75+.25*grazing);
      chrome+=vec3(.017,.016,.02);
      chrome*=pow(ao,1.13);
      chrome+=.18*grazing+ground*(.16*max(0.,-n.y));
      chrome=min(chrome,vec3(.765))+.235*(1.-exp(-max(chrome-.765,vec3(0.))*4.25));
      vec2 diag=mat2(.7071,-.7071,.7071,.7071)*local.xy;
      float delta=smoothstep(.094,.156,abs(diag.y));
      float horizontal=mix(grid(diag.y*23.),grid(length(local.xy)*23.),delta);
      float vertical=mix(grid(diag.x*13.),grid(atan(local.y,local.x)*15.278875),delta);
      horizontal=mix(grid(local.z*15.),max(horizontal,grid(ring*65.)*step(.002,ring)),smoothstep(.125,.174,abs(local.z)));
      float lines=max(max(horizontal,vertical)*.82,smoothstep(.6,1.,grazing));
      float key=dot(n,normalize(vec3(-.43,.72,.56)));
      vec3 clay=mix(ground,vec3(1.,.96,.88),.47+.23*key);
      clay*=.78+.25*key;
      vec3 wire=mix(clay*ao,vec3(.009,.008,.012),lines);
      vec3 finalColor=gl_FragCoord.x < width*cut ? wire : chrome;
      // Ink lifts off the stock at the lower right. A single narrow bevel
      // catches the key light as the face becomes a polished solid.
      if(develop<1.){
        float distance=dot(local.xy,vec2(-.36,.9))-.1*local.z+.071*sin(local.x*5.);
        float edge=distance-mix(-1.31,1.31,develop);
        vec3 pigment=ink*max(.31,.76+.24*n.z+.18*n.y);
        finalColor=mix(finalColor,pigment,smoothstep(-.048,.048,edge));
        finalColor+=vec3(.9,.72,.39)*(1.-smoothstep(.0,.062,abs(edge)))*(.5+.5*n.z);
      }
      if(aperture>0.){
        float w=.5+.5*sin(13.*local.y-7.*local.z+light*3.);
        vec3 reflected=mix(vec3(.19,.51,1.),vec3(.89,.38,.106),w);
        float lip=1.-smoothstep(.003,.074,abs(local.x));
        finalColor+=aperture*reflected*(lip*.61+grazing*.31);
        if(ring<-.5){
          float ridge=1.-smoothstep(.0,.025,.177-abs(local.z));
          float bevel=.5+.5*cos(26.*local.z+7.*local.y+light);
          vec3 wall=mix(ground*.117,reflected,.16+.38*bevel)*(.42+.58*aperture);
          finalColor=wall+ridge*vec3(.87,.95,1.)+.13*aperture*reflected;
        }
      }
      gl_FragColor=vec4(finalColor,1.);
      #include <colorspace_fragment>
    }
  `;
  // Both the full-page specimen and its exploded study use this finish.
  function makeFinishMaterial(turn=0){
    const uniforms={cut:{value:.51},width:{value:1},light:{value:0},ground:{value:new THREE.Color('#ff521c')},
      depth:{value:1},develop:{value:1},aperture:{value:0},ink:{value:new THREE.Color('#164031')}};
    const defines=turn?{STUDIO_TURN:turn.toFixed(3)}:{};
    return new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines});
  }
  function createFinish(canvas){
    if(!window.THREE || !canvas.getContext('webgl2',{alpha:true,antialias:true}))return null;
    const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
    renderer.setClearColor(0,0);
    const camera=new THREE.PerspectiveCamera(30,1,.1,20);
    camera.position.z=4.44;
    const geo=laminaObjects.rotorGeometry();
    const material=makeFinishMaterial(),{uniforms}=material;
    const piece=new THREE.Mesh(geo,material);
    let halves,full=false;
    let lastW=0,lastH=0;
    function resize(w,h){
      if(!w||!h||w===lastW&&h===lastH)return;
      lastW=w;lastH=h;
      const d=Math.min(window.EpisodeEntry?1.58:1.8,devicePixelRatio,Math.sqrt((window.EpisodeEntry?880000:1590000)/(w*h)));
      renderer.setSize(Math.round(w*d),Math.round(h*d),false);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      piece.scale.setScalar(Math.min(1,camera.aspect)*.949);
      uniforms.width.value=canvas.width;
    }
    function split(){
      halves=new THREE.Group();
      for(const g of laminaObjects.splitRotor(geo)){
        const m=material.clone();
        halves.add(new THREE.Mesh(g,m));
      }
    }
    const idle=window.EpisodeEntry&&window.requestIdleCallback?
      requestIdleCallback(()=>{if(!halves)split()},{timeout:1300}):0;
    function render(p,t,cut,x,y,color){
      const print=canvas.printPose,gate=canvas.gatePose;
      if(gate||full){
        resize(canvas.clientWidth,canvas.clientHeight);
        if(!gate){
          camera.clearViewOffset();
          camera.aspect=lastW/lastH;camera.updateProjectionMatrix();
          piece.scale.setScalar(Math.min(1,camera.aspect)*.949);
        }
      }
      full=!!gate;
      const turn=print?.turn??1,arc=print?.arc??0;
      uniforms.depth.value=print?.depth??1;
      uniforms.develop.value=print?.develop??1;
      uniforms.cut.value=cut;
      uniforms.light.value=Math.sin(.76*t+.58*p);
      uniforms.ground.value.set(color);
      piece.rotation.set(
        turn*(-.49+.29*p+.12*y+.103*Math.sin(t*.49))+.31*arc,
        turn*(-.56+.97*p+.23*x+.14*Math.sin(t*.36))-.42*arc,
        turn*(-.15+.31*p+.1*Math.cos(t*.36))+.22*arc-(1-turn)*(print?.angle??0));
      if(!gate){renderer.render(piece,camera);return}
      const {w,h,cx,cy,align,travel,part,base,gap}=gate;
      // When the canvas expands to the stage the same lens still projects
      // the object to its original rectangle. Move the optical centre
      // before opening the two real solids, without a second renderer.
      camera.setViewOffset(w,h,w*.5-cx,h*.5-cy,w,h);
      const scale=base/h*.949*(1+align*.19+travel*1.43);
      if(!halves)split();
      if(!part){
        piece.scale.setScalar(scale);
        const a=1-align;
        piece.rotation.set(piece.rotation.x*a,piece.rotation.y*a,piece.rotation.z*a);
        uniforms.cut.value=(cx+(cut-.5)*gate.figureWidth*a)/w;
        renderer.render(piece,camera);
        return;
      }
      const px=2*camera.position.z*Math.tan(camera.fov*Math.PI/360)/h;
      halves.children.forEach((half,i)=>{
        const sign=i===0?-1:1;
        const u=half.material.uniforms;
        u.aperture.value=Math.sin(Math.PI*part)**.47;
        u.cut.value=i===0?2:-1;u.width.value=canvas.width;
        u.ground.value.copy(uniforms.ground.value);u.light.value=uniforms.light.value+part;
        u.depth.value=u.develop.value=1;
        half.scale.setScalar(scale);
        half.position.x=sign*gap*px;
        half.rotation.set(.043*Math.sin(part*3.14),sign*(.91*part),sign*.082*part);
      });
      renderer.render(halves,camera);
    }
    function dispose(){
      if(idle)cancelIdleCallback(idle);
      halves?.children.forEach(piece=>{piece.geometry.dispose();piece.material.dispose()});
      geo.dispose();material.dispose();renderer.dispose();
    }
    return {resize,render,dispose};
  }
  createFinish.material=makeFinishMaterial;
  window.createFinish=createFinish;
})();
