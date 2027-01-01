/* Show only the supplied Flex C3 visual assembly. Positions are in metres,
   +Z is up, +Y is forward. Nothing in this file simulates or scores a run. */
(() => {
  'use strict';
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), radians=Math.PI/180;
  const mix=(a,b,u)=>a+(b-a)*u;
  const diff=(a,b)=>((b-a+540)%360)-180;
  const entry=new URL('art/flex.js',document.currentScript.src);
  const mobile=!!window.EpisodeEntry;
  const compact=mobile&&/^https?:$/.test(entry.protocol);
  async function read(bytes){
    const unpacked=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const buffer=await new Response(unpacked).arrayBuffer();
    const length=new DataView(buffer).getUint32(0,true),base=length+4;
    const manifest=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
    return {buffer,base,manifest};
  }
  async function unpack(){
    if(compact){
      try{
        const request=window.EpisodeEntry.takeModel?.()||fetch(new URL('flex-mobile.bin',entry))
          .then(response=>response.ok?response.arrayBuffer():null);
        const data=await request;
        if(data)return await read(data);
      }catch{/* The original assembly remains a compatible fallback. */}
    }
    // A script wrapper also works when the reader opens index.html from Finder.
    const tag=document.createElement('script');
    tag.src=entry.href;
    try {
      await new Promise((ok,no)=>{tag.onload=ok;tag.onerror=no;document.head.append(tag)});
    } finally {tag.remove()}
    const encoded=window.episodeMesh;
    delete window.episodeMesh;
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    return read(bytes);
  }
  async function build(T,track){
    const {buffer,base,manifest:m}=await unpack();
    const items=Object.entries;
    const textures={},materials={},library={};
    await Promise.all(items(m.textures).map(async ([name,[offset,length]])=>{
      const uri=URL.createObjectURL(new Blob([new Uint8Array(buffer,base+offset,length)],{type:m.textureType||'image/png'}));
      try{
        const image=new Image();image.src=uri;await image.decode();
        const map=textures[name]=new T.Texture(image);
        map.colorSpace=T.SRGBColorSpace;
        map.wrapS=map.wrapT=T.RepeatWrapping;
        map.anisotropy=mobile?2:4;map.needsUpdate=true;
      }finally{URL.revokeObjectURL(uri)}
    }));
    for(const [name,[map,[r,g,b,a]]]of items(m.materials)){
      const material=materials[name]=new T.MeshStandardMaterial({
        color:new T.Color(r,g,b),map:textures[map]||null,opacity:a,transparent:a<1,
        depthWrite:a===1,roughness:a<1?.24:.62,metalness:a<1?.1:.08,side:T.DoubleSide
      });
      material.name=name;
      material.forceSinglePass=true;
    }
    let slice=performance.now();
    for(const [name,[n,count,pos,nor,ind,lo,s]] of items(m.geometry)){
      if(mobile&&performance.now()-slice>5.5){
        if(window.scheduler?.yield)await window.scheduler.yield();
        else await new Promise(resolve=>setTimeout(resolve,0));
        slice=performance.now();
      }
      const geo=library[name]=new T.BufferGeometry();
      const q=new Uint16Array(buffer,base+pos,5*n),p=new Float32Array(n*3),uv=new Float32Array(n*2);
      const normal=nor===null?null:new Int8Array(buffer,base+nor,n*3);
      const ns=normal?new Int8Array(n*3):null;
      for(let j=0;j<5;j++){
        const quant=s[j]/65535,step=j>2?2:3,dest=j>2?uv:p;
        for(let i=0,k=j>2?j-3:j;i<n;i++,k+=step){
          dest[k]=lo[j]+quant*q[n*j+i];
          if(j<3&&ns)ns[k]=normal[n*j+i];
        }
      }
      geo.setAttribute('position',new T.BufferAttribute(p,3));
      geo.setAttribute('uv',new T.BufferAttribute(uv,2));
      geo.setIndex(new T.BufferAttribute(new (n>65535?Uint32Array:Uint16Array)(buffer,base+ind,count),1));
      if(ns)geo.setAttribute('normal',new T.BufferAttribute(ns,3,true));else geo.computeVertexNormals();
      geo.computeBoundingBox();geo.computeBoundingSphere();geo.name=name;
    }
    const field=new T.Group(),nodes=[],map=new Map();
    function install(obj,parent,v){
      obj.position.fromArray(v);
      obj.quaternion.set(v[4],v[5],v[6],v[3]).normalize();
      (parent<0?field:nodes[parent]).add(obj);
    }
    for(const [parent,name,id,v] of m.nodes){
      const part=new T.Group();
      install(part,parent,v);part.name=name;nodes.push(part);map.set(id,part);
    }
    const robot=nodes.find(obj=>obj.name==='Flex');
    robot.removeFromParent();
    for(const [parent,name,mat,v] of m.instances){
      const mesh=new T.Mesh(library[name],materials[mat]);
      install(mesh,parent,v);mesh.name=name;
      mesh.receiveShadow=true;
    }
    robot.traverse(o=>{if(o.isMesh)o.castShadow=true});
    const clips={};
    for(const [label,{ids,offset,frames}] of items(m.clips)){
      const targets=ids.map(i=>map.get(i)),stride=ids.length*7;
      const array=new Float32Array(buffer,base+offset,frames*stride);
      let last=-1;
      clips[label]=f=>{
        f=clamp(f);
        if(last===f)return;
        last=f;
        const t=f*(frames-1),lo=Math.floor(t),frac=t-lo,hi=Math.min(frames-1,lo+1);
        let k=lo*stride,h=hi*stride;
        for(const o of targets){
          const x=mix(array[k],array[h],frac),y=mix(array[k+1],array[h+1],frac),z=mix(array[k+2],array[h+2],frac);
          o.position.set(x,y,z);
          const w=mix(array[k+3],array[h+3],frac);
          o.quaternion.set(mix(array[k+4],array[h+4],frac),mix(array[k+5],array[h+5],frac),mix(array[k+6],array[h+6],frac),w).normalize();
          k+=7;h+=7;
        }
      };
    }
    // Integrate once along the original samples, so reverse scrubbing gives
    // exactly the same wheel angle as forward playback at the same instant.
    const wheels=m.wheels.map(id=>{
      const part=map.get(id),offset=part.position.x*1000;
      let angle=0;
      const angles=track.map((b,i)=>{
        if(!i)return 0;
        const a=track[i-1],yaw=b[3]*radians;
        const distance=(b[1]-a[1])*Math.sin(yaw)+(b[2]-a[2])*Math.cos(yaw);
        angle-=(distance-diff(a[3],b[3])*radians*offset)*2*Math.PI/m.wheelTravel;
        return angle;
      });
      return {part,base:part.quaternion.clone(),angles};
    });
    const X=new T.Vector3(1,0,0),rotor=map.get(65);
    function setPose(sample,solo,lift,grip){
      const {x,y,heading,index:i,fraction:u}=sample;
      robot.position.set(solo?0:x,solo?0:y,0);
      robot.rotation.z=solo?0:-heading*radians;
      clips.arm(lift/m.liftMax);clips.claw(grip);
      for(const {part,base,angles}of wheels){
        part.quaternion.setFromAxisAngle(X,mix(angles[i],angles[i+1],u)).multiply(base);
      }
      rotor.quaternion.setFromAxisAngle(X,lift/16.6666667*2.5*radians);
    }
    const timeline=window.episodeRun.setup(T,m,nodes,map,setPose);
    return {field,robot,setPose,timeline,parts:m.instances.length};
  }
  // The authoring hierarchy still owns all movement. Repeated opaque
  // meshes (wheels, pins, cups) share a GPU draw on smaller devices.
  function batch(T,root){
    const repeated=new Map(),groups=[];
    root.traverse(o=>{
      if(!o.isMesh||o.material.transparent)return;
      const key=o.geometry.id+'|'+o.material.id+'|'+o.castShadow;
      if(!repeated.has(key))repeated.set(key,[]);
      repeated.get(key).push(o);
    });
    for(const sources of repeated.values()){
      if(sources.length<2)continue;
      const first=sources[0];
      const group=new T.InstancedMesh(first.geometry,first.material,sources.length);
      group.frustumCulled=false;
      group.castShadow=first.castShadow;
      group.receiveShadow=first.receiveShadow;
      group.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for(const mesh of sources)mesh.visible=false;
      root.add(group);groups.push({group,sources});
    }
    const inverse=new T.Matrix4(),relative=new T.Matrix4();
    return ()=>{
      if(!root.visible||!groups.length)return;
      root.updateMatrixWorld(true);inverse.copy(root.matrixWorld).invert();
      for(const {group,sources} of groups){
        let i=0;
        for(const source of sources){
          let owner=source.parent;
          while(owner!==root&&owner.visible)owner=owner.parent;
          if(owner!==root)continue;
          group.setMatrixAt(i++,relative.multiplyMatrices(inverse,source.matrixWorld));
        }
        group.count=i;group.visible=i>0;group.instanceMatrix.needsUpdate=true;
      }
    };
  }
  function pathLayer(T,track){
    // Two triangles per nonzero segment. Keep the width independent of GL
    // line-width limits, and truncate only the current segment in the shader.
    const pts=[],times=[];
    for(let i=1;i<track.length;i++){
      const [a,x,y]=track[i-1],[b,u,v]=track[i],d=Math.hypot(u-x,v-y);
      if(d<.05)continue;
      const dx=(v-y)*8/d,dy=(x-u)*8/d;
      for(const [at,side] of [[0,-1],[1,-1],[1,1],[1,1],[0,1],[0,-1]]){
        pts.push(((at?u:x)+side*dx)/1000,((at?v:y)+side*dy)/1000,.009);
        times.push(at?b:a);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    geometry.setAttribute('at',new T.Float32BufferAttribute(times,1));
    const material=new T.ShaderMaterial({
      uniforms:{progress:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:'attribute float at; varying float time; void main(){time=at;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying float time; uniform float progress;void main(){if(time>progress)discard;gl_FragColor=vec4(.96,1.,.29,.84);}'
    });
    const strip=new T.Mesh(geometry,material);
    strip.renderOrder=3;return strip;
  }
  function floorShadow(T){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=192;
    const c=canvas.getContext('2d'),g=c.createRadialGradient(96,96,20,96,96,96);
    g.addColorStop(0,'rgba(2,7,23,.78)');g.addColorStop(.5,'rgba(4,8,26,.44)');g.addColorStop(1,'rgba(2,7,23,0)');
    c.fillStyle=g;c.fillRect(0,0,192,192);
    const map=new T.CanvasTexture(canvas);
    return new T.Mesh(new T.PlaneGeometry(.61,.64),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  }
  window.makeFlex=async function(canvas,track){
    const T=window.THREE;
    // The page-wide light samples this transparent silhouette between replay
    // frames. Keep the last pose available when the camera or clock stops.
    if(!T||!window.DecompressionStream||!canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'}))return null;
    const {field,robot,setPose,timeline,parts}=await build(T,track);
    const sync=mobile?[batch(T,field),batch(T,robot)]:[];
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.02,24);
    camera.up.set(0,0,1);
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setClearColor(0,0);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const hemi=new T.HemisphereLight(0xe7f1ff,0xffe1c2,1.57);
    hemi.position.set(0,0,3);
    const key=new T.DirectionalLight(0xfff7ec,2.06);
    key.castShadow=true;
    key.shadow.mapSize.setScalar(mobile?512:1024);
    Object.assign(key.shadow.camera,{left:-.58,right:.58,top:.58,bottom:-.58,near:.4,far:5});
    key.shadow.normalBias=.0018;key.shadow.bias=-.00014;
    const rim=new T.DirectionalLight(0xb8dcff,2.46);
    rim.position.set(1,-1.4,1);
    const soft=new T.DirectionalLight(0xcbdfff,.8);soft.position.set(1.3,1,.3);
    const ground=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShadowMaterial({color:0x010c39,opacity:.26}));
    ground.receiveShadow=true;ground.position.z=-.002;
    const contact=floorShadow(T);contact.position.z=.003;contact.renderOrder=2;
    const trace=pathLayer(T,track);
    const cursor=new T.Mesh(new T.RingGeometry(.237,.259,80),new T.MeshBasicMaterial({color:0xebff69,side:T.DoubleSide,depthWrite:false}));
    cursor.position.z=.02;
    scene.add(robot,field,hemi,key,key.target,rim,soft,contact,ground,trace,cursor);
    const focus=new T.Vector3(),origin=new T.Vector3();
    const side=new T.Vector3(),vertical=new T.Vector3(),corner=new T.Vector3();
    // Perspective fit: the near two corners are larger than the far two.
    // Use the eight corners of the actual perimeter, including the drums,
    // and balance the margins without flattening the board into a map.
    function fitBoard(a,b,ratio){
      const cs=Math.cos(a),sn=Math.sin(a),sinB=Math.sin(b),cosB=Math.cos(b);
      side.set(-cs,sn,0);
      vertical.set(-sn*sinB,-cs*sinB,cosB);
      origin.set(sn*cosB,cs*cosB,sinB);
      let l=-Infinity,r=l,t=l,d=l;
      const v=Math.tan(camera.fov*radians*.5),kx=v*ratio*.95,ky=v*.84;
      for(const x of [-1.89,1.89])for(const y of [-1.89,1.89])for(const z of [-.05,.405]){
        corner.set(x,y,z);
        const u=corner.dot(side)/kx,w=corner.dot(vertical)/ky,depth=corner.dot(origin);
        l=Math.max(l,depth-u);r=Math.max(r,depth+u);t=Math.max(t,depth+w);d=Math.max(d,depth-w);
      }
      const dist=Math.max((l+r)/2,(t+d)/2);
      focus.copy(side).multiplyScalar((r-l)*kx/2).addScaledVector(vertical,(t-d)*ky/2);
      return dist;
    }
    let W=0,H=0;
    function size(){
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||w===W&&h===H)return;
      W=w;H=h;renderer.setPixelRatio(Math.min(devicePixelRatio||1,mobile?1.65:2.25,Math.sqrt((mobile?850000:2230000)/(w*h))));
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    function draw({mode,angle,pitch,zoom,sample,lift,grip,time,emptyField=false}){
      size();
      const solo=mode==='robot',overview=mode==='arena';
      const close=overview&&!emptyField?1-(canvas.approach??1):0;
      // As the pass opens the board unfolds under the actual robot. Its
      // tyre contact point stays fixed throughout the change of scale.
      const spread=T.MathUtils.smoothstep(1-close,.025,.793);
      field.visible=!solo&&spread>0;ground.visible=solo;
      robot.visible=contact.visible=!emptyField;
      trace.visible=!solo&&!emptyField&&spread===1;cursor.visible=overview&&!emptyField&&spread===1;
      trace.material.uniforms.progress.value=time;
      setPose(sample,solo,lift,grip);
      if(!solo&&!emptyField)timeline.apply(time);
      const {x,y}=robot.position;
      contact.position.set(x,y,.003);contact.rotation.z=robot.rotation.z;
      cursor.position.set(x,y,.026);
      key.target.position.set(x,y,.19);key.position.set(x-1.2,y+1.6,2.6);
      const a=(angle-37*close)*radians,b=(pitch-13*close)*radians;
      const ratio=camera.aspect;
      let distance;
      if(solo){
        focus.set(0,.032,.194+.165*Math.max(0,(lift-860)/1140));
        distance=Math.max(1.16,1.30/ratio)+.32*Math.max(0,(lift-1050)/950);
      }else if(overview){
        if(emptyField){focus.set(0,0,.05);distance=7.10}
        else{
          distance=fitBoard(a,b,ratio);
          if(close){
            const near=Math.max(1.27,1.36/ratio);
            const full=distance;
            distance=near*Math.pow(full/near,T.MathUtils.smoothstep(1-close,.075,.974));
            const k=spread*distance/full;
            focus.x=x+(focus.x-x)*k;
            focus.y=y+(focus.y-y)*k;
            focus.z=.19+(focus.z-.19)*k;
            field.scale.setScalar(k);
            field.position.set(x*(1-k),y*(1-k),0);
          }
        }
      }else{
        focus.set(x,y,.21+.075*lift/2000);distance=Math.max(2.25,2.32/ratio);
      }
      if(!close){
        field.scale.setScalar(1);field.position.set(0,0,0);
      }
      distance/=zoom;
      origin.set(Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),Math.sin(b));
      camera.position.copy(focus).addScaledVector(origin,distance);
      camera.lookAt(focus);camera.updateMatrixWorld();
      for(const update of sync)update();
      renderer.render(scene,camera);
    }
    function dispose(){
      const assets=new Set();
      scene.traverse(o=>{
        if(o.isInstancedMesh)assets.add(o);
        if(o.geometry)assets.add(o.geometry);
        if(o.material){assets.add(o.material);if(o.material.map)assets.add(o.material.map)}
      });
      assets.forEach(a=>a.dispose());key.shadow.dispose();renderer.dispose();
    }
    if(mobile&&renderer.compileAsync){
      try{await renderer.compileAsync(scene,camera)}catch{/* Draw can still compile individual materials. */}
    }
    return {draw,dispose,parts};
  };
})();
