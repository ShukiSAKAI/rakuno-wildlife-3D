import * as THREE from 'three';

// 季節ごとの積雪・降雪中の上積み・吹きだまりの深さは、手元の見た目の目安。
// 地形の高さ、人物の位置や歩ける範囲は書き換えない。
const bound = n => Math.max(0, Math.min(1, n));
const ease = n => bound(n) ** 2 * (3 - 2 * bound(n));
// 舗装の端をまたぐ最初の一段は、頂点間の斜面も含めて元の形を残す。
const toe = [.00, .00, .265, .32, .32, .22, .00];
const spread = [0, 0, .09, .13, .23, .40, .60];
const atTree = [0, .08, .18, .20, .11, 0];
const crown = [[.64,.74,.86], [.72,.81,.91], [.94,1,1.02], [1,.99,1],
               [.90,.95,1], [.80,.88,.96], [.77,.87,.98]];

export function snowLevel(s, storm) {
  const active = !s.shallowSnow;
  const cover = active ? ease((s.snow - .018) / .95) : 0;
  const fresh = cover * bound(storm);
  return {
    active, cover, fresh,
    depth: cover * .51 + fresh * .49,
    visible: active ? cover > .003 : s.season === 'winter',
  };
}

// 既存の裾と交差点の切れ目を動かさず、上端だけを変形させる。
// 路肩の奥は、同じ道路の中心から外側に向かって少し広げる。
function measureBank(mesh, heightAt, nearRoad, insideBuilding) {
  const geo = mesh.geometry;
  const { position } = geo.attributes;
  const { rings, sides, span } = mesh.userData.nightSnow;
  if (span !== toe.length || (position.count - rings) % span || rings % (sides * atTree.length))
    throw Error('並木の積雪の断面を確認してください');
  const target = new Float32Array(position.count * 3);
  const bases = new Float32Array(position.count * 2);
  const tint = new Uint8Array(position.count * 3);
  for (let i = 0; i < position.count; ++i) {
    const x = position.getX(i), z = position.getZ(i), old = position.getY(i);
    const base = heightAt(x,z);
    const ring = i < rings;
    const k = ring ? Math.floor(i/sides) % atTree.length : (i - rings) % span;
    const start = i - k;
    let px = x, pz = z, gain, tone;
    if (ring) {
      // 根元に暗いくぼみを少し残し、もとの風下側に長い形を保つ。
      const height = old - base;
      gain = atTree[k] * (.63 + bound(height * 5) * .64);
      tone = crown[[0,1,2,3,4,6][k]];
    } else {
      const dx = position.getX(start+span-1) - position.getX(start);
      const dz = position.getZ(start+span-1) - position.getZ(start);
      const width = Math.hypot(dx,dz) || 1;
      const x1 = x + dx * spread[k] / width, z1 = z + dz * spread[k] / width;
      if (!nearRoad(x1,z1,.34) && !insideBuilding(x1,z1)) { px = x1; pz = z1; }
      const ridge = position.getY(start+3) - heightAt(position.getX(start+3),position.getZ(start+3)) - .014;
      // 枝道の端で元の雪が低くなる場所には、高い雪山を作らない。
      const scallop = .90 + .13 * Math.sin(.48*x + .12*z) + .075*Math.sin(1.87*z - .47*x);
      gain = toe[k] * ease(ridge / .36) * scallop;
      tone = crown[k];
    }
    const high = Math.min(.88, old-base + gain);
    const ground = heightAt(px,pz);
    target.set([px,ground+high,pz],3*i);
    bases.set([base,ground],2*i);
    for (let ch=0; ch<3; ++ch) tint[3*i+ch] = Math.round(255 * bound(tone[ch]));
  }
  const targetPosition = new THREE.BufferAttribute(target,3);
  // 厚くしたときの面の傾きも一度だけ用意し、夜と昼で同じ形に光が当たるようにする。
  const highGeo = new THREE.BufferGeometry();
  highGeo.setIndex(geo.index);
  highGeo.setAttribute('position', targetPosition);
  highGeo.computeVertexNormals();
  geo.setAttribute('packTop',targetPosition);
  geo.setAttribute('packSlope',new THREE.Int16BufferAttribute(
    Int16Array.from(highGeo.attributes.normal.array,n=>Math.round(n*32767)),3,true));
  geo.setAttribute('packBase',new THREE.BufferAttribute(bases,2));
  geo.setAttribute('packTint',new THREE.BufferAttribute(tint,3,true));
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += 1.2;
}

function coat(material,label,edit) {
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-snowpack-' + label;
  material.onBeforeCompile = function(shader,renderer) {
    previous.call(this,shader,renderer);
    edit(shader);
  };
  material.needsUpdate = true;
}

// 追加の雪は人物と足元の小動物の近くでなだらかに下げる。
// 岩や建物などの物理的な障害物、写真の目印、元の地形は対象にしない。
const bankDecl = `
uniform vec4 packSnow;
uniform vec2 packFeet[5];
attribute vec3 packTop, packSlope, packTint;
attribute vec2 packBase;
`;
const normal = `
#include <beginnormal_vertex>
float packSpace = 1.;
if(packSnow.w>.5){
  float closest = 8.;
  for (int k=0; k<5; ++k) {
    vec2 delta = position.xz - packFeet[k];
    closest = min(closest, dot(delta,delta));
  }
  packSpace = smoothstep(.22,2.65,closest);
}
float packAmount = packSnow.z*packSpace;
objectNormal = normalize(mix(objectNormal,packSlope,packAmount));
`;
const bankShape = `
#include <begin_vertex>
if(packSnow.w>.5){
  float base = mix(packBase.x,packBase.y,packAmount);
  transformed = mix(position,packTop,packAmount);
  transformed.y = mix(base,transformed.y,packSnow.x*mix(.065,1.,packSpace));
  #ifdef USE_COLOR_ALPHA
    vColor.rgb = mix(vColor.rgb, packTint, .86*packAmount);
    vColor.a *= min(1.,packSnow.x*1.42)*mix(.21,1.,packSpace);
  #endif
}
`;

// 圧雪の中央と轍には青みを残す。斜めに吹き込んだ新雪を道の端から少しずつ重ねる。
// 夜の明かりや影、霧を描く前の色だけを変える。
const roadColor = `
if (packSnow.x>.001 && vFinish<3.5) {
  vec2 packAcross = vec2(-packWind.y, packWind.x);
  vec2 packXY = vec2(dot(vEarth.xz,packWind),dot(vEarth.xz,packAcross));
  vec2 packBroad = texture2D(uRipple,packXY*vec2(.012,.029)).rg;
  vec2 packWave = texture2D(uRipple,packXY*vec2(.064,.19)).rg;
  float packSweep = dot(packBroad-.5,vec2(.66,.34));
  float packSide = abs(vMapUv.x-.5);
  #ifdef SIDE_PATH
    packSide=mix(.10,.19,packBroad.y);
  #endif
  float packEdge = smoothstep(.12,.45,packSide+.12*packSweep+.035*(packWave.x-.5));
  float packMark = 1.-smoothstep(.024,.068,abs(packSide-.17+.032*packSweep));
  float packBlend = (.18+.48*packEdge)*packSnow.x + packSnow.y*(.23+.25*packSweep+.1*packWave.y);
  #ifdef N4_PLOUGHED
    float packDark = max(max(pavement,drain),max(.92*thaw,.58*polish));
    float packDusting = mix(.18,.024,packDark)+.29*packSnow.y;
    packBlend *= mix(1.,packDusting,roadFade);
  #endif
  vec3 packSnowTint = mix(vec3(.69,.764,.84),vec3(.95,.968,.985),packEdge);
  packSnowTint *= .97 + .145*packSweep + .097*(packWave.x-.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, packSnowTint, clamp(packBlend*(1.-.78*packMark),0.,.91));
  #if defined(MAIN_ROAD) && !defined(N4_PLOUGHED)
    float packJoin=texture2D(uJunctionMap,(vEarth.xz-uShadeBounds.xy)*uShadeBounds.zw).r;
    packJoin=smoothstep(.03,.93,packJoin+.15*(packWave.y-.5));
    if(uRoadSnow && packJoin>.002){
      vec2 packgrain=texture2D(uRipple,vEarth.xz*.55).rg-.5;
      vec3 packsnow=mix(vec3(.52,.59,.67),vec3(.71,.782,.855),packBroad.g);
      packsnow*=.98+.22*packgrain.x+.16*packgrain.y+.18*(packWave.g-.5);
      // 講堂の反対側。枝道の端では周囲の雪に、合流部では通りの圧雪に合わせる。
      vec3 fork=packHallFork*vec3(vEarth.xz,1.);
      if(fork.x>0. && fork.x<6.8 && abs(fork.y)<1.63){
        float shoulder=smoothstep(.72,1.48,abs(fork.y)+.09*packgrain.y);
        float lip=fork.z+.12*(packWave.y-.5);
        float meet=1.-smoothstep(2.50,4.38,lip);
        float feather=max(shoulder,meet)*(1.-smoothstep(4.45,6.8,fork.x));
        vec3 rim=mix(vec3(.791,.852,.922),vec3(.748,.812,.890),smoothstep(2.34,2.93,lip));
        rim*=1.+.075*packgrain.x+.047*packgrain.y+.068*(packWave.g-.5);
        packsnow=mix(packsnow,rim,feather);
      }
      packsnow=mix(packsnow,packSnowTint,clamp(.46*packSnow.y,0.,.62));
      diffuseColor.rgb=mix(diffuseColor.rgb,packsnow,packJoin);
    }
  #endif
}
`;
const groundColor = `
if(packSnow.x>.001){
  vec2 packAlong = vec2(dot(vEarth.xz,packWind),dot(vEarth.xz,vec2(-packWind.y,packWind.x)));
  vec2 packBroad = texture2D(uRipple,packAlong*vec2(.006,.015)).rg;
  vec2 packWave = texture2D(uRipple,packAlong*vec2(.023,.079)).rg;
  float packLight = smoothstep(.30,.74,.64*packBroad.y+.36*packWave.x);
  vec3 packTone = mix(vec3(.69,.776,.89),vec3(.965,.983,.994),packLight);
  diffuseColor.rgb = mix(diffuseColor.rgb,packTone,(.23*packSnow.x+.38*packSnow.y));
}
`;

export function addSnowpack({scene, groundMesh, roadMesh, pathMesh, heightAt, nearRoad, insideBuilding, player, wildlife}) {
  const bank = scene.getObjectByName('avenue:snow');
  const snow = {value:new THREE.Vector4(0,0,0,0)};
  const wind = {value:new THREE.Vector2(1,0)};
  const feet = Array.from({length:5},()=>new THREE.Vector2(-1e5,-1e5));
  const distances = new Float32Array(5);
  if (bank?.userData.nightSnow) {
    measureBank(bank,heightAt,nearRoad,insideBuilding);
    coat(bank.material,'bank',shader=>{
      shader.uniforms.packSnow = snow;
      shader.uniforms.packFeet = {value:feet};
      shader.vertexShader = bankDecl + shader.vertexShader
        .replace('#include <beginnormal_vertex>',normal)
        .replace('#include <begin_vertex>',bankShape);
    });
  }
  for (const [mesh,key] of [[groundMesh,'ground'],[roadMesh,'road'],[pathMesh,'path']]) {
    coat(mesh.material,key,shader=>{
      shader.uniforms.packSnow = snow;
      shader.uniforms.packWind = wind;
      const mainRoad = key === 'road' && roadMesh.userData.hallFork && shader.uniforms.uJunctionMap;
      if (mainRoad) shader.uniforms.packHallFork = {value:roadMesh.userData.hallFork};
      const branch=mainRoad?'#define MAIN_ROAD 1\nuniform sampler2D uJunctionMap; uniform mat3 packHallFork;\n':(key==='path'?'#define SIDE_PATH 1\n':'');
      shader.fragmentShader = branch + 'uniform vec4 packSnow;\nuniform vec2 packWind;\n'+
        shader.fragmentShader.replace('#include <alphahash_fragment>',
          '#include <alphahash_fragment>\n'+ (key === 'ground' ? groundColor : roadColor));
    });
  }
  function shelter() {
    const {x,z} = player;
    if (player.y-heightAt(x,z) > 2.55) feet[0].set(-1e5,-1e5);
    else feet[0].set(x,z);
    distances.fill(28*28);
    for (let i=1;i<5;i++) feet[i].set(-1e5,-1e5);
    for (const a of wildlife.list) {
      if (!a.mesh?.visible) continue;
      const r = (a.x-x)**2 + (a.z-z)**2;
      if (!(r<distances[4]) || a.mesh.position.y-heightAt(a.x,a.z)>1.1) continue;
      let i=4;
      while (i>1 && r<distances[i-1]) {
        feet[i].copy(feet[i-1]);
        distances[i] = distances[i-1]; --i;
      }
      feet[i].set(a.x,a.z);
      distances[i] = r;
    }
  }
  return function update(s,storm,x,z) {
    const level = snowLevel(s,storm);
    if (bank) bank.visible = level.visible;
    snow.value.set(level.cover,level.fresh,level.depth,+level.active);
    wind.value.set(x,z);
    if (level.active && level.visible) shelter();

  };
}
