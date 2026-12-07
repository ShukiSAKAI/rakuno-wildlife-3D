# Meshy などで作った 3D モデルを、ゲーム用のローポリに整えて glb で書き出す（Blender で動かす）。
#
# 使い方（コマンドプロンプトで）:
#   blender -b -P scripts/blender/lowpoly.py -- 入力.glb 出力.glb [--height 1.5] [--tris 2500] [--yaw 0] [--tex 512] [--smooth]
#
#   --height  足元から頭のてっぺんまでの高さ (m)。牛は 1.5 くらい
#   --tris    三角形の数の目標。少ないほど軽く、角ばる（スマホ向けは 1500〜4000）
#             注意: Meshy の色付きモデルは模様の貼り方が細かく分かれているので、減らすと白いひびが出る。
#             そのときは 99999 にして減らさずに使う（牛は 1 万ほどでも数頭ならスマホで動く）
#   --yaw     向きを直す角度（度）。ゲームでは「正面が -Z」。横を向いていたら 90 や -90 を試す
#   --tex     模様の画像の一辺の大きさ（ピクセル）
#   --smooth  面をなめらかに見せる（付けないと、ローポリらしい角ばった面になる）
import sys, math, argparse
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("dst")
ap.add_argument("--height", type=float, default=1.5)
ap.add_argument("--tris", type=int, default=2500)
ap.add_argument("--yaw", type=float, default=0.0)
ap.add_argument("--tex", type=int, default=512)
ap.add_argument("--smooth", action="store_true")
a = ap.parse_args(argv)

# 空の場面から始めて、元のモデルを読み込む
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a.src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
if not meshes:
    sys.exit("メッシュが見つかりません: " + a.src)

# 部品を1つにまとめる（読み込み時の親子の変形も反映する）
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
for o in list(bpy.context.scene.objects):
    if o != obj:
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# 三角形の数を目標まで減らす
tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
if tris > a.tris:
    mod = obj.modifiers.new("lowpoly", "DECIMATE")
    mod.ratio = a.tris / tris
    bpy.ops.object.modifier_apply(modifier=mod.name)
after = sum(len(p.vertices) - 2 for p in obj.data.polygons)

# 面の見え方: 既定は角ばった面（ローポリらしく）
for p in obj.data.polygons:
    p.use_smooth = a.smooth

# 向き（Blender の Z 軸まわり）と大きさをそろえ、足元を原点、中心を真上に置く
obj.rotation_euler = (0, 0, math.radians(a.yaw))
bpy.ops.object.transform_apply(rotation=True)
bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
h = max(v.z for v in bb) - min(v.z for v in bb)
s = a.height / h if h > 0 else 1
obj.scale = (s, s, s)
bpy.ops.object.transform_apply(scale=True)
bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
cx = (max(v.x for v in bb) + min(v.x for v in bb)) / 2
cy = (max(v.y for v in bb) + min(v.y for v in bb)) / 2
obj.location = (-cx, -cy, -min(v.z for v in bb))
bpy.ops.object.transform_apply(location=True)

# 模様の画像を小さくする（スマホで読み込みを軽く）
for img in bpy.data.images:
    if img.size[0] > a.tex or img.size[1] > a.tex:
        k = a.tex / max(img.size)
        img.scale(max(1, int(img.size[0] * k)), max(1, int(img.size[1] * k)))

bpy.ops.export_scene.gltf(filepath=a.dst, export_format="GLB", use_selection=False,
                          export_apply=True, export_image_format="JPEG", export_animations=False)
print(f"書き出しました: {a.dst}（三角形 {tris} → {after}、高さ {a.height} m）")
