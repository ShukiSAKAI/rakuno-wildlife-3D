// 冬の構内道路。地形と元の道路は読み取るだけで、雪と轍をこの区間に限って描く。
// t は橋へ進む道の距離、v は右向きの距離。単位はともに m。
const START = -9, END = 141, EDGE = 4.5 * .52;
const SKIN = .015; // 本編の舗装面は地面の12 mm上。足元の影より下に収める。
const left = [
  [-9,0],[-5,.3],[-3,.36],[-1.5,0],[1.5,0],[3,.23],[8,.33],[14,.45],
  [18,.32],[21,0],[28,0],[31,.33],[35,.45],[42,.28],[51,.52],[57,.81],
  [64,.81],[71,1.05],[75,1.14],[81,.88],[85,.64],[87,.38],[88.4,0],[97.4,0],
  [99,.28],[103,.43],[107,.34],[112,.39],[113.8,.29],[115.6,0],[124.6,0],
  [127.5,.25],[132,.34],[136,.28],[141,0]
];
const right = [
  [-9,0],[-5,.24],[3,.17],[7,.21],[9,.1],[10.8,0],[16.5,0],[19,.44],
  [23,.65],[26,.47],[30,.86],[33,1.14],[36,1.21],[38,.95],[40,.47],[42.9,0],
  [52,0],[54,.29],[58,.44],[63,.19],[70,.3],[75,.13],[79,.11],[80.7,0],
  [87.5,0],[90,.12],[95,.16],[99,.07],[103,.1],[108,.08],[111,.15],[115.5,0],[141,0]
];

function smooth(a,b,x) {
  const s = Math.max(0, Math.min(1, (x-a)/(b-a)));
  return s*s*(3-2*s);
}
function lerp(a,b,u) { return a+(b-a)*u; }
function profile(keys,t) {
  const i = keys.findIndex(([end]) => end>=t);
  if (i<=0) return 0;
  const [a,h] = keys[i-1], [b,g] = keys[i];
  return lerp(h,g,smooth(a,b,t));
}
function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}
function rough(x,seed) {
  const i = Math.floor(x);
  return lerp(hash(i+seed), hash(i+seed+1), smooth(0,1,x-i));
}

// 道の曲がり角では前後の方向を二等分する。両端の線も既存舗装と同じ折れ線になる。
function sectionLines({osm,toXZ}) {
  const pts = osm.roads[103].pts.map(p=>toXZ(...p)).reverse();
  let t=0;
  const line = pts.map(([x,z],i) => {
    const [a,b]=pts[Math.max(0,i-1)], [c,d]=pts[Math.min(i+1,pts.length-1)];
    const lo=Math.hypot(x-a,z-b), hi=Math.hypot(c-x,d-z);
    t+=lo;
    const dx=(x-a)/(lo||1)+(c-x)/(hi||1);
    const dz=(z-b)/(lo||1)+(d-z)/(hi||1);
    const r=Math.hypot(dx,dz);
    return {t,x,z,vx:-dz/r,vz:dx/r};
  });
  const zero = line[line.length-11].t;
  for (const p of line) p.t-=zero;
  function at(t) {
    const i=line.findIndex(p=>p.t>t), a=line[i-1], b=line[i], u=(t-a.t)/(b.t-a.t);
    return {t,x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),vx:lerp(a.vx,b.vx,u),vz:lerp(a.vz,b.vz,u)};
  }
  return {at, bounds:[at(START),...line.filter(p=>p.t>START&&p.t<END),at(END)], length:line.at(-1).t};
}

// 路肩が地形の格子・対角線をまたぐ箇所にも断面を設ける。
// ここを合わせると、低い視点で雪のすそと道路の間に薄い隙間ができない。
function roadRows({terrain:{x0,z0,dx,dz}}, {at,bounds}) {
  const cuts=new Set(bounds.map(p=>p.t));
  function cross(u,v,t1,t2) {
    for(let i=Math.floor(Math.min(u,v))+1; i<Math.max(u,v); i++)
      cuts.add(lerp(t1,t2,(i-u)/(v-u)));
  }
  for (let i=1;i<bounds.length;i++) {
    const a=bounds[i-1], b=bounds[i];
    for (const v of [-EDGE,EDGE]) {
      const x=(a.x+a.vx*v-x0)/dx, z=(a.z+a.vz*v-z0)/dz;
      const X=(b.x+b.vx*v-x0)/dx, Z=(b.z+b.vz*v-z0)/dz;
      cross(x,X,a.t,b.t); cross(z,Z,a.t,b.t); cross(x+z,X+Z,a.t,b.t);
    }
  }
  const times=[...cuts].sort((a,b)=>a-b);
  const rows=[at(START)];
  for (let j=1;j<times.length;j++) {
    const a=times[j-1], b=times[j];
    const n=Math.max(1,Math.round((b-a)/.385));
    for (let i=1;i<n;i++) rows.push(at(lerp(a,b,(i+.21*hash(8281+rows.length))/n)));
    if (b-rows.at(-1).t>.0001) rows.push(at(b));
  }
  return rows;
}

// 除雪車が寄せた側は急に立ち上がり、反対側はなだらか。渡り廊下の奥だけ
// 建物側にも舗装が露出している。階段や横道では峰を消して通路を開ける。
function shoulder(t,side) {
  const u=t+(side<0?241:0);
  const entrance=side>0 ? smooth(8,14,t)*(1-smooth(23,34,t)) : 0;
  const apron=side<0 ? smooth(88.55,89.28,t)*(1-smooth(96.58,97.25,t)) : 0;
  const landing=side>0 ? smooth(10.1,12.73,t)*(1-smooth(16,21.4,t)) : 0;
  const mound=side>0 ? smooth(19,29,t)*(1-smooth(37,44,t)) : 0;
  const tree=side>0 ? smooth(16.45,18.5,t)*(1-smooth(21.4,25.2,t)) : 0;
  const h=profile(side<0?left:right,t)*(1+.126*rough(u*.29,55)+.08*rough(u*.96,402)+.059*rough(u*2.2,198));
  const edge=EDGE+.23+.103*rough(u*.45,682)+.068*rough(u*2.5,829)+.047*rough(u*1.5,43);
  const rise=.185+.68*h+.055*rough(u*1.27,51);
  const toe=lerp(edge,5.94,apron)+3.15*entrance+1.85*mound+2.15*landing;
  const peak=toe+rise;
  const back=.49+1.67*h+.29*rough(u*.31,113)+.15*rough(u*.93,807)+.85*mound+2.44*tree;
  const weight=smooth(.015,.16,h);
  const floor=SKIN-.092*(1-smooth(.001,.058,h))*(1-smooth(.08,.34,entrance));
  function knot(v,ratio,detail,seed) {
    const chips=.094*rough(u*1.76,seed)+.041*rough(u*3.28,seed+1);
    return [side*v,floor+h*ratio*(1+detail*chips),weight*detail];
  }
  return [
    [side*EDGE,SKIN,0], [side*toe,floor,.24*weight],
    knot(toe+.16*rise,.14,.9,94), knot(toe+.33*rise,.43,1,89),
    knot(toe+.61*rise,.79,.93,106), knot(peak,1,.75,637),
    knot(peak+.22*back,.86,.47,63), knot(peak+.54*back,.45+.255*tree,.3,122),
    knot(peak+.84*back,.105,.12,247), [side*(peak+back),-.09,0],
  ];
}

function surface(k) {
  const {THREE,terrain:{x0,z0,dx,dz,nx,nz},terrainFaces,heightAt}=k;
  const road=sectionLines(k), rows=roadRows(k,road);
  for(const p of rows) p.banks=[shoulder(p.t,-1),shoulder(p.t,1)];
  const pos=[],uv=[],strip=[],idx=[];
  function vertex(x,z,t,v,lift,roughness) {
    const i=pos.length/3;
    lift-=.05*(1-smooth(0,.6,Math.min(t-START,END-t)));
    pos.push(x,heightAt(x,z)+lift,z);
    uv.push(.5+v/(2*EDGE),(road.length-t)/6);
    strip.push(t,v,roughness,lift);
    return i;
  }
  function emit(a,b,c) {
    const area=(pos[3*b+2]-pos[3*a+2])*(pos[3*c]-pos[3*a])-(pos[3*b]-pos[3*a])*(pos[3*c+2]-pos[3*a+2]);
    if (Math.abs(area)>1e-8) idx.push(a,area>0?b:c,area>0?c:b);
  }
  // 路面は地形の小面と平行に敷く。格子の折れ目でも舗装との間隔は3 mm。
  const corner=(p,v)=>[(p.x+p.vx*v-x0)/dx,(p.z+p.vz*v-z0)/dz,p.t,v];
  function pavement(poly) {
    if(poly.length<3) return;
    for(const p of poly) if(p[4]===undefined) p[4]=vertex(x0+p[0]*dx,z0+p[1]*dz,p[2],p[3],SKIN,0);
    for(let i=2;i<poly.length;i++) emit(poly[0][4],poly[i-1][4],poly[i][4]);
  }
  for(let i=1;i<rows.length;i++) {
    const a=rows[i-1],b=rows[i];
    terrainFaces([corner(a,-EDGE),corner(a,EDGE),corner(b,EDGE),corner(b,-EDGE)],nx,nz,pavement);
    // 渡り廊下の先と学生サービスセンター前は、広く除雪した所まで地形の折れ目を拾う。
    const side=b.t>7&&a.t<45 ? 1 : b.t>88&&a.t<98.5 ? -1 : 0;
    if (side) {
      const bank=side===1?1:0;
      const low=a.banks[bank][1], high=b.banks[bank][1];
      low[1]=high[1]=SKIN;
      // 道幅が変わる区間は、地形の折れ目で増えた外縁の頂点を隣の雪山と共有する。
      const seam=new Set();
      terrainFaces([corner(a,side*EDGE),corner(a,low[0]),corner(b,high[0]),corner(b,side*EDGE)],nx,nz,poly=>{
        if (poly.length<3) return;
        pavement(poly);
        for(const [, ,t,v,i] of poly) {
          const f=(t-a.t)/(b.t-a.t);
          if(f>1e-7&&f<1-1e-7&&Math.abs(v-lerp(low[0],high[0],f))<1e-7) seam.add(i);
        }
      });
      b.seamSide=side;
      b.seam=[...seam].sort((i,j)=>strip[4*i]-strip[4*j]);
    }
  }
  const flatCount=pos.length/3;
  for(const side of [-1,1]) {
    let last;
    for(const p of rows) {
      const row=p.banks[side<0?0:1].map(([v,h,roughness])=>
        vertex(p.x+p.vx*v,p.z+p.vz*v,p.t,v,h,roughness));
      if(last) for(let j=1;j<row.length;j++) {
        if (p.seamSide===side&&j===1) continue;
        const a=last[j-1],b=last[j],c=row[j],d=row[j-1];
        if(p.seamSide===side&&j===2&&p.seam.length) {
          emit(a,b,c);
          let prev=a;
          for(const next of p.seam) { emit(prev,c,next); prev=next; }
          emit(prev,c,d);
        } else if(hash(c+78)<0) { emit(a,b,c); emit(c,d,a); }
        else { emit(a,b,d); emit(d,b,c); }
      }
      last=row;
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('snowSection',new THREE.Float32BufferAttribute(strip,4));
  const n=pos.length/3;
  geo.setAttribute('packedSnow',new THREE.Uint8BufferAttribute(new Uint8Array(n).fill(255),1,true));
  geo.setAttribute('roadFinish',new THREE.Uint8BufferAttribute(new Uint8Array(n),1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const normal=geo.attributes.normal;
  // 小面のつなぎ目に不連続な筋が出ないよう、平たい所は地面の向きを補間する。
  const v=new THREE.Vector3(), ground=new THREE.Vector3();
  for(let i=0;i<n;i++) {
    const x=pos[3*i],z=pos[3*i+2], h=strip[4*i+3];
    const weight=i<flatCount?0:smooth(.02,.105,h);
    if(weight>=1) continue;
    ground.set(heightAt(x-1.65,z)-heightAt(x+1.65,z),3.3,heightAt(x,z-1.65)-heightAt(x,z+1.65)).normalize();
    v.fromBufferAttribute(normal,i).lerp(ground,1-weight).normalize();
    normal.setXYZ(i,v.x,v.y,v.z);
  }
  geo.computeBoundingSphere();
  return geo;
}

// 除雪で砕けた粒の凹凸。高さと傾きを小さな1枚にまとめ、雪山と轍の両方に使う。
// 粒の大きさ、潰れ方、重なり方を変え、縁では反対側に回して継ぎ目を消す。
function crustTexture(THREE) {
  const size=256, field=new Float32Array(size*size), pixels=new Uint8ClampedArray(size*size*4);
  const at=(x,y)=>(x&255)+((y&255)<<8);
  let seed=1937;
  const random=()=>.5+.5*hash(++seed);
  for(let i=0;i<2450;i++) {
    const x=size*random(),z=size*random();
    const r=1.15+random()**3*8.15, squash=.76+random()*.89, skew=random()-.5;
    const h=(.46+.45*random())*Math.sqrt(r);
    for(let j=Math.floor(z-r*1.2); j<=z+r*1.2; j++)
      for(let k=Math.floor(x-r*1.56); k<=x+r*1.56; k++) {
        const u=(k-x+skew*(j-z))/r, v=(j-z)*squash/r;
        const shape=1-u*u-v*v;
        if (shape>0) {
          const p=at(k,j);
          field[p]=Math.max(field[p],h*Math.sqrt(shape));
        }
      }
  }
  for(let z=0;z<size;z++) for(let x=0;x<size;x++) {
    const p=at(x,z);
    pixels[4*p]=field[p]*103;
    pixels[4*p+1]=random()*255;
    pixels[4*p+2]=128+(field[at(x-1,z)]-field[at(x+1,z)])*78;
    pixels[4*p+3]=128+(field[at(x,z-1)]-field[at(x,z+1)])*78;
  }
  const map=new THREE.DataTexture(new Uint8Array(pixels.buffer),size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.anisotropy=2;
  map.needsUpdate=true;
  return map;
}

// 轍の左右で舗装が出る長さを変える。先へ行くほど淡い擦れだけが残る。
// 色は元の道路の照明計算より前で混ぜ、樹影、街灯、霧をそのまま受ける。
const paint = `
  vec2 roadST=vSnowSection.xy;
  float roadT=roadST.x, roadV=roadST.y;
  float roadLip=vSnowSection.z;
  float roadRise=max(0.,vSnowSection.w-.015);
  vec2 scrape=texture2D(uRipple,vec2(roadT*.00112,.71)).rg-.5;
  vec2 broad=texture2D(uRipple,roadST*vec2(.0038,.011)+.31).rg-.5;
  vec2 scuff=texture2D(uRipple,roadST*vec2(.011,.061)+broad*.005).rg-.5;
  vec2 flint=texture2D(uRipple,mat2(.76,-.65,.65,.76)*roadST*.092).rg-.5;
  vec2 tread=texture2D(uRipple,roadST*vec2(.042,.46)+scrape*.018).rg-.5;
  vec2 snowUV=roadST+vec2(0.,sign(roadV)*roadRise*.73)+.12*broad+.04*scuff;
  vec4 flake=texture2D(uSnowCrust,snowUV*.61+.009*flint);
  float crust=flake.r-.31;
  float grit=flake.g-.5;

  float drift=-.105+.29*scrape.x+.082*broad.x+.041*scuff.y+.18*snowPatch(roadT,46.,12.);
  float wheel=abs(abs(roadV-drift)-.84+.13*scrape.y+.031*scuff.x);
  float erode=.25*scuff.x+.21*flint.y+.095*grit+.15*tread.x;
  float lhs=1.-smoothstep(-.44,.32,roadV);
  float halfWidth=.174+.16*lhs+.145*broad.y+.24*lhs*snowPatch(roadT,2.32,2.1);
  float scoured=1.-smoothstep(halfWidth*.53,halfWidth+.17,wheel+.31*erode);
  float leftBare=1.17-.94*smoothstep(2.8,9.1,roadT)
      -.56*snowPatch(roadT,4.39,1.13)+.39*snowPatch(roadT,5.87,.71);
  float rightBare=1.2-.98*smoothstep(7.4,17.,roadT)
      +.4*snowPatch(roadT,18.7,3.)+.94*snowPatch(roadT,44.6,6.3)
      +.82*snowPatch(roadT,51.8,3.2)+.79*snowPatch(roadT,62.1,1.56);
  float sideCarve=1.14*snowPatch(roadT,4.92,1.53)*(1.-smoothstep(.11,.44,abs(roadV+1.92-.19*(roadT-4.5))+.55*erode));
  float otherRut=.93*snowPatch(roadT,49.,3.16)*(1.-smoothstep(.05,.22,abs(roadV-1.41+.06*(roadT-48.))+.35*erode));
  float wear=max(scoured*mix(rightBare,leftBare,lhs),max(sideCarve,otherRut));
  float spread=1.-smoothstep(.25,.93,wheel+.33*scuff.y+.15*flint.x);
  float reach=smoothstep(11.48,13.05,roadT)*(1.-smoothstep(21.,26.,roadT));
  float walk=abs(roadV-(6.62-2.93*smoothstep(14.,23.,roadT)+.46*broad.x));
  float cleared=1.16*reach*(1.-smoothstep(.37,1.24,walk+erode*1.54+.22*scuff.x));
  float scratch=max(wear,cleared)+.44*broad.x+.2*scuff.y+.22*flint.x+erode-.23*crust;
  float polish=clamp(.58*spread+.34*scoured+.12*scuff.x+.20*tread.y,.0,1.);
  float snowPacked=1.-smoothstep(1.68,2.61,abs(roadV)+.24*broad.y+.13*flint.y);
  float pavement=smoothstep(.66,.89,scratch)*(1.-smoothstep(.038,.12,roadRise));
  float crumbs=smoothstep(.32,.77,.9*grit+.41*flint.y+.42*crust+.28*scuff.x);
  pavement*=1.-.74*crumbs;
  float thaw=smoothstep(.23,.83,scratch);
  vec3 powder=vec3(.797,.855,.921);
  vec3 compact=vec3(.71,.766,.816)*(1.-polish*(.151+.221*broad.g+.137*scuff.g));
  vec3 snowfall=mix(powder,compact,snowPacked);
  snowfall*=1.+.093*broad.x+.074*scuff.y+.098*flint.x+.078*grit;
  snowfall*=1.+snowPacked*(.091*tread.y+.084*crust+.085*scuff.x);
  snowfall*=1.+roadLip*(.194*crust+.166*flint.y+.13*grit-.048);
  snowfall*=1.-roadLip*(.132+.108*broad.x)*(1.-smoothstep(.025,.19,roadRise));
  snowfall*=1.-.072*snowPatch(roadT,10.5,4.7);
  // 講堂側の平らな路肩。正門の共用材質では z が左右の距離なので、外縁は対象外。
  if(roadT>115.5 && roadV>1.6 && abs(vSnowSection.z)<.001){
    float courtEdge=smoothstep(115.5,117.1,roadT)*(1.-smoothstep(135.,140.5,roadT))
      *smoothstep(1.72,2.29,roadV+.10*scuff.y+.04*flint.x);
    float courtGrain=.035*flint.x+.028*grit-.017*smoothstep(120.5,123.5,roadT);
    snowfall*=1.-courtEdge*(vec3(.073,.067,.062)+courtGrain);
  }
  vec3 ice=mix(snowfall,vec3(.308,.371,.429),.78*thaw);
  float graze=1.-abs((normalize(vViewPosition)*mat3(viewMatrix)).y);
  vec3 asphalt=vec3(.14,.129,.123)*(.99+.46*grit+.41*flint.x+.42*scuff.y+.2*tread.x);
  asphalt+=vec3(.038,.05,.065)*(.58+broad.y+.42*flint.x)*graze;
  vec3 cover=mix(ice,asphalt,pavement);

  // 除雪の切り口に半分だけ見える排水蓋。遠方では細い桟を消す。
  vec2 lid=roadST-vec2(104.4,-2.54);
  float drain=1.-smoothstep(.213,.244,length(lid)+.056*flint.y+.073*crust);
  float detail=1.-smoothstep(.012,.055,length(fwidth(roadST)));
  vec2 slots=abs(fract(mat2(.88,-.475,.475,.88)*lid*24.)-.5);
  float grille=smoothstep(.28,.39,max(slots.x,slots.y));
  cover=mix(cover,vec3(.089,.103,.12)+.083*mix(.41,grille,detail),drain*(1.-smoothstep(.01,.067,roadRise)));
  float roadFade=smoothstep(-8.6,-4.5,roadT)*(1.-smoothstep(133.,140.5,roadT));
  roadFade=max(roadFade,smoothstep(2.17,2.44,abs(roadV)));
  diffuseColor.rgb=mix(diffuseColor.rgb,cover,roadFade);
`;
const snowNormal = `
  vec2 iceSlope=(flake.ba-.5)*(.071+.112*snowPacked+.63*roadLip)*(1.-.87*pavement)*roadFade;
  vec2 worldSlope=mat2(.779,-.627,.627,.779)*iceSlope;
  normal=normalize(normal+mat3(viewMatrix)*vec3(worldSlope.x,0.,worldSlope.y));
`;

function finish(THREE,source) {
  const mat=source.clone(), crust=crustTexture(THREE);
  mat.polygonOffset=true;
  mat.polygonOffsetFactor=-2;
  mat.polygonOffsetUnits=-3;
  mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'-local-ploughed-road-v3';
  mat.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile(shader,renderer);
    shader.uniforms.uSnowCrust={value:crust};
    shader.vertexShader='attribute vec4 snowSection; varying vec4 vSnowSection;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vSnowSection=snowSection;');
    shader.fragmentShader=`
      #define N4_PLOUGHED 1
      uniform sampler2D uSnowCrust;
      varying vec4 vSnowSection;
      ${shader.uniforms.uRipple?'':'#define uRipple uSnowCrust'}
      float snowPatch(float t,float at,float span) {return 1.-smoothstep(.28*span,span,abs(t-at));}
    `+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+paint)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+snowNormal);
  };
  mat.addEventListener('dispose',()=>crust.dispose());
  return mat;
}

export default function build(k) {
  const {THREE,scene,roadMesh,season}=k;
  const mat=finish(THREE,roadMesh.material);
  const mesh=new THREE.Mesh(surface(k),mat);
  mesh.name='渡り廊下から講堂前までの圧雪と轍';
  mesh.userData.shadowSet=true;
  mesh.userData.campusScenery=true;
  mesh.matrixAutoUpdate=false;
  mesh.castShadow=false;
  mesh.receiveShadow=true;
  mesh.raycast=()=>{};
  mesh.visible=false;
  scene.add(mesh);
  season(name=>{
    mesh.visible=name==='winter';
    if(mesh.visible) mat.map=roadMesh.material.map;
  });
}
