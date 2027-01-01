/* Refractive wake for a page with real-time media. The host provides the
   current frame in CSS pixels via paint(ctx, w, h). Keep type above the water.
   Requires Three.js, ScrollMotion and a WebGL 2 float render target. */
(() => {
  'use strict';
  const vertexShader = `
    varying vec2 uv0;
    void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}
  `;

  // RG = horizontal flow, B = height, A = vertical velocity. Back-trace the
  // moving sheet, then integrate a damped wave from four adjoining heights.
  const advance = `
    varying vec2 uv0;
    uniform sampler2D lake;
    uniform vec2 screen;
    uniform vec2 stepUV;
    uniform vec2 fromPx;
    uniform vec2 toPx;
    uniform float dt;
    uniform float time;
    uniform float power;
    uniform float prior;
    uniform float brush;
    uniform float paint;
    void main(){
      vec2 p=uv0*screen;
      vec4 state=texture2D(lake,uv0);
      vec2 v=state.xy;
      vec2 n=vec2(-v.y,v.x);
      float gust=sin(p.x*.034+p.y*.011+time*1.3+1.1*cos(p.y*.046-time))
                *cos(p.y*.026-p.x*.009+time*.82);
      vec2 oldUV=uv0-(v+n*(gust*.29+.05))*dt*175./screen;
      vec4 s=texture2D(lake,oldUV);
      vec2 dx=vec2(stepUV.x,0.),dy=vec2(0.,stepUV.y);
      float l=texture2D(lake,oldUV-dx).b;
      float r=texture2D(lake,oldUV+dx).b;
      float b=texture2D(lake,oldUV-dy).b;
      float t=texture2D(lake,oldUV+dy).b;
      float lap=l+r+b+t-4.*s.z;
      float tick=dt*60.;
      // The sideways current stops first. The signed height keeps travelling
      // across that current, so a released stroke separates into two fronts.
      float rise=(s.w+lap*.485*tick)*exp(-dt*1.81);
      float h=(s.z+rise*tick)*exp(-dt*(.86+.18*gust));
      vec2 drift=s.xy*exp(-dt*(5.15+.38*gust))-vec2(r-l,t-b)*dt*3.7;
      if(paint>.5){
        vec2 delta=toPx-fromPx;
        float lengthPx=max(length(delta),.001);
        vec2 forward=delta/lengthPx, side=vec2(-forward.y,forward.x);
        float along=dot(p-fromPx,forward);
        float u=clamp(along/lengthPx,0.,1.);
        float amplitude=mix(prior,power,u);
        float radius=brush*(.091+amplitude*(.17+.59*amplitude))*(1.+.217*gust);
        float across=dot(p-fromPx,side)/radius;
        float cap=(along-u*lengthPx)/radius;
        float q=across*across+cap*cap*1.15;
        float pressure=exp(-1.10*q);
        // A continuous swept fingertip. No position-only disc or idle light.
        float deposit=pressure*amplitude;
        vec2 current=forward+side*(.39*across+.15*gust);
        float influence=clamp((deposit-length(drift)*.7)*3.7,0.,1.);
        drift=mix(drift,current*deposit,influence);
        rise=mix(rise,0.,influence);
        h=max(h,deposit*pow(max(.001,amplitude),.47));
      }
      gl_FragColor=vec4(clamp(drift,vec2(-1.3),vec2(1.3)),clamp(h,-.5,1.),clamp(rise,-.2,.2));
    }
  `;

  const composite = `
    varying vec2 uv0;
    uniform sampler2D lake;
    uniform sampler2D frame;
    uniform vec2 screen;
    uniform vec2 stepUV;
    uniform float brush;
    uniform float opacity;
    uniform float surfaces;
    float dither(vec2 p){
      return fract(52.982*.99999*fract(dot(p,vec2(.06711056,.00583715))));
    }
    void main(){
      vec4 s=texture2D(lake,uv0);
      float h=s.z;
      float force=length(s.xy);
      float energy=max(abs(h),force);
      if(energy<.012){gl_FragColor=vec4(0.);return;}
      vec4 here=texture2D(frame,uv0);
      if(here.a<.01){gl_FragColor=vec4(0.);return;}
      vec2 dx=vec2(stepUV.x,0.),dy=vec2(0.,stepUV.y);
      vec2 slope=vec2(texture2D(lake,uv0+dx).z-texture2D(lake,uv0-dx).z,
                      texture2D(lake,uv0+dy).z-texture2D(lake,uv0-dy).z);
      slope*=brush/(stepUV*screen*2.);
      float steep=length(slope);
      vec2 normal=slope/max(.001,steep);
      vec2 wind=s.xy/max(force,.001);
      float sheet=smoothstep(.014,.46,force);
      float crest=smoothstep(.01,.113,abs(h))*smoothstep(.024,.225,steep);
      float weight=sheet+(1.-sheet)*crest*.84;
      float lens=smoothstep(.015,.26,energy);
      vec2 warp=brush*(s.xy*(.63+1.76*force)*lens + .44*slope*sqrt(lens)/(1.+steep));
      vec2 sampleUV=uv0-warp/screen;
      // Stratified, short directional spread. Fast strokes pick up a little
      // more light in the direction of travel than across the glass.
      float noise=dither(gl_FragCoord.xy)-.5;
      vec2 smear=(wind+normal*.15)*brush*.47*force/screen;
      vec2 shift=(normal*min(steep,1.)+wind*.24)*min(4.,brush*.083)*lens/screen;
      vec4 rgb=vec4(0.);
      for(int i=0;i<GLASS_SAMPLES;i++){
        float k=(float(i)+noise)/float(GLASS_SAMPLES-1)-.5;
        vec2 uv=sampleUV+k*smear;
        vec4 mid=texture2D(frame,uv);
        rgb+=vec4(texture2D(frame,uv+shift).r,mid.g,texture2D(frame,uv-shift).b,mid.a)/float(GLASS_SAMPLES);
      }
      float luma=dot(rgb.rgb,vec3(.23,.67,.1));
      float edge=smoothstep(.019,.2,steep)*smoothstep(.012,.078,energy);
      float angle=dot(normal,vec2(-.56,.829));
      float band=dot(normal,wind)*1.03+angle*.85+steep*6.1+7.*h;
      // Caustics occupy thin moving slices of the slope. The broad middle
      // remains optically clear instead of painting a coloured ribbon.
      float incident=dot(normal,vec2(-.61,.79));
      float amplitude=1.-smoothstep(.16,.48,h);
      float rim=exp(-pow(abs(steep-.37)*12.,2.))*amplitude;
      float crease=exp(-pow(abs(steep-.215)*18.,2.))*amplitude;
      float gleam=pow(.5+.5*cos(band*1.67),3.);
      float wavefront=smoothstep(.012,.115,energy);
      float spec=pow(max(0.,.52+angle*.48),3.);
      float fresnel=clamp(.16*edge+.44*edge*gleam+.74*rim*wavefront,0.,1.);
      float split=sin(band+steep*2.2+.33*incident);
      vec3 tint=mix(vec3(.072,.003,-.049),vec3(-.061,.024,.105),.5+.5*split)*fresnel;
      vec3 color=rgb.rgb;
      color+=tint*(.15+.87*luma);
      color+=vec3(.84,.95,1.)*(spec*.062*edge+.153*rim*wavefront+.037*gleam*edge)*(.12+.88*luma);
      color-=(.014*edge+.062*crease*wavefront)*(1.-spec);
      // A host can mark three surfaces in the single source texture.
      // Clear protects an image. Solid is live artwork. Half coverage is
      // the paper behind real DOM ink: return only the optical difference
      // so letters and the site's own gradients remain sharp.
      if(surfaces>.5 && max(here.a,rgb.a)<.615){
        vec3 base=here.rgb;
        float key=dot(base,vec3(.23,.67,.10));
        float pickup=.118*spec*edge+.185*rim*wavefront+.049*gleam*edge;
        float shadow=(.026*edge+.072*crease*wavefront+.019*sheet)*(1.-.79*spec);
        vec3 delta=tint*(.54+.52*key)+vec3(.81,.93,1.)*pickup*(1.-.38*key)
                  -vec3(1.,.95,.81)*shadow*(.54+.62*key);
        // Minimum premultiplied contribution that can give this signed
        // reflection on the local surface, bounded over text and controls.
        vec3 need=max(delta/max(1.-base,.075),-delta/max(base,.075));
        float a=clamp(max(need.x,max(need.y,need.z)),0.,.246);
        float gain=opacity*weight*smoothstep(.11,.47,here.a);
        gl_FragColor=vec4(clamp(delta+base*a,vec3(0.),vec3(a)),a)*gain;
        return;
      }
      float coverage=surfaces>.5
        ? smoothstep(.24,.5,here.a)*smoothstep(.31,.82,rgb.a) : here.a*rgb.a;
      float alpha=opacity*weight*coverage;
      gl_FragColor=vec4(clamp(color,0.,1.)*alpha,alpha);
    }
  `;

  function createWake(canvas,paint){
    if (!window.THREE || !paint) return null;
    const mobile=matchMedia('(pointer:coarse)').matches;
    const context=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true});
    if (!context || !context.getExtension('EXT_color_buffer_float')) return null;
    const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,premultipliedAlpha:true});
    const backing=document.createElement('canvas');
    const ctx=backing.getContext('2d',{alpha:true});
    const frame=new THREE.CanvasTexture(backing);
    frame.generateMipmaps=false;
    frame.minFilter=THREE.LinearFilter;
    const opts={type:THREE.HalfFloatType,depthBuffer:false,stencilBuffer:false,generateMipmaps:false};
    let read=new THREE.WebGLRenderTarget(1,1,opts), write=read.clone();
    const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const start=new THREE.Vector2(), end=new THREE.Vector2();
    const screen=new THREE.Vector2(),stepUV=new THREE.Vector2();
    const stroke=ScrollMotion.strokeState();
    const U={
      lake:{value:null},frame:{value:frame},screen:{value:screen},stepUV:{value:stepUV},
      fromPx:{value:start},toPx:{value:end},dt:{value:0},time:{value:0},
      brush:{value:1},power:{value:0},prior:{value:0},paint:{value:0},opacity:{value:1},surfaces:{value:0}
    };
    const material=fragmentShader=>new THREE.ShaderMaterial({
      defines:{GLASS_SAMPLES:mobile?3:5},uniforms:U,vertexShader,fragmentShader,depthWrite:false,depthTest:false,blending:THREE.NoBlending
    });
    const fluid=material(advance),glass=material(composite);
    const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),fluid);
    quad.frustumCulled=false;
    renderer.setClearColor(0,0);
    let remaining=0, dirty=false, strength=0, prior=0;
    function clear(){
      for (const target of [read,write,null]){
        renderer.setRenderTarget(target);
        renderer.clear();
      }
      remaining=0;
      strength=prior=0;
      dirty=false;
    }
    function resize(w,h){
      if(!w||!h||(screen.x===w && screen.y===h))return;
      const ratio=Math.min(mobile?1.06:1.45,devicePixelRatio,Math.sqrt((mobile?590000:1800000)/(w*h)));
      const low=Math.min(.46,Math.sqrt(297000/(w*h)));
      backing.width=Math.round(w*ratio);
      backing.height=Math.round(h*ratio);
      renderer.setSize(backing.width,backing.height,false);
      ctx.setTransform(backing.width/w,0,0,backing.height/h,0,0);
      for (const t of [read,write])t.setSize(Math.round(w*low),Math.round(h*low));
      screen.set(w,h);
      stepUV.set(1/read.width,1/read.height);
      U.brush.value=Math.max(32,Math.min(55,Math.sqrt(w*h)*.044));
      stroke.reset();
      clear();
    }
    function move(x,y,ms,scale=1){
      const hit=stroke.sample(x,y,ms);
      end.set(x,screen.y-y);
      if(!hit){
        start.copy(end);
        strength=prior=0;
        return;
      }
      // Keep a fine ripple visible at finger speeds on the smaller grid.
      // Fade this boost out for fast swipes and retain the image mask.
      const finger=mobile ? 1 + .78*(1-ScrollMotion.smooth(.16,.50,hit.power)) : 1;
      strength=hit.power*finger*scale;
      if(hit.distance>.36 && strength>.018){
        dirty=true;
        remaining=Math.max(remaining,.55+1.31*ScrollMotion.smooth(.12,.72,strength));
      } else if(!dirty)start.copy(end);
    }
    function leave(now=false){
      stroke.reset();
      if(now)clear();
    }
    function render(dt){
      if(remaining<=0)return false;
      remaining-=dt;
      if(remaining<=0){clear();return false}
      // Keep the field stable when a slower display combines several events.
      const count=Math.min(mobile?4:8,Math.max(1,Math.ceil(dt*104)));
      U.dt.value=Math.min(1/104,dt/count);
      U.power.value=strength;
      U.prior.value=prior;
      quad.material=fluid;
      for(let i=0;i<count;i++){
        U.time.value+=U.dt.value;
        U.lake.value=read.texture;
        U.paint.value=Number(dirty && i===count-1);
        renderer.setRenderTarget(write);
        renderer.render(quad,camera);
        [read,write]=[write,read];
      }
      prior=dirty?strength:prior*Math.exp(-dt*14);
      dirty=false;
      start.copy(end);
      // Source canvases have just rendered in this same callback, before
      // the browser discards the WebGL default drawing buffers.
      U.surfaces.value=Number(paint(ctx,screen.x,screen.y)===true);
      frame.needsUpdate=true;
      U.opacity.value=ScrollMotion.smooth(0,.44,remaining);
      U.lake.value=read.texture;
      quad.material=glass;
      renderer.setRenderTarget(null);
      renderer.render(quad,camera);
      return true;
    }
    function dispose(){
      [frame,fluid,glass,quad.geometry,read,write,renderer].forEach(item=>item.dispose());
      backing.width=backing.height=1;
    }
    if(mobile&&renderer.compileAsync){
      // Prime both passes before the first swipe. Neither pass needs a
      // readback or an offscreen screenshot on an unmoving page.
      for(const mat of [fluid,glass]){
        quad.material=mat;
        renderer.compileAsync(quad,camera).catch(()=>{});
      }
      quad.material=fluid;
    }
    return {move,leave,render,resize,dispose,get active(){return remaining>0}};
  }
  window.createWake=createWake;
})();
