(() => {
  'use strict';

  window.createChristmasWorld = function createChristmasWorld({THREE, world, scene}) {
    const tau = 2 * Math.PI;
    let seed = 241225;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const radius = y => 15 * Math.pow(Math.max(0, Math.min(1, (40 - y) / 45)), .93);
    const polar = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
    const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
    function geometry(positions, colors) {
      const mesh = new THREE.BufferGeometry();
      mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      if (colors) mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      return mesh;
    }
    const tree = new THREE.Group();
    world.add(tree);
    const fading = [];
    function fadeMaterial(material) {
      material.transparent = true;
      fading.push([material, material.opacity]);
      return material;
    }
    const bark = [], barkColors = [], needles = [], needleColors = [];
    const powder = [], powderColors = [], powderIndices = [];
    const canopyPalette = ['#193642', '#203b46', '#28424d', '#2b4b55', '#304f5a'].map(c => new THREE.Color(c).toArray());
    const tipPalette = ['#355363', '#3e5e69', '#476d79', '#51737e', '#547886'].map(c => new THREE.Color(c).toArray());
    const frostPalette = ['#668899', '#7797a8', '#91aeba', '#abc0ca', '#c2d4db'].map(c => new THREE.Color(c).toArray());
    const take = array => array[Math.floor(random() * array.length)];
    function twig(a, b, color) {
      needles.push(...a, ...b);
      needleColors.push(...color, ...color);
    }
    for (let tier = 0; tier < 22; tier++) {
      const depth = tier / 21;
      const branchCount = Math.round(7 + 11 * Math.sqrt(depth));
      const level = 39 - depth * 39.7;
      const phase = tier * 2.399963 + random() * .3;
      for (let j = 0; j < branchCount; j++) {
        const angle = phase + tau * (j + (random() - .5) * .28) / branchCount;
        const height = level + (random() - .5) * (.3 + 1.15 * depth);
        const drop = (.7 + 3.7 * depth) * (.8 + .4 * random());
        const reach = radius(height - drop) * (.85 + .19 * random());
        const bend = (random() - .5) * .34;
        const stem = t => polar(reach * t, angle + t * bend, height - drop * (.85 * Math.sin(Math.PI * .76 * t) + .25 * t));
        const boughColor = take(canopyPalette);
        const shootColor = take(tipPalette);
        // Moon-facing, upward surfaces collect the most snow. The needles below stay dark.
        const exposure = .25 + .32 * (1 + Math.cos(angle - 2.2)) * .5 + .32 * random();
        const sideX = -Math.sin(angle), sideZ = Math.cos(angle);
        const center = stem(.55);
        const breadth = reach * (.14 + .06 * random());
        const upper = [center[0], center[1] + breadth * .32, center[2]];
        const left = [center[0] - sideX * breadth, center[1] - breadth * .2, center[2] - sideZ * breadth];
        const right = [center[0] + sideX * breadth, center[1] - breadth * .2, center[2] + sideZ * breadth];
        const base = stem(.04), end = stem(1);
        for (const v of [base,left,upper, upper,left,end, upper,end,right, base,upper,right]) {
          bark.push(...v);
          barkColors.push(...boughColor);
        }
        for (let i = 0; i < 7; i++) {
          const at = .12 + .85 * i / 7;
          const root = stem(at);
          for (const side of [-1, 1]) {
            const direction = angle + bend * at + side * (.55 + .35 * (1 - at));
            const span = reach * (.20 + .13 * (1 - at)) * (.78 + .41 * random());
            const end = [root[0] + span * Math.cos(direction), root[1] - span * (.24 + random() * .3), root[2] + span * Math.sin(direction)];
            twig(root, end, shootColor);
            const frosted = random() < exposure * (.33 + .67 * at);
            if (frosted) {
              // A tapered, gently sagging ribbon reads as settled powder as the branch rotates.
              const width = span * (.049 + .054 * random());
              const shade = Math.min(3, Math.floor(exposure * 3 + random()));
              let last = -1;
              for (const t of [.12,.30,.51,.73,.90]) {
                const c = mix(root,end,t);
                const bulge = width*Math.pow(Math.max(0,Math.sin((t-.12)/.78*Math.PI)),.60);
                const x = -Math.sin(direction)*bulge, z = Math.cos(direction)*bulge;
                c[1] += .035 - .05*span*Math.sin(t*Math.PI);
                const strip = [[c[0]+x,c[1],c[2]+z],[c[0],c[1]+bulge*.65,c[2]],[c[0]-x,c[1],c[2]-z]];
                const first = powder.length/3;
                for (let k=0;k<3;k++) {
                  powder.push(...strip[k]);
                  powderColors.push(...frostPalette[k===1?shade+1:shade]);
                }
                if (last >= 0) for (let k=0;k<2;k++) {
                  if (t !== .30) powderIndices.push(last+k,first+k,last+k+1);
                  if (t !== .90) powderIndices.push(last+k+1,first+k,first+k+1);
                }
                last=first;
              }
            }
            for (let n = 0; n < 6; n++) {
              const position = (n + .25) / 6;
              const from = mix(root, end, position);
              from[1] -= Math.sin(position * Math.PI) * span * .05;
              const length = .1 + span * (.27 - position * .13);
              for (const sign of [-1, 1]) {
                const a = direction + sign * (.48 + .23 * random());
                const needleTip = [from[0] + length * Math.cos(a), from[1] + length * (.16 - .6 * random()), from[2] + length * Math.sin(a)];
                const color = frosted && random() < .45 ? frostPalette[Math.floor(random()*3)] : shootColor;
                twig(from, needleTip, color);
              }
            }
          }
        }
      }
    }
    const boughs = new THREE.Mesh(geometry(bark, barkColors), fadeMaterial(new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide
    })));
    tree.add(boughs);
    const snowcapGeometry = geometry(powder,powderColors);
    snowcapGeometry.setIndex(powderIndices);
    const snowcaps = new THREE.Mesh(snowcapGeometry, fadeMaterial(new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1
    })));
    tree.add(snowcaps);
    tree.add(new THREE.LineSegments(geometry(needles, needleColors), fadeMaterial(new THREE.LineBasicMaterial({
      vertexColors: true, opacity: .92, depthWrite: false
    }))));

    const garlandPath = [];
    function garland(f) {
      const a = .85 + f * tau * 5.1;
      const y = 37 - f * 40 + (.1 + .24 * f) * Math.sin(a * 2.8);
      return polar(radius(y) * 1.055, a, y);
    }
    for (let i = 0; i <= 640; i++) garlandPath.push(...garland(i / 640));
    tree.add(new THREE.Line(geometry(garlandPath), fadeMaterial(new THREE.LineBasicMaterial({color: 0xa58968, opacity: .38, depthWrite: false}))));

    const sphere = new THREE.SphereGeometry(1, 12, 9);
    const ornamentMaterial = fadeMaterial(new THREE.MeshPhongMaterial({specular: 0xe3eeff, shininess: 90}));
    const ornaments = new THREE.InstancedMesh(sphere, ornamentMaterial, 95);
    const ornamentMatrix = new THREE.Object3D();
    const ornamentThreads = [];
    for (let i = 0; i < ornaments.count; i++) {
      const y = 37 - 40 * Math.sqrt(random());
      const cranberry = i % 5 === 0;
      const p = polar(radius(y) * ((cranberry ? .97 : .91) + .11 * random()), i * 2.399963 + random() * .2, y);
      ornamentMatrix.position.set(...p);
      const size = (.24 + .22 * random()) * (.78 + (38 - y) * .006);
      ornamentMatrix.scale.setScalar(size * (cranberry ? 1.2 : 1));
      ornamentMatrix.updateMatrix();
      ornaments.setMatrixAt(i, ornamentMatrix.matrix);
      const metallic = take([0x819cae,0xc1ced6,0x72899b,0x8d9fa9,0xddb06d]);
      ornaments.setColorAt(i, new THREE.Color(cranberry ? 0xd73549 : metallic));
      if (cranberry) {
        ornamentThreads.push(p[0],y+1.1*size,p[2],p[0]*.978,y+2.0*size,p[2]*.978);
      }
    }
    tree.add(ornaments);
    tree.add(new THREE.LineSegments(geometry(ornamentThreads),fadeMaterial(
      new THREE.LineBasicMaterial({color:0xdbb678,opacity:.62,depthWrite:false})
    )));
    const light = new THREE.DirectionalLight(0xe4efff, 1.85);
    light.position.set(-20, 60, 34);
    scene.add(light, new THREE.HemisphereLight(0xc7dbee, 0x273748, 1.12));

    const positions = [], cloud = [], meta = [];
    for (let i = 0; i < 4500; i++) {
      const stringLight = i < 256;
      const f = random();
      const y = 39 - 43 * Math.sqrt(f);
      const home = stringLight ? garland(i / 255) : polar(radius(y) * (.70 + .38 * random()), i * 2.399963, y);
      positions.push(...home);
      const cosine = 1 - 2 * (i + .5) / 4500;
      const horizontal = Math.sqrt(1 - cosine * cosine);
      const a = i * 2.399963;
      const r = 45 + 45 * random();
      cloud.push(r * horizontal * Math.cos(a), 15 + r * cosine, r * horizontal * Math.sin(a));
      meta.push(random() * tau, .32 + .68 * random(), stringLight ? 1 : (random() < .095 ? .65 : .08));
    }
    const particles = geometry(positions);
    particles.setAttribute('aCloud', new THREE.Float32BufferAttribute(cloud, 3));
    particles.setAttribute('aMeta', new THREE.Float32BufferAttribute(meta, 3));
    const shared = {
      uTime: {value: 0}, uExpand: {value: 0}, uPixel: {value: 700}
    };
    const vertexShader = `
      uniform float uTime, uExpand, uPixel, uReflection;
      attribute vec3 aCloud, aMeta;
      varying float vBrightness, vGlint, vOpacity, vWarmth;
      void main() {
        float p = uExpand;
        float sweep = sin(p * 3.14159);
        vec3 pos = mix(position, aCloud, p);
        float a = sweep * (.45 + aMeta.y * .35);
        pos.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * pos.xz;
        pos.y += sweep * 4. * sin(aMeta.x + p * 2.);
        pos += p * vec3(sin(uTime*.21 + aMeta.x), cos(uTime*.18 + aMeta.x), sin(uTime*.16 + aMeta.x*2.)) * .6;
        if (uReflection > .5) pos.y = -13. - pos.y;
        vec4 view = modelViewMatrix * vec4(pos,1.);
        gl_Position = projectionMatrix * view;
        float pulse = .84 + .16 * sin(uTime * (1. + aMeta.y) + aMeta.x * 5.);
        vGlint = aMeta.y;
        vWarmth = smoothstep(.72,.98,aMeta.z);
        float bulb = mix(aMeta.z, .34 + .56 * aMeta.y, p);
        vBrightness = pulse * bulb;
        vOpacity = uReflection > .5 ? .16 * (1.-p) : 1.;
        float diameter = mix(.16 + bulb * (.85+.30*vWarmth), .28 + .76*aMeta.y, p);
        gl_PointSize = clamp(diameter * uPixel / max(1., -view.z), 1., 28.);
        vOpacity *= smoothstep(2.,8.,-view.z);
      }`;
    const fragmentShader = `
      varying float vBrightness, vGlint, vOpacity, vWarmth;
      void main() {
        vec2 n = 2.*gl_PointCoord-1.;
        float r = length(n);
        if (r >= 1.) discard;
        float glow = .48 * exp(-4.8*r) + exp(-17.*r*r);
        float ray = pow(max(0.,1.-min(abs(n.x),abs(n.y))*17.),2.) * pow(1.-r,1.9);
        float energy = vBrightness * (glow + ray * .27 * vGlint) * vOpacity;
        float core = exp(-9.*r*r)*(.7+.3*vGlint);
        vec3 icy = mix(vec3(.47,.66,.84),vec3(.9,.95,1.),core);
        vec3 honey = mix(vec3(1.,.50,.14),vec3(1.,.86,.56),core);
        vec3 lightColor = mix(icy,honey,vWarmth);
        gl_FragColor = vec4(lightColor,clamp(energy,0.,1.));
      }`;
    function points(reflection) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {...shared,uReflection:{value:reflection ? 1 : 0}},
        vertexShader, fragmentShader, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const obj = new THREE.Points(particles, mat);
      obj.frustumCulled = false;
      world.add(obj);
      return obj;
    }
    const reflection = points(true);
    points(false);

    const star = new THREE.Group();
    star.position.y = 41.5;
    tree.add(star);
    const starVertices = [], starColors = [];
    const gold = [0xffe3a2,0x9d713d,0xe2b66b,0xffedbc,0xb58d51].map(c => new THREE.Color(c).toArray());
    const rim = Array.from({length:10},(_,i) => {
      const angle = Math.PI * .5 + tau * i / 10;
      const r = i % 2 ? .78 : 1.94;
      return [Math.cos(angle) * r,Math.sin(angle) * r,0];
    });
    for (let i = 0; i < 10; i++) {
      const next = rim[(i+1)%10], current = rim[i];
      starVertices.push(0,0,.64,...current,...next, 0,0,-.64,...next,...current);
      for (let j = 0; j < 3; j++) starColors.push(...gold[(i * 3)%5]);
      for (let j = 0; j < 3; j++) starColors.push(...gold[(i * 3+1)%5]);
    }
    star.add(new THREE.Mesh(geometry(starVertices, starColors), fadeMaterial(new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}))));
    function radialTexture(stops) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createRadialGradient(64,64,0,64,64,64);
      stops.forEach(([r, color]) => grad.addColorStop(r, color));
      ctx.fillStyle = grad;
      ctx.fillRect(0,0,128,128);
      return new THREE.CanvasTexture(canvas);
    }
    const haloMap = radialTexture([[0,'rgba(255,240,185,.8)'],[.14,'rgba(255,210,120,.4)'],[.4,'rgba(255,187,78,.13)'],[1,'rgba(255,173,60,0)']]);
    const halo = new THREE.Sprite(fadeMaterial(new THREE.SpriteMaterial({map: haloMap, blending: THREE.AdditiveBlending, depthWrite: false, opacity:.78})));
    halo.scale.set(12,12,1);
    star.add(halo);
    const groundUniform = {value:1};
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(140,140), new THREE.ShaderMaterial({
      uniforms:{uVisibility: groundUniform}, transparent:true, depthWrite:false, side:THREE.DoubleSide,
      vertexShader:`
        varying vec2 vGround;
        void main(){ vGround=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader:`
        uniform float uVisibility;
        varying vec2 vGround;
        void main(){
          vec2 p=vGround;
          float fade=1.-smoothstep(.30,1.,length(p*vec2(.95,1.04)));
          float ridge=.44*sin(p.x*4.+p.y*11.+.8*sin(p.x*9.))+.19*sin(p.y*19.-p.x*4.)+.09*cos(p.x*20.+p.y*25.);
          float depth=smoothstep(-.43,.6,ridge);
          vec3 snow=mix(vec3(.16,.22,.28),vec3(.35,.44,.51),depth);
          float shadow=1.-.68*exp(-dot(p,p)*80.);
          gl_FragColor=vec4(snow,fade*(.16+.18*depth)*shadow*uVisibility);
        }`
    }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -6.5;
    ground.renderOrder = -3;
    tree.add(ground);

    // The keepsakes share the tree's local coordinates, including its rotation and fade.
    const floorY = ground.position.y;
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const ball = new THREE.SphereGeometry(1, 24, 18);
    const point = (x,y,z) => new THREE.Vector3(x,y,z);
    function surface(color, details = {}) {
      return fadeMaterial(new THREE.MeshPhongMaterial({color, shininess: 24, ...details}));
    }
    function part(parent, shape, material, x, y, z, sx = 1, sy = 1, sz = 1) {
      const mesh = new THREE.Mesh(shape, material);
      mesh.position.set(x,y,z);
      mesh.scale.set(sx,sy,sz);
      parent.add(mesh);
      return mesh;
    }
    const shadowTexture = radialTexture([[0,'rgba(14,26,43,.74)'],[.55,'rgba(18,35,48,.50)'],[1,'rgba(23,41,57,0)']]);
    const shadowMaterial = fadeMaterial(new THREE.MeshBasicMaterial({map:shadowTexture, depthWrite:false}));
    const shadowPlane = new THREE.PlaneGeometry(1,1);
    function contactShadow(parent, width, depth) {
      const shadow = part(parent,shadowPlane,shadowMaterial,0,.018,0,width,depth,1);
      shadow.rotation.x = -Math.PI/2;
      shadow.renderOrder = -1;
    }
    // A windblown patch follows the cluster. Its feathered edge leaves the ice visible.
    function makeSnowdrift() {
      const outline = new THREE.CatmullRomCurve3([
        [-15.45,9.6],[-13.9,6.9],[-9.6,8.1],[-6.7,10.5],[-2.4,10.9],
        [3.4,10.1],[8.5,11.6],[10.2,14.9],[8.3,16.9],[5.2,17.8],
        [1,20.0],[-3.5,19.15],[-7.7,17.8],[-8.9,15.5],[-13.4,14.2]
      ].map(([x,z]) => point(x,0,z)), true, 'catmullrom', .36);
      const positions = [], radii = [], indices = [];
      const rings = 8, sides = 64;
      const center = point(-2.9,0,13.4);
      for (let ring=0; ring<=rings; ring++) {
        const r = ring/rings;
        for (let i=0; i<sides; i++) {
          const p = center.clone().lerp(outline.getPoint(i/sides),r);
          const fold = .52+.24*Math.sin(p.x*.8+p.z*1.25)+.16*Math.cos(.54*p.z-p.x*.45);
          positions.push(p.x, floorY+.045+(.22+.24*fold)*(1-r*r), p.z);
          radii.push(r);
          if (ring) {
            const k = ring*sides+i, next = ring*sides+(i+1)%sides;
            indices.push(k-sides,k,next,k-sides,next,next-sides);
          }
        }
      }
      const shape = geometry(positions);
      shape.setIndex(indices);
      shape.setAttribute('aRadius',new THREE.Float32BufferAttribute(radii,1));
      const drift = new THREE.Mesh(shape,new THREE.ShaderMaterial({
        uniforms:{uVisibility:groundUniform}, side:THREE.DoubleSide, transparent:true, depthWrite:false,
        vertexShader:`
          attribute float aRadius;
          varying float vRadius;
          varying vec2 vXZ;
          void main(){
            vRadius=aRadius; vXZ=position.xz;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader:`
          uniform float uVisibility;
          varying float vRadius;
          varying vec2 vXZ;
          void main(){
            float fold=.50+.24*sin(vXZ.x*.8+vXZ.y*1.25)+.16*cos(.54*vXZ.y-vXZ.x*.45);
            float grain=fract(sin(dot(floor(vXZ*25.),vec2(12.9898,78.233)))*43758.5453);
            vec3 snow=mix(vec3(.30,.39,.48),vec3(.62,.71,.75),fold+.045*grain);
            float cover=(1.-smoothstep(.66,1.,vRadius))*(.66+.12*fold);
            gl_FragColor=vec4(snow,cover*uVisibility);
          }`
      }));
      drift.renderOrder = -2;
      tree.add(drift);
    }
    makeSnowdrift();
    // Two folded bands taper into the knot, so the bow keeps its silhouette in profile.
    function bowLoop(side) {
      const curve = new THREE.CubicBezierCurve3(point(0,.03,0), point(side*.82,1.22,-.16),
        point(side*1.65,.86,.05), point(side*.09,.06,.13));
      const strip = [], faces = [];
      for (let i=0; i<=20; i++) {
        const t = i/20, p = curve.getPoint(t), half = .07 + .13*Math.sin(Math.PI*t);
        strip.push(p.x,p.y,p.z-half,p.x,p.y+.02,p.z+half);
        if (i) {
          const j = 2*i;
          faces.push(j-2,j-1,j,j,j-1,j+1);
        }
      }
      const shape = geometry(strip);
      shape.setIndex(faces);
      shape.computeVertexNormals();
      return shape;
    }
    const bows = [bowLoop(-1), bowLoop(1)];
    function paperPattern() {
      const paper = document.createElement('canvas');
      paper.width = paper.height = 128;
      const ctx = paper.getContext('2d');
      ctx.fillStyle = '#e6e7ea';
      ctx.fillRect(0,0,128,128);
      ctx.fillStyle = '#ffffff';
      for (const [x,y] of [[32,32],[96,96]]) {
        ctx.beginPath();
        ctx.moveTo(x,y-12);
        ctx.quadraticCurveTo(x+1,y-1,x+8,y);
        ctx.quadraticCurveTo(x+1,y+1,x,y+12);
        ctx.quadraticCurveTo(x-1,y+1,x-8,y);
        ctx.quadraticCurveTo(x-1,y-1,x,y-12);
        ctx.fill();
      }
      for (const [x,y] of [[96,32],[32,96]]) {
        ctx.beginPath();
        ctx.arc(x,y,2.5,0,tau);
        ctx.fill();
      }
      const map = new THREE.CanvasTexture(paper);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(2,2);
      map.colorSpace = THREE.SRGBColorSpace;
      return map;
    }
    const wrapping = paperPattern();
    const hitMaterial = new THREE.MeshBasicMaterial();
    const giftTargets = [], gifts = [];
    function gift(x,z,angle,width,height,depth,paper,lid,ribbon) {
      const parcel = new THREE.Group();
      parcel.position.set(x,floorY,z);
      parcel.rotation.y = angle;
      tree.add(parcel);
      contactShadow(parcel,width*1.7,depth*1.75);
      const satin = surface(ribbon,{shininess:78,specular:0xfff0cf,side:THREE.DoubleSide});
      const coverHeight = .19*height, top = height+.02;
      part(parcel,cube,surface(paper,{map:wrapping}),0,height/2,0,width,height,depth);
      part(parcel,cube,surface(lid),0,height-coverHeight/2,0,width+.14,coverHeight,depth+.14);
      const band = width*.135;
      // Each band wraps continuously up both sides and across the lid.
      part(parcel,cube,satin,0,height/2,0,band,height+.042,depth+.16);
      part(parcel,cube,satin,0,height/2,0,width+.16,height+.055,band);
      const bow = new THREE.Group();
      bow.position.y = top;
      bow.rotation.y = -.24;
      bow.scale.setScalar(width*.31);
      parcel.add(bow);
      for (const loop of bows) part(bow,loop,satin,0,0,0);
      part(bow,ball,satin,0,.16,.06,.24,.21,.21);
      const anchor = new THREE.Object3D();
      anchor.position.y = height*.56;
      parcel.add(anchor);
      gifts.push(anchor);
      const targetHeight = height + width*.34;
      const hit = part(parcel,cube,hitMaterial,0,targetHeight/2,0,width+.72,targetHeight,depth+.7);
      hit.visible = false;
      hit.userData.giftIndex = giftTargets.length;
      giftTargets.push(hit);
    }
    gift(-5.7,14.0,-.22,4.65,3.1,3.6, 0x9c223c,0xb93046,0xf5c676);
    gift(-.05,16.15,.16,3.65,4.2,3.5, 0x176052,0x247564,0xf6e6bc);
    gift(5.65,14.3,-.32,4.55,2.85,3.5, 0x385e88,0x567da3,0xd6e4f2);

    const snowman = new THREE.Group();
    snowman.position.set(-11.45,floorY,10.2);
    snowman.rotation.y = .24;
    tree.add(snowman);
    contactShadow(snowman,6.8,5.7);
    const snowWhite = surface(0xe4edf3,{shininess:12,specular:0xcbdde6});
    const coal = surface(0x202735);
    const hatFelt = surface(0x21364a,{shininess:10});
    const wool = surface(0xa9293c,{shininess:10});
    const trim = surface(0xf2c784);
    const wood = surface(0x67463a);
    const blockers = [boughs,
      part(snowman,ball,snowWhite,0,1.67,0,2.22,1.84,2.02),
      part(snowman,ball,snowWhite,0,4.06,0,1.61,1.54,1.48),
      part(snowman,ball,snowWhite,-.09,6.13,.09,1.29,1.23,1.23)
    ];
    const neck = part(snowman,new THREE.TorusGeometry(1.08,.29,10,32),wool,-.04,5.23,0);
    neck.rotation.x = Math.PI/2+.08;
    const scarfTail = new THREE.Group();
    scarfTail.position.set(.72,4.65,1.05);
    scarfTail.rotation.set(-.25,-.12,.24);
    snowman.add(scarfTail);
    part(scarfTail,cube,wool,0,-.22,0,.58,1.74,.24);
    for (const y of [-.73,-.94]) part(scarfTail,cube,trim,0,y,.13,.58,.085,.025);
    for (const y of [4.25,3.57,2.6]) {
      const z = y>3 ? 1.43 : 1.75;
      part(snowman,ball,coal,-.10,y,z,.15,.15,.10);
    }
    for (const side of [-1,1]) part(snowman,ball,coal,-.09+side*.43,6.41,1.20,.145,.15,.12);
    for (let i=-2; i<=2; i++) {
      const x=i*.192;
      part(snowman,ball,coal,-.09+x,5.81+.75*x*x,1.255-.38*x*x,.068,.072,.057);
    }
    const carrot = part(snowman,new THREE.ConeGeometry(.24,.98,12),surface(0xf08b36),-.01,6.09,1.66);
    carrot.rotation.x = Math.PI/2+.09;
    carrot.rotation.z = -.17;
    function twigBetween(a,b,radius) {
      const dir = b.clone().sub(a);
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(radius*.62,radius,dir.length(),7),wood);
      twig.position.copy(a).lerp(b,.5);
      twig.quaternion.setFromUnitVectors(point(0,1,0),dir.normalize());
      snowman.add(twig);
    }
    for (const side of [-1,1]) {
      const joint = point(side*2.04,4.55,.15);
      twigBetween(point(side*1.23,4.05,.05),joint,.13);
      twigBetween(joint,point(side*2.77,5.45,.24),.10);
      twigBetween(point(side*2.32,4.9,.18),point(side*2.89,4.99,.2),.076);
    }
    const hat = new THREE.Group();
    hat.position.set(-.15,7.17,.04);
    hat.rotation.z = .13;
    snowman.add(hat);
    part(hat,new THREE.CylinderGeometry(1.54,1.56,.17,36),hatFelt,0,.01,0);
    part(hat,new THREE.CylinderGeometry(1.02,.91,1.46,32),hatFelt,0,.78,0);
    part(hat,new THREE.CylinderGeometry(.95,.933,.30,32),wool,0,.30,0);
    const holly = surface(0x376650);
    for (const side of [-1,1]) {
      const leaf = part(hat,ball,holly,.51+side*.14,.56,.79,.12,.33,.07);
      leaf.rotation.z = -side*.55;
    }
    part(hat,ball,wool,.51,.36,.87,.14,.14,.12);

    const giftRay = new THREE.Raycaster();
    const cursorNdc = new THREE.Vector2();
    function pickGift(x,y,camera) {
      if (!tree.visible || shared.uExpand.value>.2) return null;
      giftRay.setFromCamera(cursorNdc.set(x,y),camera);
      const hit = giftRay.intersectObjects(giftTargets,false)[0];
      if (!hit) return null;
      const foreground = giftRay.intersectObjects(blockers,false)[0];
      return foreground && foreground.distance < hit.distance ? null : hit.object.userData.giftIndex;
    }

    const snowPosition = [], snowTraits = [];
    for (let i=0; i<2400; i++) {
      const reach = i % 3 === 0 ? 126 : 228;
      snowPosition.push((random()-.5)*reach, random()*138, (random()-.5)*reach+17);
      snowTraits.push(random(), random(), random());
    }
    const snowGeometry = geometry(snowPosition);
    snowGeometry.setAttribute('aSnow',new THREE.Float32BufferAttribute(snowTraits,3));
    const snow = new THREE.Points(snowGeometry,new THREE.ShaderMaterial({
      uniforms: shared, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime,uPixel;
        attribute vec3 aSnow;
        varying float opacity,vAngle,vSharp;
        void main(){
          vec3 p=position;
          p.y=mod(p.y-uTime*(1.55+aSnow.x*2.2),138.)-24.;
          p.x=mod(p.x+114.+uTime*(.28+.32*aSnow.x),228.)-114.;
          p.x+=sin(uTime*.38+aSnow.y*16.)*(.45+1.6*aSnow.z);
          p.z+=cos(uTime*.24+aSnow.x*13.)*.65;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(uPixel*(.20+.48*aSnow.z*aSnow.z)/max(2.,-mv.z),1.25,13.);
          opacity=(.30+.41*aSnow.y)*smoothstep(7.,23.,-mv.z)*(1.-smoothstep(118.,228.,-mv.z));
          vAngle=uTime*(.18+.22*aSnow.z)+aSnow.x*12.;
          vSharp=smoothstep(12.,46.,-mv.z);
        }`,
      fragmentShader: `
        varying float opacity,vAngle,vSharp;
        void main(){
          vec2 q=gl_PointCoord*2.-1.;
          float radius=length(q);
          if(radius>1.) discard;
          float spokes=.72+.28*cos(6.*(atan(q.y,q.x+.00001)+vAngle));
          float soft=exp(-3.9*radius*radius)*(1.-smoothstep(.68,1.,radius));
          float crystal=1.-smoothstep(.16,spokes,radius);
          gl_FragColor=vec4(.83,.91,1.,opacity*mix(soft,crystal,vSharp*.7));
        }`
    }));
    snow.frustumCulled = false;
    scene.add(snow);
    const backgroundStars = [];
    for (let i=0;i<1500;i++) {
      const a = random()*tau, h=random()*2-1, r=200+random()*145;
      const s = r*Math.sqrt(1-h*h);
      backgroundStars.push(s*Math.cos(a),r*h,s*Math.sin(a));
    }
    scene.add(new THREE.Points(geometry(backgroundStars),new THREE.PointsMaterial({
      color: 0xbacfe2, size:.29, transparent:true, opacity:.43, depthWrite:false, fog:false
    })));
    let priorFade = -1;
    function update(time, dt, progress) {
      const p = Math.min(1, Math.max(0, progress));
      shared.uExpand.value = p;
      shared.uTime.value = time;
      shared.uPixel.value = Math.max(200, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 1.6) * .78;
      star.rotation.y = .2 * Math.sin(time*.55);
      const fade = 1 - THREE.MathUtils.smoothstep(p,0,.58);
      groundUniform.value=fade;
      tree.visible = fade > .001;
      reflection.visible = p < .8;
      if (Math.abs(fade-priorFade) > .001 || (fade !== priorFade && (fade === 1 || fade === 0))) {
        for (const [material, original] of fading) material.opacity = original * fade;
        boughs.material.depthWrite = snowcaps.material.depthWrite = fade > .85;
        priorFade = fade;
      }
    }
    return {update, star, gifts, pickGift};
  };
})();
