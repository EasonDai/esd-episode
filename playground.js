(() => {
  'use strict';
  const { Vector2, Vector3, Object3D, Quaternion, Color, MathUtils } = THREE;
  const { rotorMaterial, rotorGeometry } = window.laminaObjects;
  const palettes = ['#ff521c', '#2444ff', '#b9ef3a', '#ff4898'];
  const dt = 1 / 60;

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
    const count = 25;
    const material = rotorMaterial(count);
    const geometry = rotorGeometry();
    const finishes = [0,1,2,0,3,1,2,0,1,3,0,1,2,2,1,0,3,1,2,0,1,3,2,0,1,3,0,2,0,3,2];
    geometry.setAttribute('finish', new THREE.InstancedBufferAttribute(new Float32Array(finishes), 1));
    const pieces = new THREE.InstancedMesh(geometry, material, count);
    pieces.frustumCulled = false;
    pieces.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(pieces);

    const bodies = [];
    const mouse = new Vector2(0.5, 0.5);
    const point = new Vector3();
    const force = new Vector3();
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
    let trace = 0;
    let burst = 0;
    let still = false;
    let seed = 8247;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function resize(w, h) {
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      portrait = camera.aspect < 1;
      focusX=portrait?.553:.758;
      focusY=portrait?.304:.5;
      height = portrait ? Math.max(15., 7.36/camera.aspect) : Math.max(8.25,14.3/camera.aspect);
      camera.setViewOffset(w,h,(.5-focusX)*w,(focusY-.5)*h,w,h);
      width = height * camera.aspect;
      camera.position.z = height / (2 * Math.tan(camera.fov * Math.PI / 360));
      camera.updateProjectionMatrix();
      const dpr = Math.min(devicePixelRatio, 1.75, Math.sqrt(2030000 / (w * h)));
      renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false);
    }

    resize(canvas.clientWidth, canvas.clientHeight);
    for (let i = 0; i < count; i++) {
      const scale = (i % 5 === 0 ? .94 : .59) + random() * .54;
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      const radius = 0.945 * Math.sqrt(i);
      const x = radius * Math.cos(angle) * .79;
      const y = radius * Math.sin(angle) * .73;
      const z = (random() - 0.5) * 3.25;
      rotation.setFromEuler(new THREE.Euler(random() * 2.9, random() * 3, random() * 6.28));
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x,y,z).setRotation(rotation)
        .setLinearDamping(1.2).setAngularDamping(0.8).setCanSleep(false));
      // The physical outline follows the ring and bridge. The counters
      // remain open to passing tips and the weight stays proportional.
      const density=.79*scale;
      for(let k=0;k<11;k++){
        const a=k*Math.PI*2/11;
        const bead=RAPIER.ColliderDesc.capsule(.188*scale,.128*scale)
          .setRotation(rotation.setFromAxisAngle(axis,a))
          .setTranslation(.713*scale*Math.cos(a),.713*scale*Math.sin(a),0)
          .setRestitution(.34).setFriction(.28).setMass(density/11);
        world.createCollider(bead,body);
      }
      const slash=RAPIER.ColliderDesc.capsule(scale*1.046,scale*.127)
        .setRotation(rotation.setFromAxisAngle(axis,-Math.PI/4))
        .setMass(scale*.21).setRestitution(.38).setFriction(.34);
      world.createCollider(slash,body);
      bodies.push({body, scale, turn: i % 2 === 0 ? 1 : -1, angle});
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
      if (!hover) {
        point.set((u - 0.5) * width, (v - 0.5) * height, 0);
        wand.setTranslation(point, true);
        wand.setNextKinematicTranslation(point);
        wand.setEnabled(true);
      } else trace = Math.min(1, trace + Math.min(jump * 0.49, 0.5));
      hover = true;
    }

    function leave() {
      hover = false;
      wand.setEnabled(false);
    }

    function scatter(u = 0.5, v = 0.5, animate = true, choice) {
      palette = choice ?? (palette + 1) % palettes.length;
      accent.set(palettes[palette]);
      if (!animate) material.uniforms.accent.value.copy(accent);
      else {
        const impulse = 1 - burst;
        burst = 1;
        const cx = choice!=null ? 0 : (u - focusX) * width;
        const cy = choice!=null ? 0 : (v - focusY) * height;
        for (const {body, turn} of bodies) {
          const p = body.translation();
          force.set(p.x - cx * 0.6, p.y - cy * 0.6, p.z * 0.6);
          const reach = 1 - MathUtils.smoothstep(Math.hypot(p.x,p.y,p.z), 3.7, 5.6);
          force.setLength((4.6 + 3.2 * random()) * impulse * reach);
          body.applyImpulse(force, true);
          body.applyTorqueImpulse(force.set(turn, random() - 0.5, random() - 0.5).multiplyScalar(0.68 * impulse),true);
        }
      }
      return palettes[palette];
    }

    function step() {
      clock += dt;
      if (hover) {
        const pos = wand.translation();
        point.set((mouse.x - 0.5) * width - pos.x, (mouse.y - 0.5) * height - pos.y, 0);
        point.clampLength(0, 0.18);
        wand.setNextKinematicTranslation({x:pos.x + point.x,y:pos.y + point.y,z:0});
      }
      const long = 1.18;
      const short = 1.47;
      for (const {body, turn, angle} of bodies) {
        const pos = body.translation();
        const drift = Math.sin(angle * 1.7 + clock * 0.92);
        const x = -pos.x * short + turn * .94 * pos.z + drift * 1.25 + .19*pos.y;
        const y = -pos.y * long + turn * pos.z * .79 + 1.35 * Math.cos(clock + angle);
        const z = -pos.z * 1.08 - (pos.x * 0.52 + pos.y * 0.62) * turn;
        // Limit the energy of fast swipes and repeated bursts. The spring
        // at the edge is radial, independent of the counter-rotating flow.
        const restore = Math.max(0, Math.hypot(pos.x, pos.y, pos.z) - 3.56) * 3.1;
        force.set(x - pos.x * restore, y - pos.y * restore, z - pos.z * restore);
        force.clampLength(0, 62).multiplyScalar(dt * body.mass());
        body.applyImpulse(force,true);
        force.set(0.117 * drift, 0.148 * turn, 0.084 * Math.cos(angle - clock * 0.3)).multiplyScalar(dt);
        body.applyTorqueImpulse(force,true);
        velocity.copy(body.linvel());
        if (velocity.lengthSq() > 144) body.setLinvel(velocity.setLength(12), true);
        velocity.copy(body.angvel());
        if (velocity.lengthSq() > 100) body.setAngvel(velocity.setLength(10), true);
      }
      world.step();
    }

    for (let i = 0; i < 66; i++) step();

    function render(delta, scroll, active) {
      if (active) {
        bank = Math.min(bank + delta, dt * 4);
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
      camera.view.offsetX=(.5-(handoff?MathUtils.lerp(focusX,handoff.x,merge):focusX))*canvas.clientWidth;
      camera.view.offsetY=((handoff?MathUtils.lerp(focusY,1-handoff.y,merge):focusY)-.5)*canvas.clientHeight;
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

    return { move, leave, scatter, render, resize, dispose };
  }
  window.createPlayground = playground;
})();
