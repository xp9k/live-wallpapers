"""Old dark brown pine for all furniture: one tile of 2.2 x 1.1 m, grain along x.
wood-colour.webp  colour
wood-normal.webp  normal map (OpenGL, y up)
wood-grain.webp   R free, G roughness, B height (0.5 is the mean face)
wood-age.webp     stains over many boards: R dirt clouds, G black patches and streaks, B scrubbed grey, water rings
wood-end.webp     end grain, 0.3 m
Run from the project root: python build/textures/wood.py"""
import cv2
import numpy as np

W, H = 4096, 2048
OUT = 'src/assets/textures/'
rng = np.random.default_rng(1871)


def noise(lx, ly, power=1.0, w=W, h=H):
    """Tileable noise with correlation lengths lx, ly in pixels, mean 0, deviation 1."""
    white = np.fft.rfft2(rng.standard_normal((h, w), dtype=np.float32))
    k = np.hypot(np.fft.rfftfreq(w)[None, :] * lx, np.fft.fftfreq(h)[:, None] * ly)
    out = np.fft.irfft2(white / (1 + (k * 2.2) ** 2) ** power, s=(h, w))
    out -= out.mean()
    return (out / out.std()).astype(np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


y, x = np.mgrid[0:H, 0:W].astype(np.float32)
wrapx, wrapy = (lambda d: (d + W / 2) % W - W / 2), (lambda d: (d + H / 2) % H - H / 2)

# Growth rings: years were good and bad, so rings are wide and narrow in turn.
rings = 165
years = np.exp(.55 * noise(W * 3, 210, 2) + .32 * noise(W * 3, 46, 2))
ring = np.cumsum(years, 0)
ring *= rings / ring[-1:, :]
ring += 4.5 * noise(2600, 420, 2.2) + .5 * noise(800, 80, 2.2) + .10 * noise(130, 9, 1.5)
# Boards cut beside the heart show nested arches.
bold = np.zeros((H, W), np.float32)
for i in range(7):
    cx, cy = (i + rng.uniform(.1, .9)) * W / 7, rng.uniform(0, H)
    dx, dy = wrapx(x - cx), wrapy(y - cy)
    lx, ly = rng.uniform(520, 980), rng.uniform(80, 150)
    d = np.sqrt((dx / lx) ** 2 + ((dy + .00006 * dx * dx * rng.uniform(-1, 1)) / ly) ** 2 + .02)
    arch = np.exp(-d * d * .9)
    ring += rng.choice([-1, 1]) * rng.uniform(9, 14) * arch
    bold = np.maximum(bold, arch)
knots, cores, stars = (np.zeros((H, W), np.float32) for _ in range(3))
for i in range(13):
    kx, ky = rng.uniform(0, W), rng.uniform(0, H)
    r = rng.choice([8, 13, 19, 27], p=[.3, .3, .25, .15]) * rng.uniform(.85, 1.2)
    dx, dy = wrapx(x - kx), wrapy(y - ky)
    turn = np.arctan2(dy, dx)
    d = np.hypot(dx * rng.uniform(.55, .95), dy) * (1 + .09 * np.sin(turn * 3 + i) + .07 * np.sin(turn * 5 - i))
    ring += rng.choice([-1, 1]) * (r / 3.2) * np.exp(-(np.hypot(dx * .33, dy) / (r * 2.1)) ** 2)
    cores = np.maximum(cores, 1 - smooth(r * .7, r * 1.1, d))
    knots = np.maximum(knots, .8 * np.exp(-np.maximum(0, np.hypot(dx * .32, dy) - r * .8) / (r * .6)))
    knots = np.maximum(knots, .8 * np.exp(-((d - r) / 2.6) ** 2))
    stars = np.maximum(stars, (1 - smooth(r * .9, r, d)) * np.clip(1 - np.abs(np.sin(turn * 1.5 + i)) * d / 1.4, 0, 1))
    ring = np.where(d < r, i * 7 + d / 3.1, ring)

f = ring - np.floor(ring)
late = smooth(.2, .88, f) * (1 - smooth(.93, 1.0, f))
# Each ring is dark in its own measure and fades along the board.
own = np.modf(np.sin(np.floor(ring) * 127.1) * 43758.5)[0] * .5 + .5
late *= (.35 + .65 * own) * np.clip(.62 + .30 * noise(700, 50) + .45 * bold, .12, 1.15)
fibre, fine = noise(300, 1.7, 1.2), noise(70, .9)
pores = smooth(1.2, 2.6, noise(46, 1.3))

# Checks and cracks follow the grain, thin at both ends, some a metre long.
cracks = np.zeros((H, W), np.float32)
slope = (np.roll(ring, -4, 1) - np.roll(ring, 4, 1)) / 8
across = np.clip((np.roll(ring, -4, 0) - np.roll(ring, 4, 0)) / 8, .03, None)
tilt = cv2.GaussianBlur(np.nan_to_num(np.clip(-slope / across, -.2, .2)).astype(np.float32), (0, 0), 7)
for i in range(300):
    cx, cy = rng.uniform(0, W), rng.uniform(0, H)
    length = int(rng.choice([70, 220, 600, 1500], p=[.50, .28, .15, .07]) * rng.uniform(.6, 1.3))
    wide = rng.uniform(.35, .9) + length / 620
    jump = rng.standard_normal(length) * .2
    gone = noise(60, 60, 1, 512, 8)[0]
    for s in range(length):
        w = wide * np.sin(np.pi * s / length) ** .6 * np.clip(.75 + .45 * gone[(s // 2) % 512], 0, 1.4)
        cy += tilt[int(cy) % H, int(cx) % W] + jump[s]
        cx += 1
        base = int(np.floor(cy))
        for o in range(-4, 5):
            a = min(1, w + .5 - abs(base + o - cy))
            if a > 0:
                p, q = (base + o) % H, int(cx) % W
                cracks[p, q] = max(cracks[p, q], a * min(1, .3 + w * .5))

# Scratches, dents, and the ripple of plane and saw in patches.
marks = np.zeros((H, W), np.float32)
for i in range(900):
    cx, cy = rng.uniform(0, W), rng.uniform(0, H)
    a = rng.normal(0, .5) if rng.uniform() < .6 else rng.uniform(-1.5, 1.5)
    length = rng.exponential(65) + 10
    run = np.arange(0, length, .7)
    bow = rng.normal(0, .0012)
    px, py = cx + run * np.cos(a) - bow * run ** 2 * np.sin(a), cy + run * np.sin(a) + bow * run ** 2 * np.cos(a)
    np.maximum.at(marks, (py.astype(int) % H, px.astype(int) % W), rng.uniform(.15, .9) * np.sin(np.pi * run / length) ** .5)
marks = cv2.GaussianBlur(marks, (0, 0), .7) * 1.5
dents = smooth(1.9, 3.0, noise(34, 20, 2))
saw = np.sin(x * 2 * np.pi * 176 / W + 1.6 * noise(300, 500, 2)) * smooth(.5, 1.6, noise(700, 260, 2))

height = .42 * late + .12 * fibre + .06 * fine - .2 * pores - 2.4 * cracks - .4 * marks - 1.3 * dents \
    + .35 * cores - 1.2 * stars + .30 * noise(700, 110, 2) + .5 * noise(170, 60, 2) + .14 * saw
height = height.astype(np.float32)

# Colour in linear light: umber with a red tone, black wax in the pores and the soft rings.
lin = lambda r, g, b: (np.array([r, g, b], np.float32) / 255) ** 2.2
early, latec, dark, warm = lin(98, 72, 55), lin(56, 38, 29), lin(24, 18, 15), lin(110, 72, 49)
mix = lambda a, b, t: a + (b - a) * t[..., None]
c = mix(np.broadcast_to(early, (H, W, 3)), latec, np.clip(late * .95 + .09 * fibre + .10, 0, 1))
c = mix(c, warm, .5 * smooth(-.6, 1.6, noise(900, 130)) * (1 - late * .5))
soot = smooth(.5, 2.1, .62 * noise(700, 9, 1.1) + .55 * noise(340, 60, 1.4) + .3 * noise(60, 12))
c = mix(c, dark, .74 * soot)
c = mix(c, lin(42, 25, 18), np.clip(knots * .8, 0, 1))
c = mix(c, lin(36, 22, 17) * (1 + .7 * late[..., None]), cores * .85)
c = mix(c, dark, np.clip(pores * .55 + dents * .25, 0, 1))
c = c * np.exp(.20 * noise(1100, 160, 1.4) + .13 * fibre + .10 * fine + .012 * saw)[..., None]
c = mix(c, lin(128, 104, 86), np.clip(marks * .32, 0, .42))
c = mix(c, dark * .25, np.clip(cracks * 1.1 + stars, 0, 1))
srgb = np.clip(c, 0, 1) ** (1 / 2.2) * 255
print('mean colour', (c.reshape(-1, 3).mean(0) ** (1 / 2.2) * 255).round(1))

rough = .60 + .08 * late - .06 * noise(400, 120) + .06 * fine + .22 * cracks + .12 * pores + .12 * soot
s = 1.15
nx, ny = -(np.roll(height, -1, 1) - np.roll(height, 1, 1)) * s, (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * s
l = np.sqrt(nx * nx + ny * ny + 1)


def save(name, rgb, quality):
    cv2.imwrite(OUT + name, np.clip(rgb, 0, 255).round().astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, quality])


save('wood-colour.webp', srgb, 88)
save('wood-normal.webp', np.stack([nx / l, ny / l, 1 / l], -1) * 127.5 + 127.5, 78)
pack = np.stack([np.zeros_like(rough), np.clip(rough, .3, 1) * 255, np.clip(.5 + height * .2, 0, 1) * 255], -1)
save('wood-grain.webp', cv2.resize(pack.astype(np.float32), (2048, 1024), interpolation=cv2.INTER_AREA), 80)

# Age: laid over the boards at its own scale, 1.7 m along the grain and .85 across.
A, B = 1024, 512
n = lambda *a: noise(*a, w=A, h=B)
cloud = np.clip(.5 + .22 * n(260, 130, 1.6) + .13 * n(60, 30, 1.4) + .06 * n(9, 6), 0, 1)
patch = .8 * n(230, 60, 1.7) + .45 * n(50, 14, 1.4) + .25 * n(10, 4)
black = smooth(.9, 1.9, patch) + .75 * smooth(1.0, 2.3, .8 * n(330, 6, 1.2) + .5 * n(80, 30, 1.4))
scrub = smooth(-.1, 1.8, .8 * n(210, 90, 1.7) + .4 * n(40, 9, 1.3)) * .8
v, u = np.mgrid[0:B, 0:A].astype(np.float32)
for i in range(9):
    dx, dy = (u - rng.uniform(0, A) + A / 2) % A - A / 2, (v - rng.uniform(0, B) + B / 2) % B - B / 2
    r, wob = rng.uniform(18, 34), np.arctan2(dy, dx)
    d = np.hypot(dx, dy) * (1 + .03 * np.sin(wob * 2 + i))
    rim = np.exp(-((d - r) / 1.6) ** 2) * np.clip(.55 + .6 * np.sin(wob + i) + .3 * n(12, 12), 0, 1)
    black += rim * .5
    scrub += .35 * (1 - smooth(r - 4, r, d))
save('wood-age.webp', np.stack([cloud, np.clip(black, 0, 1), np.clip(scrub, 0, 1)], -1) * 255, 86)

# End grain: rings round a heart outside the tile, medullary rays, drying cracks, dirt.
M = 512
v, u = np.mgrid[0:M, 0:M].astype(np.float32) / M
small = lambda s: noise(s, s, w=M, h=M)
r = np.hypot(u - .5, v + .25) + .012 * small(160) + .002 * small(20)
a = np.arctan2(u - .5, v + .25)
f = r * 62 % 1
late = smooth(.3, .92, f) * (1 - smooth(.94, 1, f))
rays = np.abs(np.sin(a * 420 + small(30))) ** 8
crack = np.zeros((M, M), np.float32)
for i in range(16):
    at, lo = rng.uniform(-.75, .75), rng.uniform(.3, 1)
    crack = np.maximum(crack, np.clip(1 - np.abs(a - at - .01 * small(60)) * r * 320, 0, 1) * smooth(lo, lo + .05, r) * (1 - smooth(lo + .12, lo + .3, r)))
c = lin(76, 56, 43) + (lin(40, 28, 21) - lin(76, 56, 43)) * late[..., None]
c = c * np.exp(.3 * small(90) + .12 * small(3))[..., None] * (1 + .15 * rays[..., None])
c = c + (dark * .3 - c) * np.clip(crack, 0, 1)[..., None]
save('wood-end.webp', np.clip(c, 0, 1) ** (1 / 2.2) * 255, 82)
