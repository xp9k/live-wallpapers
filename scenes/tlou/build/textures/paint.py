"""Old oil paint on weathered wood, 2 px per millimetre, the grain runs along x. Every map tiles.
paint-flakes: the order in which the flakes come off (dark first), paint-relief: thickness of
the coat with its cracks and lifted edges, paint-stain: dirt, wood-grain: the bare weathered wood."""
import cv2, numpy as np
from pathlib import Path

W, H = 2048, 1024
OUT = Path(__file__).resolve().parents[2] / 'src/assets/textures'
rng = np.random.default_rng(41)
FY, FX = np.fft.fftfreq(H)[:, None], np.fft.rfftfreq(W)[None]
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)


def noise(lx, ly):
    """Smooth tiling noise with features of about lx by ly pixels, deviation 1."""
    spectrum = np.fft.rfft2(rng.standard_normal((H, W))) * np.exp(-2 * np.pi**2 * ((FX * lx / 3)**2 + (FY * ly / 3)**2))
    spectrum[0, 0] = 0
    field = np.fft.irfft2(spectrum, (H, W)).astype(np.float32)
    return field / field.std()


def rank(field):
    """Spreads the values evenly over 0..1."""
    order = np.argsort(field, axis=None)
    out = np.empty(field.size, np.float32)
    out[order] = np.linspace(0, 1, field.size)
    return out.reshape(field.shape)


def step(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def wrapped(field, pad=96):
    return cv2.copyMakeBorder(field, pad, pad, pad, pad, cv2.BORDER_WRAP)


def distance(lines, pad=96):
    """Distance in pixels to the nearest line of a tiling mask."""
    return cv2.distanceTransform(wrapped((lines == 0).astype(np.uint8), pad), cv2.DIST_L2, 5)[pad:-pad, pad:-pad]


# Wood: growth rings cut lengthwise, fibres, and checks where the board has dried out.
warp = 34 * noise(1500, 260) + 11 * noise(620, 90) + 2.2 * noise(210, 26)
rings = 104 / H * (Y + warp)
phase, index = rings % 1, np.floor(rings)
late = np.clip(phase * 1.15, 0, 1)**1.7 * (1 - step(.88, 1, phase))
fibre = .62 * noise(420, 2.6) + .5 * noise(130, 1.8)
check = noise(1100, 22) + .12 * noise(160, 5)
slope = np.hypot(*np.gradient(check)) + 1e-3
checks = np.exp(-(check / slope / 1.1)**2) * step(.35, 1.2, noise(900, 120))
wood = .5 + .27 * (late - .35) + .15 * fibre + .07 * noise(300, 40) + .05 * noise(6, 2) - .62 * checks

# Cracks of the paint grow along the grain, jump from fibre to fibre and end where they meet.
drift = -np.gradient(warp, axis=1) / (1 + np.clip(np.gradient(warp, axis=0), -.6, 2))
zone = rank(noise(700, 210) + .5 * noise(260, 70))
taken = np.zeros((H, W), np.uint8)
width = np.zeros((H, W), np.float32)
hair = np.zeros((H, W), np.uint8)


def draw(points, widths):
    """Draws a tapering line on the torus."""
    points = np.asarray(points, np.float32)
    for (a, b), w in zip(zip(points[:-1], points[1:]), widths):
        low = np.floor(np.minimum(a, b) - 6).astype(int)
        size = np.ceil(np.abs(a - b)).astype(int) + 13
        yy, xx = np.mgrid[0:size[1], 0:size[0]] + low[::-1, None, None]
        d, q = b - a, np.stack([xx - a[0], yy - a[1]])
        t = np.clip((q[0] * d[0] + q[1] * d[1]) / max(1e-6, d @ d), 0, 1)
        off = np.hypot(q[0] - t * d[0], q[1] - t * d[1])
        ink = np.clip(w / 2 + .5 - off, 0, 1) * min(1, w)
        at = np.ix_(np.arange(low[1], low[1] + size[1]) % H, np.arange(low[0], low[0] + size[0]) % W)
        width[at] = np.maximum(width[at], ink)
        hair[at] |= (off < .8).astype(np.uint8)


def grow(x, y, length, across=0.):
    """One arm of a crack; across: +-1 for a short crack from one long crack to the next."""
    path, lean = [(x, y)], 0.
    for i in range(int(length / 3)):
        lean = .8 * lean + .11 * rng.standard_normal()
        if across:
            x, y = x + 1.2 * lean + rng.normal(0, 1.1), y + across * 2.6
        else:
            jump = rng.normal(0, 3.2) if rng.random() < .045 else 0
            x, y = x + 3, y + 3 * (drift[int(y) % H, int(x) % W] + lean * .5) + jump
        path.append((x, y))
        if i > 3 and taken[int(y) % H, int(x) % W]:
            break
    return path


for k in range(4200):
    x, y = rng.random() * W, rng.random() * H
    if taken[int(y), int(x)] or rng.random() > .12 + zone[int(y), int(x)]**1.4:
        continue
    path = grow(x, y, rng.lognormal(4.9, .7))
    n = len(path) - 1
    bold = rng.lognormal(.2, .7) * (.45 + 1.1 * zone[int(y), int(x)])
    t = np.linspace(0, 1, n + 1)[:-1]
    widths = bold * np.sin(np.pi * np.clip(t, .02, 1))**.55 * (.75 + .5 * rng.random(n))
    draw(path, widths)
    for px, py in path[::2]:
        taken[np.ix_(np.arange(int(py) - 2, int(py) + 3) % H, np.arange(int(px) - 2, int(px) + 5) % W)] = 1
ys, xs = np.nonzero(hair)
for k in rng.integers(0, len(ys), 2600):
    if rng.random() < zone[ys[k], xs[k]]**1.5:
        way = rng.choice([-1, 1])
        path = grow(xs[k], ys[k] + 5 * way, 16 + 60 * rng.random(), way)
        draw(path, rng.uniform(.35, 1.1) * (1 - .6 * np.linspace(0, 1, len(path))[:-1]))

# Flakes: cells that end at the cracks. They are flooded in a picture squeezed along the grain,
# which makes them long.
pad, squeeze, count = 160, 5, 3000
wall = 170 * np.clip(width * 1.5 + .45 * hair, 0, 1) + 16 * np.clip(noise(40, 7) + 1.5, 0, 3)
wall = cv2.resize(wrapped(np.clip(wall, 0, 255).astype(np.uint8), pad), None, fx=1 / squeeze, fy=1, interpolation=cv2.INTER_AREA)
marks = np.zeros(wall.shape, np.int32)
sx, sy = rng.integers(0, W, count), rng.integers(0, H, count)
for ox in (-W, 0, W):
    for oy in (-H, 0, H):
        cx, cy = (sx + ox + pad) // squeeze, sy + oy + pad
        inside = (cx >= 0) & (cx < wall.shape[1]) & (cy >= 0) & (cy < wall.shape[0])
        marks[cy[inside], cx[inside]] = np.arange(1, count + 1)[inside]
cv2.watershed(cv2.merge([wall] * 3), marks)
marks = cv2.dilate(marks.astype(np.float32), np.ones((3, 3))).astype(np.int32)
jx, jy = X + 5 * noise(12, 8) + 2 * noise(5, 4), Y + 1.4 * noise(16, 7) + .5 * noise(5, 4)
cell = marks[np.clip(np.rint(jy + pad), 0, wall.shape[0] - 1).astype(int),
             np.clip(np.rint((jx + pad) / squeeze), 0, wall.shape[1] - 1).astype(int)]
cell = np.maximum(cell, 1)
rim = distance((cell != np.roll(cell, 1, 0)) | (cell != np.roll(cell, 1, 1)))
weak = noise(330, 90) + .45 * noise(90, 26)
strength = np.bincount(cell.ravel(), weak.ravel(), count + 1) / np.maximum(1, np.bincount(cell.ravel(), minlength=count + 1))
strength = strength + .62 * rng.standard_normal(count + 1)
hold = strength[cell].astype(np.float32) + .1 * noise(9, 5) - .3 * np.exp(-rim / 2.5) - .25 * np.clip(width, 0, 1)
hold = rank(hold)

# The coat: runs and lumps of many layers, brush marks, the grain showing through, and cracks
# with edges that curl up.
near = distance(width > .3)
curl = np.exp(-(near / 5)**2) * (.4 + .6 * zone) + .7 * np.exp(-(rim / 5)**2) * (1 - hold)**2
relief = .55 + .075 * noise(150, 30) + .06 * noise(46, 13) + .036 * noise(420, 3.4) + .03 * noise(15, 7) + .016 * noise(5, 4)
relief += .2 * (cv2.GaussianBlur(wood, (0, 0), 1.4) - .5) + .1 * curl - .3 * np.clip(width, 0, 1)
relief -= .09 * np.exp(-(rim / .9)**2) * step(.45, .1, hold)

# Dirt: old stains, dust in the brush marks and pores, fly specks. White: the inside of a crack.
stain = .3 + .1 * noise(520, 210) + .08 * noise(150, 50) + .06 * noise(44, 12) + .045 * noise(5, 3.5) + .065 * noise(80, 2.6) + .04 * noise(22, 4)
stain += .1 * np.clip(noise(300, 6), 0, 3) * step(-.3, 1, noise(500, 150))
stain -= .075 * (relief - relief.mean()) / relief.std()
specks = np.zeros((H, W), np.float32)
for x, y, r in zip(rng.integers(6, W - 6, 420), rng.integers(6, H - 6, 420), rng.uniform(.5, 1.5, 420)):
    cv2.circle(specks, (int(x * 8), int(y * 8)), int(r * 8), 1., -1, cv2.LINE_AA, 3)
stain = np.clip(stain + .3 * specks, 0, .7)
stain = np.maximum(stain, np.clip(width * 1.25, 0, 1))

OUT.mkdir(parents=True, exist_ok=True)
for name, field, quality in (('paint-flakes', hold, 88), ('paint-relief', relief, 91), ('paint-stain', stain, 82), ('wood-grain', wood, 88)):
    picture = np.clip(field * 255, 0, 255).round().astype(np.uint8)
    cv2.imwrite(str(OUT / f'{name}.webp'), picture, [cv2.IMWRITE_WEBP_QUALITY, quality])
