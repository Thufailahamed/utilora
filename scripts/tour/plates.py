"""Prepares the photographs for the tour films (needs numpy and opencv).

python3 scripts/tour/plates.py
photos/corgi-cutout.png is what Utilora's own background remover returned for
corgi.jpg, and photos/lake-compressed.jpg what its compressor made of lake.jpg.
Writes plates/: photos with a flat screen, a loose finger, a clean desk."""
import json
import os
import cv2
import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
os.chdir(here)
meta = {}
read = lambda n: cv2.imread(f"photos/{n}.jpg")
step = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
jpg = lambda n, im: cv2.imwrite(f"plates/{n}.jpg", im, [cv2.IMWRITE_JPEG_QUALITY, 92])


def rgba(name, im, a):
    cv2.imwrite(f"plates/{name}.webp", np.dstack([im, np.clip(a * 255, 0, 255).astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 92])


def clean(im, a, solid=0.97, radius=9):
    """Pulls colour out from the solid part of a cutout, so edges carry no halo."""
    k = (a > solid).astype(np.float32)
    k = cv2.erode(k, np.ones((3, 3)))
    f = im.astype(np.float32)
    col, w = f * k[..., None], k.copy()
    out = np.where(k[..., None] > 0, f, 0)
    done = k > 0
    for r in (radius, radius * 3, radius * 9):
        c1, w1 = cv2.GaussianBlur(col, (0, 0), r / 2), cv2.GaussianBlur(w, (0, 0), r / 2)
        fill = ~done & (w1 > 1e-3)
        out[fill] = (c1 / np.maximum(w1, 1e-6)[..., None])[fill]
        done |= fill
    return np.clip(out, 0, 255).astype(np.uint8)


# ---- Phone: warp the whole photo so the screen is a true rectangle.
Z = 1.5
src = np.float32([[100, 110], [679, 61], [940, 1262], [321, 1331]]) + np.float32([850, 100])
w, h, ang = 622 * Z, 1282 * Z, np.radians(-7.5)
mid = src.mean(0) * Z
rot = np.array([[np.cos(ang), -np.sin(ang)], [np.sin(ang), np.cos(ang)]])
dst = np.float32([rot @ np.array([sx * w / 2, sy * h / 2]) + mid for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
size = (3600, 2400)
M = cv2.getPerspectiveTransform(src, dst)
phone = cv2.warpPerspective(read("phone"), M, size, flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
jpg("phone", phone)
yy, xx = np.mgrid[0:2400, 0:3600].astype(np.float32)
u = (xx - mid[0]) * np.cos(-ang) - (yy - mid[1]) * np.sin(-ang) + w / 2
v = (xx - mid[0]) * np.sin(-ang) + (yy - mid[1]) * np.cos(-ang) + h / 2
white = step(cv2.GaussianBlur(phone, (0, 0), 1.2).min(2).astype(np.float32), 150, 222)
inside = step(np.minimum(np.minimum(u, w - u), np.minimum(v, h - v)), -14, -6)
hand2 = (u > 60) & (v > h * 0.55) | (v > h * 0.86)
notch = v < h * 0.1
grow = cv2.dilate(white, np.ones((3, 3)))
mask = np.where(hand2, inside * step(np.minimum(np.minimum(u, w - u), h - v), 0, 5), grow * inside)
# Round the corners, two of which the fingers hide.
r = 118.0
for cu in (r, w - r):
    for cv in (r, h - r):
        corner = ((u < r) if cu == r else (u > w - r)) & ((v < r) if cv == r else (v > h - r))
        d = np.hypot(u - cu, v - cv)
        mask = np.where(corner, np.minimum(mask, 1 - step(d, r - 3, r + 2)), mask)
rgba("screen", np.full_like(phone, 255), mask)
# The nail is as bright as the screen, but skin is warm and the screen is cool.
soft = cv2.GaussianBlur(phone, (0, 0), 2).astype(np.float32)
warm = soft[..., 2] - soft[..., 0]
room = np.minimum(np.minimum(u, w - u), h - v)
fa = np.where(room > 20, np.maximum(1 - white, step(warm, -6, 14)), step(warm, 14, 34))
fa = np.where(hand2, fa, 0) * (room > -10)
n, lab, st, _ = cv2.connectedComponentsWithStats((fa > 0.4).astype(np.uint8))
keep = cv2.dilate((np.isin(lab, [i for i in range(1, n) if st[i, 4] > 30000])).astype(np.uint8), np.ones((9, 9)))
fa = cv2.morphologyEx((fa * keep).astype(np.float32), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
fa = cv2.GaussianBlur(cv2.erode(fa, np.ones((5, 5))), (0, 0), 1.6)
rgba("finger", clean(phone, fa), fa)
tipy = np.where((fa > 0.6).any(1))[0].min()
tipx = np.where(fa[tipy + 40] > 0.6)[0].mean()
i, j = int(tipy + 40), int(tipx)
meta["phone"] = dict(mid=mid.tolist(), w=w, h=h, ang=float(ang), tip=[float(u[i, j]) / w, float(v[i, j]) / h])

# ---- Desk: lift the blank sheets off, keep one as paper texture.
desk = read("desk")
quad = np.float32([[95, 218], [723, 58], [988, 955], [345, 1132]]) + np.float32([1000, 300])
tex = cv2.warpPerspective(desk, cv2.getPerspectiveTransform(quad, np.float32([[0, 0], [900, 0], [900, 1272], [0, 1272]])), (900, 1272))
tex = tex[14:-14, 14:-14]
g = cv2.cvtColor(tex, cv2.COLOR_BGR2GRAY).astype(np.float32)
g = 246 + (g - cv2.GaussianBlur(g, (0, 0), 120)) * 1.5
g = np.clip(g, 215, 255).astype(np.uint8)
jpg("paper", cv2.merge([g, g, g]))
hole = np.zeros(desk.shape[:2], np.uint8)
poly = np.int32([[62, 150], [160, 135], [330, 118], [735, 25], [850, 85], [905, 560], [925, 660], [1025, 960], [980, 1070], [350, 1165], [240, 1135], [200, 720], [60, 230]]) + [1000, 300]
cv2.fillPoly(hole, [poly], 255)
s = 8
small = cv2.resize(desk, None, fx=1 / s, fy=1 / s, interpolation=cv2.INTER_AREA).astype(np.float32)
hm = cv2.resize(hole, (small.shape[1], small.shape[0])) > 0
fill = cv2.inpaint(small.astype(np.uint8), hm.astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32)
for _ in range(4000):
    fill[hm] = cv2.blur(fill, (3, 3))[hm]
big = cv2.resize(cv2.GaussianBlur(fill, (0, 0), 1), (desk.shape[1], desk.shape[0]), interpolation=cv2.INTER_CUBIC)
big += np.random.default_rng(1).normal(0, 1.6, big.shape[:2])[..., None]
k = cv2.GaussianBlur((hole > 0).astype(np.float32), (0, 0), 7)[..., None]
jpg("desk", np.clip(desk * (1 - k) + big * k, 0, 255).astype(np.uint8))

# ---- Corgi: tighten the edge the remover returned.
cut = cv2.imread("photos/corgi-cutout.png", cv2.IMREAD_UNCHANGED)
dog = read("corgi")
a = cut[..., 3].astype(np.float32) / 255
a = cv2.ximgproc.guidedFilter(dog, a, 14, 60) if hasattr(cv2, "ximgproc") else a
a = step(a, 0.5, 0.93)
n, lab, st, _ = cv2.connectedComponentsWithStats((a > 0.5).astype(np.uint8))
# Bright leaves behind the ear came along with the dog.
gap = np.zeros(a.shape, np.uint8)
cv2.fillPoly(gap, [np.int32([[1288, 535], [1320, 535], [1320, 712], [1206, 712], [1199, 684]])], 1)
a *= 1 - cv2.GaussianBlur(gap.astype(np.float32), (0, 0), 1.5)
main = lab == 1 + np.argmax(st[1:, 4])
a = cv2.GaussianBlur(a * cv2.dilate(main.astype(np.uint8), np.ones((7, 7))), (0, 0), 1)
rgba("dog", clean(dog, a, 0.99), a)
# The field with nobody in it, for the moment the scenery slides.
hm = cv2.resize(cv2.dilate((cut[..., 3] > 12).astype(np.uint8), np.ones((61, 61))), (300, 200)) > 0
sm = cv2.resize(dog, (300, 200), interpolation=cv2.INTER_AREA)
fl = cv2.inpaint(sm, hm.astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32)
for _ in range(60):
    fl[hm] = cv2.blur(fl, (3, 3))[hm]
bg = cv2.resize(fl, (2400, 1600), interpolation=cv2.INTER_CUBIC)
k = cv2.GaussianBlur(cv2.resize(hm.astype(np.float32), (2400, 1600)), (0, 0), 9)[..., None]
jpg("field", np.clip(dog * (1 - k) + bg * k, 0, 255).astype(np.uint8))

# ---- Plant: lift the leaves off the wall so they can grow.
co = read("coins")
lo = co.astype(np.float32)
green = lo[..., 1] - np.maximum(lo[..., 0], lo[..., 2] * 0.92)
a = step(cv2.GaussianBlur(green, (0, 0), 1.5), 5, 24)
Y = np.mgrid[0:1600, 0:2400][0]
seed = np.full(a.shape, cv2.GC_PR_BGD, np.uint8)
near = cv2.dilate((a > 0.5).astype(np.uint8), np.ones((61, 61))) > 0
seed[~near] = cv2.GC_BGD
seed[cv2.dilate((a > 0.5).astype(np.uint8), np.ones((25, 25))) > 0] = cv2.GC_PR_FGD
seed[cv2.erode((a > 0.9).astype(np.uint8), np.ones((5, 5))) > 0] = cv2.GC_FGD
seed[:, :520] = seed[:, 1140:] = cv2.GC_BGD
seed[:300] = seed[830:] = cv2.GC_BGD
cv2.setRNGSeed(1)
cv2.grabCut(co, seed, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
a = ((seed == 1) | (seed == 3)).astype(np.float32)
X = np.mgrid[0:1600, 0:2400][1]
chroma = lo.max(2) - lo.min(2)
left, right = np.interp(Y, [640, 800], [776, 830]), np.interp(Y, [500, 800], [873, 878])
stem = ((np.abs(X - left) < 15) & (Y > 630) | (np.abs(X - right) < 14) & (Y > 520)) & (Y < 816)
a = np.maximum(a, cv2.morphologyEx((stem * step(chroma, 24, 44)).astype(np.float32), cv2.MORPH_CLOSE, np.ones((9, 5))))
a = cv2.GaussianBlur(cv2.erode(a, np.ones((3, 3))), (0, 0), 1.2)
a *= 1 - step(Y.astype(np.float32), 775, 815)
grow = cv2.dilate((a > 0.08).astype(np.uint8), np.ones((45, 45)))
grow[800:] = 0
sm = cv2.resize(co, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
gm = cv2.resize(grow, (600, 400)) > 0
fl = cv2.inpaint(sm, gm.astype(np.uint8), 4, cv2.INPAINT_TELEA).astype(np.float32)
for _ in range(1500):
    fl[gm] = cv2.blur(fl, (3, 3))[gm]
bg = cv2.resize(fl, (2400, 1600), interpolation=cv2.INTER_CUBIC) + np.random.default_rng(2).normal(0, 1.2, (1600, 2400))[..., None]
k = cv2.GaussianBlur(grow.astype(np.float32), (0, 0), 4)[..., None]
jpg("coins", np.clip(co * (1 - k) + bg * k, 0, 255).astype(np.uint8))
rgba("plant", clean(co, a, 0.9, 5), a)

json.dump(meta, open("plates/meta.json", "w"), indent=2)
print(json.dumps(meta))
