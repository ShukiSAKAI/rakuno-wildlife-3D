"""確認用の第2稿から散歩用のモデルを作る。原本と色は保持し、曲面の分割と翅の画像を軽くする。"""
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "model-src/birch-preview/v2"
DEST = ROOT / "assets/models/wildlife"
BIRDS = "hobby needletail sparrowhawk kite buzzard snowtit crow stonechat skylark coaltit mandarin shijukara yamagara gojukara"
BUTTERFLIES = "cabbage peacock swallowtail maackii"


def export(kind):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(SOURCE / (kind + ".glb")))
    imported = list(bpy.context.selected_objects)
    insect = kind in BUTTERFLIES.split()
    for node in imported:
        if node.type != 'MESH':
            continue
        if insect and 'Wing' in node.name:
            image = next(n.image for n in node.active_material.node_tree.nodes if n.type == 'TEX_IMAGE')
            if image.size[0] > 512:
                image.scale(512, round(512 * image.size[1] / image.size[0]))
                image.pack()
            continue
        mod = node.modifiers.new("軽量化", 'DECIMATE')
        mod.ratio = .17 if insect else .22 if kind in BIRDS.split()[:5] else .20
        if node.name.endswith("Feet"):
            mod.ratio = .34
    bpy.ops.export_scene.gltf(filepath=str(DEST / (kind + '.glb')), use_selection=True,
        export_apply=True, export_animations=False, export_vertex_color='ACTIVE', export_materials='EXPORT',
        export_texcoords=insect, export_image_format='JPEG', export_jpeg_quality=86)


if __name__ == "__main__" and bpy.app.background:
    DEST.mkdir(exist_ok=True, parents=True)
    for species in (BIRDS + " " + BUTTERFLIES).split():
        export(species)
