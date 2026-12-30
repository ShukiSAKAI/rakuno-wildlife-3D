// 中央館脇の生垣、校舎沿いの針葉樹、講堂前の刈り込み。
// 幹・枝・葉は通年。細枝の間を埋める葉と、冬囲い・枝上の雪を季節で入れ替える。
export default function build(k) {
  const { THREE, sites, section, path, local, offset, heightAt, add } = k;
  const tau = Math.PI * 2;
  let seed = 395178;
  function rand(lo, hi) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return lo + (hi - lo) * (seed / 4294967296);
  }
  const vary = n => rand(-n, n);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const shift = ([x,y,z], dx,dy,dz) => [x+dx, y+dy, z+dz];
  function polar([x,y,z], a, r, h, w = 0) {
    const c = Math.cos(a), s = Math.sin(a);
    return [x+c*r-s*w, y+h, z+s*r+c*w];
  }
  const colors = new Map();
  function paint(tone) {
    if (!colors.has(tone)) colors.set(tone, new THREE.Color(tone));
    return colors.get(tone);
  }
  const select = tones => tones[Math.floor(rand(0, tones.length))];
  const bark = [0x675950,0x7d6759,0x6e5b50];
  const cedars = [0x766455,0x6d5b50,0x696051,0x716254];
  const needles = [0x58715d,0x526d5a,0x60765b,0x5c7259];
  const snow = 0xeef7ff;
  const straw = 0xc2a47a;

  // 自前の枝分かれと粒状の濃淡。左下は密な葉、右下は針葉樹の一枝、
  // 左上は縁がほぐれた葉の房、右上は低木の冬芽。白い部分には幹や縄を割り当てる。
  function foliageMap() {
    const size=512, half=size/2, data=new Uint8Array(size*size*4);
    let state=18429;
    const noise=()=>((state=(Math.imul(22695477,state)+1)>>>0)/4294967296);
    const grain=Float32Array.from({length:65536},noise);
    function cloud(x,y,stride) {
      const i=x/stride,j=y/stride,a=Math.floor(i),b=Math.floor(j);
      const u=i-a,v=j-b;
      const lo=grain[(a+b*251)%65536], hi=grain[(a+(b+1)*251)%65536];
      return (lo+(grain[(a+1+b*251)%65536]-lo)*u)*(1-v)
        +(hi+(grain[(a+1+(b+1)*251)%65536]-hi)*u)*v;
    }
    function dot(x,y,level,alpha) {
      const i=(y*size+x)*4;
      data[i]=data[i+1]=data[i+2]=Math.min(255,Math.max(0,level));
      data[i+3]=alpha;
    }
    for(let y=0;y<half;y++) for(let x=0;x<half;x++) {
      const a=cloud(x,y,18), b=cloud(x,y,6), c=cloud(x,y,2), d=noise();
      const grain=.22*a+.31*b+.29*c+.18*d;
      const light=128+119*grain+54*(d-.5);
      const r=Math.hypot((x-128)/96,(y-129)/104);
      const opacity=grain>.341 ? 255 : 0;
      dot(x,y,x<27&&y<27 ? 255:light,x<27&&y<27 ? 255:opacity);
      dot(x,y+half,light+18,grain>.387&&r<.86+(grain-.5)*1.62 ? 255:0);
      dot(x+half,y,184,0);
      dot(x+half,y+half,205,0);
    }
    // 同じ軸から左右へ小枝を伸ばし、その先の短い葉で輪郭を作る。
    function line(x,y,X,Y,r,s,level,top=0) {
      const n=Math.max(1,Math.ceil(Math.hypot(X-x,Y-y)));
      for(let i=0;i<=n;i++) {
        const f=i/n,a=x+(X-x)*f,b=y+(Y-y)*f,w=r+(s-r)*f;
        for(let j=Math.floor(b-w);j<=b+w;j++)for(let k=Math.floor(a-w);k<=a+w;k++) {
          if(j<4||k<4||j>251||k>251||(j-b)**2+(k-a)**2>w*w)continue;
          dot(k+half,j+top,level*(.91+.18*noise()),255);
        }
      }
    }
    line(128,4,130,242,3.4,1.5,128);
    for(let q=0;q<17;q++)for(const sign of [-1,1]) {
      const y=9+q*12+noise()*11;
      const dx=sign*(.58+.37*noise())*Math.min(105,21+(220-y)*.63);
      const dy=Math.min(244-y,38+noise()*38);
      line(128,y,128+dx,y+dy,3,1.3,162);
      for(let j=0;j<=13;j++){
        const f=j/14, x=128+dx*f, z=y+dy*f;
        const reach=6+noise()*17, dir=(j%2?-.55:1.06)+noise()*.46;
        const X=x+sign*reach*dir, Z=z+reach*(1.19-.66*dir);
        const l=148+noise()*99;
        line(x,z,X,Z,2.6,1.3,l);
        for(let s=0;s<6;s++){
          const u=s/6,a=x+(X-x)*u,b=z+(Z-z)*u;
          line(a,b,a+sign*(noise()*13-3),b+noise()*10,1.46,.62,l+11);
        }
      }
    }
    for(let i=0;i<22;i++) {
      const x=55+noise()*146, y=104+noise()*65, edge=(x-128)*.31;
      line(128+(noise()-.5)*80,8,x,y,2.7,1.3,159,half);
      for(let j=0;j<7;j++){
        const X=x+edge+(noise()-.5)*65, Y=y+38+noise()*54;
        line(x,y,X,Y,1.55,.7,163+noise()*80,half);
        line((x+X)*.5,(y+Y)*.5,X+noise()*26-13,Y+noise()*20,1.1,.7,201,half);
      }
    }
    const map=new THREE.DataTexture(data,size,size);
    map.colorSpace=THREE.SRGBColorSpace;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.magFilter=THREE.LinearFilter;
    map.generateMipmaps=true;
    map.needsUpdate=true;
    return map;
  }
  function tex(p,tile,u,v) {
    p.uv=[((tile%2)+.018+.964*u)*.5,((tile>>1)+.018+.964*v)*.5];
    return p;
  }
  const solid=[.023,.023];
  const maps=new Map(), foliage=[];
  function applyMap(){
    // 結合後の専用メッシュにのみ適用。ほかの木や建物の共用材質は触らない。
    const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,
      map:foliageMap(),alphaTest:.32});
    for(const [name,{uv,cedar}] of maps){
      const mesh=k.scene.getObjectByName(name);
      if(!mesh || mesh.geometry.attributes.position.count*2!==uv.length)continue;
      mesh.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      mesh.material=mat;
      if(cedar.length) {
        const color=mesh.geometry.attributes.color;
        foliage.push({color,base:color.array.slice(),cedar});
      }
    }
    maps.clear();
  }
  // 冬に褐色になる常緑樹は暖かい季節に緑を戻す。幹と縄の色は変えない。
  let previous=0;
  if(k.season && k.scene) k.season(season=>{
    if(maps.size) applyMap();
    const green=({spring:.87,summer:1,autumn:.59})[season] || 0;
    if(previous===green) return;
    for(const {color,base,cedar} of foliage){
      for(const face of cedar) for(let i=face;i<face+9;i+=3) {
        color.array[i]=base[i]*(1-.53*green);
        color.array[i+1]=base[i+1]*(1+.89*green);
        color.array[i+2]=base[i+2]*(1-.23*green);
      }
      color.needsUpdate=true;
    }
    previous=green;
  });

  // 同じ場所・同じ季節の枝葉を一つの形状に収める。薄い小枝や葉の裏も描く。
  function layer(name, site, seasons) {
    const g = section(name, site.x, site.z, site.angle);
    g.mode = 'plain';
    g.double = true;
    if (seasons) g.seasons = seasons;
    const xyz = [], rgb = [], uv = [], cedar = [];
    function face(a,b,c,tone,l=1,m=l,n=l) {
      const col = paint(tone);
      if(cedars.includes(tone)) cedar.push(rgb.length);
      xyz.push(...a, ...b, ...c);
      uv.push(...(a.uv||solid), ...(b.uv||solid), ...(c.uv||solid));
      rgb.push(col.r*l,col.g*l,col.b*l, col.r*m,col.g*m,col.b*m, col.r*n,col.g*n,col.b*n);
    }
    function finish() {
      if (!xyz.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
      geo.computeVertexNormals();
      maps.set(name,{uv:new Float32Array(uv),cedar:Uint32Array.from(cedar)});
      add(g, geo, null);
    }
    return {g, face, finish};
  }

  // 幹は細くなる多角柱。細い枝先と雪囲いの縄は幅の変わる帯にする。
  function stick(layer, p, q, r, end, tone, sides=4) {
    const axis = new THREE.Vector3().fromArray(q).sub(new THREE.Vector3().fromArray(p)).normalize();
    const ref = Math.abs(axis.x)<.8 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,0,1);
    const across = ref.cross(axis).normalize();
    const side = new THREE.Vector3().crossVectors(axis, across);
    const leg = (p, s, d) => [p[0]+d.x*s,p[1]+d.y*s,p[2]+d.z*s];
    let a, b;
    for (let i=0; i<=sides; i++) {
      const t = tau*i/sides;
      const d = across.clone().multiplyScalar(Math.cos(t)).addScaledVector(side,Math.sin(t));
      const c = leg(p,r,d), e = leg(q,end,d);
      if (i) {
        const l = rand(.83,1.06);
        layer.face(a,c,b,tone,l,l,l*1.09);
        layer.face(c,e,b,tone,l,l*1.09,l*1.09);
      }
      a=c; b=e;
    }
  }
  function strand(layer, a, b, r, end, angle, tone) {
    const p=polar(a,angle,-r,0), q=polar(a,angle,r,0), s=polar(b,angle,-end,0);
    layer.face(p,q,s,tone,.77,.85,1.13);
    if (end>0) layer.face(q,polar(b,angle,end,0),s,tone,.85,1.04,1.13);
  }
  function cord(layer, a,b, radius) {
    const al=shift(a,0,-radius,0), ah=shift(a,0,radius,0);
    const bl=shift(b,0,-radius,0), bh=shift(b,0,radius,0);
    layer.face(al,ah,bl,straw,.83,1.18,.83);
    layer.face(ah,bh,bl,straw,1.18,1.18,.83);
  }
  function frame(cold, p, h, r, closed) {
    const tilt=rand(0,1.3), count=closed?3:4;
    const bottom = r*1.21, top = closed?-.055:r*.29;
    const high=h*(closed?1.095:.98);
    for(let j=0;j<count;j++) {
      const a=tilt+j*tau/count;
      const foot=polar(p,a,bottom,0);
      foot[1]=heightAt(...offset(cold.g,foot[0],foot[2]))-.08;
      stick(cold,foot,polar(p,a,top,high),.022,.015,straw);
    }
    for(const f of closed?[.41,.65,.915]:[.39,.68]) {
      const y=f*high;
      const w=bottom+(top-bottom)*(y+.13)/(high+.13)+.022;
      let a=polar(p,tilt,w,y);
      for(let i=1;i<=10;i++){
        const b=polar(p,tilt+tau*i/10,w,y+vary(.016));
        cord(cold,a,b,.01);
        a=b;
      }
    }
  }

  // 枝の芯と左右の縁を別々の高さに置く。葉は枝の向きに沿う立体の扇形。
  function spray(layer,p,angle,length,w,rise,tone,light,split) {
    const roll=split ? vary(.46) : rand(.49,.98)*(Math.sin(angle)>0?1:-1);
    const bend=vary(.21);
    let last;
    const steps=split?2:1;
    for(let j=0;j<=steps;j++){
      const f=j/steps, width=w*(j===1 ? 1.45:1.14);
      const strip=[-1,0,1].map(side=>{
        const h=f*rise+w*(Math.sin(f*2.9)*.28+side*roll-.22*Math.abs(side));
        return tex(polar(p,angle,f*length,h,width*side+bend*w*f),1,(side+1)*.5,f);
      });
      if(last) for(let i=0;i<2;i++){
        const l=light*(.71+.33*f);
        layer.face(last[i],strip[i],last[i+1],tone,l*.72,l,l*.8);
        layer.face(last[i+1],strip[i],strip[i+1],tone,l*.8,l,l*1.13);
      }
      last=strip;
    }
  }

  // 傾きの異なる房を重ねて葉の切れ目を作る。冬の枝にも使う。
  function tuft(layer,p,a,rise,w,lean,tone,l,tile=2) {
    const v=(x,y)=>tex(polar(p,a,lean*y,rise*(y-.46),(x-.5)*w*2),tile,x,y);
    const a0=v(0,0),b0=v(1,0),a1=v(0,1),b1=v(1,1);
    const c=tex(polar(p,a,lean*.5+w*.32,rise*.04),tile,.5,.5);
    layer.face(a0,a1,c,tone,l*.67,l*1.1,l);
    layer.face(a1,b1,c,tone,l*1.1,l*1.16,l);
    layer.face(b1,b0,c,tone,l*1.16,l*.72,l);
    layer.face(b0,a0,c,tone,l*.72,l*.67,l);
    return c;
  }

  // 枝の段は輪ごとに方位をずらす。下段は幹の近くを空け、上段は小枝を立てる。
  function tree(layer,p,{h,r,first,tiers,arms,lean=0,deep=.9,flat=false,tones=needles}) {
    const wood=select(bark), color=select(tones), twist=rand(0,tau);
    const foot=shift(p,0,-.22,0), knee=shift(p,lean*.43,h*.43,.014*h*Math.sin(twist+1.72));
    const tip=shift(p,lean*.97,h*.97,.031*h*Math.sin(twist+3.88));
    // 枝の根元は実際の幹の折れ線上に取る。傾いた幹でも途中に隙間を作らない。
    const stem = f => f<.43 ? mix(foot,knee,(h*f+.22)/(h*.43+.22)) : mix(knee,tip,(f-.43)/.54);
    const waist = Math.max(.052,r*(flat ? .055:.066));
    stick(layer,foot,knee,waist*1.19,waist*.78,wood,7);
    stick(layer,knee,tip,waist*.8,.017,wood,6);
    for (let j=0;j<tiers;j++) {
      const t=j/tiers, level=first+(.98-first)*t;
      const span = r*(1-Math.pow(t,flat?1.45:1.76)*.92)*(j===0? .85:1);
      const n = arms-(j>tiers-3?2:0);
      // 樹冠の内側は斜めに立つ芽でつなぎ、下枝のすき間には幹をのぞかせる。
      if(j) for(let i=0;i<2;i++) {
        const a=twist+j*2.83+i*2.7;
        const origin=polar(stem(level),a,span*.072,h*.21/tiers);
        tuft(layer,origin,a,h*1.36/tiers,span*.51,r*.095,color,.97,1);
      }
      for (let i=0;i<n;i++) {
        const a=twist+j*2.397+tau*i/n+vary(.16);
        const start=stem(level+vary(.02));
        const length=Math.min(r*.948,span*rand(.79,1.19));
        const up=h*(flat? .052:.095)*rand(.45,1.34);
        const bend=polar(start,a,length*.48,up*.66+vary(.19),vary(.12));
        if (j<3) {
          const thick=waist*rand(.26,.5);
          stick(layer,start,bend,thick,thick*.46,wood,3);
        } else {
          strand(layer,start,bend,.032,.014,a+1.1,wood);
        }
        const w=length*rand(.275,.428)*deep;
        const shade=(.72+.46*t)*rand(.78,1.21);
        const next=rand(0,1)<.28?select(tones):color;
        const join=mix(start,bend,j<2? .75:.31);
        const reach=length*(j<2? .725:.91);
        spray(layer,join,a,reach,w,up*.68+vary(.14),next,shade,true);
        spray(layer,mix(join,bend,.72),a+rand(.23,.59)*(i%2?1:-1),reach*.68,w*.74,
          up*rand(.34,1.33),next,shade*.91,false);
      }
    }
    for (let i=0;i<5;i++)
      spray(layer,stem(.865),i*tau/5+twist,r*.25,r*.14,h*rand(.09,.145),color,1.06,false);
  }

  // 刈り込みの芯。縦に連なる小さな隆起で、隣り合う木の境に陰を残す。
  function crown(layer,p,h,r,tone,profile,n,tilt=0) {
    const spin=rand(0,tau), rib=Array.from({length:n},()=>rand(.88,1.09));
    const point=(a,f,w=0,side=0) => polar(shift(p,tilt*f,0,0),a,r*w,h*f,r*side);
    let last, band=0;
    for(const [f,s] of profile) {
      const ring=rib.map((flute,i)=>tex(point(spin+i*tau/n+vary(.075),f+vary(.017),
        s*flute*rand(.94,1.048)),0,(i%2 ? .86:.14)+.055*Math.sin(i+f),band%2 ? .94:.14));
      band++;
      for(let i=0;i<n;i++) {
        const j=(i+1)%n;
        const light=rand(.74,1.19)*(.63+.5*f);
        if(last) {
          layer.face(last[i],ring[i],last[j],tone,light*.78,light,light*.89);
          layer.face(last[j],ring[i],ring[j],tone,light*.79,light,light*.93);
        } else {
          layer.face(tex(point(0,Math.max(.02,f-.08)),0,.5,.06),ring[i],ring[j],tone,.54);
        }
      }
      last=ring;
    }
    for(let i=0;i<n;i++)
      layer.face(tex(point(0,1),0,.64,.86),last[(i+1)%n],last[i],tone,1.14,1,.91);
    return point;
  }
  function hedge(layer,cold,p,h,r) {
    const tone=select(cedars);
    const profile=[[.016,.57],[.15,.8],[.39,.9],[.68,.87],[.81,.76],[.928,.59],[.97,.37]];
    const point=crown(layer,p,h,r,tone,profile,9,vary(.14));
    const wood=select(bark), phase=rand(0,tau);
    stick(layer,shift(p,0,-.21,0),shift(p,0,h*.54,0),r*.071,r*.037,wood,5);
    for(let i=0;i<8;i++) {
      const a=phase+i*tau/8;
      const foot=point(0,.05), fork=point(a,.18,.41), bud=point(a+.21,.32,.77);
      strand(layer,foot,fork,.056,.033,a+1.11,wood);
      strand(layer,fork,bud,.039,.01,a+1.21,wood);
    }
    // 周りの小枝が上に伸びる。天端は尖らせず、長い枝も芯の高さを大きく超えない。
    for(let j=0;j<profile.length;j++) {
      const [f,s]=profile[j], count=j===6?5:9;
      for(let i=0;i<count;i++) {
        const a=phase+tau*i/count+1.79*j+vary(.13);
        const y=f+vary(j===6? .016:.035);
        const size=j===6? .133:j>=4? .186:j===0? .207:.27;
        const w=r*rand(.41,.61)*Math.max(.51,s*1.12);
        const depth=s*rand(.966,1.13);
        const root=point(a,y+(j===0 ? .024:0),depth);
        const bud=tuft(layer,root,a,h*size,w,r*(j>=4?-.19:.13),select(cedars),rand(.91,1.31),(i+j)%3===0 ? 1:2);
        const start=(j+Math.floor(phase*5))%(j===6 ? 5:4);
        if(j>=4 && (i===start || i===start+5)) {
          const f=.74+.24*Math.sin(a*19+phase*4);
          cap(cold,shift(bud,0,.012+.019*Math.sin(a*7),0),w*.48*f,w*.56*f,
            rand(.052,.091),a,5,.092*f);
        }
      }
    }
  }

  // 粒状の冠雪。広がる枝の上を薄く覆い、縁に厚みを残す。
  function cap(cold,p,r,d,h,angle=0,sides=7,fall=0) {
    const top=shift(p,0,h,0);
    const rim=Array.from({length:sides},(_,i)=>{
      const a=tau*i/sides;
      const edge=polar(p,angle,Math.cos(a)*r*rand(.82,1.08),h*vary(.31)-Math.cos(a)*fall,Math.sin(a)*d*rand(.86,1.12));
      if (sides===5 || sides===6) return tex(edge,2,.5+.45*Math.cos(a),.5+.45*Math.sin(a));
      return edge;
    });
    // 雪の肩を丸める。樹冠の端の小さな雪は粒状の縁にする。
    const rounded=sides===9;
    const arc=rounded ? rim.map(q=>shift(mix(top,q,.68),0,h*.34,0)):rim;
    const bottom=shift(p,0,-h*.64,0);
    const l=sides===5||sides===6 ? 1.29:1;
    if(l>1){tex(top,2,.5,.5);tex(bottom,2,.5,.5);}
    for(let i=0;i<sides;i++) {
      const j=(i+1)%sides,a=rim[i],b=rim[j];
      cold.face(top,arc[j],arc[i],snow,l,l*.94,l*.99);
      if(rounded){
        cold.face(arc[i],arc[j],a,snow,.99,.96,.92);
        cold.face(arc[j],b,a,snow,.96,.91,.92);
      }
      cold.face(bottom,a,b,snow,l*.69,l*.92,l*.94);
    }
  }
  function clipped(layer,cold,p,h,r,iced,closed) {
    const shade=select(needles);
    const profile=[[.08,.64],[.21,.92],[.36,.94],[.51,.85],[.66,.74],[.78,.59],[.88,.42],[.952,.22]];
    const point=crown(layer,p,h,r,shade,profile,11,vary(.064));
    stick(layer,shift(p,0,-.2,0),shift(p,0,h*.48,0),r*.113,r*.055,select(bark),5);
    for(let j=1;j<profile.length;j++) {
      const [f,s]=profile[j];
      const count=12-Math.max(0,j-4)*2;
      for(let i=0;i<count;i++) {
        const a=tau*i/count+j*1.53+vary(.08);
        const w=rand(.24,.37)*Math.max(.6,s);
        const y=f+vary(.034), reach=s*rand(1.01,1.2);
        const a1=tex(point(a,y-.033,.73*s,-w),0,.12,.14),a2=tex(point(a,y-.015,.75*s,w),0,.92,.14);
        const b=tex(point(a,y+.044,reach*.88),0,.53,.82);
        const tip=tex(point(a,y+vary(.017),reach),0,.46,.47);
        const l=rand(.91,1.31);
        layer.face(a1,tip,b,shade,l*.61,l*.96,l*1.11);
        layer.face(b,tip,a2,shade,l*1.16,l,l*.64);
        layer.face(a1,b,a2,shade,l*.75,l*1.19,l*.92);
        if(i%4===0) tuft(layer,point(a,y+.007,reach*.89),a,h*.184,r*.44*reach,-r*.17,shade,1.07);
        if(i%2===0) layer.face(b,tip,tex(point(a,y+.013,reach*.97,w*.79),0,.81,.54),shade,l,l*.86,l*1.14);
        if(rand(0,1)<iced*(f<.5? .36:f<.76? .94:1.12)) {
          cap(cold,point(a,y+.041,reach*.93),r*(.15+.117*iced),w*r*(.95+.4*iced),h*.046,a,6,h*.071);
        }
      }
    }
    cap(cold,point(0,.984),r*.344,r*.38,.062+.111*iced);
    frame(cold,p,h,r,closed);
  }

  // 講堂の左右の低木。幹は根元から分け、冬は細い枝の隙間を残して束ねる。
  function shrub(court,warm,cold,p,h,r,cover) {
    const tone=select([0x59463b,0x614734,0x694d3f]);
    const spin=rand(0,tau);
    const crest=polar(p,spin,r*.56*(1-cover),h*1.043);
    const lip=polar(p,spin,r*.58,h*.967);
    for (let i=0;i<10;i++) {
      const a=spin+i*tau/10+vary(.13);
      const stem=polar(p,a,r*rand(.08,.38),-.084);
      const elbow=polar(p,a+.17,r*rand(.26,.55),.32*h);
      const split=polar(p,a-.13,r*rand(.48,.83),h*rand(.54,.67));
      const b=polar(p,a,r*rand(.65,.99),h*rand(.72,.85));
      const w=rand(.018,.029);
      strand(court,stem,elbow,w*1.33,w,a,tone);
      strand(court,elbow,split,w,w*.77,a+.33,tone);
      strand(cold,split,b,w*.89,w*.61,a,tone);
      strand(cold,split,polar(p,a+.48,r*.72,h*.91),.019,0,a-.57,tone);
      strand(cold,elbow,polar(p,a-.57,r*.83,h*.78),w*.74,0,a-.94,tone);
      strand(cold,b,polar(p,a-.52,r*.56,h*.972),w*.68,0,a+.36,tone);
      if (i===0 && cover>.08) {
        strand(cold,split,crest,w*.69,w*.26,a+1.11,tone);
        strand(cold,b,lip,w*.55,w*.26,a-.53,tone);
      }
      for(let j=-1;j<=1;j++) {
        const c=polar(p,a+.29*j,r*rand(.53,1.02),h*rand(.88,1.01));
        strand(cold,b,c,w*.59,j===0 ? w*.28:0,a+j*.64,tone);
        const fine=shift(c,vary(.071),vary(.046),vary(.049));
        if(j===0 && i%2===0) strand(cold,mix(b,c,.53),fine,w*.47,0,a-.83,tone);
      }
    }
    for(let i=0;i<5;i++) {
      const a=spin+i*tau/5;
      tuft(cold,polar(p,a,r*.31,.644*h),a,h*.625,r*1.07,r*.35,0x99806b,1.08,3);
    }
    const green=select([0x719758,0x85a25d,0x789457,0x699955]);
    crown(warm,p,h*1.04,r*1.14,green,[[.18,.58],[.47,.92],[.72,.99],[.91,.78]],8,vary(.064));
    for(let i=0;i<5;i++) {
      const a=spin+i*tau/5;
      const bud=polar(p,a,r*.96,h*(.63+.085*Math.sin(3*a)));
      tuft(warm,bud,a,h*.61,r*.87,-r*.15,green,1.07);
    }
    if (cover>.08) {
      cap(cold,crest,r*(.61+.69*cover),r*(.62+.63*cover),rand(.141,.206)+.045*cover,spin,9,.051);
      cap(cold,lip,r*.69,r*.61,.121,spin,6,.091);
    }
  }
  function row(court,warm,cold,plants) {
    const row=plants.map(([u,v,h,r,cover])=>{
      const p=[u,heightAt(...offset(court.g,u,v)),v];
      shrub(court,warm,cold,p,h,r,cover);
      cap(cold,shift(p,0,.047,0),r*1.52,r*1.48,.134+cover*.09,v*.143,7);
      return {p,r,h};
    });
    // 縄は各株の胴をかすめ、一列の端から端までわずかにたるませる。
    for(const f of [.49,.768]) {
      const rail=[[],[]];
      for(let i=0;i<row.length;i++) {
        const {p,r,h}=row[i];
        const a=row[Math.max(i-1,0)].p, b=row[Math.min(i+1,row.length-1)].p;
        const angle=Math.atan2(b[2]-a[2],b[0]-a[0]);
        for(let j=0;j<2;j++) {
          const q=polar(p,angle,0,h*f+vary(.021),(2*j-1)*r*(f+.14));
          if(i) {
            const prev=rail[j][i-1];
            const mid=shift(mix(prev,q,.5),0,-rand(.014,.034),0);
            cord(cold,prev,mid,.011);
            cord(cold,mid,q,.011);
          }
          rail[j].push(q);
        }
        if(i===0 || i===row.length-1) {
          const end=polar(p,angle,(i?1:-1)*r*(f+.21),h*f);
          cord(cold,rail[0][i],end,.011);
          cord(cold,end,rail[1][i],.011);
        }
      }
    }
  }

  const [x,z]=path(62), [a,b]=path(63);
  const route={x,z,angle:Math.atan2(z-b,a-x)};
  const wayside=layer('校舎沿いの針葉樹',route);
  const winter=layer('校舎沿いの冬囲い',route,['winter']);
  function byRoad(t,v) {
    const [x,z]=path(t,v);
    const [u,w]=local(wayside.g,x,z);
    return [u,heightAt(x,z),w];
  }

  // 中央館の角に一株を残す。案内板の奥に切れ目があり、終端で茶色の壁が現れる。
  for (const [t,v,h,r] of [
    [38.18,-11.95,4.28,1.17],[39.91,-11.5,4.54,1.18],
    [42.84,-11.43,4.57,1.16],[44.26,-10.92,4.75,1.27],[45.66,-10.42,4.63,1.22],
    [47.06,-9.08,5.33,1.29],[48.38,-7.78,5.71,1.3],[49.66,-7.29,5.64,1.28],
    [50.99,-7.24,5.78,1.35],[52.57,-7.32,5.69,1.24],[54.18,-7.29,5.57,1.29],
    [55.83,-7.21,5.51,1.24],[57.46,-7.48,5.58,1.27],[59.08,-8.16,5.35,1.32],
    [60.68,-8.88,5.42,1.29],[62.33,-9.58,4.98,1.18]
  ]) hedge(wayside,winter,byRoad(t,v),h*(t<46?.94:.75+Math.min(1,Math.max(0,(t-54)/8))*.09),r*1.13);

  // B1の手前は段々の刈り込み。大階段の先に枝の長い二本が並ぶ。
  for (const [t,v,h,r] of [[23.8,10.3,3.02,1.02],[41.8,10.1,2.25,.79]]) {
    const p=byRoad(t,v);
    tree(wayside,p,{h,r,first:.31,tiers:4,arms:5,flat:true,deep:1.2});
    frame(winter,p,h,r,true);
  }
  tree(wayside,byRoad(61.52,7.93),{h:10.03,r:2.72,first:.23,tiers:9,arms:7,lean:.18});
  tree(wayside,byRoad(67.33,11.64),{h:6.95,r:2.61,first:.24,tiers:7,arms:7,lean:-.12});
  // 脇の三本は courttrees.js に分けた。講堂の木には以前と同じ乱数列を使う。
  seed=630206550;
  wayside.finish();
  winter.finish();

  const hall=sites.find(s=>s.model==='memorialHall');
  if(!hall) return;
  const court=layer('講堂前の庭木',hall);
  const cold=layer('講堂前の細枝と雪囲い',hall,['winter']);
  const warm=layer('講堂前の低木の葉',hall,['spring','summer','autumn']);
  const at=(u,v)=>[u,heightAt(...offset(court.g,u,v)),v];
  tree(court,at(13.98,-17.29),{h:7.58,r:2.81,first:.225,tiers:8,arms:7,lean:.17,tones:cedars});
  tree(court,at(-13.21,-17.32),{h:7.82,r:2.74,first:.245,tiers:8,arms:7,lean:-.09,flat:true,deep:.85,tones:cedars});
  // 入口正面の通路を空け、左右に大小の円錐形の刈り込みを置く。
  clipped(court,cold,at(4.98,-16.66),3.51,1.08,.96,false);
  clipped(court,cold,at(-4.77,-16.38),3.12,.98,.74,false);
  clipped(court,cold,at(13.49,-21.06),3.05,1.09,.26,true);
  clipped(court,cold,at(15.59,-23.36),3.26,1.25,.38,true);

  // 円い壁の手前から両脇へ曲がり、像と石碑の手前で終わる。
  row(court,warm,cold,[
    [4.36,-18.69,1.08,.44,.71],[5.32,-18.93,1.28,.47,.98],[6.28,-19.04,1.2,.45,.92],
    [7.31,-19.14,1.23,.46,.96],[8.47,-19.21,1.13,.44,.89],[9.59,-19.25,1.05,.42,.37],
    [10.72,-19.49,1.29,.49,.45],[11.45,-20.49,1.24,.48,.78],[11.65,-21.79,1.13,.46,.88],
    [11.8,-23.01,1.04,.46,.94],[11.91,-24.23,1.11,.47,.99]
  ]);
  row(court,warm,cold,[
    [-4.23,-18.86,1.03,.43,.65],[-5.11,-19.05,1.21,.45,.55],[-6.09,-19.16,1.18,.46,.46],
    [-7.08,-19.34,1.06,.41,.19],[-8.12,-19.39,1.17,.46,.07],[-9.18,-19.47,1.12,.43,.12],
    [-10.22,-19.54,1.05,.43,0],[-11.26,-20.13,1.03,.43,0],[-11.72,-21.24,1.13,.42,0],
    [-11.87,-22.53,1.05,.44,0],[-12.12,-23.82,.94,.45,0],[-12.24,-25.17,.8,.41,0]
  ]);
  court.finish();
  cold.finish();
  warm.finish();
}
