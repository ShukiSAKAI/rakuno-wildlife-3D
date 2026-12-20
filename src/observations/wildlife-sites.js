// 季節と配置は散歩の演出。野帳の観察地点やクエストの対象には加えない。
const warm=["spring","summer"];
const green=[...warm,"autumn"];

export const visitors = {
  yamagara:{name:"ヤマガラ",sci:"Sittiparus varius",move:"hop",count:4,scale:2.05,
    note:"ほおの白いところと、胸の赤茶色を見てみよう。"},
  coaltit:{name:"ヒガラ",sci:"Periparus ater",move:"hop",count:3,flock:true,scale:2.3,
    note:"後ろを向いたら、うなじに白い模様を探してみよう。"},
  crow:{name:"ハシブトガラス",sci:"Corvus macrorhynchos",move:"hop",count:3,scale:1.12,
    note:"横から見ると、太いくちばしと、そこからぐっと立ち上がる額が見えるよ。"},
  stonechat:{name:"ノビタキ",sci:"Saxicola stejnegeri",move:"hop",count:3,seasons:warm,site:"grass",scale:2,
    note:"夏のオスの姿だよ。黒い頭とオレンジ色の胸を見てみよう。"},
  skylark:{name:"ヒバリ",sci:"Alauda arvensis",move:"hop",count:3,seasons:warm,site:"grass",scale:1.85,
    note:"草の色に似た背中に、どんな模様が見えるかな。"},
  hobby:{name:"チゴハヤブサ",sci:"Falco subbuteo",move:"soar",count:1,seasons:green,alt:19,scale:1.46,
    note:"翼の先が細くとがっているね。脚の付け根の赤茶色も見えるかな。"},
  needletail:{name:"ハリオアマツバメ",sci:"Hirundapus caudacutus",move:"soar",count:1,seasons:["summer"],alt:22,scale:1.85,
    note:"学内で見た人の話をもとにした演出です。尾の下の白い部分を探してみよう。"},
  kite:{name:"トビ",sci:"Milvus migrans",move:"soar",count:2,alt:26,
    note:"翼を広げたとき、尾の真ん中が浅くくぼんで見えるよ。"},
  buzzard:{name:"ノスリ",sci:"Buteo japonicus",move:"soar",count:1,seasons:["spring","autumn","winter"],alt:24,
    note:"下から見上げると、左右の翼に一つずつ黒い斑が見えるよ。"},
  mandarin:{name:"オシドリ",sci:"Aix galericulata",move:"swim",count:1,seasons:green,site:"pond",scale:1.48,
    note:"背中に帆のような羽を立てたオスだよ。横から眺めてみよう。"},
  cabbage:{name:"モンシロチョウ",sci:"Pieris rapae",move:"flutter",count:5,site:"grass",seasons:green,
    note:"白いはねを広げたら、黒い点を数えてみよう。"},
  peacock:{name:"クジャクチョウ",sci:"Aglais io",move:"flutter",count:3,site:"grass",seasons:green,
    note:"大きな目のような模様があるね。はねを閉じると、どう見えるかな。"},
  swallowtail:{name:"キアゲハ",sci:"Papilio hippocrates",move:"flutter",count:3,site:"grass",seasons:warm,
    note:"黄色いはねの後ろの方に、青や赤の模様が見えるかな。"},
  maackii:{name:"ミヤマカラスアゲハ",sci:"Papilio maackii",move:"flutter",count:2,site:"edge",seasons:["summer"],
    note:"南縁緑地での出会いはゲームの演出です。はねの表と裏で帯の色を見比べてみよう。"},
};
for (const [asset,t] of Object.entries(visitors)) {
  t.asset=asset;
  if (t.move==="flutter") {
    t.group="Insecta";
    t.scale=asset==="cabbage"?3:2.3;
  }
}

// 案内板と同じ成池の輪郭を使う。岸に近い側で、周回できる円が収まる場所を探す。
export function pondRoute(pts,inside,onWater) {
  if(!pts?.length) return null;
  const [x0,z0]=pts[0];
  for(let d=8;d<55;d+=2){
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,x=x0+d*Math.cos(a),z=z0+d*Math.sin(a);
      if(!inside(x,z,pts)) continue;
      const clear=pts.every(([u,v],j)=>{
        const [p,q]=pts[(j+1)%pts.length];
        const dx=p-u,dz=q-v;
        const t=Math.min(1,Math.max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)));
        return Math.hypot(x-u-dx*t,z-v-dz*t)>7.2;
      });
      if (!clear) continue;
      // 水際の急な土手は地図の輪郭より内側に出る。泳ぐ楕円と体長ぶんを水面に収める。
      if (onWater) {
        let wet = onWater(x,z);
        for (let k=0;k<32 && wet;k++) {
          const t = k*Math.PI/16;
          wet = onWater(x+7*Math.cos(t),z+5*Math.sin(t));
        }
        if (!wet) continue;
      }
      return [x,z];
    }
  }
  return null;
}

export function wildlifeSites({pond,inside,toXZ,home,avenue,grass,clear,onWater}) {
  const pool=pondRoute(pond,inside,onWater);
  const edge=toXZ(141.51104,43.07231); // 南縁緑地の散策路入口
  const [dx,dz]=avenue;
  let patch=0;
  return (site,n)=>{
    if(site==="pond") return pool;
    if(site==="edge") {
      // 道の両脇。道幅や植生が変わったら、近くの草地を探し直す。
      const sign=n%2?1:-1;
      for(const d of [5,6,4,7,8]) for(const u of [-1,-3,1,-5,3]){
        const x=edge[0]+u,z=edge[1]+sign*d;
        if(clear(x,z) && grass(x,z)) return [x,z];
      }
      return null;
    }
    // 並木の両脇から草地へ。建物や舗装の上は避ける。
    const j=patch++, along=18+(j*43)%198;
    const sign=j%2?-1:1;
    for(let k=0;k<110;k++){
      const gap=8+k%22*2.4, offset=along+Math.floor(k/22)*4;
      const x=home.x-dx*offset+sign*dz*gap,z=home.z-dz*offset-sign*dx*gap;
      if(clear(x,z) && grass(x,z)) return [x,z];
    }
    return null;
  };
}

// 池は水面の高さに合わせ、蝶は草の上で小さな八の字を描く。
export function traceVisitor(c,dt,t,ground,still) {
  const swimming=c.t.move==="swim";
  if(!still) c.ang+=dt*(swimming ? .18:1.46);
  const a=c.ang, width=swimming?6:1.32, depth=swimming?4:.74;
  const b=swimming?a:2*a;
  c.x=c.hx+width*Math.cos(a);
  c.z=c.hz+depth*Math.sin(b);
  c.yaw=Math.atan2(width*Math.sin(a),-depth*Math.cos(b)*(swimming?1:2));
  if(!still)c.phase+=dt*(swimming?2.4:31+6*Math.sin(2.3*t+c.ang));
  const above=swimming ? .022+.009*Math.sin(c.phase):.89+.26*Math.sin(3*a)+.042*Math.sin(c.phase);
  c.mesh.position.set(c.x,ground(c.x,c.z)+above,c.z);
  c.mesh.rotation.set(0,c.yaw,swimming ? .028*Math.sin(c.phase):.24*Math.sin(2*a));
  c.mesh.userData.animate(c.phase,0,still?0:t,false);
}
