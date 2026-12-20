import * as THREE from "three";
import { terrainFaces } from "./road-surface.js";
import { sampleTerrain } from "./terrain-sample.js";

// 地面の三角形ごとに区画の輪郭を切り出す。舗装の縁から芝生までを
// 大きな画像に描かずに済むので、小さな模様用の画像でも縁が波打たない。
function outline(terrain, pts, uvAt) {
  const { widthSegments:nx, heightSegments:nz } = terrain.parameters;
  const { position, normal } = terrain.attributes;
  const x0=position.getX(0), z0=position.getZ(0);
  const dx=(position.getX(nx)-x0)/nx, dz=(position.getZ(nz*(nx+1))-z0)/nz;
  const grid={x0,z0,dx,dz,nx,nz};
  const pos=[], normals=[], uv=[], indices=[];
  const local=pts.map(([x,z])=>[(x-x0)/dx,(z-z0)/dz,0,0]);
  const vertex = p => {
    if (p[4]!==undefined) return p[4];
    const x=x0+p[0]*dx, z=z0+p[1]*dz;
    p[4]=pos.length/3;
    pos.push(x,sampleTerrain(grid,x,z,position.array,3,1),z);
    for (let k=0;k<3;k++) normals.push(sampleTerrain(grid,x,z,normal.array,3,k));
    uv.push(...uvAt(x,z));
    return p[4];
  };
  const face = poly => {
    for (let i=2; i<poly.length; i++) {
      const a=poly[0], b=poly[i-1], c=poly[i];
      const cross=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
      if (Math.abs(cross)<1e-9) continue;
      if (cross>0) indices.push(vertex(a),vertex(b),vertex(c));
      else indices.push(vertex(a),vertex(c),vertex(b));
    }
  };
  // へこみのある区画は先に三角形に分ける。長方形や凸多角形はそのまま格子に沿って分割。
  let left=false, right=false;
  for (let i=0;i<local.length;i++) {
    const a=local[i],b=local[(i+1)%local.length],c=local[(i+2)%local.length];
    const turn=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
    if (turn>1e-9) right=true;
    if (turn< -1e-9) left=true;
  }
  if (left && right) {
    const polygon=local.map(([x,z])=>new THREE.Vector2(x,z));
    for (const tri of THREE.ShapeUtils.triangulateShape(polygon,[]))
      terrainFaces(tri.map(i=>local[i]),nx,nz,face);
  } else terrainFaces(local,nx,nz,face);

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

export function paintSurface(terrain, pts, fill, paint, name, maxSize = 1024) {
  const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  const x0 = Math.min(...xs) - 2, z0 = Math.min(...zs) - 2;
  const w = Math.max(...xs) + 2 - x0, h = Math.max(...zs) + 2 - z0;
  const canvas = document.createElement("canvas");
  const ppm = Math.min(16, maxSize / Math.max(w, h));
  canvas.width = Math.ceil(w * ppm); canvas.height = Math.ceil(h * ppm);
  const g = canvas.getContext("2d");
  g.scale(canvas.width / w, canvas.height / h);
  g.translate(-x0, -z0);
  g.fillStyle = fill; g.fillRect(x0, z0, w, h);
  paint(g);
  // 砂粒は ground-light で世界座標から描く。大きな区画でも一粒の大きさをそろえる。
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const geo=outline(terrain, pts, (x,z)=>[(x-x0)/w,1-(z-z0)/h]);
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
    map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }));
  mesh.receiveShadow = true;
  mesh.userData.shadowSet = true;
  mesh.name = name;
  return mesh;
}
