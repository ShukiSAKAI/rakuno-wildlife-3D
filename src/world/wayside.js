import { motionPreference } from "../ui/motion.js";
import * as THREE from "three";
import { addGrassSway } from "./look.js";

// 路肩の小さな花と落ち葉。観察の札とは別の風景用の草花で、
// 同じ場所に戻っても同じまとまりが見えるよう、区画から乱数を決める。
function random(x, z, k) {
  let v = Math.imul(x, 357913941) ^ Math.imul(z, 2038074743) ^ Math.imul(k, 1610612741);
  v = Math.imul(v ^ v >>> 15, 0x2c1b3c6d);
  return ((v ^ v >>> 12) >>> 0) / 4294967296;
}

function details(fall) {
  const p = [], normals = [], color = [], faces = [];
  function vertex(x, y, z, r, g, b) {
    p.push(x, y, z);
    normals.push(.14 * x, 1, .14 * z);
    color.push(r,g,b);
    return p.length / 3 - 1;
  }
  if (fall) {
    // 葉脈で少し折れた、地面に寝ている葉。
    vertex(0,.017,-.12, .82,.51,.33);
    vertex(-.052,.025,-.008, 1,.78,.52);
    vertex(.006,.05,.01, 1.1,1.08,.91);
    vertex(.048,.03,.022, .73,.69,.55);
    vertex(.015,.018,.082, .64,.46,.38);
    faces.push(0,1,2, 2,1,4, 0,2,3, 2,4,3);
  } else {
    // 短い茎に、小さな花弁と花芯。横から見ても花の色が残るようにする。
    for (let i = 0; i < 5; i++) {
      const x = Math.sin(i * 2.4), z = Math.cos(i * 2.4), y = i % 2 ? .112 : .072;
      const a = vertex(0,0,0,.06,.24,.045);
      vertex(x*.063-z*.026,y*.87,z*.063+x*.026,.105,.43,.073);
      vertex(x*.093,y,z*.093,.37,.62,.12);
      vertex(x*.044+z*.026,y*.8,z*.044-x*.026,.20,.5,.08);
      faces.push(a,a+1,a+2, a,a+2,a+3);
    }
    const low = vertex(-.012,0,0,.10,.26,.05);
    vertex(.012,0,0,.10,.26,.05);
    vertex(.017,.242,.023,.27,.56,.09);
    vertex(.033,.242,.023,.27,.56,.09);
    faces.push(low,low+1,low+2, low+2,low+1,low+3);
    const top = vertex(.025,.25,.023,1.1,.59,.12);
    const bottom = vertex(.025,.213,.023,.48,.52,.23);
    for (let i = 0; i < 7; i++) {
      const a = 2 * Math.PI * i / 7, x = Math.sin(a), z = Math.cos(a);
      const k = vertex(.025+x*.017,.243,.023+z*.017,1,.89,.53);
      vertex(.025+x*.039-z*.016,.25-.012*z,.023+z*.039+x*.016,1.22,1.17,1.2);
      vertex(.025+x*.036+z*.020,.26-.012*z,.023+z*.036-x*.020,.96,.92,.85);
      faces.push(k,k+1,k+2, bottom,k+1,k+2, top,k,k+1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals,3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(color,3));
  geo.setIndex(faces);
  return geo;
}

export function createWayside({ scene, heightAt, greenAt, meadowAt, blocked, small, trees }) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  addGrassSway(material,.3);
  const sway = material.onBeforeCompile;
  const reach = small ? 21 : 31;
  const reduced = motionPreference;
  const drift = { value: false };
  material.onBeforeCompile = shader => {
    sway(shader);
    shader.uniforms.uFall = drift;
    shader.vertexShader = "uniform bool uFall;\n" + shader.vertexShader.replace("#include <project_vertex>", `
      vec3 root = instanceMatrix[3].xyz;
      transformed *= 1. - smoothstep(${(reach*.66).toFixed(1)},${reach}.0, length(root-cameraPosition));
      if (uFall) {
        // 木の下の葉の一部だけが、風にあおられながら自分の着地点へ戻る。
        float seed = fract(dot(root.xz,vec2(.61457,.45632)));
        if (seed < .13) {
          float age = fract(seed*7.69 + uWindTime*(.065 + seed*.19));
          float flutter = seed*87. + uWindTime*2.6;
          float wind = (1. - smoothstep(.54,.7,age));
          float roll = sin(flutter)*wind*1.45;
          transformed.xy = mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*transformed.xy;
          transformed *= smoothstep(0.,.08,age)*(1.-smoothstep(.94,1.,age));
          vec3 fall = vec3(.46*sin(flutter*.55)*wind, max(.0,1.-age/.73)*(5.4+.24*cos(flutter)), .28*cos(flutter)*wind);
          vec4 world = instanceMatrix*vec4(fall,1.);
          transformed *= smoothstep(.4,1.9,length(world.xyz-cameraPosition));
          transformed += fall;
        }
      }
      #include <project_vertex>`);
  };
  material.customProgramCacheKey = () => "wayside" + reach;
  const blooms = details(false), leaves = details(true);
  const capacity = small ? 550 : 1100;
  const plants = new THREE.InstancedMesh(blooms,material,capacity);
  plants.frustumCulled = false;
  plants.receiveShadow = true;
  plants.userData.shadowSet = true;
  plants.name = "道ばたの花と落ち葉";
  plants.count = 0;
  plants.visible = false;
  scene.add(plants);
  const c = new THREE.Color(), m = new THREE.Matrix4(), scale = new THREE.Vector3();
  // 密な林で上限に達しても、近くの花や葉が突然消えないよう内側から配置する。
  const cells = [], span = Math.ceil((reach + 6) / 3) + 1;
  for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++) cells.push([i,j]);
  cells.sort(([a,b],[c,d]) => a*a + b*b - c*c - d*d);
  let lastX = Infinity, lastZ = Infinity, previous, wasLight;
  return function update(camera, season, light) {
    const { x,z } = camera.position;
    drift.value = season === "autumn" && !reduced.matches;
    if (season === "winter" || camera.position.y - heightAt(x,z) > reach) {
      plants.visible = false;
      return;
    }
    if (season === previous && light === wasLight && (x-lastX)**2 + (z-lastZ)**2 < 16) {
      plants.visible = plants.count > 0;
      return;
    }
    lastX = x; lastZ = z; previous = season; wasLight = light;
    const autumn = season === "autumn";
    plants.geometry = autumn ? leaves : blooms;
    const r = reach + 6, interval = autumn ? 3 : 3.3;
    const cx = Math.floor(x/interval), cz = Math.floor(z/interval);
    let used = 0;
    for (const [u,v] of cells) {
      if (used >= capacity) break;
      const i = cx + u, j = cz + v;
      const px = (i + random(i,j,1)) * interval, pz = (j + random(i,j,2)) * interval;
      if ((px-x)**2 + (pz-z)**2 > r*r || random(i,j,3) < (autumn ? .2 : .50)) continue;
      if (autumn && !trees(px,pz)) continue;
      const meadow = light && !autumn && meadowAt(px,pz);
      const num = 4 + Math.floor(random(i,j,4) * (autumn ? 8 : 6));
      const mix = random(i,j,5);
      const flower = season === "spring" ? (mix < .76 ? "#ffde66" : "#fffdee")
        : mix < .25 ? "#f9b8ca" : "#ffffef";
      for (let k = 0; k < num && used < capacity; k++) {
        const a = random(i,j,11+k)*6.283, distance = .10 + random(i,j,21+k) * (autumn ? 1.87 : 1.31);
        const gx = px + Math.sin(a)*distance, gz = pz + Math.cos(a)*distance;
        if ((autumn && !trees(gx,gz)) || blocked(gx,gz)) continue;
        if (meadow ? !meadowAt(gx,gz) : !greenAt(gx,gz)) continue;
        const size = (meadow ? 1.29 : 1) * (.68 + .69*random(i,j,32+k));
        m.makeRotationY(random(i,j,51+k)*6.283).scale(scale.setScalar(size));
        m.setPosition(gx, heightAt(gx,gz) - (autumn ? 0 : .016), gz);
        const tone = random(i,j,64+k);
        c.set(autumn ? (tone < .38 ? "#ffc047" : tone < .7 ? "#ed9146" : "#ba603c") : flower);
        plants.setMatrixAt(used, m);
        plants.setColorAt(used++, c.multiplyScalar(.77 + tone * .29));
      }
    }
    plants.count = used;
    plants.visible = used > 0;
    if (used) plants.instanceMatrix.needsUpdate = plants.instanceColor.needsUpdate = true;
  };
}
