# field_tailor.py と各部の型紙に続けて使う書き出し部分。新規のコレクションだけを指定する。
OUTPUT = "//field-tailor.glb"

def export_studio(dest):
    scene = bpy.context.scene
    parts=bpy.data.collections.new("いきもの散歩 仕立ての型紙")
    scene.collection.children.link(parts)
    created=[parts]
    totals=[0,0]
    prop=bpy.types.Attribute.bl_rna.properties
    def identifiers(k):
        return {p.identifier for p in prop[k].enum_items}
    kind=next(s for s in identifiers('data_type') if s=='FLOAT')
    domain=next(s for s in identifiers('domain') if s=='POINT')
    try:
        materials=[]
        for c in SWATCH:
            m=bpy.data.materials.new("布見本 "+c)
            created.append(m)
            if not m.use_nodes: m.use_nodes=True
            bsdf=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
            rgba=[(int(c[k:k+2],16)/255)**2.2 for k in (0,2,4)]+[1]
            bsdf.inputs["Base Color"].default_value=rgba
            bsdf.inputs["Roughness"].default_value=.82
            m.diffuse_color=rgba
            materials.append(m)
        for i,(key,(verts,polys,tints)) in enumerate(PARTS.items()):
            me=bpy.data.meshes.new("型紙 "+key)
            created.append(me)
            me.from_pydata([(x*MM,-z*MM,y*MM) for x,y,z in verts],[],polys)
            if me.validate(verbose=False):
                raise ValueError("不正な面 "+key)
            me.update()
            me.calc_loop_triangles()
            attr=me.attributes.new("_WEAVE",kind,domain)
            attr.data.foreach_set("value",[a*256+b for a,b in tints])
            slot={}
            for face in me.polygons:
                ink=tints[face.vertices[0]][0]
                if ink not in slot:
                    slot[ink]=len(slot)
                    me.materials.append(materials[ink])
                face.material_index=slot[ink]
                face.use_smooth=True
            ob=bpy.data.objects.new("field_"+key,me)
            created.append(ob)
            parts.objects.link(ob)
            ob.location=((i%12)*.9,0,-(i//12)*3)
            totals[0]+=len(verts)
            totals[1]+=len(me.loop_triangles)
        bpy.context.view_layer.update()
        args=dict(filepath=dest,check_existing=False,collection=parts.name,
                  export_animations=False, export_attributes=True,export_yup=True)
        print(bpy.ops.export_scene.gltf(**args))
        print(len(PARTS),"parts",totals[0],"vertices",totals[1],"triangles")
    finally:
        # この実行で作ったデータのみを片付ける。利用者のシーンや保存先は維持。
        bpy.data.batch_remove(ids=created)

export_studio(OUTPUT)
