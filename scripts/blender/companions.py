"""散歩の相棒。バックグラウンドでこのファイルを実行すると6体を書き出す。
作図はゲームの座標系（m、上が Y、進行方向は -Z）。外部の画像・メッシュは使用しない。
体形・模様・脚の運びを確認した資料は、制作原本と一緒に保管する。
"""
import bpy
from math import sin, cos, pi, exp, sqrt
from mathutils import Vector

ink = '292631'
ivory = 'fff7df'
dark = '39272a'
tau = pi*2
palette = {}
parts = {}
current = []


def point(v):
    x,y,z = v
    return (x,-z,y)


def part(name, pivot, parent='body'):
    parts[name] = (Vector(pivot), parent, [], [], [])
    current[:] = parts[name]


def pattern(spec, x, y, z):
    name = spec[0]
    if name == 'sock':
        return spec[2] if y<spec[1] else spec[3]
    if name == 'holstein':
        return holstein(x,y,z)
    if name == 'collar':
        return 'fffbef' if -.956+.05*sin(15*y)<z<-.831 else ink
    if name == 'cowface':
        return 'fff8ec' if abs(x)<.058+.065*exp(-((y-1.723)*20)**2) and z< -1.29 else ink
    if name == 'blaze':
        return 'ffe7ce' if abs(x-.016*sin(20*y))<.017+.045*exp(-((y-2.04)*17)**2) and z< -1.35 else spec[1]
    if name == 'back':
        return 'ffe9c6' if y<.886 else ('7a4229' if y>1.442 and abs(x)<.087 else spec[1])
    if name == 'eagle':
        return spec[1] if y>1.092 or z>.5 else spec[2]
    raise ValueError(name)


def vertex(p, color, shade=1):
    origin,_,verts,_,colors = current
    verts.append(point(Vector(p)-origin))
    if isinstance(color,tuple):
        color = pattern(color,p[0],p[1],p[2])
    if color not in palette:
        palette[color] = [int(color[i:i+2],16)/255 for i in (0,2,4)]
    # 背の光と腹側の陰。脚と体の色を高さでつなぐ。
    tint = .935+.115*min(1.27,p[1]*.76)
    colors.append((color,shade*tint))
    return len(verts)-1


def patch_edges(begin, paint):
    """二色の境で面を割る。法線は共有したまま、色だけを角ごとに分ける。"""
    base,_,verts,faces,colors = current
    edges = {}
    new_faces = []

    def edge(i,j):
        key = (min(i,j),max(i,j))
        if key not in edges:
            a,b = Vector(verts[i]),Vector(verts[j])
            for _ in range(6):
                m = (a+b)*.5
                x,z,y = m
                if pattern(paint,x+base.x,y+base.y,-z+base.z) == colors[i][0]:
                    a = m
                else:
                    b = m
            edges[key] = len(verts)
            verts.append(m)
            colors.append((None,(colors[i][1]+colors[j][1])*.5))
        return edges[key]

    for face in faces[begin:]:
        if len(face)!=4 or all(colors[j][0]==colors[face[0]][0] for j in face):
            new_faces.append(face)
            continue
        for tri in (face[:3],(face[2],face[3],face[0])):
            for tone in dict.fromkeys(colors[j][0] for j in tri):
                poly=[]
                for i,j in zip(tri,tri[1:]+tri[:1]):
                    inside = colors[i][0]==tone
                    if inside:
                        poly.append(i)
                    if inside!=(colors[j][0]==tone):
                        poly.append(edge(i,j))
                new_faces.append(poly)
    faces[begin:] = new_faces


def skin(rings, n, color, gradient=0.08):
    """楕円の断面をつなぐ。各断面は中心と二つの半径ベクトル。"""
    faces = current[3]
    begin = len(faces)
    for j,(center,u,v) in enumerate(rings):
        start = len(current[2])
        for i in range(n):
            a = tau*i/n
            offset = u*cos(a)+v*sin(a)
            vertex(center+offset, color, 1+gradient*offset.y/max(u.length,v.length,.001))
        for i in range(n):
            a = start+i
            b = start+(i+1)%n
            if j:
                faces.append((a-n,b-n,b,a))
        if not j:
            faces.append(tuple(reversed(range(start,start+n))))
    faces.append(tuple(range(start,start+n)))
    if isinstance(color,tuple):
        patch_edges(begin,color)


def smooth(rows, steps):
    samples = []
    for i in range(len(rows)-1):
        a,b,c,d = (rows[max(0,min(j,len(rows)-1))] for j in range(i-1,i+3))
        for k in range(steps):
            t = k/steps
            samples.append(tuple(y+.5*t*((z-x)+t*((2*x-5*y+4*z-w)+t*(-x+3*y-3*z+w))) for x,y,z,w in zip(a,b,c,d)))
    samples.append(rows[-1])
    return samples


def loft(rows, color, n=16, steps=2, vertical=False, x=0):
    # 断面は手前から奥へ。縦の場合は下から上へ。
    rings = []
    for z,y,w,h in smooth(rows,steps):
        w,h = max(.002,w),max(.002,h)
        p,v = ((x,z,y),(0,0,-h)) if vertical else ((x,y,z),(0,h,0))
        rings.append((Vector(p),Vector((w,0,0)),Vector(v)))
    skin(rings,n,color)
    return rings


def spot(rings, pos, angle, size, color):
    # 鹿の白斑は体表の曲率に沿わせる。
    at = len(current[2])
    for j in range(9):
        a = j*pi/4
        v = pos+(size*cos(a) if j else 0)
        i = int(v)
        center,u,w = (a0.lerp(b0,v-i) for a0,b0 in zip(rings[i],rings[i+1]))
        theta = angle+(.091*size*sin(a) if j else 0)
        vertex(center+(u*cos(theta)+w*sin(theta))*1.016,color)
        if j>1:
            current[3].append((at,at+j,at+j-1))
    current[3].append((at,at+1,at+8))


def oval(p, size, color, n=10, m=7):
    x,y,z = p
    w,h,l = size
    rings=[]
    for i in range(m+1):
        a = pi*(.495-.99*i/m)
        rings.append((Vector((x,y+h*sin(a),z)),Vector((w*cos(a),0,0)),Vector((0,0,l*cos(a)))))
    skin(rings,n,color,.05)


def sweep(path, color, n=9, ratio=1, axis=(1,0,0), steps=2):
    # 中心線に沿って太さを変える。毛・角・羽軸や翼にも使う。
    way = list(smooth(path,steps))
    rings=[]
    for j,(x,y,z,r) in enumerate(way):
        direction = Vector(way[min(j+1,len(way)-1)][:3])-Vector(way[max(0,j-1)][:3])
        d = direction.normalized()
        v = d.cross(Vector(axis)).normalized()
        u = v.cross(d)
        r = max(.001,r)
        rings.append((Vector((x,y,z)),u*r,v*r*ratio))
    skin(rings,n,color)


def eye(s, x, y, z, r, iris='99532c'):
    oval((x*s,y,z),(r*.77,r,r*.93),dark,10,6)
    oval(((x+r*.22)*s,y+.002,z-r*.09),(r*.7,r*.85,r*.87),iris,10,6)
    oval(((x+r*.39)*s,y+.002,z-r*.21),(r*.65,r*.77,r*.72),'1e1820',10,6)
    oval(((x+r*.88)*s,y+r*.34,z-r*.43),(r*.221,r*.22,r*.22),'fffdf5',8,5)
    oval(((x+r*.974)*s,y-r*.29,z-r*.012),(r*.094,r*.084,r*.084),'ffe1af',6,4)
    sweep([((x+.21*r)*s,y+r*.16,z-r*.9,.096*r),
           ((x+.46*r)*s,y+r*.902,z-r*.22,.146*r),
           ((x+.27*r)*s,y+r*.62,z+r*.86,.032*r)],'321e1d',6)



# 肩・肘・手根・球節、後肢は尻・膝・飛節・球節。断面と支点を同じ原寸で作る。
# 支点 (高さ, 前後位置) をメッシュにも記録し、実行時に一本の脚を滑らかに曲げる。
legs = {
    'horse': [(.224,.145, (1.292,-.64),(.968,-.502),(.575,-.603),(.164,-.617)),
              (.224,.181, (1.343,.615),(.984,.407),(.59,.784),(.169,.769))],
    'cow':   [(.211,.142, (1.201,-.633),(.877,-.518),(.522,-.589),(.157,-.587)),
              (.235,.162, (1.252,.657),(.906,.484),(.566,.81),(.151,.783))],
    'deer':  [(.176,.112, (1.158,-.505),(.858,-.409),(.512,-.491),(.134,-.503)),
              (.178,.14,  (1.213,.507),(.886,.361),(.546,.653),(.137,.617))],
    'bear':  [(.244,.205, (1.048,-.606),(.728,-.473),(.38,-.566),(.145,-.621)),
              (.248,.215, (1.045,.564),(.693,.359),(.366,.672),(.137,.617))]
}
joint_data = {}


def feet(kind, coat, sock):
    bear = kind=='bear'
    front_width = .111 if kind=='horse' else .084 if kind=='deer' else .103
    for i,(width,w,root,elbow,knee,ankle) in enumerate(legs[kind]):
        for s in (-1,1):
            name = ('B' if i else 'F')+('L' if s<0 else 'R')
            x0 = s*width
            y,z = root
            e,q = elbow
            k,b = knee
            a,t = ankle
            part(name,(x0,y,z))
            joint_data[name] = [e-y,q-z,k-y,b-z,a-y,t-z]
            # 肩と尻の丸みを残し、肘から下を絞る。足首は球状にせず、蹄までつなぐ。
            r = .71 if bear else .35
            thick = 1.23 if i else 1.08
            rows = [
                (a-.041,t-.038,w*r*.79,w*r*.84),
                (a+.017,t-.009,w*r*1.12,w*r*1.23),
                (a+.09,t+.013,w*r,w*r*1.08),
                ((a+k)*.5,(t+b)*.5,w*r*.91,w*r*1.03),
                (k-.061,b-.011,w*r*1.04,w*r*1.16),
                (k,b,w*r*1.28,w*r*1.52),
                (k+.067,b+(q-b)*.156,w*(r+.11),w*(r+.2)),
                ((e+k)*.5,(b+q)*.5,w*(r+.22),w*(r+.36)),
                (e-.025,q,w*(.96 if bear else .73),w*1.01),
                (e+.091,q+(z-q)*.32,w*.926,w*1.19),
                ((e+y)*.5,q+(z-q)*.51,w*1.03,w*1.42),
                (y-.035,z,w*thick,w*1.45),
                (y+.098,z,w*1.02,w*1.24),
                (y+.194,z,w*.684,w*.772),(y+.232,z,.009,.011)]
            if bear:
                # 蹄のある動物と違い、掌から前腕、かかとからふくらはぎまで厚みが続く。
                rows = [
                    (a-.046,t-.039,.136,.157),
                    (a+.019,t-.026,.151,.172),
                    (a+.102,t+(b-t)*.41,.145,.151),
                    (k-.045,b,.153,.161),
                    (k+.033,b+.007,.165,.18),
                    (k+.128,b+(q-b)*.314,.183,.217),
                    (e-.034,q+(b-q)*.23,.196,.23),
                    (e+.066,q+(z-q)*.15,.201,.254),
                    (y-.161,z+(q-z)*.29,.211,.292),
                    (y-.019,z,.222,.273),(y+.12,z,.169,.213),
                    (y+.229,z,.066,.096),(y+.245,z,.012,.016)]
            if kind=='cow':
                level = k+(.115 if s<0 else -.065) + (.13 if i else 0)
            else:
                level = k-(.018 if s>0 else .13)
            loft(rows,('sock',level,sock,coat),12,2,True,x0)
            if bear:
                oval((x0,.098,t-.063),(.154,.101,.211),'4a3026',12)
                for j in range(-2,3):
                    tip = t-.231+.014*abs(j)
                    oval((x0+j*.052,.06,tip),(.043,.054,.062),'392622',7,4)
                    sweep([(x0+j*.052,.067,tip-.026,.017),(x0+j*.052,.017,tip-.091,.004)],'c99f74',6)
            else:
                h = .124 if kind=='horse' else .101
                r0 = front_width
                halves = (0,) if kind=='horse' else (-1,1)
                for half in halves:
                    r1 = r0*(.502 if half else 1)
                    loft([(.003,t-.048,r1*.89,r0*1.22),(.021,t-.044,r1,r0*1.27),
                          (h-.021,t-.022,r1*.869,r0*.958),(h,t-.016,r1*.72,r0*.83),
                          (a+.006,t,r1*.52,r0*.57)],('sock',h,'3c3030',sock),
                         10,1,True,x0+half*r0*.495)

def holstein(x,y,z):
    # 両側の斑をずらして、背から脇腹に回り込ませる。
    u = z+.022*sin(19*y+5*z)+.027*sin(24*z+7*x)+.047*sin(14*y-9*x)
    v = y+.043*sin(16*z+12*y)+.08*x
    if ((u+.63)/.41)**2+((v-1.39)/.47)**2 < 1 or \
       ((u-.63)/.425)**2+((v-1.44)/.57)**2 < 1 or \
       ((u+.12-.39*x)/.236)**2+((v-1.121)/.271)**2 < 1:
        return ink
    return 'faf5e7'


def mammal(kind):
    cow,horse,deer,bear = (kind==k for k in ('cow','horse','deer','bear'))
    coat = dict(cow=ink, horse='99502d', deer='af683a', bear='633f2d')[kind]
    sock = dict(cow='fff9ed', horse='362326', deer='8d5132', bear='54352b')[kind]
    part('body',(0,1,0),None)
    if cow:
        loft([(-.94,1.23,.05,.10),(-.796,1.172,.303,.362),(-.58,1.207,.366,.43),
              (-.25,1.159,.374,.448),(.12,1.099,.4,.488),(.47,1.127,.398,.472),
              (.71,1.186,.384,.439),(.88,1.16,.277,.377),(.974,1.23,.045,.08)],('holstein',),36,5)
        oval((0,.752,.51),(.203,.169,.23),'e59e8f',14)
        for s in (-1,1):
            for z in (.43,.56):
                oval((s*.082,.58,z),(.031,.058,.031),'d4867e',7,5)
        part('tail',(0,1.52,.85))
        sweep([(0,1.52,.85,.043),(0,1.31,.996,.036),(0,.79,1.037,.026),(0,.66,1.06,.019)],'fff8ed')
        sweep([(0,.804,1.038,.027),(0,.595,1.066,.066),(0,.459,1.08,.019)],dark)
        part('neck',(0,1.3,-.65))
        loft([(-1.307,1.57,.13,.155),(-1.14,1.494,.21,.234),
              (-.936,1.335,.244,.34),(-.669,1.25,.305,.372),(-.46,1.256,.2,.254)],
              ('collar',),24,4)
        part('head',(0,1.53,-1.16),'neck')
        loft([(-1.778,1.385,.064,.048),(-1.685,1.393,.17,.123),(-1.525,1.485,.172,.174),
              (-1.38,1.578,.23,.237),(-1.229,1.593,.236,.242),(-1.106,1.57,.132,.136)],
              ('cowface',),28,4)
        oval((0,1.375,-1.69),(.201,.132,.129),'efb1a3',18,9)
        for s in (-1,1):
            oval((s*.145,1.391,-1.769),(.049,.051,.037),'db9484')
            sweep([(s*.12,1.798,-1.332,.045),(s*.041,1.838,-1.391,.056),
                   (-s*.071,1.776,-1.473,.004)],'fff2da',7)
        face = (.194,1.604,-1.472,.061, .111,1.405,-1.792,.039, 1.327,-1.806)
        ear = (.191,1.698,-1.25)
    if horse:
        loft([(-.924,1.22,.075,.141),(-.831,1.212,.298,.382),(-.582,1.287,.375,.463),
              (-.325,1.266,.358,.452),(.042,1.23,.374,.433),(.362,1.296,.339,.392),
              (.613,1.293,.395,.456),(.821,1.267,.365,.411),(.986,1.25,.054,.125)],coat,20,3)
        part('tail',(0,1.568,.86))
        # 尾の根と毛先を分けて、加速と減速で遅れて揺らす。
        sweep([(0,1.6,.813,.084),(0,1.507,1.047,.119),(0,1.24,1.164,.107),
               (0,1.057,1.161,.083)],'322127',12)
        part('brush',(0,1.19,1.145),'tail')
        for i in range(-4,5):
            r=.034*i
            sweep([(r*.48,1.277,1.141,.048),(r*.89,1.048,1.151+.052*cos(i*2),.066),
                   (r,.738+.07*sin(i),1.225+.069*cos(i*2),.069),
                   (r*.93,.426+.075*cos(i*3),1.308,.041),(r*.82+.023,.321+.107*cos(i*3),1.318+.05*sin(i),.004)],
                   ['302229','241c24','4a2f28','372327','402826'][abs(i)],7)
        part('neck',(0,1.425,-.618))
        loft([(1.06,-.683,.143,.145),(1.31,-.699,.286,.263),(1.61,-.811,.267,.335),
              (1.878,-.993,.205,.264),(2.055,-1.102,.159,.194),(2.17,-1.183,.06,.09)],coat,18,3,True)
        sweep([(0,1.603,-.428,.079),(0,1.873,-.71,.124),(0,2.115,-.936,.094),(0,2.167,-1.227,.083)],dark)
        for i in range(15):
            t = i/14
            y = 1.69+.512*t+.069*sin(pi*t)
            z = -.493-.68*t
            for s in (-1,1):
                tip = .228+.045*sin(1.73*i)
                sweep([(0,y,z,.046),(s*.073,y-.048,z+.022,.054),
                       (s*.157,y-.152,z+.045,.044),(s*tip,y-(.214 if s<0 else .316)+.079*cos(i*1.7),z+.135,.004)],
                      ['392628','312027','422a25','2c2022'][i%4],6,1.17)
        part('head',(0,1.98,-1.142),'neck')
        loft([(-1.829,1.671,.06,.08),(-1.743,1.68,.134,.145),(-1.61,1.788,.143,.166),
              (-1.453,1.93,.189,.222),(-1.301,1.964,.217,.236),(-1.173,1.937,.164,.19),(-1.111,1.97,.061,.078)],
              ('blaze',coat),22,4)
        loft([(-1.919,1.641,.079,.062),(-1.854,1.649,.157,.125),
              (-1.751,1.695,.154,.151),(-1.674,1.733,.121,.104)],'54403b',16,3)
        for s in (-1,1):
            oval((s*.125,1.699,-1.826),(.053,.064,.069),'49312d')
        for j in (-1,0,1):
            sweep([(j*.062,2.165,-1.269,.07),(j*.073,2.196,-1.414,.075),
                   (j*.067+.043,2.087+.057*j,-1.54,.014)],dark,8)
        face = (.177,1.966,-1.47,.057, .141,1.71,-1.866,.034, 1.605,-1.905)
        ear = (.107,2.12,-1.239)
    if deer:
        hide = loft([(-.769,1.16,.09,.128),(-.672,1.146,.258,.307),(-.459,1.157,.302,.387),
              (-.185,1.152,.312,.345),(.127,1.189,.27,.287),(.386,1.21,.295,.305),
              (.58,1.198,.309,.332),(.739,1.166,.253,.256),(.836,1.18,.052,.076)],
              ('back',coat),32,6)
        oval((0,1.151,.722),(.265,.258,.148),'493123',14)
        oval((0,1.141,.752),(.247,.232,.137),ivory,14)
        for s in (-1,1):
            for j in range(31):
                row = j//11
                pos = 9.5+3.18*(j%11)+row*1.27+.48*sin(4*j+s)
                theta = .06+.305*row+.112*sin(j*.61)+.069*cos(5*j)
                spot(hide,pos,theta if s==1 else pi-theta,.86+.285*cos(j*2+s),'f6d8a3')
        part('tail',(0,1.406,.717))
        sweep([(0,1.405,.725,.035),(0,1.338,.866,.074),(0,1.205,.918,.024)],'7b422b')
        part('neck',(0,1.284,-.502))
        loft([(.994,-.583,.096,.134),(1.254,-.61,.216,.25),(1.489,-.717,.188,.234),
              (1.757,-.843,.15,.179),(1.948,-.896,.124,.151)],'89512f',16,3,True)
        oval((0,1.702,-.975),(.106,.18,.052),'ffdfb2')
        part('head',(0,1.865,-.892),'neck')
        loft([(-1.389,1.758,.048,.057),(-1.289,1.789,.108,.111),(-1.155,1.844,.132,.151),
              (-1.027,1.906,.182,.193),(-.897,1.917,.173,.162),(-.794,1.918,.076,.092)],
              ('sock',1.743,'ffefd0','9a5d34'),16,3)
        oval((0,1.778,-1.367),(.088,.058,.061),ink)
        for s in (-1,1):
            oval((s*.145,1.894,-1.121),(.039,.054,.084),'dba465')
            horn = ('sock',2.528,'835234','ead0a0')
            sweep([(s*.095,2.024,-.928,.052),(s*.16,2.235,-.932,.043),(s*.267,2.406,-.802,.035),
                   (s*.375,2.553,-.643,.025),(s*.408,2.732,-.565,.003)],horn)
            for x,y,z,h in ((.135,2.16,-.93,.177),(.23,2.339,-.853,.225),(.32,2.51,-.714,.216)):
                sweep([(s*x,y,z,.033),(s*(x+.046),y+.074,z-.097,.022),(s*(x+.052),y+h,z-.12,.004)],horn,7)
        face = (.159,1.913,-1.131,.05, .045,1.784,-1.419,.011, 1.717,-1.357)
        ear = (.122,1.974,-.873)
    if bear:
        loft([(-1.074,1.16,.069,.087),(-.875,1.133,.319,.338),(-.594,1.117,.452,.526),
              (-.355,1.046,.446,.507),(-.029,.954,.445,.48),(.325,.954,.434,.473),
              (.607,.964,.455,.492),(.85,.949,.351,.387),(.989,.945,.063,.135)],
              coat,22,3)
        # 首の襟毛と肩の明るい毛束を、首から背中への流れに沿わせる。
        for s in (-1,1):
            for j in range(14):
                y = 1.043+.036*j
                x = .389*sqrt(1-((y-1.137)/.482)**2)
                z = -.73+.066*sin(j*2.7)
                sweep([(s*x*.76,y+.055,z-.107,.042),(s*x,y,z,.069),
                       (s*x*1.15,y-.117+.045*cos(j*5),z+.136,.006)],['67412d','714a34','69422f'][j%3],7,.91)
        part('tail',(0,1.052,.924))
        oval((0,1.023,.968),(.082,.087,.076),'503021')
        part('neck',(0,1.17,-.748))
        oval((0,1.167,-.859),(.353,.343,.362),'604031',16,9)
        part('head',(0,1.235,-.96),'neck')
        loft([(-1.413,1.243,.065,.074),(-1.289,1.256,.245,.223),(-1.117,1.26,.317,.285),
              (-.967,1.263,.294,.278),(-.83,1.252,.134,.162)],'694531',20,3)
        loft([(-1.59,1.17,.063,.054),(-1.521,1.164,.144,.115),(-1.36,1.176,.192,.154),(-1.233,1.207,.203,.161)],'bd8c60',16,3)
        oval((0,1.231,-1.555),(.116,.074,.066),'261e20',12)
        oval((-.027,1.262,-1.608),(.032,.012,.01),'836459',8,4)
        for s in (-1,1):
            sweep([(s*.105,1.412,-1.286,.022),(s*.171,1.408,-1.283,.037),(s*.222,1.37,-1.252,.016)],'945c3a',8)
            for j in range(4):
                y = 1.315-.05*j
                sweep([(s*.196,y+.057,-1.254,.071),(s*.262,y,-1.221,.069),
                       (s*(.315-.011*j),y-.109,-1.099,.006)],['744932','71452d'][j%2],7)
        face = (.15,1.333,-1.333,.043, .062,1.228,-1.609,.016, 1.131,-1.588)
        ear = (.199,1.439,-1.045)

    ex,ey,ez,r,nx,ny,nz,nr,my,mz = face
    for s in (-1,1):
        eye(s,ex,ey,ez,r)
        oval((s*nx,ny,nz),(nr,nr*.76,nr*.58),dark if cow else '201b20',8,5)
        sweep([(0,my,mz,.007),(s*.066,my+.004,mz+.021,.008),(s*.12,my+.019,mz+.079,.005)],dark,6,axis=(0,1,0))
    for s in (-1,1):
        x,y,z = ear
        part('earL' if s<0 else 'earR',(s*x,y,z),'head')
        if bear:
            oval((s*.229,1.508,-1.042),(.092,.096,.073),'593528',12)
            oval((s*.23,1.51,-1.081),(.069,.067,.048),'392420')
        else:
            dx,dy,w = (.293,.042,.073) if cow else ((.056,.251,.067) if horse else (.23,.182,.08))
            def tip(t,depth,radius):
                return (s*(x+dx*t),y+dy*t,z+.037*t-depth,w*radius)
            sweep([tip(0,0,.47),tip(.55,0,1),tip(1,0,.11)],coat,10,1.57,(0,0,1),3)
            sweep([tip(.13,.039,.12),tip(.55,.056,.4),tip(.931,.023,.039)],
                  'd1977b' if cow else ('52312a' if horse else 'ffdcac'),8,2,(0,0,1))
    feet(kind,coat,sock)

def eagle(steller):
    plum = '302c30' if steller else '694734'
    belly = '413733' if steller else '926441'
    cap = '38302e' if steller else 'c7a475'
    flight = '29252a' if steller else '493433'
    edge = '4a4041' if steller else '99724f'
    gold = 'ffa719' if steller else 'edb62f'
    part('body',(0,1,0),None)
    loft([(-1.084,1.237,.136,.164),(-.851,1.19,.353,.393),(-.494,1.137,.428,.496),
          (-.073,1.147,.404,.472),(.279,1.187,.395,.426),(.584,1.208,.357,.397),
          (.813,1.207,.332,.308),(1.066,1.201,.234,.194),(1.286,1.146,.123,.092)],
          ('eagle',plum,belly),20,3)
    for s in (-1,1):
        for j in range(5):
            z=-.78+j*.29
            sweep([(s*.19,1.099,z,.094),(s*.242,.939,z+.151,.14),(s*.162,.841,z+.286,.017)],
                  [plum,belly][j%2],7,.59)
    part('tail',(0,1.178,.926))
    for i in range(-4,5):
        length = (2.365-.114*abs(i)) if steller else (2.047-.035*abs(i))
        sweep([(i*.031,1.157,.932,.066),(i*.072,1.126,1.357,.131),
               (i*.118,1.128-.008*abs(i),length-.128,.112),
               (i*.127,1.126-.01*abs(i),length,.036)],['fffae9','eeeadb'][abs(i)%2],8,.181)
    part('neck',(0,1.365,-.736))
    loft([(1.018,-.803,.206,.259),(1.312,-.918,.365,.356),(1.565,-1.044,.299,.299),
          (1.799,-1.086,.202,.244)],cap,16,3,True)
    for i in range(23):
        t=tau*i/23
        sweep([(.217*cos(t),1.741,-1.079+.233*sin(t),.064),
               (.293*cos(t),1.541,-1.045+.28*sin(t),.087),
               (.355*cos(t),1.231+.096*cos(t*5),-.918+.368*sin(t),.006)],
               [cap,'50443e' if steller else 'b58350','483b36' if steller else 'debb87'][i%3],7,.72)
    part('head',(0,1.67,-1.104),'neck')
    loft([(-1.486,1.747,.072,.088),(-1.391,1.77,.228,.196),(-1.191,1.762,.284,.259),
          (-1.015,1.758,.258,.238),(-.848,1.706,.099,.124)],cap,18,3)
    if steller:
        oval((0,1.9,-1.369),(.156,.087,.08),ivory,14)
    L = .434 if steller else .348
    R = .168 if steller else .104
    sweep([(0,1.746,-1.317,R*.92),(0,1.744,-1.475,R),
           (0,1.751,-1.35-L*.761,R*.686),(0,1.693,-1.35-L*.984,R*.34),
           (0,1.542,-1.35-L,.009)],gold,14,1,steps=3)
    sweep([(0,1.633,-1.351,R*.828),(0,1.64,-1.482,R*.789),(0,1.671,-1.35-.866*L,.039)],
          'e88b1d' if steller else 'd59927',10,.67)
    for s in (-1,1):
        oval((s*R*.91,1.785,-1.509),(.017,.018,.038),'794623',8,4)
        sweep([(s*.18,1.691,-1.374,.008),(s*R*.889,1.653,-1.471,.011),
               (s*R*.555,1.638,-1.35-L*.763,.006)],'623b22',7)
        oval((s*.204,1.806,-1.366),(.055,.074,.079),'b97b30' if steller else 'efd498')
        eye(s,.213,1.802,-1.383,.058,'ffbd43')
        sweep([(s*.102,1.853,-1.433,.033),(s*.219,1.872,-1.38,.037),(s*.26,1.879,-1.239,.013)],
              '54463b' if steller else 'ffe2a7',8)

    for s in (-1,1):
        side = 'L' if s<0 else 'R'
        part('talon'+side,(s*.178,.958,.09))
        sweep([(s*.146,.97,.112,.126),(s*.202,.749,.117,.162),(s*.242,.451,.131,.093)],
              ivory if steller else belly,12,1.19)
        sweep([(s*.242,.53,.128,.063),(s*.243,.293,.066,.053),(s*.247,.109,-.032,.072)],gold,10)
        for i in range(-1,3):
            x = s*.247+.125*(i if i<2 else 0)
            z = -.264+.063*abs(i) if i<2 else .192
            sweep([(s*.245,.124,-.031,.058),(x,.081,z*.659,.046),(x,.057,z,.033)],gold,8)
            sweep([(x,.063,z*.87,.031),(x,.065,z,.034),(x,.006,z*1.214,.004)],ink,7)
        part('wing'+side,(s*.359,1.334,-.567))
        # 翼根の後縁を前に寄せ、肩甲から背にかけて乗り手の膝の通り道をあける。
        def blade(points,color,depth=.165):
            sweep([(s*x,y,z,r) for x,y,z,r in points],color,8,depth,(0,0,1))
        blade([(.199,1.328,-.482,.327),(.461,1.377,-.436,.403),(.936,1.389,-.414,.496),
               (1.309,1.378,-.43,.524),(1.691,1.35,-.542,.431)],plum,.211)
        # 次列風切。内側は短く、外側はゆるく弧を描く。
        for i in range(11):
            v=i/10
            x=.342+i*.114
            z=.038+.468*v*v*(3-2*v)
            sweep([(s*x,1.327,-.595,.098),(s*(x+.091),1.291,-.179,.121),
                   (s*(x+.154),1.249,z-.093,.103),(s*(x+.193),1.246,z,.043)],
                   [flight,'3a3230' if steller else '604333',plum][i%3],7,.194,steps=1)
        for row in range(2):
            for i in range(10):
                x=.328+i*.134
                z=-.148+.238*i/9-.21*row
                y=1.372+row*.042
                tone = [plum,edge,plum][i%3] if steller else ['805637','936941','9b7750'][i%3]
                sweep([(s*x,y,-.672,.088),(s*(x+.074),y+.039,-.448,.122),
                       (s*(x+.125),y-.032,z-.047,.091),(s*(x+.143),y-.08,z+.039,.021)],tone,7,.256,steps=1)
        # 小雨覆と前縁。オオワシは翼の下面にも白が回る。
        blade([(.231,1.377,-.526,.221),(.595,1.451,-.588,.294),
               (1.091,1.453,-.679,.26),(1.478,1.42,-.772,.212),(1.677,1.396,-.848,.078)],
              ivory if steller else '855f41',.235)
        if steller:
            blade([(.267,1.283,-.519,.166),(.67,1.245,-.517,.313),(1.158,1.22,-.612,.314),
                   (1.494,1.266,-.696,.251),(1.615,1.281,-.79,.061)],ivory,.205)
        for i in range(9):
            x=.315+i*.145
            z=-.583-.019*i
            sweep([(s*x,1.43,z-.032,.101),(s*(x+.104),1.487,z+.114,.118),
                   (s*(x+.19),1.407,z+.362-.017*cos(2*i),.041)],
                  ['fff9eb','f1ebdc'][i%2] if steller else ['af8257','a47851'][i%2],7,.284,steps=1)
        part('tip'+side,(s*1.547,1.346,-.582),'wing'+side)
        # 開いた指のような初列風切。外側は間をあけ、手首に向かうほど羽を重ねる。
        reach=[3.07,3.324,3.506,3.538,3.448,3.336,3.136,2.907,2.634,2.399,2.172]
        for i in range(11):
            end = 1.55+(reach[i]-1.55)*(1.01 if steller else .948)
            z = [-1.012,-.853,-.664,-.441,-.19,.034,.214,.339,.426,.492,.524][i]
            root = -.742+.066*i
            length=end-1.519
            height=.013*(10-i)
            blade([(1.469,1.309,root,.067),(1.491+length*.319,1.284,root*.69+z*.31,.148),
                   (1.491+length*.647,1.268,root*.41+z*.59,.136),
                   (end-.179,1.291+height*.36,z-.008,.065 if i<6 else .112),
                   (end,1.342+height,z+.023,.012 if i<6 else .049)],
                  [flight,'352e32' if steller else '5c4135'][i%2],.137)
        for i in range(9):
            z=-.828+.123*i
            blade([(1.45,1.35,z,.087),(1.757,1.385,z+.012,.135),(2.082-.028*i,1.348,z+.026,.133),
                   (2.418-.054*i,1.298,z+.097,.026)],
                  [plum,edge,flight][i%3],.242)

kinds = ['cow','horse','bear','deer','ojiro','oowashi']


def place(scene, kind, offset):
    parts.clear()
    joint_data.clear()
    if kind in legs:
        mammal(kind)
    else:
        eagle(kind=='oowashi')
    mat = bpy.data.materials.new('野帳の彩色 '+kind)
    if not mat.node_tree:
        mat.use_nodes = True
    nt = mat.node_tree
    tex = nt.nodes.new('ShaderNodeVertexColor')
    tex.layer_name = 'Fur'
    bsdf = next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = .86
    nt.links.new(tex.outputs[0],bsdf.inputs[0])
    group = bpy.data.collections.new('相棒 '+kind)
    scene.collection.children.link(group)
    nodes = {}
    for name,(origin,parent,verts,faces,colors) in parts.items():
        mesh = bpy.data.meshes.new(kind+'_'+name)
        mesh.from_pydata(verts,[],faces)
        mesh.update()
        mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
        attr = mesh.color_attributes.new(name='Fur',type='BYTE_COLOR',domain='CORNER')
        mesh.color_attributes.active_color_index = 0
        mesh.color_attributes.render_color_index = 0
        i = 0
        for face in faces:
            base = next(colors[v][0] for v in face if colors[v][0])
            for v in face:
                tone,shade = colors[v]
                attr.data[i].color_srgb = tuple(min(1,c*shade) for c in palette[tone or base])+(1,)
                i += 1
        mesh.materials.append(mat)
        node = bpy.data.objects.new(kind+'_'+name,mesh)
        if name in joint_data:
            node['joints'] = joint_data[name]
        nodes[name] = node
        group.objects.link(node)
        if parent:
            node.parent = nodes[parent]
            node.location = point(origin-parts[parent][0])
        else:
            node.location = Vector(point(origin))+Vector(offset)
    return nodes


def studio():
    scene = bpy.data.scenes.new('散歩の相棒｜運動と姿 第2稿')
    bpy.context.window.scene = scene
    return scene


def position(i):
    return ([-5,-1.7,1.7,5,-3.8,3.8][i],4 if i>3 else 0,0)


if __name__ == '__main__' and bpy.app.background:
    from pathlib import Path
    root = Path(__file__).resolve().parents[2]
    dest = root/'assets'/'models'/'companions'
    source = root/'model-src'/'companions'
    for folder in (dest,source):
        folder.mkdir(parents=True,exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    scene = studio()
    for i,kind in enumerate(kinds):
        nodes = place(scene,kind,(0,0,0))
        bpy.context.view_layer.update()
        for obj in nodes.values():
            obj.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(dest/(kind+'.glb')), use_selection=True, use_active_scene=True,
            export_animations=False, export_extras=True, export_materials='EXPORT', export_vertex_color='ACTIVE',
            export_all_vertex_colors=True, export_texcoords=False,
            export_active_vertex_color_when_no_material=True, export_yup=True)
        for obj in nodes.values():
            obj.select_set(False)
        nodes['body'].location += Vector(position(i))
    bpy.data.libraries.write(str(source/'companions.blend'),{scene},compress=True)
