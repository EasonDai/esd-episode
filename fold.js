(() => {
  'use strict';
  const {clamp, mix, smooth} = ScrollMotion;
  const mobile=!!window.EpisodeEntry;

  function surface(canvas) {
    const context = canvas.getContext('webgl2', {alpha: true, antialias: true});
    if (!context) return null;
    const renderer = new THREE.WebGLRenderer({canvas, context, alpha: true, antialias: true});
    renderer.setClearColor(0,0);
    return renderer;
  }
  function resolution(renderer, w, h) {
    const ratio = Math.min(devicePixelRatio, mobile?1.5:2, Math.sqrt((mobile?820000:2180000) / (w * h)));
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
  }

  // A single wire curls just behind the hanging name badge.
  function createThread(canvas) {
    const renderer = surface(canvas);
    if (!renderer) return null;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0,1,1,0,.1,4000);
    camera.position.z = 1800;
    const segments = mobile?320:520;
    const radial = 28;
    const material = new THREE.ShaderMaterial({
      uniforms: {tint:{value:new THREE.Color('#ff521c')}, lamp:{value:0}},
      vertexShader: `
        varying vec3 n;
        varying vec3 world;
        void main(){
          n = normalMatrix * normal;
          world = (modelMatrix * vec4(position,1.)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }
      `,
      fragmentShader: `
        varying vec3 n;
        varying vec3 world;
        uniform vec3 tint;
        uniform float lamp;
        void main() {
          vec3 normal = normalize(n);
          vec3 r = reflect(vec3(0.,0.,-1.),normal);
          float incidence = max(0., dot(normal,normalize(vec3(-.37,.83,.5))));
          float edge = pow(1.-max(normal.z,0.),3.);
          float top = pow(max(0.,dot(r,normalize(vec3(-.32+lamp*.36,.73,.46)))),11.);
          float strip = abs(r.y+.18*sin(world.x*.01 + lamp*4.) - .58);
          float softbox = (1.-smoothstep(.065,.12,strip))*smoothstep(-.67,.4,r.z);
          vec3 c = tint * (.45 + .66 * incidence + .21 * edge);
          c += vec3(1.,.92,.87) * (top*.57 + softbox*.45 + edge*.24);
          c += tint * .35 * pow(max(0.,-r.y),5.);
          gl_FragColor = vec4(c,1.);
          #include <colorspace_fragment>
        }
      `
    });
    const end = new THREE.Mesh(new THREE.SphereGeometry(1,32,24), material);
    const body = new THREE.Mesh(new THREE.BufferGeometry(), material);
    scene.add(body,end);
    let path,lastW,lastH;
    function resize(w,h) {
      if (!w || !h || w===lastW&&h===lastH) return;
      lastW=w;lastH=h;
      resolution(renderer,w,h);
      camera.right = w;
      camera.top = h;
      camera.updateProjectionMatrix();
      const points=[
        [1.12,.19,0],[.876,.288,1],[.544,.36,2],[.214,.318,1],[.145,.38,0],
        [.198,.504,-1],[.50,.58,-1],[.824,.502,0],[.885,.41,1],[.82,.386,2],
        [.74,.542,2],[.59,.698,0],[.316,.782,-1],[.262,.714,-2],[.34,.66,0],
        [.485,.754,1],[.712,.87,1],[1.09,.93,0]
      ].map(([x,y,z])=>[x,h*y,z]);
      path = new THREE.CatmullRomCurve3(points.map(([x,y,z]) => new THREE.Vector3(x*w,h-y,z*w*.042)));
      path.arcLengthDivisions = 1800;
      const radius = clamp(w*.0141,6,31);
      body.geometry.dispose();
      body.geometry = new THREE.TubeGeometry(path, segments, radius, radial, false);
      end.scale.setScalar(radius);
    }
    function render(p, color) {
      if (!path) return;
      const count = Math.floor(segments * clamp(p));
      body.geometry.setDrawRange(0, count * radial * 6);
      path.getPointAt(count / segments, end.position);
      material.uniforms.tint.value.set(color);
      material.uniforms.lamp.value = p * 2 - 1;
      renderer.render(scene,camera);
    }
    function dispose() {
      [body.geometry,end.geometry,material,renderer].forEach(item=>item.dispose());
    }
    return {resize,render,dispose};
  }
  window.createThread = createThread;

})();
