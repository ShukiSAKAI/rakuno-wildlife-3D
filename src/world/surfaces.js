import * as THREE from "three";
import { enhanceGround } from "./ground.js";
import { sampleTerrain } from "./terrain.js";
import { roadSurface, ROAD_W } from "./road-surface.js";
import { createSports } from "./sports.js";
import { makeGroundMicro, makeRoadTex } from "./ground-textures.js";
import { createMapPainter } from "./map-paint.js";

export function createSurfaces({ terrain, scene, renderer, toXZ, land, osm, landLook, small = false }) {
  const { x0: gx0, z0: gz0, x1: gx1, z1: gz1, nx: SEG_X, nz: SEG_Z, heightAt: surfaceAt } = terrain;
  const groundGeo = new THREE.PlaneGeometry(gx1 - gx0, gz1 - gz0, SEG_X, SEG_Z);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.translate((gx0 + gx1) / 2, 0, (gz0 + gz1) / 2);
  const gp = groundGeo.attributes.position;
  const groundUv1 = new Float32Array(gp.count * 2);
  for (let i = 0; i < gp.count; i++) {
    const gx = gp.getX(i), gz = gp.getZ(i);
    gp.setY(i, terrain.heights[i]);
    // 第2UVチャネル(uv1): 7.5mごとにタイルする地面の細かな質感（草地・土・雪面）用
    groundUv1[i * 2] = gx / 7.5;
    groundUv1[i * 2 + 1] = gz / 7.5;
  }
  groundGeo.setAttribute("uv1", new THREE.BufferAttribute(groundUv1, 2));
  groundGeo.computeVertexNormals();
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
  function setCrop(season) {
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

  function buildRoadRibbons(paved) {
    const { positions, uvs, indices } = roadSurface(terrain, osm.roads, ROAD_W, toXZ, paved);
    // 分割線を挟んでも明るさが連続するよう、地面と同じ向きの法線を使う。
    const normals = new Float32Array(positions.length);
    for (let i = 0; i < positions.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        normals[i + k] = sampleTerrain(terrain, positions[i], positions[i + 2], groundGeo.attributes.normal.array, 3, k);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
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
  const pathMesh = new THREE.Mesh(buildRoadRibbons(false), pathMat);
  for (const m of [roadMesh, pathMesh]) {
    m.userData.shadowSet = true;
    m.castShadow = false;
    m.receiveShadow = true;
    scene.add(m);
  }

  function setSeason(season) {
    const winter = season === "winter";
    setCrop(season);
    groundWinter.value = winter;
    fields.setWinter(winter);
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
  return { groundGeo, groundTex, groundWinter, groundMesh, roadMesh, pathMesh, drawMapCanvas, setSeason,
    pitches: fields.surfaces,
    setFlatCrops(flat) { crops.z = flat ? 1 : 0; },
  };
}
