import * as THREE from "three";
import {sectionSurvey} from "./kit.js";
import {serviceHeight} from "./service.js";
import {roofHeight as normalRoof} from "../farm-roof.js";
import {pointInPoly} from "../building-space.js";
import {campusHalls} from "../campus-halls.js";
import build_bridge from "./bridge.js";
import build_central from "./central.js";
import build_hall from "./hall.js";
import build_wings from "./wings.js";
import build_service from "./service.js";
import build_garden from "./garden.js";
import build_grove from "./grove.js";
import build_bronze from "./bronze.js";
import build_snowroad from "./snowroad.js";
import build_detail from "./detail.js";
import build_furniture from "./furniture.js";
import build_rail from "./rail.js";
import build_grounds from "./grounds.js";
import build_canopy from "./canopy.js";
import build_sapling from "./sapling.js";
import build_courttrees from "./courttrees.js";
import build_distance from "./distance.js";
import build_entrywalls from "./entrywalls.js";
import build_gate from "./gate.js";
import build_barn from "./barn.js";
import build_orange from "./orange.js";
import build_parking from "./parking.js";
import build_east from "./east.js";
import build_hope from "./hope.js";
import build_link from "./link.js";
import build_north from "./north.js";
import build_birch from "./birch.js";
import build_pond from "./pond.js";
import build_forest from "./forest.js";
import build_edge from "./edge.js";
import build_ranch from "./ranch.js";
import build_paths from "./paths.js";

const builders=[
  build_bridge,
  build_central,
  build_hall,
  build_wings,
  build_service,
  build_garden,
  build_grove,
  build_bronze,
  build_snowroad,
  build_detail,
  build_furniture,
  build_rail,
  build_grounds,
  build_canopy,
  build_sapling,
  build_courttrees,
  build_distance,
  build_entrywalls,
  build_gate,
  build_barn,
  build_orange,
  build_parking,
  build_east,
  build_hope,
  build_link,
  build_north,
  build_birch,
  build_pond,
  build_forest,
  build_edge,
  build_ranch,
  build_paths
];

// 建物の輪郭・分類は、標高を調整する前の地形から求める。
const walls = new Set([737,1397,1398,1401,1402,704,1349,582,1348,1346,1391,741,2,1356,1359,1393,1372,1373,1374,1375,13,1365,1376,1380,4,1363,1386,1388,16,1342,1344,1362,1347,688,689,690,691,692,1335,1379,1383,1387,1404,1408,1410,1674,715,1360,1361,1350,1351,1666,1671,1672,1673]);
const omittedSites = new Set(["centralRoof","memorialHall","studentCenter"]);
const reverseOnPaper = new Set([1397,1401,1346,1348,581,1345]);
const serviceParts = new Set([2,1356,1359,1393,741]);

export function campusLayout(osm, toXZ, heightAt, models, grading) {
  const survey = !!grading;
  // 地図から組み立て直す三棟では、元の立体ファイルを読み込めなくても位置と床を作れる。
  const known = survey ? {...models,centralRoof:true,memorialHall:true,studentCenter:true} : models;
  const halls = campusHalls(osm.buildings,toXZ,grading?.heightAt ?? heightAt,known,{survey});
  const sites = grading?.sites ?? halls.sites;
  const service = sites.find(s=>s.model==="studentCenter");
  const parts = new Map(), serviceIndex = new WeakMap();
  function register(index, b, pts, shape) {
    if (!survey || !shape.fp.campus) return false;
    parts.set(index,{b,pts,...shape,area:halls.areas.get(b)});
    if (reverseOnPaper.has(index)) shape.fp.paperReverse=true;
    if (serviceParts.has(index)) serviceIndex.set(shape.fp,index);
    return walls.has(index);
  }
  function roofHeight(fp,x,z) {
    const id=serviceIndex.get(fp);
    return (id === undefined ? null : serviceHeight(service,id,x,z)) ?? normalRoof(fp,x,z);
  }
  return {halls,sites,parts,register,roofHeight,
    existing:survey ? halls.sites.filter(s=>!omittedSites.has(s.model)) : halls.sites};
}

function createDecks(inside){
  const rings=[]
  function paving(pts){
    if(!Array.isArray(pts)||pts.length<3||pts.some(p=>!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])))throw Error('軒下の端点が不明')
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
    const poly=pts.map(([x,z])=>{
      x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)
      return [x,z]
    })
    if(x1===x0||z0===z1||x1-x0>95||z1-z0>95)throw Error('軒下の範囲')
    rings.push({x0:x0-.15,z0:z0-.15,x1:x1+.15,z1:z1+.15,poly})
  }
  // 草の幅で床からはみ出す所にも対処。芝の色や周辺の判定はそのまま。
  function underDeck(x,z){
    for(const r of rings) {
      if(x<r.x0||x>r.x1||z<r.z0||z>r.z1)continue
      if(inside(x,z,r.poly))return true
      for(let i=0,n=r.poly.length,j=n-1;i<n;j=i++){
        const a=r.poly[j],b=r.poly[i],dx=b[0]-a[0],dz=b[1]-a[1],sx=x-a[0],sz=z-a[1]
        const t=Math.max(0,Math.min(1,(dx*sx+dz*sz)/(dx*dx+dz*dz||1)))
        if((dx*t-sx)**2+(dz*t-sz)**2<.0225)return true
      }
    }
    return false
  }
  return {paving,underDeck,rings}
}

export function addCampusScenery(input,layout) {
  const decks=createDecks(pointInPoly);
  const survey=layout.parts.size ? sectionSurvey({...input,sites:layout.sites,parts:layout.parts,paving:decks.paving},builders) : null;
  return {decks,survey};
}

export function prepareRoofs(architecture){
  const roofScreens = new WeakSet();
  const roofEye={value:new THREE.Vector4()}, roofPoint=new THREE.Vector3();
  for(const mat of [architecture.walls,architecture.landmarks]){
    const old=mat.onBeforeCompile;
    const key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-ordinary-roof-1';
    mat.onBeforeCompile=function(shader,renderer){
      old.call(this,shader,renderer);
      const va='#include <project_vertex>',fa='#include <clipping_planes_fragment>';
      if(!shader.vertexShader.includes(va)||!shader.fragmentShader.includes(fa))throw Error('建物と人物の重なりを確認');
      shader.uniforms.n4RoofEye=roofEye;
      shader.vertexShader='varying vec3 n4Face;\n'+shader.vertexShader.replace(va,va+'\nn4Face=mvPosition.xyz;\n');
      shader.fragmentShader='varying vec3 n4Face;\nuniform vec4 n4RoofEye;\n'+shader.fragmentShader.replace(fa,fa+[
        '',
        'if(n4RoofEye.w>0. && n4Face.z>n4RoofEye.z+.16){',
        '  vec2 gap=n4Face.xy*(n4RoofEye.z/n4Face.z)-n4RoofEye.xy;',
        '  float visibility=smoothstep(.63,1.33,length(gap*vec2(1.,.69)));',
        '  float pick=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));',
        '  if(pick<n4RoofEye.w*(1.-visibility))discard;',
        '}',''
      ].join('\n'));
    };
  }

  return {roofScreens,roofEye,roofPoint};
}
