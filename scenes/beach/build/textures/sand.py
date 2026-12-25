# python build/textures/sand.py in scenes/beach. The relief of the trampled beach, src/assets/sand/relief.webp.
# Nothing here is a noise picture of dunes: people walk over loose sand for a long time, every
# step presses a print and pushes its sand aside, slopes steeper than sand can hold slide down,
# and the sea breeze carries the crests on and fills the hollows. The last steps stay sharp.
import os
import cv2
import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
# The map of sand-field.js: world x from -7.68 to 7.68 m, distance from the eye 4.4 to 10.4 m.
W, H, CELL, LEFT, NEAR = 2560, 1000, .006, -7.68, 4.4
rng = np.random.default_rng(20261224)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def axes(k):
    x = LEFT + (np.arange(W // k) + .5) * CELL * k
    s = NEAR + (np.arange(H // k) + .5) * CELL * k
    return np.meshgrid(x.astype(np.float32), s.astype(np.float32))


def shoreline(x):  # as in layout.js
    return 11.35 + .95 * smooth(-1.4, 6.1, x) + .22 * np.sin(x * .41 + .6) + .1 * np.sin(x * 1.13 + 2.1)


def rough(k, size, seed):
    """Soft random field, about -1..1, features of this size in metres."""
    r = np.random.default_rng(seed)
    small = r.normal(size=(int(H * CELL / size) + 5, int(W * CELL / size) + 5)).astype(np.float32)
    big = cv2.resize(small, None, fx=size / CELL / k, fy=size / CELL / k, interpolation=cv2.INTER_CUBIC)
    return big[:H // k, :W // k].copy()


def slide(h, cell, rounds, hold):
    """Sand steeper than it can hold moves down to the neighbours."""
    for _ in range(rounds):
        out = np.zeros_like(h)
        for dy, dx, far in ((0, 1, 1), (1, 0, 1), (1, 1, 1.414), (1, -1, 1.414)):
            a = h[:h.shape[0] - dy, max(0, -dx):h.shape[1] - max(0, dx)]
            b = h[dy:, max(0, dx):h.shape[1] - max(0, -dx)]
            limit = hold[:a.shape[0], :a.shape[1]] * cell * far
            d = a - b
            move = .14 * (np.maximum(0, d - limit) - np.maximum(0, -d - limit))
            out[:h.shape[0] - dy, max(0, -dx):h.shape[1] - max(0, dx)] -= move
            out[dy:, max(0, dx):h.shape[1] - max(0, -dx)] += move
        h += out
    return h


def blow(h, k, reach):
    """The breeze from the sea carries high sand on faster: long windward sides, steep lee sides."""
    y, x = np.mgrid[0:h.shape[0], 0:h.shape[1]].astype(np.float32)
    step = reach * cv2.GaussianBlur(h, (0, 0), 2) / (CELL * k)
    return cv2.remap(h, x + .3 * step, y + step, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)


def press(h, k, x, s, turn, size, depth, side, fresh):
    """One step of a bare foot. The sand of the print goes to its rim, most of it backwards."""
    cell = CELL * k
    reach = int(.36 * size / cell)
    cx, cy = (x - LEFT) / cell, (s - NEAR) / cell
    x0, x1 = max(0, int(cx) - reach), min(h.shape[1], int(cx) + reach)
    y0, y1 = max(0, int(cy) - reach), min(h.shape[0], int(cy) + reach)
    if x1 - x0 < 8 or y1 - y0 < 8:
        return
    gy, gx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    gx, gy = (gx - cx) * cell / size, (gy - cy) * cell / size
    c, n = np.cos(turn), np.sin(turn)
    u, v = gx * c + gy * n, (gy * c - gx * n) * side
    # Outline: heel, ball and the bridge between them, bent like a foot.
    v = v + .012 * np.cos(u * 11)
    ball = np.hypot((u - .062) / 1.25, v + .004) - .047
    heel = np.hypot((u + .083) / 1.1, v - .002) - .034
    bridge = np.hypot(np.maximum(0, np.abs(u) - .06), v - .012) - .027
    m = np.minimum(np.minimum(ball, heel), bridge)
    wobble = cv2.GaussianBlur(rng.normal(size=m.shape).astype(np.float32), (0, 0), max(1.2, .014 / cell))
    m = m + wobble / max(1e-6, wobble.std()) * .0035 * fresh
    inside = smooth(.012, -.022, m)
    deep = inside * (.72 + .28 * smooth(-.02, .09, u) + .2 * smooth(-.06, -.1, u))
    rim = np.exp(-((m - .03) / .022) ** 2) * (1 - inside)
    angle = np.arctan2(v, u)
    rim *= np.maximum(.1, 1 - .75 * np.cos(angle) + .4 * np.cos(angle * 3 + rng.uniform(0, 6)) + .25 * np.sin(angle))
    old = h[y0:y1, x0:x1]
    level = np.average(old, weights=inside + 1e-4)
    # A foot presses to a level, it does not copy the ground below it.
    pressed = old + inside * .65 * (level - old) - depth * deep
    gone = np.sum(old - pressed)
    h[y0:y1, x0:x1] = pressed + rim * gone / max(1e-6, rim.sum())


def walk(people, fresh, k, h, limit):
    """Everyone has an own size, weight and way: most along the beach or up to the palm, few across."""
    for _ in range(people):
        size, weight, side = rng.uniform(.7, 1.28), rng.uniform(.018, .085), 1
        path, away, back = rng.choice(3, p=[.42, .36, .22]), rng.normal(0, .2), rng.choice([1, -1])
        t, turn = rng.uniform(0, 1), rng.uniform(0, 6.283)
        x, s = rng.uniform(LEFT, -LEFT), rng.uniform(NEAR, NEAR + 3.8)
        for _ in range(rng.integers(4, 15)):
            stride = rng.normal(.66, .05) * (.35 + .65 * size)
            if path < 2:
                (x, s), (x1, s1) = trail(path, t), trail(path, t + .01)
                far = np.hypot(x1 - x, s1 - s)
                turn = np.arctan2(s1 - s, x1 - x) + (np.pi if back < 0 else 0)
                x, s = x - away * (s1 - s) / far, s + away * (x1 - x) / far
                t += back * stride * .01 / far
                away += rng.normal(0, .035)
            else:
                turn += rng.normal(0, .12)
                x, s = x + np.cos(turn) * stride, s + np.sin(turn) * stride
            side = -side
            px, ps = x - side * np.sin(turn) * .085 * size, s + side * np.cos(turn) * .085 * size
            firm = limit(px, ps)
            if not (LEFT < px < -LEFT and NEAR - .1 < ps) or firm < .04:
                continue
            press(h, k, px, ps, turn + side * .14 + rng.normal(0, .09), size, weight * firm * rng.uniform(.6, 1.25), side, fresh)


def trail(which, t):
    """The two ways that most people take."""
    if which:
        return -3 + 8.4 * t, 4.1 + 4.4 * max(0, t) ** 1.3 + .15 * np.sin(t * 7)
    return -8 + 16 * t, 7.35 + .3 * np.sin(t * 9.5 + .4) - .5 * t


# How much people walk there: the loose sand in front, hardly ever the packed sand by the water.
edge_seed = np.random.default_rng(5).normal(size=40)
edge = lambda x: 7.9 + .28 * np.interp(x, np.linspace(LEFT, -LEFT, 40), edge_seed) + .25 * np.sin(x * .55 + 1.2)
def busy(x, s):
    return float(smooth(edge(x) + .45, edge(x) - .5, s)) * (1 - .8 * np.exp(-((x - 5.82) ** 2 + (s - 9.3) ** 2) / 1.4))


# Old sand, on a coarse grid.
k = 2
loose = smooth(edge(axes(k)[0]) + .6, edge(axes(k)[0]) - .6, axes(k)[1]).astype(np.float32)
h = np.zeros_like(loose)
hold = np.full(h.shape, .62, np.float32) + .05 * rough(k, .05, 3)
for age in range(14):
    walk(5, .9, k, h, busy)
    h = slide(h, CELL * k, 50, hold * .85)
    h = blow(h, k, .7)
    h = cv2.GaussianBlur(h, (0, 0), 1.15)
    h = slide(h, CELL * k, 10, hold * .85)
h -= cv2.GaussianBlur(h, (0, 0), 70)
h += (.034 * rough(k, 1.5, 1) + .012 * rough(k, .6, 2)) * loose

# The last days, on the final grid.
h = cv2.resize(h, (W, H), interpolation=cv2.INTER_CUBIC)
X, Y = axes(1)
hold = np.full(h.shape, .6, np.float32) + .08 * rough(1, .02, 4) + .06 * rough(1, .06, 6)
for people, soft in (4, 3), (2, 1.8):
    walk(people, 1, 1, h, busy)
    h = slide(h, CELL, 90, hold * .85)
    h = blow(h, 1, .6)
    h = cv2.GaussianBlur(h, (0, 0), soft)
# Where nobody has walked for days the breeze draws faint ripples, broken into patches.
warp = 1.5 * rough(1, .55, 31) + .6 * rough(1, .2, 32)
quiet = 1 - smooth(.004, .02, cv2.GaussianBlur(np.abs(h - cv2.GaussianBlur(h, (0, 0), 12)), (0, 0), 14))
h += .0013 * np.sin(Y * 6.283 / .085 + X * 3.1 + warp) * quiet * smooth(-.2, 1., rough(1, .7, 33)) * smooth(edge(X) + .2, edge(X) - .5, Y)
# Somebody has just come from the sea, slowly and not very straight.
x, s, turn, side = -5.3, 8.75, -.75, 1
while s > NEAR - .2:
    turn += rng.normal(-.045, .06)
    x, s, side = x + np.cos(turn) * rng.normal(.6, .05), s + np.sin(turn) * rng.normal(.6, .05), -side
    press(h, 1, x - side * np.sin(turn) * .08, s + side * np.cos(turn) * .08, turn + side * .15 + rng.normal(0, .07), 1.02, rng.uniform(.026, .044) * (.3 + .7 * busy(x, s)), side, 1)
h = slide(h, CELL, 40, hold)

# Crumbs of the damp crust that feet have broken, in a few groups.
trod = smooth(edge(X) + .35, edge(X) - .45, Y).astype(np.float32)
where = trod * smooth(.7, 1.7, rough(1, .32, 8) + .5 * rough(1, .1, 9))
crumbs = np.zeros_like(h)
for _ in range(4200):
    x, y = rng.integers(8, W - 8), rng.integers(8, H - 8)
    if rng.random() > where[y, x]:
        continue
    r = rng.gamma(2.2, .002) + .003
    n = int(np.ceil(r / CELL)) + 2
    x0, x1, y0, y1 = max(0, x - n), min(W, x + n + 1), max(0, y - n), min(H, y + n + 1)
    gy, gx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    dx, dy, a = (gx - x + rng.uniform(-.5, .5)) * CELL, (gy - y + rng.uniform(-.5, .5)) * CELL, rng.uniform(.65, 1.5)
    bump = r * np.sqrt(np.maximum(0, 1.1 - (dx * dx * a + dy * dy / a) / (r * r)))
    crumbs[y0:y1, x0:x1] = np.maximum(crumbs[y0:y1, x0:x1], bump * .95)
h += crumbs

# Small dimples and knobs of loose sand. Packed sand is almost flat and keeps faint waves only.
h += trod * (.0011 * rough(1, .045, 11) + .0008 * rough(1, .02, 12)) + .0005 * rough(1, .03, 13) + .004 * rough(1, .8, 14)
calm = 1 - trod
r = Y - shoreline(X)

# Marks of earlier waves: each left a thin seam of grains at its highest edge, in long arcs.
marks = np.zeros_like(h)
for one in range(7):
    line = rng.uniform(-3.4, -1.5)
    arcs = np.stack([line + rng.uniform(-.25, .5) + ((X[0] - c) / rng.uniform(1.6, 3.4)) ** 2 * .32
                     for c in np.arange(LEFT - 1, 9, rng.uniform(1.9, 3.2)) + rng.normal(0, .5)])
    line = -np.log(np.exp(-arcs * 14).sum(0)) / 14 + .02 * rough(1, .16, 40 + one)[0] + .008 * rough(1, .05, 60 + one)[0]
    d = r - line[None]
    keep = smooth(-.4, .5, rough(1, .7, 80 + one))
    marks += keep * (.0021 * np.exp(-(d / .008) ** 2) - .0009 * smooth(0, .03, d) * np.exp(-np.maximum(d, 0) / .12))
h += marks * calm

# Water that runs back draws fine braided channels: drops wander down and carry a little sand.
carved = np.zeros_like(h)
px, ps = rng.uniform(0, W, 5200), rng.uniform(H * .7, H, 5200)
wander = rough(1, .05, 21), rough(1, .14, 22)
turn = rng.normal(0, .35, 5200)
for _ in range(520):
    i, j = px.astype(int) % W, np.clip(ps.astype(int), 0, H - 1)
    np.add.at(carved, (j, i), 1)
    turn = .93 * turn + .11 * wander[0][j, i] + .05 * wander[1][j, i]
    px, ps = px + np.sin(turn), ps + np.cos(turn)
    lost = ps >= H
    ps[lost] = rng.uniform(H * .65, H, lost.sum())
carved = cv2.GaussianBlur(carved, (0, 0), 1.3)
h -= .0011 * np.minimum(1.6, carved / 7) * calm * smooth(-2.9, -1.9, r)

# Air leaves the packed sand through pinholes with a tiny collar.
pits = np.zeros_like(h)
for _ in range(700):
    x = rng.uniform(4, W - 5)
    y = (shoreline(LEFT + x * CELL) - rng.choice([1.55, 2.0, 2.45]) + rng.normal(0, .1) - NEAR) / CELL
    if not 4 < y < H - 5:
        continue
    gy, gx = np.mgrid[int(y) - 3:int(y) + 4, int(x) - 3:int(x) + 4].astype(np.float32)
    d = np.hypot(gx - x, gy - y) * CELL / rng.uniform(.6, 1.2)
    pits[int(y) - 3:int(y) + 4, int(x) - 3:int(x) + 4] += .0012 * np.exp(-((d - .008) / .004) ** 2) - .0024 * np.exp(-(d / .0045) ** 2)
h += pits * calm

# The simulated surf runs on smooth ground: nothing stands above it there.
h *= 1 - smooth(-2.0, -1.2, r) * .86

# Two halves of one grey picture, because colour channels lose half of their sharpness in webp:
# above the broad shape, below the rest of the relief as a signed root, finest near zero.
h = h.astype(np.float32)
broad = np.round(np.clip(cv2.GaussianBlur(h, (0, 0), 7) / .2 + .5, 0, 1) * 255).astype(np.uint8)
packed = lambda image: cv2.imencode('.webp', cv2.merge([image] * 3), [cv2.IMWRITE_WEBP_QUALITY, 97])[1]
unpacked = lambda data: cv2.imdecode(data, cv2.IMREAD_COLOR)[:, :, 1].astype(np.float32) / 255
fine = np.full_like(broad, 128)
# The rest is measured against what the packed picture really gives back.
for _ in range(2):
    rest = h - (unpacked(packed(np.vstack([broad, fine])))[:H] - .5) * .2
    fine = np.round((np.sign(rest) * np.sqrt(np.minimum(1, np.abs(rest) / .04)) * .5 + .5) * 255).astype(np.uint8)
data = packed(np.vstack([broad, fine]))
data.tofile(os.path.join(here, '../../src/assets/sand/relief.webp'))
print('relief.webp', len(data) // 1024, 'KiB, height', h.min().round(3), h.max().round(3))
# LOOK: beginning of a path for pictures of the relief before and after packing.
if os.environ.get('LOOK'):
    back = unpacked(data)
    d = back[H:] * 2 - 1
    g = (back[:H] - .5) * .2 + np.sign(d) * d * d * .04
    print('mean error', np.abs(g - h).mean() * 1000, 'mm')
    for name, f in (('own', h), ('back', g)):
        dy, dx = np.gradient(f, CELL)
        light = np.clip(.45 - .35 * dy + .2 * dx, 0, 1)
        cv2.imwrite(os.environ['LOOK'] + name + '.jpg', cv2.flip((light * 255).astype(np.uint8), 0))
