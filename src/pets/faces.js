import {v, ramp, tint, mix} from './sculpt.js'
const Y=v(0,1),Z=v(0,0,1)
const cream=0xfff0d3, chalk=0xf8f5e9, ink=0x241f20

// 前から後ろへ、鼻梁、頬、眉間、頭頂、後頭部を連続した断面で描く。
function muzzle({loft},head,cat){
  const lines=cat?[
    [-.341,.322,.013,.010],[-.334,.321,.027,.020],[-.321,.326,.042,.028],
    [-.313,.334,.052,.039],[-.307,.340,.062,.048],[-.298,.345,.072,.059],
    [-.282,.349,.080,.066],[-.262,.349,.083,.069],[-.244,.346,.080,.067],
    [-.222,.342,.069,.060],[-.205,.339,.049,.044],[-.196,.335,.014,.018]
  ]:[
    [-.502,.513,.024,.018],[-.492,.511,.042,.032],[-.476,.508,.053,.041],
    [-.449,.508,.064,.050],[-.427,.516,.079,.061],[-.412,.530,.089,.080],
    [-.394,.540,.099,.096],[-.374,.544,.110,.106],[-.347,.545,.115,.110],
    [-.312,.541,.113,.106],[-.279,.533,.099,.094],[-.251,.518,.071,.071],
    [-.232,.507,.035,.043]
  ]
  loft(lines.map(([z,y,w,h])=>[0,y,z,w,h]),head,(p,u,h,t,i)=>{
    const ax=Math.abs(p.x)
    if(cat){
      const forehead=ramp(.361,.409,p.y)*ramp(-.223,-.287,p.z)
      const tabby=.5+.5*Math.cos(275*ax+34*(p.z+.27)+34*(p.y-.375))
      const stripes=forehead*ramp(.33,.86,tabby)
      const band=tint(0x726455,0x423934,stripes)
      const bridge=ramp(.354-.56*ax,.337-.56*ax,p.y)
      const bib=ramp(.323+.12*ax,.312+.12*ax,p.y)
      return tint(band,chalk,Math.max(bridge,bib))
    }
    const ginger=tint(0xd88336,0xab5628,ramp(.541,.653,p.y)*.46+.35*ramp(-.394,-.265,p.z))
    const nose=ramp(-.427,-.493,p.z)
    const high=mix(.503,.529,ramp(.024,.089,ax))+.014*nose-.042*ramp(-.39,-.26,p.z)
    const cheek=ramp(high+.012,high-.007,p.y)
    return tint(ginger,cream,cheek)
  },cat?32:24,Z,(p,u,h,t,i)=>{
    const cheeks=ramp(.56,.94,Math.abs(u))*ramp(.27,.0,h)
    const jowl=cat?.009:.014
    p.x+=Math.sign(u)*cheeks*jowl*ramp(.2,.5,t)*ramp(.94,.72,t)
    if(cat&&h>.08&&t<.55)p.z+=.004*ramp(.2,.7,Math.abs(u))*ramp(.76,.32,h)
    if(!cat&&h<-.58&&i<5)p.y+=.004*ramp(-.58,-.94,h)
  })
}
function ears({joint,loft},head,cat) {
  return [-1,1].map(s=>{
    const base=cat?.383:.601
    const ear=joint('ear'+s,v(s*(cat?.054:.070),base,cat?-.248:-.322),head)
    const rows=cat?[
      [.048,.374,-.251,.034,.026],[.052,.392,-.254,.036,.024],
      [.059,.408,-.253,.032,.022],[.067,.429,-.249,.025,.017],
      [.074,.451,-.242,.014,.010],[.079,.465,-.237,.006,.004],
      [.080,.469,-.236,.002,.002]
    ]:[
      [.062,.593,-.326,.046,.038],[.067,.615,-.329,.050,.039],
      [.072,.641,-.328,.046,.034],[.077,.670,-.327,.036,.026],
      [.081,.698,-.327,.022,.016],[.082,.716,-.329,.009,.008],
      [.081,.722,-.332,.003,.003]
    ]
    loft(rows.map(([x,y,z,rx,rz],i)=>[s*x,y,z,rx,rz,i===0?head:ear]),ear,(p,u,h,t)=>{
      const inner=ramp(.48,.78,h)*ramp(.91,.67,t)*ramp(.03,.27,t)
      const outside=cat?tint(0x74604c,0x302d2b,t*.88):tint(0xca7438,0x7f3c24,t*.83)
      const flesh=tint(cat?0xb46f6c:0x854125,cat?0xebae9a:0xe6a47b,1-t)
      return tint(outside,flesh,inner)
    },16,Y,(p,u,h,t)=>{
      // 外縁の折り返しで耳の中にくぼみを作る。
      p.z+=ramp(.28,.87,h)*Math.sin(Math.PI*t)*(cat?.015:.019)
      p.z-=s*u*Math.sin(Math.PI*t)*(cat?.008:.011)
    })
    return ear
  })
}
function eyes({joint,oval,tube},head,cat){
  return [-1,1].map(s=>{
    const spot=cat?v(s*.036,.350,-.313):v(s*.055,.559,-.4235)
    const eye=joint('lid'+s,spot,head)
    const tilt=[cat?.20:.38,-s*(cat?.47:.40),s*.185]
    const lens=(tone,rx,ry,rz,d=0,x=0,y=0,n=10,levels=5)=>{
      oval(eye,tone,[spot.x+s*.37*d+x,spot.y+y+.22*d,spot.z-d],[rx,ry,rz],tilt,n,levels,(p,u,h)=>{
        p.y*=1-.23*u*u
      })
    }
    if(cat){
      lens(0x302926,.0197,.0143,.011)
      lens(0xbdbe77,.0163,.0111,.0101,.0025)
      lens(0x232424,.0068,.0108,.0046,.0094)
      lens(0xfffbec,.002,.0023,.0018,.0128,-.002,.0047,7,4)
      tube(head,0x342e28,[[s*.052,.352,-.305],[s*.065,.356,-.294],[s*.075,.358,-.280,.13]],.0027)
      tube(head,0x413934,[[s*.049,.336,-.311,.6],[s*.063,.332,-.300],[s*.079,.330,-.288,.22]],.0032)
      oval(head,0xcebba3,[s*.039,.365,-.305],[.012,.005,.005],[.4,-s*.52,s*.22],9,4)
    }else{
      lens(ink,.0216,.0168,.012)
      lens(0x6e4425,.017,.014,.0102,.003)
      lens(0x201b19,.0126,.0118,.0062,.0079)
      lens(0xfffaef,.003,.003,.002,.0131,-.003,.0048,8,4)
      oval(head,0xffdcaa,[s*.054,.586,-.413],[.015,.007,.007],[.55,-s*.48,s*.19],10,5)
      tube(head,0x743e2b,[[s*.067,.562,-.418],[s*.076,.566,-.410,.36]],.0028)
    }
    return eye
  })
}
function nose({oval,tube},head,cat) {
  if(cat) {
    for(const s of [-1,1]){
      oval(head,chalk,[s*.014,.322,-.332],[.020,.014,.013],[.14,-s*.28,0],10,5)
      tube(head,0x55423e,[[0,.317,-.344],[s*.008,.314,-.342],[s*.021,.318,-.34,.14]],.00135,5)
      for(let j=0;j<3;j++){
        const y=.322+j*.004
        tube(head,0xe0d8c5,[[s*.019,y,-.34,.75],[s*.051,y+.005*(j-1),-.345],[s*(.09+.006*j),y+.012*(j-1)-.009,-.342+.004*j,.18]],.00072,4)
      }
    }
    oval(head,0xb05f57,[0,.331,-.343],[.011,.007,.006],[.15,0,0],10,5,(p,u,h)=>{p.x*=1+.57*h})
    tube(head,0x5b3a31,[[0,.329,-.346],[0,.318,-.345]],.0014)
  }else{
    oval(head,cream,[0,.483,-.451],[.051,.022,.046],[-.12,0,0],12,6)
    for(const s of [-1,1]){
      tube(head,0x825c45,[[0,.497,-.501,.55],[s*.025,.496,-.495],[s*.044,.493,-.483],[s*.054,.493,-.470],[s*.061,.496,-.454],[s*.064,.501,-.448,.25]],.002,6)
    }
    oval(head,0x282628,[0,.529,-.499],[.032,.021,.019],[.19,0,0],14,7,(p,u,h)=>{p.x*=1+.28*h})
    for(const s of [-1,1])oval(head,0x161414,[s*.014,.531,-.515],[.007,.0044,.002],[.18,-s*.4,0],8,4)
    tube(head,0x634431,[[0,.515,-.503],[0,.498,-.502]],.0014)
  }
}
export function face(tools,neck,cat) {
  const head=tools.joint('skull',cat?v(0,.334,-.231):v(0,.505,-.274),neck)
  muzzle(tools,head,cat)
  const earsPair=ears(tools,head,cat)
  const lids=eyes(tools,head,cat)
  nose(tools,head,cat)
  return {head,ears:earsPair,lids}
}
