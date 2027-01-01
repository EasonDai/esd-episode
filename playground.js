(() => {
  'use strict';
  const { Vector2, Vector3, Object3D, Quaternion, Color, MathUtils } = THREE;
  const { rotorMaterial, rotorGeometry } = window.laminaObjects;
  const palettes = ['#ff521c', '#2444ff', '#b9ef3a', '#ff4898'];
  const dt = 1 / 60;
  // Staggered depths leave the tall page open around the wordmark. The
  // first ring is also the plate that registers with the next spread.
  // Local X/Y (as a fraction of the stage), Z, scale, Euler angles, finish.
  const mobileSet=[
    [ .000, .006, 1.16,1.47,-.24, .35,-.16,0],
    [-.308, .270,  .23,1.04, .70,-.43, .19,1],
    [ .163, .345, -.22, .91,-.58,-.15, .39,3],
    [ .356, .135,  .26, .85, .45, .62,-.42,2],
    [-.340,-.106,  .53, .90,-.46, .29, .81,2],
    [ .246,-.262, -.08,1.11, .31,-.60,-.72,1],
    [-.162,-.355,  .49, .79, .62, .33, .26,0],
    [-.077, .263, -.98, .55,-.09,1.03,-.07,2],
    [ .381,-.071,-1.29, .69,-.61, .30, .04,3],
    [-.163, .042,-1.45,1.08, .14,-.22, .54,0],
    [ .093,-.165, -.31, .95,-.54, .24, .73,3]
  ];
  // Distinct resting positions keep the letterforms legible after a
  // burst. The asymmetry leaves room for the title and the controls.
  const wideSet=[
    [-.039, .021, 1.37,1.31,-.34, .42,-.35,0],
    [ .195, .282, -.37,1.10,-.58,-.48, .31,1],
    [-.278, .166,  .32, .96, .13, .84,-.45,2],
    [ .323, .018,  .37, .88, .68,-.11,-.92,2],
    [-.074, .327,  .48, .78,-.65, .29, .46,3],
    [ .196,-.233,  .22,1.03, .33,-.57,-.73,1],
    [-.282,-.187,  .16,1.03, .37, .58, .33,1],
    [ .004,-.341, -.20, .77, .77, .44, .65,2],
    [-.353, .320, -.85, .53, .29,-.74, .61,1],
    [ .352,-.346,-1.37, .53, .13,-.66, .26,0],
    [ .191, .105,-1.44, .61,-.41, .92,1.28,3],
    [-.379,-.018,-1.53, .55,-.26, .34,1.09,3],
    [ .355, .314,  .13, .49,-.54, .37, .18,2],
    [-.239,-.357,-1.08, .52, .33, .21,-.47,0],
    [-.083, .122,-1.56,1.04, .44, .83,-.18,0],
    [ .056,-.132, -.61, .98,-.23, .66,-.56,2],
    [-.192,-.110, 1.24, .82,-.15,-.69, .66,3]
  ];

  async function playground(canvas) {
    if (!canvas.getContext('webgl2', { alpha: true, antialias: true })) return null;
    await RAPIER.init();
    const world = new RAPIER.World({x: 0, y: 0, z: 0});
    world.timestep = dt;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    const scene = new THREE.Scene();
    renderer.setClearColor(0,0);
    const upright=new Quaternion();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    const transform = new Object3D();
    const mobile=matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<540;
    const layout=mobile?mobileSet:wideSet;
    const count=layout.length;
    const spread=mobile?.668:.688;
    const current=new Vector3(),flow=new Quaternion(),banked=new THREE.Euler(0,0,0,'YXZ');
    const lean=new Vector2(),goal=new Vector2();
    const deltaQ=new Quaternion(),baseQ=new Quaternion();
    const baseAxis=new Vector3(1,0,0);
    let spanX=7.3,spanY=7.7,worldWidth=0,worldHeight=0;
    let ratioLimit=1.52,frames=0,budget=0,slow=0,fast=0;
    const cover=canvas.closest('.opening');
    const material = rotorMaterial(count);
    const geometry=mobile?rotorGeometry(32,3):rotorGeometry();
    const finishes=layout.map(r=>r[7]);
    geometry.setAttribute('finish', new THREE.InstancedBufferAttribute(new Float32Array(finishes), 1));
    const pieces = new THREE.InstancedMesh(geometry, material, count);
    pieces.frustumCulled = false;
    pieces.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(pieces);

    const bodies = [];
    const mouse = new Vector2(0.5, 0.5);
    const point = new Vector3();
    const force = new Vector3();
    const leadingRing = new Vector3();
    const velocity = new Vector3();
    const rotation = new Quaternion();
    const axis = new Vector3(0, 0, 1);
    const accent = new Color(palettes[0]);
    let palette = 0;
    let width = 1;
    let height = 1;
    let portrait = false;
    let focusX=.755,focusY=.5;
    let clock = 0;
    let bank = 0;
    let hover = false;
    let contactUntil=0;
    let trace = 0;
    let burst = 0;
    let still = false;
    let seed = 8247;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function scaleBuffer(){
      const limit=mobile?ratioLimit:1.75,capacity=mobile?1040000:2030000;
      const dpr=Math.min(devicePixelRatio||1,limit,Math.sqrt(capacity/(worldWidth*worldHeight)));
      const w=Math.round(worldWidth*dpr),h=Math.round(worldHeight*dpr);
      if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
    }
    function monitor(seconds){
      if(!mobile||seconds<=0||seconds>.22||canvas.transfer||document.hidden)return;
      budget+=seconds;frames++;
      if(budget<1.3)return;
      const hz=frames/budget;
      slow=hz<39?slow+1:0;fast=hz>55?fast+1:0;
      if((slow>=2&&ratioLimit>1.06)||(fast>=6&&ratioLimit<1.52)){
        ratioLimit=Math.min(1.52,Math.max(1.06,ratioLimit+(slow?-.23:.115)));
        scaleBuffer();slow=fast=0;
      }
      budget=frames=0;
    }
    function resize(w, h) {
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      portrait = camera.aspect <= 1;
      worldWidth=w;worldHeight=h;
      if(portrait){
        const name=cover.querySelector('.lockup'),controls=cover.querySelector('.controls');
        const top=Math.max(.29,Math.min(.58,(name.offsetTop+name.offsetHeight+4)/h));
        const bottom=Math.min(.947,(controls.offsetTop-2)/h);
        const room=Math.max(.25,bottom-top);
        focusX=.50;focusY=1-(top+bottom)*.5;
        height=Math.max(7.35/camera.aspect,7.24/room);
        spanX=Math.min(10.5,height*camera.aspect*.974);
        spanY=Math.min(9.45,height*room);
      }else{
        height=mobile?Math.max(9.55,16.9/camera.aspect):Math.max(8.55,15.5/camera.aspect);
        spanX=Math.min(9.6,height*camera.aspect*.445);
        spanY=Math.min(9.1,height*.81);
        focusX=.755;focusY=.50;
      }
      camera.setViewOffset(w,h,(.5-focusX)*w,(focusY-.5)*h,w,h);
      width = height * camera.aspect;
      camera.position.z = height / (2 * Math.tan(camera.fov * Math.PI / 360));
      camera.updateProjectionMatrix();
      scaleBuffer();
    }

    resize(canvas.clientWidth, canvas.clientHeight);
    for (let i = 0; i < count; i++) {
      const home=layout[i],scale=i===0?(mobile?1.33:1.32):.42+.72*home[3];
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      rotation.setFromEuler(new THREE.Euler(home[4],home[5],home[6]));
      const rest=rotation.clone();
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(home[0]*spanX*spread,home[1]*spanY*spread,i?home[2]:1.72).setRotation(rotation)
        .setLinearDamping(mobile?2.46:1.92).setAngularDamping(i===0?2.04:1.28).setCanSleep(false));
      // A solid rounded proxy prevents either the pointer or another
      // slash from hooking the opening and carrying a piece off screen.
      const density=.79*scale;
      world.createCollider(RAPIER.ColliderDesc.roundCylinder(.112*scale,.733*scale,.059*scale)
        .setRotation(rotation.setFromAxisAngle(baseAxis,Math.PI*.5))
        .setRestitution(.5).setFriction(.19).setMass(density),body);
      const slash=RAPIER.ColliderDesc.capsule(scale*1.046,scale*.127)
        .setRotation(rotation.setFromAxisAngle(axis,-Math.PI/4))
        .setMass(scale*.21).setRestitution(.38).setFriction(.34);
      world.createCollider(slash,body);
      bodies.push({body, scale, home, rest, foremost:i===0, turn: i % 2 === 0 ? 1 : -1, angle});
    }
    const wand = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const handle = RAPIER.ColliderDesc.capsule(4.3, 0.45)
      .setRotation(new Quaternion().setFromAxisAngle(new Vector3(1,0,0), Math.PI * 0.5))
      .setRestitution(0.23);
    world.createCollider(handle, wand);
    wand.setEnabled(false);

    function move(u, v) {
      u=u+.5-focusX; v=v+.5-focusY;
      const jump = Math.hypot((mouse.x - u) * width, (mouse.y - v) * height);
      mouse.set(u, v);
      const x=(u-.5)*width,y=(v-.5)*height;
      if(Math.abs(x)>spanX*.51||Math.abs(y)>spanY*.51){leave();return}
      if(!wand.isEnabled()){
        point.set(x,y,0);
        wand.setTranslation(point, true);
        wand.setNextKinematicTranslation(point);
        wand.setEnabled(true);
      } else trace = Math.min(1, trace + Math.min(jump * 0.49, 0.5));
      contactUntil=clock+.32;
      hover = true;
    }

    function leave() {
      hover = false;
      wand.setEnabled(false);
    }

    function scatter(u = 0.5, v = 0.5, animate = true, choice, atPoint=true) {
      palette = choice ?? (palette + 1) % palettes.length;
      accent.set(palettes[palette]);
      if (!animate) material.uniforms.accent.value.copy(accent);
      else {
        const impulse = mobile?Math.max(.52,1-burst):1-burst;
        burst = 1;
        const cx = !atPoint ? 0 : (u - focusX) * width;
        const cy = !atPoint ? 0 : (v - focusY) * height;
        for (const {body, turn,angle} of bodies) {
          const p = body.translation();
          if(mobile){
            // Localised to the real contact point, including repeat taps.
            const reach=Math.hypot(p.x-cx,p.y-cy);
            const energy=(.23+.77*Math.exp(-reach*reach*.078))*impulse;
            if(reach>.17)force.set(p.x-cx,p.y-cy,.32*p.z);
            else force.set(Math.cos(angle+.55),Math.sin(angle+.55),.22);
            force.setLength(energy*(7.8+random()*2.9)*body.mass());
            body.applyImpulse(force,true);
            force.set(.41*turn,random()-.5,turn*.67).multiplyScalar(energy*1.74*body.mass());
            body.applyTorqueImpulse(force,true);
            continue;
          }
          force.set(p.x - cx * 0.6, p.y - cy * 0.6, p.z * 0.6);
          const reach = 1 - MathUtils.smoothstep(Math.hypot(p.x,p.y,p.z), 3.7, 5.6);
          force.setLength((4.6 + 3.2 * random()) * impulse * reach);
          body.applyImpulse(force, true);
          body.applyTorqueImpulse(force.set(turn, random() - 0.5, random() - 0.5).multiplyScalar(0.68 * impulse),true);
        }
      }
      return palettes[palette];
    }

    function tilt(x,y){
      goal.set(MathUtils.clamp(x,-1,1),MathUtils.clamp(y,-1,1));
    }
    function floatRing(item){
      const {body,turn,angle,home,rest,scale,foremost}=item;
      const p=body.translation(),t=clock*.74+angle;
      // The aggregate turns in three dimensions. Individual bodies lag
      // behind the current and gently exchange their position in depth.
      if(foremost){
        leadingRing.copy(p);
        current.set(-.16+.36*Math.sin(.87*t),.25*Math.cos(t),1.72+.25*Math.sin(t*.62));
      }else{
        current.set(home[0]*spanX*spread,home[1]*spanY*spread,home[2]*1.29)
          .applyQuaternion(flow);
        current.x+=.26*Math.sin(t*1.18);
        current.y+=.21*Math.cos(t*.85);
        current.z+=.32*Math.sin(t*.87);
      }
      const weight=1+.23*current.z;
      const x=current.x+lean.x*weight,y=current.y+lean.y*weight,z=current.z;
      const edgeX=spanX*.5-scale*.81,edgeY=spanY*.5-scale*.79;
      const edge=(n,l,v)=>{
        const sign=Math.sign(n),past=Math.abs(n)-l;
        // Brake only outward velocity as a ring meets a soft border.
        return sign*(Math.max(0,past)*75+Math.max(0,sign*v)*MathUtils.smoothstep(past,-.27,.18)*9.5);
      };
      const vel=body.linvel();
      const spring=foremost?5.65:mobile?4.72:3.95;
      force.set(spring*(x-p.x)-edge(p.x,edgeX,vel.x),
        spring*(y-p.y)-edge(p.y,edgeY,vel.y),spring*.76*(z-p.z));
      // Keep an air gap around the first ring after repeated taps. A
      // thin collider alone lets two faces settle almost flush together.
      if(!foremost){
        const dx=p.x-leadingRing.x,dy=p.y-leadingRing.y,dz=p.z-leadingRing.z;
        const clearance=1.16+.22*scale;
        const d2=dx*dx+dy*dy+dz*dz;
        if(d2<clearance*clearance){
          const d=Math.sqrt(d2),push=32*(clearance-d)/Math.max(.05,d);
          force.x+=push*dx;
          force.y+=push*dy;
          force.z+=push*dz;
        }
      }
      body.applyImpulse(force.multiplyScalar(dt*body.mass()),true);
      if(foremost){
        baseQ.copy(body.rotation()).invert();
        deltaQ.copy(rest).multiply(baseQ);
        const sign=deltaQ.w<0?-1:1;
        force.set(deltaQ.x,deltaQ.y,deltaQ.z).multiplyScalar(12*sign);
        force.x+=1.61*Math.sin(t)-lean.y;
        force.y+=1.74*Math.cos(t*.82)+lean.x;
        force.z+=1.18*Math.cos(t*.62);
        body.applyTorqueImpulse(force.multiplyScalar(dt*body.mass()*scale*scale*.22),true);
      }else{
        force.set(turn*.095*Math.sin(t*.863),.11+.062*Math.cos(t),
          .074*Math.cos(angle-clock*.37)+.024*turn);
        body.applyTorqueImpulse(force.multiplyScalar(dt*body.mass()*scale*scale),true);
      }
      velocity.copy(vel);
      if(velocity.lengthSq()>100)body.setLinvel(velocity.setLength(10),true);
      velocity.copy(body.angvel());
      if(velocity.lengthSq()>87)body.setAngvel(velocity.setLength(9.3),true);
    }
    function step() {
      clock += dt;
      // Keep the highlight, but ease the bodies back into the pattern
      // if the user parks their pointer over the cover.
      if(hover&&clock>contactUntil&&wand.isEnabled())wand.setEnabled(false);
      if (hover&&wand.isEnabled()) {
        const pos = wand.translation();
        point.set((mouse.x - 0.5) * width - pos.x, (mouse.y - 0.5) * height - pos.y, 0);
        point.clampLength(0, 0.18);
        wand.setNextKinematicTranslation({x:pos.x + point.x,y:pos.y + point.y,z:0});
      }
      if(mobile)lean.lerp(goal,1-Math.exp(-dt*5.9));
      flow.setFromEuler(banked.set(.38*Math.sin(clock*.32),clock*.235,.65*Math.sin(clock*.297)));
      for (const item of bodies) floatRing(item);
      world.step();
    }


    function render(delta, scroll, active, elapsed=delta) {
      if (active) {
        monitor(elapsed);
        bank = Math.min(bank + delta, dt * (mobile?3:4));
        while (bank >= dt) {
          step();
          bank -= dt;
        }
      }
      still = !active;
      const uniforms = material.uniforms;
      trace = still ? 0 : trace * Math.exp(-delta * 4.4);
      burst = still ? 0 : burst * Math.exp(-delta * 3.2);
      uniforms.accent.value.lerp(accent, 1 - Math.exp(-delta * 6.3));
      uniforms.cursor.value.set((mouse.x - 0.5) * width, (mouse.y - 0.5) * height, 2.8);
      uniforms.intensity.value = MathUtils.damp(uniforms.intensity.value, hover && active ? .28 + trace * .64 : 0, 11, delta);
      uniforms.lamp.value = Math.sin(clock * 0.72);
      // Only the render matrices fold together. The rigid-body world stays
      // intact, including the user's last flick, on the way back to the cover.
      const handoff=active?canvas.transfer:null;
      const merge=handoff?MathUtils.smoothstep(handoff.p,.026,.485):0;
      const press=handoff?MathUtils.smoothstep(handoff.p,.465,.72):0;
      uniforms.press.value=press;
      upright.setFromAxisAngle(axis,-(handoff?.angle||0)*Math.PI/180);
      for (let i = 0; i < count; i++) {
        const {body, scale} = bodies[i];
        transform.position.copy(body.translation());
        transform.quaternion.copy(body.rotation());
        let drawn=scale;
        if(handoff){
          const k=i?MathUtils.smoothstep(handoff.p,.032+(i%6)*.022,.378+(i%5)*.04):merge;
          transform.position.multiplyScalar(1-k);
          transform.quaternion.slerp(upright,k);
          drawn=i?scale*(1-k*.9999):MathUtils.lerp(scale,handoff.size*height*.598,merge);
        }
        transform.scale.setScalar(drawn);
        if(!i)transform.scale.z*=1-.992*press;
        transform.updateMatrix();
        pieces.setMatrixAt(i, transform.matrix);
        const p = transform.position;
        uniforms.centers.value[i].set(p.x, p.y, p.z, drawn);
      }
      pieces.instanceMatrix.needsUpdate = true;
      camera.view.offsetX=(.5-(handoff?MathUtils.lerp(focusX,handoff.x,merge):focusX))*worldWidth;
      camera.view.offsetY=((handoff?MathUtils.lerp(focusY,1-handoff.y,merge):focusY)-.5)*worldHeight;
      camera.zoom = 1 - burst * .047*(1-merge);
      camera.rotation.z = scroll * .15*(1-merge);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }

    function dispose() {
      world.free();
      geometry.dispose();
      material.dispose();
      pieces.dispose();
      renderer.dispose();
    }

    return { move, leave, scatter, render, resize, dispose, tilt, mobile };
  }
  window.createPlayground = playground;
})();
