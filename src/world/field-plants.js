import * as THREE from "three";
import { addGrassSway } from "./look.js";

// 全域に置く株と足元に足す株。どちらも葉を根元から先へ曲げる。
// 形は全株で共有し、株ごとの大きさと向きと色だけを変える。
function plantGeometry(kind, base) {
  const positions = [], colors = [], normals = [], indices = [], veins = [];
  let seed = 721;
  const rand = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;
  function vertex(x,y,z,bright,warm,nx=0,nz=0,side=0,t=-1) {
    positions.push(x,y,z);
    veins.push(side,t);
    colors.push(bright*warm,bright,bright*(1.85-warm*.85));
    const d = Math.hypot(nx,1,nz);
    normals.push(nx/d,1/d,nz/d);
  }
  function stem(x,z,y,h,w,lean,tip,warm) {
    const start = positions.length/3;
    for (let j=0;j<2;j++) for (const sign of [-1,1]) {
      vertex(x+j*lean+sign*w*(1-j*.48), y+j*h, z+sign*w*.5, j ? tip : tip*.46, warm);
    }
    indices.push(start,start+1,start+2,start+2,start+1,start+3);
  }
  function blade(x,z,y,angle,len,h,bend,width,segments,warm) {
    if (base) {
      segments = 2;
      width *= kind === "pasture" ? 2.2 : 1.25;
    }
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const fold = segments >= 4, cols = fold ? 3 : 2;
    const curl = (rand()-.5)*len*.36, light = .78+rand()*.45;
    for (let j=0;j<=segments;j++) {
      const t = j/segments, along = len*t;
      const broad = kind === "field";
      const w = width*(broad ? .04+Math.sin(Math.PI*t)*Math.pow(t,.8)*1.5 : (1-t)*(.55+1.3*t));
      for (let k=0;k<cols;k++) {
        const side = 2*k/(cols-1)-1, cross = w*side + curl*t*t;
        const lift = (1-Math.abs(side))*w*.28;
        vertex(x+dx*along-dz*cross, y+h*t-bend*t*t+lift, z+dz*along+dx*cross,
          (.39+.78*t + .24*y)*light*(side===0 ? 1.24 : 1), warm,
          dx*(t-.48)+side*dz*.37, dz*(t-.48)-side*dx*.37,side,t);
        if (j && k) {
          const p = positions.length/3-1;
          // 先端で幅がゼロになる葉の余分な三角形は描かない。
          // 畑の基本の葉は細い付け根と先を頂点同士で結ぶ。
          if (j < segments || (broad && !base)) indices.push(p-cols-1,p-1,p);
          if (!base || !broad || j !== 1) indices.push(p-cols-1,p,p-cols);
        }
      }
    }
  }
  if (kind === "corn") {
    const stalk = new THREE.CylinderGeometry(.009,.024,.94,base ? 3 : 6,1,base);
    const p = stalk.attributes.position;
    const start = positions.length/3;
    for (let i=0;i<p.count;i++) vertex(p.getX(i),p.getY(i)+.47,p.getZ(i),.6+p.getY(i)*.55,1.3);
    for (const i of stalk.index.array) indices.push(start+i);
    stalk.dispose();
    for (let j=0;j<10;j++) {
      const t=j/9, y=.075+t*.72;
      blade(0,0,y,j*Math.PI + rand()*.85, .73-.39*t, .6-.26*t, .69-.49*t, .095-.028*t, 5,1.08);
    }
    for (let i=-4;i<=4;i+=base ? 4 : 1) stem(0,0,.9,.115-Math.abs(i)*.012,.0045,i*.034,1.36,1.75);
  } else if (kind === "field") {
    for (let j=0;j<10;j++) {
      const t=j/10;
      blade(0,0,0,2.4*j+rand()*.27,.57-.35*t,1.28+.09*rand(),1.1-.72*t,.134-.048*t,5,.91+rand()*.23);
    }
  } else if (kind === "stubble") {
    for (let j=0;j<8;j++) stem(rand()*.2-.1,rand()*.2-.1,0,.45+rand()*.55,.012,rand()*.14-.07,1.2,1.16);
  } else {
    for (let j=0;j<(base ? 8 : 28);j++) {
      const a=rand()*6.28, r=Math.sqrt(rand())*.44;
      const x=Math.sin(a)*r,z=Math.cos(a)*r;
      blade(x,z,0,rand()*6.28,.1+rand()*.34,.8+rand()*.55,.25+rand()*.45,.011+rand()*.014,2,.95+rand()*.27);
      if (j<3) {
        const h=.88+rand()*.3;
        stem(x,z,0,h,.004,.075,1.36,1.25);
        stem(x+.075,z,h,.18,.012,.022,1.75,1.48);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  if (kind === "field" || kind === "corn") geo.setAttribute("vein",new THREE.Float32BufferAttribute(veins,2));
  geo.setIndex(indices);
  return geo;
}

// 基本の株は常に残し、足元に足す株の高さをゆっくり変える。
function plantDistance(mat, reach) {
  const sway = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = shader => {
    sway(shader);
    shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", `
      float fieldDistance = length(instanceMatrix[3].xz - cameraPosition.xz);
      float jitter = fract(dot(instanceMatrix[3].xz,vec2(.391,.627)));
      float growing = 1. - smoothstep(1.,${reach.toFixed(1)} * (.72 + .28*jitter),fieldDistance);
      transformed *= growing;
      #include <project_vertex>`);
  };
  mat.customProgramCacheKey = () => key+"-plot-"+reach;
}

export function detailPlant(scene, kind, reach, max) {
  const material = new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide });
  addGrassSway(material, kind === "pasture" ? .11 : kind === "corn" ? .13 : .035);
  if (reach) plantDistance(material,reach);
  if (reach && (kind === "field" || kind === "corn")) {
    const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = shader => {
      compile(shader);
      shader.vertexShader = "attribute vec2 vein; varying vec2 vVein;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\nvVein = vein;");
      shader.fragmentShader = "varying vec2 vVein;\n" + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float across = abs(vVein.x), along = vVein.y;
        float rib = 1. - smoothstep(.015,.067,across);
        float line = ${kind === "field" ? "along*7. - across*.92 + across*across*.24" : "across*6. + along*.35"};
        float fine = 1. - smoothstep(.1,.46,fwidth(line));
        float vein = pow(.5 + .5*cos(line*6.283185),8.) * fine;
        float detail = step(0.,along) * (1. - smoothstep(.08,.35,fwidth(across)));
        diffuseColor.rgb *= 1. + detail * ((rib*.48 + vein*.19) * vec3(1.5,1.,.55) - across*across*.16);
      `);
    };
    material.customProgramCacheKey = () => key+"-vein-"+kind;
  }
  const mesh = new THREE.InstancedMesh(plantGeometry(kind, !reach),material,max);
  mesh.name = "plot:"+kind;
  mesh.visible=false; mesh.count=0; mesh.frustumCulled=false;
  mesh.receiveShadow=true; mesh.userData.shadowSet=true;
  scene.add(mesh);
  return mesh;
}
