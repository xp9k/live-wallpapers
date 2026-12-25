# Relief of the hard corals as heights, 0..255: python build/textures/coral.py
#   coral-wide.webp  1024 x 2048: the winding valleys of a brain coral over a whole dome, and the fused spokes
#                    below a table coral, both seen from above
#   coral-skin.webp  512 x 1536, three tiles that repeat: cups along a branch of Acropora, the fine cells of
#                    Porites, warts of Pocillopora and Montipora
# src/modules/coral-relief.js turns them into slopes.
from pathlib import Path

import cv2
import numpy as np

out = Path(__file__).resolve().parents[2] / 'src/assets/textures'
out.mkdir(parents=True, exist_ok=True)
rand = np.random.default_rng(7)
keep = Path(__file__).resolve().parents[2] / '.cache/coral-meanders.npy'
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def meanders(size=1024, steps=5200):
    """Reaction and diffusion on a dome (Gray and Scott). The map keeps areas: directions from the middle are
    squeezed towards the rim, so there things have to spread differently along and across them."""
    global rand
    rand = np.random.default_rng(1)
    # Ten minutes of work: the result is kept, delete the file to do it again.
    if keep.exists():
        return np.load(keep)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    x, y = (x + .5) / size * 2 - 1, (y + .5) / size * 2 - 1
    r = np.sqrt(x * x + y * y) + 1e-6
    # 1.19 is the reach of the map, see domePlace in coral.frag; 1 is the equator of the dome.
    half = np.clip(r * 1.19 / np.sqrt(2), 0, .86)
    along = 1 - half ** 2  # squared cosine of half the angle from the top
    c, s = x / r, y / r
    dxx, dyy, dxy = (along * c * c + s * s / along), (along * s * s + c * c / along), (along - 1 / along) * c * s
    kxx = np.float32([[1, -2, 1]])
    kxy = np.float32([[.25, 0, -.25], [0, 0, 0], [-.25, 0, .25]])
    # Smoothed second differences are isotropic enough for the winding pattern.
    def spread(u):
        return (dxx * cv2.filter2D(u, -1, kxx, borderType=cv2.BORDER_REFLECT) + dyy * cv2.filter2D(u, -1, kxx.T, borderType=cv2.BORDER_REFLECT)
                + 2 * dxy * cv2.filter2D(u, -1, kxy, borderType=cv2.BORDER_REFLECT))
    u = np.ones((size, size), np.float32)
    v = np.zeros((size, size), np.float32)
    spots = rand.random((size // 8, size // 8)).astype(np.float32)
    v = cv2.resize((spots > .82).astype(np.float32), (size, size), interpolation=cv2.INTER_LINEAR) * .5
    u = 1 - v
    # The largest stretch sets the longest stable step.
    dt = min(1., 1.75 / (4 * .2097 * (dxx + dyy).max()))
    for i in range(int(steps / dt)):
        react = u * v * v
        u += dt * (.2097 * spread(u) - react + .034 * (1 - u))
        v += dt * (.105 * spread(v) + react - (.034 + .0605) * v)
        np.clip(u, 0, 1, out=u)
        np.clip(v, 0, 1, out=v)
        if i % 2000 == 0:
            print('meanders', i, float(v.mean()), flush=True)
    wall = smooth(.12, .3, v)
    # Valleys are round, walls have a narrow crest with a groove along it.
    inside = cv2.distanceTransform((wall > .5).astype(np.uint8), cv2.DIST_L2, 5)
    hollow = cv2.distanceTransform((wall <= .5).astype(np.uint8), cv2.DIST_L2, 5)
    height = np.where(wall > .5, .62 + .38 * np.sqrt(np.clip(inside / 3.2, 0, 1)), .62 - .62 * np.clip(hollow / 4.4, 0, 1) ** .8)
    height = cv2.GaussianBlur(height.astype(np.float32), (0, 0), .9)
    # Thin plates across the walls.
    gx, gy = cv2.Sobel(cv2.GaussianBlur(height, (0, 0), 2), -1, 1, 0), cv2.Sobel(cv2.GaussianBlur(height, (0, 0), 2), -1, 0, 1)
    grain = cv2.GaussianBlur(rand.standard_normal((size, size)).astype(np.float32), (0, 0), .8)
    height = np.clip(height + .05 * grain / grain.std() * smooth(.05, .5, np.hypot(gx, gy)), 0, 1)
    keep.parent.mkdir(exist_ok=True)
    np.save(keep, height)
    return height


def spokes(size=1024):
    """Branches that grow outwards from the foot, fork when there is room and fuse with their neighbours."""
    global rand
    rand = np.random.default_rng(2)
    big = size * 2
    far = np.zeros((big, big), np.uint8)
    live = [(a, None) for a in np.linspace(0, 2 * np.pi, 14, endpoint=False)]
    step, wide = 17., 40.
    r = 14.
    while r < big * .72:
        live.sort(key=lambda one: one[0])
        after, spot = [], []
        for i, (a, last) in enumerate(live):
            b = a + rand.normal() * 4.6 / r
            p = (big / 2 + np.cos(b) * r, big / 2 + np.sin(b) * r)
            thick = int(rand.integers(9, 14))
            if last is not None:
                cv2.line(far, tuple(int(v * 8) for v in last), tuple(int(v * 8) for v in p), 255, thick, cv2.LINE_AA, 3)
            after.append((b, p))
            gap = ((live[(i + 1) % len(live)][0] - a) % (2 * np.pi)) * r
            if gap > wide * (1.25 + .6 * rand.random()):
                after.append((b + gap / r / 2, p))
        for i, (a, p) in enumerate(after):
            q = after[(i + 1) % len(after)]
            if rand.random() < .17 and abs(q[0] - a) * r < wide * 1.6:
                cv2.line(far, tuple(int(v * 8) for v in p), tuple(int(v * 8) for v in q[1]), 255, 7, cv2.LINE_AA, 3)
        live = after
        r += step
    d = cv2.distanceTransform((far > 127).astype(np.uint8), cv2.DIST_L2, 5)
    height = np.sqrt(np.clip(d / 6., 0, 1)) * .85
    y, x = np.mgrid[0:big, 0:big]
    noise = cv2.GaussianBlur(rand.standard_normal((big, big)).astype(np.float32), (0, 0), 2.2)
    height = height * (1 + .12 * noise / noise.std()) + .1 * smooth(0, 1, 1 - cv2.distanceTransform((far <= 127).astype(np.uint8), cv2.DIST_L2, 5) / 8.)
    return np.clip(cv2.resize(height.astype(np.float32), (size, size), interpolation=cv2.INTER_AREA), 0, 1)


def wrapped(size, points):
    """For every pixel: distances to the two nearest points, the number of the nearest one and the way to it."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) + .5
    first, second = np.full((size, size), 1e9, np.float32), np.full((size, size), 1e9, np.float32)
    owner, wx, wy = np.zeros((size, size), np.int32), np.zeros((size, size), np.float32), np.zeros((size, size), np.float32)
    for i, (px, py) in enumerate(points):
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                a, b, m = px + ox, py + oy, 90
                x0, x1, y0, y1 = max(0, int(a - m)), min(size, int(a + m)), max(0, int(b - m)), min(size, int(b + m))
                if x0 >= x1 or y0 >= y1:
                    continue
                cut = (slice(y0, y1), slice(x0, x1))
                dx, dy = x[cut] - a, y[cut] - b
                d = np.hypot(dx, dy)
                f, s = first[cut], second[cut]
                near = d < f
                second[cut] = np.where(near, f, np.minimum(s, d))
                first[cut] = np.where(near, d, f)
                owner[cut] = np.where(near, i, owner[cut])
                wx[cut], wy[cut] = np.where(near, dx, wx[cut]), np.where(near, dy, wy[cut])
    return first, second, owner, wx, wy


def grained(size, height, amount, wide=1.1):
    noise = np.tile(rand.standard_normal((size, size)).astype(np.float32), (3, 3))
    noise = cv2.GaussianBlur(noise, (0, 0), wide)[size:2 * size, size:2 * size]
    return np.clip(height + amount * noise / noise.std(), 0, 1)


def cups(size=512):
    """Acropora: small leaning tubes in rows around the branch, open at the upper end. The tile repeats after
    half its width, so that any number of halves fits around a branch."""
    cell, points, tall = size / 8, [], []
    jitter = rand.random((8, 4, 3))
    for j in range(8):
        for i in range(8):
            a, b, c = jitter[j, i % 4]
            points.append(((i + .5 * (j % 2) + .25 + .4 * a) * cell, (j + .25 + .4 * b) * cell))
            tall.append(.7 + .3 * c)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) + .5
    height = np.zeros((size, size), np.float32)
    for (px, py), t in zip(points, tall):
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                # +y is towards the tip. The tube rises slowly and ends with a round mouth.
                dx, dy = (x - px - ox) / cell, (y - py - oy) / cell
                along = np.clip(dy + .55, 0, .75) / .75
                wide = .13 + .15 * along
                body = np.sqrt(np.clip(1 - (dx / wide) ** 2, 0, 1)) * along ** .8 * (1 - smooth(.2, .32, dy))
                mouth = np.exp(-((dx / .1) ** 2 + ((dy - .16) / .085) ** 2) * 1.2)
                height = np.maximum(height, t * (body * .95 - .75 * mouth * (body > .05)))
    height = np.maximum(height, 0) * .85 + .1
    return grained(size, height, .035)


def cells(size=512):
    """Porites: shallow cells with walls between them, each with a ring of small teeth."""
    n = 26
    points = [((i + .5 * (j % 2) + rand.random() * .7) * size / n, (j + rand.random() * .7) * size / n) for j in range(n) for i in range(n)]
    first, second, owner, wx, wy = wrapped(size, points)
    wall = 1 - smooth(0, 5.2, second - first)
    teeth = .5 + .5 * np.cos(np.arctan2(wy, wx) * 8 + owner)
    height = .25 + .6 * wall + .16 * teeth * smooth(1.5, 4, first) * (1 - wall) + .18 * np.exp(-(first / 1.7) ** 2)
    return grained(size, height, .03)


def apart(points, size, turns=12):
    """Moves points towards the middle of the area that is nearest to them."""
    points = np.array(points) % size
    for _ in range(turns):
        _, _, owner, wx, wy = wrapped(size, points)
        count = np.maximum(np.bincount(owner.ravel(), minlength=len(points)), 1)
        points += .6 * np.stack([np.bincount(owner.ravel(), w.ravel(), len(points)) / count for w in (wx, wy)], 1)
        points %= size
    return [tuple(p) for p in points]


def warts(size=512):
    n = 9
    points = apart([((i + .5 * (j % 2) + rand.random() * .75) * size / n, (j + rand.random() * .75) * size / n) for j in range(n) for i in range(n)], size, 2)
    first, second, owner, _, _ = wrapped(size, points)
    big = rand.random(len(points))[owner]
    height = .15 + .6 * (.4 + .6 * big) * np.sqrt(np.clip(1 - (first / (size / n * (.3 + .24 * big))) ** 2, 0, 1)) * smooth(0, 9, second - first)
    m = 40
    pores = [((i + rand.random()) * size / m, (j + rand.random()) * size / m) for j in range(m) for i in range(m)]
    d = wrapped(size, pores)[0]
    return grained(size, height - .2 * np.exp(-(d / 2.4) ** 2), .025)


def save(name, *layers):
    picture = np.clip(np.concatenate(layers) * 255 + .5, 0, 255).astype(np.uint8)
    cv2.imwrite(str(out / name), picture, [cv2.IMWRITE_WEBP_QUALITY, 82])
    print(name, picture.shape, (out / name).stat().st_size // 1024, 'KiB')


layers = []
for seed, make in ((3, cups), (4, cells), (5, warts)):
    rand = np.random.default_rng(seed)
    layers.append(make())
save('coral-skin.webp', *layers)
under = spokes()
save('coral-wide.webp', meanders(), under)
