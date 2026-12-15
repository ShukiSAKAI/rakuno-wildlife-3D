"""林と草地の小さな哺乳類。形は原寸の mm で定義し、正面 -Z・上 Y の m に変換する。
制作資料は model-src/small-mammals/参考資料.md に記録。写真や外部モデルを埋め込まない。
"""
from math import cos, sin, pi, exp
from pathlib import Path

import bpy
from mathutils import Vector as V

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'model-src' / 'small-mammals'
OUT = ROOT / 'assets' / 'models' / 'wildlife'
INK = '211b23'
WHITE = 'fffae9'
parts = {}
palette = {}


def part(name, pivot=(0,0,0), parent=None, joints=None):
    global pivot0, vertices, faces, colors
    pivot0, vertices, faces, colors = V(pivot), [], [], []
    parts[name] = pivot0, parent, vertices, faces, colors, joints


def rgb(c):
    if isinstance(c, str):
        if c not in palette:
            palette[c] = V(tuple(int(c[j:j+2],16)/255 for j in (0,2,4)))
        return palette[c]
    return c


def fade(a,b,q):
    return rgb(a).lerp(rgb(b),max(0,min(1,q)))


def transform(p):
    return (p.x*.001,-p.z*.001,p.y*.001)


def smooth(rows, steps):
    for i,(b,c) in enumerate(zip(rows,rows[1:])):
        a,d = rows[max(0,i-1)],rows[min(len(rows)-1,i+2)]
        for k in range(steps):
            t=k/steps
            yield tuple(v+t*.5*(w-u+t*(2*u-5*v+4*w-x+t*(3*v-u-3*w+x))) for u,v,w,x in zip(a,b,c,d))
    yield rows[-1]


def skin(rings,paint,n):
    for j,(center,u,v) in enumerate(rings):
        a=len(vertices)
        for i in range(n):
            theta=i*2*pi/n
            offset=u*cos(theta)+v*sin(theta)
            p=center+offset
            vertices.append(transform(p-pivot0))
            c=paint(p,theta) if callable(paint) else paint
            tint=.987+.068*offset.y/max(u.length,v.length,.01)
            colors.append(tuple(min(1,max(0,f*tint)) for f in rgb(c))+(1,))
            b=a+i
            d=a+(i+1)%n
            if j:
                faces.append((b-n,d-n,d,b))
        if not j:
            faces.append(tuple(range(a+n-1,a-1,-1)))
    faces.append(tuple(range(a,a+n)))


def loft(rows,paint,n=16,k=2,x=0,vertical=False):
    rings=[]
    for z,y,w,h in smooth(rows,k):
        center=V((x,z,y)) if vertical else V((x,y,z))
        u=V((max(.025,w),0,0))
        v=V((0,0,-max(.025,h))) if vertical else V((0,max(.025,h),0))
        rings.append((center,u,v))
    skin(rings,paint,n)


def oval(p,size,paint,n=10,k=6):
    x,y,z=p
    w,h,l=size
    rings=[]
    for j in range(k+1):
        t=pi*(j/k-.5)*.989
        rings.append((V((x,y,z+l*sin(t))),V((w*cos(t),0,0)),V((0,h*cos(t),0))))
    skin(rings,paint,n)


def strand(path,paint,n=6,k=1,ratio=1,axis=(1,0,0)):
    rows=list(smooth(path,k))
    rings=[]
    for j,(x,y,z,r) in enumerate(rows):
        d=(V(rows[min(len(rows)-1,j+1)][:3])-V(rows[max(0,j-1)][:3])).normalized()
        v=d.cross(V(axis)).normalized()
        u=v.cross(d)
        rings.append((V((x,y,z)),u*r,v*(r*ratio)))
    skin(rings,paint,n)


def eyes(rows,z,angle,r,rim):
    # 顔の断面に沿わせたまぶたと虹彩。横からも正面からも毛色と自然につながる。
    curve=list(smooth(rows,6))
    def surface(t):
        for a,b in zip(curve,curve[1:]):
            if a[0]<=t<=b[0]:
                k=(t-a[0])/(b[0]-a[0])
                return [m+(n-m)*k for m,n in zip(a[1:],b[1:])]
        raise ValueError(t)
    n=18
    outline=[(1.31,.013,rim),(1.112,.033,rim),(.98,.044,'4c3830'),(.935,.08,INK),
             (.878,.122,'3c2422'),(.76,.183,'754633'),(.717,.202,'311e20'),
             (.675,.224,INK),(.46,.307,'191622'),(.22,.348,'201c25'),(.01,.36,'241d28')]
    for s in (-1,1):
        def locate(vertical,depth,lift):
            t=z+depth*r*.924
            cy,w,h=surface(t)
            a=angle+vertical*r/h
            return V((s*(w*cos(a)+lift*r),cy+h*sin(a),t))
        for j,(rho,lift,paint) in enumerate(outline):
            base=len(vertices)
            for i in range(n):
                a=2*pi*i/n
                p=locate(rho*sin(a),rho*cos(a)*(1.055+.214*max(0,cos(a)) if j<2 else 1),lift)
                vertices.append(transform(p-pivot0))
                tone=fade(paint,'241813',.58*max(0,sin(a))) if 2<=j<=6 else rgb(paint)
                if not j:
                    tone=fade(tone,'81564b',.44+.3*cos(a*3))
                colors.append(tuple(tone)+(1,))
                if j:
                    b=base+i
                    c=base+(i+1)%n
                    f=(b-n,c-n,c,b)
                    faces.append(f if s<0 else f[::-1])
            if j==len(outline)-1:
                f=tuple(range(base,base+n))
                faces.append(f if s<0 else f[::-1])
        oval(locate(.34,-.343,.328),(.137*r,.189*r,.162*r),WHITE,7,4)
        oval(locate(-.29,.225,.335),(.065*r,.072*r,.069*r),'ffe4b2',6,4)


def nose(y,z,r,paint):
    loft([(y-.72*r,z,.19*r,.32*r),(y-.3*r,z-.1*r,.81*r,.43*r),
          (y+.19*r,z-.2*r,r,.49*r),(y+.55*r,z,.69*r,.35*r),
          (y+.63*r,z,.41*r,.25*r)],paint,n=9,k=1,vertical=True)
    strand([(0,y-.4*r,z-.24*r,.11*r),(0,y-r,z+.02*r,.092*r),
            (0,y-1.56*r,z+.39*r,.076*r)],'493332',5)
    for s in (-1,1):
        oval((s*.58*r,y+.042*r,z-.566*r),(.18*r,.128*r,.094*r),'3d2a28',7,4)
        for j in range(3):
            strand([(s*r*.8,y-r*.64,z+r*.88,.049*r),
                    (s*r*2.9,y+r*(.5*j-1.25),z+r*.4,.041*r),
                    (s*r*(5.4+1.1*j),y+r*(1.17*j-2),z+r*(.17+j*.77),.01*r)],
                   '917b68' if j==1 else '5b4c45',4,axis=(0,1,0))


def ear(s,rows,paint,tuft=False):
    # 耳介の内側をへこませる。中心線を外側、後方へ少し傾ける。
    x,y,z,w,h=rows[0]
    part('EarL' if s<0 else 'EarR',(x*s,y,z),'Head')
    rings=[]
    for x,y,z,w,h in smooth(rows,2):
        rings.append((V((s*x,y,z)),V((w,0,w*s*.51)),V((h*.37*s,0,-h))))
    begin=len(vertices)
    skin(rings,paint,20)
    for j,(_,u,v) in enumerate(rings):
        for i in range(1,10):
            a=begin+j*20+i
            depth=sin(i*pi/10)**4*max(0,sin(j*pi/(len(rings)-1)))**.5
            vertices[a]=tuple(V(vertices[a])-V(transform(v))*(depth*.89))
    if tuft:
        for i in range(6):
            strand([(s*(x+i*1.32-4),y-7,z,1.36),
                    (s*(x+i*1.9-5),y+1.9,z+2+i*.41,1.04),
                    (s*(x+i*2.7-6),y+12+6*sin(i*.85)+i,z+4+i*.84,.09)],
                   ('4c3d36','5f5146','493f3a')[i%3],5)


def legs(rows,x,fore,paint,foot,toe):
    # 中央の断面は実際に皮膚を曲げる基準点とそろえる。
    for s in (-1,1):
        y,z=rows[0][:2]
        joints=[((p[j]-(y,z)[j])*.001) for p in rows[1:] for j in (0,1)]
        part(('F' if fore else 'B')+('L' if s<0 else 'R'),(x*s,y,z),joints=joints)
        _,_,w,depth=rows[0]
        end,zend,w2,h2=rows[-1]
        # 踵より上で腿を前後に膨らませる。断面の角を隠すため、膝の周辺を丸く補間する。
        limb=[(end*.54,zend,w2*.63,h2*.63), rows[-1]]
        j,t,b,c=rows[2]
        limb.extend([(j-.33*(j-end),t*.89+zend*.11,b*.96,c*.95),rows[2]])
        h,q,r,d=rows[1]
        if fore:
            limb.extend([(h*.38+j*.62,t*.65+q*.35,b*.95,c*1.13),rows[1],
                         (y*.54+h*.46,z*.54+q*.46,r*1.17,d*1.17)])
        else:
            limb.extend([(h*.14+j*.86,t*.93+q*.07,b*1.06,c*1.25),
                         (h*.39+j*.61,t*.59+q*.41,b*1.26,c*2.1),
                         (h*.68+j*.32,t*.24+q*.76,r*.87,d*.9),
                         (h,t*.14+q*.86,r,d*1.03),
                         (h*.54+y*.46,t*.32+q*.68,r*1.07,d*1.21)])
        limb.extend([rows[0],(y+.49*w,z,w*.91,depth*.89),(y+.87*w,z,w*.54,depth*.63),
                     (y+1.04*w,z,w*.26,depth*.34)])
        loft(limb,paint,10,2,x*s,True)
        z,span,width,height=foot
        loft([(z-span,height*.73,.14*width,.12*height),(z-.64*span,height*.84,.9*width,.77*height),
              (z,height,width,height),(z+.76*span,height*.8,.84*width,.73*height),
              (z+span,height*.79,.22*width,.18*height)],toe,9,2,x*s)
        for j in range(-1,2):
            oval((s*x+j*width*.54,height*.55,z-span*(.77-.1*abs(j))),
                 (width*.335,height*.549,.316*span),toe,6,4)


def squirrel(winter):
    fur='817775' if winter else '90593f'
    top='5e5856' if winter else '5c443c'
    hand='51413b' if winter else '70412f'
    cream='fff2d8'
    def coat(p,a):
        hair=.04*sin(p.z*1.375+p.y*.28)+.052*cos(p.x*1.27)
        base=fade(fur,top,(p.y-57)*.023+hair)
        border=51+min(18,max(0,-p.z-44)*.6)+sin(p.z*.14)
        return fade(base,cream,(border-p.y)*.17)
    part('Body')
    loft([(-88,85,5,6),(-77,79,21,25),(-60,73,30,35),(-39,68,34,37),
          (-12,67,33,41),(20,69,36,44),(53,72,34,42),(76,72,24,26),
          (87,70,8,11),(89,70,.53,.67)],coat,22)
    part('Head',(0,86,-74))
    def face(p,a):
        return fade(fade(fur,'af7a54',min(.44,max(0,(-p.z-97)*.013))),cream,
                    (75+.13*(-p.z-84)-p.y)*.27)
    rows=[(-140,84,2.75,3.1),(-137,85,10,7),(-127,90,16,15),(-114,94,23,23),
          (-100,96,28,27),(-84,97,26,25),(-71,97,17,15),(-68,96,4,5)]
    loft(rows,face,26)
    eyes(rows,-115,.13,6.15,'b59671' if not winter else '9a9086')
    nose(85,-140.5,4.2,'77504a')
    def pinna(p,a):
        return fade(hand,'b98b69',(sin(a)-.5)*1.76)
    for s in (-1,1):
        ear(s,[(15,111,-92,6,4.6),(17,119,-88,9.2,6),
               (19,128,-84,9,4.5),(21,135,-81,6,2.6),(22,138,-79,.8,.66)],
            pinna,tuft=winter)
    part('Tail',(0,75,72))
    # 背の方へゆるく反る尾。毛先をややばらして長い差し毛を表す。
    def plume(p,a):
        q=.354+.215*cos(6*a+p.y*.029)+.126*sin(11*a+p.z*.063)+.34*max(0,(p.y-185)/24)
        return fade('483935' if winter else '573129','958577' if winter else 'ae6d4a',q)
    # 縮れ具合の違う毛束を表面に刻んだ、一続きの房尾。
    path=[(0,75,72,8),(0,74,100,11),(0,84,126,16),(0,107,142,21),
          (0,141,145,24),(0,164,133,26),(0,181,114,24),(0,191,93,21),
          (0,194,76,15),(0,198,61,8),(0,198,53,.75)]
    rows=list(smooth(path,3))
    rings=[]
    for j,(x,y,z,r) in enumerate(rows):
        d=(V(rows[min(len(rows)-1,j+1)][:3])-V(rows[max(0,j-1)][:3])).normalized()
        rings.append((V((x,y,z)),V((r,0,0)),d.cross(V((r,0,0)))*1.19))
    skin(rings,plume,24)
    for j in range(5,len(rings)-4,4):
        for a in (.29,1.24,2.52,3.54,4.69,5.81):
            def tuft(i,span,r):
                p,u,v=rings[i]
                t=a+.19*sin(j*.87+1.1*a)+.06*(i-j)
                return (*tuple(p+span*(u*cos(t)+v*sin(t))),r)
            strand([tuft(j-4,.81,4.35),tuft(j-1,.92,3.49),
                    tuft(j,.979,2.84),tuft(j+2,1.124,.13)],
                   ('605350','786763','5a4b45')[int(a)%3] if winter else ('653c2c','824d38','603a2f')[int(a)%3],5)
    legs([(73,-50,11.3,15),(45,-38,9,11),(21,-50,6.9,8),(8,-54,6,7)],
         17,True,lambda p,a:fade(fade(fur,top,(p.y-53)*.033),hand,(46-p.y)/32),(-61,15,7,5),hand)
    legs([(76,43,20,26),(48,23,18,23),(21,59,8,11),(9,51,7.3,10)],
         23,False,lambda p,a:fade(fade(fur,top,(p.y-57)*.023),hand,(38-p.y)/33),(37,24,8.7,6),hand)


def hare(winter):
    ivory='fbf9f3'
    top='e6e9eb' if winter else '775244'
    chest='f7f3ec' if winter else 'bd8861'
    leg='ebe9e6' if winter else 'c29976'
    def fur(p,a):
        fleck=.056*sin(.45*p.y+.93*p.z)+.06*sin(11*a+1.6*p.z)
        base=fade(chest,top,(p.y-114)/109+fleck*.94)
        return fade(base,ivory,(96+max(0,-p.z-78)*.61-p.y)*.053)
    part('Body')
    loft([(-191,212,8,16),(-173,195,40,58),(-142,175,57,87),
          (-109,166,64,91),(-65,152,72,85),(2,146,74,84),
          (68,152,85,95),(115,148,83,93),(164,144,68,82),
          (194,136,45,55),(208,136,1,3)],fur,26)
    part('Head',(0,230,-146))
    def face(p,a):
        base=fade(chest,top,(p.y-221)*.015)
        return fade(base,ivory,(201+max(0,-p.z-232)*.22-p.y)*.059)
    rows=[(-289,187,8,10),(-283,183,24,22),(-269,189,36,35),
          (-237,198,47,48),(-211,206,57,56),(-179,206,55,55),
          (-151,201,48,45),(-130,200,28,24),(-124,195,5,5)]
    rows=[(z,y+37,w,h) for z,y,w,h in rows]
    loft(rows,face,26)
    eyes(rows,-225,.301,11.95,ivory)
    nose(226,-289,9.1,'826960' if not winter else '98817a')
    for s in (-1,1):
        def pinna(p,a):
            base=fade(ivory if winter else 'a3795b','bf9a91' if winter else '765042',
                      (sin(a)-.635)*2.5)
            dark=fade(base,'5f5353',max(0,s*sin(a*2))*.84*max(0,(p.y-305)*.021))
            return fade(dark,'302a30',(p.y-351-4.5*s*cos(a))*.28)
        ear(s,[(22,278,-175,10,11),(26,297,-166,14,13),(31,318,-158,17,12.5),
               (35,341,-150,15.8,10),(39,355,-146,11,6.1),(41,362,-145,2,1.4)],pinna)
    part('Tail',(0,135,185))
    strand([(0,135,185,15),(0,134,208,29),(0,134,230,23),
            (0,144,246,12),(0,151,251,1)],ivory,12,2,1.11)
    def paw(p,a):
        return fade(leg,top,(p.y-41)*.0073)
    legs([(149,-102,28,34),(96,-80,21,25),(44,-93,13,16),(16,-114,13,16)],
         41,True,paw,(-128,35,16,13),leg)
    legs([(163,99,48,66),(101,53,43,56),(52,137,21,25),(22,98,18,27)],
         52,False,paw,(70,63,22,17),leg)


def vole(winter):
    ochre='663e2a'
    flank='906f56'
    belly='d3baa1'
    def coat(p,a):
        base=fade(flank,ochre,(sin(a)-.3)*1.82)
        return fade(base,belly,(16-p.y)*.24)
    part('Body')
    loft([(-39,28,6,6),(-31,26,15,14),(-15,26,21,20),(6,26,23,22),
          (27,25,24,22),(43,25,20,18),(54,24,12,13),(58,24,1,1)],coat,21)
    part('Head',(0,25,-31))
    rows=[(-62,24,1.6,2),(-59,25,7,6),(-53,27,11,10),(-45,29,15,14),
          (-35,29,18,16),(-26,29,17,15),(-20,28,11,11),(-17,28,2,2)]
    loft(rows,coat,26)
    eyes(rows,-49,.316,3.15,flank)
    nose(24,-62,2.3,'734b46')
    for s in (-1,1):
        ear(s,[(12,32,-33,3,2),(15,37,-32,5.5,3.6),(15,40,-30,4.6,3.1),
               (15.3,43,-29.6,2.5,2.1),(15.4,43.4,-29,.56,.44)],
            lambda p,a:fade('675042','ac7660',(sin(a)-.27)*1.48))
    part('Tail',(0,21,53))
    def tail(p,a):
        return fade('5e4a41','b78874',.4+.13*sin(p.z*4)-.36*cos(a))
    strand([(0,21,53,2.9),(1,17,66,2.3),(4,9,76,1.82),(7,6,83,1.66),
            (13,5,93,1.25),(16,6,96,.26)],tail,8,6)
    legs([(27,-26,5.1,6.6),(17,-21,4.2,4.7),(9,-25,3.2,3.6),(3,-28,2.3,2.4)],
         12,True,coat,(-31,6,3,1.9),'ba8873')
    legs([(31,29,7.3,11),(18,20,8.1,11),(9,35,4,6.2),(4,30,3.2,4.5)],
         12,False,coat,(24,10,3.6,2.26),'ba8873')


def material():
    mat=bpy.data.materials.new('毛と瞳')
    if not mat.node_tree:
        mat.use_nodes=True
    tree=mat.node_tree
    tex=tree.nodes.new('ShaderNodeVertexColor')
    tex.layer_name='Fur'
    bsdf=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value=.87
    tree.links.new(tex.outputs[0],bsdf.inputs[0])
    return mat


def assemble(scene,kind,build,mat):
    group=bpy.data.collections.new(kind)
    scene.collection.children.link(group)
    root=bpy.data.objects.new(kind,None)
    root.empty_display_size=.04
    group.objects.link(root)
    coats=[False] if build is vole else [False,True]
    for winter in coats:
        parts.clear()
        build(winter)
        nodes={}
        for name,(pivot,parent,verts,poly,color,joints) in parts.items():
            full=kind+'.'+('Winter' if winter else '')+name
            mesh=bpy.data.meshes.new(full)
            mesh.from_pydata(verts,[],poly)
            mesh.update()
            mesh.polygons.foreach_set('use_smooth',[True]*len(poly))
            attr=mesh.color_attributes.new(name='Fur',type='BYTE_COLOR',domain='POINT')
            mesh.color_attributes.active_color_index=0
            mesh.color_attributes.render_color_index=0
            for j,c in enumerate(color):
                attr.data[j].color_srgb=c
            mesh.materials.append(mat)
            obj=bpy.data.objects.new(full,mesh)
            nodes[name]=obj
            group.objects.link(obj)
            if joints:
                obj['joints']=joints
            obj.parent=nodes[parent] if parent else root
            obj.location=transform(pivot-parts[parent][0] if parent else pivot)
    bpy.context.view_layer.update()
    for obj in group.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(kind+'.glb')),use_selection=True,use_active_scene=True,
        export_animations=False,export_extras=True,export_materials='EXPORT',export_vertex_color='ACTIVE',
        export_active_vertex_color_when_no_material=True,export_yup=True,export_texcoords=False)
    for obj in group.objects:
        obj.select_set(False)
        if '.Winter' in obj.name:
            obj.hide_set(True)
            obj.hide_render=True
    return root


if __name__=='__main__' and bpy.app.background:
    for folder in (ART,OUT):
        folder.mkdir(parents=True,exist_ok=True)
    scene=bpy.data.scenes.new('北海道の林と草地')
    bpy.context.window.scene=scene
    mat=material()
    for kind,build,x in [('squirrel',squirrel,-.3),('yukiusagi',hare,0),('yachinezumi',vole,.26)]:
        assemble(scene,kind,build,mat).location.x=x
    bpy.data.libraries.write(str(ART/'small-mammals.blend'),{scene},compress=True)
