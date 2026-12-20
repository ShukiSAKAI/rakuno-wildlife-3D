"""正門から希望の塔までの目印と、散策路の小物を作る。Blender の Python で実行。
寸法は景観用の推定。写真・ロゴ・プレートの文面はモデルに含めない。
実行例  blender -b -P scripts/blender/campus_landmarks.py
"""
from math import cos, sin, pi
from pathlib import Path
import json
import struct

import bpy
import bmesh

# 手前を +Z、上を +Y とするゲーム内の座標で下絵を描く。単位は m。
def shape(name):
    return name, [], [], []


def beam(model, center, size, tint, angle=0, trim=0):
    _, points, faces, colors = model
    x, y, z = center
    u, v, w = [a / 2 for a in size]
    c, s = cos(angle), sin(angle)
    # 柱の角を落とす。板は座面に対して長辺を軸に回転できる。
    ring = [(-u,-w), (u,-w), (u,w), (-u,w)]
    if trim:
        t = min(trim, u*.9, w*.9)
        ring = [(-u+t,-w), (u-t,-w), (u,-w+t), (u,w-t),
                (u-t,w), (-u+t,w), (-u,w-t), (-u,-w+t)]
    n, start = len(ring), len(points)
    for j in (-v, v):
        for i, k in ring:
            px, py, pz = x+i, y+j*c-k*s, z+k*c+j*s
            points.append((px, -pz, py))
            colors.append(tint)
    faces.append(tuple(start+i for i in range(n)))
    faces.append(tuple(start+n+i for i in reversed(range(n))))
    for i in range(n):
        j = (i+1) % n
        faces.append((start+i, start+n+i, start+n+j, start+j))

def make_mesh(model, created):
    name, points, faces, colors = model
    me = bpy.data.meshes.new(name)
    created.append(me)
    me.from_pydata(points, [], faces)
    if me.validate(verbose=False):
        raise ValueError(name)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    me.update()
    # 頂点に色を焼き込む。材質の数だけ描画を分けずにすむ。
    props = bpy.types.Attribute.bl_rna.properties
    attr_type = next(i.identifier for i in props['data_type'].enum_items if i.identifier == 'BYTE_COLOR')
    domain = next(i.identifier for i in props['domain'].enum_items if i.identifier == 'POINT')
    ink = me.color_attributes.new('Campus', attr_type, domain)
    for vertex, tint in zip(ink.data, colors):
        vertex.color_srgb = [int(tint[k:k+2],16)/255 for k in (0,2,4)]+[1]
    me.calc_loop_triangles()
    if any(t.area < 1e-9 for t in me.loop_triangles):
        raise ValueError('面積がない面 ' + name)
    print(name, len(me.vertices), 'vertices', len(me.loop_triangles), 'triangles')
    return me


def narrow_gate():
    gate = shape('narrowGate')
    for side in (-1, 1):
        x = 2.96 * side
        beam(gate, (x, -.17, 0), (.62, .62, 1.86), '97968d', trim=.045)
        for h, shade in enumerate(['c2c0b3','d0cec4','d6d5cd']):
            beam(gate, (x, 1.54+h*2.89, 0), (.41, 2.875, 1.63), shade, trim=.025)
            beam(gate, (x, 2.985+h*2.89, 0), (.39, .028, 1.61), '736e61')
        # 内側の石板と銘板。外縁の留め金だけを造形する。
        beam(gate, (x-side*.22, 1.54, 0), (.042, 1.14, .88), 'a5a494')
        beam(gate, (x-side*.25, 1.815, 0), (.031, .497, .82), '66665b')
        beam(gate, (x-side*.267, 1.815, 0), (.012, .46, .78), 'eeece0')
        for z in (-.37,.37):
            for y in (1.605,2.025):
                beam(gate, (x-side*.28,y,z),(.02,.03,.03),'816445')
    beam(gate, (0, 8.93, 0), (6.33, .32, 1.63), 'c5c3ba', trim=.025)
    beam(gate, (0, 9.10, 0), (6.355, .07, 1.68), '999990')
    return gate


def hope_tower():
    tower = shape('hopeTower')
    # 底面は地図の 4.4 × 4.0 に、上端は屋上の当たり判定に合わせる。
    stone, chalk, rail = 'd8d8d2', 'eeeee6', 'b4bdba'
    frame, glass = '394745', '57737e'
    beam(tower, (0,11.25,0),(4.22,25.50,3.77),stone)
    for s in (-1,1):
        beam(tower, (s*1.91,11.51,0),(.55,25.9,4.06),chalk,trim=.035)
        for y in (3.3,6.78,10.23,13.63,17.04,20.43,23.87):
            beam(tower, (s*1.91,y,0),(.558,.03,4.072),'a3a499')
        beam(tower, (s*2.194,10.9,-1.0),(.032,21.9,.64),rail)
        for y in (2.53,5.87,9.21,12.55,15.89,19.23):
            beam(tower, (s*2.216,y,-1.0),(.023,1.73,.43),glass)
    beam(tower, (0,24.018,0),(3.50,.09,3.91),'70756d')
    # 下層の細い横窓と、上層の格子の入った大きな窓を分けて作る。
    for s in (-1,1):
        beam(tower, (0,.76,1.91*s),(3.22,1.74,.14),'bebeb3')
        for y in (3.04,6.45,9.86,13.27):
            beam(tower, (0,y,1.91*s),(3.3,.54,.095),frame)
            beam(tower, (0,y,1.97*s),(3.18,.40,.043),glass)
            beam(tower, (0,y-.30,1.98*s),(3.33,.078,.15),rail)
            for x in (-.81,0,.81):
                beam(tower, (x,y,2*s),(.042,.43,.034),rail)
        for y in (15.72,19.05,22.65):
            tall = 1.56 if y > 21 else 2.70
            beam(tower, (0,y,1.917*s),(3.32,tall+.12,.11),frame)
            beam(tower, (0,y,1.987*s),(3.18,tall,.047),'526772' if y<21 else '657f89')
            count = 7 if y < 21 else 3
            for i in range(1,count):
                beam(tower, ((i/count-.5)*3.18,y,2.02*s),(.037,tall,.034),rail)
            for i in range(1,count):
                beam(tower, (0,y+(i/count-.5)*tall,2.04*s),(3.21,.038,.024),rail)
            beam(tower, (0,y-.5*tall-.1,1.98*s),(3.32,.085,.18),'d4d4c8')
    beam(tower, (0,1.16,1.99),(1.93,2.30,.18),frame)
    for x in (-.45,.45):
        beam(tower, (x,1.18,2.10),(.82,2.11,.07),glass)
        beam(tower, (x*.24,1.03,2.15),(.034,.56,.036),'c7b689')
    beam(tower, (0,2.40,2.16),(2.32,.12,.62),'848b83')
    beam(tower, (-1.62,25.04,.04),(.056,2.34,.056),'807f75')
    return tower


def bench():
    seat = shape('bench')
    iron = '344742'
    for s in (-1,1):
        x = .677*s
        beam(seat, (x,-.046,0),(.14,.17,.62),'9e9886',trim=.022)
        beam(seat, (x,.07,0),(.108,.066,.58),iron,trim=.014)
        beam(seat, (x,.376,0),(.082,.073,.55),iron,trim=.011)
        for j in (-1,1):
            beam(seat, (x,.225,.17*j),(.064,.33,.061),iron,-.20*j,trim=.011)
        beam(seat, (x,.629,-.294),(.066,.56,.060),iron,-.23,trim=.01)
    beam(seat, (0,.314,0),(1.37,.066,.063),'45564b')
    for k, ink in enumerate(('ac6234','c18143','b46b38','b9743a','be7b45')):
        beam(seat, (0,.431,k*.099-.198),(1.8,.055,.088),ink,trim=.015)
    for k, ink in enumerate(('ad6635','c98448','b87539')):
        beam(seat, (0,.574+.126*k,-.227-.03*k),(1.80,.112,.058),ink,-.23,trim=.014)
        for x in (-.677,.677):
            beam(seat, (x,.574+.126*k,-.196-.03*k),(.023,.023,.01),'765939')
    return seat


def stone_seat():
    # 野外礼拝堂。長さはゲーム内で列ごとに調整し、足元は地面に埋める。
    m = shape('stoneSeat')
    beam(m, (0, -.026, 0), (2.32, .68, .38), '979581', trim=.026)
    beam(m, (0, .285, 0), (2.34, .095, .391), '7a796b', trim=.025)
    beam(m, (0, .373, 0), (2.4, .088, .44), 'b5b4a1', trim=.024)
    beam(m, (0, .419, 0), (2.38, .014, .42), 'cecbb5', trim=.02)
    return m


def fence():
    post = shape('fence')
    beam(post, (0,.469,0),(.13,1.57,.13),'4d554a',trim=.016)
    beam(post, (0,1.261,0),(.143,.048,.143),'8a9083',trim=.018)
    for y in (.37,.74,1.124):
        beam(post, (0,y,.079),(.142,.061,.04),'697668')
    return post


def limb(model, path, sides, shades):
    """幹から剪定跡までを、曲がりを追って連続した輪でつなぐ。"""
    _, points, faces, colors = model
    base = len(points)
    for k, (x, y, z, radius) in enumerate(path):
        a, b = path[max(0,k-1)], path[min(k+1,len(path)-1)]
        u,v,w = [b[i]-a[i] for i in range(3)]
        length = (u*u+v*v+w*w)**.5
        u,v,w = u/length,v/length,w/length
        for i in range(sides):
            t = i*2*pi/sides
            dx, dz = radius*cos(t), radius*sin(t)
            dy = -u*dx-w*dz
            points.append((x+dx+u*dy/(1+v), -z-dz-w*dy/(1+v), y+dy))
            colors.append(shades[(i*3 + k + (k+i)%4) % len(shades)])
        if k > 0:
            m = base+(k-1)*sides
            for i in range(sides):
                j = (i+1) % sides
                faces.append((m+i,m+i+sides,m+j+sides,m+j))
    faces.append(tuple(base+i for i in range(sides)))
    faces.append(tuple(len(points)-i-1 for i in range(sides)))


def young_birch():
    # 更新したばかりの木。根元を細く、上の小枝は赤褐色にする。
    model = shape('youngBirch')
    bark = ['8c7156','b69d7f','9b8268','c1b19c','6a5741']
    twig = ['826148','76523a','9a694a']
    limb(model,[(0,-.22,0,.064),(0,.16,0,.052),(-.018,1.46,0,.043),
                (.034,2.12,0,.035),(-.04,2.7,.04,.026),(.04,3.45,.08,.009)],6,bark)
    for i in range(10):
        a = i*2.4
        h = 1.24+i*.2
        r = .49-.02*i
        x,z = r*cos(a),r*sin(a)
        base = -.012+.018*sin(8.6*h)
        limb(model,[(base,h,.018,.019),(.78*x,h+.29,.78*z,.013),
                    (x,h+.63-.023*i,z,.005)],4,twig)
    # 控え木と幹を二か所で結ぶ。支柱の下端は斜面に埋める。
    limb(model,[(.14,-.29,0,.047),(.14,1.71,0,.046),(.14,1.75,0,.039)],7,
         ['a8895f','b18b66','836849'])
    for h in (.69,1.34):
        beam(model,(.054,h,0),(.296,.075,.123),'503929',angle=.04,trim=.042)
    return model


def lilac():
    model = shape('lilacWood')
    bark = ['67513f','94816c','705e52','82756a']
    # 株元から少しずつ高さの異なる枝を分け、葉が落ちても枝先を残す。
    for i in range(7):
        a = i*2.4
        h = 1.3+.19*sin(i*4.8)
        x,z = .55*cos(a),.55*sin(a)
        limb(model,[(x*.14,-.19,z*.14,.044),(.3*x,.57,.3*z,.033),
                    (.74*x,1.02,.74*z,.021),(x,h,z,.014),(1.1*x,h+.21,1.1*z,.006)],4,bark)
        limb(model,[(.74*x,1.02,.74*z,.017),(.71*x-.45*z,h+.06,.71*z+.45*x,.01),
                    (.88*x-.61*z,h+.23,.88*z+.61*x,.004)],4,bark)
    limb(model,[(0,-.2,0,.047),(.05,1.1,0,.023),(0,1.88,-.09,.01)],5,bark)
    return model


def plane_tree():
    # すらりとした斑の幹。切り戻した枝のこぶから複数の細枝が立つ。
    wood, tips = shape('planeTree'), shape('planeTips')
    trunk, twigs = shape('planeDistant'), shape('planeSprays')
    bark = ['918573','716753','b6a98b','978873','b9af8e','756c58','918777']
    branch = ['8b7c67','72634f','93836e','695f4e','83725c']
    stem = [(0,-.31,0,.31), (0,.06,0,.255), (.02,.39,.01,.187),
               (-.04,1.76,.01,.154), (.03,2.43,.02,.158), (.045,2.97,.03,.133),
               (-.10,3.68,.01,.123), (.08,4.53,.03,.093),
               (.15,5.14,.0,.112), (.13,5.24,0,.078)]
    limb(wood, stem, 9, bark)
    limb(trunk, [stem[i] for i in (0,2,3,5,6,7,9)], 5, bark)
    joints = [(.13,5.19,0)]
    for n in range(7):
        a = n*2.4+.1
        c, s = cos(a), sin(a)
        h = 2.04 + n*.363
        radius = 1.38 - n*.094
        x, y, z = c*radius,h+1.02+.17*sin(n*5),s*radius
        limb(wood,[(0,h,0,.094-n*.004),(.41*c,h+.22,.41*s,.083-n*.003),
                   (.68*x,h+.49,.68*z,.068),(.95*x,y-.22,.95*z,.055),
                   (x,y,z,.105),(x,y+.126,z,.07)],6,branch)
        limb(trunk,[(0,h,0,.115-n*.004),(.68*x,h+.49,.68*z,.084),
                    (x,y+.10,z,.10)],3,branch)
        joints.append((x,y+.08,z))
    for n,(x,y,z) in enumerate(joints):
        for j in range(7):
            a = j*2.4 + n*.71
            h = 1.16+.33*cos(j*2.1+n) - .035*j
            dx,dz = (.27+j*.094)*cos(a)+x*.24,(.27+j*.094)*sin(a)+z*.24
            # 剪定直後の切り口に集まり、枝の途中から少しずつ上を向く。
            u, v = .13*cos(n+j*1.3), .11*sin(n-j*1.5)
            fork = (x+.72*dx+u*.55, y+.48*h, z+.68*dz+v*.63)
            limb(tips, [(x,y-.077,z,.024), (*fork,.015),
                        (x+dx+u,y+.79*h,z+dz,.009), (x+dx+.63*u,y+h,z+dz+v,.003)],
                 3,['615343','867162','655947'])
            limb(tips,[(*fork,.011), (x+dx+v*2.7,y+.77*h,z+dz-u*1.8,.006),
                       (x+dx+v*4,y+.94*h,z+dz-u*3.2,.002)],3,['75604a'])
            # 遠くでは細枝の分岐を省き、同じ位置の枝先まで三角すいでつなぐ。
            _, points, faces, colors = twigs
            base = len(points)
            for a in (0,2*pi/3,4*pi/3):
                points.append((x+.031*cos(a),-z+.031*sin(a),y+.018))
                colors.append('75604a')
            points.append((x+dx+.63*u,-z-dz-v,y+h))
            colors.append('655947')
            for k in range(3):
                faces.append((base+k,base+(k+1)%3,base+3))
        limb(tips,[(x,y-.04,z,.115),(x,y+.054,z,.088),(x-.02,y+.089,z,.037)],
             6,['c5d0d8','ebf1f7','e5ebf1'])
    return wood,tips,trunk,twigs


def barn_frame():
    # 2026年11月の実習農場。赤い鉄骨と、組み上がった屋根を遠くからも区別できる形に。
    # GLB の原点は平面の中央、軒の高さ。基礎は敷地の高低差約2mを覆う。
    m = shape('barnFrame')
    post, rail, shade, concrete = 'ad5b42', 'b86849', '783c33', 'bdb8a9'
    beam(m,(0,-8.1,0),(56.4,2.58,39.6),concrete)
    beam(m,(0,-6.79,0),(56.42,.21,39.62),'d9d5c7')
    beam(m,(0,-6.98,0),(56.52,.11,39.72),'868983')
    # つなぎ梁、屋根の小梁、ひさし。棟は長辺に平行、中央の高さは4m。
    pitch = .1993373  # atan(4/19.8)
    for s in (-1,1):
        beam(m,(0,-.29,s*19.66),(56.38,.46,.24),rail)
        beam(m,(0,-3.94,s*19.69),(56.38,.26,.22),post)
        beam(m,(0,-4.14,s*19.69),(56.38,.14,.28),shade)
        beam(m,(0,-6.05,s*19.74),(56.38,1.28,.12),'e1ded0')
        beam(m,(0,-5.36,s*19.74),(56.36,.075,.18),'768578')
        beam(m,(0,-6.05,s*19.807),(56.35,.126,.028),'d2a451')
        for j in range(1,7):
            beam(m,(0,3.73-j*.64,s*j*3.168),(56.82,.19,.16),post,s*pitch)
        beam(m,(0,1.89,s*10.09),(57.2,.13,20.6),'b4c4c5',s*pitch)
        # 鉄板の継ぎ目。遠くで細かい縞がちらつかないよう間隔をあける。
        for i in range(-8,9):
            beam(m,(i*3.36,1.964,s*10.106),(.063,.049,20.55),'90a5a9',s*pitch)
        beam(m,(0,-.197,s*20.15),(57.2,.24,.13),'778987')
        for x in (-28.44,28.44):
            beam(m,(x,1.89,s*10.09),(.26,.27,20.6),'ede8d8',s*pitch)
    beam(m,(0,3.95,0),(57.32,.155,.49),'738188')
    beam(m,(0,3.7,0),(56.32,.24,.24),shade)
    # 九つの柱列。手前を吹き抜けにし、内部の梁が奥まで見えるようにする。
    for i in range(9):
        x = (i-4)*7
        beam(m,(x,-.59,0),(.18,.19,39.4),shade)
        for s in (-1,1):
            beam(m,(x,-3.41,s*19.58),(.32,6.78,.32),post)
            beam(m,(x,-6.43,s*19.58),(.51,.57,.48),'8e8981')
            beam(m,(x,1.64,s*9.96),(.24,.34,20.29),rail,s*pitch)
            beam(m,(x,-2.659,s*10.3),(.27,8.24,.23),post)
            if i in (0,8):
                beam(m,(x,-1.94,s*5.1),(.22,9.48,.22),post)
                beam(m,(x,-5.95,s*9.8),(.16,1.48,19.64),'d1d4c9')
                beam(m,(x,-3.94,s*9.8),(.19,.23,19.68),rail)
                beam(m,(x,.94,s*7.7),(.15,.15,6.02),'964731',s*.531)
                beam(m,(x,1.38,s*3.35),(.15,.15,5.31),'964731',s*.835)
                beam(m,(x,-3.995,s*15),(.14,.15,10.83),shade,s*.491)
    beam(m,(0,-3.78,-16.74),(56,.19,5.82),'afb2ac')
    beam(m,(0,-4.0,-13.9),(56,.27,.18),rail)
    return m


def export_scene(dest, models=None):
    if models is None:
        models = (narrow_gate(), hope_tower(), bench(), stone_seat(), fence(), *plane_tree(),
                  young_birch(), lilac(), barn_frame())
    objects = bpy.data.collections.new('構内の目印')
    created = [objects]
    try:
        bpy.context.scene.collection.children.link(objects)
        for model in models:
            ob = bpy.data.objects.new(model[0], make_mesh(model, created))
            created.append(ob)
            objects.objects.link(ob)
        bpy.context.view_layer.update()
        props = bpy.ops.export_scene.gltf.get_rna_type().properties
        def option(key, value):
            return next(i.identifier for i in props[key].enum_items if i.identifier == value)
        result = bpy.ops.export_scene.gltf(
            filepath=str(dest), collection=objects.name, check_existing=False,
            export_animations=False, export_yup=True, export_normals=False,
            export_materials=option('export_materials','NONE'),
            export_vertex_color=option('export_vertex_color','ACTIVE'))
        print(result)
    finally:
        bpy.data.batch_remove(ids=created)
    binary = dest.read_bytes()
    header, = struct.unpack_from('<I',binary,12)
    info = json.loads(binary[20:20+header])
    assert len(info['meshes']) == len(models)
    for mesh in info['meshes']:
        attributes = mesh['primitives'][0]['attributes']
        assert 'COLOR_0' in attributes and 'POSITION' in attributes, attributes
    print('landmarks', len(binary), 'bytes')


if __name__ == '__main__':
    export_scene(Path(__file__).resolve().parents[2] / 'assets/models/landmarks.glb')
