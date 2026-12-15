"""散歩の相棒。バックグラウンドでこのファイルを実行すると6体を書き出す。
作図はゲームの座標系（m、上が Y、進行方向は -Z）。外部の画像・メッシュは使用しない。
体形・模様・脚の運びを確認した資料は、制作原本と一緒に保管する。
"""
import bpy
import sys
from pathlib import Path
from math import sin, cos, pi, exp, sqrt, acos
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import companion_fibres as fibres
from compact_colors import pack_colors
sys.path.pop(0)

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
    parts[name] = (Vector(pivot), parent, [], [], [], [])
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
        return 'ffe7ce' if abs(x-.009*sin(20*y))<.023+.036*exp(-((y-2.04)*17)**2) and z< -1.35 else spec[1]
    if name == 'back':
        return 'ffe9c6' if y<.886 else ('7a4229' if y>1.442 and abs(x)<.087 else spec[1])
    if name == 'eagle':
        return spec[1] if y>1.092 or z>.5 else spec[2]
    raise ValueError(name)


def vertex(p, color, shade=1, uv=None):
    origin,_,verts,_,colors,coords = current
    verts.append(point(Vector(p)-origin))
    coords.append(uv or fibres.uv(None))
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
    base,_,verts,faces,colors,coords = current
    edges = {}
    new_faces = []

    def edge(i,j):
        key = (min(i,j),max(i,j))
        if key not in edges:
            a,b = Vector(verts[i]),Vector(verts[j])
            u,v = Vector(coords[i]),Vector(coords[j])
            for _ in range(6):
                m = (a+b)*.5
                uv = (u+v)*.5
                x,z,y = m
                if pattern(paint,x+base.x,y+base.y,-z+base.z) == colors[i][0]:
                    a,u = m,uv
                else:
                    b,v = m,uv
            edges[key] = len(verts)
            verts.append(m)
            coords.append(uv)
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


def skin(rings, n, color, gradient=.08, field=None, reverse=False, tone=None):
    """楕円の断面をつなぐ。各断面は中心と二つの半径ベクトル。"""
    faces = current[3]
    begin = len(faces)
    for j,(center,u,v) in enumerate(rings):
        start = len(current[2])
        t = j/(len(rings)-1)
        along = 1-t if reverse else t
        for i in range(n):
            a = tau*i/n
            offset = u*cos(a)+v*sin(a)
            # 左右で折り返すと継ぎ目がなく、首・脚は上から下、胴は頭から尾へ毛が流れる。
            cross = acos(sin(a))/pi
            uv = fibres.uv(field,cross,along)
            shade = 1+gradient*offset.y/max(u.length,v.length,.001)
            if tone:
                shade *= tone(t,a)
            vertex(center+offset,color,shade,uv)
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


def loft(rows, color, n=16, steps=2, vertical=False, x=0, field='short', tone=None):
    # 断面は手前から奥へ。縦の場合は下から上へ。
    rings = []
    for z,y,w,h in smooth(rows,steps):
        w,h = max(.002,w),max(.002,h)
        p,v = ((x,z,y),(0,0,-h)) if vertical else ((x,y,z),(0,h,0))
        rings.append((Vector(p),Vector((w,0,0)),Vector(v)))
    skin(rings,n,color,field=field,reverse=vertical,tone=tone)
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


def oval(p, size, color, n=10, m=7, field=None):
    x,y,z = p
    w,h,l = size
    rings=[]
    for i in range(m+1):
        a = pi*(.495-.99*i/m)
        rings.append((Vector((x,y+h*sin(a),z)),Vector((w*cos(a),0,0)),Vector((0,0,l*cos(a)))))
    skin(rings,n,color,.05,field)


def sweep(path, color, n=9, ratio=1, axis=(1,0,0), steps=2, field=None):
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
    skin(rings,n,color,field=field)


def disk(p, normal, w, h, layers, n=16, slope=0):
    """面の中に縁を埋め、小さな楕円の断面を重ねる。まぶた・鼻孔・耳の内側用。"""
    p = Vector(p)
    normal = Vector(normal).normalized()
    along = Vector((0,1,0)).cross(normal).normalized()
    up = normal.cross(along)
    faces = current[3]
    for j,(r,d,color) in enumerate(layers):
        start = len(current[2])
        for i in range(n):
            angle = i*tau/n
            u,v = cos(angle),sin(angle)
            pos = p+normal*d+along*(w*r*u)+up*(h*r*(v+slope*u))
            vertex(pos,color,1-.10*v*r)
        if j:
            for i in range(n):
                a,b = start+i,start+(i+1)%n
                faces.append((a-n,b-n,b,a))
    faces.append(tuple(range(start,start+n)))
    return normal,along,up


def eye(s, head, y, z, r, iris='99532c', rim='483029', angle=.42, wide=1):
    # 顔の断面から目の位置を決める。面からの盛り上がりを抑え、縁の下に虹彩を置く。
    for (a,w,h),(b,w1,h1) in zip(head, head[1:]):
        if a.z <= z <= b.z:
            t = (z-a.z)/(b.z-a.z)
            rx = w.lerp(w1,t).length
            ry = h.lerp(h1,t).length
            x = rx*sqrt(max(0,1-((y-a.lerp(b,t).y)/ry)**2))
            break
    else:
        raise ValueError('目が顔の範囲外です')
    p = Vector((s*x,y,z))
    profile = [(1.38,-.39,rim),(1.15,.001,rim),(.99,.117,'301f20'),
               (.937,.141,'261b1a'),(.871,.153,iris),(.786,.20,iris),
               (.738,.212,'211920'),(.44,.236,'171825'),(.086,.259,'252534')]
    normal,u,v = disk(p,(s*cos(angle),.07,-sin(angle)),r*wide,r*.91,
                       [(w,r*d,c) for w,d,c in profile],18,-s*.06)
    for dx,dy,radius,color in [(-.215,.265,.223,'fffff4'),(.34,-.29,.076,'ffd99e')]:
        pos = p+u*(s*r*dx)+v*(r*dy)+normal*(.256*r)
        disk(pos,normal,r*radius,r*radius,[(1,-.025*r,color),(.84,.019*r,color),(.11,.031*r,color)],8)


def ear(s, kind, coat, x, y, z):
    # 耳殻の縁を丸く返し、内側のくぼみを暗くする。
    if kind=='bear':
        p = Vector((s*.222,1.495,-1.045))
        oval(p,(.104,.109,.073),'503128',14,8,'fur')
        disk(p,(s*.18,.21,-1),.077,.084,[(1.23,.02,'63432c'),(1,.065,'8a5f40'),
             (.84,.074,'694430'),(.65,.076,'41282a'),(.17,.075,'382327')],14)
        return
    dx,dy,dz,width = {
        'cow': (.306,.061,.027,.093),
        'horse': (.082,.243,.008,.068),
        'deer': (.246,.183,.056,.101)
    }[kind]
    inside = dict(cow='dc9986',horse='653f30',deer='ffdbad')[kind]
    lip = dict(cow='513334',horse='7d4224',deer='ce8e52')[kind]
    u = Vector((s*dx,dy,dz))
    normal = Vector((-s*dy,dx,0)).normalized()
    # 背面から縁を通って内側へ一周する断面。
    contour = [(-.96,-.02),(-.71,.42),(0,.56),(.72,.43),(.98,.015),(.94,-.32),
               (.75,-.59),(.58,-.55),(.35,-.35),(0,-.31),(-.39,-.41),(-.69,-.53),(-.9,-.42)]
    rows = [(0,.34),(.19,.68),(.43,.97),(.61,1),(.81,.77),(.947,.39),(1,.077)]
    faces = current[3]
    n = len(contour)
    for j,(t,r) in enumerate(rows):
        center = Vector((s*x,y,z))+u*t+normal*(.014*sin(t*pi))
        start = len(current[2])
        for i,(a,b) in enumerate(contour):
            p = center+width*r*(normal*a+Vector((0,0,b)))
            c = coat if i<=5 or i==12 or j in (0,6) else lip if i in (6,11) else inside
            vertex(p,c,.8+.22*t, fibres.uv('short',i/n*.5,t*.43))
        if j:
            for k in range(n):
                a,b = start+k,start+(k+1)%n
                face = (a-n,b-n,b,a)
                faces.append(face[::-1] if s>0 else face)
    faces.append(tuple(range(start,start+n))[::-s])


def smile(y, z, rx, ry, rz, spread=.71, dip=.42, color='45242a'):
    # 口角が鼻面を突き抜けないよう、楕円に沿って口の線を引く。
    stroke=[]
    for j in range(-5,6):
        t = j/5
        x = t*spread
        down = dip-.134*t*t
        depth = sqrt(1-x*x-down*down)
        stroke.append((x*rx,y-down*ry,z-depth*rz-.003,.002+.005*(1-t*t)))
    sweep(stroke,color,6,axis=(0,1,0),steps=1)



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
            if bear:
                loft(rows,'553629',14,2,True,x0,field='fur',tone=lambda t,a: .73+.36*t)
            else:
                loft(rows,('sock',level,sock,coat),12,2,True,x0)
            if bear:
                oval((x0,.101,t-.063),(.154,.099,.211),'402b25',12,7,'fur')
                for j in range(-2,3):
                    tip = t-.231+.014*abs(j)
                    oval((x0+j*.052,.06,tip),(.043,.054,.062),'392622',7,4,'fur')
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
                         10,1,True,x0+half*r0*.495,field=None)

def holstein(x,y,z):
    # 両側の斑をずらして、背から脇腹に回り込ませる。
    u = z+.022*sin(19*y+5*z)+.027*sin(24*z+7*x)+.047*sin(14*y-9*x)
    v = y+.043*sin(16*z+12*y)+.08*x
    if ((u+.63)/.41)**2+((v-1.39)/.47)**2 < 1 or \
       ((u-.63)/.425)**2+((v-1.44)/.57)**2 < 1 or \
       ((u+.12-.39*x)/.236)**2+((v-1.121)/.271)**2 < 1:
        return ink
    return 'faf5e7'


def section(rings, f):
    i = min(int(f),len(rings)-2)
    return (u.lerp(v,min(1,f-i)) for u,v in zip(rings[i],rings[i+1]))


def pelt(rings, rows, amount, size, coat, tone=None):
    """毛束は胴と同じ断面・毛色・毛流れから立ち上げ、先だけを遊ばせる。"""
    for side in (-1,1):
        for row,start in enumerate(rows):
            for i in range(amount):
                q = 3.11*row+1.823*i+side*.47
                theta = -1.22+(i+.39*(row%2))*2.44/(amount-1)+.051*sin(q)
                width = (.102+.013*cos(q*2.1))
                length = 3.46+.72*cos(q*.71)
                for j,(t,w,lift) in enumerate([(0,.62,-.35),(.45,1,.094),(.78,.72,.37),(1,.045,.41)]):
                    theta0 = theta-t*(.197+.058*sin(q*3))
                    at = len(current[2])
                    f = start+.51*cos(q*2)+length*t
                    c,h,v = section(rings,f)
                    b = f/(len(rings)-1)
                    for col in range(5):
                        u = (col-2)/2
                        a = theta0 + width*u*w
                        d = size*(lift-.28*w*u*u)
                        p = c+Vector((side*cos(a)*(h.x+d),sin(a)*(v.y+d),0))
                        shade = (tone(b,a) if tone else 1)*(1+.08*sin(a)*v.y/max(v.y,h.x))
                        vertex(p,coat,shade*(1+t*(.082+.062*cos(q))-.027*u*u),
                               fibres.uv('fur',acos(sin(a))/pi,b))
                        if j and col:
                            k = at+col
                            face = (k-6,k-5,k,k-1)
                            current[3].append(face if side>0 else face[::-1])


def neck_feathers(rings, steller):
    """後頭部から胸に沿う、丸い先端の頸羽。下の段から半枚ずらして重ねる。"""
    colors = (['463e3d','413937','3e3635','423b39'] if steller else
              ['b08e6b','aa865f','b09671','ad8a64'])
    for row in range(3):
        for i in range(19):
            angle = tau*(i+.5*row)/19
            q = 2.34*i+row*3.91
            root = .729+.115*row+.018*cos(q)
            drop = .443-.069*row+.034*sin(q*1.73)
            for j,(t,w,lift) in enumerate([(0,.63,-.028),(.32,1,.008),(.68,.97,.024),
                                           (.895,.74,.022),(1,.146,.008)]):
                b = root-drop*t
                c,x,z = section(rings,b*(len(rings)-1))
                at = len(current[2])
                for col in range(5):
                    u = (col-2)/2
                    a = angle+.204*w*u+(.17*cos(angle)+.04*sin(q))*t
                    d = lift+.003*row-.018*w*u*u
                    p = c+Vector(((x.x+d)*cos(a),0,(-z.z+d)*sin(a)))
                    shade = .735+.318*b+.075*t-.069*u*u*w
                    vertex(p,colors[(i+row)%4],shade,fibres.uv('cover',.5+.43*u,.05+.88*t))
                    if j and col:
                        k = at+col
                        current[3].append((k-6,k-5,k,k-1))


def saddle_pad(kind, hide):
    """胴と同じ輪郭に沿わせた鞍敷き。支点は両手でつかむ持ち手の中心。"""
    flight = kind not in legs
    mid, reach, height = {
        'horse': (.035,.35,1.812), 'cow': (.01,.35,1.718),
        'deer': (.04,.32,1.61), 'bear': (.084,.34,1.618),
    }.get(kind,(.576,.333,1.733))
    grip = mid-reach
    part('pad',(0,height,grip))
    # 上から見た四隅は丸め、裾に生成りの糸と金色のラインを織り込む。
    blue, pine, ochre, flax = '27506a','1c615a','ecb354','fff1ca'
    wool = {'horse':pine, 'cow':blue, 'deer':blue, 'bear':pine}.get(kind,'99492f')
    half = .327 if kind=='deer' else .37
    arc = .75 if flight else 1.18
    ends = [0,.25,.52,.76,.89,.95,1] if flight else [0,.18,.36,.54,.67,.72,.76,.895,.929,.965,1]
    lengths = [-1,-.88,-.51,0,.51,.88,1] if flight else [-1,-.945,-.80,-.60,-.4,-.2,0,.2,.4,.6,.8,.945,1]
    rows = [-x for x in ends[:0:-1]]+ends
    def top(u,t,d=0):
        z = mid+u*(half-.048*abs(t)**9)
        k = next(i for i in range(len(hide)-1) if hide[i+1][0].z>=z)
        p,w,h = section(hide,k+(z-hide[k][0].z)/(hide[k+1][0].z-hide[k][0].z))
        rise = .021+d+.009*(1-abs(t))+.002*cos(7*u)
        if kind=='bear':
            rise += .041*max(0,-u)**2
        a = arc*t
        return p+Vector(((w.x+rise)*sin(a),(h.y+rise)*cos(a),0))
    points = {}
    def stitch(u,t,paint,raise_by):
        key = (u,t,paint,raise_by)
        if key not in points:
            shade = 1 if raise_by else 1-.085*abs(t)
            points[key] = vertex(top(u,t,raise_by),paint,shade)
        return points[key]
    def patch(coords,paint,raise_by=0):
        # u は前から後ろ、t は左から右。上面から見て時計回り。
        face = [stitch(u,t,paint,raise_by) for u,t in coords]
        current[3].append(tuple(face))
    for i,(a,b) in enumerate(zip(lengths,lengths[1:])):
        for c,d in zip(rows,rows[1:]):
            r = max(abs(c),abs(d))
            color = wool
            if r==1 or i in (0,len(lengths)-2):
                color = '52362b'
            elif r==ends[-2]:
                color = ochre
            elif r==ends[-3] or (not flight and r==.76):
                color = flax
            patch([(a,c),(b,c),(b,d),(a,d)],color)
    if not flight:
        for side in (-1,1):
            for i in range(-5,6):
                u = i*.149
                t = side*.83
                patch([(u-.054,t),(u,t-.055),(u+.054,t),(u,t+.055)],flax if i%2 else ochre,.006)
        # 深い色の革を小さく重ねる。背の低い部分に腰を下ろす。
        for a,b in zip(lengths[1:-2],lengths[2:-1]):
            for c,d in zip(rows[6:14],rows[7:15]):
                patch([(a,c),(b,c),(b,d),(a,d)],'754530',.014)
    sweep([(-.231,height-.204,grip,.035),(-.223,height-.036,grip,.032),
           (-.19,height,grip,.03),(.19,height,grip,.03),
           (.223,height-.036,grip,.032),(.231,height-.204,grip,.035)],
          '69402f',n=7,axis=(0,0,1),steps=1)


def mammal(kind):
    cow,horse,deer,bear = (kind==k for k in ('cow','horse','deer','bear'))
    coat = dict(cow=ink, horse='925034', deer='ab6434', bear='5d3c2d')[kind]
    sock = dict(cow='fff9ed', horse='362326', deer='8d5132', bear='54352b')[kind]
    part('body',(0,1,0),None)
    if cow:
        hide = loft([(-.94,1.23,.05,.10),(-.796,1.172,.303,.362),(-.58,1.207,.366,.43),
              (-.25,1.159,.374,.448),(.12,1.099,.4,.488),(.47,1.127,.398,.472),
              (.71,1.186,.384,.439),(.88,1.16,.277,.377),(.974,1.23,.045,.08)],('holstein',),36,5)
        oval((0,.752,.51),(.203,.169,.23),'e59e8f',14)
        for s in (-1,1):
            for z in (.43,.56):
                oval((s*.082,.58,z),(.031,.058,.031),'d4867e',7,5)
        part('tail',(0,1.52,.85))
        sweep([(0,1.52,.85,.043),(0,1.31,.996,.036),(0,.79,1.037,.026),(0,.66,1.06,.019)],'fff8ed')
        for j in range(-2,3):
            sweep([(j*.008,.818,1.036,.018),(j*.024,.598,1.066+.017*cos(j*3),.032),
                   (j*.029,.448+.039*cos(j*2),1.08,.004)],dark,7,field='silk')
        part('neck',(0,1.3,-.65))
        loft([(-1.307,1.57,.13,.155),(-1.14,1.494,.21,.234),
              (-.936,1.335,.244,.34),(-.669,1.25,.305,.372),(-.46,1.256,.2,.254)],
              ('collar',),24,4)
        part('head',(0,1.53,-1.16),'neck')
        head = loft([(-1.778,1.385,.064,.048),(-1.685,1.393,.17,.123),(-1.525,1.485,.172,.174),
              (-1.38,1.578,.23,.237),(-1.229,1.593,.236,.242),(-1.106,1.57,.132,.136)],
              ('cowface',),28,4)
        oval((0,1.375,-1.69),(.207,.131,.143),'eba59a',24,12)
        smile(1.375,-1.69,.207,.131,.143,.77,.43)
        for s in (-1,1):
            disk((s*.123,1.405,-1.798),(s*.49,.248,-.84),.044,.032,
                [(1.33,-.022,'dd9184'),(1.12,.006,'d88d81'),(.95,.011,'ce7b72'),(.81,.008,'673a3c'),
                 (.68,.005,'502d34'),(.28,.004,'3a2429')],14,s*.32)
            eye(s,head,1.598,-1.448,.054,'754632','322730',.46,1.04)
        for j in range(-4,5):
            x = .029*j
            fall = .054+.022*cos(j*2.49)
            sweep([(x*.62,1.773,-1.265,.022),(x,1.837-.008*abs(j),-1.33,.037),
                   (x+.015,1.832-.005*abs(j),-1.4,.031),(x+.036,1.813-fall,-1.446,.004)],
                  ['f1e6cf','fcf8e7','ffefd5'][j%3],7,field='silk')
        pinna = (.191,1.698,-1.25)
    if horse:
        hide = loft([(-.924,1.22,.075,.141),(-.831,1.212,.298,.382),(-.582,1.287,.375,.463),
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
                   ['302229','241c24','4a2f28','372327','402826'][abs(i)],7,field='silk')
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
                      ['392628','312027','422a25','2c2022'][i%4],7,1.17,field='silk')
        part('head',(0,1.98,-1.142),'neck')
        head = loft([(-1.829,1.671,.06,.08),(-1.743,1.68,.134,.145),(-1.61,1.788,.143,.166),
              (-1.453,1.93,.189,.222),(-1.301,1.964,.217,.236),(-1.173,1.937,.164,.19),(-1.111,1.97,.061,.078)],
              ('blaze',coat),28,4)
        oval((0,1.647,-1.778),(.161,.145,.175),'55403a',24,12,'short')
        smile(1.647,-1.778,.161,.145,.175,.846,.405,'301f25')
        for s in (-1,1):
            disk((s*.115,1.698,-1.882),(s*.701,.354,-.613),.034,.045,
                [(1.41,-.028,'53362b'),(1.18,-.002,'614337'),(.914,.007,'4b332c'),
                 (.79,.006,'2e2322'),(.38,.004,'271b23')],14,-s*.26)
            eye(s,head,1.956,-1.452,.048,'99512d','733d29',.39,1.16)
        for j in range(-4,5):
            x = .032*j
            sweep([(x*.6,2.129,-1.246,.044),(x*.99,2.192-.012*abs(j),-1.357,.045),
                   (x+.034,2.166-.007*abs(j),-1.443,.032),
                   (x+.076,2.065+.039*sin(j*1.7),-1.49+.012*abs(j),.004)],
                  ['302026','372127','482b27'][j%3],7,.72,field='silk')
        pinna = (.107,2.12,-1.239)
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
        head = loft([(-1.389,1.758,.048,.057),(-1.289,1.789,.108,.111),(-1.155,1.844,.132,.151),
              (-1.027,1.906,.182,.193),(-.897,1.917,.173,.162),(-.794,1.918,.076,.092)],
              ('sock',1.743,'ffefd0','9a5d34'),16,3)
        oval((0,1.778,-1.367),(.092,.056,.063),ink,14)
        oval((0,1.723,-1.297),(.086,.053,.091),'f7ddb1',12)
        smile(1.723,-1.297,.086,.053,.091,.88,-.13)
        for s in (-1,1):
            disk((s*.046,1.788,-1.417),(s*.46,.18,-.85),.011,.013,[(2,-.008,'514344'),(1,.003,'1d1821'),(.31,.002,'18141c')],8)
            eye(s,head,1.909,-1.105,.049,'915129','e1ad6c',.465,1.105)
            horn = ('sock',2.528,'835234','ead0a0')
            sweep([(s*.095,2.024,-.928,.052),(s*.16,2.235,-.932,.043),(s*.267,2.406,-.802,.035),
                   (s*.375,2.553,-.643,.025),(s*.408,2.732,-.565,.003)],horn)
            for x,y,z,h in ((.135,2.16,-.93,.177),(.23,2.339,-.853,.225),(.32,2.51,-.714,.216)):
                sweep([(s*x,y,z,.033),(s*(x+.046),y+.074,z-.097,.022),(s*(x+.052),y+h,z-.12,.004)],horn,7)
        pinna = (.122,1.974,-.873)
    if bear:
        def hide_tone(t,a):
            return .92+.15*sin(a)+.155*exp(-((t-.193)*8)**2)
        hide = loft([(-1.071,1.126,.114,.152),(-.872,1.114,.365,.403),(-.601,1.117,.454,.535),
              (-.359,1.055,.463,.497),(-.025,.958,.447,.477),(.32,.956,.446,.47),
              (.619,.975,.456,.495),(.855,.966,.365,.387),(.997,.954,.065,.121)],
              coat,24,4,field='fur',tone=hide_tone)
        # 首から背にかけて毛足を長く、脇腹の毛は下向きに流す。
        pelt(hide, [2.8,4.9,7.2,9.5], 14, .052, coat, hide_tone)
        part('tail',(0,1.052,.924))
        oval((0,1.046,.948),(.078,.086,.079),'503021',10,6,'fur')
        part('neck',(0,1.17,-.748))
        oval((0,1.16,-.85),(.374,.361,.375),'6b4630',20,12,'fur')
        part('head',(0,1.235,-.96),'neck')
        head = loft([(-1.413,1.243,.065,.074),(-1.293,1.251,.243,.215),(-1.114,1.257,.315,.281),
              (-.967,1.241,.322,.271),(-.803,1.212,.195,.16)],'734b33',24,4,field='fur')
        pelt(head,[5.8,8.3,10.9],9,.039,'734b33')
        loft([(-1.587,1.143,.07,.063),(-1.512,1.149,.131,.114),(-1.365,1.169,.181,.143),
              (-1.225,1.199,.19,.16)],'b8875b',20,3)
        oval((0,1.203,-1.554),(.105,.065,.061),'2b2022',16,9)
        oval((-.026,1.236,-1.599),(.031,.008,.009),'8e7059',8,4)
        smile(1.123,-1.466,.149,.103,.125,.93,.31)
        for s in (-1,1):
            disk((s*.053,1.206,-1.603),(s*.335,.06,-.93),.022,.014,
                 [(1.45,-.003,'332227'),(1.12,.007,'443135'),(.88,.006,'1d151b'),(.3,.005,'15121b')],10)
            eye(s,head,1.316,-1.321,.038,'8c562e','502f25',.88,1)
            sweep([(s*.101,1.373,-1.331,.009),(s*.161,1.383,-1.303,.021),(s*.197,1.366,-1.278,.004)],
                  '845539',7,field='fur')
        pinna = (.199,1.439,-1.045)

    for s in (-1,1):
        x,y,z = pinna
        part('earL' if s<0 else 'earR',(s*x,y,z),'head')
        ear(s,kind,coat,x,y,z)
    feet(kind,coat,sock)
    saddle_pad(kind,hide)

def vane(rows, normal, color, depth=.018, field='vane'):
    """風切羽の軸を断面のいちばん高い所に通す。縁は薄く、表と裏で陰を変える。"""
    faces = current[3]
    outline = [(1,0),(.045,1),(-1,0),(-.98,-.19),(.045,-.59),(.98,-.19)]
    n = len(outline)
    for j,(*p,width) in enumerate(rows):
        i = len(current[2])
        t = j/(len(rows)-1)
        d = (Vector(rows[min(j+1,len(rows)-1)][:3])-Vector(rows[max(0,j-1)][:3])).normalized()
        u = Vector(normal).cross(d).normalized()
        v = d.cross(u)
        for x,y in outline:
            lift = depth*y*(.29+.71*sin(pi*t)**.6)
            vertex(Vector(p)+u*(x*width)+v*lift,color,.898+.133*t+.093*y,
                   fibres.uv(field,.5+.5*x,t))
        if j:
            for k in range(n):
                a = i+k
                b = i+(k+1)%n
                faces.append((a-n,b-n,b,a))
        else:
            faces.append(tuple(reversed(range(i,i+n))))
    faces.append(tuple(range(i,i+n)))


def wings(s, side, steller, plum):
    part('wing'+side,(s*.359,1.334,-.567))
    black = ['302e35','37343a','39353b','2b2b34']
    brown = ['58433a','574036','43363a','51413b']
    tips = black if steller else brown
    arm = ['454044','3d383d','37333b','453e3e'] if steller else ['825c42','8e6b50','765137','957154']
    cuff = ['faf4e5','eae5df','fff7ea','f2eada'] if steller else ['936e52','a67c55','846143','ac895d']

    def blade(rows, color, thickness=.018, small=False):
        vane([(s*x,y,z,r) for x,y,z,r in rows], (0,1,0), color, thickness, 'cover' if small else 'vane')

    # 肩から手首への骨格。背中側の後縁には乗り手のひざが入る余白を残す。
    sweep([(s*.213,1.341,-.546,.219),(s*.524,1.35,-.52,.28),
           (s*.889,1.36,-.537,.292),(s*1.286,1.349,-.648,.286),(s*1.623,1.318,-.725,.186)],
           plum,12,.206,(0,0,1),field='down')
    # 次列風切は翼の後縁まで扇のように重ね、内側ほど短く。
    for i in range(13):
        u = i/12
        x = .334+1.155*u
        reach = .034+.596*u*u*(3-2*u)
        y = 1.255-.04*sin(pi*u)+.017*cos(i*.92)
        offset = .074+.195*u
        blade([(x,1.339,-.667,.044),(x+.032,1.301,-.352,.108),
               (x+offset*.76,y+.037,reach-.207,.102),
               (x+offset,y,reach-.036,.091),(x+offset+.026,y+.002,reach,.041)],
              tips[i%4],.022)
    # 大雨覆と中雨覆は羽軸をそろえない。翼の裏にも一列まわす。
    for row in range(3):
        for i in range(12):
            t = i/11
            x = .284+i*.104+row*.027
            trail = -.064+.416*t-.077*t*t
            z = trail - [-.008,.184,.045][row] + .024*sin(4*i+row)
            y = [1.376,1.441,1.244][row]-.022*t
            arch = .038 if row!=2 else -.035
            start = -.466-.098*t if row==2 else -.721-.11*t
            blade([(x,y+arch,start,.061),(x+.097,y+arch,-.358-.14*t,.093),
                   (x+.16,y-arch*.39,z-.074,.086),(x+.19,y-arch*.98,z,.027)],
                   arm[(i+row*3)%4] if row!=2 else tips[i%4],.023,True)
    # 白い前縁はオオワシだけ。肩の丸みを羽根の下まで続ける。
    sweep([(s*.233,1.374,-.622,.13),(s*.542,1.362,-.707,.183),
           (s*.936,1.359,-.775,.188),(s*1.322,1.344,-.855,.164),
           (s*1.612,1.34,-.873,.103)],cuff[1],12,.585,(0,0,1),field='down')
    for under in (False,True):
        for i in range(11):
            t = i/10
            x,z = .285+t*1.124,-.811-.21*t
            y = (1.163 if under else 1.529)-.012*t
            arch = .052 if under else -.053
            blade([(x,y+arch*2.337,z,.044),(x+.054,y,z+.218,.125),
                   (x+.123,y+arch*.19,z+.418,.091),
                   (x+.164,y+arch*.73,z+.524+.077*cos(5*i),.018)],cuff[(i*3)%4],.026,True)

    part('tip'+side,(s*1.547,1.346,-.582),'wing'+side)
    # 手首より外の長い初列風切。羽先だけを細く離し、根元は扇状に重ねる。
    reach = [3.014,3.296,3.479,3.568,3.521,3.377,3.206,2.947,2.645,2.348,2.112]
    ends = [-1.047,-.857,-.633,-.371,-.118,.098,.292,.437,.535,.592,.644]
    for i,(length,z) in enumerate(zip(reach,ends)):
        x = 1.459
        end = x+(length-x)*(1.035 if steller else .964)
        root = -.787+.073*i
        outer = i<6
        y = 1.273+.004*i
        up = .232*(1-i/11)**1.68
        blade([(x,1.307,root,.056),(x+(end-x)*.281,y-.019,root*.68+z*.32,.144),
               (x+(end-x)*.562,y-.028,root*.39+z*.61,.155),
               (x+(end-x)*.793,y+.027+up*.39,root*.154+z*.846,.086 if outer else .143),
               (end-.066,y+.052+up*.88,z,.049 if outer else .095),
               (end,y+.063+up,z+.017,.012 if outer else .049)],tips[(i+1)%4],.028)
    # 手根の上をおおう二列。手首の曲げ伸ばしでも隙間が生じない長さにする。
    for row in (0,1):
        for i in range(10):
            u = i/9
            z = -.862+.115*i-.016*row
            y = 1.351-.029*u+row*.062
            end = 2.429-.319*u-.322*row+.045*cos(i*2)
            blade([(1.354,y,z-.032,.055),(1.619,y+.031,z,.116),
                   (end-.137,y-.002,z+.196*u,.123),
                   (end,y-.043,z+.284*u,.038)],(tips if row==0 else arm)[(i+row)%4],.022,True)


def fold_wing(node, origin, pivot):
    """止まり姿の形状キー。初列を尾に沿って束ね、雨覆を肩に丸く巻き込む。"""
    side = 1 if origin.x>0 else -1
    pose = (Matrix.Rotation(-side*1.624,3,'Y') @ Matrix.Rotation(-side*.025,3,'Z') @
            Matrix.Rotation(1.268,3,'X') @ Matrix.Diagonal((.735,1,.489)))
    inverse = pose.inverted()
    node.shape_key_add(name='Spread')
    rest = node.shape_key_add(name='Perch')
    rest.value = 0
    for i,vert in enumerate(node.data.vertices):
        a,b,c = vert.co
        x,y,z = Vector((a,c,-b))+origin
        span = abs(x)
        hand = max(0,min(1,(span-1.42)/1.61))
        sweep = hand*hand*(3-2*hand)
        # 身体側の羽は胸の曲面に、先端は長軸に沿わせる。
        across = z+.675
        aft = -.748+.657*(span-.26)+(.916-.69*sweep)*across
        high = (1.428-.524*across)*(1-sweep)+(1.14-.229*z)*sweep
        high -= .054*min(1,span)
        out = .471+.041*sin(span*2.45)-.148*max(0,aft)**1.73
        out -= .245*(high-1.159)**2+.094*exp(-((span-.22)/.221)**2)
        out += (1.346-y)*(.83-.35*sweep)
        dest = Vector((side*out,high,aft))
        rest.data[i].co = point(inverse @ (dest-pivot)+pivot-origin)


def eagle(steller):
    plum = '39373a' if steller else '73533e'
    belly = '433b39' if steller else '855d42'
    cap = '383031' if steller else 'b19772'
    gold = 'f8a52b' if steller else 'eebc4b'
    part('body',(0,1,0),None)
    hide = loft([(-1.052,1.268,.129,.16),(-.858,1.181,.376,.419),(-.522,1.151,.458,.522),
          (-.146,1.136,.439,.495),(.269,1.177,.412,.442),(.58,1.181,.361,.408),
          (.834,1.207,.327,.314),(1.061,1.202,.255,.206),(1.312,1.18,.16,.109),
          (1.463,1.169,.046,.042)],
          ('eagle',plum,belly),24,3,field='down')
    for i in range(-3,4):
        j = abs(i)
        vane([(i*.051,1.445,.764,.059),(i*.068,1.417-.014*j,.988,.082),
              (i*.07,1.317-.006*j,1.302-.039*j,.076),(i*.074,1.205,1.533-.077*j,.022)],
             (0,1,0),plum,.018,'cover')
    part('tail',(0,1.178,.926))
    for i in range(-5,6):
        j = abs(i)
        length = (2.346-.092*j) if steller else (1.992-.023*j)
        vane([(i*.024,1.19,.905,.058),(i*.054,1.169,1.238,.104),
              (i*.092,1.166-.01*j,length-.239,.102),(i*.099,1.154-.013*j,length-.052,.083),
              (i*.102,1.142-.013*j,length,.036)],(0,1,0),
             ['fffced','efe9df','f5f2e7'][j%3],.024)
    part('neck',(0,1.365,-.736))
    neck = loft([(.96,-.692,.141,.162),(1.214,-.827,.339,.359),(1.418,-.894,.357,.383),
          (1.612,-.982,.305,.328),(1.804,-1.052,.196,.23)],cap,20,3,True,field='down',
          tone=lambda t,a: (.99+.036*t) if steller else (.692+.35*t))
    neck_feathers(neck,steller)
    part('head',(0,1.67,-1.104),'neck')
    head = loft([(-1.481,1.731,.11,.116),(-1.387,1.764,.242,.213),
                 (-1.209,1.761,.29,.263),(-1.009,1.75,.262,.235),(-.827,1.702,.121,.12)],
                cap,24,3,field='short')
    if steller:
        loft([(-1.464,1.887,.054,.025),(-1.391,1.933,.123,.051),
              (-1.33,1.968,.106,.037),(-1.24,1.999,.047,.018)],'e8dcc4',14,2)
    # 上嘴は先端を内側に曲げ、下嘴の前にかぶせる。
    L = .392 if steller else .327
    R = .164 if steller else .115
    sweep([(0,1.743,-1.31,R*.89),(0,1.745,-1.469,R),
           (0,1.738,-1.353-L*.774,R*.697),(0,1.69,-1.353-L*.978,R*.417),
           (0,1.61,-1.353-L,.033),(0,1.566,-1.307-L,.004)],gold,14,.858,steps=3)
    sweep([(0,1.646,-1.328,R*.877),(0,1.635,-1.478,R*.77),(0,1.632,-1.33-.85*L,.049)],
          'dd8823' if steller else 'd69a32',12,.687)
    for s in (-1,1):
        disk((s*R*.925,1.765,-1.504),(s,.18,-.27),.032,.015,
             [(1.16,-.009,'cd8c2a'),(1,.005,'a8712e'),(.68,.005,'6c4830'),(.21,.004,'60402b')],10)
        sweep([(s*.189,1.682,-1.344,.006),(s*R*.953,1.67,-1.465,.011),
               (s*R*.719,1.655,-1.33-L*.757,.008),(s*R*.336,1.64,-1.353-L*.838,.003)],
              '623e29',7)
        eye(s,head,1.805,-1.366,.051,'dfae59','785538' if steller else 'd1b78f',.695,1.083)
        sweep([(s*.115,1.845,-1.42,.013),(s*.206,1.862,-1.377,.027),(s*.269,1.879,-1.203,.007)],
              '4d403a' if steller else 'cfad76',8,field='short')

    for s in (-1,1):
        side = 'L' if s<0 else 'R'
        part('talon'+side,(s*.178,.958,.09))
        sweep([(s*.145,1.053,.093,.127),(s*.205,.761,.127,.161),(s*.231,.452,.141,.087)],
              ivory if steller else belly,12,1.26,field='down')
        part('ankle'+side,(s*.23,.511,.135),'talon'+side)
        sweep([(s*.232,.53,.128,.061),(s*.239,.291,.059,.053),(s*.245,.108,-.03,.068)],gold,10)
        for i in range(-1,3):
            x = s*.245+.113*(i if i<2 else 0)
            z = -.26+.059*abs(i) if i<2 else .182
            sweep([(s*.245,.12,-.031,.051),(x,.075,z*.65,.042),(x,.053,z,.031)],gold,8)
            sweep([(x,.058,z*.856,.026),(x,.054,z,.034),(x,.006,z*1.218,.006)],ink,7)
        wings(s,side,steller,plum)

    saddle_pad('oowashi' if steller else 'ojiro',hide)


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
    for name,(origin,parent,verts,faces,colors,coords) in parts.items():
        mesh = bpy.data.meshes.new(kind+'_'+name)
        mesh.from_pydata(verts,[],faces)
        mesh.update()
        mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
        uv = mesh.uv_layers.new(name='Grain')
        attr = mesh.color_attributes.new(name='Fur',type='BYTE_COLOR',domain='CORNER')
        mesh.color_attributes.active_color_index = 0
        mesh.color_attributes.render_color_index = 0
        i = 0
        for face in faces:
            base = next(colors[v][0] for v in face if colors[v][0])
            for v in face:
                tone,shade = colors[v]
                uv.uv[i].vector = coords[v]
                attr.data[i].color_srgb = tuple(min(1,c*shade) for c in palette[tone or base])+(1,)
                i += 1
        mesh.materials.append(mat)
        node = bpy.data.objects.new(kind+'_'+name,mesh)
        if name.startswith(('wing','tip')):
            fold_wing(node,origin,parts['wing'+name[-1]][0])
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
    # バックグラウンドの新規ファイルだけで作業し、ほかの制作データを混ぜない。
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = '散歩の相棒｜毛並みと翼 第3稿'
    return scene


def grain_materials(scene, source):
    """制作原本でもゲームと同じ毛並みを表示する。配信用には全種で画像を外部共有する。"""
    image = bpy.data.images.load(str(source), check_existing=False)
    image.colorspace_settings.name = 'Non-Color'
    image.pack()
    for mat in {obj.active_material for obj in scene.objects if obj.active_material}:
        nt = mat.node_tree
        color = next(n for n in nt.nodes if n.type=='VERTEX_COLOR')
        shader = next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
        source = nt.nodes.new('ShaderNodeTexImage')
        source.image = image
        gain = nt.nodes.new('ShaderNodeMath')
        gain.operation = 'MULTIPLY'
        gain.inputs[1].default_value = 255/200
        mix = nt.nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        nt.links.new(source.outputs[0],gain.inputs[0])
        nt.links.new(color.outputs[0],mix.inputs[1])
        nt.links.new(gain.outputs[0],mix.inputs[2])
        nt.links.new(mix.outputs[0],shader.inputs[0])
        color.location=(-492,354)
        source.location=(-805,112)
        gain.location=(-461,90)
        mix.location=(-242,245)


def save_studio(scene, path):
    """配信用の姿勢は変えず、原本を開いたときに全員を見渡せるように並べる。"""
    for i,kind in enumerate(kinds):
        body = scene.objects[kind+'_body']
        body.location += Vector(([5.15,1.7,-1.7,-5.15,3.85,-3.85][i],-2.9 if i>3 else 0,3.27 if i>3 else 0))
        body.rotation_euler.z = [.94,.91,-.91,-.91,.48,-.48][i]
        pad = scene.objects[kind+'_pad']
        pad.hide_set(True)
        pad.hide_render = True
        if i < 4:
            continue
        # 空中では尾に沿って脚を引く。配信後の滑空時と同じ姿勢。
        def segment(name):
            return scene.objects[kind+'_'+name]
        segment('neck').rotation_euler.x = -.441
        segment('head').rotation_euler.x = .114
        segment('tail').scale.x = 1.193
        for s, side in [(-1,'L'), (1,'R')]:
            segment('wing'+side).rotation_euler.y = -s*.103
            segment('tip'+side).rotation_euler = (0,-s*.097,-s*.046)
            segment('talon'+side).location.z = -.042
            segment('talon'+side).rotation_euler = (-1.27,-s*.091,0)
            segment('ankle'+side).rotation_euler.x = -.533
    studio = bpy.data.collections.new('撮影用')
    scene.collection.children.link(studio)
    focus = Vector((0,0,2.93))

    def aim(data, pos):
        obj = bpy.data.objects.new(data.name, data)
        studio.objects.link(obj)
        obj.location = pos
        obj.rotation_euler = (focus-obj.location).to_track_quat('-Z','Y').to_euler()
        return obj

    scene.camera = aim(bpy.data.cameras.new('相棒の集合写真'),(0,23,8.8))
    scene.camera.data.type = 'ORTHO'
    scene.camera.data.ortho_scale = 16.1
    scene.world = bpy.data.worlds.new('やわらかな光')
    scene.world.color = (.69,.72,.70)
    for name,pos,power in [('窓辺',(6,6,11),1550),('背中の光',(-4,-6,9),1050)]:
        light = aim(bpy.data.lights.new(name,'AREA'),pos)
        light.data.energy, light.data.size = power, 7
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = 1920,960
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.shading.type = 'MATERIAL'
            view.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
            view.region_3d.view_location = focus
            view.region_3d.view_distance = 12.2
            view.region_3d.view_perspective = 'ORTHO'
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)


if __name__ == '__main__' and bpy.app.background:
    root = Path(__file__).resolve().parents[2]
    dest = root/'assets'/'models'/'companions'
    source = root/'model-src'/'companions-v3'
    for folder in (dest,source):
        folder.mkdir(parents=True,exist_ok=True)
    fibres.write(dest/'fibres.png')
    scene = studio()
    for i,kind in enumerate(kinds):
        nodes = place(scene,kind,(0,0,0))
        bpy.context.view_layer.update()
        for obj in nodes.values():
            obj.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(dest/(kind+'.glb')), use_selection=True, use_active_scene=True,
            export_animations=False, export_extras=True, export_materials='EXPORT', export_vertex_color='ACTIVE',
            export_all_vertex_colors=True, export_texcoords=True,
            export_active_vertex_color_when_no_material=True, export_yup=True)
        pack_colors(dest/(kind+'.glb'))
        for obj in nodes.values():
            obj.select_set(False)
    grain_materials(scene,dest/'fibres.png')
    save_studio(scene,source/'companions.blend')
