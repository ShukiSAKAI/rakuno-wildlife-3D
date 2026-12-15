"""北海道の散歩道で出会う中型の哺乳類3種。専用のバックグラウンドで実行する。
寸法は cm。正面 -Z、上 Y。顔の斑や尾の帯は曲面上の頂点に直接描く。
"""
from math import pi, sin, cos, exp
from functools import lru_cache
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets' / 'models' / 'wildlife'
STUDIO = ROOT / 'model-src' / 'woodland-mammals'
SPECIES = ('fox', 'tanuki', 'araiguma')
INK = '25222b'
CREAM = 'fff2d8'
TAU = 2*pi


@lru_cache(None)
def pigment(code):
    return Vector(((int(code[i:i+2], 16)/255 + .055)/1.055)**2.4 for i in (0,2,4))


def rgb(c):
    return pigment(c) if isinstance(c, str) else c


def blend(a, b, k):
    return rgb(a).lerp(rgb(b), min(1, max(0, k)))


def smooth(x):
    x = max(0, min(1, x))
    return x*x*(3-2*x)


def samples(seq, count):
    for i in range(len(seq)-1):
        a,b,c,d = (seq[max(0, min(len(seq)-1,j))] for j in range(i-1,i+3))
        for k in range(count):
            t = k/count
            yield tuple(q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(3*q-3*r-p+s))) for p,q,r,s in zip(a,b,c,d))
    yield seq[-1]


def xyz(p):
    return p[0]*.01,-p[2]*.01,p[1]*.01


class Part:
    def __init__(self, name, pivot=(0,0,0), joints=None):
        self.name = name
        self.pivot = Vector(pivot)
        self.joints = joints
        self.verts, self.colors, self.faces = [], [], []

    def skin(self, rows, n, paint, shade=.085):
        start = len(self.verts)
        for j,(p,u,v) in enumerate(rows):
            for i in range(n):
                a = TAU*i/n
                off = cos(a)*u + sin(a)*v
                pos = p + off
                tone = paint(*pos,j,a) if callable(paint) else paint
                tone = rgb(tone) * (1 + shade*off.y/max(.01, u.length,v.length))
                self.verts.append(xyz(pos-self.pivot))
                self.colors.append((*tone,1.0))
                if j:
                    l = start+j*n+i
                    r = start+j*n+(i+1)%n
                    self.faces.append((l-n,r-n,r,l))
        self.faces.append(tuple(reversed(range(start,start+n))))
        self.faces.append(tuple(range(len(self.verts)-n,len(self.verts))))

    def loft(self, rows, paint, n=18, count=2, x=0, up=False):
        rings=[]
        for a,b,w,h in samples(rows,count):
            p,v = ((x,a,b),(0,0,-h)) if up else ((x,b,a),(0,h,0))
            rings.append((Vector(p),Vector((w,0,0)),Vector(v)))
        self.skin(rings,n,paint)

    def sweep(self, path, paint, n=8, ratio=1, axis=(1,0,0), count=2):
        curve = list(samples(path,count))
        rings=[]
        for i,(x,y,z,r) in enumerate(curve):
            a = Vector(curve[max(0,i-1)][:3])
            b = Vector(curve[min(i+1,len(curve)-1)][:3])
            d = (b-a).normalized()
            v = d.cross(Vector(axis)).normalized()
            u = v.cross(d)
            rings.append((Vector((x,y,z)),u*r,v*(ratio*r)))
        self.skin(rings,n,paint)

    def oval(self,p,size,paint,n=10,m=6,normal=(0,0,-1)):
        w,h,l = size
        axis = -Vector(normal).normalized()
        u = Vector((0,1,0)).cross(axis).normalized()
        v = axis.cross(u)
        rows=[]
        for j in range(m+1):
            a = pi*(.493-.986*j/m)
            rows.append((Vector(p)-axis*(l*sin(a)), u*(w*cos(a)), v*(h*cos(a))))
        self.skin(rows,n,paint)

    def bake(self,root):
        name = root.name+'.'+self.name
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts,[],self.faces)
        colors = mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
        colors.data.foreach_set('color',[u for v in self.colors for u in v])
        mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
        mesh.update()
        ob = bpy.data.objects.new(name,mesh)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root
        ob.location = xyz(self.pivot)
        if self.joints:
            ob['joints'] = [v/100 for v in self.joints]
        return ob


# 首から腰までの断面（前後位置、中心高、半幅、半高）。後ろ脚の長いアライグマは腰を高く。
bodies = [
    [(-26,33,1.6,2.1),(-22,32.5,7.1,8.6),(-17,29.4,8.4,11.5),(-12,27.8,8.4,11.4),
     (-4,27.7,7.8,10.2),(4,28.9,6.9,8.1),(10,29.2,7.4,8.7),(15,28.6,7.6,9.6),
     (19,28.1,6.7,8.4),(22,28,4.2,5.8),(23.2,28,.8,1.1)],
    [(-23,24,1,2),(-19,23.5,7.6,8.5),(-15,22.9,10.4,11.6),(-10,22.2,11.1,11.9),
     (-5,22,11.5,11.6),(4,22.6,11.5,11.8),(11,23.2,11.8,12.3),
     (16,22.5,10.1,11.2),(20,22,6.1,8),(21.8,22,1,1.1)],
    [(-21,20,1.5,2),(-18,19.9,6.7,8.3),(-13,19.7,9.4,10.0),(-8,20.9,10.4,11.47),
     (-3,22.1,11.6,12.4),(5,23.5,12.1,13.3),(11,24,11.2,12.9),
     (17,23,9.3,10.8),(21,21,6,7.3),(22.5,21,1,1.1)]
]
heads = [(-25.3,36.5),(-21.4,25.6),(-20,22.8)]


def coat(i,x,y,z,j,a):
    x = abs(x)
    noise = .21*sin(1.22*y+sin(.25*z))+.24*cos(2.1*x-1.3*z+sin(y*1.2))+.11*cos(y-.56*z)
    if i==0:
        tone = blend('d36c25','ed9a4b',.5+noise*.43-.07*(y-30))
        tone = blend(tone,'a14522',smooth((y-34)/5)*.52)
        bib = (-z-11.4)/10+(28-y)/14-.38*(x/7.6)+.1*noise
        return blend(tone,CREAM,smooth((bib-.28)*3.7)*smooth((-z+3.3)*.4))
    if i==1:
        tone = blend('876240','deaf76',.5+.57*noise-.018*(y-20))
        line = abs(z+11-.57*(y-22)+.7*noise)
        tone = blend(tone,'3c2b2d',smooth((6.9-line)/3)*smooth((32-y)/4))
        return blend(tone,'514039',smooth((y-28+noise*4)/7)*.74)
    tone = blend('7d7468','b9afa0',.5+.63*noise)
    tone = blend(tone,'534f52',smooth((y-25+.33*z+noise*4)/9))
    return blend(tone,'e8dbbd',smooth((18-y-z*.29)/9))


def body(i):
    p=Part('Body')
    p.loft(bodies[i],lambda *a:coat(i,*a),n=22,count=2 if i==2 else 3)
    # 胸の飾り毛を低く、数房に分けて重ねる。
    for s in [-1,1]:
        for j in range(3):
            x=s*(1.1+j*1.66)
            z= (-21.2,-18.8,-17.3)[i]+j*.37
            y= (31,24,20)[i]+j*.69
            p.sweep([(x,y,z,1.87),(x*1.1,y-2.2,z-.48,1.65),(x*1.19,y-5.5,z+.41,.09)],
                    ('ffedd3','493532','dbcdba')[i],7,ratio=.72)
    return p


# （脚の左右位置、肩/腰・肘/膝・手根/飛節・足付け根）
leg_data=[
    [(4.95,(31,-13.3),(19.8,-10.7),(8.1,-13.6),(3.1,-14.1)),
     (4.9,(30.8,13.7),(20.8,9.56),(10.2,16.6),(3.1,15.4))],
    [(5.9,(24,-11.4),(14.5,-9.5),(6.1,-12),(2.8,-12.6)),
     (6.25,(25.3,11.5),(15.4,7.6),(7.8,14.2),(2.8,13.8))],
    [(5.4,(21.4,-11.8),(12.6,-10.1),(5.5,-13),(2.1,-13.2)),
     (5.9,(25.3,12.9),(15.5,8.1),(6.4,15.3),(2.05,14.6))]
]


def leg(i,hind,s):
    rac = i==2
    xx,root,knee,wrist,foot = leg_data[i][hind]
    x=xx*s
    joints=[a-b for node in [knee,wrist,foot] for a,b in zip(node,root)]
    p=Part(('B' if hind else 'F')+('L' if s<0 else 'R'),(x,*root),joints)
    f,z = foot
    y1,z1=wrist
    y2,z2=knee
    y3,z3=root
    w = [4.2,5.1,4.7][i] + (1.05 if hind else .1)
    bottom = ['2d2730','30252a','d0c1ae'][i]
    def fur(x,y,z,j,a):
        tone=coat(i,x,y,z,j,a)
        if not i:
            tone=blend('c86324','ee9147',.45+.12*sin(a*2)+.19*sin(y*.52))
        edge=([14.5,18,13][i] + (1.5 if hind else 0))
        return blend(bottom,tone,smooth((y-edge+sin(a*3)*.85)*.19+.4))
    p.loft([(f-.9,z,1.48,1.59),(f+.4,z,1.7,1.78),
            (y1,z1,1.73,1.85),(.50*(y1+y2),.5*(z1+z2),2.17,2.72),
            (y2,z2,w*.72,w*.965),(.54*y2+.46*y3,.54*z2+.46*z3,w*(.91 if hind else .978),w*1.22),
            (y3,z3,w*(.71 if i else .825),w*1.12),(y3+4,z3,w*.45,w*.66),(y3+5,z3,.74,1.43)],
           fur,n=11,x=x,up=True)
    # イヌ科は丸い四趾。アライグマは踵の長い後足と五本の指。
    if rac:
        step=4.7 if hind else 2.28
        toes=5
        spread=.925
        p.loft([(z-step-1.34,1.24,.62,.44),(z-step,1.2,2.55,1.16),
                (z-.34,1.33,1.93,1.30),(z+1.55,1.45,1.18,.8)],bottom,n=10,x=x)
    else:
        step=1.79
        toes=4
        spread=1.11
        p.oval((x,1.57,z-.89),(2.33,1.54,2.62),bottom)
    for toe in range(toes):
        n=toe-(toes-1)/2
        a=x+n*spread
        end=z-step-(3.85 if rac else 2.3)+.29*n*n
        r=.55 if rac else .74
        p.loft([(end,r,.108,.17),(end+.46,r+.17,r,r+.17),
                (z-step-.71,r+.46,r*1.12,r+.43),(z-step+.6,1.24,.4,.52)],
               ('b19c85' if rac else '3f3333'),n=6,x=a)
        p.sweep([(a,r+.25,end+.52,.225),(a,.45,end-.17,.16),(a,.22,end-.5,.02)],'30242a',5,count=1)
    return p


tails=[
    [(0,29.5,18.9,2.8),(.2,28,23.5,4.3),(.9,23.1,29,5.1),(1.4,16.1,35,6.35),
     (2.4,11.1,41,6.75),(3.5,8.4,47.5,6.04),(4.3,7,53.5,4.18),(4.8,8.4,58.5,1.85),(5,9.4,60.6,.21)],
    [(0,23,17,3.1),(.2,22,20.4,4.1),(.3,19.1,24.6,5.15),
     (.4,15.8,27.6,5.35),(.59,12.9,30.5,4.16),(.6,11.6,32.2,2.75),(.7,10.8,33.7,.36)],
    [(0,21.5,18,2),(0,21.3,21,2.8),(.2,18.3,24.5,3.8),(.5,13.9,28.2,4.23),
     (1,9.2,32.1,4.72),(2.6,6.1,36.5,4.8),(3.8,5.8,41.5,4.3),(5,6.9,46.7,3.35),(5.6,8.5,49.4,1.9),(6,9,50.7,.35)]
]


def tail(i):
    path=tails[i]
    p=Part('Tail',path[0][:3])
    def paint(x,y,z,j,a):
        if i==2:
            d=j/6
            return blend('c4b8a3','393238',smooth(.5+2.12*cos(4.72*d+.36)+.23*cos(7*a))) if d<7.45 else '322b30'
        if i==1:
            return blend('a47a53','403134',smooth((j-8)/8+.08*cos(5*a)))
        warm=blend('a3421c','e8893e',.56+.39*sin(a*3+j*.57))
        return blend(warm,CREAM,smooth((j-16)/3+.33*cos(a*5)))
    p.sweep(path,paint,n=15,count=6 if i==2 else 3)
    return p

def ear(p,i,s,y,z):
    # 耳介を縁から奥へへこませ、耳の裏にも種ごとの色を付ける。
    shape=[
        [(3.7,5.3),(5.1,9.2),(8.8,14.4),(9.65,14.8),(9.85,13.95),(9.55,9),(8.6,4.1),(6.2,3.4)],
        [(3.1,5.2),(3.7,8.2),(5,10),(6.6,10.48),(7.94,9.93),(8.8,8.4),(8.4,5.2),(6.1,4)],
        [(3.3,5.4),(4.1,8.2),(6.11,10.5),(7.42,11.1),(8.64,10.3),(9.3,8.93),(9.3,6.4),(8.5,4.7),(6,3.95)]
    ][i]
    path=list(samples(shape[-1:]+shape+shape[:2],3))[3:-4]
    n=len(path)
    start=len(p.verts)
    mx,my=[(7,8.3),(6,7.7),(6.7,7.5)][i]
    rim=['c27846','34262b','fff5de'][i]
    for j,(r,d,col) in enumerate([(.09,.2,'5b3732'),(.53,.01,'8a5c51'),(.71,-.88,'d5b393'),(.86,-1.05,rim),
                                   (1,-.6,rim),(.99,.33,INK if i!=2 else CREAM),(.8,1.36,INK),(.13,2.04,INK)]):
        for k,(a,b) in enumerate(path):
            x=mx+(a-mx)*r
            h=my+(b-my)*r
            u=z+d+(x-mx)*.44
            p.verts.append(xyz(Vector((s*x,y+h,u))-p.pivot))
            if not i and j>2:
                tone=blend(col,INK,smooth((h-10.53)*.45))
            else:
                tone=rgb(col)
            p.colors.append((*tone,1))
            if j:
                l=start+j*n+k
                m=start+j*n+(k+1)%n
                q=(l-n,l,m,m-n)
                p.faces.append(q if s>0 else tuple(reversed(q)))
    for j,sign in [(0,s),(7,-s)]:
        ring=list(range(start+j*n,start+(j+1)*n))
        p.faces.append(tuple(ring if sign>0 else ring[::-1]))


def eye(p,s,i,y,z):
    x = [3.96,3.9,3.86][i]*s
    mid=Vector((x,y+1.04,z-[6.42,6.4,6.46][i]))
    axis=Vector((s*.49,.132,-.9)).normalized()
    p.oval(mid,(1.58,1.5,.88),'28181d',14,7,axis)
    p.oval(mid+axis*.375,(1.32,1.23,.70),['9a5427','69422b','77432e'][i],14,7,axis)
    p.oval(mid+axis*.599,(.94 if not i else 1.1,1.084,.568),'1b171e',14,7,axis)
    p.oval(mid+axis*1.112+Vector((-.15,.45,0)),(.328,.328,.197),'fffbe8',9,5,axis)
    p.oval(mid+axis*1.075+Vector((s*.33,-.48,0)),(.13,.13,.094),'efc293',7,4,axis)


def head(i):
    z,y=heads[i]
    p=Part('Head',(0,y-1,z+4))
    chin=[-14.1,-11.9,-11.9][i]
    w=[8.99,9.86,9.18][i]
    # 鼻先から後頭部までを一続きの曲面にする。
    rows=[(chin,-2.44,1.1,.5),(chin+.86,-2.5,2.11,1.43),(chin+2.8,-2.47,3,2.28),
          (-7.8,-1.58,3.72,3.35),(-6,-.58,5.72,5.05),(-4.68,.14,7.25,6.07),
          (-2.01,.11,w-.17,7.28),(.93,.18,w,7.75),(4,.32,w*.882,7.33),
          (6,0,w*.68,6.33),(8,0,w*.44,4.58),(9.45,0,.52,.8)]
    def face(x,h,d,j,a):
        x,h,d=abs(x),h-y,d-z
        fluff=.11*sin(3.3*x+1.2*h)+.09*cos(3*d+x)
        if i==0:
            hue=blend('b44d21','ed8835',.68+fluff*.61)
            streak = abs(h-1.45+.23*(x-3))
            hue=blend(hue,'6f321b',smooth(1.45-streak)*smooth(x-2.25)*smooth(-d-1))
            line=-1.46+1.86*exp(-((x-5.8)/2.2)**2)-.36*(d+4)/5
            return blend(hue,CREAM,smooth(.55+(line-h)*.65+.58*fluff) if d<3.5 else 0)
        if i==1:
            hue=blend('855736','dba870',.63+fluff*.76)
            brow=smooth(4-h)*smooth(h-1)*smooth(x-1)
            hue=blend(hue,'ffebc3',brow)
            height=2.64+.49*sin(x*.5)+fluff
            cheek=1.1-.47*(x-3.5)
            dark=smooth(height-abs(h-cheek)+.3)*smooth(x-1.14)*smooth(-d+2.4)
            hue=blend(hue,'392829',dark)
            return blend(hue,'e2bf96',smooth(-h-2.8))
        hue=blend('665b59','a79d8d',.55+fluff*.79)
        line=.63+.104*(x-2)
        hue=blend(hue,'faf2de',smooth(4.21-abs(h-line)+fluff)*smooth(-d+.53))
        hue=blend(hue,'29242c',smooth(2.65-abs(h-line)+fluff*.67)*smooth(x-.9)*smooth(1-d))
        bridge=smooth(1.47-x+fluff)*smooth(h+2.9)*smooth(-d-3.5)
        return blend(hue,'373037',bridge)
    p.loft([(z+a,y+b,c,d) for a,b,c,d in rows],face,n=46,count=4)
    for s in [-1,1]:
        ear(p,i,s,y,z-.4)
        eye(p,s,i,y,z)
        # 頬の毛束は上から順に、少しずつ下向きに重ねる。
        for j in range(3):
            h=y-.28-1.26*j
            x=s*(w-2.01-.41*j)
            col=[['ecab62','ffebce','ffecce'],['6d4d38','473334','a57c57'],['9b9184','bdb1a1','c1b198']][i][j]
            p.sweep([(x,h,z-2.1,1.32),(x*1.21,h-.36,z-.08,1.05),(x*1.42,h-1.56-.28*j,z+2.16,.041)],
                    col,8,axis=(0,1,0))
        p.sweep([(0,y-3.48,z+chin+.13,.085),(s*1.56,y-3.41,z+chin+.84,.106),
                 (s*2.53,y-3.39,z+chin+2.16,.093),(s*2.96,y-3.26,z+chin+3.43,.042)],'59372b',5)
        for j in range(3 if i==2 else 2):
            k=z+chin+1.48+.55*j
            p.sweep([(s*1.77,y-2.52,k,.073),(s*3.41,y-2.23-j*.31,k-.5,.068),
                    (s*(8-.54*j),y-2.1-j*.96,k-.84,.024)],'f8f4e7' if i==2 else '6a5242',5,axis=(0,1,0))
    p.loft([(z+chin-1.11,y-2.1,.72,.5),(z+chin-.54,y-2.04,1.47,1.14),
           (z+chin+.36,y-1.89,1.51,1.11),(z+chin+1.06,y-1.87,.83,.62)],INK,n=12)
    for s in [-1,1]:
        p.oval((s*.76,y-2.05,z+chin-.996),(.33,.23,.148),'120f16',8,5)
    p.oval((-.39,y-1.38,z+chin-.924),(.39,.13,.063),'91837a',7,4)
    # 鼻先は目の高さより少し下げ、額からゆるやかな傾斜をつける。
    p.verts=[(x,d,h-max(0,d-.085)*.213) for x,d,h in p.verts]
    return p


def export(i):
    kind=SPECIES[i]
    root=bpy.data.objects.new(kind,None)
    bpy.context.scene.collection.objects.link(root)
    parts=[body(i),head(i),tail(i)]+[leg(i,h,s) for h in [0,1] for s in [-1,1]]
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for part in parts:
        part.bake(root).select_set(True)
    count=sum(sum(len(f)-2 for f in part.faces) for part in parts)
    print(kind, count, 'triangles')
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(OUT/(kind+'.glb')),use_selection=True,use_active_scene=True,
        export_animations=False,export_extras=True,export_texcoords=False,
        export_active_vertex_color_when_no_material=True,export_vertex_color='ACTIVE')
    root.location.x = i-1


if __name__ == '__main__' and bpy.app.background:
    OUT.mkdir(parents=True,exist_ok=True)
    STUDIO.mkdir(parents=True,exist_ok=True)
    scene=bpy.data.scenes.new('林の散歩道')
    bpy.context.window.scene=scene
    for i in range(3):
        export(i)
    bpy.data.libraries.write(str(STUDIO/'woodland.blend'),{scene},compress=True)
