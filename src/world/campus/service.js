// 描画に採用した高さと輪郭だけを保存する。棟のデータや地図の判定は書き換えない。
const roofs = new WeakMap()
const crownAt = (roof,x) => roof + (x+11.2)*.065
const pitchAt = (roof,x) => roof + 3.48 - (x-1.63)*.267

function onRoof(poly,u,v) {
  let inside = false
  for (let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const [x,z]=poly[j], [xx,zz]=poly[i]
    if (u>=Math.min(x,xx)-1e-7 && u<=Math.max(x,xx)+1e-7 &&
        v>=Math.min(z,zz)-1e-7 && v<=Math.max(z,zz)+1e-7 &&
        Math.abs((u-x)*(zz-z)-(v-z)*(xx-x)) < 1e-6) return true
    if ((z>v)!==(zz>v) && u<x+(v-z)*(xx-x)/(zz-z)) inside=!inside
  }
  return inside
}

// 建物番号とワールド座標から、該当する常設の屋根の標高を返す。
// 積雪、手すり、室外機は含めない。踊り場・階段は段ごとの床で扱う。
export function serviceHeight(site,index,x,z) {
  const h = roofs.get(site)
  if (!h || !Number.isFinite(x) || !Number.isFinite(z)) return null
  const u=(x-site.x)*site.c-(z-site.z)*site.s
  const v=(x-site.x)*site.s+(z-site.z)*site.c
  if (index===741) {
    if (!onRoof(h.passage,u,v)) return null
    // 渡り廊下の端には、上の棟の笠木と軒先がかぶさる。
    if (onRoof(h.coping,u,v)) return crownAt(h.main,u)
    if (v<=20.27 && u>=-11.52) return h.main-(u>=-11.48 ? .16 : .54)
    return h.link
  }
  if (index!==2 && index!==1356 && index!==1359 && index!==1393) return null
  if (index===1359 && (u< -4.4 || u>1.68 || v<15.88)) return null
  const front=onRoof(h.coping,u,v), back=onRoof(h.backWing,u,v)
  // 同じ場所で二つの軒が重なったら、高いほうの面で着地させる。
  if ((index===1356 || index===1393 || front || back) && onRoof(h.roofEdge,u,v)) return pitchAt(h.main,u)
  if (index===1356) return null
  if (front) return crownAt(h.main,u)
  if (index!==1359 && back) return h.back
  return null
}

// 学生サービスセンター。道に沿って u が増え、正面から道路に向かって v が増える。
// 斜面の上の歩道を高さの基準にし、下の扉と階段の両端は現地形に合わせる。
export default function build(k) {
  const { THREE, sites, section, box, beam, block, add, offset, heightAt } = k
  const site = sites.find(s => s.model === 'studentCenter')
  if (!site) return
  const road = heightAt(...offset(site, 0, 33.8))
  const group = name => section(name, site.x, site.z, site.angle, road)
  const hall = group('学生サービスセンター')
  const link = group('学生ホールからの渡り廊下')
  const snow = group('学生サービスセンターの屋根の雪')
  snow.seasons = ['winter']
  const ground = (x, z) => heightAt(...offset(hall, x, z)) - road
  const lower = Math.max(ground(-3.8, 17), ground(-1.15, 21.8)) + .08
  const foot = Math.max(ground(-4.2, 27.7), ground(2.9, 27.7)) + .045
  const deck = Math.max(foot + 1.22, lower + 2.65)
  const roof = deck + 3.48
  const crown = x => crownAt(roof,x)
  const wallTop = deck + .25
  const white = '#e6ecf3', shade = '#c8cacf', edge = '#d6d7d9', joint = '#aaaeb1'
  const trim = '#643233', red = '#8b4038', metal = '#272628', black = '#1d1f24'
  const stone = '#b9b8b4', brown = '#c59882', frame = '#afaead'
  const panes = ['#516267','#485863','#66767a','#55616a','#718082']
  const B = (...args) => box(hall, ...args)
  const line = (a, b, c = metal, radius = .031) => beam(hall, a, b, radius, c, 6)
  const slab = (left, right, low, high, back, front, color) =>
    B((left+right)/2, (low+high)/2, (back+front)/2, right-left, high-low, front-back, color)
  // 多角形の屋根・基礎を上下の面と側壁に分ける。上は片流れにも使う。
  function solid(g, outline, bottom, top, color) {
    const poly = outline.map(([x,z]) => new THREE.Vector2(x,z))
    if (THREE.ShapeUtils.isClockWise(poly)) poly.reverse()
    const vertices = [], tri = (a,b,c) => vertices.push(...a, ...b, ...c)
    const surface = h => poly.map(({x,y:z}) => [x, typeof h === 'number' ? h : h(x,z), z])
    const low = surface(bottom), high = surface(top)
    for (const [a,b,c] of THREE.ShapeUtils.triangulateShape(poly, [])) {
      tri(low[a],low[b],low[c])
      tri(high[a],high[c],high[b])
    }
    for (let i=0; i<poly.length; i++) {
      const j=(i+1)%poly.length
      tri(low[i],high[i],high[j])
      tri(low[i],high[j],low[j])
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geo.computeVertexNormals()
    add(g, geo, color)
  }
  // 位置は建物 741 の折れ曲がりに合わせる。道路側は目地の入った赤茶の壁。
  const passage = [[-56.92,17.64],[-30.89,17.44],[-30.86,20.34],[-11.16,20.19],
    [-11.18,17.95],[-24.52,18.05],[-24.55,13.44],[-33.02,13.51],[-52.14,13.65],[-56.95,13.69]]
  solid(link, passage, -5.45, wallTop, brown)
  solid(link, passage, wallTop, wallTop+.095, '#493e3c')
  function galleryEdge(a,b,front) {
    const [x,z] = passage[a], [xx,zz] = passage[b]
    const width = Math.hypot(xx-x,zz-z), c = (xx-x)/width, s = (zz-z)/width
    const part = (u,v,y,w,h,d,color,light=0) => box(link,x+c*u-s*v,y,z+s*u+c*v,w,h,d,color,Math.atan2(-s,c),0,0,light)
    part(width/2,.025,wallTop+.012,width+.09,.08,.16,'#494342')
    part(width/2,.012,wallTop-.63,width,.029,.045,'#805745')
    const n = Math.max(1,Math.round(width/4.8))
    for (let i=0; i<n; i++) {
      const u = (i+.5)*width/n
      part(u,.009,wallTop-1.98,width/n-.02,3.22,.022,i%3===1 ? '#c89b84' : '#c6977f')
      part(i*width/n+.12,.07,wallTop-1.88,.26,3.57,.126,'#bf937c')
      part(i*width/n+.261,.026,wallTop-1.98,.024,3.32,.043,'#91674f')
      if (!front) {
        part(u,.056,wallTop-1.42,width/n-.52,1.66,.089,'#685d55')
        part(u,.106,wallTop-1.42,width/n-.7,1.46,.046,panes[i%5],84+i*26)
        part(u,.141,wallTop-1.42,.07,1.5,.071,frame)
        part(u,.105,wallTop-2.27,width/n-.44,.066,.24,stone)
      }
    }
  }
  galleryEdge(0,1,false)
  galleryEdge(1,2,true)
  galleryEdge(2,3,true)
  galleryEdge(4,5,false)
  galleryEdge(5,6,false)
  // 手前の低い棟と、奥の片流れ屋根の棟。右端まで屋根の高さをそろえない。
  const backWing = [[1.56,-18.23],[5.27,-18.1],[10.79,-14.23],[18.18,-14.58],[18.35,.98],[1.56,.98]]
  solid(hall, backWing, -6.12, roof-1.82, white)
  solid(hall, backWing, roof-1.82, roof-1.68, red)
  const pitch = x => pitchAt(roof,x)
  const rightWing = [[1.63,.94],[15.25,.94],[15.25,13.5],[1.63,13.5]]
  const roofEdge = [[1.39,.69],[15.61,.69],[15.61,13.77],[1.39,13.77]]
  solid(hall, rightWing, -5.94, x => pitch(x)-.08, white)
  solid(hall, roofEdge, x => pitch(x)-.115, pitch, trim)
  slab(15.24,15.48,pitch(15.25)-.36,pitch(15.25)-.14,.74,13.7,edge)
  slab(-11.2,1.65,-5.96,roof-.46,-18.37,15.96,white)
  slab(-11.2,-4.29,-5.94,roof-.47,15.93,20.35,white)
  const upperWall=[[-11.23,-18.4],[1.68,-18.4],[1.68,20.458],[-11.23,20.458]]
  const coping=[[-11.31,-18.51],[1.76,-18.51],[1.76,20.51],[-11.31,20.51]]
  roofs.set(site,{passage,roofEdge,coping,backWing,main:road+roof,back:road+roof-1.68,link:road+wallTop+.095})
  solid(hall,upperWall,roof-.48,x=>crown(x)-.077,white)
  solid(hall,coping,x=>crown(x)-.079,crown,trim)
  B(1.589,roof+1.97,8.36,.263,.976,.942,edge)
  B(1.426,roof+1.91,8.36,.107,.784,.838,'#c1c1c2')
  slab(-11.48,-11.18,roof-.56,roof-.16,-18.56,20.27,red)
  slab(-11.52,-11.18,roof-.64,roof-.54,-18.56,20.27,'#877d77')
  slab(-11.31,-11.2,deck-.025,deck+.12,-18.37,20.31,red)
  // 正面の水平な目地、入口の厚い白壁と右端の空いた部分。
  slab(-11.21,-4.25,deck-.01,roof-.43,20.33,20.45,white)
  slab(-4.29,-.26,deck-.16,roof-.43,15.95,20.45,white)
  slab(-.27,1.65,deck+2.52,roof-.43,15.97,20.45,white)
  slab(1.34,1.65,deck-.11,deck+2.56,20.12,20.45,white)
  slab(-.28,1.4,deck+2.48,deck+2.53,16,20.39,'#bc937b')
  B(-5.75,deck+.009,20.457,10.98,.027,.026,joint)
  B(1.57,deck+.008,20.45,.22,.027,.024,joint)
  B(8.46,deck-.11,13.505,13.56,.026,.025,joint)
  B(8.46,roof-.98,13.505,13.56,.028,.025,'#c6c6c5')
  B(-10.36,wallTop-1.46,20.44,1.67,2.32,.27,brown)
  // 西面の連窓は、上下のガラスを分けて枠を一段外に出す。
  const run = 38.18, count = 27, bay = run/count
  B(-11.24,deck+1.82,.91,.14,2.27,run,'#5f5d5b')
  for (let i=0; i<count; i++) {
    const z = .91-run/2+(i+.5)*bay, light = [82,155,62,129,202,110][Math.floor(i/3)%6]
    B(-11.328,deck+1.45,z,.055,1.33,bay-.11,panes[i%5],0,0,0,light)
    B(-11.329,deck+2.55,z,.056,.72,bay-.11,panes[(i+3)%5],0,0,0,light)
    B(-11.397,deck+1.81,z-bay/2,.16,2.26,i%3 ? .085 : .146,frame)
    if (i%4===2) B(-11.367,deck+1.71,z,.026,1.82,.039,'#d1cec8')
  }
  for (const h of [.713,2.14,2.96]) B(-11.382,deck+h,.91,.184,.074,run+.06,frame)
  B(-11.406,deck+.61,.91,.19,.122,run+.05,'#776d61')
  // 斜面の下の既存棟に面する窓。棟の裏側では従来の数と大きさを保つ。
  function sash(x,y,z,w,h,angle,light) {
    const part = (v,dy,width,height,depth,c,l=0) =>
      B(x+Math.sin(angle)*v,y+dy,z+Math.cos(angle)*v,width,height,depth,c,angle,0,0,l)
    part(.016,0,w+.19,h+.18,.048,edge)
    part(.055,0,w+.062,h+.056,.073,'#808282')
    part(.097,0,w-.093,h-.11,.043,panes[light%5],light)
    part(.136,-h/2-.029,w+.24,.078,.16,frame)
    part(.116,h*.32,w,.058,.035,'#aeb0ae')
  }
  for (const [i,z] of [-13.1,-8.6,-4.1,1.25,5.75,10.25,14.75].entries())
    sash(-11.21,-2.36,z,1.26,1.67,-Math.PI/2,70+18*i)
  for (const [i,z] of [-11.65,-8.77,-4.2,-1.1].entries())
    sash(18.34+.011*(z-.98),-.04,z,1.2,1.73,Math.PI/2,73+i*38)
  for (const x of [-8.24,-2.52,.17]) for (const y of [-2.94,deck+.97])
    sash(x,y,-18.38,1.14,1.88,Math.PI,82+Math.floor(-x)*14)
  // 窓の周りの白い縁を厚くし、斜めから見た時にも奥行きを残す。
  for (const [i,x] of [-5.35,-3.68].entries()) {
    const y = deck+1.62
    B(x,y,20.477,1.22,1.94,.084,'#848786')
    B(x,y,20.532,1.058,1.79,.062,i ? '#384349' : '#566267',0,0,0,i ? 93 : 162)
    for (const s of [-1,1]) {
      B(x+s*.552,y,20.547,.057,1.87,.069,'#b9b8b5')
      B(x+s*.655,y,20.522,.112,2.034,.252,white)
    }
    B(x,y+.996,20.533,1.36,.11,.243,white)
    B(x,y-.974,20.575,1.35,.091,.295,edge)
    B(x,y-.887,20.568,1.142,.05,.107,frame)
  }

  // 玄関を平面に貼り付けず、下の扉と上の風除室の間を張り出す。
  function doors(x, y, z, width, height, angle=0, n=4) {
    const part = (u,h,v,w,d,t,c,l=0) =>
      B(x+u*Math.cos(angle)+v*Math.sin(angle),y+h,z-u*Math.sin(angle)+v*Math.cos(angle),
        w,d,t,c,angle,0,0,l)
    part(0,height/2,0,width+.12,height+.12,.13,black)
    const w=width/n
    for (let i=0;i<n;i++) {
      const u=(i+.5)*w-width/2
      part(u,height*.44,.079,w-.073,height*.76,.045,i===n-1 ? '#7e7970' : '#242f38',y===lower ? 0 : 49+i*12)
      part(u,height*.89,.079,w-.077,height*.125,.047,'#384249',70)
      part(u,.102,.099,w-.043,.145,.044,'#414042')
    }
    part(0,.022,.114,width+.04,.043,.2,'#9a9b99')
    for (const s of [-1,1]) {
      part(s*.102,1,.139,.031,.52,.05,frame)
      part(s*.102,1,.107,.033,.056,.082,edge)
    }
  }
  doors(-2.34,lower,15.988,3.7,2.28)
  doors(.692,deck,16.027,1.78,2.32,0,2)
  doors(1.682,deck,18.08,3.47,2.37,Math.PI/2)
  slab(-4.29,-.41,deck-.356,deck-.091,15.94,20.54,'#a8a9a9')
  slab(1.37,1.674,deck,deck+2.51,15.935,16.35,white)
  slab(1.37,1.674,deck,deck+2.51,19.814,20.29,white)
  slab(1.37,1.674,deck+2.348,deck+2.54,16.32,19.84,white)
  slab(-1.28,2.55,deck-.309,deck,15.87,22.86,edge)
  slab(-.26,2.43,deck-.021,deck+.012,17.19,22.85,'#dedbd4')
  slab(-1.286,2.566,deck-.347,deck-.271,22.752,22.869,'#979ca0')
  for (const z of [16.72,20.27]) {
    slab(-.32,.075,lower-.52,deck-.23,z-.24,z+.24,'#c1c1c2')
    block(hall,-.122,z,.4,.48,lower-.52,deck-.23)
  }
  block(hall,.635,19.365,3.83,6.99,deck-.31,deck)
  // 上の入口の袖壁は踊り場にだけ当てる。下の扉へ向かう通路は空ける。
  block(hall,-.77,18.205,1.02,4.49,deck-.16,deck+2.52)
  block(hall,1.51,20.284,.34,.331,deck,deck+2.52)
  block(hall,1.68,18.096,.179,4.074,deck,deck+2.52)
  // 玄関の右側の小窓と室外機。雪があっても見えるよう脚を分ける。
  const rightBase = ground(5.04,13.77)
  B(5.18,rightBase+1.064,13.53,.916,1.18,.149,'#949493')
  B(5.18,rightBase+1.064,13.632,.75,1.047,.098,metal)
  B(5.18,rightBase+1.064,13.705,.57,.875,.091,'#53606a',0,0,0,71)
  B(5.18,rightBase+.46,13.68,.966,.075,.278,frame)
  function vent(x,y,z,w=1.02) {
    B(x,y,z,w,.767,.447,'#d1d0c9')
    B(x,y,z+.228,w*.66,.61,.046,'#a1a09a')
    for(let i=0;i<6;i++) B(x,y-.246+i*.098,z+.259,w*.7,.029,.048,'#d8d8d1')
    for (const s of [-1,1]) B(x+s*w*.363,y-.471,z,.102,.246,.495,'#85847f')
    slab(x-w*.55,x+w*.55,ground(x,z)-.189,y-.575,z-.301,z+.303,stone)
  }
  vent(6.75,rightBase+.769,13.87)
  vent(-6.22,Math.max(lower+.63,ground(-6.22,20.79)+.62),20.744,.81)
  B(-5.166,lower+.83,20.594,.889,1.661,.4,'#cccbc7')
  B(-5.166,lower+.928,20.81,.754,1.35,.065,'#dadad6')
  B(-5.437,lower+1.29,20.854,.087,.132,.05,'#727274')
  slab(-5.648,-4.684,lower-.276,lower+.07,20.396,20.85,stone)
  for (const z of [16.72,20.27]) {
    B(-.52,lower+1.31,z,.473,.508,.396,shade)
    B(-.52,lower+1.27,z+.226,.416,.237,.063,'#858580')
    B(-.465,lower+1.029,z,.62,.069,.395,'#96979a')
  }
  // 壁に沿って折れた排水管と角形の通気口。
  function pipe(points,r=.055,color=edge) {
    for(let i=1;i<points.length;i++) line(points[i-1],points[i],color,r)
  }
  pipe([[-11.24,wallTop+.12,20.564],[-10.97,wallTop+.12,20.564],[-10.97,deck+.49,20.57],
    [-10.52,deck+.49,20.57],[-10.52,deck-.301,20.618],[-9.51,deck-.301,20.618],[-9.51,lower-.39,20.618]],.092)
  pipe([[-6.52,lower+.77,20.603],[-6.52,deck-.028,20.603],[-2.84,deck-.028,20.603],[-2.84,deck+2.588,20.603]])
  pipe([[-5.435,lower+1.51,20.559],[-5.435,deck-.125,20.559],[-4.348,deck-.125,20.559]],.023)
  for (const [x,y] of [[-8.96,deck+2.19],[-6.93,deck+2.11],[-8.78,deck-.905]]) {
    B(x,y,20.543,.394,.465,.236,'#b7bbbf')
    B(x,y+.024,20.664,.384,.417,.182,edge)
    B(x,y-.178,20.672,.27,.072,.095,'#999ca0')
  }
  for (const [x,r] of [[-8.49,.099],[-7.31,.056]]) {
    line([x,roof-.793,20.433],[x,roof-.793,20.68],edge,r+.028)
    line([x,roof-.793,20.675],[x,roof-.793,20.706],metal,r)
  }
  B(-.959,deck+2.41,20.501,.388,.386,.132,'#505053')
  for(let i=0;i<4;i++) B(-.959,deck+2.301+i*.072,20.581,.342,.032,.045,metal)
  // 黒い手すりは、角の丸み・支柱・腰の低い補助手すりを別々に作る。
  function railing(a, b, spacing=1.22, low=false, fill=false) {
    const [x,y,z]=a, [xx,yy,zz]=b
    const point = (t,h) => [x+(xx-x)*t, y+(yy-y)*t+h, z+(zz-z)*t]
    const length = Math.hypot(xx-x,zz-z)
    const posts = Math.ceil(length/spacing), radius = .037
    // 段差に合わせて手すりの高さを分ける。下の通路の頭上には空きを残す。
    const segments = Math.max(1,Math.ceil(Math.abs(yy-y)/.45))
    for (let i=0;i<segments;i++) {
      const [u,,v] = point((i+.5)/segments,0)
      const h1 = point(i/segments,0)[1], h2 = point((i+1)/segments,0)[1]
      block(hall,u,v,length/segments,2*radius,Math.min(h1,h2)-.04,Math.max(h1,h2)+1.019+radius,
        Math.atan2(z-zz,xx-x))
    }
    line(point(0,1.019),point(1,1.019),metal,radius)
    for (let i=0;i<=posts;i++) {
      const t=i/posts
      line(point(t,-.079),point(t,1.023),metal,.026)
      line(point(t,-.042),point(t,.074),'#59595a',.045)
    }
    if (low) line(point(0,.637),point(1,.637),metal,.024)
    if (fill) {
      line(point(0,.155),point(1,.155),metal,.019)
      const count = Math.ceil(length/.21)
      for (let i=1;i<count;i++) line(point(i/count,.155),point(i/count,1.012),metal,.014)
    }
  }
  railing([2.437,deck,16.18],[2.437,deck,22.791],1.4,false,true)
  railing([1.641,deck,16.18],[2.438,deck,16.18],1.2,false,true)
  railing([1.088,deck,22.799],[2.44,deck,22.799],1,false,true)
  railing([-1.18,deck,20.39],[-1.18,deck,22.799],1.25,false,true)
  // 二つの階段は手前で同じ高さにつながる。下り側では地面に段鼻が隠れないようにする。
  function stairs(left,right,start,end,from,to,upper) {
    const center=(left+right)/2, width=right-left
    const count=Math.max(6,Math.round(Math.abs(to-from)/.171))
    const step=(end-start)/count, rise=(to-from)/count
    // 描画と足元の判定で段板の奥行きをそろえる。段の境目でも足が地面に抜けない。
    const depth=step+.006
    const levels=[]
    for (let i=0;i<count;i++) {
      const h=from+(i+(upper?1:0))*rise, z=start+(i+.5)*step
      const base = upper ? h : Math.max(h, ground(right,z)+.044, ground(left,z)+.044)
      levels.push(base)
      B(center,base-.154,z,width,.308,depth,upper ? '#bfbbb4' : '#b4b1ac')
      B(center,base-.029,z,width+.026,.059,step+.028,upper ? '#aa7554' : '#d3d1c8')
      B(center,base-.063,z+(upper ? 1 : -1)*step/2,width-.013,.033,.044,upper ? '#825335' : '#7e7b74')
      if (upper) {
        // 冬は左半分に雪が残り、右半分だけ木の段鼻が見える。
        box(snow,center-.598,base+.021,z,1.09,.095,step+.051,'#e7ecf2')
        box(snow,center-.607,base-.063,z+step*.484,1.08,.128,.101,'#d9e0e8')
      } else {
        B(center,base+.008,z-step*.46,width-.23,.018,.032,'#8c8a85')
      }
      block(hall,center,z,width,depth,base-.309,base)
    }
    const dh=levels.at(-1)-levels[0], dz=end-start-step
    // 上りも下りも手すりは両側だけ。通りから踊り場まで中央を歩けるようにする。
    for (const x of [left+.079,right-.079]) {
      B(x,(levels[0]+levels.at(-1))/2-.275,(start+end)/2,
        .181,.381,Math.hypot(dh,dz)+step,edge,0,-Math.atan2(dh,dz))
      railing([x,levels[0],start+.02],[x,levels.at(-1),end-.023],1.36,true)
    }
    for (const x of [left+.08,right-.08]) {
      const near = levels.at(-1)
      railing([x,near,end-.024],[x,near,27.876],1.4)
    }
  }
  stairs(-1.26,1.17,22.86,25.86,deck,foot,true)
  stairs(-4.402,-1.53,21.76,25.86,lower,foot,false)
  // 低い側の短い踊り場。既存の通路は残したまま、段と接する床だけを足す。
  slab(-4.39,-1.141,lower-.32,lower,16.026,21.764,stone)
  block(hall,-2.765,18.897,3.25,5.74,lower-.32,lower)
  slab(-4.5,3.212,foot-1.48,foot,25.86,27.985,'#b9b8b3')
  slab(1.17,3.212,foot-.342,foot,23.716,25.86,'#c2c2c0')
  slab(2.734,3.117,lower-.4,foot-.32,23.876,24.205,shade)
  block(hall,-.644,26.9225,7.712,2.125,foot-1.48,foot)
  block(hall,2.191,24.788,2.042,2.144,foot-.342,foot)
  block(hall,2.925,24.041,.383,.329,lower-.4,foot-.32)
  railing([-4.318,lower,20.45],[-4.318,lower,21.775],1.54)
  railing([1.223,foot,23.794],[3.122,foot,23.794],1.1)
  railing([3.115,foot,23.794],[3.115,foot,27.887],1.4)
  // 案内板は黒い支柱と二枚の案内面まで。実在の文字や記号は入れない。

  const signX=1.81, signZ=27.74, turn=-.71
  const sign = (u,y,v,w,h,d,color) =>
    B(signX+u*Math.cos(turn)+v*Math.sin(turn), foot+y,
      signZ-u*Math.sin(turn)+v*Math.cos(turn), w,h,d,color,turn)
  for (const s of [-1,1]) {
    sign(.712*s,1.276,0,.11,2.56,.118,metal)
    sign(.712*s,.061,0,.202,.116,.206,'#655d56')
  }
  sign(0,1.943,0,1.355,1.218,.104,'#322f31')
  for (const side of [-1,1]) for (let j=0;j<2;j++) {
    const y = 1.555+j*.361
    sign(0,y,side*.064,1.252,.314,.028,'#dbd7c0')
    sign(-.486,y,side*.081,.19,.17,.014,j ? '#9d5d49' : '#928568')
    sign(.106,y,side*.081,.903,.107,.014,j ? '#9daba0' : '#b3b29f')
  }
  block(hall,signX,signZ,1.54,.15,foot,foot+2.558,turn)
  // 踊り場の小さな雪面。外側は庇のように下へ回り込み、除雪した段は塞がない。
  solid(snow, [[1.15,23.79],[2.33,23.7],[3.29,23.87],[3.31,25.91],[3.14,27.96],
    [2.205,28.1],[1.31,27.98],[1.147,26.58]],foot-.1,
    (u,v)=>foot+.059+.22*Math.pow((v-28)/4.4,2)+.049*Math.cos(u*8+v*1.5),'#e7f2fa')
  // 雪庇と風下の吹きだまりだけは冬の追加形状にする。
  const cornice = [[-3.69,20.05],[-3.09,19.85],[-1.69,19.79],[-.69,19.96],[-.62,20.49],
    [-.95,20.59],[-1.05,20.73],[-1.39,20.74],[-1.64,20.83],[-1.92,20.79],
    [-2.16,20.63],[-2.41,20.58],[-2.8,20.56],[-3.46,20.49]]
  solid(snow,cornice,(x,z)=>crown(x)-.022-1.18*Math.max(0,z-20.52),
    (x,z)=>crown(x)+.022+Math.max(0,1-Math.abs(x+1.71)*.46)*.115,'#e6ecf3')
  const drift=[[-14.56,19.87],[-14.21,18.71],[-13.48,18.51],[-12.89,18.31],
    [-11.13,18.22],[-11.13,20.068],[-12.38,20.112],[-13.44,20.042]]
  const crest=(x,z)=>wallTop+.166+.711*Math.max(0,1-Math.abs(x+11.82)*.42)*Math.max(.23,1-Math.abs(z-19.31)*.55)
  solid(snow,drift,wallTop+.053,crest,'#e4ebf2')
  k.ball(snow,-11.914,wallTop+.489,19.207,.94,.506,.846,'#e7eef5',1)
  k.ball(snow,6.752,rightBase+1.184,13.874,.574,.15,.278,'#ecf0f4',1)

}
