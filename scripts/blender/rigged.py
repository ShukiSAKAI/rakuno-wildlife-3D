# Meshy などで作った「骨と動き付き」の 3D モデルを、ゲーム用に整えて glb で書き出す（Blender で動かす）。
# 骨を壊さないよう、部品をまとめたり三角形を減らしたりはしない。
#
# 使い方（コマンドプロンプトで）:
#   blender -b -P scripts/blender/rigged.py -- 入力.glb 出力.glb [--height 1.85] [--tex 1024] [--head head]
#
#   --height  足元から頭のてっぺんまでの高さ (m)
#   --tex     模様の画像の一辺の大きさ（ピクセル）
#   --head    頭の骨の名前。この骨が向く側を、ゲームの正面（-Z）に自動でそろえる
import sys, math, argparse
import bpy
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("dst")
ap.add_argument("--height", type=float, default=1.85)
ap.add_argument("--tex", type=int, default=1024)
ap.add_argument("--head", default="head")
a = ap.parse_args(argv)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a.src)
scene = bpy.context.scene

arm = next((o for o in scene.objects if o.type == "ARMATURE"), None)
if arm is None:
    sys.exit("骨（アーマチュア）が見つかりません: " + a.src)

# 骨につながっていない余分な物（生成サービスが混ぜた球など）を消す
for o in list(scene.objects):
    if o is arm:
        continue
    p = o
    while p.parent and p.parent is not arm:
        p = p.parent
    if p.parent is not arm and o.parent is not arm:
        bpy.data.objects.remove(o, do_unlink=True)

# いちばん上の親（骨の親が空の物なら、それ）を回して縮める
top = arm
while top.parent:
    top = top.parent

def world_box():
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in scene.objects:
        if o.type == "MESH":
            ev = o.evaluated_get(dg)
            pts += [ev.matrix_world @ v.co for v in ev.data.vertices]
    return pts

bpy.context.view_layer.update()
# 向き: 頭の骨が体の中心から見てどちらにあるかで、Blender の +Y（ゲームの -Z）へ回す
pts = world_box()
cx = sum(p.x for p in pts) / len(pts); cy = sum(p.y for p in pts) / len(pts)
hb = arm.pose.bones.get(a.head)
if hb is None:
    sys.exit("頭の骨が見つかりません: " + a.head)
hp = arm.matrix_world @ hb.head
yaw = math.atan2(hp.y - cy, hp.x - cx)
turn = round((math.pi / 2 - yaw) / (math.pi / 2)) * (math.pi / 2)  # 90 度きざみ（頭が少し横にずれていても斜めにしない）
top.matrix_world = Matrix.Rotation(turn, 4, "Z") @ top.matrix_world
bpy.context.view_layer.update()

# 大きさ: 高さを合わせ、足元を原点、中心を真上に
pts = world_box()
h = max(p.z for p in pts) - min(p.z for p in pts)
s = a.height / h if h > 0 else 1
top.matrix_world = Matrix.Scale(s, 4) @ top.matrix_world
bpy.context.view_layer.update()
pts = world_box()
off = Vector(((max(p.x for p in pts) + min(p.x for p in pts)) / 2,
              (max(p.y for p in pts) + min(p.y for p in pts)) / 2,
              min(p.z for p in pts)))
top.matrix_world = Matrix.Translation(-off) @ top.matrix_world
bpy.context.view_layer.update()

# 模様の画像を小さくする
for img in bpy.data.images:
    if img.size[0] > a.tex or img.size[1] > a.tex:
        k = a.tex / max(img.size)
        img.scale(max(1, int(img.size[0] * k)), max(1, int(img.size[1] * k)))

bpy.ops.export_scene.gltf(filepath=a.dst, export_format="GLB", export_image_format="JPEG",
                          export_animations=True, export_skins=True)
pts = world_box()
print(f"書き出しました: {a.dst}（回転 {math.degrees(turn):.0f} 度、高さ {a.height} m、"
      f"幅 {max(p.x for p in pts)-min(p.x for p in pts):.2f} m、長さ {max(p.y for p in pts)-min(p.y for p in pts):.2f} m、"
      f"動き {[x.name for x in bpy.data.actions]}）")
