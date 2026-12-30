# python3 dung.py <thư mục ra>: dựng mô hình bảy loại quân bằng Blender (bpy), ghi ra quan.bin + quan.json.
# Trục: x sang trái nhân vật, y lên, z ra trước. Đơn vị mét. Xương không xoay sẵn nên trang web chỉ việc quay quanh trục x, y, z.
import sys, json, math, numpy as np, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
out = sys.argv[1]; here = __file__.rsplit('/', 3)[0]
DAU, TAY, GIAP, VAI, DA, THEP, GO, MAY, DAVOI, LONG, GAM, TOC, DONG = range(13)
MAIN, DARK, TRIM = 1, 2, 3   # màu theo phe, 0 là màu ghi thẳng
A = lambda *a: np.array(a, float)
def rot(ax, a):
    c, s = math.cos(a), math.sin(a)
    return {'x': A([1, 0, 0], [0, c, -s], [0, s, c]), 'y': A([c, 0, s], [0, 1, 0], [-s, 0, c]), 'z': A([c, -s, 0], [s, c, 0], [0, 0, 1])}[ax]
def srgb(h): h = h.lstrip('#'); return A(*[int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])**2.2
def spline(P, n):
    P = np.asarray(P, float); m = len(P) - 1; o = []
    for t in np.linspace(0, m, n):
        i = min(int(t), m - 1); f = t - i; p = [P[max(0, i - 1)], P[i], P[i + 1], P[min(m, i + 2)]]
        o.append(.5 * (2 * p[1] + (p[2] - p[0]) * f + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * f * f + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * f**3))
    return np.array(o)

class Hinh:
    def __init__(s, bones): s.v, s.uv, s.la, s.co, s.w, s.f = [], [], [], [], [], []; s.n = 0; s.bones = bones; s.id = {b[0]: i for i, b in enumerate(bones)}
    def add(s, v, f, uv, layer, color='#ffffff', team=0, w='goc'):
        v = np.asarray(v, float); k = len(v); W = np.zeros((k, len(s.bones)))
        if isinstance(w, str): W[:, s.id[w]] = 1
        else: W[:, :w.shape[1]] = w
        s.v.append(v); s.uv.append(np.asarray(uv, float)); s.la.append(np.full(k, layer)); c = srgb(color) if isinstance(color, str) else color
        s.co.append(np.c_[np.broadcast_to(c, (k, 3)), np.full(k, team)]); s.w.append(W); s.f += [[i + s.n for i in q] for q in f]; s.n += k
    # Ống nối các vòng: grid (hàng, cột, 3)
    def grid(s, G, layer, color='#ffffff', team=0, w='goc', tile=(1, 1), close=True, cap=False, flip=False):
        r, c = G.shape[:2]; G2 = np.concatenate([G, G[:, :1]], 1) if close else G; c2 = G2.shape[1]
        ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G2.mean(1) if close else G2[:, c2 // 2], axis=0), axis=1))]
        uv = np.stack(np.broadcast_arrays(np.linspace(0, tile[0], c2)[None], (ln / max(ln[-1], 1e-6) * tile[1])[:, None]), -1).reshape(-1, 2)
        f = [[i * c2 + j, i * c2 + j + 1, (i + 1) * c2 + j + 1, (i + 1) * c2 + j] for i in range(r - 1) for j in range(c2 - 1)]
        if isinstance(w, np.ndarray) and w.ndim == 3: w = (np.concatenate([w, w[:, :1]], 1) if close else w).reshape(r * c2, -1)
        V = G2.reshape(-1, 3)
        if cap:
            for e in (0, r - 1):
                m = len(V); V = np.r_[V, G2[e].mean(0)[None]]; uv = np.r_[uv, uv[e * c2][None] + .1]; f += [[e * c2 + j + (e == 0), e * c2 + j + (e != 0), m] for j in range(c2 - 1)]
                if isinstance(w, np.ndarray): w = np.r_[w, w[e * c2][None]]
        s.add(V, [q[::-1] for q in f] if flip else f, uv, layer, color, team, w)
    def loft(s, path, rad, layer, n=10, seg=None, smooth=True, **k): s.grid(loft(path, rad, n, seg, smooth), layer, cap=k.pop('cap', True), **k)
    def lathe(s, prof, at, layer, n=20, R=None, **k):
        a = np.linspace(0, 2 * np.pi, n, endpoint=False); G = np.array([[[r * math.sin(t), y, r * math.cos(t)] for t in a] for r, y in prof])
        if R is not None: G = G @ R.T
        s.grid(G + A(*at), layer, **k)
    def box(s, size, at, layer, R=None, tile=1, **k):
        h = A(*size) / 2; P, f, uv = [], [], []
        for ax in range(3):
            for sg in (-1, 1):
                b, c = (ax + 1) % 3, (ax + 2) % 3; m = len(P)
                for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1)): x = np.zeros(3); x[ax], x[b], x[c] = sg * h[ax], p * h[b], q * h[c]; P.append(x); uv.append([(p + 1) * h[b] * tile, (q + 1) * h[c] * tile])
                f.append([m, m + 1, m + 2, m + 3] if sg > 0 else [m + 3, m + 2, m + 1, m])
        P = np.array(P); P = P @ R.T if R is not None else P; s.add(P + A(*at), f, uv, layer, **k)

def loft(path, rad, n=10, seg=None, smooth=True):
    path = np.asarray(path, float); rad = np.asarray([(r, r) if np.isscalar(r) else r for r in rad], float); seg = seg or (len(path) - 1) * 4 + 1
    if smooth: path, rad = spline(path, seg), np.maximum(spline(rad, seg), .002)
    T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; side = A(1, 0, 0) if abs(T[:, 0]).mean() < .7 else A(0, 0, 1); G = []
    for p, r, t in zip(path, rad, T):
        x = side - t * side.dot(t); x /= np.linalg.norm(x); y = np.cross(t, x)
        G.append([p + x * r[0] * math.cos(a) + y * r[1] * math.sin(a) for a in np.linspace(0, 2 * np.pi, n, endpoint=False)])
    return np.array(G)

# ---------- Thân người ----------
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=here + '/public/nguoi/nam4-x.glb')
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups)
Y = lambda p: A(p[0], p[2], -p[1])
order = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [s + x for s in 'LR' for x in ('_Clavicle', '_UpperArm', '_Forearm', '_Hand')] + [s + x for s in 'LR' for x in ('_Thigh', '_Calf', '_Foot')]
BONES = [[n, arm.data.bones[n].parent.name if arm.data.bones[n].parent else None, Y(arm.data.bones[n].head_local)] for n in order]
BI = {b[0]: i for i, b in enumerate(BONES)}; J = {b[0]: b[2] for b in BONES}
me = body.data; BV = np.array([Y(body.matrix_world @ v.co) for v in me.vertices]); BW = np.zeros((len(BV), len(order))); gn = {g.index: g.name for g in body.vertex_groups}
for v in me.vertices:
    for g in v.groups:
        if gn[g.group] in BI: BW[v.index, BI[gn[g.group]]] = g.weight
BW /= BW.sum(1)[:, None]; uvl = me.uv_layers.active.data
tree = BVHTree.FromPolygons([Vector(v) for v in BV], [list(p.vertices) for p in me.polygons]); kd = KDTree(len(BV))
for i, v in enumerate(BV): kd.insert(Vector(v), i)
kd.balance()
def near(P, skip=()):
    W = []
    for p in P.reshape(-1, 3):
        w = sum(BW[i] / (d + .01) for _, i, d in kd.find_n(Vector(p), 5)).copy()
        for b in skip: w[BI[b]] = 0
        W.append(w / max(w.sum(), 1e-6))
    return np.array(W).reshape(*P.shape[:-1], -1)
def cast(o, d, far):
    # Mặt ngoài cùng của thân theo hướng d
    h = tree.ray_cast(Vector(o + d * far), Vector(-d), far); return far - h[3] if h[0] else None
def wrap(rows, off, n=26, far=.24):
    # Lớp áo ôm theo thân: rows = [(y, tâm z)], off = độ hở theo hàng
    G = []
    for (y, cz), o in zip(rows, off):
        r = []
        for a in np.linspace(0, 2 * np.pi, n, endpoint=False):
            d = A(math.sin(a), 0, math.cos(a)); q = cast(A(0, y, cz), d, far); r.append(q)
        ok = [q for q in r if q]; m = np.mean(ok) if ok else .12; r = np.array([q or m for q in r]); r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4 + o
        G.append([A(math.sin(a) * q, y, cz + math.cos(a) * q) for a, q in zip(np.linspace(0, 2 * np.pi, n, endpoint=False), r)])
    return np.array(G)

SK = '#ffffff'
# Lòng bàn tay: trục cán vũ khí đi qua NAM[s], hướng TRUC[s] khi chưa tạo dáng
NAM, TRUC, _tay = {}, {}, {}
for s_ in 'LR':
    d_ = J[s_ + '_Hand'] - J[s_ + '_Forearm']; d_ /= np.linalg.norm(d_); n_ = A(0, 1, 0) - d_ * d_[1]; n_ /= np.linalg.norm(n_); e_ = np.cross(d_, n_); _tay[s_] = (d_, n_, e_); NAM[s_] = J[s_ + '_Hand'] + d_ * .082 - n_ * .034; TRUC[s_] = e_ * (1 if e_[2] > 0 else -1)
def nam_lai(p, s):
    d, n, e = _tay[s]; q = p - J[s + '_Hand']; t, y, z = q @ d, q @ n, q @ e
    if t <= .082: return p
    a = min((t - .082) / .036, 3.7); g = max(y + .034, .017) * (1 - .06 * a); return J[s + '_Hand'] + d * (.082 + g * math.sin(a)) + n * (-.034 + g * math.cos(a)) + e * z
def nam(P, s, d):
    # Xoay cổ tay cho nắm tay ôm đúng hướng cán
    M = {}
    for n, p, q in BONES:
        R = np.eye(3)
        for ax, a in P.get(n, []): R = rot(ax, a) @ R
        M[n] = (M[p] if p in M else np.eye(3)) @ R
    d = A(*d); d /= np.linalg.norm(d); a, b = TRUC[s], M[s + '_Forearm'].T @ d
    if a.dot(b) < -.2: b = -b
    v = np.cross(a, b); c = a.dot(b); K = A([0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]); P[s + '_Hand'] = [('m', np.eye(3) + K + K @ K / (1 + c + 1e-9))]; return P
def tam(h, s): return h.M[s + '_Hand'] @ (NAM[s] - J[s + '_Hand']) + h.H[s + '_Hand']
def human(h, cloth=('#ffffff', MAIN), pants=('#6b5a48', 0), boots='#2c2019', puff=.01):
    F = {}
    for p in me.polygons:
        us = [uvl[l].uv for l in p.loop_indices]; cu = sum(u.x for u in us) / len(us); w = BW[list(p.vertices)].sum(0); b = order[int(w.argmax())]; y = BV[list(p.vertices)][:, 1].mean()
        if cu > 2 / 3: continue
        if cu < 1 / 3 and y > 1.515 and abs(BV[list(p.vertices)][:, 0]).mean() < .1: continue
        k = 'dau' if cu > 1 / 3 else 'tay' if 'Hand' in b else 'ung' if y < .36 else 'quan' if y < 1.0 and 'arm' not in b.lower() and 'Hand' not in b else 'ao'
        F.setdefault(k, []).append((list(p.vertices), [(u.x, u.y) for u in us]))
    for k, fs in F.items():
        idx = {}; V, U, W, f = [], [], [], []
        for vs, us in fs:
            q = []
            for v, u in zip(vs, us):
                key = (v, round(u[0], 4), round(u[1], 4))
                if key not in idx:
                    idx[key] = len(V); p = BV[v].copy(); nn = Y(me.vertices[v].normal)
                    if k in ('ao', 'quan'): p += nn * (puff + .006 * math.sin(p[1] * 70 + p[0] * 25))
                    if k == 'ung': p += nn * .008
                    if k == 'tay': p = nam_lai(p, 'L' if p[0] > 0 else 'R')
                    V.append(p); W.append(BW[v]); uu = (u[0] * 3) % 1.0001
                    U.append((uu, 1 - u[1]) if k in ('dau', 'tay') else (uu * 3, u[1] * 3))
                q.append(idx[key])
            f.append(q)
        la, c, t = {'dau': (DAU, SK, 0), 'tay': (TAY, SK, 0), 'ung': (DA, boots, 0), 'quan': (VAI, *pants), 'ao': (VAI, *cloth)}[k]
        h.add(V, f, U, la, c, t, np.array(W))
    for s in 'LR':
        a, b = J[s + '_Calf'], J[s + '_Foot']; G = []
        for y, o in ((.44, .004), (.437, .015), (.425, .018), (.405, .015), (.33, .014), (.25, .012), (.235, .003)):
            c = a + (b - a) * (a[1] - y) / (a[1] - b[1]); q = [cast(c, A(math.sin(t), 0, math.cos(t)), .13) or .06 for t in np.linspace(0, 2 * np.pi, 16, endpoint=False)]; q = np.minimum(q, .074); q = (np.roll(q, 1) + 2 * q + np.roll(q, -1)) / 4 + o + puff * .5; G.append([c + A(math.sin(t), 0, math.cos(t)) * w for t, w in zip(np.linspace(0, 2 * np.pi, 16, endpoint=False), q)])
        h.grid(np.array(G), DA, '#55402e', 0, s + '_Calf', (.7, .3))
    khan(h)
def khan(h, team=DARK):
    # Khăn quấn cổ
    G = []
    for i, (y, z, a, b) in enumerate(((1.575, .0, .062, .066), (1.572, .004, .078, .084), (1.55, .004, .088, .098), (1.53, .002, .082, .092), (1.515, .0, .098, .108), (1.49, -.002, .108, .114), (1.47, -.004, .1, .102))): G.append([A(math.sin(t) * a * (1 + .04 * math.sin(t * 5 + i)), y + .012 * math.cos(t + .5) * -1 + .006 * math.sin(t * 3 + i * 2), z + J['Neck'][2] + .012 + math.cos(t) * b * (1 + .04 * math.sin(t * 4 + i * 2))) for t in np.linspace(0, 2 * np.pi, 22, endpoint=False)])
    h.grid(np.array(G), VAI, '#ffffff', team, near(np.array(G), [s + b for s in 'LR' for b in ('_UpperArm', '_Forearm', '_Hand')]), (4, 1))
def vien(h, g, w, team=TRIM, up=False, close=False):
    # Viền vải dọc mép giáp: g = hàng mép và hàng kế
    a, b = g; o = a * A(1, 0, 1); o = o / np.maximum(np.linalg.norm(o, axis=1), 1e-6)[:, None] * .007; k = (b - a); k = k / np.maximum(np.linalg.norm(k, axis=1), 1e-6)[:, None]; h.grid(np.stack([a - k * .008 - o * .6, a - k * .008 + o, a + k * .013 + o, a + k * .014]), VAI, '#ffffff', team, np.stack([w] * 4) if isinstance(w, np.ndarray) else w, (6, .4), close=close)
def cuirass(h, color='#ffffff', team=MAIN, layer=GIAP, top=1.47, low=.98):
    ys = np.linspace(top, low, 9); G = wrap([(y, .0) for y in ys], [.026, .036, .04, .041, .04, .038, .036, .038, .04]); W = near(G, [s + b for s in 'LR' for b in ('_UpperArm', '_Forearm', '_Hand', '_Thigh')]); h.grid(G, layer, color, team, W, (4, 3)); vien(h, G[:2], W[0], close=True)
    for s in (-1, 1):
        q = [A(s * .115, 1.44, .5), A(s * .125, 1.5, .5), A(s * .125, 1.56, 0), A(s * .125, 1.5, -.5), A(s * .115, 1.42, -.5)]; P = []
        for a in np.linspace(-.15, 1.15, 11):
            d = A(0, math.sin(a * np.pi), math.cos(a * np.pi)); hit = tree.ray_cast(Vector(A(s * .115, 1.42, -.01) + d * .4), Vector(-d), .4); P.append(np.array(hit[0]) + d * .034 if hit[0] else A(s * .115, 1.42, -.01) + d * .13)
        P = np.array(P); g = np.stack([P + A(x, -.0, 0) for x in (-.034, 0, .034)], 1); g[:, 1] *= 1.004; h.grid(g, layer, color, team, near(g, [s_ + b for s_ in 'LR' for b in ('_UpperArm', '_Forearm', '_Hand')]), (.7, 2.4), close=False, flip=s > 0)
def skirt(h, low=.52, flare=.12, color='#ffffff', team=MAIN, layer=GIAP, slit=True, top=1.0, tile=(5, 3), off=.034):
    base = wrap([(top, 0)], [off], 32)[0]; rows = []; W = []
    for t in np.linspace(0, 1, 7):
        r = []; w = []
        for i, p in enumerate(base):
            a = i / 32 * 2 * np.pi; s = math.sin(a); q = p.copy(); d = A(math.sin(a), 0, math.cos(a)); fold = 1 + .35 * math.sin(a * 9) * t if layer != GIAP else 1
            q += d * flare * t**.8 * fold; q[1] = top - (top - low) * t; r.append(q); x = np.zeros(len(order)); k = min(1, t * 1.1) * .62; l = np.clip(.5 + s * 1.3, 0, 1); x[BI['L_Thigh']] = k * l; x[BI['R_Thigh']] = k * (1 - l); x[BI['Pelvis']] = 1 - k; w.append(x)
        rows.append(r); W.append(w)
    G, W = np.array(rows), np.array(W)
    if not slit: return h.grid(G, layer, color, team, W, tile)
    # Bốn tà giáp tách nhau
    for a in range(4):
        i = [(a * 8 + 5 + j) % 32 for j in range(8)] + [(a * 8 + 13) % 32]; g = G[:, i].copy(); g[:, 0] += (g[:, 1] - g[:, 0]) * .25; g[:, -1] += (g[:, -2] - g[:, -1]) * .25; h.grid(g, layer, color, team, W[:, i], (tile[0] / 4, tile[1]), close=False); vien(h, g[::-1][:2], W[-1, i]); vien(h, g[:, :2].transpose(1, 0, 2), W[:, i[0]]); vien(h, g[:, ::-1][:, :2].transpose(1, 0, 2), W[:, i[-1]])
def belt(h, y=1.0, color='#3a2417', off=.045, layer=DA, team=0, r=.02):
    G = wrap([(y + r, 0), (y + r * .7, 0), (y - r * .7, 0), (y - r, 0)], [off - .012, off, off, off - .012]); h.grid(G, layer, color, team, near(G, ['L_Hand', 'R_Hand', 'L_Forearm', 'R_Forearm']), (6, .3))
def pauldron(h, color='#ffffff', team=MAIN, layer=GIAP, size=1):
    for s in 'LR':
        a, b = J[s + '_UpperArm'], J[s + '_Forearm']; d = (b - a) / np.linalg.norm(b - a); sx = 1 if s == 'L' else -1; o = np.cross(d, A(0, 0, 1)); o /= np.linalg.norm(o); o *= np.sign(o[0] * sx) or 1; G = []
        for t, r in ((-.2, .07), (-.08, .104), (.08, .113), (.3, .115), (.55 * size, .124)): G.append([a + d * t * .3 + (o * math.cos(q) + A(0, 0, 1) * math.sin(q)) * r for q in np.linspace(-1.9, 1.9, 11)])
        G = np.array(G); h.grid(G, layer, color, team, s + '_UpperArm', (2, 1.3), close=False); vien(h, G[::-1][:2], s + '_UpperArm')
def bracer(h, color='#ffffff', team=0, layer=DA):
    for s in 'LR':
        a, b = J[s + '_Forearm'], J[s + '_Hand']; h.loft([a + (b - a) * t for t in (.25, .5, .93)], [.052, .047, .039], layer, 10, color=color, team=team, w=s + '_Forearm', cap=False, tile=(2, 2))
        a, b = J[s + '_Calf'], J[s + '_Foot']; h.loft([a + (b - a) * t for t in (.12, .4, .9)], [.072, .075, .056], layer, 12, color=color, team=team, w=s + '_Calf', cap=False, tile=(2, 2))
HC = A(0, 1.69, .012)
def beard(h, l=.16):
    for x, m, z in ((0, 1, .0), (-.018, .85, -.004), (.018, .85, -.004), (-.034, .6, -.012), (.034, .6, -.012)): h.loft([HC + A(x, -.098, .092 + z), HC + A(x * 1.05, -.125, .104 + z), HC + A(x * .8, -.125 - l * .55 * m, .1 + z), HC + A(x * .35, -.125 - l * m, .088 + z)], [(.014, .008), (.016, .011), (.012, .008), (.002, .002)], TOC, 6, color='#4a3d34', w='Head', tile=(1, 1))
def moustache(h):
    for s in (-1, 1): h.loft([HC + A(s * .002, -.05, .1145), HC + A(s * .022, -.053, .111), HC + A(s * .036, -.064, .101)], [(.003, .002), (.0045, .0025), (.001, .001)], TOC, 5, color='#3a2f28', w='Head')
def non(h):   # nón dấu
    h.lathe([(.215, .0), (.21, .006), (.13, .062), (.06, .1), (.022, .118), (.001, .12)], HC + A(0, .055, 0), MAY, color='#c9a764', w='Head', tile=(5, 2)); h.lathe([(.206, .0), (.12, .05), (.02, .06)], HC + A(0, .053, 0), VAI, color='#4a3420', w='Head', flip=True)
    h.lathe([(.214, -.004), (.221, .003), (.213, .01)], HC + A(0, .055, 0), DONG, color='#c99a4c', w='Head'); h.lathe([(.022, 0), (.026, .02), (.012, .035), (.02, .06), (.002, .085)], HC + A(0, .17, 0), DONG, 8, color='#c99a4c', w='Head')
    h.lathe([(.108, .03), (.115, .036), (.117, .05), (.114, .062), (.118, .074), (.112, .088)], HC, VAI, team=DARK, w='Head', tile=(3, .6))
def helmet(h, color='#8e8f92', plume=True, gold=False):
    c = '#d9a63c' if gold else color; la = DONG if gold else THEP
    h.lathe([(.122, .02), (.124, .05), (.115, .1), (.085, .15), (.045, .18), (.014, .195), (.012, .235), (.002, .24)], HC, la, color=c, w='Head', tile=(3, 2)); h.lathe([(.126, .012), (.133, .024), (.126, .038)], HC, DONG, color='#c99a4c', w='Head')
    a = np.linspace(.95, 2 * np.pi - .95, 17); G = np.array([[HC + A(math.sin(t) * r, y, math.cos(t) * r) for t in a] for y, r in ((.03, .124), (-.04, .128), (-.1, .14), (-.15, .165))]); h.grid(G, GIAP, '#ffffff', MAIN, 'Head', (3, 1.2), close=False)
    if plume: h.loft([HC + A(0, .23, 0), HC + A(0, .3, -.01), HC + A(0, .33, -.07), HC + A(0, .27, -.14), HC + A(0, .16, -.18)], [.012, .03, .036, .028, .004], TOC, 8, color='#ffffff', team=MAIN, w='Head', tile=(1, 1))
def cape(h, low=.35, team=DARK):
    r, W = [], []
    for t in np.linspace(0, 1, 9):
        a = np.linspace(-1, 1, 13); r.append([A(x * (.17 + .13 * t), 1.47 - (1.47 - low) * t, -.12 - .12 * t - .035 * math.cos(x * 9) * t + .05 * x * x) for x in a]); w = np.zeros((13, len(order))); w[:, BI['Spine2']] = 1 - t * .5; w[:, BI['Pelvis']] = t * .5; W.append(w)
    h.grid(np.array(r), VAI, '#ffffff', team, np.array(W), (3, 4), close=False)

# ---------- Tạo dáng: quay xương quanh trục x, y, z của nhân vật rồi coi đó là dáng nghỉ ----------
def pose(h, P, root=(0, 0, 0)):
    M, H, B = {}, {}, []
    for n, p, q in h.bones:
        R = np.eye(3)
        for ax, a in P.get(n, []): R = rot(ax, a) @ R
        M[n] = (M[p] if p in M else np.eye(3)) @ R; H[n] = (H[p] + M[p] @ (q - dict((b[0], b[2]) for b in h.bones)[p])) if p in H else np.asarray(q, float) + A(*root); B.append([n, p, H[n]])
    V = np.concatenate(h.v); W = np.concatenate(h.w); X = np.zeros_like(V)
    for i, (n, p, q) in enumerate(h.bones): X += W[:, i:i + 1] * ((V - q) @ M[n].T + H[n])
    h.cut = np.cumsum([len(x) for x in h.v])[:-1]; h.v = list(np.split(X, h.cut)); h.w = [W]; h.uv = [np.concatenate(h.uv)]; h.la = [np.concatenate(h.la)]; h.co = [np.concatenate(h.co)]; h.bones = B; h.H = H; h.M = M; return H
def new(): return Hinh([list(b) for b in BONES] + [['goc', None, A(0, 0, 0)]])
# Hướng tay: cho biết cánh tay trên và cẳng tay chỉ về đâu
def aim(P, s, up, fore):
    def R(a, b):
        a, b = A(*a) / np.linalg.norm(a), A(*b) / np.linalg.norm(b); v = np.cross(a, b); c = a.dot(b); K = A([0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]); return np.eye(3) + K + K @ K / (1 + c + 1e-9)
    a, b, c = J[s + '_UpperArm'], J[s + '_Forearm'], J[s + '_Hand']; R1 = R(b - a, up); R2 = R(R1 @ (c - b), fore); P[s + '_UpperArm'] = [('m', R1)]; P[s + '_Forearm'] = [('m', R1.T @ R2 @ R1)]
_r = rot
def rot(ax, a): return a if ax == 'm' else _r(ax, a)
def spear(h, s='R', length=2.35, up=1.35, red=True, blade=.24, tilt=None):
    p = tam(h, s); d = A(0, 1, .03) if tilt is None else A(*tilt); d = d / np.linalg.norm(d); a, b = p - d * (length - up), p + d * up; k = dict(w=s + '_Hand')
    h.loft([a, b], [.014, .013], GO, 7, 3, smooth=False, color='#a67c4b', tile=(.2, 2.5), **k); x = np.cross(d, A(1, 0, 0)); x /= np.linalg.norm(x)
    h.loft([b, b + d * .05, b + d * .1, b + d * (.1 + blade)], [(.016, .016), (.016, .016), (.034, .009), (.002, .002)], THEP, 8, smooth=False, color='#d6dade', **k)
    if red: h.loft([b + d * .03, b - d * .03, b - d * .13], [.018, .042, .012], TOC, 9, team=MAIN, tile=(2, 1), **k)
def sword(h, s='R', d=(0, .35, 1), l=.82, gold=False):
    p = tam(h, s); d = A(*d); d /= np.linalg.norm(d); k = dict(w=s + '_Hand'); x = A(1, 0, 0); n = np.cross(d, x)
    h.loft([p - d * .12, p + d * .1], [.015, .015], DA, 7, 3, smooth=False, color='#3a2417', **k); h.loft([p + d * .1, p + d * .125], [(.018, .055), (.018, .055)], DONG, 10, 2, smooth=False, color='#d9a63c', **k); h.loft([p - d * .12, p - d * .16], [.02, .016], DONG, 8, 2, smooth=False, color='#d9a63c', **k)
    h.loft([p + d * .12, p + d * l * .5, p + d * l * .85 + n * -.02, p + d * l + n * -.05], [(.005, .02), (.005, .021), (.005, .025), (.001, .002)], THEP, 6, 9, color='#e4e8ec', **k)

# ---------- Ghép khối thành da liền ----------
def fuse(parts, vox, tris, smooth=6):
    bm = bmesh.new()
    for G in parts:
        r, c = G.shape[:2]; vs = [[bm.verts.new(p) for p in row] for row in G]
        for i in range(r - 1):
            for j in range(c): bm.faces.new((vs[i][j], vs[i][(j + 1) % c], vs[i + 1][(j + 1) % c], vs[i + 1][j]))
        bm.faces.new(vs[0][::-1]); bm.faces.new(vs[-1])
    m = bpy.data.meshes.new('m'); bm.to_mesh(m); o = bpy.data.objects.new('m', m); bpy.context.collection.objects.link(o)
    a = o.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = vox; b = o.modifiers.new('s', 'SMOOTH'); b.factor = .5; b.iterations = smooth; d = o.modifiers.new('d', 'DECIMATE'); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    d.ratio = 1; n = len(e.to_mesh().polygons) * 2; d.ratio = min(1, tris / n); d.use_symmetry = True; d.symmetry_axis = 'X'; bpy.context.view_layer.update(); q = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    V = np.array([v.co[:] for v in q.vertices]); F = [list(p.vertices) for p in q.polygons]
    vol = sum(np.dot(V[f[0]], np.cross(V[f[i]], V[f[i + 1]])) for f in F for i in range(1, len(f) - 1))
    return V, F if vol > 0 else [f[::-1] for f in F]
def segw(h, V, segs, pw=5):
    # Trọng số theo khoảng cách tới đoạn xương; segs = {tên: (a, b, bán kính)}
    W = np.zeros((len(V), len(h.bones)))
    for n, (a, b, r) in segs.items():
        a, b = A(*a), A(*b); t = np.clip((V - a) @ (b - a) / max((b - a) @ (b - a), 1e-9), 0, 1); d = np.linalg.norm(V - a - t[:, None] * (b - a), axis=1) / r; W[:, h.id[n]] = np.maximum(W[:, h.id[n]], 1 / (d + .15)**pw)
    return W / W.sum(1)[:, None]

def horse(h, coat, points, s=1, at=(0, 0, 0), pre=''):
    T = lambda P: np.asarray(P, float) * s + A(*at); parts = [loft([(0, 1.22, -.8), (0, 1.2, -.74), (0, 1.17, -.56), (0, 1.14, -.3), (0, 1.08, 0), (0, 1.08, .25), (0, 1.1, .45), (0, 1.14, .6), (0, 1.15, .69)], [(.05, .06), (.18, .19), (.265, .28), (.25, .27), (.27, .3), (.255, .32), (.23, .31), (.17, .24), (.05, .08)], 20, 33),
        loft([(0, 1.15, .42), (0, 1.38, .62), (0, 1.62, .8), (0, 1.84, .93)], [(.2, .35), (.135, .25), (.09, .17), (.072, .115)], 16), loft([(0, 1.9, .9), (0, 1.84, 1.02), (0, 1.7, 1.16), (0, 1.56, 1.29), (0, 1.5, 1.35)], [(.05, .06), (.088, .125), (.066, .095), (.052, .066), (.034, .04)], 14)]
    for x in (-1, 1):
        parts += [loft([(x * .045, 1.83, .98), (x * .05, 1.76, 1.0), (x * .045, 1.67, 1.07)], [(.02, .03), (.045, .085), (.015, .03)], 10), loft([(x * .028, 1.6, 1.3), (x * .034, 1.56, 1.325), (x * .028, 1.52, 1.335)], [(.008, .012), (.024, .028), (.01, .014)], 8), loft([(x * .15, 1.32, .46), (x * .17, 1.12, .45), (x * .16, .9, .44)], [(.04, .08), (.1, .17), (.05, .09)], 10), loft([(x * .12, 1.36, -.52), (x * .16, 1.14, -.55), (x * .17, .92, -.5)], [(.04, .08), (.125, .22), (.07, .12)], 10)]
        parts += [loft([(x * .14, 1.12, .42), (x * .16, .86, .45), (x * .15, .56, .48), (x * .145, .5, .485), (x * .145, .3, .475), (x * .145, .13, .48), (x * .145, .05, .52), (x * .145, 0, .53)], [(.09, .16), (.07, .1), (.048, .056), (.047, .055), (.031, .037), (.042, .046), (.052, .062), (.062, .075)], 12, 25),
                  loft([(x * .13, 1.16, -.5), (x * .165, .92, -.48), (x * .16, .68, -.62), (x * .15, .57, -.68), (x * .15, .34, -.65), (x * .15, .14, -.63), (x * .15, .05, -.585), (x * .15, 0, -.575)], [(.13, .24), (.105, .16), (.05, .075), (.044, .058), (.034, .042), (.043, .048), (.052, .062), (.062, .075)], 12, 25),
                  loft([(x * .05, 1.9, .93), (x * .062, 1.97, .945), (x * .06, 2.05, .96)], [(.028, .02), (.03, .018), (.004, .004)], 8)]
    V, F = fuse(parts, .017, 3400, 5); b = lambda n: pre + n; segs = {b('Minh'): ((0, 1.15, -.5), (0, 1.12, .35), .27), b('Co'): ((0, 1.35, .62), (0, 1.8, .92), .16), b('DauNgua'): ((0, 1.84, 1.0), (0, 1.55, 1.32), .11)}
    for x, q in ((1, 'L'), (-1, 'R')): segs.update({b('T' + q + '1'): ((x * .15, .9, .45), (x * .15, .58, .48), .09), b('T' + q + '2'): ((x * .145, .5, .48), (x * .145, 0, .52), .06), b('S' + q + '1'): ((x * .165, .92, -.48), (x * .155, .62, -.65), .12), b('S' + q + '2'): ((x * .15, .54, -.68), (x * .15, 0, -.58), .06)})
    W = segw(h, V, segs); y = V[:, 1:2]; m = np.clip((.62 - y) / .28, 0, 1) + np.clip((V[:, 2:3] - 1.16) / .2, 0, 1) * (y > 1.3); m = np.clip(m, 0, 1); c = srgb(coat) * (1 - m) + srgb(points) * m; hoof = (y < .055); c = np.where(hoof, srgb('#1c1613'), c); belly = np.clip((1.0 - y) / .25, 0, 1) * (np.abs(V[:, 0:1]) < .2) * (y > .75); c = c * (1 - .25 * belly)
    h.add(T(V), F, np.c_[V[:, 2] * 1.4, V[:, 1] * 1.4], LONG, c, 0, W); mane = points if points != '#8a8378' else '#d8d4cc'
    for i in range(15):
        t = i / 14; p = A(0, 1.95 - .55 * t, .92 - .47 * t); w = .055 + .05 * t; h.loft(T([p + A(-.02, -.02, .01), p + A(.035, .015, -.02), p + A(w + .03, -.1, -.03 + .02 * math.sin(i * 2)), p + A(w + .05, -.22 - .05 * math.sin(i * 3), -.01)]), np.array([(.03, .012), (.034, .014), (.032, .012), (.006, .004)]) * s, TOC, 6, color=mane, w=b('Co'), tile=(1, 1))
    h.loft(T([(0, 1.96, .97), (0, 1.9, 1.07), (0, 1.8, 1.13)]), np.array([(.035, .02), (.035, .015), (.008, .005)]) * s, TOC, 6, color=mane, w=b('DauNgua')); h.loft(T([(0, 1.28, -.77), (0, 1.27, -.88), (0, 1.05, -.96), (0, .7, -.95), (0, .45, -.9)]), np.array([(.03, .03), (.05, .045), (.07, .06), (.06, .05), (.008, .008)]) * s, TOC, 9, color=mane, w=b('Duoi'), tile=(2, 1))
    for x in (-1, 1): h.lathe([(.001, -.016), (.012, -.011), (.0165, 0), (.012, .011), (.001, .016)], T([x * .07, 1.795, 1.085]), DONG, 9, color='#1a0f0a', w=b('DauNgua')); h.loft(T([(x * .072, 1.806, 1.058), (x * .083, 1.815, 1.082), (x * .07, 1.796, 1.108)]), np.array([.005, .0075, .004]) * s, LONG, 6, color=points, w=b('DauNgua')); h.lathe([(.001, -.004), (.008, 0), (.001, .004)], T([x * .049, 1.552, 1.338]), VAI, 8, _r('x', 1.0), color='#080505', w=b('DauNgua'))
    # Cương, yếm, dây ngực
    for y, z, a, c in ((1.63, 1.225, .066, .09), (1.885, .975, .072, .118)): h.loft(T([(0, y - .008, z - .011), (0, y + .008, z + .011)]) if 0 else T([(0, y + .012, z - .012), (0, y - .012, z + .012)]), np.array([(a, c), (a, c)]) * s, DA, 14, 2, smooth=False, team=DARK, w=b('DauNgua'), cap=False)
    for x in (-1, 1): h.loft(T([(x * .07, 1.62, 1.235), (x * .13, 1.5, .8), (x * .1, 1.42, .3)]), [.007 * s] * 3, DA, 5, color='#3a2417', w=b('Co'))
def horse_bones(pre='', s=1, at=(0, 0, 0), parent=None):
    T = lambda *p: A(*p) * s + A(*at); B = [[pre + 'Minh', parent, T(0, 1.1, 0)], [pre + 'Co', pre + 'Minh', T(0, 1.25, .5)], [pre + 'DauNgua', pre + 'Co', T(0, 1.85, .93)], [pre + 'Duoi', pre + 'Minh', T(0, 1.27, -.78)]]
    for x, q in ((1, 'L'), (-1, 'R')): B += [[pre + 'T' + q + '1', pre + 'Minh', T(x * .15, 1.0, .44)], [pre + 'T' + q + '2', pre + 'T' + q + '1', T(x * .145, .53, .485)], [pre + 'S' + q + '1', pre + 'Minh', T(x * .15, 1.02, -.5)], [pre + 'S' + q + '2', pre + 'S' + q + '1', T(x * .15, .57, -.68)]]
    return B
def caparison(h, s=1, at=(0, 0, 0), w='Minh', low=.72):
    # Vải phủ lưng ngựa có viền
    T = lambda P: np.asarray(P) * s + A(*at); G = []
    for z in np.linspace(-.5, .22, 9):
        r = [];
        for a in np.linspace(-1, 1, 17):
            t = abs(a); hw = .285; q = A(math.sin(min(t * 2.2, 1.57)) * hw * np.sign(a), 1.12 + math.cos(min(t * 2.2, 1.57)) * .3, z)
            if t * 2.2 > 1.57: k = (t * 2.2 - 1.57) / .63; q[1] = 1.12 - (1.12 - low) * k; q[0] += np.sign(a) * (.03 + .02 * math.sin(z * 26)) * k
            r.append(q)
        G.append(r)
    G = np.array(G); h.grid(T(G), GAM, team=MAIN, w=w, tile=(4, 1.6), close=False)
    for e in (0, 1): j = -1 if e else 0; k = -2 if e else 1; g = np.stack([G[:, j] + A(np.sign(G[0, j, 0]) * .006, -.03, 0), G[:, j] * .7 + G[:, k] * .3 + A(np.sign(G[0, j, 0]) * .008, 0, 0)], 1); h.grid(T(g), GAM, team=TRIM, w=w, tile=(1, 3), close=False)
def saddle(h):
    G = np.array([[A(math.sin(a) * .22 * k, 1.36 + math.cos(a) * .1 + y, z) for a in np.linspace(-1.9, 1.9, 13)] for z, y, k in ((-.24, .11, .75), (-.18, .05, 1), (0, 0, 1.05), (.15, .05, .95), (.2, .12, .6))]); h.grid(G, DA, '#5a3520', w='Minh', tile=(3, 2), close=False)
SEAT = {'L_Thigh': [('x', -1.05), ('z', .5)], 'R_Thigh': [('x', -1.05), ('z', -.5)], 'L_Calf': [('x', 1.2), ('z', -.25)], 'R_Calf': [('x', 1.2), ('z', .25)], 'L_Foot': [('x', -.3)], 'R_Foot': [('x', -.3)]}

# ---------- Bảy loại quân ----------
def seated(extra, root, P, dress, parent):
    # Người ngồi: dựng riêng, tạo dáng, rồi gắn vào bộ xương của thú hay xe
    m = new(); dress(m); pose(m, {**SEAT, **P}, root); m.bones[0][1] = parent; k = len(order); h = Hinh(extra + m.bones[:k]); W = np.zeros((m.w[0].shape[0], len(h.bones))); W[:, len(extra):] = m.w[0][:, :k]
    h.v, h.uv, h.la, h.co, h.w, h.f, h.n = list(m.v), m.uv, m.la, m.co, [W], m.f, len(W); h.H = m.H; h.M = m.M; return h
def tot():
    h = new(); human(h); cuirass(h); skirt(h, .62, .07); belt(h); bracer(h, '#5a3a25'); non(h); pauldron(h, size=.8); P = {'L_Thigh': [('x', -.12), ('z', .06)], 'R_Thigh': [('x', .14), ('z', -.05)], 'L_Calf': [('x', .06)], 'R_Calf': [('x', .08)], 'Head': [('y', .1)]}
    aim(P, 'R', (-.35, -1, .12), (-.1, -.15, 1)); aim(P, 'L', (.4, -1, .25), (-.35, -.05, 1)); nam(P, 'R', (0, 1, .03)); pose(h, P); spear(h, length=2.3, up=1.3); c = h.H['L_Hand'] + A(0, .02, .07); R = _r('x', math.pi / 2)
    h.lathe([(.001, .085), (.05, .075), (.12, .055), (.23, .02), (.285, 0)], c, MAY, 26, R, color='#a87f45', w='L_Hand', tile=(6, 2)); h.lathe([(.28, -.006), (.3, .004), (.28, .018)], c, DA, 26, R, team=MAIN, w='L_Hand', tile=(6, .3)); h.lathe([(.284, -.004), (.1, .03), (.001, .05)], c, GO, 20, R, color='#5b4026', w='L_Hand', flip=True); h.lathe([(.075, .06), (.066, .085), (.03, .105), (.001, .11)], c, DONG, 14, R, color='#c99a4c', w='L_Hand')
    return h
def si():
    h = new(); human(h, pants=('#ffffff', DARK), puff=.022); skirt(h, .16, .16, layer=VAI, slit=False, tile=(6, 4), off=.03); cuirass(h, team=DARK, low=1.02); skirt(h, .55, .16, team=DARK, off=.05); belt(h, 1.02, '#d9a63c', .055, DONG, r=.03); pauldron(h, team=DARK); bracer(h, '#c99a4c', 0, DONG); moustache(h)
    # Mũ cánh chuồn của quan võ
    h.lathe([(.116, .02), (.121, .06), (.122, .105), (.118, .11), (.001, .112)], HC, VAI, color='#17130f', w='Head', tile=(3, 1)); h.loft([HC + A(0, .08, -.05), HC + A(0, .17, -.045), HC + A(0, .215, -.04)], [(.1, .055), (.095, .05), (.05, .03)], VAI, 14, color='#17130f', w='Head'); h.lathe([(.119, .02), (.126, .03), (.119, .042)], HC, DONG, color='#d9a63c', w='Head')
    for s in (-1, 1): h.loft([HC + A(s * .1, .07, -.1), HC + A(s * .2, .085, -.11), HC + A(s * .32, .08, -.11), HC + A(s * .37, .07, -.11)], [(.008, .014), (.007, .032), (.007, .036), (.003, .01)], VAI, 8, color='#1d1814', w='Head')
    P = {'L_Thigh': [('z', .05)], 'R_Thigh': [('x', .06), ('z', -.05)]}; aim(P, 'R', (-.4, -1, .1), (-.1, -.55, 1)); aim(P, 'L', (.45, -1, -.1), (-.75, -.2, .75)); nam(P, 'R', (-.05, .75, .9)); pose(h, P); sword(h, d=(-.05, .75, .9), l=.95); return h
def tuong():
    h = new(); human(h); cuirass(h, '#e0ae4a', 0); skirt(h, .3, .13, layer=GAM, slit=False, tile=(5, 3), off=.028); skirt(h, .56, .14, '#e0ae4a', 0, off=.045); belt(h, 1.0, '#5a1f16', .055, r=.035); pauldron(h, '#e0ae4a', 0, size=1.1); bracer(h, '#d9a63c', 0, DONG); cape(h); beard(h, .2); moustache(h); helmet(h, gold=True)
    h.lathe([(.05, 0), (.052, .012), (.001, .022)], A(0, 1.25, .155), DONG, 16, _r('x', math.pi / 2), color='#f0c55a', w='Spine2')
    P = {'L_Thigh': [('x', -.1), ('z', .1)], 'R_Thigh': [('x', .08), ('z', -.1)]}; aim(P, 'R', (-.55, -1, .2), (.1, -.5, 1)); aim(P, 'L', (.55, -1, -.15), (-.6, -.3, .8)); nam(P, 'R', (0, -.75, .5)); pose(h, P); sword(h, d=(0, -.75, .5), l=1.0, gold=True)
    # Lọng gấm và cán
    b = A(-.42, 0, -.42); h.loft([b, b + A(0, 2.75, 0)], [.02, .018], GO, 8, 3, smooth=False, color='#8a2a1a', tile=(1, 5)); h.lathe([(.62, 0), (.6, .02), (.4, .13), (.18, .2), (.03, .24), (.001, .245)], b + A(.12, 2.5, .12), GAM, 28, team=MAIN, tile=(8, 2)); h.lathe([(.6, .015), (.02, .2)], b + A(.12, 2.5, .12), VAI, 28, team=DARK, flip=True, tile=(6, 1)); G = np.array([[b + A(.12, 2.5, .12) + A(math.sin(a) * (.625 + .012 * math.sin(a * 14)) , y, math.cos(a) * (.625 + .012 * math.sin(a * 14))) for a in np.linspace(0, 2 * np.pi, 56, endpoint=False)] for y in (.005, -.14)]); h.grid(G, GAM, team=TRIM, tile=(12, 1)); h.lathe([(.03, 0), (.045, .05), (.02, .09), (.001, .15)], b + A(.12, 2.74, .12), DONG, 10, color='#e0ae4a'); return h
def ma():
    B = [['goc', None, A(0, 0, 0)]] + horse_bones(parent='goc'); P = {}; aim(P, 'R', (-.5, -1, -.1), (-.05, -.2, 1)); aim(P, 'L', (.3, -1, .35), (-.4, -.1, 1)); P.update(R_Hand=nam({**SEAT, **P}, 'R', (.02, .2, 1))['R_Hand'])
    def dress(m): human(m); cuirass(m); skirt(m, .72, .1, off=.036); belt(m); pauldron(m); bracer(m, '#5a3a25'); helmet(m); moustache(m)
    h = seated(B, (0, .5, -.05), P, dress, 'Minh'); horse(h, '#6e3f22', '#1d1410'); caparison(h); saddle(h); spear(h, length=2.9, up=1.7, tilt=(.02, .2, 1), blade=.3); return h
def voi():
    s = .74; T = lambda P: np.asarray(P, float) * s; B = [['goc', None, A(0, 0, 0)], ['Minh', 'goc', T((0, 1.7, 0))], ['DauVoi', 'Minh', T((0, 2.05, 1.05))], ['Voi1', 'DauVoi', T((0, 1.85, 1.65))], ['Voi2', 'Voi1', T((0, 1.25, 1.86))], ['Voi3', 'Voi2', T((0, .75, 1.88))], ['TaiL', 'DauVoi', T((.36, 2.2, 1.12))], ['TaiR', 'DauVoi', T((-.36, 2.2, 1.12))]]
    for x, q in ((1, 'L'), (-1, 'R')): B += [['T' + q + '1', 'Minh', T((x * .36, 1.5, .62))], ['T' + q + '2', 'T' + q + '1', T((x * .36, .75, .66))], ['S' + q + '1', 'Minh', T((x * .36, 1.5, -.68))], ['S' + q + '2', 'S' + q + '1', T((x * .36, .75, -.7))]]
    P = {}; aim(P, 'R', (-.45, -1, .2), (-.1, .2, 1)); aim(P, 'L', (.4, -1, .3), (-.4, -.1, 1)); P.update(R_Hand=nam({**SEAT, **P}, 'R', (-.05, 1, .45))['R_Hand'])
    def dress(m): human(m); cuirass(m); skirt(m, .74, .1, off=.036); belt(m); bracer(m, '#5a3a25'); pauldron(m); non(m)
    h = seated(B, (0, 1.0, -.1), P, dress, 'Minh')
    parts = [loft([(0, 1.72, -1.2), (0, 1.75, -1.1), (0, 1.78, -.75), (0, 1.76, -.2), (0, 1.74, .35), (0, 1.8, .8), (0, 1.88, 1.15)], [(.15, .2), (.38, .48), (.56, .68), (.62, .76), (.57, .72), (.45, .58), (.28, .36)], 22, 31), loft([(0, 2.12, .85), (0, 2.16, 1.12), (0, 2.08, 1.42), (0, 1.92, 1.62), (0, 1.85, 1.7)], [(.26, .34), (.36, .47), (.33, .42), (.21, .26), (.12, .14)], 18, 21), loft([(0, 1.98, 1.5), (0, 1.66, 1.78), (0, 1.25, 1.88), (0, .8, 1.87), (0, .45, 1.93), (0, .3, 2.07), (0, .34, 2.18)], [(.2, .2), (.16, .165), (.12, .125), (.095, .1), (.075, .08), (.065, .065), (.055, .05)], 14, 31)]
    for x in (-1, 1):
        for z in (.62, -.72): parts.append(loft([(x * .33, 1.65, z), (x * .37, 1.1, z + .02), (x * .36, .7, z), (x * .36, .25, z), (x * .36, .06, z + .02), (x * .36, 0, z + .02)], [(.2, .3), (.19, .23), (.165, .175), (.15, .16), (.18, .19), (.18, .19)], 14, 21))
    V, F = fuse(parts, .036, 3600, 6); G = {'Minh': ((0, 1.75, -.9), (0, 1.75, .5), .62), 'DauVoi': ((0, 2.1, 1.1), (0, 1.95, 1.5), .36), 'Voi1': ((0, 1.7, 1.75), (0, 1.35, 1.87), .16), 'Voi2': ((0, 1.15, 1.88), (0, .85, 1.87), .12), 'Voi3': ((0, .65, 1.88), (0, .32, 2.1), .1)}
    for x, q in ((1, 'L'), (-1, 'R')): G.update({'T' + q + '1': ((x * .36, 1.2, .64), (x * .36, .8, .64), .2), 'T' + q + '2': ((x * .36, .65, .64), (x * .36, 0, .64), .17), 'S' + q + '1': ((x * .36, 1.2, -.7), (x * .36, .8, -.7), .2), 'S' + q + '2': ((x * .36, .65, -.7), (x * .36, 0, -.7), .17)})
    c = srgb('#8d8580') * (1 - .3 * np.clip((1.2 - V[:, 1:2]) / 1.2, 0, 1)); c = np.where((V[:, 1:2] < .16) & (np.abs(V[:, 2:3]) < 1), srgb('#6b5f55'), c); h.add(T(V), F, np.c_[V[:, 2] * .9 + V[:, 0] * .3, V[:, 1] * .9], DAVOI, c, 0, segw(h, V, G))
    for x, q in ((1, 'L'), (-1, 'R')):
        E = []
        for t in np.linspace(0, 1, 7):
            w = .62 * math.sin(min(1, t * 1.25 + .12) * 1.75) * (1 - .35 * t); E.append([(x * (.33 + .05 * math.sin(u * 3) + .3 * u), 2.42 - 1.05 * t + .1 * math.sin(u * 3.1), 1.12 - w * u * .75) for u in np.linspace(0, 1, 7)])
        h.grid(T(E), DAVOI, '#8d8178', w='Tai' + q, tile=(1, 1.4), close=False, flip=x < 0); h.loft(T([(x * .17, 1.78, 1.5), (x * .24, 1.5, 1.78), (x * .26, 1.38, 2.08), (x * .2, 1.44, 2.36)]), T([.055, .05, .036, .006]), DA, 9, color='#efe3c8', w='DauVoi'); h.lathe([(.045, -.03), (.052, 0), (.045, .03)], T((x * .235, 1.52, 1.76)), DONG, 10, _r('x', .85), color='#d9a63c', w='DauVoi'); h.lathe([(.001, -.02), (.02, 0), (.001, .02)], T((x * .315, 2.03, 1.42)), THEP, 8, color='#120d0a', w='DauVoi')
    h.loft(T([(0, 1.95, -1.17), (0, 1.6, -1.3), (0, 1.1, -1.27)]), T([.05, .032, .03]), DAVOI, 7, color='#8d8580', w='Minh')
    # Bành voi: gấm phủ, bệ gỗ có lan can
    G = []
    for z in np.linspace(-.85, .55, 9):
        r = []
        for a in np.linspace(-1, 1, 19):
            t = abs(a) * 2.3; q = A(math.sin(min(t, 1.57)) * .655 * np.sign(a), 1.76 + math.cos(min(t, 1.57)) * .8, z)
            if t > 1.57: k = (t - 1.57) / .73; q[1] = 1.76 - .62 * k; q[0] += np.sign(a) * .025 * math.sin(z * 18) * k
            r.append(q)
        G.append(r)
    G = np.array(G); h.grid(T(G), GAM, team=MAIN, w='Minh', tile=(6, 2.4), close=False)
    for j, k in ((0, 1), (-1, -2)): sg = np.sign(G[0, j, 0]); g = np.stack([G[:, j] + A(sg * .012, -.07, 0), G[:, j] * .6 + G[:, k] * .4 + A(sg * .014, 0, 0)], 1); h.grid(T(g), GAM, team=TRIM, w='Minh', tile=(1, 4), close=False)
    h.box(T((.95, .07, 1.15)), T((0, 2.58, -.18)), GO, color='#7a3b22', w='Minh', tile=3)
    for x in (-1, 1): h.loft(T([(x * .45, 2.85, -.7), (x * .45, 2.85, .34)]), T([.03, .03]), GO, 7, 2, smooth=False, color='#8a2a1a', w='Minh'); [h.loft(T([(x * .45, 2.58, z), (x * .45, 2.9, z)]), T([.026, .026]), GO, 7, 2, smooth=False, color='#8a2a1a', w='Minh') for z in (-.7, -.18, .34)]
    h.loft(T([(-.45, 2.85, -.7), (.45, 2.85, -.7)]), T([.03, .03]), GO, 7, 2, smooth=False, color='#8a2a1a', w='Minh'); h.loft(T([(0, 2.5, 1.25), (0, 2.32, 1.5), (0, 2.02, 1.64)]), T([(.2, .03), (.17, .03), (.03, .02)]), GAM, 10, team=MAIN, w='DauVoi', tile=(2, 2)); spear(h, length=2.5, up=1.5, tilt=(-.05, 1, .45)); return h
def wheel(h, r, at, w, spokes=12, c='#6b4022'):
    R = _r('z', math.pi / 2); h.lathe([(r * .86, -.035), (r, -.035), (r, .035), (r * .86, .035), (r * .86, -.035)], at, GO, 28, R, color=c, w=w, tile=(10, 1)); h.lathe([(r, -.03), (r + .012, -.03), (r + .012, .03), (r, .03)], at, THEP, 28, R, color='#6d6a68', w=w); h.lathe([(.03, -.12), (.075, -.09), (.085, 0), (.075, .09), (.03, .12)], at, DONG, 12, R, color='#b98a45', w=w, cap=True)
    for i in range(spokes): a = i / spokes * 2 * math.pi; d = A(0, math.sin(a), math.cos(a)); h.loft([A(*at) + d * .06, A(*at) + d * r * .9], [.02, .017], GO, 5, 2, smooth=False, color=c, w=w)
def xe():
    s, z0 = .84, 1.02; B = [['goc', None, A(0, 0, 0)], ['Xe', 'goc', A(0, .55, -.6)], ['Banh', 'Xe', A(0, .55, -.62)]] + horse_bones(s=s, at=(0, 0, z0), parent='goc'); P = {'L_Thigh': [('z', .1)], 'R_Thigh': [('z', -.1)], 'L_Calf': [], 'R_Calf': [], 'L_Foot': [], 'R_Foot': []}; aim(P, 'R', (-.4, -1, .1), (-.1, .1, 1)); aim(P, 'L', (.35, -1, .4), (-.2, -.05, 1)); nam(P, 'R', (-.12, 1, .35))
    def dress(m): human(m); cuirass(m); skirt(m, .62, .08); belt(m); bracer(m, '#5a3a25'); pauldron(m); helmet(m)
    h = seated(B, (0, .62, -.62), P, dress, 'Xe'); horse(h, '#8b8178' if 0 else '#4a2c1b', '#17100c', s, (0, 0, z0)); caparison(h, s, (0, 0, z0), low=.8); k = dict(w='Xe')
    h.box((1.0, .07, .95), (0, .62, -.62), GO, color='#7b4a28', tile=2, **k); h.box((1.02, .5, .05), (0, .9, -.13), GAM, team=MAIN, tile=2, **k)
    for x in (-1, 1): h.box((.05, .42, .85), (x * .5, .86, -.55), GAM, team=MAIN, tile=2, **k); h.box((.075, .05, .95), (x * .5, 1.09, -.58), DONG, color='#d9a63c', tile=2, **k); h.loft([(x * .3, .62, -.2), (x * .32, .75, .35), (x * .3, .98, 1.0), (x * .28, 1.0, 1.25)], [.03, .028, .025, .02], GO, 7, color='#7b4a28', **k); wheel(h, .55, (x * .62, .55, -.62), 'Banh')
    h.box((1.06, .05, .075), (0, 1.16, -.13), DONG, color='#d9a63c', tile=2, **k); h.loft([(-.6, .55, -.62), (.6, .55, -.62)], [.03, .03], THEP, 8, 2, smooth=False, color='#777777', w='Banh')
    # Cờ hiệu sau xe
    h.loft([(-.46, .62, -1.04), (-.46, 3.0, -1.1)], [.018, .014], GO, 7, 2, smooth=False, color='#7a5230', **k); G = np.array([[(-.46 + .02 * math.sin(u * 7 + v * 2) * (1 + u), 2.92 - .72 * v - .06 * u, -1.1 - .62 * u * (1 - .25 * abs(v - .5) * 2 * u)) for u in np.linspace(0, 1, 9)] for v in np.linspace(0, 1, 5)]); h.grid(G, GAM, team=MAIN, tile=(1.6, 1.8), close=False, **k); spear(h, length=2.6, up=1.6, tilt=(-.12, 1, .35), blade=.34); return h
def phao():
    B = [['goc', None, A(0, 0, 0)], ['Gia', 'goc', A(0, .5, .35)], ['Nong', 'Gia', A(0, .78, .35)], ['Banh', 'Gia', A(0, .46, .35)]]; m = new(); human(m); cuirass(m); skirt(m, .62, .07); belt(m); bracer(m, '#5a3a25'); non(m); P = {'L_Thigh': [('x', -.3), ('z', .08)], 'R_Thigh': [('x', .2), ('z', -.1)], 'L_Calf': [('x', .25)], 'R_Calf': [('x', .15)], 'Spine': [('x', .12)]}; aim(P, 'R', (-.4, -1, .5), (.05, -.1, 1)); aim(P, 'L', (.4, -1, .5), (-.3, -.35, 1)); nam(P, 'R', (0, .27, .8)); pose(m, P, (-.34, -.02, -.78)); m.bones[0][1] = 'goc'
    h = Hinh(B + m.bones[:len(order)]); W = np.zeros((len(m.w[0]), len(h.bones))); W[:, 4:] = m.w[0][:, :len(order)]; h.v, h.uv, h.la, h.co, h.w, h.f, h.n, h.H = list(m.v), m.uv, m.la, m.co, [W], m.f, len(W), m.H; h.M = m.M
    p = tam(h, 'R'); h.loft([p + A(0, -.1, -.3), p + A(0, .12, .5)], [.013, .012], GO, 6, 2, smooth=False, color='#7a5230', w='R_Hand'); h.loft([p + A(0, .12, .5), p + A(0, .15, .58)], [.022, .006], TOC, 7, color='#ff9a3a', w='R_Hand')
    h.lathe([(.001, -.62), (.03, -.62), (.045, -.58), (.03, -.53), (.13, -.5), (.165, -.44), (.17, -.3), (.178, -.29), (.178, -.25), (.165, -.24), (.15, .1), (.16, .11), (.16, .15), (.145, .16), (.125, .7), (.135, .71), (.15, .77), (.15, .84), (.135, .87), (.085, .87), (.08, .55)], (0, .78, .35), DONG, 26, _r('x', math.pi / 2), color='#a87a3c', w='Nong', tile=(4, 4)); h.lathe([(.082, .6), (.001, .6)], (0, .78, .35), VAI, 16, _r('x', math.pi / 2), color='#080605', w='Nong')
    for x in (-1, 1):
        h.loft([(x * .165, .72, .55), (x * .175, .64, .2), (x * .18, .4, -.35), (x * .18, .1, -.85)], [(.04, .12), (.04, .13), (.038, .1), (.036, .06)], GO, 8, color='#70421f', w='Gia', tile=(1, 3)); wheel(h, .46, (x * .4, .46, .35), 'Banh', 10); h.loft([(x * .1, .8, .38), (x * .23, .8, .38)], [.035, .035], DONG, 8, 2, smooth=False, color='#a87a3c', w='Nong')
    h.loft([(-.38, .46, .35), (.38, .46, .35)], [.045, .045], GO, 8, 2, smooth=False, color='#5b3519', w='Banh'); h.box((.34, .06, .1), (0, .25, -.6), GO, color='#5b3519', w='Gia', tile=3)
    for i, (x, y, z) in enumerate([(.42, .085, -.6), (.6, .085, -.58), (.51, .085, -.44), (.51, .225, -.54)]): h.lathe([(.085 * math.sin(t), -.085 * math.cos(t)) for t in np.linspace(.02, 3.12, 9)], (x, y, z), THEP, 14, color='#3a3735')
    return h

def ao(V, N, F):
    # Độ tối ở khe kẽ, tính sẵn cho từng đỉnh
    F3 = [t for f in F for t in ([f] if len(f) < 4 else [[f[0], f[i], f[i + 1]] for i in range(1, len(f) - 1)])]; V2 = V.tolist() + [(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)]; n = len(V); t = BVHTree.FromPolygons(V2, F3 + [[n, n + 2, n + 1], [n, n + 3, n + 2]]); r = np.random.default_rng(3); D = r.normal(size=(22, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; o = []
    for p, m in zip(V, N):
        s = 0; q = Vector(p + m * .012)
        for d in D: d = d + m * 1.02; hit = t.ray_cast(q, Vector(d), .55); s += 1 if hit[0] is None else (hit[3] / .55)**.6 * .8
        o.append(s / len(D))
    return np.array(o)
if __name__ == '__main__':
    only = sys.argv[2].split(',') if len(sys.argv) > 2 else None; meta, blob = {}, b''
    for name, f in dict(tot=tot, si=si, tuong=tuong, ma=ma, voi=voi, xe=xe, phao=phao).items():
        if only and name not in only: continue
        h = f(); V, U, L, C, W = (np.concatenate(x) for x in (h.v, h.uv, h.la, h.co, h.w)); T = np.array([t for q in h.f for t in ([q] if len(q) < 4 else [[q[0], q[i], q[i + 1]] for i in range(1, len(q) - 1)])])
        a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; fn = np.cross(b - a, c - a); T = T[np.linalg.norm(fn, axis=1) > 1e-9]; fn = fn[np.linalg.norm(fn, axis=1) > 1e-9]
        # Pháp tuyến mượt trong từng khối, gộp các đỉnh trùng chỗ cùng vật liệu ở đường nối
        key = {}; g = np.array([key.setdefault((*np.round(v, 4), l), len(key)) for v, l in zip(V, L)]); S = np.zeros((len(key), 3)); [np.add.at(S, g[T[:, i]], fn) for i in range(3)]; N = S[g]; N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
        # Khối nào quay mặt vào trong thì lật ra ngoài
        k = ao(V, N, T.tolist()); k2 = ao(V, -N, T.tolist()); i = 0
        for x in h.v:
            j = slice(i, i + len(x)); i += len(x)
            if k2[j].mean() > k[j].mean() + .04: N[j] *= -1; k[j] = k2[j]; m = (T[:, 0] >= j.start) & (T[:, 0] < j.stop); T[m] = T[m][:, ::-1]
        k = np.maximum(k, .25); d_ = np.clip((.55 - V[:, 1:2]) / .55, 0, 1)**1.5 * (.6 + .4 * np.sin(V[:, 0:1] * 31 + V[:, 1:2] * 23) * np.sin(V[:, 2:3] * 27)); C[:, :3] = C[:, :3] * (1 - .45 * d_) + np.where(C[:, 3:4] > 0, C[:, :3] * .3, srgb('#8a6b48') * .8) * .45 * d_; C[:, :3] = np.clip(C[:, :3], 0, 1)**(1 / 2.2); ix = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ix, 1); w /= w.sum(1)[:, None]; w8 = np.round(w * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
        lo, hi = V.min(0), V.max(0); sc = float((hi - lo).max()); parts = [('pos', np.round((V - lo) / sc * 65535).astype('<u2')), ('nor', np.c_[np.round(N * 127), k * 127].astype('i1')), ('uv', U.astype('<f2')), ('col', np.c_[np.round(C[:, :3] * 255), C[:, 3]].astype('u1')), ('ski', ix.astype('u1')), ('skw', w8.astype('u1')), ('lay', L.astype('u1')), ('idx', T.astype('<u2'))]
        e = {'n': len(V), 'tri': len(T), 'lo': lo.round(4).tolist(), 'sc': round(sc, 5), 'hi': hi.round(3).tolist(), 'bones': [[n, p if p in h.id or p in [b[0] for b in h.bones] else None, np.round(q, 4).tolist()] for n, p, q in h.bones], 'at': {}}
        for n, a in parts: blob += b'\0' * (-len(blob) % 4); e['at'][n] = [len(blob), a.size]; blob += a.tobytes()
        meta[name] = e; print(name, len(V), 'đỉnh', len(T), 'tam giác', lo.round(2), hi.round(2), flush=True)
    open(out + '/quan.bin', 'wb').write(blob); json.dump(meta, open(out + '/quan.json', 'w'), separators=(',', ':')); print(len(blob) // 1024, 'KB')
