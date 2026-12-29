# Rút cây, bụi, đá từ Quaternius "Stylized Nature MegaKit" (CC0) thành một tệp nhẹ cho game.
# python scripts/vuon-thu/cay.py "<thư mục glTF của bộ gốc>"
import json, sys, struct, pathlib
import numpy as np
from PIL import Image
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parents[2] / 'public/vuon-thu/cay'
PICK = {'cay1': 'CommonTree_3', 'cay2': 'CommonTree_5', 'thong': 'Pine_5', 'thong2': 'Pine_4', 'bui': 'Bush_Common', 'buihoa': 'Bush_Common_Flowers', 'hoa': 'Flower_3_Group', 'duongxi': 'Fern_1', 'co': 'Grass_Wispy_Tall', 'da1': 'Rock_Medium_1', 'da2': 'Rock_Medium_2', 'da3': 'Rock_Medium_3'}
MAT = {'Bark_NormalTree': 'vo', 'Leaves_NormalTree': 'la', 'Leaves_TwistedTree': 'la', 'Leaves_Pine': 'lathong', 'Flowers': 'hoa', 'Leaves': 'la2', 'Grass': 'co', 'Rocks': 'da'}
TYPE = {5121: 'u1', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; NUM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
blob, meta = bytearray(), {}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for name, f in PICK.items():
    g = json.loads((src / (f + '.gltf')).read_text()); b = (src / g['buffers'][0]['uri']).read_bytes()
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = np.dtype(TYPE[a['componentType']]); n = NUM[a['type']]; at = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', t.itemsize * n)
        raw = np.frombuffer(b, 'u1', count=st * (a['count'] - 1) + t.itemsize * n, offset=at)
        return np.lib.stride_tricks.as_strided(raw, (a['count'], t.itemsize * n), (st, 1)).copy().view(t).reshape(a['count'], n)
    parts = []
    for p in g['meshes'][0]['primitives']:
        A = p['attributes']; pos = acc(A['POSITION']).astype('f4'); nor = np.clip(np.round(acc(A['NORMAL']) * 127), -127, 127).astype('i1'); uv = acc(A['TEXCOORD_0']).astype('f4'); idx = acc(p['indices']).astype('u2')
        parts.append({'m': MAT[g['materials'][p['material']]['name']], 'n': len(pos), 'c': idx.size, 'p': put(pos), 'k': put(np.pad(nor, ((0, 0), (0, 1)))), 'u': put(uv), 'i': put(idx)})
    meta[name] = parts; print(name, [(q['m'], q['n'], q['c'] // 3) for q in parts])
out.mkdir(parents=True, exist_ok=True); (out / 'cay.bin').write_bytes(blob); (out / 'cay.json').write_text(json.dumps(meta, separators=(',', ':')))
for f, name, size in [('Leaves_NormalTree', 'la', 512), ('Leaf_Pine_C', 'lathong', 512), ('Bark_NormalTree', 'vo', 512), ('Rocks_Diffuse', 'da', 512), ('Leaves', 'la2', 1024), ('Flowers', 'hoa', 512)]:
    i = Image.open(src / (f + '.png')); i = i.convert('RGBA' if name not in ('vo', 'da') else 'RGB').resize((size, size), Image.LANCZOS)
    if name in ('la', 'lathong'): i = Image.merge('RGBA', [Image.new('L', i.size, 255)] * 3 + [i.getchannel('A')])  # chỉ giữ hình lá, màu nhuộm trong game
    i.save(out / (name + '.webp'), quality=84, exact=True, method=6)
print(len(blob) // 1024, 'KB', {p.name: p.stat().st_size // 1024 for p in out.iterdir()})
