import * as THREE from "three";
import { lambert } from "./parts.js";
import { sew, fabricMap } from "./studio.js";

// 服の横断面を下から順につなぐ。各段は高さ、左右と前後の半径、陰の濃さ、前後のずれ。
// 肩、ひじ、ひざを少しずつ重ね、曲げても関節の隙間から空が見えないようにする。
export function cut(mat, rows, y, round = .72, sides = 16) {
  const positions = [], shades = [], faces = [];
  const curve = v => Math.sign(v) * Math.pow(Math.abs(v),round);
  for (let j = 0; j < rows.length; j++) {
    const [height, w, d, tone = 1, shift = 0] = rows[j];
    for (let i = 0; i < sides; i++) {
      const a = 2 * Math.PI * i / sides;
      positions.push(w * curve(Math.sin(a)), height - y, shift + d * curve(Math.cos(a)));
      shades.push(tone,tone,tone);
      if (!j) continue;
      const lo = (j-1) * sides, b = lo + i, c = lo + (i+1) % sides;
      faces.push(b,c,b+sides, c,c+sides,b+sides);
    }
  }
  const last = (rows.length-1)*sides;
  for (let i=1; i<sides-1; i++) faces.push(0,i+1,i, last,last+i,last+i+1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(shades,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const cloth = mat.clone();
  cloth.vertexColors = true;
  const mesh = new THREE.Mesh(geo,cloth);
  mesh.position.y = y;
  return mesh;
}

// 靴は足首、裾と長靴の筒はひざを起点にする。ペダルを踏んでも靴底が一緒に回り込まない。
export function sewLeg(leg,colors,side,pants,shoe,covered=false) {
  const {knee,ankle}=leg.userData;
  const weave=pants==="jeans"?"denim":pants==="cargo"?"wax":"cotton";
  const thigh=(key,texture=weave)=>{
    const fabric=sew(leg,key,colors,side,texture);
    if(covered)fabric.scale.set(.89,1,.84);
  };
  const shin=(key,texture=weave)=>{sew(knee,key,colors,side,texture).position.y=.37;};
  const foot=(key)=>{sew(ankle,key,colors,side).position.y=.76;};
  const short=pants==="short";
  thigh(short?"short":"thigh");
  if(pants==="cargo")thigh("pouchLeg");
  if(pants==="jeans")thigh("denimSeam","");
  if(shoe==="boots"||shoe==="reedBoot")shin(shoe==="reedBoot"?shoe:"boot","");
  else if(short){shin("calf","");shin("anklet","knit");}
  else{
    shin("shin");
    if(pants==="rolled")shin("fold");
    if(pants==="jeans")shin("denimFold");
  }
  if(shoe==="zori")return;
  if(shoe==="boots"||shoe==="hiker"||shoe==="reedBoot"){
    foot("soleRough");foot("toe");
    if(shoe==="hiker"){foot("hiker");foot("laces");}
    if(shoe==="reedBoot")foot("reedToe");
  }else if(shoe==="loafer"){
    foot("soleRough");foot("loafer");
  }else{
    foot("sole");foot("lowShoe");foot("laces");
  }
}

export function sewArms(arm,elbow,colors,side,{sleeve,fabric,bicep,wrist,panel},gloves) {
  const short=sleeve==="short",roll=sleeve==="roll";
  sew(arm,short?"bareSleeve":sleeve==="wide"?"wideArm":"arm",colors,side,fabric);
  if(bicep)sew(arm,bicep,colors,side,fabric);
  if(short)sew(arm,"cuffShort",colors,side,fabric);
  const exposed=short||roll;
  sew(elbow,roll?"rolledWrist":short?"wrist":sleeve==="wide"?"wideElbow":"sleeve",colors,side,exposed?"":fabric);
  if(wrist)sew(elbow,wrist,colors,side,fabric);
  if(panel){
    const cloth=new THREE.Group();
    cloth.position.set(side*.077,-.119,.008);
    sew(cloth,"longPanel",colors,side,fabric);
    elbow.add(cloth);
    elbow.userData.hangingSleeve=cloth;
  }
  if(roll)sew(elbow,"cuffRoll",colors,side,fabric);
  else if(!short&&sleeve!=="wide")sew(elbow,"cuff",colors,side,fabric);
  if(gloves!=="mitt")sew(elbow,"hand",colors,side);
}

// ひじ、ひざ、頭など、いっしょに動く単位ごとに布と金具を1つにまとめる。
// 表情の絵、光る物、半透明の網、姿勢に応じて動く小物には手を触れない。
export function stitchParts(joint) {
  const parts = joint.children.filter(m => {
    const mat = m.material;
    return m.isMesh && !m.children.length && m.visible && !m.userData.keepColor &&
      mat?.isMeshLambertMaterial && !mat.map && !mat.transparent && !mat.emissive.getHex() &&
      mat.side === THREE.FrontSide && !mat.alphaTest && !mat.wireframe;
  });
  const weave = parts.find(m=>m.userData.weave)?.userData.weave;
  if (parts.length < 2 && !weave) return;
  let n = 0, count = 0;
  for (const {geometry:g} of parts) {
    n += g.attributes.position.count;
    count += g.index?.count ?? g.attributes.position.count;
  }
  const position = new THREE.BufferAttribute(new Float32Array(n*3),3);
  const normal = new THREE.BufferAttribute(new Float32Array(n*3),3);
  const color = new THREE.BufferAttribute(new Float32Array(n*3),3);
  const uv=weave?new THREE.BufferAttribute(new Float32Array(n*2).fill(1/128),2):null;
  const indices = n > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let start = 0, k = 0;
  for (const m of parts) {
    m.updateMatrix();
    nm.getNormalMatrix(m.matrix);
    const { geometry:g, material:mat } = m, base = mat.color;
    const a = g.attributes, tint = mat.vertexColors && a.color;
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position,i).applyMatrix4(m.matrix);
      position.setXYZ(start+i,v.x,v.y,v.z);
      if(uv&&m.userData.weave) {
        const repeat=weave==="knit"?4.3:6;
        uv.setXY(start+i,(v.x+v.z*.47)*repeat,v.y*repeat);
      }
      v.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
      normal.setXYZ(start+i,v.x,v.y,v.z);
      if (tint) color.setXYZ(start+i,base.r*tint.getX(i),base.g*tint.getY(i),base.b*tint.getZ(i));
      else color.setXYZ(start+i,base.r,base.g,base.b);
    }
    if (g.index) for (const j of g.index.array) indices[k++] = start + j;
    else for (let j = 0; j < a.position.count; j++) indices[k++] = start + j;
    start += a.position.count;
    joint.remove(m);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",position);
  geo.setAttribute("normal",normal);
  geo.setAttribute("color",color);
  if(uv)geo.setAttribute("uv",uv);
  geo.setIndex(new THREE.BufferAttribute(indices,1));
  joint.add(new THREE.Mesh(geo,lambert("#ffffff",{vertexColors:true,map:weave?fabricMap(weave):null})));
}
