import * as THREE from "three";

// 北海道の広い空。水平線の低い丘と林は遠景用のシルエットで、地形や地図には使わない。
function distantRidges() {
  const size = 2048;
  const data = new Uint8Array(size*4);
  for (let i=0;i<size;i++) {
    const a=i*2*Math.PI/size;
    const n=(k,p=0)=>Math.sin(a*k+p);
    data[4*i] = 144 + 28*n(5) + 24*n(9,1) + 13*n(15,4) + 8*n(24) + 5*n(51) + 3*n(130);
    data[4*i+1] = 95 + 22*n(4,2) + 10*n(12,7) + 9*n(31) + 4*n(70) + 2*n(208);
    data[4*i+2] = 38 + 7*n(9) + 5*n(23) + 3*n(78) + 6*n(151) + 5*n(305) + 5*n(734);
    data[4*i+3] = 255;
  }
  const map = new THREE.DataTexture(data,size,1);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.wrapS = THREE.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

export function makeSky(mist, shared) {
  const clouds = shared?.uCloud.value ?? new THREE.TextureLoader().load(new URL("../../assets/sky-light.png",import.meta.url).href);
  clouds.wrapS = THREE.RepeatWrapping;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0,1,0) }, uSunColor: { value: new THREE.Color() },
      uMoon: { value: new THREE.Vector4(0,1,0,0) },
      uSun: { value: 0 }, uDusk: { value: 0 }, uDay: { value: 1 },
      uOvercast: { value: 0 }, uTime: { value: 0 },
      uDrop: { value: 0 },
      uMist: { value: mist },
      uCloud: { value: clouds }, uRanges: { value: shared?.uRanges.value ?? distantRidges() },
    },
    vertexShader: `varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uHorizon, uZenith, uSunDir, uSunColor, uMist;
      uniform vec4 uMoon;
      uniform float uSun, uDusk, uDay, uOvercast, uTime, uDrop;
      uniform sampler2D uCloud, uRanges;
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y,0.);
        float s = max(dot(d,uSunDir),0.);
        float west = max(dot(normalize(d.xz+1e-5), normalize(uSunDir.xz+1e-5)), 0.);
        float warmth = uDusk * (.31 + .69 * west);
        float bearing = atan(d.z,d.x) * .159154943 + .5;
        float zenith = 1.-exp(-3.5*h);
        vec3 col = mix(uHorizon,uZenith,zenith);
        col += (.08+.92*uDay) * vec3(.15,.104,.056) * exp(-h*12.) * (1.-uOvercast);
        col = mix(col,vec3(1.,.38,.20),warmth*.73*exp(-abs(h-.082)*6.));
        col += uSunColor * uSun * (.48*pow(s,26.) + .115*pow(s,4.));

        // 雲の厚みと陰影に、その時刻の日差しを重ねる。
        float alt = asin(min(h,.9999)) * .63661977;
        vec2 uv = vec2(bearing + .00016*uTime,alt);
        // 方位角の切れ目でも同じ解像度で読む。
        vec2 dx = dFdx(uv), dy = dFdy(uv);
        dx.x -= floor(dx.x+.5); dy.x -= floor(dy.x+.5);
        vec3 layer = textureGrad(uCloud,uv,dx,dy).rgb;
        vec3 top = mix(vec3(.048,.068,.125),vec3(1.05,1.05,1.0),uDay);
        vec3 base = mix(vec3(.019,.034,.08),vec3(.39,.575,.78),uDay);
        base = mix(base,vec3(.42,.26,.42),uDusk*.84);
        top = mix(top,vec3(1.25,.57,.23),warmth);
        vec3 cloud = mix(base,top,smoothstep(.10,.86,layer.g));
        cloud += (uSunColor * uSun) * pow(s,9.) * (.17+.48*layer.g);
        cloud = mix(cloud,uHorizon, .42 * exp(-15.*h));
        cloud = mix(cloud, uHorizon*(.58+.56*layer.g), uOvercast);
        float density = layer.r*(.97 - .27*uOvercast);
        col = mix(col,top,layer.b*(1.-uOvercast)*.86);
        col = mix(col,cloud,density);
        col += (1.-density*.92) * uSunColor * uSun *
          (pow(s,850.) * .96 + 4.*smoothstep(.99968,.99984,s));
        // 雲のすぐ裏にある光。雲の厚い部分は月も星も透けない。
        if (uMoon.w > .001) {
          vec3 offset = d-uMoon.xyz;
          float r = length(offset);
          float glow = (.18*exp(-r*11.) + .52*exp(-r*51.)) * uMoon.w;
          col += vec3(.74,.86,1.) * glow * (1.-density*.78);
          float disk = 1.-smoothstep(.022,.024,r);
          col = mix(col,vec3(1.55,1.48,1.19),disk*uMoon.w*(1.-density));
        }

        vec3 hills = texture2D(uRanges, vec2(bearing,.5)).rgb * .098;
        // 上空からは霧の縁で樹冠が丘に重なる。木の先まで霞を残し、白抜きの枝を作らない。
        float rise = smoothstep(.005,.038,uDrop);
        float flight = smoothstep(.035,.085,uDrop);
        float above = d.y + min(uDrop,.104) * (1.-.6*rise);
        float air = (1.-uOvercast) * smoothstep(-.024+.016*rise,.012+.011*rise,above)
                  * (1.-.26*flight);
        vec3 mist = mix(uHorizon,vec3(.76,.46,.42),warmth*.52);
        vec3 rock = mix(vec3(.002,.007,.019),vec3(.18,.36,.56),uDay);
        col = mix(uHorizon,col,smoothstep(-.035,.047,d.y + min(uDrop,.035)));
        col = mix(col,mix(mist,rock,.51),air*(1.-smoothstep(hills.r-.002,hills.r+.002,above)));
        col = mix(col,mix(mist,rock,.7),air*(1.-smoothstep(hills.g-.001,hills.g+.001,above)));
        col = mix(col,mix(mist,rock*vec3(.57,.79,.7),.82),air*(1.-smoothstep(hills.b-.001,hills.b+.001,above)));
        // 見下ろすときだけ、遠くの山と地表の霞のあいだに低い林を重ねる。
        float belt = hills.b + (hills.r-hills.g)*.19;
        float breakLine = smoothstep(belt-.002,belt+.002,above+.017*flight);
        vec3 forest = mix(uMist,rock*vec3(.51,.73,.68),.41*(1.-uOvercast));
        col = mix(col,forest,flight*(1.-breakLine));
        gl_FragColor = vec4(col,1.);
        #include <tonemapping_fragment>
        // 地形や枝と同じ順で、明るさを整えた後に霞を重ねる。夜も遠くの木だけ白く浮かない。
        float haze = d.y + min(uDrop,.105)*(.18+.29*flight);
        gl_FragColor.rgb = mix(gl_FragColor.rgb,uMist,rise*(1.-smoothstep(.001,.026,haze)));
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2500,32,16),material);
  // 不透明な物を先に描き、建物や木に隠れた空での計算を省く。
  dome.frustumCulled = false;
  dome.renderOrder = 1000;
  return dome;
}

export function lightStars(stars, sky) {
  stars.material.onBeforeCompile = shader => {
    shader.uniforms.uTime = sky.uTime;
    shader.uniforms.uCloud = sky.uCloud;
    shader.uniforms.uMoon = sky.uMoon;
    shader.vertexShader = `
      uniform float uTime;
      uniform sampler2D uCloud;
      uniform vec4 uMoon;
      varying float starlight;
    ` + shader.vertexShader.replace("#include <logdepthbuf_vertex>", `
      vec3 dir = normalize(position);
      vec2 p = vec2(atan(dir.z,dir.x)*.159154943 + .5 + .00016*uTime, asin(min(.9999,dir.y))*.63661977);
      float cloud = texture2D(uCloud,p).r;
      float bright = fract(float(gl_VertexID)*.618034);
      starlight = smoothstep(.024,.09,length(uMoon.xyz-dir))*(1.-cloud)*(.34 + .66*bright);
      gl_PointSize *= .7 + .88*bright*bright;
      #include <logdepthbuf_vertex>`);
    shader.fragmentShader = "varying float starlight;\n" + shader.fragmentShader.replace("#include <map_particle_fragment>", `
      diffuseColor.a *= starlight * (1.-smoothstep(.12,.5,length(gl_PointCoord-.5)));
      #include <map_particle_fragment>`);
  };
}
