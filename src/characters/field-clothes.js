import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { lambert } from "./parts.js";
import { cut } from "./tailoring.js";

// 金具、縫い目、布の重なり。最後に服と一つにまとめて描く。
function patch(mat, x, y, z, w, h, depth) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w,h,depth,1,Math.min(w,h,depth)*.35),mat);
  m.position.set(x,y,z);
  return m;
}
function button(mat,x,y,z,r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r,9,5),mat);
  m.position.set(x,y,z);
  m.scale.z = .57;
  return m;
}
const thread = (cloth,f) => lambert(cloth.color.clone().multiplyScalar(f));

export function sunHat(p, straw) {
  const cloth = lambert(straw ? "#e4be69" : "#718147");
  const trim = lambert(straw ? "#a4392d" : "#4e5833");
  const rim = straw ? .268 : .23;
  const hat = cut(cloth,[
    [1.71,.133,.136,.74],[1.71,rim-.01,rim,.87],[1.715,rim,rim+.006,.63],
    [1.725,rim,rim+.006,1.05],[1.731,rim-.007,rim,1],
    [1.734,.152,.157,1.15],[1.736,.145,.15,.7],[1.775,.142,.148,.99],
    [1.811,.132,.14,1.03],[1.831,.121,.131,1.08],[1.841,.095,.111,1.05],
    [1.842,.063,.086,.96],[1.831,.032,.05,.85],
  ],1.78,1,36);
  // つばは左右が持ち上がり、正面が少し下がる。帽子の下から目は隠さない。
  const g = hat.geometry, a = g.attributes.position;
  for (let i=0; i<a.count; i++) {
    const x = a.getX(i), z = a.getZ(i);
    const t = Math.max(0,(Math.hypot(x,z)-.16)/(rim-.16));
    a.setY(i,a.getY(i) + t*t * (.028*x*x/(rim*rim) + .065*z - .012));
  }
  g.computeVertexNormals();
  p.add(hat,cut(trim,[
    [1.733,.15,.155,.64],[1.739,.15,.155,1.04],[1.769,.147,.153,.95],
    [1.773,.146,.152,1.12],[1.774,.142,.148,.82],
  ],1.754,1,32));
  if (straw) {
    for (const sign of [-1,1]) {
      const fold = patch(trim,sign*.03,1.755,.157,.053,.032,.012);
      fold.rotation.z = sign*.18;
      fold.rotation.y = sign*.17;
      p.add(fold);
    }
    p.add(patch(thread(trim,.79),0,1.756,.166,.025,.037,.018));
  } else {
    for (const s of [-1,1]) {
      const stud = button(lambert("#deaf58"),s*.15,1.756,0,.01);
      stud.rotation.y = Math.PI/2; p.add(stud);
    }
  }
}

export function daypack(p, olive) {
  p.userData.daypack = true;
  const cloth = lambert(olive ? "#977953" : "#bd723e");
  const band = lambert("#654734"), trim = lambert("#ead4a0");
  p.add(cut(cloth,[
    [.95,.138,.066,.69,.207],[.97,.164,.079,.92,.207],
    [1.24,.169,.087,1,.207],[1.334,.155,.076,1.02,.207],[1.374,.127,.051,.86,.207],
  ],1.16,.5));
  p.add(patch(thread(cloth,.82),0,1.085,.297,.265,.147,.061),
    patch(band,0,1.138,.332,.245,.019,.007),patch(trim,.074,1.08,.332,.076,.046,.009),
    patch(thread(cloth,1.14),0,1.286,.284,.32,.117,.047));
  for (const s of [-1,1]) {
    p.add(patch(band,.097*s,1.264,.308,.03,.185,.012), patch(trim,.097*s,1.232,.317,.046,.029,.014));
    const strap = patch(band,.152*s,1.283,.131,.035,.364,.029);
    strap.rotation.x = -.24;
    p.add(strap);
  }
}

export function guideCape(gear, oy) {
  const green = lambert("#377962"), dark = lambert("#244f43");
  const gold = lambert("#eab75c"), cream = lambert("#fff3ce");
  const rows = [
    [.349,1.329,.97],
    [.34,1.395,1.01],[.316,1.441,1.08],[.248,1.472,1.02],[.16,1.49,.82],[.072,1.5,.61],
  ];
  // ひだを裾へ向けて広げる。布と縁取りには同じ曲線を使う。
  const folds = a => .6*Math.cos(8*a) + .4*Math.sin(5*a);
  function clothPoint(a, y, radius) {
    const k = THREE.MathUtils.smoothstep(1.5-y,.035,.31);
    const pleat = folds(a), r = radius * (1 + .026*k*pleat);
    const hem = k * (.014*Math.cos(2*a) + .006*pleat);
    return [Math.sin(a)*r, y-hem, Math.cos(a)*r*.68];
  }
  // 裾から肩まで一続きに縫う。狭い金糸の帯も布と同じ頂点を使い、隙間や重なりを防ぐ。
  const band = [
    [.347,1.208,.85,cream],[.366,1.214,.91,cream],[.364,1.234,1.02,cream],
    [.363,1.237,.94,dark],[.363,1.244,1,dark],[.363,1.245,1,gold],
    [.362,1.252,1,gold],[.361,1.254,.96,dark],[.354,1.306,1,dark],
    [.354,1.307,1,gold],[.353,1.312,1,gold],[.353,1.314,1,green],
  ];
  const rings = [...band, ...rows];
  const sides = 56;
  const cloth = cut(lambert("#ffffff"), rings.map(([r,y,l])=>[y+oy,r,r*.68,l]),oy,1,sides);
  const {position:p,color:c} = cloth.geometry.attributes;
  for (let i=0; i<p.count; i++) {
    const [r,y,l,m=green] = rings[Math.floor(i/sides)];
    const a = i%sides * 2*Math.PI/sides;
    p.setXYZ(i,...clothPoint(a,y,r));
    const shade = l * (1+.11*folds(a)*THREE.MathUtils.smoothstep(1.5-y,.035,.31));
    c.setXYZ(i,shade*m.color.r,shade*m.color.g,shade*m.color.b);
  }
  cloth.geometry.computeVertexNormals();
  gear.add(cloth);

  // 一周に28組の葉と実を織り込む。留め具やかばんと一緒にまとめて描ける平らな刺繍。
  const pos = [], colors = [], indices = [];
  function stitch(a,y,da,h,lean,mat) {
    const start = pos.length/3;
    for (const [x,v] of [[0,-1],[1,0],[0,1],[-1,0]]) {
      const py = y + h*v;
      pos.push(...clothPoint(a+da*x+lean*v, py, .365-.135*(py-1.254)));
      colors.push(mat.color.r,mat.color.g,mat.color.b);
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  for (let j=0; j<28; j++) {
    const a = j*Math.PI/14;
    stitch(a,1.284,.025,.014,0,gold);
    for (const s of [-1,1]) stitch(a+s*.053,1.274,.021,.012,s*.025,cream);
  }
  const embroidery = new THREE.BufferGeometry();
  embroidery.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  embroidery.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  embroidery.setIndex(indices);
  embroidery.computeVertexNormals();
  const thread = new THREE.Mesh(embroidery,cloth.material);
  thread.position.y = oy;
  gear.add(thread);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(.096,.023,9,28),dark);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0,1.496 + oy,0);
  collar.scale.set(1.05,.91,1);
  gear.add(collar);
}
