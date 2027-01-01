/* A continuous bore, measured in metres along a curved camera track. */
(() => {
  'use strict';
  const vertexShader = `
    uniform float travel;
    varying vec2 vPanel;
    varying vec3 vWorld;
    varying vec3 vNormal;
    varying float vDepth;
    const float TAU = 6.283185307;

    vec2 path(float z) {
      return vec2(3.1 * sin(z * 0.115) + 0.74 * sin(z * 0.24),
                  2.45 * cos(z * 0.129) + 0.72 * cos(z * 0.214));
    }
    vec3 wall(float a, float s) {
      float z = 2.15 * s;
      float angle = a * TAU;
      float organic = smoothstep(26., 48., z) - smoothstep(76., 99., z);
      float sides = 7.6 - 5.6 * organic;
      vec2 dir = vec2(cos(angle), sin(angle));
      vec2 k = pow(abs(dir), vec2(sides));
      float radius = 2.55 / pow(k.x + k.y, 1.0 / sides);
      radius += 0.38 * cos(5. * angle - z * 0.46) * organic;
      float rail = abs(fract(s + 0.5) - 0.5);
      radius += 0.39 * smoothstep(0.03, 0.124, rail);
      radius += 0.06 * smoothstep(0.16, 0.31, rail);
      float twist = z * 0.068 + 0.33 * sin(z * 0.144);
      vec2 ring = mat2(cos(twist),sin(twist),-sin(twist),cos(twist)) * dir;
      return vec3(path(z) + ring * radius, -z);
    }
    void main() {
      float s = floor(travel / 2.15) - 2. + uv.y * 36.;
      float a = uv.x;
      vPanel = vec2(a, s);
      vWorld = wall(a,s);
      vec3 across = wall(a + 0.001,s) - wall(a - 0.001,s);
      vec3 along = wall(a,s + 0.006) - wall(a,s - 0.006);
      vNormal = normalize(cross(across, along));
      vec4 mv = modelViewMatrix * vec4(vWorld,1.);
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `;

  const fragmentShader = `
    uniform float travel;
    uniform float time;
    uniform float speed;
    varying vec2 vPanel;
    varying vec3 vWorld;
    varying vec3 vNormal;
    varying float vDepth;
    const float TAU = 6.283185307;

    float line(float distanceToLight, float radius) {
      float aa = min(.1, fwidth(distanceToLight) * .52);
      return 1.0 - smoothstep(max(radius - aa,0.), radius + aa + .0001, distanceToLight);
    }
    float pulse(float x) {
      return abs(fract(x + 0.5) - 0.5);
    }
    float hash(vec2 p) {
      vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    void main() {
      float u = vPanel.x;
      float s = vPanel.y;
      float z = s * 2.15;
      float frame = pulse(s);
      float strip = pulse(u * 8.0);
      float plate = pulse(u * 24.0 + .5);
      float block = floor(s + 0.5);
      float sector = floor(u * 24.);
      float tile = hash(vec2(sector, block));
      float section = smoothstep(32.,58.,z);
      float ending = smoothstep(75.,103.,z);
      vec3 cool = mix(vec3(.006,.071,1.), vec3(.011,.92,1.), .5 + .5 * cos(u * TAU * 4.));
      vec3 warm = mix(vec3(1.,.009,.002), vec3(1.,.28,.013), .5 + .5 * sin(u * TAU * 3. + s * .3));
      vec3 light = mix(mix(cool, warm, section), vec3(.14,.055,1.), ending);
      vec3 white = mix(vec3(.72,.89,1.), vec3(1.,.73,.38), section * (1. - ending));
      float beats = 0.54 + 0.46 * cos(block * 1.31 - time * 1.36);
      float ribbon = 0.5 + 0.5 * cos(u * TAU * 4. + 1.8 * s - 0.31 * time);
      float powering = .15 + .65 * beats + .37 * ribbon;
      vec3 n = normalize(vNormal);
      vec3 view = normalize(cameraPosition - vWorld);
      vec3 mirror = reflect(-view, n);
      float grazing = pow(1. - abs(dot(n, view)), 2.);
      float spec = pow(abs(mirror.x * .64 + mirror.y * .67 + mirror.z * .36), 13.);
      float side = abs(n.z);
      float channel = abs(frame - .089);
      float gap = 1. - line(plate, .011);
      float edge = line(channel, .013) * .91 + 0.03 * exp(-channel * 28.);
      float flash = line(abs(frame - .163), .005) * step(.58, tile);
      float window = 1. - smoothstep(.235,.27,strip);
      float wires = line(abs(strip - .27), .006) + line(abs(strip - .32),.003);
      float lamp = line(abs(frame - .024), .011) * window;
      vec3 steel = mix(vec3(.008,.01,.019), vec3(.095,.11,.17), tile);
      vec3 base = mix(steel, steel * .18, smoothstep(.09,.13,frame));
      base *= .26 + .32 * side + .42 * grazing;
      base += light * (.072 * side + .12 * spec + .03 * ribbon) * (1.0 - smoothstep(.2,.45,frame));
      base += white * (spec*.16 + .013) * pow(abs(cos(s*TAU)),6.);
      base += .011 * cos(u * TAU * 68. + s * .03) * (1. - smoothstep(.005,.03,fwidth(u)));
      vec3 col = max(vec3(0.),base) * (.17 + .83 * gap) * (.12 + .47 * spec);
      col += light * (edge * 3.1 + .13 * exp(-channel*17.)) * powering * (.24 + .76*gap);
      col += white * (2.2 * lamp + .51 * flash * step(.5,ribbon));
      col += mix(light, white, beats*.35) * (wires * .27 + exp(-strip * 10.) * .026) * smoothstep(.09,.12,frame);
      float streak = line(pulse(u * 32.0),.017) * pow(.5 + .5*cos(s*.95 + sector * 9.), 6.);
      col += white * streak * (speed * 1.9 + .035);
      float fog = 1. - exp(-.049 * max(vDepth - 2.0,0.));
      col = mix(col, light * .011, fog);
      col *= 1. - smoothstep(37., 61., vDepth);
      col = 1. - exp(-col * 1.23);
      col = pow(col,vec3(1.23));
      gl_FragColor = vec4(col,1.);
      #include <colorspace_fragment>
    }
  `;

  function path(out, z) {
    out.set(3.1 * Math.sin(z * .115) + .74 * Math.sin(z * .24),
      2.45 * Math.cos(z * .129) + .72 * Math.cos(z * .214), -z);
    return out;
  }

  function createFlight(canvas) {
    if (!canvas.getContext('webgl2', {alpha: false, antialias: true})) return null;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    const camera = new THREE.PerspectiveCamera(78, 1, .06, 95);
    const scene = new THREE.Scene();
    const target = new THREE.Vector3();
    const uniforms = { travel: {value: 0}, time: {value: 0}, speed: {value: 0} };
    const mobile=!!window.EpisodeEntry;
    const tunnel = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1, mobile?80:128, 36 * (mobile?24:32)),
      new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide})
    );
    tunnel.frustumCulled = false;
    scene.add(tunnel, camera);

    const shape = window.laminaObjects.rotorGeometry();
    const finish = window.laminaObjects.rotorMaterial(1);
    shape.setAttribute('finish', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1));
    const guide = new THREE.InstancedMesh(shape, finish, 1);
    guide.frustumCulled = false;
    scene.add(guide);
    const object = new THREE.Object3D();
    const coral = new THREE.Color('#ff4a16');
    const silver = new THREE.Color('#ebeeff');

    let lastWidth=0,lastHeight=0;
    function resize(width, height) {
      if (!width || !height || width===lastWidth&&height===lastHeight) return;
      lastWidth=width;lastHeight=height;
      camera.aspect = width / height;
      const dpr = Math.min(devicePixelRatio, mobile?1.34:1.65, Math.sqrt((mobile?850000:1950000) / (width * height)));
      renderer.setSize(Math.round(width * dpr), Math.round(height * dpr),false);
      camera.updateProjectionMatrix();
    }

    function render(p, time, speed, x = 0, y = 0) {
      const z = 6.3 + p * 109;
      uniforms.travel.value = z;
      uniforms.speed.value = speed;
      uniforms.time.value = time;
      path(camera.position, z);
      camera.position.x += x * 0.52;
      camera.position.y += y * 0.38;
      path(target, z + 4.1);
      camera.lookAt(target);
      camera.rotateZ(Math.cos(z * .088) * .32 + p * 2.71);
      camera.fov = (camera.aspect < .85 ? 91 : 75) + speed * 10;
      camera.updateProjectionMatrix();
      const passage = THREE.MathUtils.smoothstep(p, .74, .91);
      const advance = 4.5 + 0.55 * Math.cos(13 * p) - passage * 6.1;
      const orbit = 1 - passage;
      object.position.set(
        (0.44 * Math.cos(16 * p + time * .28) - x * .33) * orbit,
        (0.39 * Math.sin(23 * p + time * .42) - y * .29) * orbit, -advance
      );
      object.position.applyQuaternion(camera.quaternion).add(camera.position);
      object.rotation.set(orbit * .78 * Math.cos(p * 18), orbit * .68 * Math.sin(14 * p + time * .4), p * 9.5 + time * .3);
      // Guide the eye through the upper open counter, clear of the slash.
      object.quaternion.premultiply(camera.quaternion);
      const shift=passage*(1.23+.86*passage)*.268;
      target.set(shift,-shift,0).applyQuaternion(object.quaternion);
      object.position.add(target);
      object.scale.setScalar(1.23 + .86 * passage);
      object.updateMatrix();
      guide.setMatrixAt(0,object.matrix);
      guide.instanceMatrix.needsUpdate = true;
      guide.visible = advance > -.35;
      finish.uniforms.accent.value.copy(coral).lerp(silver, Math.sin(p * Math.PI) ** 4);
      finish.uniforms.lamp.value = Math.sin(time + p * 74);
      renderer.render(scene, camera);
    }

    function dispose() {
      [tunnel.geometry,tunnel.material,guide,shape,finish,renderer].forEach(item => item.dispose());
    }
    return {resize,render,dispose};
  }
  window.createFlight = createFlight;
})();
