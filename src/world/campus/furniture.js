// 立ち止まる場所の目印。実写を貼らず、無地の板、石、金物を立体で組む。
export default function furniture(k){
 const {THREE,section,box,cyl,beam,ball,add,block,path,heightAt,sites,offset,local}=k
 const white='#eaf5ff',blue='#d3e3f7',foothill='#afc4d6'
 const at=(n,t,v,a)=>{const [x,z]=path(t,v);return section(n,x,z,a,heightAt(x,z))}
 const snow=g=>{const b=section(g.name+'・雪',g.x,g.z,g.angle,g.base);b.mode='plain';b.seasons=['winter'];return b}
 const line='#353943'
 const low=(g,u,v)=>heightAt(...offset(g,u,v))-g.base
 const steel=at('街灯と路肩の目印',65,0,0),frost=snow(steel)
 const lamps=[]
 function lamp(t,v,h){
   const [x,z]=local(steel,...path(t,v)),b=low(steel,x,z)
   cyl(steel,x,b+.13,z,.105,.14,.36,'#444955',9)
   cyl(steel,x,b+h*.5,z,.047,.078,h+.15,'#2f3640',9)
   cyl(steel,x,b+.59,z,.08,.082,.048,'#656c71',9)
   cyl(steel,x,b+h-.13,z,.115,.066,.105,line,11)
   cyl(steel,x,b+h-.025,z,.14,.111,.14,'#555962',12)
   cyl(steel,x,b+h+.137,z,.218,.134,.24,'#cddce6',12,0,0,0,235)
   cyl(steel,x,b+h+.319,z,.211,.218,.126,'#f6f1e2',12,0,0,0,245)
   cyl(steel,x,b+h+.392,z,.135,.217,.04,'#c0c8ca',12)
   cyl(steel,x,b+h+.422,z,.028,.138,.032,'#707576',10)
   ball(frost,x,b+h+.424,z,.206,.064,.199,white,1)
   block(steel,x,z,.15,.15,b-.09,b+h)
   lamps.push([x,z])
 }
 // 外階段手前の小木よりも歩道側。木々の間を通り越すと次の灯りが見える。
 lamp(22.18,8.7,4.05);lamp(64.93,5.89,4.12)
 lamp(93.73,7.47,4.38);lamp(144.75,6.91,4.12);lamp(165.7,5.3,4.12)

 lamp(147.34,-22.89,4.06);lamp(145.23,-52.8,4.12)
 function pole(t,v,h,r){
  const [x,z]=local(steel,...path(t,v)),b=low(steel,x,z)
  // 紅白のスノーポールは冬だけ。支柱の上はとがらせない。
  const dy=h/6
  for(let i=0;i<6;i++)cyl(frost,x,b+(i+.5)*dy,z,r,r,dy+.001,i%2?'#d63542':'#fbf8ed',8)
  cyl(frost,x,b+h+.006,z,r*.86,r,.014,'#aa2831',8)
  ball(frost,x,b+.035,z,.17,.087,.15,blue,1)
 }
 pole(8.08,4.31,1.52,.043)
 pole(37.72,-5.48,1.6,.041)
 pole(106.7,-3.64,1.48,.033)
 // 中央館前の案内板。左右の支柱と乳白色のプレートは両面から見える。
 const board=at('中央館前の案内板',38.95,-7.56,-1.179)
 const mahogany='#593e45',cut='#7d5a63'
 for(const side of [-1,1]){
   const u=side*.604
   box(board,u,1.035,0,.089,2.38,.146,mahogany)
   box(board,u,1.368,.076,.069,1.665,.008,cut)
   box(board,u,2.22,0,.10,.014,.154,'#45333c')
   block(board,u,0,.091,.146,-.14,2.24)
 }
 box(board,0,1.568,0,1.16,1.29,.081,mahogany)
 for(const [y,h]of [[1.736,.177],[1.435,.375],[1.088,.261]]){
   box(board,0,y,0,1.048,h,.091,'#e1e1d6')
   for(const u of [-.488,.488])cyl(board,u,y,.046,.009,.009,.005,'#a3a4a2',6,0,Math.PI/2)
 }
 block(board,0,0,1.21,.098,.912,2.214)

 // 77・78番で確認した手前の支柱。上の板の有無は未確認。
 const post=at('校舎の間に立つ支柱',78.14,6.12,0)
 cyl(post,0,1.77,0,.054,.056,3.68,'#473b37',8)
 cyl(post,0,3.614,0,.063,.067,.025,'#6f6358',8)
 block(post,0,0,.11,.11,-.12,3.6)
 // 87番に見える茶色い板。道にほぼ直交して突き出す。
 const [u1,v1]=path(90.74,6.16),[u2,v2]=path(90.60,5.03),len=Math.hypot(u1-u2,v1-v2)
 const a3=at('A3号館前の案内板',90.74,6.16,Math.atan2(v1-v2,u2-u1))
 box(a3,0,1.52,0,.125,3.46,.124,'#4a3637')
 block(a3,0,0,.137,.132,-.1,3.25)
 box(a3,len*.5,2.94,0,len,.58,.09,'#54393a')
 for(const y of [2.64,3.23])box(a3,len*.5,y,0,len+.05,.022,.096,'#6d504d')
 box(snow(a3),len*.52,3.264,0,len,.046,.096,white)

 const drift=snow(board)
 for(const s of [-.6,.6])ball(drift,s,low(drift,s,0)+.02,0,.28,.117,.274,blue,1)
 const hall=sites.find(h=>h.model==='memorialHall')
 const [mx,mz]=offset(hall,-13.8,-29.7)
 const rock=section('講堂前の石碑',mx,mz,Math.PI+.055,heightAt(mx,mz)), cap=snow(rock)
 rock.mode='plain';rock.double=cap.double=true
 // 上面から正面へ欠ける丸みを別々の輪郭で表す。右肩は左より低い。
 const ring=[[-.99,-.19],[.99,-.19],[1.06,.27],[1.01,.82],[.93,1.03],[.68,1.35],[.48,1.57],[.05,1.62],[-.38,1.56],[-.78,1.36],[-1.01,1.21],[-1.06,.68],[-1.027,.23]]
 const layers=([scale,d,bend])=>ring.map(([a,b],i)=>[a*scale,.64+(b-.64)*scale,d+bend*Math.sin(i*19+scale*4)])
 const A=layers([.95,.305,.018]),B=layers([1,.134,.036]),C=layers([.97,-.22,.048]),D=layers([.83,-.366,.022])
 const pos=[],rgb=[]
 let seed=3471
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function tri(a,b,c,col,amount=.17){
  let ink=new THREE.Color(col).multiplyScalar(1+(rand()-.5)*amount)
  for(const v of [a,b,c]){pos.push(...v);rgb.push(ink.r,ink.g,ink.b)}
 }
 function finish(g){
  const shape=new THREE.BufferGeometry()
  shape.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  shape.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
  shape.computeVertexNormals();add(g,shape,null);pos.length=rgb.length=0
 }
 for(let i=0;i<ring.length;i++){
  const j=(i+1)%ring.length
  tri(A[i],A[j],[0,.72,.31],'#a19c93')
  tri(D[j],D[i],[0,.75,-.435],'#877e6e')
  for(const [a,b]of [[A,B],[B,C],[C,D]]){
    const mi=a[i].map((v,l)=>(v+a[j][l]+b[i][l]+b[j][l])/4)
    mi[0]*=1.032;mi[1]+=(mi[1]-.6)*.05
    const color=rand()<.35?'#a09989':'#94908a'
    tri(a[i],b[i],mi,color);tri(b[i],b[j],mi,color);tri(b[j],a[j],mi,color);tri(a[j],a[i],mi,color)
  }
 }
 finish(rock)
 // 同心の縁とつやの違いだけを残し、銘文を模写しない。
 box(rock,-.084,.632,.302,1.605,1.065,.057,'#635c55')
 box(rock,-.084,.631,.335,1.556,1.018,.027,'#242938')
 box(rock,-.084,.631,.351,1.527,.990,.012,'#474b60')
 for(const u of [-.811,.643])for(const y of [.172,1.092])cyl(rock,u,y,.36,.011,.011,.01,'#777975',6,0,Math.PI/2)
 block(rock,0,0,2,.69,-.2,1.57)

 // 積雪は石の輪郭に合わせ、手前の縁を薄く垂らす。
 const ledge=[[-.98,1.268,1.319],[-.86,1.264,1.423],[-.68,1.356,1.51],[-.46,1.406,1.636],[-.32,1.457,1.738],[-.14,1.413,1.765],[.11,1.43,1.79],[.339,1.475,1.806],[.49,1.43,1.755],[.609,1.361,1.59],[.705,1.309,1.336]]
 const snowband=ledge.map(([x,y,H],i)=>{
   const f=.98-.56*Math.abs(2*i/(ledge.length-1)-1)**4
   const z=.359*f
   return [[x,y-.11,z-.19],[x,y,z],[x,y+(H-y)*.61,z-.021],[x,H-.038,z*.53],[x,H,0],[x,H-.101,-z*.89],[x,y-.1,-z]]
 })
 for(let i=1;i<snowband.length;i++)for(let j=1;j<snowband[i].length;j++){
   const a=snowband[i-1],b=snowband[i],c=j===1?foothill:j===2?blue:white
   tri(a[j-1],b[j-1],b[j],c,.042);tri(a[j-1],b[j],a[j],c,.041)
 }
 finish(cap)
 // 吹き溜まりを地面の高さに沿わせる。埋まる縁だけを少しずつ低くする。
 const row=[]
 for(let i=0;i<=26;i++){
    let t=i/26,u=3.18*(t-.5),up=.195*Math.exp(-((u-.16)**2)/.43)+.05*Math.sin(t*18)*Math.sin(Math.PI*t)+.04
    row.push([-.18,.28,.41,.60,.91,1.14,1.33].map((d,j)=>{
      const edge=.05*(rand()-.5)
      const z=d+edge
      const y=low(cap,u,z)-.041+(up+.022*rand())*[.4,.92,1.15,1.05,.74,.36,0][j]*Math.max(0,Math.min(1,Math.min(i,26-i)*.44))
      return [u,y,z]
    }))
 }
 for(let i=1;i<row.length;i++)for(let j=1;j<row[i].length;j++){
    const a=row[i-1],b=row[i],c=j<=3?blue:white
    tri(a[j-1],a[j],b[j],c,.035);tri(a[j-1],b[j],b[j-1],c,.035)
 }
 finish(cap)
 // 近づいたときだけ見える石粒の細かな色むら。実際の写真、文字、外部の画像は使用しない。
 let textured=false
 k.season(()=>{
  if(textured)return
  const mesh=k.scene.children.find(c=>c.name===rock.name&&c.isMesh)
  if(!mesh)return
  const material=mesh.material.clone()
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vStone;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvStone=position;')
    s.fragmentShader='varying vec3 vStone;\nfloat pinrock(vec3 a){vec3 p=fract(a*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec3 p=vStone;
     if(p.z<.33){
       vec3 cell=p*vec3(53.,46.,47.);
       float coarse=pinrock(floor(cell));
       float grain=pinrock(floor(cell*3.2));
       float fade=1.-smoothstep(.3,1.6,length(fwidth(cell)));
       diffuseColor.rgb*=(1.+fade*((grain-.5)*.62+(coarse-.43)*.27)+.036*sin(p.y*24.+p.x*14.));
       diffuseColor.rb+=vec2(.021,.006)*fade*step(.88,coarse);
     }else if(p.z>.355){
       float glint=smoothstep(.32,1.07,p.y-.04*sin(4.*p.x)-.03*sin(9.*p.x));
       diffuseColor.rgb+=vec3(.017,.026,.036)*glint;
     }`)
  }
  material.customProgramCacheKey=()=> 'court-basalt-grain-1'
  mesh.material=material;textured=true
 })
}
