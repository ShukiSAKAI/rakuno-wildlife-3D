"""相棒の配信用データで、毛並みの座標と色を標準の正規化整数で保存する。"""
import json
import struct


def pack_colors(path):
    # この制作スクリプトで書き出した単一バッファの GLB が対象。
    raw = path.read_bytes()
    header_size, = struct.unpack_from('<I',raw,12)
    model = json.loads(raw[20:20+header_size])
    binary = memoryview(raw)[28+header_size:]
    views = model['bufferViews']
    accessors = model['accessors']
    assert len(model['buffers']) == 1 and len(accessors) == len(views)
    assert len({a['bufferView'] for a in accessors}) == len(views)
    chunks = [binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in views]

    def shrink(index,uv):
        attr = accessors[index]
        i = attr['bufferView']
        assert 'byteStride' not in views[i] and not attr.get('byteOffset',0)
        assert attr['count']*8 == len(chunks[i])
        if uv:
            # 768px のテクスチャで丸め誤差は最大 0.006px。
            assert attr['componentType']==5126 and attr['type']=='VEC2'
            coords = [round(v*65535) for (v,) in struct.iter_unpack('<f', chunks[i])]
            chunks[i] = struct.pack(f'<{len(coords)}H', *coords)
            attr['componentType'] = 5123
        else:
            assert attr['componentType']==5123 and attr['normalized'] and attr['type']=='VEC4'
            chunks[i] = bytes((c+128)//257 for (c,) in struct.iter_unpack('<H', chunks[i]))
            attr['componentType'] = 5121
        attr['normalized'] = True

    for mesh in model['meshes']:
        for prim in mesh['primitives']:
            shrink(prim['attributes']['TEXCOORD_0'],True)
            shrink(prim['attributes']['COLOR_0'],False)
    data = bytearray()
    for view,chunk in zip(views,chunks):
        view.update(byteOffset=len(data),byteLength=len(chunk))
        data.extend(chunk)
        data.extend(b'\0'*(-len(data)%4))
    model['buffers'][0]['byteLength'] = len(data)
    header = json.dumps(model,separators=(',',':'),ensure_ascii=False).encode('utf-8')
    header += b' '*(-len(header)%4)
    size = 28+len(header)+len(data)
    path.write_bytes(struct.pack('<4sIII4s', b'glTF',2,size,len(header),b'JSON')+header
                     +struct.pack('<I4s',len(data),b'BIN\0')+data)
