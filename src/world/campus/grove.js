// 道沿いの落葉樹。幹は地面から連続する断面で、枝の先は揺らぎのある細い分岐で作る。
// すべてゲーム内の距離。木の本数・樹高・枝張りは見え方を手掛かりにした推定。
export default function build(k) {
  const {THREE, section, heightAt, path, add} = k;
  const V = (x,y,z) => new THREE.Vector3(x,y,z);
  const TAU = 2*Math.PI;
  let seed = 1;
  function next() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const jitter = s => (2*next()-1)*s;
  const rgb = hex => new THREE.Color(hex);
  const bark = [0x746c69,0x6a5f5a,0x766e66,0x514746,0x89847c,0xc4beb5].map(rgb);
  const shades = [
    [0xaac666,0x91b958,0x98bb68,0xbacb73,0xa2c369],
    [0x58863f,0x51763e,0x427747,0x699341,0x729446],
    [0xc4913b,0xb45f2f,0xc78330,0xe2aa38,0xd5ac4f]
  ].map(a=>a.map(rgb));
  const seasons = ['spring','summer','autumn'];
  const ico = new THREE.IcosahedronGeometry(1,0);
  // 葉の塊は隣り合う面の頂点を共有する。季節ごとの形を軽くし、陰影も滑らかにする。
  const leafShape=[], leafIndices=[];
  for(let i=0;i<ico.attributes.position.count;i++) {
    const p=V().fromBufferAttribute(ico.attributes.position,i);
    const found=leafShape.findIndex(v=>v.equals(p));
    leafIndices.push(found<0?leafShape.push(p)-1:found);
  }
  ico.dispose();
  // 単木ごとの描画を避け、校舎前と広場側の二つにまとめる。
  function batch(name,t) {
    const [cx,cz] = path(t);
    const mesh = (label,when) => {
      const g = section(name+label,cx,cz);
      g.mode='plain';
      if (when) g.seasons=[when];
      else g.double=true;
      const xyz=[],colors=[],faces=[];
      function vertex(p,col,light) {
        xyz.push(p.x,p.y,p.z);
        colors.push(col.r*light,col.g*light,col.b*light);
        return xyz.length/3-1;
      }
      function finish() {
        if (!xyz.length) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
        geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        geo.setIndex(faces);
        geo.computeVertexNormals();
        add(g,geo,null);
      }
      return {vertex,faces,finish};
    };
    const wood=mesh('の幹と小枝'), leaves=seasons.map(s=>mesh('の葉・'+s,s));
    return {cx,cz,wood,leaves,finish(){ wood.finish(); leaves.forEach(m=>m.finish()); }};
  }
  const west = batch('渡り廊下と校舎前',38);
  const east = batch('講堂前と道の向かい',124);

  // 末端の小枝を四種類描く。各区画は下辺中央が付け根。
  // 透明な縁も同じ色にして、縮小されても白い輪郭を作らない。
  function twigsTexture() {
    const N=256, W=N*2;
    const data=new Uint8Array(W*W*4), bounds=[];
    for(let i=0;i<data.length;i+=4) data[i]=data[i+1]=data[i+2]=255;
    seed=91037;
    for(let tile=0;tile<4;tile++) {
      const ox=(tile%2)*N, oy=(tile>>1)*N;
      let x0=N,x1=0,y1=0;
      const stroke=(x,y,a,b,r)=>{
        const dx=a-x, dy=b-y, len=dx*dx+dy*dy;
        const xmin=Math.max(5,Math.floor(Math.min(x,a)-r-1)),xmax=Math.min(N-6,Math.ceil(Math.max(x,a)+r+1));
        const ymin=Math.max(4,Math.floor(Math.min(y,b)-r-1)),ymax=Math.min(N-6,Math.ceil(Math.max(y,b)+r+1));
        x0=Math.min(x0,xmin); x1=Math.max(x1,xmax); y1=Math.max(y1,ymax);
        for(let j=ymin;j<=ymax;j++) for(let i=xmin;i<=xmax;i++) {
          const t=Math.max(0,Math.min(1,((i-x)*dx+(j-y)*dy)/len));
          const d=Math.sqrt((i-x-dx*t)**2+(j-y-dy*t)**2);
          const k=((j+oy)*W+i+ox)*4+3;
          data[k]=Math.max(data[k],255*Math.min(1,r+.55-d));
        }
      };
      function shoot(x,y,angle,len,n) {
        if(x<7||x>N-8||y>N-10||y<6) return;
        let prevX=x, prevY=y;
        const side=next()<.5?-1:1;
        for(let i=0;i<3;i++) {
          angle+=jitter(.215);
          const w=len/3*(1+jitter(.19));
          x+=w*Math.sin(angle); y+=w*Math.cos(angle);
          stroke(prevX,prevY,x,y,.56+1.43*(n/4)**2);
          prevX=x; prevY=y;
          if(n>0&&i===1) shoot(x,y,angle+side*(.86+jitter(.35)),len*(.69+jitter(.13)),n-1);
        }
        if(n>0) {
          shoot(x,y,angle*.78+jitter(.32),len*(.79+jitter(.07)),n-1);
          if(n>1||next()>.4) shoot(x,y,angle-side*(.83+jitter(.34)),len*(.65+jitter(.11)),n-1);
        }
      }
      shoot(128,8,jitter(.14),57+jitter(5),4);
      // 透明な余白は縮小時のにじみ分だけ残し、重なる面積を減らす。
      bounds.push([Math.max(-1,2*(x0-11)/N-1),Math.min(1,2*(x1+12)/N-1),
        Math.min(1,(y1+12)/N)]);
    }
    const map=new THREE.DataTexture(data,W,W);
    map.generateMipmaps=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.magFilter=THREE.LinearFilter;
    map.needsUpdate=true;
    return {map,bounds};
  }
  const twigAtlas=twigsTexture();
  const twigs={p:[],uv:[],idx:[]};
  function twigFan(plot,start,axis) {
    const {p,idx,uv}=twigs;
    const d=axis.clone().normalize();
    const across=d.clone().cross(V(jitter(1),jitter(1),jitter(1))).normalize();
    const bent=across.clone().cross(d).normalize();
    const h=axis.length()*(1.83+jitter(.24)), w=h*(1.08+jitter(.29));
    const turn=h*jitter(.21),tile=Math.floor(next()*4);
    // 短いものは二枚の三角形、長いものは中央でも折って横からの厚みを残す。
    const base=p.length/3, compact=h<2.17;
    const [lo,hi,top]=twigAtlas.bounds[tile];
    for (const y of [0,top]) for(const x of (compact?[lo,hi]:[lo,0,hi])) {
      const a=start.clone().addScaledVector(d,(y-.03125)*h)
        .addScaledVector(across,x*.5*w)
        .addScaledVector(bent,(compact?0:Math.abs(x)*h*.096) + y*x*turn);
      p.push(plot.cx+a.x,a.y,plot.cz+a.z);
      uv.push(((tile%2)+.5+.5*x)*.5,((tile>>1)+y)*.5);
    }
    if(compact) idx.push(base,base+1,base+3,base,base+3,base+2);
    else idx.push(base,base+1,base+4,base,base+4,base+3,
      base+1,base+2,base+5,base+1,base+5,base+4);
  }
  function finishTwigs() {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(twigs.p,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(twigs.uv,2));
    geo.setIndex(twigs.idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mat=new THREE.MeshLambertMaterial({
      color:0x625853,map:twigAtlas.map,alphaTest:.034,side:THREE.DoubleSide,
      // 縮小で枝先が黒い粒になるのを防ぐ。細枝は一度で両面を描く。
      transparent:true,forceSinglePass:true,depthWrite:false
    });
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='冬の枝先';
    mesh.userData.campusScenery=true;
    mesh.raycast=()=>{};
    mesh.matrixAutoUpdate=false;
    mesh.visible=false;
    k.scene.add(mesh);
    k.season(s=>{mesh.visible=s==='winter';});
  }

  // 軸を枝に沿わせながら、節ごとに樹皮の陰影と太さを変える。
  function tube(m,points,radii,n,col,endColor) {
    // 近くで見える大枝だけ節の間を補間。分岐を生やす元の点は正確に残す。
    if (points.length>3 && n>=4 && radii[0]>.13) {
      const p=[], r=[];
      for(let i=0;i<points.length;i++) {
        const a=points[i], b=points[i+1];
        p.push(a); r.push(radii[i]);
        if(!b || a.distanceToSquared(b)<.79) continue;
        const before=points[i-1] || a, after=points[i+2] || b;
        const mid=a.clone().lerp(b,.5);
        const delta=b.clone().sub(before).sub(after).add(a).multiplyScalar(.076);
        const wobble=.043*Math.sin(mid.x*13+mid.y*5+mid.z*3);
        mid.add(delta).add(V(wobble,-wobble*.66,wobble*.78));
        p.push(mid); r.push((radii[i]+radii[i+1])*.49);
      }
      points=p; radii=r;
    }
    let across=V(1,0,0), prev;
    const tint=Array.from({length:n},()=>.96+jitter(.24));
    for (let j=0;j<points.length;j++) {
      const p=points[j];
      const dir=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(0,j-1)]).normalize();
      if (Math.abs(dir.dot(across))>.95) across=Math.abs(dir.z)>.8?V(0,1,0):V(0,0,1);
      const side=V(0,0,0).crossVectors(dir,across).normalize();
      across.crossVectors(side,dir).normalize();
      const ring=[];
      const cut=endColor && j===points.length-1 ? [] : null;
      for (let i=0;i<n;i++) {
        const a=TAU*i/n, r=radii[j]*(1+jitter(.066));
        const q=p.clone().addScaledVector(across,r*Math.cos(a)).addScaledVector(side,r*Math.sin(a));
        ring.push(m.vertex(q,col,tint[i]*(1+jitter(.12))));
        if(cut) cut.push(m.vertex(q,endColor,tint[i]*.79));
      }
      if (prev) for(let i=0;i<n;i++) {
        const l=(i+1)%n;
        m.faces.push(prev[i],prev[l],ring[l],prev[i],ring[l],ring[i]);
      }
      if(cut) {
        // 雪の消えた時期にも切り口を残す。樹皮と木口で光の向きを分ける。
        const center=m.vertex(p,endColor,1.13);
        for(let i=0;i<n;i++) m.faces.push(center,cut[i],cut[(i+1)%n]);
      }
      prev=ring;
    }
  }

  function plant(plot,x,z,id,barkIndex,hue,angle=0,opts={}) {
    seed=id;
    const y=heightAt(x,z);
    const {wood,leaves}=plot, base=V(x-plot.cx,y,z-plot.cz), col=bark[barkIndex];
    const c=Math.cos(angle), s=Math.sin(angle);
    const broad=!!opts.arms;
    const lamp=opts.lamp && V(opts.lamp[0]-plot.cx,heightAt(...opts.lamp)+4.6,opts.lamp[1]-plot.cz);
    const at=(u,h,v)=>V(base.x+c*u+s*v,y+h,base.z-s*u+c*v);
    const limb=(nodes,sides=5,endColor)=>{
      const a=nodes.map(p=>at(...p));
      tube(wood,a,nodes.map(p=>p[3]*(id===52043?.84:1)),sides,col,endColor);
      return a;
    };
    // 枝先に小さな葉の塊を重ね、枝の高低に合わせて色を変える。
    // 春は一回り小さく、秋には一部の小枝から先に葉を落とす。
    function foliage(center,size,reach=1) {
      const theta=next()*TAU, w=size*(1+jitter(.2)), h=size*(.85+jitter(.22))*reach, d=size*(.93+jitter(.18));
      const tilt=jitter(.27), cos=Math.cos(theta), sin=Math.sin(theta);
      const phase=next()*TAU, tone=.95+jitter(.19), drift=jitter(.18);
      const fall=next()>.12, autumnTone=next()<.22?(hue+1)%5:hue;
      const shape=[];
      for(const {x:u,y:a,z:v} of leafShape) {
        const k=1+.14*Math.sin(phase+u*8+v*4+a*7);
        shape.push([V(w*(cos*u+sin*v),h*(a+tilt*u),d*(cos*v-sin*u)).multiplyScalar(k),a]);
      }
      // 街灯側だけ葉を刈り込み、支柱と灯具のまわりに余白を残す。
      if(lamp) {
        const toLight=lamp.clone().sub(center);
        toLight.y=Math.min(0,toLight.y);
        const gap=toLight.length()-.36;
        if(gap<.12) return;
        toLight.normalize();
        const extent=Math.max(...shape.map(([p])=>p.dot(toLight)));
        if(extent>gap) for(const [p] of shape)
          p.addScaledVector(toLight,Math.max(0,p.dot(toLight))*(gap/extent-1));
      }
      for(let j=0;j<3;j++) {
        if(j===2&&!fall) continue;
        const m=leaves[j],color=shades[j][j===2?autumnTone:hue];
        const scale=(j===0?.79:j===1?1:.94);
        const indices=shape.map(([r,a])=>{
          const p=center.clone().addScaledVector(r,scale);
          return m.vertex(p,color,tone*(.95+.32*a+drift*r.z/size));
        });
        for(const i of leafIndices) m.faces.push(indices[i]);
      }
    }
    // 遠い枝先も同じ方向の板にならないよう、枝ごとに面の向きを変える。
    function fork(start,axis,size,rich) {
      const dir=axis.clone().normalize();
      const normal=V(jitter(1),jitter(1),jitter(1)).normalize();
      const edge=V(0,0,0).crossVectors(dir,normal).normalize();
      const len=axis.length();
      const middle=start.clone().addScaledVector(axis,.49).addScaledVector(edge,jitter(.14)*len);
      const end=start.clone().add(axis);
      const v=(p,r)=>wood.vertex(p.clone().addScaledVector(edge,size*r),bark[3],.86);
      const a=v(start,-1),b=v(start,1),d=v(middle,-.6),e=v(middle,.6),f=v(end,0);
      wood.faces.push(a,b,e,a,e,d,d,e,f);
      for(let i=0;i<rich;i++) {
        const side=i%2?-1:1;
        const from=i===0?middle:start.clone().lerp(middle,.4+jitter(.27));
        const p=from.clone().addScaledVector(dir,len*(.32+jitter(.12)))
          .addScaledVector(edge,side*len*(.29+jitter(.14))).addScaledVector(normal,len*jitter(.25));
        const u=wood.vertex(from,bark[3],.8);
        const w=wood.vertex(from.clone().addScaledVector(dir,size*1.3),bark[3],.8);
        wood.faces.push(u,w,v(p,0));
      }
    }
    function spray(a,b,size,quality,leaf=1) {
      const axis=b.clone().sub(a);
      const t=axis.length(), unit=axis.clone().normalize();
      const perp=V(0,0,0).crossVectors(unit,Math.abs(unit.y)>.9?V(1,0,0):V(0,1,0)).normalize();
      const side=V(0,0,0).crossVectors(unit,perp).normalize();
      const n=quality===3?4:quality===2?3:2;
      let phase=next()*TAU;
      for(let j=0;j<n;j++) {
        phase+=2.4+jitter(.64);
        const frac=j?(.22+.68*(j/n)+jitter(.13)):1;
        const root=a.clone().lerp(b,frac);
        const len=size*(.81+jitter(.31));
        const phi=j?.62+jitter(.4):.16;
        const d=unit.clone().multiplyScalar(len*Math.cos(phi))
          .addScaledVector(perp,len*Math.cos(phase)*Math.sin(phi))
          .addScaledVector(side,len*Math.sin(phase)*Math.sin(phi));
        d.y+=size*(.2+jitter(.15));
        if(j===0) fork(root,d,.011+size*.012,quality>1?2:1);
        if(j===0||quality>0) twigFan(plot,root,d);
      }
      if(leaf>0) {
        const core=b.clone().addScaledVector(unit,Math.min(.16*t,.18*size));
        core.y+=size*.14;
        foliage(core,size*leaf);
      }
    }
    // 大枝の中ほどにも短い枝を残し、遠くから見て先端だけが房にならないようにする。
    function spur(line,quality) {
      if(quality<2 && !broad) return;
      const save=seed;
      const i=Math.min(line.length-2,Math.max(1,Math.floor(line.length*.48)));
      const dir=line[i+1].clone().sub(line[i-1]).normalize();
      const side=V(-dir.z,jitter(.63),dir.x).multiplyScalar(next()<.5?-.73:.73);
      const d=dir.multiplyScalar(.55).add(side);
      d.y+=.52;
      twigFan(plot,line[i],d.setLength(.78+jitter(.14)));
      seed=save;
    }
    return {base,at,limb,spray,foliage,wood,col,spur,broad};
  }

  // 大枝の関節から、枝元に比べて少し上向きに細い枝を分ける。
  function tips(tree,line,size,quality,count,reach=1) {
    const {spray,wood,col}=tree;
    const tip=line.length-1;
    spray(line[tip-1],line[tip],size,quality,reach);
    tree.spur(line,quality);
    let angle=next()*TAU;
    for(let j=0;j<count;j++) {
      const index=Math.max(1,tip-1-j%(tip-1));
      const start=line[index];
      const dir=line[index+1].clone().sub(line[index-1]).normalize();
      angle+=2.35+jitter(.66);
      const side=V(Math.cos(angle),.38+jitter(.7),Math.sin(angle));
      const L=size*(1.55+jitter(.46));
      if(dir.dot(side)<-.61) side.negate();
      const axis=dir.clone().multiplyScalar(.95).add(side).normalize().multiplyScalar(L);
      if(tree.broad) axis.y=Math.max(axis.y,.25*L);
      const knee=start.clone().addScaledVector(axis,.54).add(V(jitter(.098)*L,jitter(.098)*L,jitter(.098)*L));
      const end=start.clone().add(axis);
      end.y+=L*.21;
      tube(wood,[start,knee,end],[.013+size*.031,.01+size*.017,.012],3,col);
      spray(knee,end,size*(.78+jitter(.1)),Math.max(0,quality-1),reach*.95);
    }
  }

  // 根周りは地面の傾きに合わせる。幹のすぐそばは暗く窪ませて、
  // その外側だけ少し膨らませる。最外周は地面より低くして裾を隠す。
  const powder=section('枝元と根元の雪',east.cx,east.cz);
  powder.mode='plain';
  powder.cast=false;
  powder.seasons=['winter'];
  function drift(x,z,width,lift,n) {
    const xyz=[],colors=[],faces=[];
    function dot(a,b,rise,tone) {
      xyz.push(a-east.cx,heightAt(a,b)+rise,b-east.cz);
      colors.push(...rgb(tone).toArray());
    }
    dot(x,z,lift*.2,0x8c9fb6);
    const phase=.73*x-.21*z;
    for(let i=0;i<n;i++) {
      const angle=i*TAU/n;
      const factor=1+.12*Math.sin(phase+3*angle)+.095*Math.cos(5*angle);
      const dx=width*Math.cos(angle)*factor,dz=-width*Math.sin(angle)*(.94+.075*Math.sin(phase+angle));
      const h=lift*(1+.3*Math.cos(phase+angle)+.13*Math.sin(5*angle));
      dot(x+.28*dx,z+.28*dz,.45*h,0xb0c2da);
      dot(x+.53*dx,z+.53*dz,h,0xf1f6fc);
      dot(x+dx,z+dz,-.058,0xd5e3f5);
      const a=i*3+1,b=(i+1)%n*3+1;
      faces.push(0,a,b,a,a+1,b+1,a,b+1,b,a+1,a+2,b+2,a+1,b+2,b+1);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    add(powder,geo,null);
  }

  // 石碑の手前。二つの根張りと剪定跡、直立した二本、道側へ弧を描く枝、
  // 校舎に沿って斜めに伸びる幹を独立させる。単位は根元からの東・高さ・南。
  const main=plant(east,-363.5,71.6,52043,0,1);
  {
    const {limb,foliage,base}=main;
    const leader=[[-.12,-.29,-.08,.4],[-.12,.38,-.1,.31],[-.05,1.08,-.12,.25],
      [-.08,2.33,-.09,.229],[.03,3.21,-.04,.213],[-.12,4.63,-.05,.171],
      [-.36,6.68,-.22,.145],[-.83,8.37,-.43,.121],[-1.34,9.14,-.79,.102],
      [-1.84,10.57,-1.04,.09],[-2.08,12.75,-1,.072],[-2.65,14.21,-1.30,.052],
      [-3.38,14.99,-1.59,.039],[-3.67,15.67,-2.23,.023]];
    const inner=[[.08,-.18,.12,.32],[.12,.62,.18,.24],[.27,1.78,.26,.197],
      [.33,2.68,.22,.187],[.43,4.03,.35,.164],[.28,5.46,.32,.131],
      [.08,6.42,.19,.106],[.65,7.45,.3,.093],[1.7,8.6,.12,.064],
      [2.49,10.2,.26,.04],[3.72,11.21,-.22,.024]];
    const arc=[[.01,-.15,.43,.25],[-.15,.58,.42,.21],[-.47,1.86,.82,.187],
      [-.69,3.38,1.24,.16],[-.95,4.87,1.64,.137],[-1.36,6.36,2.48,.122],
      [-1.9,7.56,3.6,.096],[-2.12,8.74,4.36,.081],[-2.51,9.59,4.52,.06],
      [-2.64,11.11,4.44,.05],[-3.21,12.02,4.06,.038],[-3.91,13.03,3.51,.022]];
    const north=[leader[3],[.46,3.48,-.55,.163],[.83,4.39,-1.17,.142],
      [1.07,5.15,-1.97,.106],[.69,5.96,-2.96,.084],[.31,6.29,-4.12,.064],
      [-.18,6.62,-5.35,.044],[-.86,6.71,-6.33,.022]];
    const crown = (p,size,detail,count,sides=4) => tips(main,limb(p,sides),size,detail,count);
    crown(leader,1.10,3,3,8);
    crown(inner,1.23,3,3,7);
    crown(arc,1.08,3,4,7);
    crown(north,1.08,3,4,6);
    // 根元の低い剪定跡と根張り。
    const heartwood=rgb(0xac8864);
    limb([[.01,-.22,-.32,.28],[-.13,.38,-.43,.21],[-.2,.84,-.53,.154]],7,heartwood);
    limb([[-.04,.22,-.15,.16],[-.26,.72,-.09,.133],[-.5,1.12,-.22,.085]],6,heartwood);
    for(let j=0;j<6;j++) {
      const a=j*TAU/6+.15,dx=Math.cos(a),dz=Math.sin(a);
      limb([[dx*.18,.79,dz*.23,.152],[dx*.36,.21,dz*.42,.17],[dx*.73,-.21,dz*.7,.056]],5);
    }
    const branches=[
      [north[2],[1.36,4.97,-2.24,.078],[2.63,5.34,-3.73,.052],[3.26,5.31,-5.4,.028]],
      [north[3],[1.64,6.16,-2.53,.083],[2.73,6.74,-3.42,.054],[3.47,7.36,-3.59,.032],[4.82,7.78,-4.42,.021]],
      [north[4],[-.14,6.11,-4.07,.063],[-.85,5.97,-5.81,.045],[-1.79,5.48,-6.78,.022]],
      [north[5],[.67,7.37,-5,.05],[.55,8.37,-5.34,.032],[.77,9.21,-6.11,.019]],
      [leader[5],[-.15,5.3,-1.13,.056],[-.08,5.8,-1.38,.036],[-.47,6.39,-1.55,.018]],
      [leader[7],[-1.21,8.81,-1.68,.077],[-1.94,8.47,-2.54,.061],[-2.98,8.02,-3.2,.047],[-3.48,7.6,-4.53,.024]],
      [leader[8],[-2.11,9.93,-1.84,.085],[-2.55,10.92,-2.36,.073],[-2.96,11.1,-3.91,.058],
        [-3.92,11.29,-5.13,.042],[-4.37,11.89,-6.14,.019]],
      [[-2.11,9.93,-1.84,.062],[-2.84,9.72,-2.63,.051],[-3.69,9.47,-3.21,.037],[-4.04,8.79,-4.07,.024]],
      [leader[9],[-2.34,11.76,-1.29,.065],[-3.25,12.75,-2.11,.048],[-3.18,13.2,-3.48,.034],[-3.32,13.82,-4.39,.021]],
      [leader[10],[-1.75,13.55,-.15,.056],[-1.55,14.43,.6,.04],[-2.08,15.37,1.17,.022]],
      [leader[10],[-1.56,13.44,-1.77,.048],[-1.23,14.74,-2.72,.034],[-.75,15.5,-3.47,.022]],
      [inner[4],[1.25,4.98,1.37,.076],[2.4,5.52,1.99,.054],[3.65,5.89,2.03,.031],[4.57,6.56,2.57,.022]],
      [inner[5],[1.25,6.4,.68,.077],[2.29,7.17,1.29,.054],[3.5,7.48,1.74,.037],[4.81,8.41,1.66,.021]],
      [inner[6],[.93,7.77,-.43,.055],[1.19,8.86,-1.36,.047],[1.38,9.98,-2.48,.031],[1.48,11.47,-2.84,.019]],
      [inner[7],[.29,8.39,-.23,.058],[.12,9.62,-.37,.041],[.67,10.6,.67,.025]],
      [arc[4],[-.76,5.18,2.78,.077],[-.4,5.48,4.04,.046],[-.5,5.17,5,.024]],
      [arc[5],[-1.89,6.86,4.1,.086],[-2.36,7.49,5.26,.064],[-2.63,7.72,6.27,.046],[-2.81,7.31,7.85,.025]],
      [arc[6],[-1.21,8.25,4.89,.068],[-.41,8.41,5.95,.044],[-.26,8.22,6.73,.023]],
      [arc[7],[-1.93,9.79,4.97,.054],[-1.81,10.42,5.51,.044],[-1.13,11.82,6.17,.022]],
      [arc[8],[-3.23,10.12,4.98,.058],[-3.61,11.02,5.72,.04],[-3.76,11.74,6.28,.022]],
      [arc[9],[-2.86,11.82,5.15,.043],[-3.37,12.85,5.61,.03],[-3.24,13.6,6.33,.018]],
      [arc[4],[-1.07,5.54,1.69,.066],[-1.43,6.13,1.65,.055],[-2.06,6.57,1.33,.03],[-2.9,7.45,1.59,.019]]
    ];
    for(const [i,p] of branches.entries()) {
      const q=p.slice();
      q[0]=[...p[0].slice(0,3),p[1][3]*1.18];
      crown(q,.94+jitter(.17),i%3===0?3:2,3);
    }
    // 大きな二股を埋めずに、葉の中ほどにも濃淡を残す。
    for(const branch of [leader,inner,arc,north,...branches]) {
      const [u,h,v]=branch.at(-3);
      if(h>5) foliage(main.at(u,h+.37,v),1.28+jitter(.28));
    }
    for(const [u,h,v,r] of [[-.2,.86,-.53,.18],[-.5,1.13,-.22,.105],[.26,4.1,.24,.13],[-.18,.72,.24,.24]]) {
      k.ball(powder,base.x+u,base.y+h,base.z+v,r,r*.5,r*.91,'#e6eff8',0);
    }
    drift(base.x+east.cx,base.z+east.cz,1.45,.18,12);
  }

  // 校舎は道にほぼ平行。壁側だけ枝の張りを抑え、樹形が道側に開くようにする。
  // rx は道に沿った半径、rz は道を横切る方向の半径。
  function tree(plot,t,v,id,h,rx,rz,rad,n,q,opts={}) {
    const {tone=2,hue=2,lean=0,push=0,low=.28,loc=path(t,v)}=opts;
    const body=plant(plot,...loc,id,tone,hue,.68,opts);
    if(q>0) drift(...loc,Math.max(.74,3.35*rad),.068+rad*.2,q>1?9:6);
    const {limb,foliage}=body;
    const scale=Math.min(1.5,Math.max(.57,h*.093))*(opts.tipScale??1);
    const bend=jitter(.12)*rx;
    const trunk=[];
    const levels=[-.22/h,.035,low,low+.10,.57,.68,.8,.91];
    const sizes=[1.48,1.11,.93,.72,.53,.39,.235,.095];
    for (let i=0;i<levels.length;i++) {
      const a=Math.max(0,levels[i]);
      const x=lean*a + bend*Math.sin(a*4.76)+rx*jitter(.068)*a;
      const z=push*a + rz*jitter(.08)*a;
      trunk.push([x,levels[i]*h,z,Math.max(.017,rad*sizes[i])]);
    }
    const points=limb(trunk,q===3?8:q===2?6:5);
    tips(body,points.slice(-3),scale,q,1,1.3);
    let theta=next()*TAU;
    for (let i=0;i<n;i++) {
      const level=i/n, joint=2+Math.min(4,Math.floor(level*5));
      const [u,a,b,radius]=trunk[joint];
      theta+=2.399+jitter(.41);

      const spread=(1.02-.45*level*level)*(1+jitter(.14))*(id===293&&i===6?.52:1);
      const l=Math.cos(theta)*rx*spread;
      const w=Math.sin(theta)*rz*spread;
      const height= Math.min(.967,levels[joint]+.24+jitter(.145)+.11*(i%3===0?1:0))*h-a;
      const r0=Math.max(.031,radius*(.58+jitter(.09)));
      const sway=jitter(.12),lift=jitter(.122);
      const nodes=[[u,a,b,r0],
        [u+.34*l+w*sway,a+height*(.34+lift),b+.32*w-l*sway,.74*r0],
        [u+.65*l+.15*w*sway,a+height*(.67+jitter(.1)),b+.66*w-.15*l*sway,.48*r0],
        [u+l,a+height,b+w,Math.min(.023,.37*r0)]];
      const arm=opts.arms?.[i];
      if(arm) arm.forEach((p,j)=>{ nodes[j+1]=[...p,nodes[j+1][3]]; });
      if(q>=2) {
        const [m,p,z]=nodes[2];
        nodes.splice(3,0,[(m+u+l)/2+rx*jitter(.044),(p+a+height)/2+jitter(.135),
          (z+b+w)/2+rz*jitter(.044),.31*r0]);
      }
      const line=limb(nodes,q===3?4:3);
      tips(body,line,scale*(1+jitter(.12)),q,q===3?3:q===2?2:q===1?1:0,1.27);
      if(q>=1) {
        const middle=line[2].clone();
        middle.y+=scale*.36;
        foliage(middle,scale*(1.09+jitter(.15)),1.23);
      }
    }
  }

  // 多幹の若木。細い幹を束ね、伸びた先だけを扇状に分ける。
  function clump(plot,t,v,id,h,rx,rz,n,tone,hue,q=1) {
    const loc=path(t,v);
    const body=plant(plot,...loc,id,tone,hue,.68);
    drift(...loc,.94,.103,8);
    const {limb,foliage}=body;
    const scale=Math.min(1.08,h*.101);
    let theta=next()*TAU;
    for(let i=0;i<n;i++) {
      theta+=2.4+jitter(.31);
      const dx=Math.cos(theta),dz=Math.sin(theta);
      const a=h*(.91+jitter(.085)),x=dx*rx,z=dz*rz;
      const d=(.008+jitter(.0018))*h;
      const nodes=[
        [dx*.29,-.19,dz*.22,d*1.48],[dx*.27,.47,dz*.2,d*1.16],
        [.25*x+jitter(.16),a*.36,.29*z,d],
        [.52*x,a*.53,.47*z+jitter(.15),d*.73],
        [.7*x+jitter(.22),a*.68,.73*z,.48*d],
        [x,a*.84,z,.33*d],[x*.96,a,z*1.14,.23*d]
      ];
      const branch=limb(nodes,4);
      tips(body,branch.slice(-4),scale,q,2,1.19);
      const other=limb([[...nodes[3].slice(0,3),.61*d],
        [.57*x+.31*z,.6*a,.72*z-.18*x,.46*d],
        [.83*x+.61*z,.68*a,.87*z-.26*x,.33*d],
        [x+.81*z,.81*a,.93*z-.38*x,.21*d]],3);
      tips(body,other,scale*.83,q,1,1.2);
      foliage(branch[4],scale*1.1,1.24);
    }
  }

  // 中央館脇の歩道。既存の林の手前の空間だけを補う。
  tree(west,-2.87,-7.9,113,17.1,4.86,4.02,.39,10,2,{tone:1,hue:0,lean:1.42,low:.23});
  tree(west,2.69,-8.12,119,16.48,3.43,3.74,.137,8,1,{tone:2,hue:1,lean:-.58,low:.4});
  tree(west,2.47,-13.92,123,15.3,3.1,3.8,.158,8,1,{tone:1,hue:2,lean:.73,low:.37,tipScale:.70});
  // B1号館の小階段と、奥の棟の植え込み。
  tree(west,18.68,9.16,155,6.54,3.72,1.43,.157,22,1,{
    tone:1,hue:3,lean:.35,push:-.51,low:.258,tipScale:1.36,lamp:path(22.18,8.7),
    // 階段の上の窓に沿う低い二枝。根本から外へ順に道方向、高さ、壁方向。
    arms:{
      2:[[1.23,2.08,-.04],[2.54,2.64,.12],[3.83,2.88,-.1]],
      3:[[-1.16,2.49,.08],[-2.51,2.6,-.2],[-3.37,3.04,-.28]]
    }
  });
  clump(west,57.06,9.35,161,6.36,1.1,.85,3,1,0);
  clump(west,62.7,11.4,165,6.73,1.42,1.12,3,2,2);
  tree(west,64.54,14.62,171,8.35,1.73,1.31,.114,7,1,{tone:2,hue:3,push:-.41});
  tree(west,69.69,13.71,175,8.87,2.62,1.86,.166,8,1,{tone:4,hue:0,push:-.52});
  clump(west,72.7,11.4,177,7.2,1.52,1.21,4,1,1);
  tree(west,74.35,12.82,185,7.16,2.18,1.77,.135,8,1,{tone:2,hue:3,push:-.26});

  // 石碑の後ろ、掲示板の奥。その先の棟にも高さの違う若木が続く。
  clump(east,116.67,8.09,401,9.04,2.15,1.62,6,4,2,2);
  tree(east,150.95,3.59,411,11.14,3.62,2.66,.214,10,2,{tone:4,hue:3,push:-.54,lean:.56});
  tree(east,0,0,417,8.55,2.15,2.06,.121,8,1,{tone:2,hue:1,loc:[-325.57,43.08],push:-.11});
  // この手前にある若木と支えは sapling がまとめて描く。

  // 学生サービスセンター寄りの大木、向かいの高い木と白っぽい幹の林。
  tree(east,120.12,-11.83,281,14.98,6.61,6.23,.385,13,3,{tone:1,hue:0,low:.199,lean:.17,push:.31});
  tree(east,129.32,-7.32,293,15.57,5.42,5.06,.321,12,3,{tone:0,hue:1,low:.245,lean:1.19,push:.23});
  for(const [t,v,id,h,r,tone] of [
    [121.2,-18.51,297,11.04,2.23,5],[125.92,-16.24,299,13.44,2.5,5],
    [128.21,-13.63,311,12.23,2.28,5],[130.64,-15.89,317,14.14,2.34,4],
    [133.54,-12.81,319,13.38,2.68,5],[135.4,-17.89,321,11.63,2.22,2],
    [139.6,-11.82,335,12.46,2.37,5],[142.81,-15.37,337,13.22,2.33,4]
  ]) tree(east,t,v,id,h,r,r,.165,7,0,{tone,hue:tone===5?4:1,lean:(id%5-2)*.42,low:.37});
  west.finish();
  east.finish();
  finishTwigs();
}
