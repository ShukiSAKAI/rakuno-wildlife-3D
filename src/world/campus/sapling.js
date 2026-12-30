// A2 前。講堂に近い順に、切り戻した幹、既設の街路樹、三脚で支えた若木。

export default function build(k) {
  const {THREE:T,sites,section,heightAt,offset,beam,ball,add,block}=k;
  const a=sites.find(s=>s.model==='memorialHall');
  function part(name,season) {
    const g=section(name,a.x,a.z,a.angle,a.base);
    g.mode='plain';
    if(season) g.seasons=[season];
    return g;
  }
  const wood=part('A2前の若木と支柱'), snow=part('A2前の寄せ雪','winter');
  snow.cast=false;
  const ground=(u,v)=>heightAt(...offset(wood,u,v))-a.base;
  const origin=(u,v)=>{
    const y=ground(u,v);
    return ([x,dy,z])=>[u+x,y+dy,v+z];
  };
  const tree=origin(31.15,-27.26), stump=origin(22.48,-28.15);
  const bark='#655a53', dark='#584f48';
  function limb(at,pts,color=bark,sides=6) {
    for(let i=1;i<pts.length;i++) {
      const p=pts[i-1], q=pts[i];
      beam(wood,at(p),at(q),p[3],color,sides,q[3]);
      if(i<pts.length-1 && q[3]>=.035)
        ball(wood,...at(q),q[3]*1.13,q[3]*1.2,q[3]*1.13,color);
    }
  }
  function foot(at,w) {
    const [x,y,z]=at([0,0,0]);
    block(wood,x,z,w,w,y-.15,y+1.65);
  }
  // 太い方は約1mで切れ、脇から出た細い幹だけが道側に残る。
  limb(stump,[[0,-.13,0,.14],[0,.23,0,.122],[.024,.76,0,.104],[.016,.91,.01,.098]],bark,8);
  limb(stump,[[.02,.72,0,.083],[-.06,1.19,-.21,.078],[-.19,1.83,-.52,.069],[-.27,2.31,-.64,.064]],dark,8);
  for(const [x,y,z,r] of [[.016,.91,.01,.083],[-.27,2.31,-.64,.052]])
    beam(wood,stump([x,y-.006,z]),stump([x,y+.002,z]),r,'#96755d',8);
  limb(stump,[[-.26,2.29,-.64,.018],[-.26,2.55,-.63,.014],[-.265,2.69,-.64,.005]],'#75573f',5);
  foot(stump,.23);

  // 枝の芯は真っすぐ立てず、支柱に結んだところから外側へ曲げる。
  const knot=[.4,1.95,-.27,.046],fork=[.96,2.48,-.56,.038];
  limb(tree,[[0,-.18,0,.077],[0,.21,0,.065],[.06,.78,.055,.056],[.006,1.11,.01,.054],
    [.13,1.61,-.12,.05],knot,[.83,2.1,-.45,.042],fork,[.94,2.83,-.56,.033],
    [1.1,3.23,-.44,.02],[1.29,3.52,-.33,.005]],dark);
  limb(tree,[[.13,1.61,-.12,.027],[.36,2.04,-.2,.022],[.9,2.41,-.34,.014],[1.52,2.67,-.54,.004]],bark,5);
  foot(tree,.15);
  const canopy=[];
  // 細い枝は枝分かれの起点に戻って分岐し、終点は季節の葉の位置も兼ねる。
  function spray(points) {
    limb(tree,points,dark,5);
    const p=points.at(-2), q=points.at(-1), dx=q[0]-p[0], dz=q[2]-p[2];
    for(const dir of [-1,1]) {
      const b=[p[0]+dx*.53-dir*dz*.48,p[1]+(q[1]-p[1])*.6+.11,p[2]+dz*.53+dir*dx*.48,.008];
      const tip=[b[0]+.22*dx-dir*.18*dz,b[1]+.18,b[2]+.22*dz+dir*.18*dx,.003];
      limb(tree,[p,b,tip],bark,4);
    }
    canopy.push(tree(q));
  }
  spray([fork,[1.31,2.57,-.6,.03],[1.89,2.69,-.76,.019],[2.64,2.85,-.9,.005]]);
  spray([[1.31,2.57,-.6,.02],[1.52,2.79,-.71,.014],[1.88,3.2,-.81,.004]]);
  spray([[.94,2.83,-.56,.027],[1.47,2.92,-.75,.022],[2.13,3.12,-.95,.015],[2.68,3.39,-1.12,.004]]);
  spray([[1.1,3.23,-.44,.021],[1.52,3.53,-.65,.012],[2.03,3.85,-.71,.004]]);
  spray([fork,[1.31,2.89,-.17,.022],[1.69,3.11,.23,.015],[2.25,3.21,.47,.004]]);
  spray([[.94,2.83,-.56,.02],[1.13,3.1,-.17,.016],[1.23,3.49,.26,.004]]);
  spray([[1.1,3.23,-.44,.016],[1.19,3.63,-.49,.012],[1.18,3.93,-.8,.004]]);
  spray([fork,[1.05,2.73,-.93,.022],[1.09,3.08,-1.39,.012],[1.2,3.24,-1.93,.004]]);
  spray([[1.05,2.73,-.93,.015],[1.54,2.84,-1.2,.011],[2.12,2.85,-1.39,.004]]);
  for(const [s,colors] of [['spring',['#9cbe71','#83ae64']],['summer',['#528454','#40734a']],['autumn',['#ba7644','#a55a3a']]]) {
    const foliage=part('A2前の若葉・'+s,s);
    canopy.forEach(([x,y,z],i)=>{
      ball(foliage,x-.19,y-.06,z,.57,.49+i%3*.055,.56,colors[i%2]);
      ball(foliage,x-.37,y-.18,z+.17,.39,.38,.38,colors[(i+1)%2]);
    });
  }

  // 上端を交差させた二本に手前の一本を添え、幹との結束点は低く。
  const legs=[[1.36,-.4,.185,2.46,-.15],[-.6,-.74,.421,2.03,-.25],[.1,.93,.31,2.47,-.216]];
  for(const [du,dv,u,y,v] of legs) {
    const [x,,z]=tree([du,0,dv]);
    const low=ground(x,z)-.16;
    beam(wood,[x,low,z],tree([u,y,v]),.045,'#554d41',7,.039);
    // 歩行時に足先を避けられる程度の細い当たり。
    block(wood,x,z,.09,.09,low,low+.84);
    beam(wood,tree([u,y-.005,v]),tree([u,y+.006,v]),.029,'#947c5c',6);
  }
  for(const [x,y,z] of [[.285,2.32,-.16],[.406,1.94,-.25]]) {
    for(let i=0;i<3;i++)
      beam(wood,tree([x,y+i*.028,z]),tree([x,y+i*.028+.024,z]),.087,'#362f2c',8);
  }

  // 街灯脇のひとかたまりの雪。外縁は起伏に沿って地面の下へ返す。
  function drift(u,v,rx,rz,lift,phase) {
    const n=12, vertices=[], indices=[];
    for(const [j,[r,y]] of [[1,0],[.87,.37],[.63,.74],[.34,.93]].entries()){
      for(let i=0;i<n;i++) {
        const t=i*2*Math.PI/n;
        const d=r*(1+.10*Math.sin(5*t+phase)+.07*Math.cos(3*t+phase));
        const x=u+rx*(d*Math.cos(t)+.08*y), z=v+rz*(d*Math.sin(t)-.13*y);
        vertices.push(x,ground(x,z)+(j?lift*y*(1+.075*Math.sin(t*4+phase+j*.81)):-.05),z);
        if(j) {
          const first=j*n+i,next=j*n+(i+1)%n;
          indices.push(first-n,first,next,first-n,next,next-n);
        }
      }
    }
    vertices.push(u+rx*.08,ground(u,v)+lift,v-rz*.13);
    for(let i=0;i<n;i++) indices.push(3*n+i,4*n,3*n+(i+1)%n);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    add(snow,geo,'#e7eff6');
  }
  drift(34.4,-26.5,2.41,1.61,1.28,.3);
  drift(33.36,-25.99,1.46,.95,1.38,2);
  drift(31.94,-25.27,.93,.81,.89,1.4);
  drift(31.19,-27.07,1.96,1.32,.17,.9);
  drift(22.54,-28.12,.52,.54,.109,2.2);
}
