/* Episode. A continuous, extruded empty-set symbol. The two counters and
   protruding flat-cut diagonal follow the supplied 1076 × 1076 mark. */
(() => {
  'use strict';
  const outline={outside:253/311,inside:191/311,slash:31.4/311,cap:251.5/311,depth:.177,bevel:.044};
  function rotorGeometry(arcSteps=55,rounds=5){
    const {outside,inside,slash,cap,depth,bevel}=outline;
    const {PI,asin,cos,sin,SQRT2}=Math;
    function shape(inset){
      const r=outside-inset,q=inside+inset,l=slash-inset,end=cap-inset;
      const half=PI*.25;
      const arc=(angle,R)=>{
        const lift=asin(l/R),out=[];
        for(let i=0;i<=arcSteps;i++){
          const a=angle+lift+(PI-2*lift)*i/arcSteps;
          out.push(new THREE.Vector2(R*cos(a),R*sin(a)));
        }
        return out;
      };
      const tip=sign=>[
        new THREE.Vector2(sign*(end+SQRT2*l),sign*end),
        new THREE.Vector2(sign*(end-SQRT2*l),sign*end)
      ];
      return [
        [...arc(half,r),...tip(-1),...arc(half+PI,r),...tip(1)],
        arc(half,q).reverse(),arc(half+PI,q).reverse()
      ];
    }
    const xyz=[],occlusion=[],index=[],dist=[];
    const faces=shape(bevel);
    const triangles=THREE.ShapeUtils.triangulateShape(faces[0],faces.slice(1));
    for(const side of [1,-1]){
      const base=xyz.length/3;
      for(const face of faces)for(const v of face){
        xyz.push(v.x,v.y,side*depth);occlusion.push(1);dist.push(0);
      }
      for(const [a,b,c]of triangles)index.push(base+a,base+(side>0?b:c),base+(side>0?c:b));
    }
    const sections=[];
    // Front bevel, straight walls and a mirrored back bevel.
    for(let i=0;i<=rounds;i++){
      const phi=i/rounds*PI*.5;
      sections.push([bevel*(1-cos(phi)),depth-bevel+bevel*sin(phi)]);
    }
    sections.unshift(...sections.map(([b,z])=>[b,-z]).reverse());
    for(const [c,loop]of faces.entries()){
      const base=xyz.length/3,len=loop.length;
      for(const [j,[inset,z]]of sections.entries()){
        const path=shape(inset)[c];
        for(let i=0;i<len;i++){
          const p=path[i];
          xyz.push(p.x,p.y,z);
          const light=(c===0?.97:.69);
          occlusion.push(light+(1-light)*smooth(inset/bevel));
          dist.push(inset);
          if(j){
            const a=base+(j-1)*len+i,b=base+(j-1)*len+(i+1)%len;
            index.push(a,b,b+len,a,b+len,a+len);
          }
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geo.setAttribute('cavity',new THREE.Float32BufferAttribute(occlusion,1));
    geo.setAttribute('course',new THREE.Float32BufferAttribute(dist,1));
    geo.computeVertexNormals();
    const n=geo.attributes.normal;
    for(let i=0;i<n.count;i++){
      if(Math.abs(xyz[i*3+2])>depth-.001)n.setXYZ(i,0,0,Math.sign(xyz[i*3+2]));
    }
    return geo;
  }
  function smooth(x){return x*x*(3-2*x)}

  // Clip original triangles in object space. Preserve the vertex normals,
  // ambient occlusion and engraved courses across the new seam. Cutting
  // through x=0 yields three convex cross sections, one on the slash and
  // two on the ring. Seal all of them so either side can turn in depth.
  function splitRotor(geometry){
    const {position,normal,cavity,course}=geometry.attributes,ids=geometry.index.array;
    const vertices=Array.from({length:position.count},(_,i)=>[
      position.getX(i),position.getY(i),position.getZ(i),
      normal.getX(i),normal.getY(i),normal.getZ(i),cavity.getX(i),course.getX(i)
    ]);
    return [-1,1].map(sign=>{
      const coords=[],normals=[],ao=[],distances=[];
      const profiles=[new Map(),new Map(),new Map()];
      function vertex(v){
        coords.push(v[0],v[1],v[2]);normals.push(v[3],v[4],v[5]);
        ao.push(v[6]);distances.push(v[7]);
      }
      function crossing(a,b){
        const s=a[0]/(a[0]-b[0]);
        const v=a.map((x,k)=>x+s*(b[k]-x));
        v[0]=0;
        return v;
      }
      for(let i=0;i<ids.length;i+=3){
        const path=[];
        for(let k=0;k<3;k++){
          const a=vertices[ids[i+k]],b=vertices[ids[i+(k+1)%3]];
          if(a[0]*sign>=0)path.push(a);
          if(a[0]*b[0]<0)path.push(crossing(a,b));
        }
        if(path.length<3)continue;
        for(let k=1;k+1<path.length;k++){vertex(path[0]);vertex(path[k]);vertex(path[k+1])}
        for(const [x,y,z] of path){
          if(x!==0)continue;
          const section=y<-.37?0:y>.37?2:1;
          profiles[section].set(Math.round(y*1e6)+','+Math.round(z*1e6),[0,y,z,-sign,0,0,1,-1]);
        }
      }
      for(const group of profiles){
        const loop=Array.from(group.values());
        const y=loop.reduce((r,v)=>r+v[1],0)/loop.length;
        const angle=v=>Math.atan2(v[2],v[1]-y);
        loop.sort((a,b)=>sign*(angle(b)-angle(a)));
        const centre=[0,y,0,-sign,0,0,1,-1];
        for(let i=0;i<loop.length;i++){
          vertex(centre);vertex(loop[i]);vertex(loop[(i+1)%loop.length]);
        }
      }
      const g=new THREE.BufferGeometry();
      for(const [key,values,size]of [['position',coords,3],['normal',normals,3],['cavity',ao,1],['course',distances,1]])
        g.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
      g.computeBoundingSphere();
      return g;
    });
  }

  function rotorMaterial(count) {
    return new THREE.ShaderMaterial({
      defines: { BODY_COUNT: count },
      uniforms: {
        centers: { value: Array.from({length: count}, () => new THREE.Vector4()) },
        accent: { value: new THREE.Color('#ff511f') },
        press: { value: 0 },
        cursor: { value: new THREE.Vector3(0, 0, 2) },
        intensity: { value: 0 },
        lamp: { value: 0 }
      },
      vertexShader: `
        attribute float cavity;
        attribute float finish;
        uniform vec4 centers[BODY_COUNT];
        varying vec3 vNormal;
        varying vec3 vWorld;
        varying vec3 vLocal;
        varying float vShade;
        varying float vFinish;

        void main() {
          vec4 p = instanceMatrix * vec4(position, 1.);
          vec3 n = normalize(mat3(instanceMatrix) * normal);
          float shadow = 0.;
          for (int i = 0; i < BODY_COUNT; i++) {
            if (i == gl_InstanceID) continue;
            vec3 other = centers[i].xyz - p.xyz;
            float dist2 = max(dot(other, other), 0.025);
            float radius = centers[i].w;
            float cover = clamp(radius * radius * 0.52 / dist2, 0., 1.);
            shadow += cover * max(0., dot(n, other * inversesqrt(dist2)) + 0.07);
          }
          vShade = cavity * exp(-shadow * 1.22);
          vNormal = n;
          vWorld = p.xyz;
          vLocal = position;
          vFinish = finish;
          gl_Position = projectionMatrix * modelViewMatrix * p;
        }
      `,
      fragmentShader: `
        uniform vec3 accent;
        uniform float press;
        uniform vec3 cursor;
        uniform float intensity;
        uniform float lamp;
        varying vec3 vNormal;
        varying vec3 vWorld;
        varying vec3 vLocal;
        varying float vShade;
        varying float vFinish;

        float band(float coord, float center, float halfWidth, float softness) {
          return 1.0 - smoothstep(halfWidth, halfWidth + softness, abs(coord - center));
        }
        vec3 reflections(vec3 r, float rough) {
          vec3 light = vec3(0.01,0.013,0.019);
          float panel = band(r.y + r.x * 0.31, 0.76, 0.115, rough)
                      * band(r.x, -0.14, 0.61, rough) * smoothstep(-0.7,0.2,r.z);
          float strip = band(r.x + r.y * 0.12, 0.65, 0.046, rough * 0.47)
                      * band(r.y, 0.12, 0.49, rough) * smoothstep(-0.22,0.24,r.z);
          float window = band(r.x - r.z * 0.11, -0.78, 0.065, rough)
                      * band(r.y, 0.38, 0.38, rough) * smoothstep(-0.85,-0.18,r.z);
          float bounce = band(r.y + r.x * 0.22, -0.55, 0.04, rough + 0.084);
          light += vec3(1.0,0.99,0.97) * panel * 3.4;
          light += vec3(0.92,0.95,1.0) * (strip * 1.8 + window * 2.4);
          light += vec3(0.25,0.27,0.33) * (0.28 * bounce + smoothstep(0.0,0.8,r.y));
          light += vec3(0.85,0.89,1.0) * band(r.y, 0.21, 0.028, rough) * max(-r.z,0.);
          return light;
        }

        void main() {
          vec3 n = normalize(vNormal);
          vec3 eye = normalize(cameraPosition - vWorld);
          #if BODY_COUNT == 1
            n = mat3(viewMatrix) * n;
            eye = mat3(viewMatrix) * eye;
          #endif
          vec3 viewReflection = reflect(-eye, n);
          bool lacquer = vFinish < 0.5;
          bool porcelain = vFinish > 0.5 && vFinish < 1.5;
          bool rubber = vFinish > 2.5;
          vec3 base = lacquer ? accent : porcelain ? vec3(0.68,0.69,0.76) : vec3(0.0065,0.0075,0.012);
          float rough = lacquer ? 0.085 : porcelain ? 0.32 : rubber ? 0.49 : 0.048;
          float gloss = lacquer ? 0.21 : porcelain ? 0.047 : rubber ? 0.022 : 0.16;
          float grain = fract(sin(dot(floor(vLocal.xy * 765.0), vec2(12.9823,44.366))) * 763.91);
          vec3 L = normalize(vec3(-0.46 + 0.16 * lamp, 0.83, 0.57));
          float key = pow(max(0., 0.58 + 0.42 * dot(n, L)), 2.8);
          float fill = max(0., dot(n, vec3(0.85,0.35,0.41)));
          float fresnel = pow(1.0 - max(dot(n,eye),0.0), 4.);
          float depth = smoothstep(-3.0, 1.54, vWorld.z);
          vec3 diffuse = base * (0.155 + 1.05 * key + 0.25 * fill);
          vec3 specular = reflections(viewReflection, rough) * (gloss + fresnel * 0.61);
          if (lacquer) specular *= mix(vec3(1.), sqrt(accent), 0.31);
          vec3 beam = cursor - vWorld;
          float distance2 = dot(beam,beam);
          float highlight = pow(max(dot(viewReflection, normalize(beam)),0.), 17.);
          vec3 light = (base * 0.85 + vec3(highlight)) * intensity / (1.0 + 0.92 * distance2);
          vec3 color = (diffuse + light) * vShade + specular * sqrt(vShade);
          #if BODY_COUNT == 1
            float sweep = band(viewReflection.y + .42 * viewReflection.x, .28 * lamp, .022, .14);
            color += vec3(.32,.69,1.) * (fresnel * .95 + sweep * .3);
            color += vec3(1.,.54,.13) * max(0.,-n.y) * .19;
          #else
            if(!lacquer && !porcelain && !rubber){
              vec3 m=viewReflection;
              float horizon=smoothstep(-.23,.05,m.y+.28*m.x);
              float rim=band(m.y-.24*m.x,-.42,.09,.13);
              vec3 sky=mix(vec3(.04,.045,.05),vec3(.81,.83,.86),horizon);
              sky+=vec3(.72,.72,.68)*rim;
              sky*=.22+.78*smoothstep(.08,.3,abs(m.x-.49*m.z));
              color=(.89*sky+.37*reflections(m,.108))*sqrt(vShade);
            }
            if(porcelain)color+=vec3(.09,.087,.074)*vShade;
            color *= mix(.52,1.0,depth);
            color += vec3(.048,.046,.043) * (1.0 - depth);
          #endif
          color *= 1.0 + (grain - 0.5) * (porcelain || rubber ? 0.094 : 0.01);
          color = min(color, vec3(0.75)) + 0.25 * (1.0 - exp(-max(vec3(0.), color - 0.75)*4.));
          // A travelling edge presses the lacquer flat into solid printed ink.
          float edge=dot(vLocal.xy,vec2(.74,-.42))+1.16-press*2.32;
          if(press>0. && edge<.014)color=accent;
          if(press>0. && edge>=.014 && edge<.054)color+=vec3(.35,.18,.13);
          gl_FragColor = vec4(color, 1.);
          #include <colorspace_fragment>
        }
      `
    });
  }
  window.laminaObjects = { rotorGeometry, rotorMaterial, splitRotor };
})();
