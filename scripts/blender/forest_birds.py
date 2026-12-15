"""野鳥4種の立体図。ゲーム用に羽の模様を頂点色で描く。
--background --factory-startup --python の後に、このファイルのパスを指定する。
-- --plates を末尾に付けると原本と見本も保存する。
"""
from pathlib import Path
from functools import lru_cache
from math import sin, cos, pi, sqrt
from random import Random
import sys
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / "assets/models/wildlife"
DESK = ROOT / "model-src/forest-birds"
TAU = pi * 2
SIDES = (-1, 1)
INK = '181829'
MILK = 'fff9ea'
scene = bpy.data.scenes.new('北の野鳥')
bpy.context.window.scene = scene
mat = bpy.data.materials.new('羽毛')
nodes = mat.node_tree.nodes
bs = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
vc = nodes.new('ShaderNodeVertexColor')
vc.layer_name = 'Ink'
mat.node_tree.links.new(vc.outputs[0], bs.inputs[0])
bs.inputs['Roughness'].default_value = .86
bs.inputs['Specular IOR Level'].default_value = .12


@lru_cache(None)
def rgb(col):
    if isinstance(col, str):
        return tuple(int(col[i:i+2], 16)/255 for i in (0, 2, 4))
    return col


def sat(t):
    return min(1, max(0, t))


def mix(a, b, t):
    return tuple(i + (j-i)*sat(t) for i, j in zip(rgb(a), rgb(b)))


def shade(c, k):
    return tuple(sat(v*k) for v in rgb(c))


def sample(rows, t):
    if t <= rows[0][0]:
        return rows[0][1:]
    for j in range(1, len(rows)):
        a, b = rows[j-1:j+1]
        if t <= b[0]:
            h = b[0]-a[0]
            u = (t-a[0])/h
            p, q = rows[max(j-2, 0)], rows[min(j+1, len(rows)-1)]
            return tuple(x+(y-x)*u*u*(3-2*u) + h*u*(1-u)*(
                (1-u)*(y-pre)/(b[0]-p[0]) - u*(post-x)/(q[0]-a[0]))
                for x, y, pre, post in zip(a[1:], b[1:], p[1:], q[1:]))
    return rows[-1][1:]


# 右、前、上。書き出した姿勢の正面は -Z、上は Y。
def start(name, scale):
    global bird, size, rng
    bird = bpy.data.objects.new(name, None)
    scene.collection.objects.link(bird)
    bird.empty_display_size = .01
    size = scale
    rng = Random(775)


def begin(name, origin=(0, 0, 0)):
    global part, pivot, vertices, faces, colors
    part = bird.name + '.' + name
    pivot = Vector(origin)
    vertices, faces, colors = [], [], []


def vertex(p, color):
    vertices.append((Vector(p)-pivot)*size)
    colors.append(rgb(color))
    return len(vertices)-1


def bridge(a, b):
    for j in range(max(len(a), len(b))):
        face = tuple(dict.fromkeys((a[j%len(a)], a[(j+1)%len(a)], b[(j+1)%len(b)], b[j%len(b)])))
        if len(face) > 2:
            faces.append(face)


def finish():
    mesh = bpy.data.meshes.new(part)
    mesh.from_pydata(vertices, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    # 胸の斑は薄い片面。外側へ法線をそろえる。
    bm.normal_update()
    if part.endswith('.Body') and bird.name != 'kamome':
        for f in bm.faces:
            if any(e.is_boundary for e in f.edges) and f.normal.y < 0:
                f.normal_flip()
    bm.to_mesh(mesh)
    bm.free()
    for face in mesh.polygons:
        face.use_smooth = True
    colorset = mesh.color_attributes.new(name='Ink', type='BYTE_COLOR', domain='POINT')
    for v, c in zip(colorset.data, colors):
        v.color_srgb = (*c, 1.)
    mesh.materials.append(mat)
    node = bpy.data.objects.new(part, mesh)
    scene.collection.objects.link(node)
    node.parent = bird
    node.location = pivot*size


def shell(m, n, point):
    for i in range(m+1):
        row = [vertex(*point(i/m, j*TAU/n)) for j in range(n if 0 < i < m else 1)]
        if i:
            bridge(prev, row)
        prev = row


def ell(p, r, c, n=10, m=6):
    def point(t, a):
        x, y, z = cos(a)*sin(t*pi), sin(a)*sin(t*pi), cos(t*pi)
        return (p[0]+r[0]*x, p[1]+r[1]*y, p[2]+r[2]*z), c(x, y, z) if callable(c) else c
    shell(m, n, point)


def loft(rows, col, axis=2, n=26, m=20):
    def point(t, a):
        h = rows[0][0]+(.5-.5*cos(pi*t))*(rows[-1][0]-rows[0][0])
        cen, w, r = sample(rows, h)
        x, y = cos(a), sin(a)
        p = (x*w, cen+y*r, h) if axis == 2 else (x*w, h, cen+y*r)
        return p, col(*p, x, y) if callable(col) else col
    shell(m, n, point)


def twig(points, c, n=6):
    prev = []
    pts = [Vector(p[:3]) for p in points]
    for i, (v, p) in enumerate(zip(pts, points)):
        axis = (pts[min(len(pts)-1, i+1)]-pts[max(0, i-1)]).normalized()
        u = axis.orthogonal().normalized() if i == 0 else w.cross(axis).normalized()
        w = axis.cross(u)
        col = p[4] if len(p)>4 else c
        now = [vertex(v+p[3]*(u*cos(j*TAU/n)+w*sin(j*TAU/n)), col) for j in range(n if p[3] else 1)]
        if prev:
            bridge(prev, now)
        elif len(now)>1:
            faces.append(tuple(now))
        prev = now
    if len(now)>1:
        faces.append(tuple(now))


def eye(p, out, r, iris, pupil, rim):
    loc = Vector(p)
    normal = Vector(out).normalized()
    up = Vector((0, 0, 1))
    side = up.cross(normal)
    rings = [(1.12, -.14, rim), (1.08, .11, rim), (.99, .21, INK),
             (.935, .29, iris), (pupil+.05, .41, iris), (pupil, .43, INK), (.38, .55, '100e19'), (0, .6, '13111c')]
    for i, (rad, depth, col) in enumerate(rings):
        now = []
        for j in range(20 if rad else 1):
            a = TAU*j/20
            now.append(vertex(loc+r*(normal*depth+rad*(side*cos(a)+up*sin(a))), shade(col, 1-.23*sin(a))))
        if i:
            bridge(prev, now)
        prev = now
    for x, z, rr in [(-.24, .29, .197), (.32, -.32, .073)]:
        ell(loc+r*(side*x+up*z+normal*.55), (r*rr,)*3, MILK, 8, 5)


# 羽軸方向は奥行き、羽弁は扁平なレンズ形。先端の帯、羽縁を別々に着色する。
def feather(base, tip, width, thick, cross, color, n=7, m=7):
    start, end = Vector(base), Vector(tip)
    axis = (end-start).normalized()
    normal = axis.cross(Vector(cross)).normalized()
    across = normal.cross(axis)
    def point(t, a):
        profile = sin(t*pi)**.52 * (.84+.24*t)
        u, v = profile*cos(a), profile*sin(a)
        p = start.lerp(end, t)+width*u*across+thick*v*normal
        return p, color(t, u, v) if callable(color) else color
    shell(m, n, point)


def feet(owl=False, large=False):
    if owl:
        begin('Feet', (0, 0, .18))
    leg, toe = ('aea394', '837974') if large else ('e5daca', 'bcb2a3')
    for s in SIDES:
        x = s*(.106 if owl else .078)
        if owl:
            twig([(x, -.032, .226, .046), (x, -.022, .103, .059), (x, .019, .061, .052),
                  (x, .022, .04, .04), (x, .024, .023, 0)], leg, 10)
        else:
            toe = '816353'
            begin('LegL' if s<0 else 'LegR', (x, -.031, .34))
            twig([(x, -.031, .34, .024), (x, -.07, .163, .02), (x, .043, .035, .016)], toe, 7)
        for j in (-1, 0, 1, 2):
            dr = -1 if j==2 else 1
            x2 = x+(j*.058 if j!=2 else s*.012)
            y = .021+dr*(.115 if (j==0 or j==2) else .09)
            w = .022 if owl else .012
            twig([(x, .02, .04, w), ((x+x2)/2, (.021+y)/2, w*1.43, w),
                  (x2, y, w, w*.86)], toe)
            twig([(x2, y, w, w*.77), (x2, y+dr*w*1.18, w*.85, .42*w),
                  (x2, y+dr*w*1.59, 0, 0)], '332e34')
        if not owl:
            finish()
    if owl:
        finish()


def markings(rows, counts, dark, thrush=False):
    # 胸の輪郭に沿わせた縦斑。ツグミは白い羽縁を残した三日月。
    for k, (h, count) in enumerate(counts):
        for j in range(count):
            a = ((j+.5+.26*(k%2))/count-.5)*2.82
            z = h+rng.uniform(-.014, .014)
            length = rng.uniform(.024, .031) if thrush else rng.uniform(.025, .061)
            w = rng.uniform(.065, .096) if thrush else rng.uniform(.017, .043)
            def tip(v, b):
                y, rx, ry = sample(rows, v)
                return (sin(b)*(rx+.004), y+cos(b)*(ry+.004), v)
            col = mix(dark, 'cdbca8', .18+rng.random()*.43)
            if not thrush:
                stripe = [(0, -1), (-.79, -.1), (.08, 1), (1, .2)]
            else:
                if k < 3 and abs(a)<.42:
                    continue
                stripe = [(0, -1), (-.9, -.3), (-1, .85), (0, .47), (1, .85), (.9, -.3)]
            points = [vertex(tip(z+dz*length, a+dx*w+.061*dz*sin(a)), col) for dx, dz in stripe]
            mid = vertex(tip(z, a), col)
            for i in range(len(points)):
                faces.append((mid, points[i], points[(i+1)%len(points)]))


def closed_wing(s, big, thrush=False):
    if thrush:
        base, tip = (.173,.078,.722), (.116,-.64,.39)
        radius, thickness = .174,.075
        feather_color, upper = '4b403c', '7e5f45'
    else:
        base, tip = (.213,.042,.628), (.163,-.359,-.02)
        radius, thickness = .185,.092
        feather_color, upper = ('534337', '786358') if big else ('71645c', 'a89e91')
    begin('WingL' if s<0 else 'WingR', (s*base[0], base[1], base[2]))
    axis = Vector(tip)-Vector(base)
    cross = Vector((0, -axis.z, axis.y)).normalized()
    def point(t, u, depth=0):
        p = Vector(base)+t*axis+u*radius*cross
        return (s*(p.x+depth), p.y, p.z)
    for i in range(8):
        a = i/7
        def bars(t, x, y):
            color = feather_color
            if not thrush and t>.18 and (t*5.2+.04*i)%1 < .22:
                color = 'cebaa2' if big else 'eadac4'
            rim = 'c9a477' if thrush else 'b4a293'
            return mix(color, rim, (abs(x)-.7)*2)
        feather(point(.12,.5-a), point(1.01-.245*a*a,.21-a*1.12,.013*a),
                radius*.185, .015, cross, bars, 6, 14 if not thrush else 7)
    # 翼の下面を胸から風切羽の根元まで続け、羽縁を重ねる。
    def cover(t, a):
        w=sin(pi*t)**.42 if t not in (0,1) else 0
        u=cos(a)*w
        v=sin(a)*w
        raised = .91-.58*sat((t-.48)*3.5) if v>0 else .91
        p=point(-.081+.844*t, u*(.94-.21*t)-.14*t, v*thickness*raised)
        c=mix('51483e','b96736',(t-.29)*3.8) if thrush else upper
        if v < .08:
            down = ('e2c9ab' if big else 'ece2cd') if not thrush else 'd68b53'
            c=mix(down, feather_color, t*.57 + .32*cos(27*t-2*u)**3 + .21*cos(u*25)**2)
        if v>=0 and t>.49:
            c=mix(c, feather_color, sat((t-.49)*3.1))
            c=shade(c, .95+.12*cos(28*u))
        c=mix(c, feather_color, sat((t-.72)*4))
        return p,shade(c,1.04-.11*t+.12*u)
    shell(17,18,cover)
    for row in range(4):
        count = [6, 7, 6, 5][row]
        for j in range(count):
            u = (j-(count-1)/2)*.252
            t = .035+.124*row-.055*u
            h = thickness*sqrt(max(.12, 1-u*u-((t-.224)/.44)**2))
            outer = h+.012
            def covert(t, x, y):
                if thrush and row>=2:
                    ink, light = 'ae5a2f', 'e6ad74'
                else:
                    ink, light = ('4b382e','c4a987') if big else ('51443f','e4dbca')
                return mix(ink, light, .12+.76*(t**5+abs(x)**3)+.29*sin(9*t+j))
            feather(point(t-.081,u,outer*.7),point(t+rng.uniform(.147,.175),u,outer*.88),
                    radius*.169, .017, cross, covert, 6, 5)
    finish()


def fan(big, thrush=False):
    begin('Tail',(0,-.32,.31))
    for i in range(-3,4):
        u = i/3
        def colors(t,x,y):
            if thrush:
                return mix('392f2d','966442',abs(x)**3*.66)
            return ('cfc2a9' if big else 'f2e8d6') if t>.48 and (t*7)%1<.36 else ('51413c' if big else '827468')
        a, b = ((.08*u,-.36,.43),(.105*u,-1.002+.06*u*u,.274+.024*abs(u))) if thrush else (
            (.064*u,-.188,.318),(.124*u,-.356+.024*abs(u),-.152+.052*u*u))
        feather(a,b,.043,.011,(1,0,0),colors,6,6 if thrush else 14)
    finish()


def owl(large):
    start('shimafukuro' if large else 'ezofukuro', .588 if large else .433)
    dark, back, chest, light = ('423332','786557','c6ac88','ead6b9') if large else ('534643','928478','eee7d9','fff7e7')
    rows = [(.084,-.045,0,0),(.135,-.053,.161,.155),(.251,-.036,.249,.215),
            (.44,-.02,.283,.259),(.599,.001,.266,.223),(.692,.015,.216,.187),(.774,.03,0,0)]
    begin('Body')
    def body(x,y,z,u,v):
        c = mix(back, chest, (v+.12)*1.52)
        c = mix(c, light, sat(1-z*1.31))
        if large:
            c = mix(c, MILK, (z-.52)*17-(x/.149)**2-5*sat(-v*2))
        return shade(c, .96+.092*cos(u*48+.44*cos(z*63))+.067*sin(z*72+u*8))
    loft(rows, body, n=38, m=28)
    markings(rows,[(.185,8),(.253,10),(.328,12),(.411,15),(.495,14),(.571,13)],dark)
    finish()
    fan(large)
    for s in SIDES:
        closed_wing(s,large)
    begin('Head', (0,.021,.72))
    def crown(x,y,z,u,v):
        c = mix(back,light, .36+.36*sin(u*24+z*4)**4 + .135*cos(38*x+z*41))
        return shade(c, .899+.122*cos(171*x+17*y))
    loft([(.572,.066,0,0),(.615,.064,.174,.143),(.707,.061,.238,.212),
          (.817,.05,.252,.216),(.903,.037,.233,.19),(.969,.029,.162,.136),
          (1,.019,0,0)],crown,n=44,m=21)
    # 頭頂から後頭に続く暗色の細い軸斑。
    for i in range(15):
        u=i/14-.5
        x=.405*u
        z=.987-.10*(2*u)**2
        feather((x*.79,.115,z-.006),(x,.025,z+.006),rng.uniform(.008,.014),.007,(1,0,0),dark,5,4)
    # 顔盤。縁の幅、目から放射状に伸びる斑、鼻梁から後頭に続く筋。
    for s in SIDES:
        for i, r in enumerate([0,.31,.58,.79,.9,.965,1,1.06]):
            now=[]
            for j in range(36 if i else 1):
                a=TAU*j/36
                x=.088+r*(.123 if large else .137)*cos(a)
                z=.801+r*(.157 if large else .179)*sin(a)+.021*r*cos(a)
                x=max(-.001, x)
                y=.072+.219*sqrt(max(.03,1-(x/.258)**2-((z-.785)/.208)**2))
                y+=.017*(1-r*r) - .02*sat((r-.934)*6.8)
                line=.045*sin(a*16)+.058*cos(a*11+r*2.9)
                col = mix(back if large else '988982', light, .57+.22*r)
                if large:
                    col=mix(col,back, .79*r)
                elif i>4:
                    col=['938373',dark,'efe8d9'][i-5]
                if x<.015 and z>.833:
                    col=back if large else 'b1a291'
                if z>.82 and x>.03:
                    col=shade(col,.84 if large else .942)
                now.append(vertex((s*x,y,z),shade(col,1+line)))
            if i:
                bridge(prev,now)
            prev=now
        eye((s*.089,.284,.799),(s*.21,1,0),.045 if large else .041,
            'f7c93b' if large else '473631', .5 if large else .805, dark)
        if large:
            for j in range(8):
                tip = (s*(.304-.015*j),rng.uniform(-.06,.076),.996+.069*sin(j*.57)+rng.uniform(-.014,.008))
                feather((s*(.115-.003*j),.114-.018*j,.897),tip,
                        .033,.019,(0,.6,.8),lambda t,x,y:mix('b09c86',dark,.42*t+.32*cos(x*3)),6,5)
            feather((s*.023,.303,.832),(s*.204,.184,.928),.019,.014,(0,0,1),'77614d')
        else:
            feather((s*.014,.302,.842),(s*.135,.194,.922),.021,.013,(0,0,1),'d7c5ad')
    beak='756b5d' if large else 'f5b23c'
    twig([(0,.27,.754,.029),(0,.325,.744,.032),(0,.341,.711,.02),(0,.349,.681,.01,'2a2428' if large else 'c57927'),
          (0,.345,.667,0)],beak,11)
    finish()
    feet(True, large)


def thrush():
    start('tsugumi',.147)
    begin('Body')
    rows=[(.196,-.091,0,0),(.27,-.137,.176,.253),(.4,-.131,.239,.411),
          (.519,-.013,.257,.358),(.649,.085,.223,.247),(.803,.137,.142,.144),
          (.893,.143,0,0)]
    def body(x,y,z,u,v):
        c=mix('695348','ece1cf',sat(v*1.71+.69))
        return shade(c,1+.058*cos(z*64+u*7))
    loft(rows, body,n=32,m=20)
    markings(rows,[(.319,6),(.381,10),(.456,11),(.536,12),(.607,11),(.675,9),(.739,8)],'302829',thrush=True)
    finish()
    for s in SIDES:
        closed_wing(s,False,True)
    fan(False,True)
    begin('Head',(0,.152,.765))
    def hood(x,y,z):
        line=z-.128*(1-y)
        if y<-.62:return mix("544537","8c795f",.5+.5*cos(x*33))
        if line>.3:return shade('514335',.98+.11*cos(37*x))
        if line>.094:return 'fbedd5'
        if line>-.467+.393*sat(y*1.5) and y>-.64:return '382d27'
        return mix('685345','f5eddb',y*2+.87)
    ell((0,.193,.855),(.188,.22,.196),hood,35,35)
    for s in SIDES:
        eye((s*.153,.314,.871),(s*.87,.52,0),.039,'704427',.808,'5f4432')
    for i, (h,c) in enumerate([(.842,'df9c37'),(.861,'392f2e')]):
        loft([(.337,h,0,0),(.39,h,.05,.022),(.484,h+.006,.029,.015),(.607,h+.018-i*.016,0,0)],
             lambda x,y,z,u,v:mix(c,INK,(y-.461)*9),axis=1,n=10,m=8)
    finish()
    feet()


def gull():
    start('kamome',1)
    begin('Body')
    def body(x,y,z,u,v):
        return mix('fffdf4','3c414d',12*(v-.24)-13*max(0,y-.052)-25*max(0,-.095-y))
    loft([(-.201,.017,0,0),(-.133,.014,.048,.048),(-.009,.012,.08,.092),
          (.104,.019,.071,.077),(.174,.042,.044,.045),(.252,.064,.033,.034),
          (.263,.068,0,0)],body,axis=1,n=36,m=28)
    finish()
    begin('Head',(0,.202,.048))
    ell((0,.215,.07),(.053,.077,.055),'fffcf3',22,14)
    for s in SIDES:
        eye((s*.046,.244,.081),(s,.3,0),.0085,'ebdca7',.566,'ba4a29')
    loft([(.255,.068,0,0),(.278,.061,.016,.014),(.323,.057,.011,.012),
          (.34,.056,.009,.015),(.357,.051,0,0)],
         lambda x,y,z,u,v:'ca4224' if .329<y<.35 and v<-.1 else 'e6ab33',axis=1,n=14,m=18)
    finish()
    begin('Feet')
    for s in SIDES:
        twig([(s*.033,-.061,-.047,.01),(s*.032,-.134,-.063,.007),
              (s*.028,-.20,-.057,.006)],'c6837e')
        feather((s*.033,-.173,-.057),(s*.022,-.233,-.049),.015,.006,(1,0,0),'ce827d')
    finish()
    begin('Tail',(0,-.142,.012))
    for j in range(-5,6):
        feather((j*.007,-.117,.014),(j*.015,-.27+.026*(j/5)**2,.019-.0009*abs(j)),
                .018,.004,(1,0,0),lambda t,x,y:mix('fffcf7','b5bac2',abs(x)**3*.4))
    finish()
    # 内翼の後縁を白く、初列風切は黒い先に白斑と内側に数珠模様。
    for s in SIDES:
        begin('WingL' if s<0 else 'WingR',(s*.051,.048,.021))
        rows=[(.026,.015,.074,.024,.023),(.119,-.002,.123,.026,.052),
              (.285,.007,.123,.025,.089),(.401,.037,.115,.016,.088),
              (.522,-.004,.086,.012,.078),(.62,-.09,.042,.008,.041),
              (.66,-.126,.001,.002,.016)]
        def point(t,a):
            x=.026+t*.634
            y,w,h,z=sample(rows,x)
            dark = '3f464c' if sin(a)>0 else 'fffdfa'
            edge = '5d6067' if sin(a)>0 else 'a1a3aa'
            c=mix(dark, edge, sat((-cos(a)-.33)*3.3))
            c=mix(c, '222330', sat((x-.534)*22))
            if x>.535 and cos(a)<.21:
                c=mix(c, 'fef9f4', sat(1.17-abs(.592-x+.026*cos(a))*39))
            return (s*x,y+w*cos(a),z+h*sin(a)), c
        shell(27,16,point)
        for j in range(18):
            a=j/17
            x=.061+.401*a
            y,w,h,z=sample(rows,x)
            def secondary(t,u,v):
                if t>.81:return 'fffdfa'
                return mix('5c6066' if s*v<0 else 'adb0b4','9c9da0',abs(u)**5*.51)
            feather((s*x,y+.17*w,z),(s*(x+.049),y-w-.052+.033*a,z-.003),
                    .022,.013,(1,0,0),secondary,6,8)
        for j in range(10):
            a=j/9
            x=.354+.099*a
            y,w,h,z=sample(rows,x)
            def primary(t,u,v):
                k=t+.09*a
                c='232530' if k>.56 else '636872'
                if t>.899 or (j>=8 and t>.813) or (.58<k<.69 and abs(u)<.61 and j>1):
                    c='fffcf4'
                return mix(c,'adb3ba',abs(u)**5*.37)
            feather((s*x,y+.434*w,z+.007),(s*(.509+.166*a),-.117-.037*a,z-.044*a-.014),
                    .023,.012,(1,.86*s,0),primary,7,15)
        finish()


def publish():
    bpy.context.view_layer.update()
    for o in [bird,*bird.children]:
        o.select_set(True)
    path=DEST/(bird.name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,use_active_scene=True,
        export_animations=False,export_vertex_color='ACTIVE',export_materials='EXPORT',export_yup=True)
    for o in [bird,*bird.children]:
        o.select_set(False)
    count=sum(len(x.data.loop_triangles) for x in bird.children)
    print(bird.name,count,'triangles')
    return bird


def plates(models):
    DESK.mkdir(parents=True,exist_ok=True)
    scene.world=bpy.data.worlds.new('野帳')
    bg=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs[0].default_value=(.79,.83,.72,1)
    bg.inputs[1].default_value=.87
    scene.view_settings.view_transform='Standard'
    for loc, power in [((-3,4,6),440),((3,-3,4),183)]:
        lamp=bpy.data.lights.new('天窓','AREA')
        lamp.energy=power
        lamp.size=4
        o=bpy.data.objects.new('天窓',lamp)
        scene.collection.objects.link(o)
        o.location=loc
        o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    camera=bpy.data.cameras.new('図版')
    camera.type='ORTHO'
    camera.ortho_scale=6
    c=bpy.data.objects.new('図版',camera)
    c.location=(0,12,1.2)
    c.rotation_euler=(-c.location).to_track_quat('-Z','Y').to_euler()
    scene.collection.objects.link(c)
    scene.camera=c
    scene.render.engine='CYCLES'
    scene.cycles.samples=3
    scene.cycles.max_bounces=2
    scene.cycles.use_denoising=True
    scene.render.resolution_x=1450
    scene.render.resolution_y=1390
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    for i,model in enumerate(models):
        for j, angle in enumerate([0,1.065,2.629]):
            clone=model
            if j:
                clone=model.copy()
                scene.collection.objects.link(clone)
                for ob in model.children:
                    child=ob.copy()
                    scene.collection.objects.link(child)
                    child.parent=clone
            if i==3:
                clone.rotation_euler=([1.571,0,.2],[-1.571,0,-.18],[.5,.28,1])[j]
                clone.scale=(1.32,)*3
                clone.location=(2-j*2,0,-2.15)
            else:
                clone.scale=((2.6,1.93,7.19)[i],)*3
                clone.rotation_euler.z=angle
                clone.location=(2-j*2,0,1.61-i*1.43)
    bpy.data.libraries.write(str(DESK/'forest-birds.blend'),{scene},compress=True)
    scene.render.filepath=str(DESK/'plate.png')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__' and bpy.app.background:
    DEST.mkdir(exist_ok=True,parents=True)
    bpy.ops.object.select_all(action='DESELECT')
    models=[]
    for draw in [lambda:owl(False),lambda:owl(True),thrush,gull]:
        draw()
        models.append(publish())
    if '--plates' in sys.argv:
        plates(models)
