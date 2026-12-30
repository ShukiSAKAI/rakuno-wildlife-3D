import * as THREE from "three";
import { enhanceGround } from "./ground.js";
import { sampleTerrain, terrainNormals } from "./terrain.js";
import { roadSurface, ROAD_W, junctions } from "./road-surface.js";
import { createSports } from "./sports.js";
import { makeGroundMicro, makeRoadTex } from "./ground-textures.js";
import { createMapPainter } from "./map-paint.js";

// 傾斜を保つため頂点の間隔は約5m。平面を生成・回転・平行移動してから
// 作り直す代わりに、必要な数だけ直接確保して、同じ対角線で面を張る。
function makeTerrainGeometry({ x0, z0, nx, nz, dx, dz, heights }) {
  const row = nx + 1, count = heights.length;
  const positions = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2), micro = new Float32Array(count * 2);
  const indices = new Uint32Array(nx * nz * 6);
  let n = 0;
  for (let j = 0, i = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    for (let k = 0; k <= nx; k++, i++) {
      const x = x0 + k * dx;
      positions[i * 3] = x;
      positions[i * 3 + 1] = heights[i];
      positions[i * 3 + 2] = z;
      uv[i * 2] = k / nx;
      uv[i * 2 + 1] = 1 - j / nz;
      micro[i * 2] = x / 7.5;
      micro[i * 2 + 1] = z / 7.5;
      if (j === nz || k === nx) continue;
      indices[n++] = i;
      indices[n++] = i + row;
      indices[n++] = i + 1;
      indices[n++] = i + row;
      indices[n++] = i + row + 1;
      indices[n++] = i + 1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.parameters = { widthSegments: nx, heightSegments: nz };
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("uv1", new THREE.BufferAttribute(micro, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.setAttribute("normal", new THREE.BufferAttribute(terrainNormals({ heights, dx, dz, nx, nz }), 3));
  return geo;
}

export function createSurfaces({ terrain, scene, renderer, toXZ, land, osm, landLook, small = false }) {
  const { heightAt: surfaceAt } = terrain;
  const groundGeo = makeTerrainGeometry(terrain);
  const drawMapCanvas = createMapPainter({ terrain, toXZ, land, osm });
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  // ここに載せるのは広い色面だけ。細かな畝や道、芝の質感は手前で別に描く。
  const groundSize = small ? 2048 : 3072;
  const groundTex = new THREE.CanvasTexture(drawMapCanvas(groundSize, { season: landLook(), surface: true }).canvas);
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.anisotropy = maxAniso;

  const groundMicro = { normal: makeGroundMicro(false, maxAniso), winter: makeGroundMicro(true, maxAniso) };
  const initWinter = landLook() === "winter";
  const groundMat = new THREE.MeshLambertMaterial({
    map: groundTex,
    aoMap: (initWinter ? groundMicro.winter : groundMicro.normal).ao,
    aoMapIntensity: initWinter ? 0.34 : 0.44,
    bumpMap: (initWinter ? groundMicro.winter : groundMicro.normal).bump,
    bumpScale: initWinter ? 0.045 : 0.06,
  });
  const crops = new THREE.Vector3();
  const mainTrail=osm.roads[143], sideTrail=osm.roads[157];
  const fork=sideTrail?.pts[0];
  const meeting=mainTrail?.pts.findIndex(p=>fork && p[0]===fork[0] && p[1]===fork[1])??-1;
  const isWoodJunction=mainTrail?.kind==="path" && mainTrail.surface==="unpaved" &&
    sideTrail?.kind==="path" && !sideTrail.surface && (mainTrail.width??2.2)===2.2 &&
    (sideTrail.width??2.2)===2.2 && meeting>0 && mainTrail.pts[meeting+1] && sideTrail.pts[1];
  const woodlandTrail={
    summer:{value:false}, join:{value:new THREE.Vector4()}, arms:{value:new THREE.Vector4()},
    floor:{value:groundTex}, uv:{value:new THREE.Vector4(terrain.x0,terrain.z1,
      1/(terrain.x1-terrain.x0),1/(terrain.z0-terrain.z1))},
  };
  if(isWoodJunction){
    const [x,z]=toXZ(...fork);
    const axis=p=>{const [a,b]=toXZ(...p), d=Math.hypot(a-x,b-z)||1;return [(a-x)/d,(b-z)/d];};
    woodlandTrail.join.value.set(x,z,...axis(mainTrail.pts[meeting-1]));
    woodlandTrail.arms.value.set(...axis(mainTrail.pts[meeting+1]),...axis(sideTrail.pts[1]));
  }
  function setCrop(season) {
    woodlandTrail.summer.value = !!isWoodJunction && season==="summer";
    crops.x = season === "summer" ? 1 : season === "spring" ? .51 : 0;
    crops.y = season === "summer" ? 1 : season === "autumn" ? -1 : 0;
  }
  setCrop(landLook());
  const groundWinter = enhanceGround(groundMat, maxAniso, initWinter, land.polys, toXZ, terrain, crops);
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.userData.shadowSet = true;
  groundMesh.castShadow = false;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);
  const fields = createSports({ scene, terrain: groundGeo, toXZ, surfaceAt });
  fields.setWinter(initWinter);

  let birchCorners, snowy = true;
  function setBirchCorners(winter) {
    if (snowy === winter || !birchCorners?.length) return;
    const uv = roadMesh.geometry.attributes.uv;
    // 道路全体の座標を送り直さず、入口周りの近接した範囲ごとに更新する。
    let first=birchCorners[0][0], last=first;
    for (const [j,x,y,u,v] of birchCorners) {
      if (j-last>32) {
        uv.addUpdateRange(2*first,2*(last-first+1));
        first=j;
      }
      uv.setXY(j,winter?x:u,winter?y:v);
      last=j;
    }
    uv.addUpdateRange(2*first,2*(last-first+1));
    uv.needsUpdate = true;
    snowy = winter;
  }
  function buildRoadRibbons(paved, marking = false) {
    const { positions, uvs, indices, snow, finishes, corners } = roadSurface(terrain, osm.roads, ROAD_W, toXZ, paved,
      marking, osm.buildings, osm.waterways, pts=>THREE.ShapeUtils.triangulateShape(pts.map(([x,z])=>new THREE.Vector2(x,z)),[]));
    // 分割線を挟んでも明るさが連続するよう、地面と同じ向きの法線を使う。
    if (corners.length) birchCorners = corners;
    const normals = new Float32Array(positions.length);
    for (let i = 0; i < positions.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        normals[i + k] = sampleTerrain(terrain, positions[i], positions[i + 2], groundGeo.attributes.normal.array, 3, k);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    if (snow) geo.setAttribute("packedSnow", new THREE.Uint8BufferAttribute(snow,1,true));
    if (finishes) geo.setAttribute("roadFinish", new THREE.Uint8BufferAttribute(finishes,1));
    geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  }

  const roadTextures = {
    paved: { normal: makeRoadTex("paved", false, maxAniso), winter: makeRoadTex("paved", true, maxAniso) },
    path: { normal: makeRoadTex("path", false, maxAniso), winter: makeRoadTex("path", true, maxAniso) },
  };
  const roadMat = new THREE.MeshLambertMaterial({
    map: initWinter ? roadTextures.paved.winter : roadTextures.paved.normal,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const pathMat = new THREE.MeshLambertMaterial({
    map: initWinter ? roadTextures.path.winter : roadTextures.path.normal,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const roadMesh = new THREE.Mesh(buildRoadRibbons(true), roadMat);
  setBirchCorners(initWinter);
  function hallFork(T,roads,toXZ){
    const main=roads[103],spur=roads[149],start=spur?.pts[0]
    const i=main?.pts.findIndex(p=>start&&p[0]===start[0]&&p[1]===start[1])??-1
    const m=new T.Matrix3().multiplyScalar(0)
    if(i<1||!main.pts[i+1]||!spur?.pts[1]||main.kind!=='service'||spur.kind!=='service'||
       (main.width??4.5)!==4.5||spur.width!==3.1)return m
    const [x,z]=toXZ(...start)
    function axis(from,to){
      const [a,b]=toXZ(...from),[c,d]=toXZ(...to),len=Math.hypot(c-a,d-b)||1
      return [(c-a)/len,(d-b)/len]
    }
    const [u,v]=axis(start,spur.pts[1]),[a,b]=axis(main.pts[i+1],main.pts[i-1])
    const sign=u*b-v*a>0?1:-1
    return m.set(u,v,-u*x-v*z, -v,u,v*x-u*z, sign*b,-sign*a,sign*(a*z-b*x))
  }
  roadMesh.userData.hallFork=hallFork(THREE,osm.roads,toXZ);
  const pathMesh = new THREE.Mesh(buildRoadRibbons(false), pathMat);
  const ink = document.createElement("canvas");
  ink.width = ink.height = 64;
  const g = ink.getContext("2d");
  g.fillStyle = "#ebe8da";
  g.fillRect(0, 16, 64, 32);
  const stripes = new THREE.CanvasTexture(ink);
  stripes.wrapT = THREE.RepeatWrapping;
  stripes.colorSpace = THREE.SRGBColorSpace;
  stripes.anisotropy = maxAniso;
  const crossings = new THREE.Mesh(buildRoadRibbons(true, true), new THREE.MeshLambertMaterial({
    map: stripes, alphaTest: .55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }));
  crossings.name = "横断歩道と車線";
  crossings.visible = !initWinter;
  for (const m of [roadMesh, pathMesh, crossings]) {
    m.userData.shadowSet = true;
    m.castShadow = false;
    m.receiveShadow = true;
    scene.add(m);
  }

  function setSeason(season) {
    const winter = season === "winter";
    setCrop(season);
    groundWinter.value = winter;
    crossings.visible = !winter;
    fields.setWinter(winter);
    setBirchCorners(winter);
    drawMapCanvas(groundSize, { season, surface: true, canvas: groundTex.image });
    groundTex.needsUpdate = true;
    const micro = winter ? groundMicro.winter : groundMicro.normal;
    groundMat.aoMap = micro.ao;
    groundMat.aoMapIntensity = winter ? 0.34 : 0.44;
    groundMat.bumpMap = micro.bump;
    groundMat.bumpScale = winter ? 0.045 : 0.06;
    roadMat.map = winter ? roadTextures.paved.winter : roadTextures.paved.normal;
    pathMat.map = winter ? roadTextures.path.winter : roadTextures.path.normal;
  }
  return { woodlandTrail, groundGeo, groundTex, groundWinter, groundMesh, roadMesh, pathMesh, crossings, drawMapCanvas, setSeason,
    pitches: fields.surfaces, crossingPoints:()=>junctions(osm.roads,ROAD_W,toXZ).values(),
    setFlatCrops(flat) { crops.z = flat ? 1 : 0; },
  };
}
