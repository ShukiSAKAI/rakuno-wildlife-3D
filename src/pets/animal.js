import {v,ramp,tint,sculpt} from './sculpt.js'
import {face} from './faces.js'

const Y=v(0,1),Z=v(0,0,1)
const milk=0xfff0d3,linen=0xf8f5e9,brass=0xe3b36c
export const colors={dog:[0x175c5c,0x28847e],cat:[0x873c2d,0xd25c47]}
const stripe=(p,v)=>ramp(.37,.86,Math.cos((p.z+.018*Math.sin(v*4.6)+.016*v)*117))*ramp(-.44,.65,v)
const flank=(p,u,h)=>{
  let m=tint(0x94806a,0x625449,ramp(-.32,.97,h))
  m=tint(m,0x3a322e,stripe(p,h))
  return tint(m,linen,Math.max(ramp(-.49,-.85,h),ramp(-.10,-.19,p.z)*ramp(.45,-.16,h)))
}
function trunk({loft},body,neck,cat) {
  // 胸が深く、後脚の付け根から腹が少し上がる。首の根元と胸骨の間は境を残さない。
  const torso=cat?[
    [-.219,.234,.020,.037],[-.205,.238,.048,.070],[-.182,.240,.065,.085],
    [-.151,.236,.073,.090],[-.117,.227,.079,.093],[-.088,.224,.081,.094],
    [-.056,.222,.081,.094],[-.021,.221,.080,.093],[.008,.222,.078,.091],
    [.035,.224,.074,.086],[.060,.228,.072,.081],[.083,.232,.072,.079],
    [.108,.235,.073,.080],[.130,.233,.074,.082],[.157,.230,.070,.079],
    [.18,.229,.061,.066],[.200,.238,.041,.048],[.212,.244,.018,.023]
  ]:[
    [-.274,.349,.038,.053],[-.26,.35,.076,.093],[-.232,.344,.102,.124],
    [-.188,.336,.114,.143],[-.155,.333,.117,.145],[-.118,.331,.118,.145],
    [-.07,.33,.118,.144],[-.03,.334,.114,.137],[.018,.343,.107,.125],
    [.066,.353,.10,.111],[.109,.360,.097,.107],[.16,.356,.103,.118],
    [.205,.347,.109,.125],[.24,.338,.10,.117],[.274,.345,.080,.087],
    [.291,.354,.051,.058],[.297,.364,.019,.020]
  ]
  loft(torso.map(([z,y,w,h])=>[0,y,z,w,h]),body,cat?flank:(p,u,h)=>{
    const top=ramp(.13,.96,h)
    const shade=tint(0xd77e32,0xad5626,.68*top+.13*ramp(.06,.18,p.z))
    const chest=ramp(-.195,-.254,p.z)
    const underside=ramp(-.48+.63*chest,-.8+.86*chest,h)
    const rump=ramp(.23,.29,p.z)*ramp(.37,-.2,h)
    return tint(shade,milk,Math.max(underside,rump))
  },cat?24:20,Z)
  const ruff=cat?[
    [.193,-.145,.057,.066,0],[.214,-.156,.071,.072,0],[.247,-.164,.073,.078,.06],
    [.275,-.176,.067,.075,.31],[.302,-.192,.064,.07,.73],
    [.33,-.207,.062,.066,1],[.357,-.220,.051,.046,1]
  ]:[
    [.234,-.186,.058,.073,0],[.267,-.193,.086,.094,0],[.324,-.196,.107,.102,.07],
    [.375,-.204,.114,.106,.18],[.413,-.214,.113,.116,.40],[.454,-.228,.103,.116,.82],
    [.5,-.249,.092,.104,1],[.542,-.271,.083,.086,1],[.577,-.29,.069,.065,1]
  ]
  loft(ruff.map(([y,z,w,d,k])=>[0,y,z,w,d,[body,neck,k]]),neck,(p,u,h,t)=>{
    const low=cat?0x877563:0xc4692d
    const coat=cat?tint(low,0x5a5044,ramp(-.3,-.91,h)):tint(low,0xe39143,h+.20)
    return tint(coat,cat?linen:milk,ramp(.12,.56,h-.1*Math.sin(t*6)))
  },20,Y)
}
function tail({joint,loft},body,cat) {
  // 猫は肩より上まで伸びる長い尾。柴犬は腰の上に巻き、先を片側へ逃がす。
  const path=cat?[
    [0,.263,.158,.032],[0,.272,.194,.032],[.001,.291,.225,.031],
    [.004,.322,.249,.029],[.007,.358,.260,.027],[.011,.396,.263,.025],
    [.017,.439,.261,.023],[.022,.478,.257,.021],[.030,.508,.244,.020],
    [.041,.531,.226,.020],[.055,.542,.203,.019],[.07,.542,.184,.017],
    [.084,.532,.168,.014],[.09,.526,.163,.006]
  ]:[
    [0,.402,.217,.037],[0,.428,.257,.047],[0,.461,.297,.050],
    [.002,.501,.323,.055],[.005,.548,.327,.057],[.011,.584,.30,.057],
    [.020,.607,.256,.056],[.032,.611,.211,.052],[.048,.594,.172,.049],
    [.060,.561,.153,.048],[.07,.526,.164,.043],[.074,.511,.196,.036],
    [.074,.509,.226,.023],[.072,.516,.242,.008]
  ]
  const a=joint('tail.base',v(...path[0]),body)
  const b=joint('tail.mid',v(...path[5]),a)
  const c=joint('tail.tip',v(...path[9]),b)
  const rows=path.map(([x,y,z,r],i)=>[x,y,z,r*.90,r,i<7?[a,b,ramp(3,7,i)]:[b,c,ramp(7,11,i)]])
  loft(rows,a,(p,u,h,t,i)=>{
    if(cat)return tint(0x7c6b56,0x312d28,Math.max(ramp(.76,.88,t),i%3===2?.95:.07))
    return tint(tint(0xc26826,0xe29451,.4+.5*u),milk,Math.max(ramp(-.30,-.82,h),ramp(.61,.9,t)))
  },14)
  return [a,b,c]
}

function leg({joint,loft,oval},body,cat,front,side) {
  const key=(front?'fore':'rear')+side
  // 肩または股関節、肘または膝、手首または飛節、指の付け根。
  const x=side*(cat?(front?.043:.048):(front?.070:.076))
  const profile=cat
    ? front?[[.228,-.151],[.151,-.128],[.057,-.153],[.022,-.152]]
           :[[.231,.132],[.149,.105],[.081,.165],[.022,.139]]
    : front?[[.357,-.19],[.236,-.151],[.085,-.191],[.034,-.189]]
           :[[.358,.186],[.237,.139],[.127,.226],[.034,.201]]
  const points=profile.map(([y,z])=>v(x,y,z))
  const [a,b,c,d]=points.map((point,i)=>joint(key+'.'+i,point))
  const sizes=cat?(front?[.037,.027,.016,.016]:[.047,.039,.018,.015])
                 :(front?[.055,.038,.024,.022]:[.065,.050,.025,.021])
  const [w,q,e,f]=sizes
  const between=(i,t,k,l,bone)=>{
    const p=points[i].clone().lerp(points[i+1],t)
    return [x,p.y,p.z,k,l,bone]
  }
  const rings=[
    [x*.83,points[0].y+w*1.10,points[0].z,w*.42,w*.7,body],
    [x*.92,points[0].y+w*.59,points[0].z,w*.90,w*1.21,[body,a,.3]],
    [x,points[0].y,points[0].z,w,w*(front?1.29:1.49),[body,a,.64]],
    between(0,.36,w*.98,w*(front?1.13:1.38),[body,a,.88]),
    between(0,.67,(w+q)*.475,w*(front?.91:1.07),a),
    between(0,.96,q,q*(front?1.04:1.24),[a,b,.35]),
    between(1,.08,q*.96,q*(front?1.12:1.31),[a,b,.65]),
    between(1,.32,q*.86,q*(front?.96:1.16),b),
    between(1,.65,e*1.09,e*(front?1.16:1.39),b),
    between(1,.89,e*.94,e*(front?1.08:1.21),[b,c,.21]),
    between(1,1,e,e*1.13,[b,c,.53]),
    between(2,.27,e*.93,e*1.01,[b,c,.81]),
    between(2,.61,f,f*1.08,c),between(2,.89,f*1.15,f*1.2,[c,d,.27]),
    between(2,1,f*.96,f*1.16,[c,d,.75])
  ]
  // 断面は上から下へ。部分的な白い靴下と、毛の境目を脚ごとにずらす。
  loft(rings,a,(p,u,h,t,i)=>{
    const inner=ramp(.0,-.8,u*side)
    if(cat){
      const sock=front?(side>0?.076:.099):(side>0?.050:.066)
      const stripe=(i===4||i===7||i===9)?.53:.04
      return tint(tint(0x897764,0x392f26,stripe),linen,Math.max(.66*inner,ramp(sock+.014,sock-.011,p.y)))
    }
    return tint(tint(0xc97531,0xe9964a,t),milk,Math.max(inner*.85,ramp(front?.218:.19,front?.116:.093,p.y+.018*u)))
  },12,v(0,-1))
  const paw=points[3]
  const pad=cat?.023:.034
  const toe=cat?linen:milk
  oval(d,toe,[x,paw.y*.85,paw.z-pad*.40],[pad,paw.y*.85,pad*1.43],null,10,5)
  for(const j of [-1,0,1]){
    oval(d,tint(toe,0xc8b9a2,(j===0?.02:.13)),[x+j*pad*.50,paw.y*.55,paw.z-pad*(j===0?1.41:1.29)],
      [pad*.426,paw.y*.55,pad*.63],null,8,4)
  }
  return {side,front,points,bones:[a,b,c,d]}
}
function harness({joint,loft,tube,oval},body,neck,cat) {
  const [edge,band]=cat?colors.cat:colors.dog
  const size=cat?.68:1
  const chest=cat?[.223,-.063,.082,.096,.023]:[.331,-.079,.120,.146,.033]
  const [y,z,w,h,b]=chest
  const belt=[-1,-.86,-.69,0,.69,.86,1].map((t,i)=>{
    const bulge=[0,.002,.004,.0045,.004,.002,0][i]
    return [0,y,z+t*b*.5,w+bulge,h+bulge]
  })
  loft(belt,body,(p,u,h,t,i)=>i===0||i===6?edge:band,24,Z)
  const at=cat?[.302,-.19,.071,.078,.023]:[.449,-.226,.108,.121,.031]
  const [cy,cz,cw,ch,cb]=at
  loft([-1,-.80,-.51,.51,.80,1].map(t=>[0,cy+t*cb*.5,cz-t*.005,cw+.002*(1-Math.abs(t)),ch+.002*(1-Math.abs(t))]),
    [body,neck,.8],(p,u,h,t,i)=>i===0||i===5?edge:band,24,Y)
  for (const s of [-1,1]){
    const trace=cat?
      [[.022,.317,-.064],[.066,.286,-.112],[.072,.266,-.161],[.071,.255,-.195],[.060,.251,-.216],[.032,.264,-.242],[.012,.300,-.264]]:
      [[.032,.477,-.08],[.093,.433,-.131],[.123,.383,-.192],[.116,.359,-.232],[.089,.359,-.265],[.049,.388,-.304],[.019,.447,-.343]]
    const path=trace.map(([x,y,z],i)=>[s*x,y,z,.011*size,.012*size,[body,neck,ramp(3,7,i)*.72]])
    loft(path,body,band,8)
    oval(body,brass,[s*(w+.005),y+.023*size,z],[.007*size,.018*size,.020*size],null,8,4)
    oval(body,edge,[s*(w+.009),y+.023*size,z],[.005*size,.009*size,.011*size],null,8,4)
  }
  const top=y+h
  const spine=cat?[[.319,-.047,0],[.321,-.063,0],[.322,-.087,.12],[.313,-.104,.41],[.301,-.114,.78]]:
    [[.479,-.053,0],[.482,-.079,0],[.482,-.092,.07],[.468,-.104,.35],[.450,-.107,.79]]
  loft(spine.map(([y,z,t])=>[0,y,z,.022*size,.011*size,[body,neck,t]]),body,band,10)
  const clasp=joint('harness',v(0,top+.023*size,z-.007*size),body)
  oval(clasp,brass,[0,clasp.bindPoint.y-.006*size,clasp.bindPoint.z],[.016*size,.018*size,.013*size],null,9,5)
  return clasp
}
export function makeAnimal(kind){
  if(kind!=='dog'&&kind!=='cat')throw new TypeError('犬か猫を指定してください')
  const cat=kind==='cat'
  const tools=sculpt()
  const body=tools.joint('spine',v(0,cat?.225:.344,0))
  const neck=tools.joint('neck',cat?v(0,.255,-.173):v(0,.377,-.205),body)
  trunk(tools,body,neck,cat)
  const features=face(tools,neck,cat)
  const plumes=tail(tools,body,cat)
  const legs=[leg(tools,body,cat,true,-1),leg(tools,body,cat,true,1),
    leg(tools,body,cat,false,-1),leg(tools,body,cat,false,1)]
  const clasp=harness(tools,body,neck,cat)
  const mesh=tools.finish(cat?'すず':'むぎ')
  return {cat,mesh,body,neck,clasp,legs,tail:plumes,...features}
}
