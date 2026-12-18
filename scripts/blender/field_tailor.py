"""散歩の仕立て屋。型紙ごとに Blender のメッシュを作り、見本とゲーム用の頂点をまとめた .glb を書き出す。
開いている作業には触れない。単位は mm、ゲーム側に合わせて Y が上、手前が -Z。"""
from math import sin, cos, pi, sqrt, copysign, hypot, floor
import bpy
from mathutils import Vector

PARTS = {}
MM = .001

# 布、かげ、縁、別布、線、生成り、革、真ちゅう、肌、ボトムス、靴、髪、模様、配色布、糸、白。
BASE, SHADE, EDGE, TRIM, INK, ECRU, HIDE, BRASS, SKIN, PANTS, SHOE, HAIR, ART, BAND, THREAD, SNOW = range(16)
SWATCH = "4b7666 345147 88a998 c17d47 2f3737 f3e7c9 784932 e6ae4c f3cead 475366 875a41 493427 b04336 306876 d9b685 fff9ec".split()

def curve(x, r=.75):
    return copysign(abs(x) ** r, x)

def q(x):
    return max(0, min(255, int(round(150*x))))

def part(key):
    if key in PARTS:
        raise ValueError(key)
    PARTS[key] = [], [], []

def active():
    return PARTS[next(reversed(PARTS))]

def pos(p, ink, value=1):
    points,_,tone=active()
    idx = len(points)
    points.append(tuple(round(v, 3) for v in p))
    tone.append((ink, q(value)))
    return idx

def join(a, b, closed=True, flip=False):
    faces=active()[1]
    assert len(a) == len(b)
    for j in range(len(a) - (not closed)):
        k = (j+1) % len(a)
        f = (a[j], a[k], b[k], b[j])
        faces.append(f[::-1] if flip else f)

def cap(ring, flip=False):
    faces=active()[1]
    faces.append(tuple(ring[::-1] if flip else ring))

# 輪切りを重ねる。段ごとに太さと布の明るさを指定できる。
def loft(rows, ink=BASE, n=16, exponent=.76, xyz=(0,0,0), warp=None, caps=True):
    cx,cy,cz = xyz
    prev = None
    for h,r in enumerate(rows):
        y,w,d,light,z,x,col = (list(r)+[1,0,0,ink][len(r)-3:])[:7]
        ring = []
        for i in range(n):
            a = i * (2*pi/n)
            v = (x+w*curve(sin(a),exponent), y, z+d*curve(cos(a),exponent))
            local = 1
            if warp:
                folds,depth=warp
                amount=cos(a*folds)
                k=1+amount*depth
                v=(v[0]*k,v[1],v[2]*k)
                local=1+amount*.13
            ring.append(pos((v[0]+cx,v[1]+cy,v[2]+cz),col,light*local))
        if prev is not None:
            join(prev,ring)
        elif caps:
            cap(ring,True)
        prev=ring
    if caps:
        cap(ring)
    return prev

def ball(c, r, ink, value=1, n=8, steps=6, lean=0):
    faces=active()[1]
    cx,cy,cz = c
    if not isinstance(r,tuple):
        r=(r,r,r)
    bottom=pos((cx+sin(lean)*r[1],cy-cos(lean)*r[1],cz),ink,value*.72)
    prev=None
    for j in range(1,steps):
        b=pi*j/steps-pi*.5
        ring=[]
        for i in range(n):
            a=2*pi*i/n
            u,v,w = sin(a)*cos(b)*r[0],sin(b)*r[1],cos(a)*cos(b)*r[2]
            ring.append(pos((cx+cos(lean)*u-sin(lean)*v,cy+sin(lean)*u+cos(lean)*v,cz+w),ink,value*(1+.16*sin(b))))
        if prev is None:
            for k in range(n):
                faces.append((bottom,ring[(k+1)%n],ring[k]))
        else:
            join(prev,ring)
        prev=ring
    top=pos((cx-sin(lean)*r[1],cy+cos(lean)*r[1],cz),ink,value*1.14)
    for k in range(n):
        faces.append((prev[k],prev[(k+1)%n],top))

def cord(path,r,ink,value=1,sides=5):
    """丸ひも・縁の折り返し。頂点の法線が曲がり角で反転しないよう前の軸を渡す。"""
    pts=[Vector(p) for p in path]
    prev = u = None
    for i,v in enumerate(pts):
        t=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        if not u or abs(t.dot(u)) > .99:
            u=t.orthogonal().normalized()
        else:
            u=(u-t*t.dot(u)).normalized()
        w=t.cross(u).normalized()
        ring=[]
        for j in range(sides):
            a=2*pi*j/sides
            ring.append(pos(v+(u*cos(a)+w*sin(a))*(r if isinstance(r,(float,int)) else r[i]),ink,value))
        if prev is None:
            cap(ring,True)
        else:
            join(prev,ring)
        prev=ring
    cap(prev)

def polygon(path,z,ink,light=1,back=False,bevel=0):
    """布のアップリケ。座標は正面の平面、zには布の丸みに沿う関数も渡せる。"""
    shape=list(path)
    length=len(shape)
    area=sum(x*shape[(i+1)%length][1]-y*shape[(i+1)%length][0] for i,(x,y) in enumerate(shape))
    if (area>0) != back:
        shape.reverse()
    def side(x,y):
        if not isinstance(z,tuple):
            return z
        # 首元だけ胸から肩へ大きく回り込む。胸下のポケットにはこの曲げをかけない。
        roll=(max(0,y-1412)*.33+max(0,y-1450)*.45) if z[2] else 0
        return (front(x,y)+roll-z[0])*(-1 if z[1] else 1)
    outer=[pos((x,y,side(x,y)),ink,light*(.78 if bevel else 1)) for x,y in shape]
    if bevel:
        cx=sum(p[0] for p in path)/length
        cy=sum(p[1] for p in path)/length
        inner=[]
        for x,y in shape:
            d=max(1,hypot(cx-x,cy-y))
            k=min(.28,bevel*1.5/d)
            a,b=x+(cx-x)*k,y+(cy-y)*k
            inner.append(pos((a,b,side(a,b)+(bevel if back else -bevel)),ink,light*1.04))
        join(outer,inner)
        outer=inner
    cap(outer)

def ribbon(path,w,z,ink,light=1,back=False):
    pts=[]
    for i,(x,y) in enumerate(path):
        x0,y0=path[max(0,i-1)]
        x1,y1=path[min(len(path)-1,i+1)]
        dx,dy=x1-x0,y1-y0
        r=(w[i] if isinstance(w,(tuple,list)) else w)/max(1,2*hypot(dx,dy))
        pts.append(((x-dy*r,y+dx*r),(x+dy*r,y-dx*r)))
    for i,(a,b) in enumerate(pts[1:]):
        polygon([*pts[i],b,a],z,ink,light,back)

def front(x,y):
    return -136.5 + 17*(abs(x)/193)**3.55 + max(0, y-1370)*.12 + max(0,1100-y)*.030

def surface(offset=0,back=False,collar=False):
    return offset,back,collar

def disc(x,y,z,r,ink,light=1,n=10,back=False):
    rx,ry=r if isinstance(r,tuple) else (r,r)
    polygon([(x+rx*sin(i*2*pi/n),y+ry*cos(i*2*pi/n)) for i in range(n)],z,ink,light,back)

def tile(x,y,z,width,height,ink,light=1,corner=4,back=False,bevel=0):
    dx,dy=width/2,height/2
    c=min(corner,dx*.7,dy*.7)
    h=[(-dx+c,dy),(dx-c,dy),(dx,dy-c),(dx,-dy+c),(dx-c,-dy),(-dx+c,-dy),(-dx,-dy+c),(-dx,dy-c)]
    polygon([(x+a,y+b) for a,b in h],z,ink,light,back,bevel)

# 身頃の縫い目、重ね着、襟。身頃の寸法を基に切り替えの境目を決める。
def wrap(rows,ink=BASE,n=20,exp=.57):
    loft(rows,ink,n,exp,caps=False)

def band(y,w,d,h,ink=TRIM):
    wrap([(y,w-3,d-3,.72),(y+3,w,d,.96),(y+h-3,w,d,1.04),(y+h,w-3,d-3,.92)],ink)


# 模様と、定番の衣装のシルエット。既存の配色や柄の向きは、元の着こなしから引き継ぐ。
def star(x,y,z,r,col,tips=5,back=False):
    pts=[]
    for j in range(2*tips):
        v=2*pi*j/(tips*2)
        d=.49 if j%2 else 1
        pts.append((x+r*d*sin(v),y+r*d*cos(v)))
    polygon(pts,z,col,1,back)

def bud(x,y,z,r,col,tips=5,back=False):
    for j in range(tips):
        a=j*2*pi/tips
        disc(x+sin(a)*r*.66,y+cos(a)*r*.66,z,r*.48,col,1,7,back)
    disc(x,y,z+(-2 if not back else 2),r*.37,BRASS,1.08,7,back)

def feather(x,y,z,w,h,col,back=False):
    polygon([(x-w,y),(x-w*.89,y-.42*h),(x,y-h),(x+.92*w,y-h*.29),(x+w,y+.17*h),(x,y+.69*h)],
            z,col,1,back,3)
