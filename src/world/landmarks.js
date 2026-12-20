import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { alongWalk, planeWalk } from "./approach.js";
import { galleryFrames, hallModelNames } from "./campus-halls.js";

// 門と塔はメートル単位の頂点色モデル。色が同じ面どうしで頂点を
// 共有して配信し、組み立てるときだけ分けて角に陰影を付ける。
async function loadModels(url, parts, required) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const { scene } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), "");
    const models = {};
    for (const name of parts) {
      const part = scene.getObjectByName(name);
      if (!part && !required.includes(name)) continue;
      if (!part?.geometry?.attributes.color) throw new Error(name);
      const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      g.computeVertexNormals();
      models[name] = g;
      part.geometry.dispose();
      part.material.dispose();
    }
    return models;
  } catch (error) {
    console.warn("構内の一部を簡易表示にします。", error);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function loadCampusLandmarks(url) {
  const required=["narrowGate","hopeTower","bench","fence","planeTree","planeTips"];
  return loadModels(url,[...required,"stoneSeat","planeDistant","planeSprays","youngBirch","lilacWood","barnFrame"],required);
}

export function loadHalls(url) {
  return loadModels(url,hallModelNames,["alumniHall","memorialHall","trainingHall"]);
}

// 部材の両端を隣の材と同じ断面にそろえてから一度で描く。折れ点でも屋根を途切れさせない。
export function placeGallery(scene, model, material, pts, deck, supports) {
  const frames = model && galleryFrames(pts);
  if (!frames) return false;
  const pieces = [];
  for (let i=1;i<frames.length;i++) {
    const g=model.clone(), {position:p,color}=g.attributes;
    const [a,b]=frames[i-1], [c,d]=frames[i], lights=new Uint8Array(p.count);
    for (let k=0;k<p.count;k++) {
      const t=.5+p.getX(k)/4, v=.5+p.getZ(k)/2.45;
      const x=a[0]+t*(c[0]-a[0]), z=a[1]+t*(c[1]-a[1]);
      p.setXYZ(k, x+v*(b[0]+t*(d[0]-b[0])-x), p.getY(k), z+v*(b[1]+t*(d[1]-b[1])-z));
      if (color.getZ(k)-color.getX(k)>.095) lights[k]=color.getX(k)>.18 ? 48 : 144+i%4*5;
    }
    g.setAttribute("roomLight",new THREE.BufferAttribute(lights,1,true));
    g.computeVertexNormals();
    pieces.push(g);
    if (i%2===0 && i<frames.length-1) supports(c,d,deck);
  }
  const gallery=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  setPiece(scene,gallery,material,"本館の渡り廊下",0,deck,0,0);
  return true;
}

// 棟をまとめる前に、窓一枚に同じ点灯具合を持たせる。斜めの壁でも
// 窓の途中で明暗が切り替わらない。石や金属は光らないようゼロにする。
export function windowLight(geometry, glass, x, y, z) {
  const samples = new Uint8Array(geometry.attributes.position.count);
  const t = Math.sin(x*7.15 + y*34.2 + z*14.7)*751.6;
  if (glass) samples.fill(1+Math.floor((t-Math.floor(t))*254));
  geometry.setAttribute("roomLight",new THREE.BufferAttribute(samples,1,true));
}

function towerLight(geometry) {
  const {position,color} = geometry.attributes;
  const light = new Uint8Array(position.count);
  const ceiling = [4.5,8,11.3,13.9,17.4,21,27];
  const floors = [212,75,111,165,54,182,104];
  for (let i=0; i<position.count; i++) {
    if (color.getZ(i)-color.getX(i) < .065) continue;
    light[i] = floors[ceiling.findIndex(h => position.getY(i)<h)];
  }
  geometry.setAttribute("roomLight",new THREE.BufferAttribute(light,1,true));
}

function courtGarden(scene, model, material, site, heightAt) {
  if (!model || !site) return [];
  const plants=[], shadows=[];
  const {x,z,c,s}=site;
  // 左右の円柱に沿う植え込み。階段と道の間は空ける。
  for (const side of [-1,1]) {
    for (const [u,v,r,h] of [[4.65,-18.52,.78,.95],[6,-18.9,.84,1.04],[7.46,-19,.91,1.05],
      [8.88,-19,.83,.9],[10.3,-18.72,1,1.1],[11.7,-18.4,1.05,1.5],[12.85,-17.68,1.26,2.29],
      [13.4,-15.95,1.19,3.9],[12.47,-13.9,1.5,2.94],[11.82,-16.16,1.35,1.5]]) {
      const a=x+c*u*side+s*v, b=z-s*u*side+c*v;
      plants.push(model.clone().scale(r,h,r).rotateY(1.3*u).translate(a,heightAt(a,b),b));
      shadows.push([a,b,r]);
    }
  }
  setPiece(scene,mergeGeometries(plants),material,"講堂前の植え込み",0,0,0,0);
  plants.forEach(g=>g.dispose());
  return shadows;
}

export function placeHalls(scene, models, material, sites, heightAt) {
  for (const {x,z,angle,base,model,name} of sites) {
    const g = models[model], {position,color,normal}=g.attributes;
    const light = new Uint8Array(position.count);
    // 青い窓は部屋ごとに明かりを変える。255 は講堂・研修館・旧精農寮のれんがの面。
    for (let i=0; i<light.length; i++) {
      const red = color.getX(i);
      if (color.getZ(i)-red>.095) {
        light[i]=red<.074 ? 208 : red<.11 ? 106 : red<.15 ? 228 : 136;
      } else if ((model==="memorialHall" || model==="trainingHall" || model==="heritageHall") &&
          red>.134 && red>1.98*color.getY(i) && Math.abs(normal.getY(i))<.17) {
        light[i]=255;
      }
    }
    g.setAttribute("roomLight",new THREE.BufferAttribute(light,1,true));
    setPiece(scene,g,material,name,x,base,z,angle);
  }
  return courtGarden(scene,models?.courtShrub,material,sites.find(p=>p.model==="memorialHall"),heightAt);
}

function setPiece(scene, geometry, material, name, x, y, z, angle) {
  if (!geometry.attributes.roomLight) windowLight(geometry, false, x,y,z);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.rotation.y = angle;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = mesh.castShadow = true;
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);
}

// 幹や車道に重ならない、並木を眺められる草地にだけ腰掛けを添える。
function addSeats(scene, model, material, way, heightAt, clear) {
  const seats = [];
  for (const [distance,side] of [[76,1],[174,-1],[231,1]]) {
    for (const dt of [0,-2,2,-4,4,-6,6]) {
      const pt = way.at(distance+dt,side*4.2);
      const { x,z,angle } = pt;
      if (!clear(x,z)) continue;
      const y = heightAt(x,z);
      const ends = [-.8,.8].map(d => way.at(distance+dt+d,side*4.2));
      if (!ends.every(p => clear(p.x,p.z) && Math.abs(heightAt(p.x,p.z)-y) < .075)) continue;
      seats.push(model.clone().rotateY(angle-side*Math.PI/2).translate(x,y,z));
      break;
    }
  }
  if (seats.length) {
    setPiece(scene, mergeGeometries(seats), material, "道ばたのベンチ", 0,0,0,0);
    seats.forEach(g => g.dispose());
  }
}

// 圃場沿いの支柱。柵の上下を端点ごとの地面に合わせる。
function addFence(scene, model, material, way, heightAt) {
  const pieces = [];
  let prev;
  for (let d = 3; d <= 88; d += 4.2) {
    const { x,z,angle } = way.at(d,-8.8);
    const y = heightAt(x,z);
    pieces.push(model.clone().rotateY(angle+Math.PI/2).translate(x,y,z));
    if (prev) {
      const width = Math.hypot(x-prev.x,z-prev.z);
      for (const elevation of [.37,.74,1.124]) {
        const rod = new THREE.BoxGeometry(width,.024,.024).toNonIndexed();
        const pos = rod.attributes.position;
        const colors = new Uint16Array(pos.count*4);
        for (let i=0; i<pos.count; i++) {
          pos.setY(i, pos.getY(i) + pos.getX(i)*(y-prev.y)/width);
          colors.set([6000,7200,5400,65535],i*4);
        }
        rod.setAttribute("color",new THREE.Uint16BufferAttribute(colors,4,true));
        rod.deleteAttribute("uv");
        rod.rotateY(Math.atan2(prev.z-z,x-prev.x));
        rod.translate((x+prev.x)/2,(y+prev.y)/2+elevation,(z+prev.z)/2);
        pieces.push(rod);
      }
    }
    prev = { x,y,z };
  }
  setPiece(scene, mergeGeometries(pieces), material, "圃場の柵", 0,0,0,0);
  pieces.forEach(g => g.dispose());
}

export function placeLandmarks({ scene, models, toXZ, heightAt, material, tower, barn, hasGate, clear, seats = [] }) {
  const way = alongWalk(planeWalk, toXZ);
  if (barn?.gable && models?.barnFrame) {
    const {dx,dz} = barn.gable;
    setPiece(scene,models.barnFrame,material,barn.name,barn.cx,barn.top,barn.cz,Math.atan2(-dz,dx));
  }
  if (models?.stoneSeat) {
    const pieces = [];
    for (const [[x,z],[u,v]] of seats) {
      const midX = (x+u)/2, midZ = (z+v)/2;
      const y = (heightAt(x,z) + heightAt(u,v))*.5;
      const g = models.stoneSeat.clone().scale(Math.hypot(u-x,v-z)/2.4,1,1);
      pieces.push(g.rotateY(Math.atan2(z-v,u-x)).translate(midX,y,midZ));
    }
    if (pieces.length) {
      setPiece(scene,mergeGeometries(pieces),material,"野外礼拝堂の腰掛け",0,0,0,0);
      pieces.forEach(g => g.dispose());
    }
  }
  if (tower && models) {
    const {cx,cz,top} = tower;
    const angle = Math.atan2(-.605,-.796);
    towerLight(models.hopeTower);
    setPiece(scene, models.hopeTower, material, "希望の塔", cx, top-24.5, cz, angle);
  }
  if (hasGate) {
    const { x,z,angle } = way.at(0);
    const y = heightAt(x,z);
    if (models) {
      setPiece(scene, models.narrowGate, material, "狭き門", x,y,z,angle);
      addSeats(scene,models.bench,material,way,heightAt,clear);
      addFence(scene,models.fence,material,way,heightAt);
    } else {
      const stone = new THREE.MeshLambertMaterial({ color:0xcccac0 });
      setPiece(scene, new THREE.BoxGeometry(6.32,.36,1.63), stone, "狭き門", x,y+8.95,z,angle);
    }
  }
}
