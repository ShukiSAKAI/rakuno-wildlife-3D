import * as THREE from "three";
import { addGrassSway } from "./look.js";

// 池は岸で水平面を隠す。水の流れる場所では地面と同じ対角線で傾斜をたどる。
function bed(grid, pts, size, level) {
  const { x0, z0, dx, dz, nx, nz, heights } = grid;
  const xs = pts.map(p => (p[0] - x0) / dx), zs = pts.map(p => (p[1] - z0) / dz);
  const a = Math.max(0, Math.floor(Math.min(...xs)) - 1), b = Math.max(0, Math.floor(Math.min(...zs)) - 1);
  const w = Math.min(nx, Math.ceil(Math.max(...xs)) + 1) - a;
  const h = Math.min(nz, Math.ceil(Math.max(...zs)) + 1) - b;
  if (w <= 0 || h <= 0) return null;
  const cols=level==null?w:1, rows=level==null?h:1;
  const geo = new THREE.PlaneGeometry(w * dx, h * dz, cols, rows);
  const p = geo.attributes.position;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const k = j * (cols + 1) + i;
    const y = level ?? heights[(b + j) * (nx + 1) + a + i];
    p.setXYZ(k, x0 + (a + i*w/cols) * dx, y + .022, z0 + (b + j*h/rows) * dz);
  }
  geo.deleteAttribute("normal");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  g.scale(size / (dx * w), size / (dz * h));
  g.beginPath();
  pts.forEach(([x, z], k) => g[k ? "lineTo" : "moveTo"](x - x0 - a*dx, z - z0 - b*dz));
  g.closePath();
  g.fillStyle = "#fff";
  g.fill();
  g.clip();
  g.lineJoin = "round";
  // 赤は岸からの距離、緑は輪郭。座標の単位は m。
  for (let i = 18; i >= 0; i--) {
    const t = i / 18;
    g.lineWidth = .48 + 13 * t ** 1.55;
    g.strokeStyle = "rgb(" + Math.round(t * 255) + ",255,255)";
    g.stroke();
  }
  const outline = new THREE.CanvasTexture(canvas);
  return { geo, outline };
}

// 岸をすべて囲まず、草むらの間から水に近づけるように点在させる。
function waterside(scene, pts, heightAt, level) {
  let seed = 251;
  const pick = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const blades = [], colors = [], normals = [];
  function blade(x, y, z, t) {
    blades.push(x, y, z);
    colors.push(.38 + .59*t, .55 + .58*t, .18 + .6*t);
    normals.push(-x, 1, -z);
  }
  for (let i = 0; i < 11; i++) {
    const a = i*2.4, c = Math.cos(a), s = Math.sin(a);
    const w = .014 + .022*pick(), h = .29 + pick()*.46, r = .12 + .20*pick();
    const part = (t, width) => blade(c*r*(.31 + t*t) - s*w*width, t*h - .05, s*r*(.31 + t*t) + c*w*width,t);
    part(0,-1); part(0,1); part(.66,1);
    part(0,-1); part(.66,1); part(.66,-1);
    part(.66,-1); part(.66,1); part(1,0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(blades, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const rush = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  addGrassSway(rush, .12);
  const rock = new THREE.MeshLambertMaterial();
  const clumps = [], stones = [];
  const winding = Math.sign(pts.reduce((a, [x,z], i) => {
    const [xx,zz] = pts[(i+1)%pts.length];
    return a + x*zz - z*xx;
  }, 0));
  for (let i = 1; i < pts.length; i++) {
    const [x,z] = pts[i-1], dx = pts[i][0] - x, dz = pts[i][1] - z;
    const length = Math.hypot(dx,dz);
    for (let d = pick()*3; d < length; d += 2.5 + pick()*4) {
      const grass = pick() < .86;
      const count = grass ? 12 + Math.floor(pick()*21) : 3 + Math.floor(pick()*6);
      const size = .80 + pick()*.95;
      // 急な岸では地面が水面を隠す。元の輪郭から水の見える所まで株を寄せる。
      let inset = 0;
      if (level != null) {
        const x0 = x + dx*d/length, z0 = z + dz*d/length;
        while (inset < 13 && heightAt(x0-dz*inset/length*winding,z0+dx*inset/length*winding)>level+.09) {
          inset += .4;
        }
        if (inset >= 13) continue;
      }
      for (let k = 0; k < count; k++) {
        const along = (d + (pick()-.5) * (grass ? 4 : 1.8)) / length;
        const across = (winding*inset + (pick() - .5) * 1.85) / length;
        const px = x + dx*along - dz*across, pz = z + dz*along + dx*across;
        const m = new THREE.Matrix4().makeRotationY(pick()*Math.PI*2);
        const s = size * (.55 + pick() * .78);
        m.scale(grass ? new THREE.Vector3(s,s,s) : new THREE.Vector3(s*.32,s*.14,s*.23));
        m.setPosition(px, heightAt(px,pz), pz);
        (grass ? clumps : stones).push(m);
      }
    }
  }
  function place(geometry, mat, items) {
    const mesh = new THREE.InstancedMesh(geometry, mat, items.length);
    const tint = new THREE.Color();
    for (let i = 0; i < items.length; i++) {
      mesh.setMatrixAt(i, items[i]);
      mesh.setColorAt(i, tint.setScalar(.65 + .44*pick()));
    }
    mesh.userData.shadowSet = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  place(g, rush, clumps);
  place(new THREE.IcosahedronGeometry(1), rock, stones);
  return (fall, snow) => {
    rush.color.set(snow ? "#d9c9a7" : fall ? "#c69848" : "#759945");
    rock.color.set(snow ? "#e1e8eb" : "#888577");
  };
}

const vertexShader = `
  varying vec3 vSurface;
  varying vec2 vShore;
  #include <fog_pars_vertex>
  void main() {
    vSurface = position;
    vShore = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position,1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = `
  varying vec3 vSurface;
  varying vec2 vShore;
  uniform sampler2D uOutline, uCloud, uRipple, uShadeMap, uLampMap;
  uniform vec4 uShadeBounds;
  uniform vec3 uHorizon, uZenith, uSunDir, uSunColor;
  uniform vec4 uMoon;
  uniform float uTime, uSun, uDay, uOvercast, uFrozen, uRain, uFall;
  #include <fog_pars_fragment>

  // 空の反射に、木立や校舎がある方角の陰を乗せる。反射用カメラは不要。
  float bank(vec2 p) {
    return texture2D(uShadeMap, (p - uShadeBounds.xy) * uShadeBounds.zw).g;
  }

  // 校舎の窓と街灯の映り込み。岸からの距離と波の傾きで、光の筋の長さが変わる。
  float lights(vec2 p, float floorY) {
    float source = texture2D(uLampMap, (p - uShadeBounds.xy) * uShadeBounds.zw).r;
    float bay = fract(dot(floor(p * .24), vec2(.62,.43)) + floorY * .31);
    return min(source,.21 + .36*source) * (.17 + .83 * smoothstep(.37,.72,bay));
  }

  // 冬の成池。氷の上を風が掃いた跡には空や校舎の明かりがにじみ、岸には雪が残る。
  vec3 frost(vec2 p, float depth, vec3 reflection) {
    vec2 wind = mat2(.8,-.6,.6,.8) * p;
    vec2 drift = texture2D(uRipple, wind * vec2(.00061,.0012)).rg - .5;
    wind.y += drift.y * 4.;
    vec2 sweep = texture2D(uRipple, wind * vec2(.0015,.008)).rg - .5;
    vec2 grain = texture2D(uRipple, wind * vec2(.007,.038)).rg - .5;
    float cover = .17 + .68 * drift.x + .2 * sweep.y + .08 * grain.x;
    cover += .61 * (1.-smoothstep(.03,.53,depth + .15*sweep.x));
    float snow = smoothstep(.02,.43,cover);
    vec3 powder = mix(vec3(.077,.102,.18),vec3(.64,.74,.8),uDay);
    powder *= (1.-uOvercast*.34) * (1.+.12*sweep.x+.08*grain.y);
    vec3 ice = mix(vec3(.034,.058,.136),vec3(.18,.36,.49),uDay);
    ice *= (1.-uOvercast*.32) * (1.+.18*sweep.x+.14*drift.y);
    return mix(ice*.69 + reflection*.38, powder, snow*.96);
  }

  void main() {
    vec2 shore = texture2D(uOutline, vShore).rg;
    if (shore.g < .45) discard;
    vec2 p = vSurface.xz;
    vec3 eye = normalize(cameraPosition - vSurface);
    float tm = uTime * (1. - uFrozen) * (1. + .57 * uRain);
    vec2 wave = texture2D(uRipple, p * vec2(.011,.041) + vec2(.0025,.019) * tm).rg;
    vec2 chop = texture2D(uRipple, p * vec2(.034,.094) - vec2(.009,.012) * tm).rg;
    vec2 ripple = (wave-.5) + (chop-.5) * (.52 + .45*uRain);
    float mottle = texture2D(uRipple, p * .002).r;
    float deep = clamp(shore.r + .09 * (mottle - .5),0.,1.);
    vec3 ray = reflect(-eye, normalize(vec3(ripple.x * .047,1.,ripple.y * .061)));
    float h = max(.005,ray.y);
    vec3 sky = mix(uHorizon, uZenith, 1.-exp(-3.75*h));
    vec2 uv = vec2(atan(ray.z,ray.x) * .159154943 + .5 + .00016*uTime, asin(min(.999,h)) * .63661977);
    vec2 cloud = texture2D(uCloud,uv).rg;
    sky = mix(sky, mix(uHorizon,vec3(.98),cloud.g), cloud.r * uDay * .72 * (1.-uOvercast));

    vec2 slope = ray.xz / max(.085,h);
    vec2 pos = p + ripple * vec2(1.,.6);
    float trees = max(bank(pos + slope*1.3), bank(pos + slope*3.5));
    trees = max(trees, max(bank(pos + slope*6.), bank(pos + slope*9.) * .84));
    trees = max(trees, bank(pos + slope*12.5) * .67);
    float light = .08 + uDay * (.92 - uOvercast*.29);
    vec3 woods = mix(vec3(.035,.117,.102),vec3(.21,.124,.048),uFall) * light;
    sky = mix(sky, woods, min(.94,trees * 1.15));
    vec3 pool = mix(vec3(.21,.253,.103),vec3(.089,.146,.073),smoothstep(.0,.96,deep));
    pool *= light * (.88 + .25*mottle);
    vec3 color = mix(pool, sky, .048 + .63 * pow(1.-min(1.,h),3.));
    float flash = max(0.,dot(ray,uSunDir));
    color += uSunColor * uSun * (1.-trees) * (.15 * pow(flash,60.) + 1.5*pow(flash,780.));
    if (uMoon.w > .01) {
      float silver = max(0.,dot(ray,uMoon.xyz));
      color += vec3(.54,.72,1.) * uMoon.w * (1.-trees) * (.16*pow(silver,103.) + .8*pow(silver,795.));
    }
    if (uDay < .99) {
      vec2 rise = ray.xz / max(.047,h);
      float glow = lights(pos + rise*2.1, 1.) + lights(pos + rise*4.4, 2.)
                 + lights(pos + rise*7.2, 3.) + lights(pos + rise*10.6, 4.);
      float gleam = (1.-uDay) * (.20 + .51*chop.g) * (1.-smoothstep(.22,.55,h));
      color += vec3(.92,.51,.19) * glow * gleam;
    }
    float line = 1.-smoothstep(.0,.10,abs(shore.r-.13 + .10*ripple.x));
    float crest = smoothstep(.43,.66,ripple.y);
    color += light * vec3(.58,.8,.83) * (crest*.39 + line*(.08 + .10*wave.x));
    if (uFrozen > .5) color = frost(p,deep,color);
    gl_FragColor = vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export function createWaterSurfaces({ scene, terrain, osm, toXZ, inCampus, groundLight, sky }) {
  const u = {
    ...sky, uRipple: { value: groundLight.noise }, uFrozen: { value: 0 }, uRain: { value: 0 }, uFall: { value: 0 },
    uShadeMap: { value: groundLight.map }, uLampMap: { value: groundLight.lampMap },
    uShadeBounds: { value: groundLight.bounds },
  };
  const shoreColors = [];
  for (const site of osm.water) {
    const pts = site.pts.map(p => toXZ(...p));
    if (pts.length < 3) continue;
    const campus = pts.some(p => inCampus(...p));
    const patch = bed(terrain, pts, campus ? 512 : 256, terrain.waterLevels.get(site));
    if (!patch) continue;
    const material = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...u, uOutline: { value: patch.outline } },
      vertexShader, fragmentShader, fog: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const water = new THREE.Mesh(patch.geo, material);
    water.userData.shadowSet = true;
    scene.add(water);
    if (campus) shoreColors.push(waterside(scene, pts, terrain.heightAt, terrain.waterLevels.get(site)));
  }
  return {
    update(season, weather) {
      u.uFall.value = season === "autumn" ? 1 : 0;
      u.uFrozen.value = season === "winter" || weather === "snow" ? 1 : 0;
      u.uRain.value = weather === "rain" ? 1 : 0;
      for (const paint of shoreColors) paint(u.uFall.value, u.uFrozen.value);
    },
  };
}
