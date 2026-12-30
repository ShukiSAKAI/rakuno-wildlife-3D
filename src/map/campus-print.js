// 構内図の画面にだけ使う版画。道や建物の輪郭は chart-paint.js のパスで描く。
function canvas(w,h,draw) {
  const paper=document.createElement('canvas')
  paper.width=w;paper.height=h
  const pen=paper.getContext('2d')
  pen.lineCap='round';pen.lineJoin='round'
  draw(pen)
  return paper
}
function wash(p,d,col) {
  p.fillStyle=col
  p.fill(new Path2D(d))
}
function pencil(p,d,col,w) {
  p.lineWidth=w;p.strokeStyle=col
  p.stroke(new Path2D(d))
}
function pattern(g,size,draw) {
  return g.createPattern(canvas(size,size,draw),'repeat')
}

// 幹と枝を小さな絵に一度だけ描き、並木の木と同じ中心に置く。
function tree(light) {
  return canvas(72,96,p=>{
    p.scale(8,8);p.translate(4.5,6)
    wash(p,'M-3.1 4 Q0 3.2 3.8 4.5 Q4 5.4 0 5.3 Q-3.8 5.1 -3.1 4','#31563e44')
    const d='M-.5 3.2 C-3.5 3.1 -4.4 1.6 -3.6 -.7 C-4 -2.9 -2.6 -5.3 -.7 -5.4 C1.5 -6.3 3.4 -4 3.2 -2 C5 .5 3.1 3.6 -.5 3.2Z'
    wash(p,d,light?'#679c64':'#4d8960')
    wash(p,'M-3.5 .4 Q-4.3 -4.9 -.7 -5.3 Q1.5 -5.9 2.2 -4 Q.6 -4.4 .5 -2 Q-1.3 -2.5 -2.1 -.1Z',light?'#afd275':'#91bc6c')
    wash(p,'M.3 3 Q2.8 2 2.8 -.7 Q4.5 .7 2.7 2.3 Q2 3 0 3.2','#386e54')
    pencil(p,d,'#39684e',.38)
    pencil(p,'M.1 4.9 L0 -2.6 M.1 1 L-2 -.9 M.1 -.1 L1.7 -1.9','#fffbed',.86)
    pencil(p,'M-.25 4 L.1 4 M.4 2.5 L.12 2.5','#27473f',.4)
  })
}

// 画面の縁の方位盤と合わせる小さな挿絵。地図の外の余白だけに印刷する。
function headpiece() {
  return canvas(480,120,p=>{
    p.scale(2,2)
    wash(p,'M0 44 Q48 19 110 34 T240 46 Q136 61 0 44','#c3d9b5')
    wash(p,'M0 44 Q45 34 112 45 Q183 28 232 47 Q141 59 0 44','#99bd8a')
    wash(p,'M18 45 Q72 35 139 48 Q166 54 212 47 Q104 63 18 45','#6f9f7e')
    wash(p,'M83 54 Q105 49 110 43 Q112 39 101 37 Q117 37 115 42 Q110 48 95 55','#fff8dc')
    for(const [x,y,s] of [[77,45,.61],[43,44,.86],[58,48,1.13],[175,45,.69],[187,47,.47]]){
      p.save();p.translate(x,y);p.scale(s,s)
      wash(p,'M-2 -8 C-13 -8 -12 -21 -8 -30 Q-1 -45 6 -35 Q10 -27 9 -21 Q13 -7 -2 -8',s>.8?'#47886b':'#669b65')
      wash(p,'M-9 -16 Q-12 -33 -3 -37 Q4 -41 6 -31 Q-1 -33 -3 -24 Q-7 -23 -9 -16','#94ba74')
      pencil(p,'M0 0 L-1 -31 M0 -19 L-6 -25 M0 -15 L6 -22','#fffdf0',2.8)
      pencil(p,'M-1 -5 H1 M-1 -10 H0 M0 -14 H1','#284c3d',1.6)
      p.restore()
    }
    wash(p,'M129 39 V25 L140 16 L153 25 V40 Z','#cd6a46')
    wash(p,'M153 26 H171 V40 H153 Z','#ae543c')
    wash(p,'M140 16 H161 L173 26 H151 Z','#345c50')
    pencil(p,'M127 27 L140 16 L152 26 V40 M128 27 V40 H171 M135 40 V30 H145 V40 M135 30 L145 39 M145 30 L135 39','#fff9e7',1.5)
    wash(p,'M138 23 H142 V27 H138Z M157 29 H160 V33 H157Z M164 29 H167 V33 H164Z','#fff8d6')
    pencil(p,'M85 19 Q89 17 91 21 Q93 17 97 17 M97 13 Q100 11 102 14 Q103 10 106 11','#41675b',1.5)
  })
}

export function printMap(g,campus) {
  const points=campus.flat()
  const xmin=Math.min(...points.map(p=>p[0])),xmax=Math.max(...points.map(p=>p[0]))
  const zmin=Math.min(...points.map(p=>p[1])),zmax=Math.max(...points.map(p=>p[1]))
  const print=headpiece(),crowns=[tree(true),tree(false)]
  const paper=pattern(g,48,p=>{
    pencil(p,'M0 24 H48 M24 0 V48','#46878118',.74)
    pencil(p,'M0 .5 H48 M.5 0 V48','#4687811a',.7)
    pencil(p,'M7 4 h3 m13 15 h5 M16 39 h2 M38 33 h3 m-5 12 h3','#fffdf180',.85)
  })
  const field=pattern(g,48,p=>{
    p.fillStyle='#bad98f';p.fillRect(0,0,48,48)
    for(let i=-2;i<4;i++){
      p.save();p.translate(0,i*24)
      pencil(p,'M-1 -1 L49 49 M-1 11 L49 61','#4d884220',1.7)
      pencil(p,'M-1 1 L49 51 M-1 13 L49 63','#fffed037',1.15)
      p.restore()
    }
    pencil(p,'M12 22 l1 -3 m-1 3 l-3 -2 M33 7 l1 -3 m-1 3 l3 -2 M29 39 l3 -1 m-3 1 v-3','#56874a63',.91)
  })
  const crop=pattern(g,36,p=>{
    p.fillStyle='#f0d797';p.fillRect(0,0,36,36)
    for(let i=-4;i<=4;i++){
      p.save();p.translate(0,i*9)
      pencil(p,'M-1 -1 L37 37','#ae823835',1.4)
      pencil(p,'M-1 1 L37 39','#fffce938',1.1)
      p.restore()
    }
  })
  const woods=pattern(g,48,p=>{
    p.fillStyle='#5f9977';p.fillRect(0,0,48,48)
    pencil(p,'M3 28 q1 -3 4 -2 q2 -5 5 -2 M13 9 q2 -3 6 -2 M32 38 q2 -5 6 -4 M28 15 q1 -3 5 -2','#d8ebae98',1.5)
  })
  const lake=pattern(g,36,p=>{
    p.fillStyle='#57b7c3';p.fillRect(0,0,36,36)
    pencil(p,'M3 9 q2 2 4 0 q2 2 4 0 M20 22 q3 2 6 0 q3 2 6 0 M7 30 h5','#f5fff4a6',1)
  })
  const roof=pattern(g,16,p=>{
    p.fillStyle='#d88965';p.fillRect(0,0,16,16)
    pencil(p,'M0 8 h16 M0 0 h16','#8a42371d',.8)
    pencil(p,'M0 1 h16 M0 9 h16','#ffdbba62',.7)
  })
  let lastUnit,skyGrid,skyHeight
  return {
    crop,field,woods,lake,roof,
    ground(x,z,w,h,scale,angle) {
      if(skyHeight!==h) {
        // 1列分だけ色と方眼を重ね、地図の高さが変わるまで同じ紙を使う。
        const strip=canvas(48,h,p=>{
          const sky=p.createLinearGradient(0,0,0,h)
          sky.addColorStop(0,'#d8eee8');sky.addColorStop(.52,'#f3f5e7');sky.addColorStop(1,'#faf4de')
          p.fillStyle=sky;p.fillRect(0,0,48,h)
          p.fillStyle=paper;p.fillRect(0,0,48,h)
        })
        skyGrid=g.createPattern(strip,'repeat')
        skyHeight=h
      }
      g.fillStyle=skyGrid;g.fillRect(0,0,w,h)
      // 全体表示に限る。手動で動かしたり、絵を置く余白がなければ地図に譲る。
      const whole=Math.min((w-32)/(xmax-xmin),(h-32)/(zmax-zmin))
      if(angle===0&&Math.abs(x*2-xmin-xmax)<.01&&Math.abs(z*2-zmin-zmax)<.01&&Math.abs(scale-whole)<1e-5) {
        const top=h/2+(zmin-z)*scale,side=Math.min(210,w-78)
        const secure=points.every(([a,b])=>w*.5+(a-x)*scale>side+76||h*.5+(b-z)*scale>side/4+24)
        if(side>140&&(top>side/4+16||secure))g.drawImage(print,61,5,side,side/4)
      }
      const unit=Math.min(1,1.8/scale)
      if(unit!==lastUnit){
        const transform={a:unit,d:unit}
        for(const ink of [crop,field,woods,lake,roof])ink.setTransform(transform)
        lastUnit=unit
      }
    },
    avenue(row,angle,scale,x,z,w,h){
      const c=Math.cos(angle),s=Math.sin(angle),pad=7*scale
      g.save();g.imageSmoothingQuality='medium'
      g.translate(x,z);g.rotate(-angle)
      for(let i=0;i<row.length;i++){
        const dx=row[i][0]-x,dz=row[i][1]-z
        const u=dx*c-dz*s,v=dx*s+dz*c
        if(Math.abs(u)*scale>w*.5+pad||Math.abs(v)*scale>h*.5+pad)continue
        g.drawImage(crowns[i%2?0:1],u-4.5,v-6,9,12)
      }
      g.restore()
    },
  }
}
