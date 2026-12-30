// 講堂玄関。雪の見た目から独立させ、冬でも階段は一段ずつ登れる。
export default function details(k){
 const {sites,block,section}=k, hall=sites.find(h=>h.model==='memorialHall')
 const g=section('講堂・風除室の段差と正面',hall.x,hall.z,hall.angle,hall.base)
 const u=.45
 for(let i=0;i<4;i++)block(g,u,-20.48+.16+i*.32,2.914,.321,-.2,.325+i*.12)
 block(g,u,(-19.20-16.48)/2,3.43,2.728,-.2,.685)
 block(g,u,(-16.48-14.3)/2,3.43,2.18,-.25,3.22)
 for(const sign of [-1,1])block(g,u+sign*1.81,-19.94,.18,.18,-.3,2.905)
 block(g,u,-17.52,4.16,5.84,2.85,3.22)
 for(const [x,z] of [[8.84,-15.08],[-8.16,-15.24]]){
   for(let j=0;j<16;j++){
     const dx=(j+.5-8)*.285
     block(g,x+dx,z,.286,2*Math.sqrt(2.28**2-dx**2),-.38,9.25)
   }
 }
 for(let x=-7;x<7.1;x+=.5)block(g,.36+x,-13.33,.502,2.70,-.22,10.93-.16*Math.abs(x))
}
