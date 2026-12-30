import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { paintNotice } from "./notice-paper.js";

// 挿絵を取得できない枠には、従来の手描きの鳥、花、チョウを残す。
function drawFallback(g, index) {
  const ink = "#293837", paper = "#fff5da", moss = "#507648";
  function oval(x,y,rx,ry,a,col) {
    g.fillStyle = col;
    g.beginPath(); g.ellipse(x,y,rx,ry,a,0,Math.PI*2); g.fill();
  }
  function line(x,y,ex,ey,w,col) {
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(x,y); g.lineTo(ex,ey); g.stroke();
  }
  function bird() {
    line(0,155,186,134,9,"#775239");
    line(155,138,185,104,4,"#775239");
    oval(166,119,17,7,-.21,moss);
    oval(158,105,7,16,-.32,moss);
    line(82,123,80,147,4,ink); line(106,117,115,144,4,ink);
    line(65,99,9,133,11,ink);
    oval(89,96,50,36,-.55,paper);
    oval(123,61,34,32,.2,ink);
    line(146,62,168,61,7,ink);
    oval(119,67,18,15,-.3,"#fffbed");
    oval(132,54,5,5,.1,"#131921");
    oval(134,52,1.7,1.7,0,paper);
    oval(75,88,51,21,-.63,"#526e7e");
    oval(85,79,30,16,-.4,"#768049");
    line(55,90,78,108,5,paper);
  }
  function flowers() {
    for (const [x,y,r] of [[51,81,26],[115,43,31],[145,110,18]]) {
      line(88,188,x,y,6,moss);
      oval(x-6,y+53,10,27,-.96,moss);
      oval(x+13,y+45,10,28,.99,"#789853");
      for (let i=0;i<8;i++) {
        const t=i*Math.PI/4;
        oval(x+Math.cos(t)*r*.61,y+Math.sin(t)*r*.61,r*.64,r*.31,t,"#ffbf35");
      }
      oval(x,y,r*.43,r*.43,0,"#b36229");
    }
  }
  function butterfly() {
    g.save();
    g.translate(93,98); g.rotate(-.29);
    for (const s of [-1,1]) {
      g.scale(s,1);
      oval(31,20,30,37,-.66,ink); oval(29,22,20,26,-.66,"#80b7ce");
      oval(42,-23,55,29,-.79,ink); oval(38,-21,44,18,-.81,"#699ec0");
      oval(27,34,6,6,0,"#f99852");
      for (let i=0;i<3;i++) oval(49+i*11,-57+i*8,3,4,.35,paper);
      line(0,-17,15,-52,3,ink);
      g.scale(s,1);
    }
    oval(0,5,7,42,0,ink);
    g.restore();
  }
  [bird, flowers, butterfly][index]();
}

function print(id, large) {
  const c = document.createElement("canvas");
  c.width = large ? 896 : 448;
  c.height = large ? 512 : 256;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  paintNotice(map, id, large, drawFallback);
  map.addEventListener("dispose", () => { if (prints.get(id)?.map === map) prints.delete(id); });
  return new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: "#666258" });
}

const prints = new Map();
const wood = new THREE.MeshLambertMaterial({ vertexColors: true });

export function makeNoticeBoard(id, large) {
  const group = new THREE.Group(), frame = [], tint = new THREE.Color();
  const dark = "#8f603b", oak = "#b27d4b", edge = "#ca9e67", brass = "#d6aa60";
  function box(x,y,z,w,h,d,col,tilt=0) {
    const part = new THREE.BoxGeometry(w,h,d);
    part.rotateX(tilt);
    part.translate(x,y,z);
    const colors = new Float32Array(part.attributes.position.count*3);
    tint.set(col);
    for (let k=0;k<colors.length;k+=3) tint.toArray(colors,k);
    part.setAttribute("color",new THREE.BufferAttribute(colors,3));
    frame.push(part);
  }
  const gate = id === "sign-birches";
  const center = large ? 1.55 : gate ? 1.38 : 1.22;
  const w = large ? 1.79 : gate ? 1.49 : .86, h = large ? 1.025 : gate ? .852 : .495;
  if (!prints.has(id)) prints.set(id, print(id,large));
  if (large) {
    box(0,center,0,2,1.17,.12,"#33503e");
    for (const x of [-.97,.97]) {
      box(x,1,0,.15,2.45,.162,oak);
      box(x,.098,0,.17,.27,.19,"#584e41");
      box(x,.25,0,.17,.032,.192,brass);
      for (const y of [1.07,2.03]) box(x,y,0,.05,.05,.18,brass);
    }
    for (const y of [.982,2.11]) box(0,y,0,2.12,.104,.167,dark);
    for (const s of [-1,1]) {
      box(0,2.259,s*.188,2.38,.115,.43,oak,s*.36);
      box(0,2.312,s*.19,2.41,.064,.45,"#3a6158",s*.36);
    }
    box(0,2.407,0,2.425,.069,.105,"#598173");
    box(0,.912,0,2.17,.055,.22,edge);
  } else if (gate) {
    const steel = "#355345";
    for (const x of [-.81,.81]) {
      box(x,.944,-.024,.074,2.11,.084,steel);
      box(x,1.986,-.024,.086,.034,.097,"#65836d");
    }
    box(0,center,0,1.616,1.08,.091,steel);
    box(0,center+.492,0,1.64,.031,.104,"#66856e");
    box(0,center-.496,0,1.64,.032,.104,"#223d35");
  } else {
    box(0,.391,.118,.127,1.08,.117,oak);
    box(0,.16,.118,.14,.06,.14,brass);
    box(0,center,0,.994,.637,.092,dark,-.38);
    box(0,center,0,.927,.566,.105,"#356345",-.38);
  }
  const body = new THREE.Mesh(mergeGeometries(frame),wood);
  const paper = new THREE.PlaneGeometry(w,h).translate(0,0,large ? .062 : .055);
  const sides = mergeGeometries([paper,paper.clone().rotateY(Math.PI)]);
  if (!large && !gate) sides.rotateX(-.38);
  sides.translate(0,center,0);
  const pages = new THREE.Mesh(sides,prints.get(id));
  group.add(body,pages);
  return group;
}
