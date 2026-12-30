// 道をそれた先の舗装。見えていない雪の下は推定。路面と同じ格子で切り、地形に沿わせる。
export default function build(k){
 const {THREE:T,section,parts,terrain:{x0,z0,dx,dz,nx,nz},terrainFaces,heightAt,local,offset,scene,path,season}=k
 const {abs,PI,sin,cos,sqrt,max,min}=Math,clamp=x=>max(0,min(x,1))
 let seed=2144
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const hall=k.sites.find(s=>s.model==='memorialHall')
 const [a,b]=parts.get(704).pts[4],[c,d]=parts.get(704).pts[6],tower=section('中央館前',(a+c)/2,(b+d)/2,Math.atan2(b-d,c-a))
 const [xx,zz]=parts.get(737).pts[2],[xe,ze]=parts.get(737).pts[1],bridge=section('外階段前',xx,zz,Math.atan2(xx-xe,zz-ze))
 function patch(name,light=true){
   const pos=[],uv=[],ix=[],opacity=[]
   function rect(g,L,U,R,B,s0=0,t0=0,s1=1,t1=1,lift=.018,al=1,farL=L,farR=R){
    const pt=(u,v,s,t)=>{const [x,z]=offset(g,u,v);return [(x-x0)/dx,(z-z0)/dz,s,t]}
    terrainFaces([pt(L,U,s0,t0),pt(farL,B,s0,t1),pt(farR,B,s1,t1),pt(R,U,s1,t0)],nx,nz,p=>{
      if(p.length<3)return
      const start=pos.length/3
      for(let [i,j,s,t] of p){
       const x=x0+i*dx,z=z0+j*dz
       pos.push(x,heightAt(x,z)+lift,z);uv.push(s,t);opacity.push(1,1,1,al)
      }
      for(let i=1;i<p.length-1;i++){
       const x=(p[i][1]-p[0][1])*(p[i+1][0]-p[0][0])-(p[i][0]-p[0][0])*(p[i+1][1]-p[0][1])
       if(abs(x)>1e-10)ix.push(start,start+i+(x<0?1:0),start+i+(x>0?1:0))
      }
    })
   }
   function done(texture,lift,tonal=true){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(opacity,4))
    geo.setIndex(ix);geo.computeVertexNormals();geo.computeBoundingSphere()
    const mat=new (light?T.MeshLambertMaterial:T.MeshBasicMaterial)({map:texture,transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-lift,polygonOffsetUnits:-lift,toneMapped:tonal})
    const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.matrixAutoUpdate=false
    mesh.userData.campusScenery=mesh.userData.shadowSet=true;mesh.receiveShadow=light;mesh.castShadow=false
    mesh.raycast=()=>{};mesh.renderOrder=lift-6;scene.add(mesh)
    return mesh
   }
   return {rect,done}
 }
 function canvas(w,h){
   const cv=document.createElement('canvas')
   cv.width=w;cv.height=h
   const ctx=cv.getContext('2d'),tex=new T.CanvasTexture(cv)
   tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
   return [ctx,tex]
 }
 const asphalt=patch('玄関のアプローチと講堂の前庭')
 // 中央館のひさしの手前、小道が終わるところで圧雪の車道へ出る。
 asphalt.rect(tower,-.86,3.01,2.24,11.065,.017,.79,.454,.996)
 // 手前は路面に消えていく。銅像と石碑の向こう側は植え込みとして残す。
 asphalt.rect(hall,-13.38,-33.05,12.42,-20.41,0,0,1,.75)
 function finish(win){
   const [ctx,tex]=canvas(1536,1024)
   const put=(x,z,w,h,col,alpha=1)=>{ctx.globalAlpha=alpha;ctx.fillStyle=col;ctx.fillRect(x,z,w,h)}
   const oval=(x,y,w,h,a,col,alpha)=>{
     ctx.globalAlpha=alpha;ctx.fillStyle=col;ctx.beginPath()
     ctx.ellipse(x,y,w,h,a,0,2*PI);ctx.fill()
   }
   function pavers(x,y,w,h,X,Y,opacity){
     put(x,y,w,h,'#705850')
     const bricks=['#906f62','#a07967','#9d7e70','#ab836d','#917469','#977461','#9e7563','#876a60','#a28479']
     ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()
     for(let j=0;j<h/Y;j++)for(let i=-(j%2)*.5;i<w/X;i++){
       put(x+i*X+.38,y+j*Y+.48,X-.78,Y-1,bricks[Math.floor(rnd()*bricks.length)],opacity)
       put(x+i*X+.58,y+j*Y+.58,X-.95,.62,'#ffdfcc',.16)
     }
     ctx.restore()
   }
   if(!win)pavers(0,0,1536,768,16,8.4,.84)
   else{
    put(0,0,1536,768,'#dbe8f5')
    // 緩く向きを変える二筋の轍。底を青灰色に、脇の削り雪は細く明るく。
    function tyre(x,y,r,a0,a1,width,strong){
     for(let dr of [-45,45]){
       for(let j=0;j<20;j++){
         ctx.lineWidth=width*(.19+rnd()*.83)
         ctx.globalAlpha=strong*(.013+rnd()*.02)
         ctx.strokeStyle=j%4?'#577c9e':'#f9ffff'
         ctx.beginPath()
         ctx.arc(x,y,r+dr+(rnd()-.5)*width,a0+rnd()*.14,a1-rnd()*.14);ctx.stroke()
       }
       for(let i=0;i<1300;i++){
         let a=a0+rnd()*(a1-a0),R=r+dr+(rnd()-.5)*width
         oval(x+R*cos(a),y+R*sin(a),.21+rnd()*1.15,1.5+rnd()*4.8,a,i%3?'#6f89a3':'#feffff',.045*strong*rnd())
       }
     }
    }
    tyre(783,-160,740,.007,PI-.1,16,.82)
    tyre(634,-312,723,-.08,PI-.07,13,.62)
    tyre(340,592,665,-2.4,1.42,12,.33)
    for(let i=0;i<6200;i++){
     let X=1536*rnd(),Y=rnd()*760,r=1+rnd()**3*14
     oval(X,Y,r*1.27,r*.52,rnd()*PI,i%3?'#89abc8':'#fff',.07*rnd())
    }
    for(let i=0;i<5;i++){
     let origin=225+rnd()*1040
     for(let j=0;j<23;j++){
      const y=j*34+rnd()*6
      const x=origin+(800-origin)*(y/806)+5*sin(j*.32)+(j%2?5:-5)+rnd()*4
      oval(x,y,3.6,8,.004*(800-origin)/3,'#8aa2ba',.165*rnd())
      oval(x-1.5,y+3,3.2,4.4,0,'#fff',.1*rnd())
     }
    }
   }
   ctx.globalAlpha=1
   const fade=(x,y,dx,dy,width=1536,height=768)=>{
     const g=ctx.createLinearGradient(x,y,x+dx,y+dy)
     g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,1)')
     ctx.globalAlpha=1;ctx.fillStyle=g;ctx.fillRect(0,0,width,height)
   }
   ctx.globalCompositeOperation='destination-in'
   fade(0,0,0,win?170:52);fade(0,0,win?218:22,0);fade(1536,0,win?-234:-21,0);fade(0,768,0,win?-96:-14)
   ctx.globalCompositeOperation='source-over'
   pavers(0,799,724,225,40,7.45,1)
   if(win){
     for(let i=0;i<3800;i++){
       const y=804+220*rnd(),x=(i%2?687:17)+(i%2?-1:1)*rnd()**2*(25+44*rnd()+max(0,y-974)*4)
       oval(x,y,rnd()*27,1+rnd()*5.8,.05,rnd()>.28?'#e4edf9':'#c4d6e5',.91*rnd())
     }
     for(let i=0;i<640;i++)oval(rnd()*740,1021-20*rnd()**2,rnd()*27,1+rnd()*3.1,0,'#d3e5f3',.66*rnd())
   }
   return tex
 }
 const winter=finish(true),solid=finish(false),cover=asphalt.done(winter,3)
 season(s=>{cover.material.map=s==='winter'?winter:solid})
 // 柱・台座・植え込みの根元に、ごく柔らかい接地の陰。細い支柱が浮くのを防ぐ。
 const [cc,shadow]=canvas(128,128)
 const blend=cc.createRadialGradient(64,64,0,64,64,64)
 for(const [f,a]of [[0,1],[.15,.78],[.34,.4],[.61,.115],[.9,.008],[1,0]])blend.addColorStop(f,'rgba(24,43,62,'+a+')')
 cc.fillStyle=blend;cc.fillRect(0,0,128,128)
 const contact=patch('軒下と根元の陰',false)
 const shade=(g,u,v,r,s,f)=>contact.rect(g,u-r,v-s,u+r,v+s,0,0,1,1,.021,f)
 for(const u of [.36,3.39])for(const v of [-24.9,-16.5,-2,4.16])shade(bridge,u,v,1.34,1.38,.46)
 shade(bridge,1.85,-8.5,7,28,.21)
 for(const [u,v,w]of [[5.25,1.9,3],[39.05,.19,5.6]])shade(bridge,u,v,w,1.28,.43)
 shade(tower,0,.91,10.15,5,.45)
 for(const u of [-2.97,2.97])shade(tower,u,2.47,1.06,1.07,.32)
 shade(hall,.39,-20.18,6.5,2.11,.51)
 for(let side of [-1,1]){
   shade(hall,side*6.83,-18.96,7,6.94,.42)
   for(let i=0;i<8;i++)shade(hall,side*(2.42+i*1.22),-20.09,1.65,2.43,.28)
 }
 const [su,sv]=local(hall,-338.7,55.6)
 shade(hall,su,sv,1.74,1.71,.53)
 shade(hall,-13.8,-29.7,2.24,1.1,.55)
 const root={x:0,z:0,c:1,s:0}
 for(const [t,v,r]of [[22.18,8.7,.64],[64.93,5.89,.7],[93.73,7.47,.68],[165.7,5.3,.7],[147.34,-22.89,.78],[145.23,-52.8,.74],[144.75,6.91,.71],[38.95,-7.56,1.46],[57.06,9.35,1.24],[62.7,11.4,1.6],[64.54,14.62,1.13],[69.69,13.71,1.54],[72.7,11.4,1.42],[74.35,12.82,1.19],[116.67,8.09,2.14],[150.95,3.59,1.55],[120.12,-11.83,2.12],[129.32,-7.32,2.16]]){
   shade(root,...path(t,v),r,r,.52)
 }
 contact.done(shadow,4,false)
 // 除雪した通り道の両側。基礎に沿う雪と、広場の縁に寄せた雪の高さを変える。
 const crust=section('玄関と前庭の雪寄せ')
 crust.seasons=['winter'];crust.cast=false;crust.mode='plain'
 const p=[],colors=[],idx=[]
 const color=new T.Color()
 function drift(g,x,z,rx,rz,peak,turn=0){
   const m=13,n=4,o=p.length/3,sc=sin(turn),cs=cos(turn),phi=rnd()*6,tilt=.04+rnd()*.17
   for(let j=0;j<=n;j++){
     for(let i=0;i<m;i++){
       const f=i*PI*2/m,q=j/n
       const r=q*(1+.126*sin(f*3+phi)+.1*sin(f*5+phi*3)+.045*(rnd()-.5)),du=rx*cos(f)*r,dv=rz*sin(f)*r
       const [xx,zz]=offset(g,x+cs*du+sc*dv,z-sc*du+cs*dv)
       let top=peak*(1-.21*q-.82*q*q)*(1+q*tilt*sin(f+phi)+q*.12*(rnd()-.5))-.014*q**6
       p.push(xx,heightAt(xx,zz)+top,zz)
       color.setRGB(.801,.86,.94).multiplyScalar(1-.139*q**3+.03*(rnd()-.5))
       colors.push(color.r,color.g,color.b)
       if(j){const a=o+(j-1)*m+i,b=o+(j-1)*m+(i+1)%m
         if(j>1)idx.push(a,b,b+m)
         idx.push(a,b+m,a+m)}
     }
   }
 }
 for(const side of [-1,1]){
   drift(tower,side*5.35,2,3.38,1.69,.57)
   for(let i=0;i<8;i++)drift(tower,.69+side*(2.21+.21*rnd()),3.22+i*1.04,.72+.32*rnd(),1.02+.62*rnd(),.18+.24*rnd())
   drift(bridge,39.45+side*5.16,.88,.91,2.67,.52)
   drift(bridge,39.45+side*5.06,2.64,1.05,2.13,.88)
   drift(bridge,5.24+side*1.49,1.38,.64,1.59,.31)
   for(let i=0;i<10;i++)drift(hall,side*(2.6+1.23*i),-20.25-.48*rnd(),1.48,1.14+.36*rnd(),.19+.144*rnd(),.25*sin(i))
 }
 for(let i=0;i<8;i++)drift(hall,-12.29+sin(.55*i)*1.52,-22.5-i*1.17,.9+.31*rnd(),1.28,.18+.22*rnd(),.24)
 for(let i=0;i<5;i++)drift(hall,10.7-i*.27,-22.8-i*1.27,.7+rnd(),1.5,.22+.22*rnd())
 for(let i=0;i<11;i++){const f=i*PI*2/11;drift(hall,su+.51*cos(f),sv+.51*sin(f),.31+.15*rnd(),.26+.12*rnd(),.071+.1*rnd())}
 for(const [t,v,h] of [[47.8,-6.45,.49],[49.6,-5.9,.73],[51.4,-5.8,.72],[53.2,-5.9,.61],[55,-5.83,.48],[56.8,-6,.43],[58.6,-6.55,.35],[60.4,-7.2,.26]])drift(root,...path(t,v),2.35,1.68,h,.679)
 const keep=seed
 const student=k.sites.find(s=>s.model==='studentCenter')
 if(student){

   // 斜面に積もった一続きの面。入口だけ薄く、路面に面した除雪の縁で白く崩す。
   const U=83,V=30,origin=p.length/3
   const fade=(a,b,x)=>{const q=clamp((x-a)/(b-a));return q*q*(3-2*q)}
   const mound=(d,w)=>Math.exp(-((d/w)**2))
   for(let j=0;j<=V;j++){
     for(let i=0;i<=U;i++){
       const u=-12+i*30/U,v=21.8+9.73*j/V
       const [X,Z]=offset(student,u,v)
       const stairs=fade(-5.72,-4.47,u)*fade(3.99,3.12,u)
       const back=fade(21.8,24.1,v),front=fade(31.52,30.12,v-.085*sin(u*.5))
       const brim=29.69+.11*sin(u*1.72)+.12*sin(u*.54)
       const cut=mound(v-brim,v>brim?.36:.94)
       const fall=fade(17.96,15.33,u)*fade(-11.98,-10.06,u)
       const lip=.095+.158*mound(u-4.83,1.8)+.14*mound(u+6.22,3.8)
       const mass=back*front*fall*((.215+.08*sin(u*.44)+.26*mound(u-4.04,2.12)+.13*mound(u+5.71,2.65))*(1-stairs)*fade(30.33,27.11,v)+(1-stairs*.64)*cut*lip)
       const fleck=.28*sin(u*7+v*13)+.22*sin(u*4-v*6)+.5*(rnd()-.5)
       const lift=mass*(1+.109*fleck+.044*sin(u*2+v*.6))-.045*clamp(1-10*mass)
       p.push(X,heightAt(X,Z)+lift,Z)
       const tint=.977+.024*sin(u*.66)+.025*fleck+.05*cut*fleck
       colors.push(.814*tint,.878*tint,.964*tint)
       if(i&&j){
         const n=origin+j*(U+1)+i
         idx.push(n-U-2,n-1,n,n-U-2,n,n-U-1)
       }
     }
   }
 }
 seed=keep
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals()
 k.add(crust,geo,null)

 const mat=patch('外階段に続く黒い帯')
 mat.rect(bridge,38.85,-4.81,41.80,.203,0,0,1,1,.032,1,38.45,41.04)
 const [matC,matT]=canvas(256,448)
 matC.fillStyle='#37353a';matC.fillRect(0,0,256,448)
 for(let i=0;i<6;i++){
   matC.fillStyle=i===0?'#6b5543':'#8b6243'
   matC.save();matC.translate(0,38+70*i);matC.rotate((rnd()-.5)*.025)
   matC.fillRect(3,0,250,3.8+2*rnd());matC.restore()
 }
 for(let i=0;i<6900;i++){
   const x=256*rnd(),y=448*rnd()
   matC.globalAlpha=(x<14||x>242||y<9?.47:.19)*rnd();matC.fillStyle=i%2?'#b6b3a1':'#0b1424'
   matC.fillRect(x,y,.25+6*rnd(),.5+1.9*rnd())
 }
 for(let i=0;i<920;i++){
   const x=i%2?256-18*rnd()**2:11*rnd()**2
   matC.globalAlpha=.26+rnd()*.48;matC.fillStyle='#dfebf4'
   matC.fillRect(x,448*rnd(),1+rnd()*6,1+rnd()*4)
 }
 const treads=mat.done(matT,5)
 // 冬の写真からは舗装材を判別できない。通り道を塞がず、橋脚と玄関につながる灰色の面に。
 const paving=patch('渡り廊下と外階段前の舗装（推定）')
 paving.rect(bridge,-.45,-4.83,6.86,2.29,0,0,1,.95)
 paving.rect(bridge,-.15,-17.88,4.2,-9.39,0,0,.58,1)
 paving.rect(bridge,34.56,-4.83,44.37,.29,.02,0,.92,.73)
 const [cp,pt]=canvas(320,320)
 cp.fillStyle='#96918a';cp.fillRect(0,0,320,320)
 for(let i=0;i<2600;i++){
   cp.fillStyle=i%3?'#d4cdc0':'#5b6067';cp.globalAlpha=.09*rnd()
   cp.fillRect(320*rnd(),320*rnd(),1+rnd()*5,1+rnd()*4)
 }
 cp.globalAlpha=.43;cp.fillStyle='#625d59'
 for(let j=0;j<6;j++){cp.fillRect(j*64,0,.8,320);cp.fillRect(0,j*64,320,.8)}
 const concrete=paving.done(pt,2)
 season(s=>{concrete.visible=s!=='winter';treads.visible=!concrete.visible})
}
