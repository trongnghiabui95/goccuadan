# python3 vat_lieu.py <thư mục ra>: vẽ các lớp vật liệu (màu + độ gồ) dùng chung cho mọi quân cờ.
import sys, numpy as np
from PIL import Image, ImageFilter
out = sys.argv[1]; here = __file__.rsplit('/', 3)[0]; S = 512
R = np.random.default_rng(7)
def noise(n, oct=5, sx=1, sy=1, seed=0):
    r = np.random.default_rng(seed); a = np.zeros((n, n)); amp = 1
    for o in range(oct):
        fx, fy = 4 * sx * 2**o, 4 * sy * 2**o
        g = r.random((max(1, fy), max(1, fx))); y = np.arange(n) / n * g.shape[0]; x = np.arange(n) / n * g.shape[1]
        y0, x0 = y.astype(int), x.astype(int); fy_, fx_ = y - y0, x - x0; fy_, fx_ = fy_**2 * (3 - 2 * fy_), fx_**2 * (3 - 2 * fx_)
        Y0, Y1, X0, X1 = y0 % g.shape[0], (y0 + 1) % g.shape[0], x0 % g.shape[1], (x0 + 1) % g.shape[1]
        a += amp * ((g[np.ix_(Y0, X0)] * (1 - fx_) + g[np.ix_(Y0, X1)] * fx_).T * (1 - fy_) + (g[np.ix_(Y1, X0)] * (1 - fx_) + g[np.ix_(Y1, X1)] * fx_).T * fy_).T; amp *= .5
    return (a - a.min()) / (a.max() - a.min())
v, u = np.mgrid[0:S, 0:S] / S
def grey(c, h): return np.repeat(np.clip(c, 0, 1)[..., None], 3, 2), np.clip(h, 0, 1)
L = []
face = np.asarray(Image.open(here + '/public/nguoi/nam4-x.webp').convert('RGB').crop((512, 0, 1024, 512)), float) / 255
hand = np.asarray(Image.open(here + '/public/nguoi/nam4-x.webp').convert('RGB').crop((0, 0, 512, 512)), float) / 255
tone = np.array([.94, .86, .82])
L.append((face * tone, face.mean(2))); L.append((hand * tone, hand.mean(2)))
# 2 giáp phiến: hàng phiến so le, dây đan ngang
rows, cols = 6, 8; r = v * rows; k = np.floor(r); c = u * cols + (k % 2) * .5; fr, fc = r % 1, c % 1
ma = np.random.default_rng(5).random((rows, cols))[k.astype(int) % rows, np.floor(c).astype(int) % cols]
d = np.minimum(np.minimum(fc, 1 - fc) * 1.1, np.where(fr > .5, .5 - np.hypot(fc - .5, (fr - .5) * 1), .5)); plate = np.clip(d * 9, 0, 1)
h = plate * (.45 + .45 * fr); lace = (np.abs(fr - .2) < .055) & (np.abs(fc - .5) < .3); n = noise(S, 5, seed=1)
h = np.where(lace, .95, h); mon = np.clip(1 - np.abs(d - .09) * 22, 0, 1) * plate * np.clip(n * 2 - .5, 0, 1); xuoc = np.clip(noise(S, 5, 1, 14, 31) - .72, 0, 1) * 2.2 * plate
L.append(grey(.2 + .5 * plate + .17 * (ma - .5) * plate + .2 * (n - .5) + .12 * fr * plate + lace * .12 + .3 * mon + .16 * xuoc, h + .05 * (n - .5) * plate - .05 * xuoc))
# 3 vải
w = .5 + .25 * np.sin(u * 2 * np.pi * 128) + .25 * np.sin(v * 2 * np.pi * 128); f = noise(S, 5, 1, 1, 2); nh = 1 - np.abs(noise(S, 4, 2, 1, 41) - .5) * 2; nh = np.clip((nh - .55) / .45, 0, 1)**1.5; L.append(grey(.66 + .05 * (w - .5) + .26 * (f - .5) + .16 * nh, .1 * w + .35 * f + .55 * nh))
# 4 da thuộc
n = noise(S, 7, 2, 2, 3); L.append(grey(.62 + .5 * (n - .5), n))
# 5 thép
n = noise(S, 6, 1, 1, 4); s = noise(S, 5, 1, 12, 5); L.append(grey(.7 + .25 * (n - .5) + .12 * (s - .5), .5 + .3 * (n - .5)))
# 6 gỗ
s = noise(S, 5, 1, 8, 6); g = .5 + .5 * np.sin((v * 14 + noise(S, 3, 1, 1, 8) * 3) * 2 * np.pi); L.append(grey(.55 + .3 * (s - .5) + .13 * g, .6 * s + .3 * g))
# 7 mây đan
a, b = u * 14, v * 14; chk = (np.floor(a) + np.floor(b)) % 2; hx, hy = np.sin((b % 1) * np.pi), np.sin((a % 1) * np.pi); h = np.where(chk, hx * (.6 + .4 * hy), hy * (.6 + .4 * hx)); L.append(grey(.35 + .5 * h + .12 * (noise(S, 5, seed=9) - .5), h))
# 8 da voi: nếp nhăn
n = np.abs(noise(S, 6, 2, 3, 10) - .5) * 2; m = np.abs(noise(S, 6, 5, 2, 11) - .5) * 2; h = np.clip(np.minimum(n, m) * 5, 0, 1); L.append(grey(.6 + .1 * h + .16 * (noise(S, 4, seed=12) - .5), h))
# 9 lông ngựa
s = noise(S, 5, 14, 3, 13); L.append(grey(.72 + .07 * (s - .5) + .14 * (noise(S, 3, seed=14) - .5), .4 + .2 * s))
# 10 gấm hoa sen: nền tối, hoa sáng
c0 = np.zeros((S, S))
for cx, cy, sc in [(0, 0, 1), (.5, .5, 1), (1, 0, 1), (0, 1, 1), (1, 1, 1), (.5, 0, .45), (.5, 1, .45), (0, .5, .45), (1, .5, .45)]:
    x, y = (u - cx) / sc, (v - cy) / sc; rr, t = np.hypot(x, y), np.arctan2(y, x); p = .13 + .065 * np.abs(np.cos(t * 4)); c0 = np.maximum(c0, np.clip((.012 - np.abs(rr - p)) * 120, 0, 1)); c0 = np.maximum(c0, np.clip((.045 - rr) * 90, 0, 1)); c0 = np.maximum(c0, np.clip((.008 - np.abs(rr - .075)) * 120, 0, 1))
L.append(grey(.5 + .05 * (w - .5) + .14 * (f - .5) + .5 * c0, .12 * w + .6 * c0))
# 11 tóc, bờm
s = noise(S, 6, 24, 1, 15); L.append(grey(.35 + .7 * (s - .3), s))
# 12 đồng chạm
n = noise(S, 6, 2, 2, 16); band = (np.abs((v * 6) % 1 - .5) > .42); L.append(grey(.62 + .45 * (n - .5) + band * .14, .4 * n + band * .5))
Image.open(here + '/public/nguoi/nam4.webp').convert('RGB').crop((1024, 0, 2048, 1024)).save(out + '/mat.webp', quality=88)
C = np.concatenate([l[0] for l in L]); H = np.concatenate([l[1] for l in L])
im = Image.fromarray((np.clip(C, 0, 1) * 255).astype('uint8')); im.save(f'{out}/mau.webp', quality=88); Image.fromarray((H * 255).astype('uint8')).save(f'{out}/go.webp', quality=85)
# mặt đất: đất nện, sỏi, vết nứt; và lá tre, lá cọ
N = 1024; a = noise(N, 7, 1, 1, 20); b = noise(N, 6, 6, 6, 21); e = noise(N, 5, 2, 2, 22); g = np.zeros((N, N))
yy, xx = np.mgrid[0:N, 0:N]
for _ in range(1500):
    x, y, q = R.integers(0, N), R.integers(0, N), R.random()**4 * 6 + 1.2; x0, x1, y0, y1 = max(0, x - 9), min(N, x + 9), max(0, y - 9), min(N, y + 9); D = np.hypot(xx[y0:y1, x0:x1] - x, (yy[y0:y1, x0:x1] - y) * 1.25); g[y0:y1, x0:x1] = np.maximum(g[y0:y1, x0:x1], np.clip(1 - D / q, 0, 1)**.5)
lo, hi_ = np.array([.50, .385, .25]), np.array([.80, .67, .475]); t = np.clip(.5 + (a - .5) * .9 + (b - .5) * .5, 0, 1)[..., None]; col = lo * (1 - t) + hi_ * t; col = col * (1 + (g[..., None] - .25 * (g > 0)[..., None]) * .25); ht = np.clip(.35 * a + .3 * b + .5 * g, 0, 1)
Image.fromarray((np.clip(col, 0, 1) * 255).astype('uint8')).save(f'{out}/dat.webp', quality=80); Image.fromarray((ht * 255).astype('uint8')).save(f'{out}/dat-go.webp', quality=75)
