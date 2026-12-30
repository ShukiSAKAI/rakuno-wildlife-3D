// 実写推定の先端は道路端と重なる。除雪した道路を侵さない最も近い位置を使う。
export default function build({THREE,parts,section,offset,heightAt,box,block,add}){
 const [[x0,z0],[x1,z1]]=[parts.get(737).pts[2],parts.get(737).pts[1]]
 const angle=Math.atan2(x0-x1,z0-z1)
 const g=section('B1の袖壁',x0,z0,angle), s=section('B1の側雪',x0,z0,angle)
 s.seasons=['winter'];s.cast=false;g.mode=s.mode='plain'
 const hit=(u,v)=>heightAt(...offset(g,u,v))
 const low=hit(39.465,.2)-.015, far=.202
 const pos=[],ink=[]
 const gray=new THREE.Color('#d3e1ed'),lit=new THREE.Color('#f3f6fe')
 const tri=(a,b,c)=>{
   if((b[2]-a[2])*(c[0]-a[0])<(b[0]-a[0])*(c[2]-a[2]))[b,c]=[c,b]
   for(const v of [a,b,c]){
    pos.push(...v.slice(0,3));ink.push(...gray.clone().lerp(lit,v[3]).toArray())
   }
 }
 for(const dir of [-1,1]){
  const u=dir<0?34.697:44.233
  const tip=dir<0?-4.18:-3.69
  const mid=(tip+far)/2, depth=far-tip
  const y0=Math.min(hit(u,tip),low)-.21, y1=low+.71
  if(dir<0){
  box(g,u,(y0+y1)/2,mid,.254,y1-y0,depth,'#919a9f')
  box(g,u,y1-.004,mid,.273,.041,depth+.006,'#bcc1c1')
  block(g,u,mid,.254,depth,y0,y1+.017)
  // 除雪された中央を空ける。道路へ向かって薄れ、雪の上面を階段側につなぐ。
  box(s,u,y1+.032,mid+.026,.261,.032,depth-.04,'#f0f5fc')
  }
  for(const exterior of [false,true]){
   if(dir>0 && exterior) continue
   let last
   for(let j=0;j<=18;j++){
    const t=j/18, v=tip-.07+t*(exterior?5.44:4.94), row=[]
    const edge=dir<0?38.83-.38*t:41.79-.72*t
    const a=u+(exterior?.097:-.103)*dir,b=exterior?u+dir*(dir<0?5.96:1.38):edge
    for(let k=0;k<=11;k++){
      const q=k/11, u0=a+(b-a)*q+.064*Math.sin(12*t+dir*2)*q
      const smooth=x=>x*x*(3-2*x)
      const size=(exterior ? dir<0?1.10:.42:.525)
      const crest=exterior?(dir<0?.52:.33):.14
      const shape=q<crest?.72+.28*smooth(q/crest):1-smooth((q-crest)/(1-crest))
      const roll=.063*Math.sin(4.55*u0-4.61*v)+.037*Math.sin(9.3*v+5*u0)
      const height=size*shape*Math.min(1,t*(exterior?2.1:2.9))*(.76+.21*t+roll)
      const z=v+.069*Math.cos(5*q+7*t)*Math.sin(Math.PI*t)
      row.push([u0,hit(u0,z)-.046+height,z,.18+shape*.65+roll])
    }
    if(last)for(let i=1;i<row.length;i++){tri(last[i-1],last[i],row[i]);tri(last[i-1],row[i],row[i-1])}
    last=row
   }
  }
 }

 const rampStart=-3.70,rampEnd=3.05,back=4.93
 const top=parts.get(1402).base+.138,entry=hit(45.92,rampStart)+.024
 const rise=(top-entry)/(rampEnd-rampStart)
 function taper(u,w,v0,v1,h0,h1,ink,walk=false){
   const len=v1-v0
   const thick=walk?.115:.042
   box(g,u,(h0+h1)/2-thick/2,(v0+v1)/2,w,thick,Math.hypot(len,h1-h0),ink,0,-Math.atan2(h1-h0,len))
   const n=Math.ceil(len/.2)
   for(let i=0;i<n;i++){
    const h=h0+(h1-h0)*(i+.5)/n,v=v0+len*(i+.5)/n
    block(g,u,v,w,len/n+.0005,58.01,h)
    if(!walk)box(g,u,(h+58)/2-.009,v,w-.009,h-58-.018,len/n+.001,'#939ca3')
   }
 }
 const curb=44.23,outer=47.6
 taper(45.908,3.204,rampStart,rampEnd,entry,top,'#a7a9a8',true)
 taper(45.908,3.204,rampEnd,back,top,top,'#aaa9a8',true)
 taper(curb,.253,rampStart,.201,entry+.062,low+.71,'#b9bec4')
 taper(outer,.206,rampStart,1.40,59.19,59.19,'#bdc3c6')
 taper(outer,.206,1.4,3.0,59.19,top+.19,'#bdc3c6')
 taper(outer,.206,3,back,top+.19,top+.19,'#bdc3c6')
 box(s,outer,59.213,-1.15,.212,.05,5.088,'#edf4fb')
 // 冬は縁に残雪があり、中央は除雪されているとした。
 for(const dir of [-1,1]){
    const start=dir>0?47.51:44.32
    for(let j=0;j<20;j++){
       const t=dir>0?1:-1
       const row=i=>{
         const v=rampStart+(rampEnd-rampStart)*i/20
         const y=entry+rise*(v-rampStart), d=.42+.14*Math.sin(i*.9+dir)
         return [[start,y+.08+.03*Math.cos(i),v,.94],[start-t*d,y-.011,v,.26]]
       }
       const [a,b]=row(j),[c,d]=row(j+1)
       tri(a,b,c);tri(b,c,d)
    }
 }
 const geo=new THREE.BufferGeometry()
 for(const [n,v] of [['position',pos],['color',ink]])geo.setAttribute(n,new THREE.Float32BufferAttribute(v,3))
 geo.computeVertexNormals()
 add(s,geo,null)
}
