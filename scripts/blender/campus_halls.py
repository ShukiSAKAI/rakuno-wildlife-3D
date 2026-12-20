"""学内の主な建物・渡り廊下・屋上・高校礼拝堂。Blender の Python で実行。
地図の各棟の寸法と大学の施設紹介を照らした近似。色は頂点に保存する。
実行例  blender -b -P scripts/blender/campus_halls.py
"""
import sys
from pathlib import Path
from math import pi, sin, cos
sys.path.insert(0, str(Path(__file__).resolve().parent))
from campus_landmarks import shape, beam, export_scene


PORCELAIN = 'f0ebe0'
FRAME = 'e6dec9'
DARK = '443934'
ROSE = 'b74e45'
SEAM = '903b3b'
COPPER = '762d2e'
BRICK = 'ba7355'
GLASS = ('53758b', '66899b', '486d82', '76929f')


def sections(m, levels):
    """同じ頂点数の水平な輪をつなぎ、端面をふさぐ。"""
    _, pts, faces, colors = m
    n, first = len(levels[0][1]), len(pts)
    for k,(y,ring,tint) in enumerate(levels):
        assert len(ring) == n
        for x,z in ring:
            pts.append((x,-z,y))
            colors.append(tint)
        if k:
            prev = first+(k-1)*n
            for j in range(n):
                a, b = prev+j, prev+(j+1)%n
                faces.append((a,b,b+n,a+n))
    faces.append(tuple(first+j for j in range(n)))
    faces.append(tuple(len(pts)-1-j for j in range(n)))


def ring(x,z,r,n,offset=0):
    return [(x+r*cos(offset+i*2*pi/n),z+r*sin(offset+i*2*pi/n)) for i in range(n)]


def rect(x,z,w,d):
    return [(x-w/2,z-d/2),(x+w/2,z-d/2),(x+w/2,z+d/2),(x-w/2,z+d/2)]


def metal_roof(m, x, y, z, w, d, rise, hip=0, paint=ROSE, lip=COPPER):
    # 妻側は棟を短くすると寄棟の傾斜となる。細い雨どいと棟包み。
    b = d/2
    rim = rect(x,z,w,d)
    ridge = w-2*hip
    sections(m,[(y-.145,rim,lip),(y,rim,paint),
                (y+rise,rect(x,z,ridge,.094),paint)])
    beam(m,(x,y+rise,z),(ridge+.095,.136,.143),lip)
    for s in (-1,1):
        beam(m,(x,y-.084,z+s*b),(w+.04,.13,.105),'77504a')
        beam(m,(x,y-.21,z+s*(b-.07)),(w,.145,.12),PORCELAIN)


def sash(m, x, y, z, w, h, n=2, key=0, side=-1, trim=FRAME, transom=True):
    beam(m,(x,y,z+side*.034),(w+.15,h+.176,.128),trim)
    beam(m,(x,y,z+side*.107),(w,h,.044),GLASS[key%4])
    for k in range(1,n):
        beam(m,(x+w*(k/n-.5),y,z+side*.134),(.06,h,.078),trim)
    if transom:
        beam(m,(x,y+h*.192,z+side*.131),(w,.058,.064),trim)
    beam(m,(x,y-h/2-.094,z+side*.109),(w+.21,.08,.23),trim)


def alumni_hall():
    m = shape('alumniHall')
    # 青みがかった緑の窓枠、象牙色の柱、えんじの屋根。正面は -Z。
    eave = '97413a'
    for lo,hi in ((-21.36,-9.15),(7.5,21.39)):
        width,mid = hi-lo,(lo+hi)/2
        beam(m,(mid,1.17,0),(width,4.58,9.34),'e2daca')
        beam(m,(mid,.3,0),(width+.04,1.04,9.42),'bcb4a3')
        # 低い左右の棟は縁側のようにガラスを連ねる。
        for side in (-1,1):
            sash(m,mid,2.11,side*4.67,width-.89,2.22,round(width/1.24),2,side,FRAME)
            beam(m,(mid,3.27,side*4.88),(width+.27,.18,.61),'bbb59e')
        edge = (hi+.047 if mid>0 else lo-.047)
        beam(m,(edge,2.05,0),(.12,2.02,6.92),GLASS[0])
        for j in range(-3,4):
            beam(m,(edge,2.08,j*1.16),(.19,2.16,.069),FRAME)
        sections(m,[(3.38,rect(mid,0,width+.78,9.34),PORCELAIN),
                    (5.43,rect(mid,0,width+.78,.08),FRAME)])
        metal_roof(m,mid,3.39,0,width+.64,10.04,2.14)
        # 2本の煙突
        cx = -15.47 if mid < 0 else 15.01
        beam(m,(cx,5.8,-1.59),(.72,3.58,.69),'ddd6c2')
        beam(m,(cx,7.49,-1.59),(.83,.16,.84),'a9a08c')
        beam(m,(cx,7.75,-1.59),(.5,.42,.53),'726858')
        beam(m,(cx,7.95,-1.59),(.77,.091,.79),eave)
    beam(m,(-.82,2.88,0),(16.69,8.23,9.37),PORCELAIN)
    beam(m,(-.82,.19,0),(16.81,1.26,9.44),'ada391')
    metal_roof(m,-.82,6.84,0,17.63,10.37,3.17,4.56)
    for side in (-1,1):
        for x in (-8.5,-4.16,1.49,6.83):
            beam(m,(x,3.59,side*4.734),(.277,6.64,.198),'c9bfa9')
        beam(m,(-.82,3.41,side*4.731),(16.75,.23,.19),'ccc1ab')
        for i,x in enumerate((-6.36,4.21)):
            sash(m,x,2.09,side*4.688,1.54,1.7,2,i+1,side)
            sash(m,x,5.34,side*4.688,1.53,1.69,2,i+2,side)
        if side==1:
            sash(m,-1.32,2.06,4.69,3.47,1.71,4,1,1)
            sash(m,-1.32,5.34,4.69,3.47,1.69,4,0,1)
    # 小さな玄関の上から屋根が手前へ折れる。
    x = -1.35
    beam(m,(x,3.48,-5.177),(5.16,6.98,1.15),'e7dfcb')
    sections(m,[(6.86,rect(x,-4.64,5.36,2.4),PORCELAIN),
                (8.39,rect(x,-4.64,.04,2.4),PORCELAIN)])
    for s in (-1,1):
        # 手前の妻の屋根だけ棟の向きが直交する。
        sections(m,[(6.87,rect(x+s*2.91,-4.38,.22,3.2),COPPER),
                    (8.55,rect(x+s*.019,-4.38,.2,3.2),ROSE)])
    sash(m,x,5.29,-5.75,3.43,1.98,4,0)
    sash(m,x,1.47,-5.75,3.46,2.96,4,2,-1,'d3c4a7')
    for s in (-1,1):
        beam(m,(x+s*2.21,1.44,-6.86),(.28,3.96,.28),'b6a388')
        beam(m,(x+s*2.21,.24,-6.86),(.42,.93,.42),'958671')
        beam(m,(x+s*2.21,3.07,-6.86),(.39,.34,.39),FRAME)
    beam(m,(x,3.23,-6.44),(5.36,.28,2.03),'96765b')
    beam(m,(x,3.43,-6.44),(5.52,.16,2.13),'b29a7d')
    beam(m,(x,-.47,-6.33),(5.01,.824,1.69),'d4c7b1')
    for s in (-1,1):
        beam(m,(x+s*.196,1.36,-5.948),(.055,.66,.057),'efc083')
    for i in range(3):
        beam(m,(x,-.64-.14*i,-7.24-.29*i),(4.8+.12*i,1.07,.66),'baaf9d')
    # 屋根中央の小塔。窓と軒の輪で遠景の輪郭に明暗をつける。
    x,z = -.72,-.115
    beam(m,(x,10.53,z),(1.74,2.28,1.66),'f2e8d2')
    beam(m,(x,10.02,z),(1.84,.16,1.76),'bfb8a6')
    for s in (-1,1):
        beam(m,(x,10.85,z+s*.837),(.82,.76,.04),'907e66')
        beam(m,(x+s*.887,10.85,z),(.037,.76,.76),'907e66')
        for j in range(3):
            y=10.57+.215*j
            beam(m,(x,y,z+s*.877),(.95,.084,.083),FRAME)
            beam(m,(x+s*.926,y,z),(.083,.084,.91),FRAME)
    beam(m,(x,11.52,z),(2.02,.2,2.02),'e5dbc4')
    sections(m,[(11.62,rect(x,z,2.37,2.37),COPPER),(11.82,rect(x,z,2.12,2.12),ROSE),
                (14,rect(x,z,.088,.088),'cc5b45')])
    beam(m,(x,14.22,z),(.045,.77,.045),'574535')
    return m


def memorial_hall():
    m = shape('memorialHall')
    graphite = '493f3b'
    stone = 'bbb19a'
    slate = '6b797b'
    # 正面の向きは並木から。講堂後方の半円形を外周の段と屋根まで回す。
    aisle = [(-9.95,-14.19),(10.405,-14.19),(10.42,15.25),
             (8.79,17.99),(6.67,20.07),(5.13,20.86),(2.3,21.95),
             (.69,22.22),(-1.57,21.74),(-3.46,21.13),(-5.18,20.06),
             (-6.76,18.68),(-8.42,16.73),(-9.92,14.09)]
    sections(m,[(-1.2,aisle,stone),(.63,aisle,stone),(.665,aisle,'a35842'),
                (6.72,aisle,BRICK),(6.75,aisle,slate),(7.02,aisle,slate)])
    # 両側の丸柱。壁より少し暗い縦長の小窓と細い帯を付ける。
    for s in (-1,1):
        x,z,r = (-8.36,-15.49,1.83) if s<0 else (8.9,-15.11,1.61)
        sections(m,[(-.96,ring(x,z,r,22),stone),(.39,ring(x,z,r,22),stone),
                    (.43,ring(x,z,r,22),'99523e'),(6.93,ring(x,z,r,22),'cb8161'),
                    (6.96,ring(x,z,r+.044,22),slate),(7.07,ring(x,z,r+.044,22),slate)])
        beam(m,(x,4.48,z-r),(.6,1.34,.11),'724538')
        beam(m,(x,4.52,z-r-.063),(.44,1.15,.06),GLASS[2])
        beam(m,(x,3.84,z-r-.061),(.69,.094,.23),'e1bc91')
        # せまい縦窓。側壁のあいだに控え柱が立つ。
        outer = -9.96 if s<0 else 10.44
        for i in range(6):
            u = -10.6 + i*4.36
            beam(m,(outer+s*.064,3.38,u),(.16,6.7,.38),'974e39')
            beam(m,(outer+s*.031,4.12,u+1.76),(.099,3.78,.93),graphite)
            beam(m,(outer+s*.09,4.12,u+1.76),(.036,3.56,.77),GLASS[(i+1)%3])
            beam(m,(outer+s*.111,4.55,u+1.76),(.055,.059,.81),FRAME)
        beam(m,(outer+s*.08,6.94,.38),(.32,.23,29.68),'4d544e')
    # 屋根の上段。窓は正面を区切る縦桟に合わせて分ける。
    sections(m,[(6.69,rect(.47,0,16.65,28.58),'464945'),
                (7.78,rect(.47,0,16.18,28.39),slate),
                (9.11,rect(.47,0,12.96,26.34),'8b9290')])
    beam(m,(.42,4.54,-14.265),(13.97,8.96,.22),graphite)
    for i in range(9):
        x = .42+(i-4)*1.53
        for k,(y,h) in enumerate(((1.42,2.95),(4.475,2.91))):
            beam(m,(x,y,-14.388),(1.414,h,.094),GLASS[(i+2*k)%4])
            if k:
                beam(m,(x,y+.86,-14.457),(1.492,.07,.077),graphite)
        beam(m,(x,7.51,-14.407),(1.429,2.69,.108),'808c8c')
    for i in range(9):
        beam(m,(.42,6.31+i*.302,-14.495),(13.72,.093,.11),'495257')
    for i in (0,3,6,9):
        beam(m,(.42+1.53*(i-4.5),4.31,-14.55),(.147,9.28,.259),'383d3e')
    for y in (2.89,5.99,8.91):
        beam(m,(.42,y,-14.591),(14.05,.158,.294),'353b3f')
    beam(m,(.42,.31,-15.64),(6.48,.57,3.09),'a69e8e')
    for i in range(4):
        beam(m,(.42,.3-.14*i,-17.25-.32*i),(6.52+i*.15,.52,.54),'b4ab9b')
    # 玄関先のひさしは地図上の独立した屋根と柱で表現する。
    sash(m,.42,1.765,-15.12,4,2.32,4,2,-1,graphite)
    for s in (-1,1):
        beam(m,(.42+s*2.155,1.62,-14.81),(.26,2.86,.85),graphite)
        beam(m,(.42+s*.15,1.65,-15.295),(.06,.49,.065),'d5b782')
    beam(m,(.42,3.015,-14.85),(4.55,.18,1.16),graphite)
    # 地図の小さな方形の輪郭と高さ 7m の尖塔。
    x,z = .352,-11.43
    sections(m,[(8.94,rect(x,z,2.1,2.1),'566669'),(9.32,rect(x,z,2.08,2.08),slate),
                (16.28,rect(x,z,.06,.06),'c2c3b6')])
    return m


def training_hall():
    m = shape('trainingHall')
    wine, clay, slate = '844c3e','af6b52','565e5e'
    beam(m,(1.26,2.78,-1.52),(18.51,8.33,9.21),clay)
    beam(m,(-4.56,2.19,5.63),(7.49,6.89,5.17),wine)
    beam(m,(1.24,6.97,-1.52),(19.09,.185,9.63),slate)
    beam(m,(-4.56,6.05,5.67),(8.06,.24,5.84),slate,.103)
    # 広場へ向いた面。軒とレンガ色の横張りで高窓の幅をそろえる。
    for side in (-1,1):
        edge = 3.084 if side>0 else -6.138
        count = 7 if side>0 else 10
        for i in range(count):
            x = .005+i*1.513 if side>0 else -6.28+i*1.64
            sash(m,x,5.85,edge,.83,1.15,1,i,side,'774439',False)
        for i in range(2 if side>0 else 4):
            x = 4.64+i*3.5 if side>0 else -5.6+i*4.32
            sash(m,x,1.89,edge,2.65,2.32,2,i+1,side,DARK)
        beam(m,(1.26,4.686,edge+side*.119),(18.63,.228,.42),wine)
    for x in (10.53,-8.01):
        for z in (-4.15,-1.37,1.27):
            beam(m,(x,2.14,z),(.135,1.82,1.96),GLASS[1])
            beam(m,(x,1.2,z),(.42,.14,2.02),wine)
    sash(m,.95,1.51,3.11,2.68,3.26,3,2,1,DARK)
    beam(m,(1.09,-.33,4.77),(5.69,1.34,3.65),'ae9f8c')
    beam(m,(.98,3.31,4.52),(6.44,.24,3.41),wine)
    beam(m,(.98,3.43,4.52),(6.5,.1,3.59),slate)
    for x in (-1.46,3.83):
        beam(m,(x,1.19,5.985),(.282,4,.28),wine)
    beam(m,(-4.62,2.7,8.16),(5.18,2.56,.14),GLASS[2])
    for i in range(5):
        beam(m,(-7.11+1.236*i,2.7,8.276),(.11,2.59,.15),wine)
    # 角の細い塔。先端を数段に重ねる。
    x,z = -2.1,7.19
    beam(m,(x,5.39,z),(2.071,12.82,2.194),'8a5043')
    for y in (8.08,9.35,10.62):
        sash(m,x,y,z+1.096,.768,.685,1,2,1,DARK,False)
    beam(m,(x,11.74,z),(2.349,.23,2.412),DARK)
    for j in range(6):
        width = 2.51-.398*j
        sections(m,[(11.86+j*.596,rect(x,z,width,width),'545854'),
                    (12.48+j*.596,rect(x,z,width-.488,width-.488),'a6aaa1')])
    return m


def student_center():
    m = shape('studentCenter')
    white, sand, lip, red = 'f3f3eb', 'ccc5b7', '7b3530', 'b83f39'
    # 丘の高い側に二階の入口がある。下側は渡り廊下で本館に接続。
    rim = [(-11.2,-18.41),(-11.2,20.28),(-4.29,20.43),(-4.29,15.93),
           (1.69,15.93),(1.69,.93),(18.36,.93),(18.19,-14.55),
           (10.8,-14.18),(5.27,-18.17)]
    sections(m,[(-3.31,rim,sand),(.23,rim,white),(6.76,rim,white)])
    beam(m,(-1.33,6.29,18.16),(5.96,.91,4.8),white)
    # 切妻の主棟。手前に伸びる棟の角と渡り廊下の高さを見せる。
    sections(m,[(6.61,rect(-4.75,1,12.92,38.66),white),
                (8.55,rect(-4.75,1,.09,38.66),white)])
    def plate(left,right,y0,y1,z,depth):
        start = len(m[1])
        beam(m,((left+right)/2,-.071,z),(right-left,.142,depth),red)
        for i in range(start,len(m[1])):
            x, v, h = m[1][i]
            m[1][i]=(x, v, h+y0+(x-left)*(y1-y0)/(right-left))
    plate(-11.455,-4.75,6.83,8.64,1,39.41)
    plate(-4.75,1.955,8.64,6.83,1,39.41)
    beam(m,(-4.75,8.66,1),(.16,.115,39.48),lip)
    beam(m,(9.86,6.76,-6.84),(17.58,.171,15.9),red)
    beam(m,(3.28,6.76,-14.27),(3.95,.165,8.18),red)
    sections(m,[(6.65,[(5.16,-18.39),(5.16,-13.87),(11.7,-13.87)],lip),
                (6.844,[(5.16,-18.39),(5.16,-13.87),(11.7,-13.87)],red)])
    # 平屋側から見上げる片流れの高い棟。傾きに合わせて妻壁の上を閉じる。
    beam(m,(8.44,3.66,7.17),(13.62,9.87,12.61),white)
    sections(m,[(8.54,rect(8.44,7.17,13.62,12.61),white),
                (10.55,rect(1.69,7.17,.12,12.61),white)])
    plate(1.41,15.48,10.63,8.64,7.17,13.05)
    beam(m,(15.4,8.47,7.17),(.15,.14,13.12),lip)
    beam(m,(-11.42,6.65,1),(.13,.16,39.5),lip)
    beam(m,(-11.218,.12,1),(.104,.62,38.69),'b4b3ae')
    for z in (-13.1,-8.6,-4.1,1.25,5.75,10.25,14.75):
        for y in ((1.73,4.92) if z<4 else (4.92,)):
            beam(m,(-11.252,y,z),(.132,1.63,1.24),GLASS[int(z)%4])
            beam(m,(-11.337,y-.868,z),(.204,.124,1.41),sand)
    for x in (-8.87,-6.51):
        sash(m,x,4.87,20.39,1.28,1.73,1,1,1,FRAME,False)
    for z in (-11.66,-8.77,-4.2,-1.1):
        beam(m,(18.34,4.77,z),(.18,1.77,1.16),GLASS[2])
        beam(m,(18.36,3.84,z),(.32,.11,1.43),sand)
    for x in (-8.24,-2.52,.17):
        for y in (1.82,5.03):
            sash(m,x,y,-18.35,1.12,1.88,1,1,-1,FRAME,False)
    for x in (10.65,13.31):
        sash(m,x,5.22,13.49,1.6,1.67,1,3,1,FRAME,True)
    for x in (-10.6,-5.34):
        beam(m,(x,5.56,20.435),(.275,.382,.187),'938e83')
        beam(m,(x,5.55,20.56),(.255,.294,.095),'f4ebda')
    beam(m,(8.524,4.85,13.57),(.154,3.38,.173),'c3bfb3')
    beam(m,(6.61,4.34,13.572),(2.68,1.82,.117),'796450')
    beam(m,(6.61,4.36,13.644),(2.41,1.51,.058),'e9e3cb')
    for x in (5.96,6.61,7.26):
        beam(m,(x,4.37,13.689),(.494,1.09,.058),'fffef8')
    # 二階玄関の踊り場。脇の黒い手すりと木色の段鼻。
    sash(m,-2.26,5.12,15.96,1.94,2.58,2,0,1,DARK)
    beam(m,(-2.26,6.414,16.1),(2.28,.154,.41),'81553c')
    beam(m,(-1.51,3.63,17.69),(4.6,.36,3.62),'bbbbac')
    beam(m,(-1.51,3.21,17.69),(4.37,.71,3.52),'978d7d')
    for j in range(4):
        beam(m,(-1.51,3.7-j*.155,19.61+j*.34),(4.62,.24,.36),'b3774d')
    for x in (-3.74,.72):
        for z in (16.6,18.09,19.4):
            beam(m,(x,4.205,z),(.065,1.11,.072),DARK)
        beam(m,(x,4.745,17.94),(.083,.077,3.03),DARK)
        beam(m,(x,4.46,20.085),(.08,.077,1.55),DARK,.427)
        beam(m,(x,3.93,20.72),(.059,.623,.067),DARK)
    return m


def gallery_bay():
    # 本館の渡り廊下。座標の単位は m。1区間だけ作り、現地の折れ線に沿わせてつなぐ。
    m = shape("galleryBay")
    post, rim, sill = '754c34', '59514a', 'bb875b'
    beam(m, (0,.13,0), (4,.26,2.49), '9f9f92')
    beam(m, (0,1.54,0), (4,2.57,2.32), '9f6a49')
    for side in (-1,1):
        for x, tint in [(-1,GLASS[0]),(1,GLASS[1])]:
            beam(m, (x,1.9,side*1.165), (1.96,1.63,.055),tint)
        for y,h,tint in [(.37,.3,rim),(.94,.21,sill),(2.35,.063,post),(2.85,.19,post)]:
            beam(m,(0,y,side*1.203),(4,h,.106),tint)
        for x in (-1.92,0):
            beam(m,(x,1.59,side*1.214),(.14,2.6,.126),post)
        beam(m,(0,2.882,side*1.294),(4,.107,.135),rim)
    radius, step = 1.92, 1.5/7
    for i in range(-3,4):
        angle=i*step
        mid=radius*cos(step/2)
        width=2*radius*sin(step/2)+.014
        y,z=1.54+mid*cos(angle),mid*sin(angle)
        beam(m,(0,y,z),(4,.064,width),'83a9b5',angle)
        beam(m,(-1.92,y,z),(.126,.147,width),rim,angle)
    return m


def heritage_hall():
    """旧精農寮。江別市の都市景観賞 No.11 と大学の構内写真を参考にした概形。
    入口に向かって右が丸い冬囲い、反対側が切妻の低い付属棟。
    """
    m = shape("heritageHall")
    brick, foot, cap, moss, edge = 'b66a49', '884e3b', '748c76', '567760', '38594c'
    # 地図の長辺に沿うローカル座標。台輪は地面に入れて斜面側にすき間を作らない。
    perimeter = [(-7.32,-4.98),(9.46,-4.98),(9.46,4.10),(3.93,2.52),
                 (2.66,3.5),(3.67,9.43),(-7.32,9.65)]
    upper = [(-7.32,.10),(-4.8,.10),(-3.56,-2.34),(-1.2,-3.55),
             (1.46,-3.65),(1.46,-4.98)] + perimeter[1:]
    def masonry(ring, y0, y1, tint):
        sections(m, [(y0,ring,tint),(y1,ring,tint)])

    def turn(start, x, z, a):
        # 正面の意匠を東西の壁にも回し込む。
        for i in range(start,len(m[1])):
            u,v,y=m[1][i]
            m[1][i]=(x+u*cos(a)+v*sin(a), -z-u*sin(a)+v*cos(a), y)

    def window(x,z,y,w,h,angle,key=0,shut=False):
        start=len(m[1])
        if shut:
            beam(m,(0,y,.05),(w+.04,h+.08,.1),'dedbcc')
            beam(m,(0,y-h*.5-.08,.087),(w+.15,.092,.185),'a08a74')
        else:
            sash(m,0,y,0,w,h,1,key,1,'d9c9b2',False)
            beam(m,(0,y,.132),(w,.055,.066),FRAME)
        turn(start,x,z,angle)

    masonry(perimeter,-.71,1.55,foot)
    masonry(perimeter,1.55,3.44,brick)
    masonry(upper,3.41,6.98,brick)
    # 軒を切り上げた部分。上の窓と明かり取りの間だけ三階分の壁になる。
    def hip_height(x,z):
        return 11.2 - 4.22*max(abs(x-1.07)/8.67,abs(z-2.3)/7.57)
    def fold(ring,tint,fascia=False):
        start=len(m[1])
        sections(m,[(0,ring,tint),(1,ring,tint)])
        for i in range(start,len(m[1])):
            x,v,y=m[1][i]
            h=hip_height(x,-v)
            m[1][i]=(x,v,h if y else h-.13 if fascia else 6.96)
    fold(upper,brick)
    # 四角い寄棟のうち、対角の二隅を欠いた緑青色の板金屋根。
    eaves=[(1.07+(x-1.07)*1.034,2.3+(z-2.3)*1.034) for x,z in upper]
    fold(eaves,edge,True)
    m[2].pop()  # 軒の水平なふたは棟へ続く斜面で置き換える。
    n=len(eaves)
    tip=len(m[1])
    m[1].append((1.07,-2.3,11.20))
    m[3].append(cap)
    for i in range(n):
        m[3][tip-n+i]=moss if i in (1,3,5,9) else cap
        m[2].append((tip-n+i,tip-n+(i+1)%n,tip))
    # 手前は明るい冬囲い。桟は壁の向きに一枚ずつそろえる。
    arc=[(3.63,9.35),(5.48,8.69),(7.65,6.73),(8.55,5.52),(9.48,4.0)]
    inner=[(2.66,3.42),(2.99,3.27),(3.37,2.98),(3.62,2.8),(3.93,2.52)]
    masonry(arc+[inner[-1],inner[0]],-.55,.71,'a19886')
    masonry(arc+[inner[-1],inner[0]],.70,3.34,'dbd9ca')
    sections(m,[(3.28,arc+[inner[-1],inner[0]],edge),
                (3.48,arc+[inner[-1],inner[0]],moss),
                (6.84,inner+[(3.42,1.85),(1.87,2.96)],cap)])
    from math import atan2, hypot
    for i,((x,z),(u,v)) in enumerate(zip(arc,arc[1:])):
        length=hypot(u-x,v-z)
        first=len(m[1])
        beam(m,(0,3.02,.05),(length,.29,.076),DARK)
        for j in [-.49,0,.49]:
            beam(m,(length*j,2.0,.098),(.07,2.68,.085),FRAME)
        turn(first,(x+u)/2,(z+v)/2,atan2(v-z,u-x))
    for i in [1,3]:
        x,z=inner[i]
        window(x,z,7.78,.55,1.19,-.65,i)
    # 若干濃い色の玄関回り。円弧の内側を一段引き込んだ扉にする。
    x,z=-5.45,9.67
    beam(m,(x,1.54,z),(1.82,2.66,.10),'37312a')
    beam(m,(x,1.46,z+.044),(1.45,2.21,.052),'dedbcc')
    for j in [-1,1]:
        beam(m,(x+j*.34,1.8,z+.09),(.59,1.15,.045),'484f49')
        for d in [-.16,.16]:
            beam(m,(x+j*.34,1.8+d,z+.121),(.63,.043,.04),PORCELAIN)
        beam(m,(x+j*1.335,1.38,z+.21),(.96,3.01,.53),foot)
        beam(m,(x+j*.87,1.14,z+.46),(.095,1.71,.15),'9d664a')
    curve=[(x+.866*cos(i*pi/16),1.95+.867*sin(i*pi/16)) for i in range(17)]
    for i in range(16):
        # アーチの上端から梁まで。正面、奥行きは細いれんがで表現。
        (u,y),(v,h)=curve[i:i+2]
        start=len(m[1])
        for b in [z+.06,z+.49]:
            for a,t in [(u,y),(v,h),(v,3.27),(u,3.27)]:
                m[1].append((a,-b,t))
                m[3].append(foot if i%3 else '945840')
        for j in range(4):
            a,b=start+j,start+(j+1)%4
            m[2].append((a,b,b+4,a+4))
        m[2].extend([(start,start+1,start+2,start+3),(start+7,start+6,start+5,start+4)])
    beam(m,(x,.22,z+.41),(1.78,.16,1.12),'9a9687')
    beam(m,(x+1.24,1.64,z+.51),(.35,.18,.06),'916e33')
    for i,x in enumerate([-5.82,-4.16,-1.37,.38,2.09]):
        window(x,9.67-(x+7.32)*.02,5.30,.98,1.66,0,i)
        if i>1:
            window(x,9.67-(x+7.32)*.02,1.91,.98,1.49,0,i,True)
    for i,z in enumerate([-3.89,-2.06,.32,1.68,3.15]):
        window(9.47,z,5.31,.88,1.46,-pi/2,i)
        if i==2:
            beam(m,(9.53,1.53,z),(.11,2.3,.72),'dad2c6')
        else:
            window(9.47,z,1.72,.84,1.43,-pi/2,i,True)
    for i,x in enumerate([2.24,4.09,6.42,8.46]):
        window(x,-4.99,5.5,.92,1.34,pi,i)
    # 西妻にかつてつながっていた棟の痕跡と、北側の付属棟。
    window(-7.31,3.1,1.83,.84,1.96,pi/2,3,True)
    for sign in [-1,1]:
        beam(m,(-7.4,5.2,4.28+sign*2.1),(.083,.138,4.96),'87402b',.54*sign)
    beam(m,(-7.42,3.28,1.25),(.092,3.43,.25),'965439')
    beam(m,(-7.41,4.45,.83),(.094,4.3,2.2),brick)
    window(-7.48,.86,4.85,1.05,2.2,pi/2)
    masonry(rect(-5.25,-5.1,3.88,6.42),-.38,3.78,brick)
    masonry(rect(-5.25,-5.1,3.94,6.46),-.24,.89,foot)
    sections(m,[(3.69,rect(-5.25,-5.1,3.88,6.42),brick),
                (4.84,rect(-5.25,-5.1,.084,6.42),brick)])
    # 付属棟だけは妻を北へ向ける。
    first=len(m[1])
    metal_roof(m,0,3.7,0,6.87,4.31,1.38,paint=moss,lip=edge)
    turn(first,-5.25,-5.1,pi/2)
    for i in range(4):
        window(-7.21,-7.55+i*1.48,1.88,.78,1.48,pi/2,i,True)
    for i in range(2):
        window(-6.05+i*1.59,-8.33,2,.92,1.35,pi,i)
    beam(m,(-5.25,4.02,-8.35),(.8,.45,.07),'ded8c6')
    # 裏の下屋と煙突。
    sections(m,[(3.32,rect(-1,-2.27,9.61,6.21),edge),
                (3.45,rect(-1,-2.27,9.61,6.21),moss),
                (4.56,rect(-.7,-.86,6.98,3.38),cap)])
    for i,x in enumerate([-2.27,.12,2.56]):
        if i==1:
            beam(m,(x,1.57,-5.06),(1.75,2.81,.16),'785741')
        else:
            window(x,-5,2,.79,1.27,pi,i,True)
    beam(m,(7.75,4.28,-5.31),(.62,8.89,.68),'914e36')
    beam(m,(7.75,8.66,-5.31),(.81,.18,.89),'ded8cb')
    return m


def central_roof():
    # 竣工時の資料では塔屋二階、高さ43m。塔屋の位置は空中写真の段差から
    # 見積もる。発着台を置く中央の平場と正面の銘板の開口はふさがない。
    m = shape('centralRoof')
    wall, zinc, coping = 'cba389', '6f9888', 'eee4d8'
    for side in (-1,1):
        beam(m,(side*11.83,.17,.42),(.37,.48,36.30),wall)
        beam(m,(side*11.83,.418,.42),(.43,.085,36.31),coping)
        # 正面の壁の端にある折り返し。
        beam(m,(side*11.61,1.55,-16.74),(.73,3.14,2.2),wall)
        beam(m,(side*11.61,3.15,-16.74),(.85,.1,2.36),coping)
    beam(m,(0,.18,18.39),(23.49,.46,.34),wall)
    beam(m,(0,.418,18.39),(23.49,.085,.42),coping)
    x,z = -7.91,14.05
    beam(m,(x,3.43,z),(7.43,7.03,8.28),wall)
    beam(m,(x,.24,z),(7.6,.52,8.41),'9c8576')
    beam(m,(x,6.93,z),(7.52,.23,8.41),'ae8876')
    beam(m,(x,7.076,z),(7.7,.14,8.52),coping)
    beam(m,(x,7.156,z),(7.34,.088,8.14),zinc)
    for level in (1.66,5.23):
        sash(m,-8.95,level,9.86,2.36,1.17,2,2,-1,'69564d')
        sash(m,-7.64,level,18.20,3.92,1.32,4,3,1,'69564d')
        # 側壁の換気口
        beam(m,(-4.17,level,15.52),(.16,1.43,2.62),'645950')
        for j in range(6):
            beam(m,(-4.06,level+(j-2.5)*.215,15.52),(.15,.105,2.46),'c5beb1')
    beam(m,(-5.81,1.11,9.76),(1.52,2.34,.239),'5a5046')
    beam(m,(-5.81,1.10,9.61),(1.34,2.18,.1),'b9b8b1')
    beam(m,(-6.33,.93,9.55),(.05,.36,.079),DARK)
    beam(m,(-5.81,2.41,9.5),(1.99,.14,1.05),'d4c5b1')
    # 東側の設備。角を丸めた覆いと通気ルーバー。
    for z in (-10.9,-4.5):
        beam(m,(9.29,.16,z),(4.21,.39,2.42),'6d756e',trim=.14)
        beam(m,(9.29,.84,z),(3.84,1.15,2.09),'c3c2ba',trim=.17)
        beam(m,(9.29,1.43,z),(3.95,.11,2.22),coping,trim=.17)
        for side in (-1,1):
            for i in range(4):
                beam(m,(9.29,.54+i*.192,z+side*1.04),(3.15,.103,.068),'6f756e')
    return m


# 健民館。大学の広報誌と同窓会の竣工写真を参照。ロゴや文字は描かない。
SILVER = 'c1c6c4'
PANEL = 'f2f3ef'
SLATE = '495265'
FRAME_GRAY = '919895'


def gym_hall():
    """駐車場とコートに面した二つの窓列。東角の居室は片側の壁を深くする。"""
    m = shape('gymHall')
    # 既存の南側通路とつながる。コートに向かって下る地盤には高い基礎が見える。
    beam(m,(0,-.8,0),(44.93,8.4,36.41),'adb0a9')
    beam(m,(0,9.65,0),(44.97,12.5,36.43),PANEL)
    beam(m,(0,15.9,0),(45.26,.22,36.62),'737d80')
    beam(m,(0,16.01,0),(44.91,.06,36.25),'95a5a5')
    for side in (-1,1):
        beam(m,(0,3.48,side*18.24),(45.03,.13,.18),FRAME_GRAY)
        beam(m,(side*22.53,3.48,0),(.11,.13,36.49),FRAME_GRAY)
        # アリーナ。南北の高窓の間に明るい縦長パネル。
        for i in range(6):
            x = -20.34+i*4.67
            beam(m,(x,9.7,side*18.233),(.85,12.31,.055),SLATE)
            if i in (1,4):
                beam(m,(x,1.28,side*18.24),(2.58,2.66,.115),'89908f')
                beam(m,(x,2.65,side*18.35),(2.86,.12,.34),FRAME_GRAY)
        # 長手の通り。地面近くの窓は坂の上側で埋まらない高さに置く。
        for k in range(9):
            z=(k-4)*4
            beam(m,(side*22.514,1.94,z),(.16,1.32,2.17),'d6dad4')
            beam(m,(side*22.591,1.98,z),(.055,1.08,1.99),GLASS[k%4])
            beam(m,(side*22.65,1.96,z),(.053,1.14,.065),SILVER)
    # コート側。高さの異なる居室と床の間の暗い見切り。
    for i in range(15):
        z=-17.5+2.5*i
        beam(m,(22.508,9.64,z),(.055,12.43,.88),SLATE)
        for j in range(3):
            beam(m,(22.54,5.32+4.05*j,z),(.055,2.05,.89),GLASS[(i//4+j)%4])
    # 反対側の壁は、コート側より間隔の広いスリット。
    for i in range(7):
        beam(m,(-22.499,9.7,-15.6+5.2*i),(.064,12.35,.65),SLATE)
    # 入り口。右手の奥に立つガラスの帯と一階の張り出した風除室。
    for side in (-1,1):
        beam(m,(12.87,9.64,18.31*side),(19.26,12.45,.36),PANEL)
        beam(m,(3.42,9.65,18.46*side),(1.64,12.39,.21),'303d55')
        for i in range(5):
            x=5.5+1.86*i
            beam(m,(x,9.65,18.509*side),(.914,12.46,.093),SLATE)
            for j in range(3):
                y=3.58+j*4.07
                beam(m,(x,y+1.74,18.565*side),(.934,2.02,.045),GLASS[(i//2+j)%4])
                beam(m,(x,y+1.63,18.605*side),(.904,.065,.043),SILVER)
        beam(m,(13,15.92,side*18.42),(19.56,.18,.56),'7f888e')
    beam(m,(8.92,1.6,-18.44),(13.3,3.32,.6),'b5b9b8')
    beam(m,(5.56,1.47,-18.753),(3.51,2.98,.043),SLATE)
    for dx in (-.81,.81):
        sash(m,5.56+dx,1.44,-18.87,1.49,2.75,n=1,key=1,trim='a6b0b2')
    beam(m,(5.56,3.01,-19.005),(6.96,.26,2.04),'586369')
    beam(m,(5.56,3.14,-19.07),(7.02,.114,2.02),SILVER)
    beam(m,(5.56,-.335,-19.04),(4.34,.63,.8),'bcbab3')
    beam(m,(5.56,-.43,-19.58),(4.6,.55,.38),'bbb9b0')
    # 非常口と階段。
    beam(m,(22.56,1.16,15.43),(.22,2.43,2.76),'55615e')
    for i in range(12):
        top=-.08-.185*i
        beam(m,(22.54+.231*(i+.5),(top-2.87)*.5,15.43),(.232,top+2.87,3.04),'c5c5bc')
    return m


def gym_second():
    """旧第1体育館。緩い弓形の屋根を片側4区間で近似する。"""
    m = shape('gymSecond')
    x,z = -.22,.35
    beam(m,(x,-1.46,z),(36.98,6.68,41.16),SILVER)
    beam(m,(x,6.04,z),(37,8.32,41.16),'ece6dc')
    beam(m,(13.97,5.1,-20.46),(4.04,10.2,3.7),'dfdbd5')
    # 同じ放物線をゲームの着地判定でも使う。
    levels = [(10.13,rect(x,z,37.44,41.72),SLATE)]
    for i in range(4,-1,-1):
        half_width=max(.044,18.72*i/4)
        levels.append((10.33+3.31*(1-(i/4)**2),rect(x,z,2*half_width,41.72),'adc4c8'))
    sections(m,levels)
    # 南北の妻側は薄い外壁材。
    for side in (-1,1):
        sections(m,[(h,[(a,z+side*20.866+(b-z)*.0023) for a,b in r],PANEL) for h,r,_ in levels])
        edge=x+side*18.512
        beam(m,(edge,9.78,z),(.34,1.06,41.18),'60788a')
        beam(m,(edge,4.82,z),(.14,.23,41.19),'d3cdc2')
        for i in range(6):
            center=z-16.8+6.74*i
            beam(m,(edge,5.81,center),(.123,1.6,5.71),'c78455')
            beam(m,(edge,7.87,center),(.199,2.16,5.64),'dedccf')
            beam(m,(edge+side*.12,7.87,center),(.058,1.98,5.4),GLASS[(side+i//3)%4])
            for j in (-2,-1,0,1,2):
                beam(m,(edge+side*.178,7.85,center+j*.886),(.055,2.03,.063),'c8cbc7')
            beam(m,(edge+side*.166,8.16,center),(.064,.068,5.48),SILVER)
            if i not in (2,3):
                beam(m,(edge+side*.076,2.16,center),(.17,4.72,4.92),'aeaba2')
        for i in range(7):
            beam(m,(edge,.51,z-20.16+6.72*i),(.47,9.05,.73),'e1ded4')
    return m


def gym_training():
    m = shape('gymTraining')
    outline = [(-16.75,-8.26),(-16.75,1.75),(-14.68,1.75),(-14.68,9.27),(16.01,9.27),(16.01,-8.26)]
    sections(m,[(-3.4,outline,'9f9f9b'),(3,outline,'d2d1c9'),(8.7,outline,'dfe0df')])
    sections(m,[(8.62,outline,SLATE),(8.89,outline,'8c989c')])
    for z in (-3.88,4.77):
        for y in (1.58,6.18):
            beam(m,(16.045,y,z),(.099,2.94,7.29),GLASS[1 if y>3 else 0])
            for i in range(-5,6):
                beam(m,(16.122,y,z+i*.648),(.074,3.08,.062),'b6b9b3')
            beam(m,(16.133,y+.72,z),(.095,.122,7.34),SILVER)
        beam(m,(16.177,4.04,z),(.38,.57,8.63),'d5d2c7')
    for y in (1.65,6.32):
        for i in range(8):
            sash(m,-12.25+(i//2)*7.74+1.94*(i%2),y,9.27,1.35,1.29,n=1,key=i%4,side=1,trim=SILVER,transom=False)
    return m


def court_shrub():
    """講堂の玄関脇の刈り込み。根元は地面に埋め、葉の緑を上ほど明るくする。"""
    m=shape('courtShrub')
    tiers=[]
    for k,(y,r) in enumerate(((-.22,.52),(.19,.88),(.45,.93),(.8,.77),(.97,.45),(1.02,.16))):
        contour=[]
        for j in range(11):
            a=2*pi*j/11+.1*k
            u=r*(1+.055*cos(5*a+.7*k)+.03*sin(11*a+2*k))
            contour.append((u*cos(a),.96*u*sin(a)))
        tiers.append((y,contour,'304327'))
    sections(m,tiers)
    for i,(_,_,y) in enumerate(m[1]):
        colors=(('263923','293f1d','1b351b'),('364f28','364d1e','384f23'),
                ('516825','4a6223','476024'),('66812b','667f34','526c24'),
                ('8ba03b','819935','77922f'),('98b144','88a53e','7d982f'))
        m[3][i]=colors[i//11][(i*5+i//3)%3]
    return m


def school_chapel():
    """高校側の中庭を向く礼拝堂。放射状の屋根と細い白い尖塔。"""
    m=shape('schoolChapel')
    outline=[(.92,-25),(10.15,-15.8),(17.36,7.1),(12.39,13.06),
             (-12.91,13.32),(-16.85,10.15),(-9.44,-16.22)]

    def inset(k):
        return [(x*k,(z+4)*k-4) for x,z in outline]

    sections(m,[(-2.5,outline,'786956'),(.12,outline,'994f40'),(1.47,outline,'b5624d'),
                (1.51,outline,'5b4637'),(7.55,outline,'5f4d40'),(8.3,outline,'44382e')])
    # 中庭に面した部分は縦長の連窓と白い柱。柱から下は赤い腰壁。
    for bay in range(5):
        u=-10.38+bay*5.06
        v=13.19-.0103*u
        for j in range(3):
            x=u+(j-1)*1.45
            beam(m,(x,4.522,v+.078),(1.33,5.89,.124),GLASS[(j+bay)%4])
        for y in (2.78,4.68,6.29):
            beam(m,(u,y,v+.196),(4.58,.104,.117),'58453c')
    for k in range(6):
        x=-12.91+k*5.06
        beam(m,(x,3.95,13.35-.0103*x),(.55,8.6,.68),PORCELAIN)
    # 側面は明るい帯と細い柱で分ける。
    for i,(x,z) in enumerate(outline):
        if i==3:
            continue
        u,v=outline[(i+1)%7]
        n=max(1,round(((u-x)**2+(v-z)**2)**.5/4.15))
        for j in range(n):
            beam(m,(x+(u-x)*j/n,4.1,z+(v-z)*j/n),(.56,8.87,.61),'dfdacd')
    sections(m,[(7.78,inset(1.042),'464a50'),(8.44,inset(1.042),'778590'),
                (10.35,inset(.68),'a8b2b9'),(11.32,inset(.17),'c7cdcf')])
    for y,r,tip,paint in ((9.02,1.53,.55,'b4babb'),(20.62,.58,.029,'f6f2e4')):
        top=18.94 if y<12 else 24.2
        sections(m,[(y,rect(.65,-17.5,r*2,r*2),paint),(top,rect(.65,-17.5,tip*2,tip*2),'f7f6f1')])
    for dx in (-.4,.4):
        for dz in (-.4,.4):
            beam(m,(.65+dx,19.76,-17.5+dz),(.16,1.77,.16),'edece4')
    return m


def halls():
    return (alumni_hall(), memorial_hall(), training_hall(), gallery_bay(), student_center(), heritage_hall(), central_roof(),
            gym_hall(), gym_second(), gym_training(), court_shrub(), school_chapel())


if __name__ == '__main__':
    export_scene(Path(__file__).resolve().parents[2] / 'assets/models/halls.glb', halls())
