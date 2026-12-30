"""Paints the clouds of the sky, by the hand of the painting itself.

    python build/picture/sky.py

The clouds of the painting are lifted from its sky (cover and tone), and what the trees and the roof
hide is completed. New clouds begin as heaps of balls lit from the upper left; then every patch of
them is repainted with the most similar patch of the painted clouds, so that edges and dabs are the
painter's. All of them are raised to 4K by the network of restore.py.
Writes src/assets/picture/cloud-*.webp, one grey picture for each property, and clouds.json, where
every cloud stands in them. Requires numpy, opencv-python and onnxruntime. A few minutes.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from restore import ROOT, TILE, enlarge

PAINTING = ROOT / 'build/picture/painting-4k.webp'
ASSETS = ROOT / 'src/assets/picture'
DENSE = 3                       # texels for a pixel of the painting
FINE = 2                        # samples for a pixel while a heap is modelled
ACROSS = 14                     # pixels on both sides of an edge that the plane "edge" describes
LIGHT = np.float32([-.52, -.66, .54])
TONES = np.linspace(-.25, 1.1, 28)
rgb = lambda text: np.float32([int(text[i:i + 2], 16) for i in (1, 3, 5)]) / 255
LIT, BODY, SHADE = rgb('#fbfaf3'), rgb('#d9e5ea'), rgb('#a3bace')
blur = lambda v, s: cv2.GaussianBlur(v, (0, 0), s)
mix = lambda a, b, t: a + (b - a) * t


def ramp(tone):
    t = np.asarray(tone, np.float32)[..., None]
    return np.where(t < .5, SHADE + (BODY - SHADE) * t * 2, BODY + (LIT - BODY) * (t * 2 - 1))


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grid(h, w, k=1):
    y, x = np.mgrid[0:h * k, 0:w * k].astype(np.float32)
    return (x + .5) / k, (y + .5) / k


def noise(h, w, cell, rng, octaves=3, k=1, stretch=1.):
    """Smooth random hills with a spread of about 1, cell pixels wide."""
    out, power = np.zeros((h * k, w * k), np.float32), 0
    for o in range(octaves):
        c = cell / 2**o
        seeds = rng.normal(size=(int(h / c) + 5, int(w / c / stretch) + 5)).astype(np.float32)
        ox, oy = rng.random(2)
        way = np.float32([[1 / (c * stretch * k), 0, 1 + ox], [0, 1 / (c * k), 1 + oy]])
        out += .5**o * cv2.warpAffine(seeds, way, (w * k, h * k), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT)
        power += .25**o
    return out / power**.5 * 1.5


def distance(cover, least=.5):
    """Pixels to the edge of what is covered: more than 0 inside."""
    m = (cover > least).astype(np.uint8)
    return cv2.distanceTransform(m, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)


# ---- the clouds of the painting ----

def terms(x, y):
    x, y = x / 640 - 1, y / 200 - 1
    return np.stack([np.ones_like(x), x, x * x, y, y * y, y**3, x * y], -1)


def clear_sky(image):
    """The sky without clouds, as a smooth function of the place."""
    x, y = grid(*image.shape[:2])
    r, g, b = image[..., 0], image[..., 1], image[..., 2]
    clear = (b - r > .21) & (b > .8) & (g > .6) & (b - g > .03) & (y < 300) & (x < 900)
    clear = cv2.erode(clear.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    places, colours, use = terms(x[clear], y[clear]), image[clear], np.ones(clear.sum(), bool)
    for _ in range(12):
        found = np.linalg.lstsq(places[use], colours[use], rcond=None)[0]
        red = (colours - places @ found)[:, 0]      # clouds only add red
        use = (red < .022) & (red > -.04)
    return (terms(x, y) @ found).astype(np.float32)


def lift(image, sky, prior=.004):
    """Tone (0 shade .. 1 lit) and cover of white clouds in front of a known sky, and what is left over."""
    colours = ramp(TONES)
    tone, cover, rest = (np.empty(image.shape[:2], np.float32) for _ in range(3))
    for row in range(len(image)):
        way, wish = colours[None] - sky[row, :, None], (image[row] - sky[row])[:, None]
        a = np.clip((way * wish).sum(-1) / np.maximum((way * way).sum(-1), 1e-5), 0, 1)
        error = ((wish - a[..., None] * way)**2).sum(-1)
        best = (error + prior * (1 - a)**2 + .0006 * np.maximum(0, -TONES)[None]).argmin(-1)
        n = np.arange(len(best))
        tone[row], cover[row], rest[row] = TONES[best], a[n, best], error[n, best]
    return np.clip(tone, 0, 1), np.where(cover < .1, 0, cover), rest


class Painted:
    """Tone and cover of the painted clouds and where nothing stands in front of them."""
    def __init__(self):
        image = cv2.resize(cv2.imread(str(PAINTING)), (1280, 720), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255
        sky = clear_sky(image)
        cut = slice(0, 345), slice(0, 760)
        self.tone, self.cover, rest = lift(cv2.bilateralFilter(image, 5, .06, 1.5)[cut], sky[cut])
        hidden = cv2.morphologyEx((rest > .012).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        hidden = cv2.dilate(hidden, np.ones((7, 7), np.uint8))
        hidden[:, :236] = cv2.dilate(hidden[:, :236], np.ones((7, 7), np.uint8))       # single leaves around the tree
        cv2.fillPoly(hidden, [np.int32([(500, 226), (548, 184), (548, 128), (570, 128), (570, 160), (640, 90), (760, 90), (760, 345), (500, 345)])], 1)    # the roof and its pole
        ruins = cv2.imread(str(ROOT / 'build/picture/ruins-cover.png')).max(2) > 8     # painted in later: not sky
        hidden[cv2.dilate(ruins.astype(np.uint8), np.ones((9, 9), np.uint8))[:345, :760] > 0] = 1
        self.clear = hidden == 0
        cut = slice(40, 300), slice(60, 545)        # the examples for the hand: tower, right and low heaps
        self.example = np.stack([self.tone, self.cover], -1)[cut]
        self.usable = self.clear[cut]
        body = self.usable & (self.example[..., 1] > .8)
        self.share = np.quantile(self.example[..., 0][body], np.linspace(0, 1, 65))


# ---- heaps of balls ----

def heap(lobes, rng, crowd=1.):
    """Big balls (x, y, radius; later ones are nearer) grow smaller balls on their upper side: x, y, z, radius, parent."""
    balls = []
    for n, (x, y, r) in enumerate(lobes):
        z, big = n * .12 * r, len(balls)
        balls.append((x, y, z, r, -1))
        for _ in range(int(13 * crowd)):
            a, d, own = np.radians(rng.uniform(-205, 25)), r * rng.uniform(.35, .93)**.7, r * rng.uniform(.24, .46)
            cx, cy, cz = x + np.cos(a) * d, y + np.sin(a) * d * .95, z + max(r * r - d * d, 0)**.5 * .75
            child = len(balls)
            balls.append((cx, cy, cz, own, big))
            for _ in range(6):
                b, e, small = np.radians(rng.uniform(-215, 35)), own * rng.uniform(.6, 1.), own * rng.uniform(.22, .42)
                if small > 1.6:
                    balls.append((cx + np.cos(b) * e, cy + np.sin(b) * e, cz + max(own * own - e * e, 0)**.5 * .7, small, child))
    return balls


def relief(balls, h, w, rng, weights=(.17, .27, .56)):
    """Distance to the edge and the direction of the surface of a heap. weights: small, middle and big balls."""
    x, y = grid(h, w, FINE)
    x = x + 1.1 * noise(h, w, 16, rng, 3, FINE) + .35 * noise(h, w, 4, rng, 2, FINE)
    y = y + 1.1 * noise(h, w, 16, rng, 3, FINE) + .35 * noise(h, w, 4, rng, 2, FINE)
    near, depth, normal = np.full(x.shape, -1e3, np.float32), np.full(x.shape, -1e6, np.float32), np.zeros((*x.shape, 3), np.float32)

    def side(ball, x, y):
        u, v = (x - ball[0]) / ball[3], (y - ball[1]) / ball[3]
        s = np.minimum(1, 1 / np.sqrt(np.maximum(u * u + v * v, 1e-6))) * .98
        return np.stack([u * s, v * s, np.sqrt(np.maximum(1 - (u * u + v * v) * s * s, 0))], -1)

    for n, (bx, by, bz, r, parent) in enumerate(balls):
        x0, x1 = (int(np.clip((bx + s * (r + 6)) * FINE, 0, w * FINE)) for s in (-1, 1))
        y0, y1 = (int(np.clip((by + s * (r + 6)) * FINE, 0, h * FINE)) for s in (-1, 1))
        if x1 <= x0 or y1 <= y0:
            continue
        box = slice(y0, y1), slice(x0, x1)
        px, py = x[box], y[box]
        d = np.hypot(px - bx, py - by)
        near[box] = np.maximum(near[box], r - d)
        z = bz + np.sqrt(np.maximum(r * r - d * d, 0))
        front = (d < r) & (z > depth[box])
        family, at = [n], parent
        while at >= 0:
            family.append(at)
            at = balls[at][4]
        weight = weights[3 - len(family):]
        total = sum(side(balls[one], px, py) * k for one, k in zip(family, weight))
        depth[box] = np.where(front, z, depth[box])
        normal[box] = np.where(front[..., None], total, normal[box])
    return near, normal / np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-6)


def model(lobes, h, w, rng, share, crowd=1., torn=.5, dark=1., shelf=()):
    """A heap as a first draft: tone, cover, direction of the surface.
    torn: how far the underside dissolves, shelf: flat bases in the shade (x, y, half width, half height)."""
    near, normal = relief(heap(lobes, rng, crowd), h, w, rng)
    x, y = grid(h, w, FINE)
    top, base = min(y - r for _, y, r in lobes), max(y + r * .5 for _, y, r in lobes)
    left, right = min(x - r for x, _, r in lobes), max(x + r for x, _, r in lobes)
    level = np.maximum((y - top) / (base - top), 0)
    light = normal @ (LIGHT / np.linalg.norm(LIGHT)) - .62 * level**1.5 - .42 * (x - left) / (right - left) + .06 * noise(h, w, 9, rng, 3, FINE) + .10 * noise(h, w, 38, rng, 2, FINE)
    inside, tone = near > 0, np.zeros_like(near)
    # Every tone takes the same share of the cloud as on the painting.
    order = np.empty(inside.sum(), np.float32)
    order[np.argsort(light[inside])] = np.linspace(0, 1, inside.sum())
    tone[inside] = np.interp(order**dark, np.linspace(0, 1, 65), share)
    wave = .07 * noise(h, w, 45, rng, 4, FINE, 2.2)
    cover = step(-.5, .5, near) * step(1.05, 1.05 - .3 * torn, level + wave)
    rough = noise(h, w, 22, rng, 4, FINE, 2.5)
    broad = noise(h, w, 30, rng, 2, FINE, 2.2)
    for sx, sy, rx, ry in shelf:
        flat = 1 - np.hypot((x - sx) / rx, (y - sy - .5 * ry * broad) / ry) + .24 * rough
        part = step(0, .10, flat) * mix(1, .50 + .50 * step(.5, -.6, (y - sy) / ry + .5 * rough), torn)
        own = .10 + .16 * step(-.2, -1.1, (y - sy) / ry) + .07 * rough
        under = part * (1 - cover)
        tone = (tone * cover + own * under) / np.maximum(cover + under, .02)
        cover = cover + under
    cover = cover * step(0, 14, np.minimum(np.minimum(x, w - x), np.minimum(y, h - y)) + 4 * rough)
    small = lambda v: cv2.resize(v, (w, h), interpolation=cv2.INTER_AREA)
    c = small(cover)
    return np.clip(small(tone * cover) / np.maximum(c, .02), 0, 1), c, small(normal)


# ---- the hand of the painter ----

REACH = 2
AROUND = [(dy, dx) for dy in range(-REACH, REACH + 1) for dx in range(-REACH, REACH + 1)]
margin = lambda f: np.pad(f, ((REACH, REACH), (REACH, REACH), (0, 0)), mode='edge')


def patches(field, ys, xs, weight):
    wide, c = margin(field), field.shape[2]
    out = np.empty((len(ys), len(AROUND) * c), np.float32)
    for n, (dy, dx) in enumerate(AROUND):
        out[:, n * c:n * c + c] = wide[ys + dy + REACH, xs + dx + REACH] * weight * np.exp(-(dx * dx + dy * dy) / 9)
    return out


def guide(tone, cover):
    """What a place of a cloud is, without the strokes: its broad tone, how dense it is, how far from the edge."""
    dense = blur(cover, 2.5)
    return np.stack([1.2 * blur(tone * cover, 2.5) / np.maximum(dense, .05), blur(cover, 2.), np.clip(distance(cover) / 14, -1, 1)], -1)


def repaint(example, usable, tone, cover, known, rng):
    """The draft (tone, cover), made of patches of the example that suit it and each other. known pixels stay as they are."""
    shrink = lambda f, k: f if k == 1 else cv2.resize(f, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA).reshape(round(f.shape[0] / k), round(f.shape[1] / k), -1)
    plan, given, sample = guide(tone, cover), np.stack([tone, cover], -1), guide(example[..., 0], example[..., 1])
    before = None
    for k, rounds in ((4, 6), (2, 5), (1, 4)):
        sg, so, tg, to = shrink(sample, k), shrink(example, k), shrink(plan, k), shrink(given, k)
        stay = shrink(known.astype(np.float32)[..., None], k)[..., 0] > .5
        good = np.pad((shrink(usable.astype(np.float32)[..., None], k)[..., 0] > .99).astype(np.uint8), 1)
        good = cv2.erode(good, np.ones((2 * REACH + 1,) * 2, np.uint8))[1:-1, 1:-1] > 0
        (h, w), (sh, sw) = tg.shape[:2], sg.shape[:2]
        sy, sx = np.nonzero(good)
        number = np.full((sh, sw), -1, np.int64)
        number[sy, sx] = np.arange(len(sy))
        ty, tx = (v.ravel() for v in np.mgrid[0:h, 0:w])
        source, picture = patches(sg, sy, sx, 1), patches(so, sy, sx, 1)
        wanted = patches(tg, ty, tx, 1)
        cost = lambda pick, now: ((wanted - source[pick])**2).sum(1) + ((now - picture[pick])**2).sum(1)
        if before is None:
            square = (source * source).sum(1)
            best = np.concatenate([(square - 2 * wanted[a:a + 512] @ source.T).argmin(1) for a in range(0, len(ty), 512)])
        else:
            pick, oy, ox, oh, ow = before
            j = pick[np.minimum(ty // 2, oh - 1) * ow + np.minimum(tx // 2, ow - 1)]
            best = number[np.clip(oy[j] * 2 + ty % 2, 0, sh - 1), np.clip(ox[j] * 2 + tx % 2, 0, sw - 1)]
            lost = best < 0
            best[lost] = rng.integers(0, len(sy), lost.sum())
        wide = margin(so)

        def vote(best):
            total, weight = np.zeros((h + 2 * REACH, w + 2 * REACH, 2), np.float32), np.zeros((h + 2 * REACH, w + 2 * REACH, 1), np.float32)
            for dy, dx in AROUND:
                g, box = np.exp(-(dx * dx + dy * dy) / 2.2), (slice(REACH + dy, REACH + dy + h), slice(REACH + dx, REACH + dx + w))
                total[box] += g * wide[sy[best] + dy + REACH, sx[best] + dx + REACH].reshape(h, w, 2)
                weight[box] += g
            return np.where(stay[..., None], to, (total / weight)[REACH:-REACH, REACH:-REACH])

        for _ in range(rounds):
            now = patches(vote(best), ty, tx, 1)
            error = cost(best, now)

            def attempt(cy, cx, best, error):
                inside = (cy >= 0) & (cy < sh) & (cx >= 0) & (cx < sw)
                pick = np.where(inside, number[np.clip(cy, 0, sh - 1), np.clip(cx, 0, sw - 1)], -1)
                pick = np.where(pick < 0, best, pick)
                e = cost(pick, now)
                return np.where(e < error, pick, best), np.minimum(e, error)

            for far in (8, 4, 2, 1, 1, 1):          # what suits the neighbour, continued to here
                for dy, dx in ((0, far), (0, -far), (far, 0), (-far, 0)):
                    ny, nx = np.clip(ty + dy, 0, h - 1), np.clip(tx + dx, 0, w - 1)
                    j = best[ny * w + nx]
                    best, error = attempt(sy[j] - ny + ty, sx[j] - nx + tx, best, error)
            for far in (1., .3, .1, .03):
                best, error = attempt((sy[best] + rng.normal(size=len(best)) * far * sh).astype(int), (sx[best] + rng.normal(size=len(best)) * far * sw).astype(int), best, error)
        out, before = vote(best), (best, sy, sx, h, w)
    return np.clip(out[..., 0], 0, 1), np.clip(out[..., 1], 0, 1)


# ---- what is painted ----

# Heaps of their own: width, height, balls (x, y, radius) from the far to the near ones, how torn and how dark, flat bases, seed.
HEAPS = {
    'giant': (380, 290, [(188, 58, 34), (224, 80, 30), (154, 90, 34), (250, 116, 36), (190, 120, 46), (122, 138, 36), (280, 164, 34), (158, 176, 50), (226, 182, 50), (86, 188, 30), (304, 208, 28), (128, 214, 34), (196, 220, 38), (262, 220, 26)], .5, 1., [(170, 238, 104, 20), (278, 230, 62, 18)], 11),
    'pair': (430, 235, [(130, 70, 34), (100, 98, 30), (162, 104, 36), (296, 96, 30), (324, 122, 30), (118, 138, 42), (268, 132, 32), (200, 152, 36), (66, 162, 26), (308, 160, 38), (358, 172, 24), (156, 178, 32), (232, 184, 30)], .6, 1., [(140, 192, 92, 15), (310, 190, 78, 17)], 23),
    'dome': (290, 185, [(134, 58, 34), (172, 76, 30), (98, 84, 30), (202, 104, 28), (144, 108, 42), (66, 122, 24), (104, 136, 30), (180, 140, 30)], .8, 1.1, [(108, 141, 66, 14), (200, 136, 54, 15)], 31),
    'bank': (440, 140, [(110, 60, 25), (74, 78, 22), (144, 78, 27), (244, 56, 27), (278, 78, 24), (210, 84, 26), (44, 98, 16), (112, 98, 22), (174, 100, 24), (252, 100, 24), (328, 86, 20), (358, 100, 16), (300, 104, 18)], .7, 1.1, [(120, 106, 84, 11), (300, 108, 90, 12)], 47),
    'ragged': (270, 150, [(154, 42, 24), (124, 62, 27), (180, 70, 24), (88, 86, 24), (146, 92, 30), (54, 104, 15), (106, 110, 18)], .9, 1.2, [(108, 108, 60, 12), (178, 92, 52, 15)], 59),
    'cluster': (180, 100, [(72, 38, 17), (95, 50, 17), (50, 58, 14), (114, 62, 13), (78, 64, 17)], .8, 1., [(76, 70, 36, 7), (118, 68, 24, 6)], 61),
    'puff': (130, 80, [(60, 32, 15), (78, 44, 13), (42, 47, 11), (62, 50, 13)], .8, 1., [(70, 55, 28, 6)], 73),
    'row': (340, 80, [(48, 48, 10), (68, 40, 13), (86, 50, 9), (150, 50, 8), (164, 44, 10), (228, 40, 14), (250, 47, 12), (208, 52, 8), (306, 54, 6)], .7, 1.1, [(74, 56, 28, 4), (160, 56, 18, 3), (242, 56, 32, 4), (308, 58, 12, 2)], 83),
}
# Clouds of the painting: the frame and the outline they are cut out with, in its pixels, then the balls
# that stand for them: the light of other hours falls on these, and what is hidden is built on them.
PIECES = {
    'tower': ((108, 46, 388, 246), [(108, 98), (184, 98), (198, 64), (212, 46), (345, 46), (345, 118), (331, 126), (329, 156), (345, 163), (376, 166), (376, 214), (296, 238), (108, 246)],
              [(263, 87, 28), (227, 87, 22), (302, 92, 21), (318, 118, 23), (166, 126, 24), (258, 128, 36), (150, 158, 26), (196, 164, 34), (298, 152, 30), (262, 182, 34), (326, 190, 20), (352, 189, 13), (166, 186, 25), (198, 196, 28), (224, 202, 28)], [(232, 214, 74, 14), (330, 198, 46, 14)], 5),
    'heap': ((372, 164, 612, 272), [(372, 222), (420, 164), (612, 164), (612, 268), (500, 261), (430, 260), (372, 250)],
             [(482, 194, 17), (457, 204, 14), (504, 203, 17), (528, 206, 18), (427, 233, 13), (393, 233, 8), (470, 230, 22), (507, 230, 22), (546, 224, 18), (574, 236, 13)], [(500, 242, 84, 8), (566, 241, 34, 7)], 6),
    'low': ((200, 212, 420, 300), [(206, 240), (300, 236), (322, 222), (356, 226), (412, 250), (412, 266), (372, 281), (300, 287), (250, 283), (206, 272)],
            [(247, 256, 12), (272, 257, 12), (230, 262, 9), (344, 246, 16), (327, 262, 13), (370, 260, 12)], [(290, 270, 78, 8), (366, 268, 34, 8)], 7),
    'flat': ((322, 106, 462, 172), [(344, 122), (400, 118), (462, 106), (462, 160), (395, 172), (338, 164), (329, 148)],
             [(363, 140, 13), (347, 145, 9), (393, 142, 10), (417, 140, 7), (440, 134, 5)], [], 8),
    'wisps': ((56, 24, 192, 98), [(56, 24), (192, 24), (192, 98), (56, 98)], [], [], 9),
    'crumbs': ((382, 74, 536, 126), [(382, 74), (536, 74), (536, 112), (450, 126), (400, 126), (382, 112)], [], [], 10),
}


def piece(painted, name):
    """A cloud of the painting, whole: tone, cover, direction of the surface."""
    (x0, y0, x1, y1), outline, lobes, shelf, seed = PIECES[name]
    rng, h, w = np.random.default_rng(seed), y1 - y0, x1 - x0
    box = slice(y0, y1), slice(x0, x1)
    tone, cover, clear = painted.tone[box], painted.cover[box], painted.clear[box]
    cut = np.zeros((h, w), np.uint8)
    cv2.fillPoly(cut, [np.int32(outline) - (x0, y0)], 1)
    cut[0], cut[-1], cut[:, 0], cut[:, -1] = 0, 0, 0, 0
    # Below, the outline goes through haze: a torn edge instead of a cut.
    inside = cv2.distanceTransform(cut, cv2.DIST_L2, 5) + 2.5 * noise(h, w, 14, rng, 3, 1, 3.)
    cover = cover * step(0, 7, inside)
    if not lobes:
        return tone, cover * clear, None
    draft, spread, normal = model([(x - x0, y - y0, r) for x, y, r in lobes], h, w, rng, painted.share, shelf=[(x - x0, y - y0, a, b) for x, y, a, b in shelf])
    known = clear & (cut > 0)
    # What the draft adds goes on in the tone of the painted part beside it, also in its broad shade below.
    seen = (known & (cover > .5)).astype(np.float32)
    beside = blur(tone * seen, 12) / np.maximum(blur(seen, 12), 1e-3)
    draft = mix(draft, beside + .35 * (draft - blur(draft, 9)), step(.0, .30, blur(seen, 16)))
    draft = np.clip(draft - .5 * step(.62, .84, grid(h, w)[1] / h) * step(.35, .8, draft), .04, 1)
    # Outside of the outline there is sky, behind the trees what the balls say.
    tone, cover = np.where(known, tone, draft), np.where(known, cover, spread * (~clear | (cut > 0)))
    known |= (cut == 0) & clear
    if not known.all():
        tone, cover = repaint(painted.example, painted.usable, tone, cover, known, rng)
    return tone, cover, normal


def haze(painted, name):
    """Long thin layers over the horizon."""
    w, h, seed = {'veil': (560, 74, 91), 'layers': (460, 60, 97)}[name]
    rng = np.random.default_rng(seed)
    x, y = grid(h, w)
    v, u = (y / h - .5) * 2, (x / w - .5) * 2
    lines = noise(h, w, 15, rng, 3, 1, 9.) + .5 * noise(h, w, 40, rng, 2, 1, 4.)
    cover = step(.0, .22, .62 - abs(v)**2 * 1.1 - abs(u)**3 * 1.2 + .34 * lines) * (.80 + .16 * noise(h, w, 9, rng, 2, 1, 8.)).clip(.45, 1)
    tone = (.66 - .20 * v + .22 * noise(h, w, 11, rng, 3, 1, 8.)).clip(.1, .95)
    example, usable = np.stack([painted.tone, painted.cover], -1), painted.clear.copy()
    usable[:252], usable[330:], usable[:, :250], usable[:, 500:] = 0, 0, 0, 0
    box = slice(240, 340), slice(240, 510)
    t, a = repaint(example[box], usable[box], tone, cover, np.zeros((h, w), bool), rng)
    return t, a * step(.12, .5, blur(cover, 1.5)), None


def cirrus(painted, name):
    """Hairs of ice drawn with a nearly dry brush."""
    w, h, fans, seed = {
        'mare': (400, 130, [(40, 98, 300, -50, 30, 30), (120, 70, 230, -34, 20, 18), (240, 108, 130, -34, 12, 10)], 101),
        'brush': (330, 100, [(20, 46, 170, -14, 16, 18), (150, 68, 160, -34, 16, 18)], 103)}[name]
    rng = np.random.default_rng(seed)
    k = 4
    wet = np.zeros((h * k, w * k), np.float32)
    for x0, y0, length, climb, wide, count in fans:
        for _ in range(count):
            s, l, off = rng.uniform(0, .6), rng.uniform(.18, .55), rng.normal() * .5
            t = np.linspace(s, min(1, s + l), 28)
            hook = wide * off * (1 - .55 * t) + 9 * np.sin(t * 2.6 + off) * (1 - t)
            one, line = np.zeros_like(wet), np.int32(np.stack([x0 + length * t, y0 + climb * t**1.35 + hook], -1) * k * 16)
            for i, thick in enumerate(rng.uniform(1.6, 6.5) * np.sin(np.linspace(.12, 3.05, 27))):
                cv2.line(one, line[i].tolist(), line[i + 1].tolist(), 1., max(1, round(thick * k)), cv2.LINE_AA, 4)
            wet = np.maximum(wet, one * rng.uniform(.35, .85))
    wet = cv2.resize(wet, (w, h), interpolation=cv2.INTER_AREA)
    dry = noise(h, w, 9, rng, 3, 1, 5.)
    draft = np.clip(wet * (.85 + .30 * dry), 0, .85)
    # The high clouds of the painting show how such strokes end.
    example, usable = np.stack([painted.tone, painted.cover], -1), painted.clear.copy()
    usable[128:], usable[:, 192:384], usable[74:, :150], usable[:, 536:] = 0, 0, 0, 0
    box = slice(20, 130), slice(56, 540)
    t, a = repaint(example[box], usable[box], np.full((h, w), .8, np.float32) + .15 * dry.clip(-1, 1), draft, np.zeros((h, w), bool), rng)
    return t, a * step(.02, .2, blur(draft, 1.5)), None


def fresh(painted, name):
    w, h, lobes, torn, dark, shelf, seed = HEAPS[name]
    rng = np.random.default_rng(seed)
    tone, cover, normal = model(lobes, h, w, rng, painted.share, torn=torn, dark=dark, shelf=shelf)
    return (*repaint(painted.example, painted.usable, tone, cover, np.zeros((h, w), bool), rng), normal)


# ---- from the drawing to the planes that the shader reads ----

def dabs(normal, tone, cover):
    """The directions of a surface, even within a dab of paint, and outwards at the edge."""
    h, w = tone.shape
    inner = distance(cover, .24)
    fall = np.stack([cv2.Sobel(blur(inner, 1.5), cv2.CV_32F, 1, 0), cv2.Sobel(blur(inner, 1.5), cv2.CV_32F, 0, 1)], -1)
    fall = -fall / np.maximum(np.linalg.norm(fall, axis=-1, keepdims=True), 1e-3)
    flat = fall * step(9, 0, inner)[..., None]
    n = flat if normal is None else mix(normal[..., :2], flat, step(5, 0, inner)[..., None] * .7)
    if normal is None:
        n = n * .6
    for _ in range(5):
        total, weight = n.copy(), np.ones((h, w, 1), np.float32)
        for dy, dx in AROUND:
            if dy or dx:
                way = np.float32([[1, 0, dx], [0, 1, dy]])
                move = lambda f: cv2.warpAffine(f, way, (w, h), borderMode=cv2.BORDER_REPLICATE)
                like = np.exp(-((move(tone) - tone) / .05)**2)[..., None]
                total, weight = total + move(n) * like, weight + like
        n = total / weight
    return n


LEAST = 12                      # pixels: smaller pieces of a cloud are left out
FRAME = 6                       # pixels around a cloud: room for its edge to move
GROUND = rgb('#6db6de')         # the sky that a cloud is raised in front of


def large(picture):
    """Raised to the 4K size of the painting, with its colours kept (see restore.py)."""
    h, w = picture.shape[:2]
    wide = np.pad(picture, ((0, max(0, TILE - h)), (0, max(0, TILE - w)), (0, 0)), mode='edge')
    out = enlarge(wide)[:h * 4, :w * 4]
    out = cv2.resize(out, (w * DENSE, h * DENSE), interpolation=cv2.INTER_AREA)
    shift = blur(picture - cv2.resize(out, (w, h), interpolation=cv2.INTER_AREA), 3)
    return np.clip(out + cv2.resize(shift, (w * DENSE, h * DENSE), interpolation=cv2.INTER_CUBIC), 0, 1)


def planes(tone, cover, normal):
    """edge, opacity, tone, and the direction of the surface to the right and down. All 0..1."""
    tone, cover = (np.pad(v, FRAME + 1, mode='edge') * 1. for v in (tone, cover))
    cover[:FRAME], cover[-FRAME:], cover[:, :FRAME], cover[:, -FRAME:] = 0, 0, 0, 0
    if normal is not None:
        normal = np.pad(normal, ((FRAME + 1,) * 2, (FRAME + 1,) * 2, (0, 0)), mode='edge')
    ys, xs = np.nonzero(cover > .12)
    box = slice(max(0, ys.min() - FRAME), ys.max() + FRAME + 1), slice(max(0, xs.min() - FRAME), xs.max() + FRAME + 1)
    tone, cover, corner = tone[box].astype(np.float32), cover[box].astype(np.float32), (box[1].start - FRAME - 1, box[0].start - FRAME - 1)
    turn = dabs(None if normal is None else normal[box], tone, cover)
    ground = np.broadcast_to(GROUND, (*tone.shape, 3)).astype(np.float32)
    picture = large(mix(ground, ramp(tone), cover[..., None]).astype(np.float32))
    t, a, _ = lift(picture, np.broadcast_to(GROUND, picture.shape), .002)
    h, w = a.shape
    fine = cv2.resize(blur(a, .7), (w * 2, h * 2), interpolation=cv2.INTER_CUBIC)
    m = (fine > .24).astype(np.uint8)
    # Small loose pieces look like scraps of paper: only what is as large as a stroke of the brush stays.
    _, parts, sizes, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    k = 2 * DENSE
    small = (np.maximum(sizes[:, 2], sizes[:, 3]) < LEAST * k) | (sizes[:, 4] < .45 * (LEAST * k)**2)
    small[0] = False
    m[small[parts]] = 0
    away = cv2.distanceTransform(m, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)
    away = blur(cv2.resize(away, (w, h), interpolation=cv2.INTER_AREA), .8) / 2 / DENSE
    # Up to its edge a cloud has the opacity and the tone that it has a little further in.
    solid = a * (away > .5)
    for _ in range(3):
        spread = cv2.dilate(solid, np.ones((3, 3), np.uint8))
        solid = np.where(away > .5, a, spread)
    near = (a > .35).astype(np.float32)
    around = blur(t * near, 5) / np.maximum(blur(near, 5), 1e-3)
    t = np.where(blur(near, 5) > 1e-3, mix(around, t, step(.2, .5, a)), .7)
    turn = cv2.resize(turn, (w, h), interpolation=cv2.INTER_CUBIC)
    return np.stack([np.clip(away / ACROSS * .5 + .5, 0, 1), solid, t, turn[..., 0] * .5 + .5, turn[..., 1] * .5 + .5], -1), corner


def pack(items, width, gap):
    """Rows of rectangles, the high ones first. -> places, height"""
    places, x, y, row = {}, gap, gap, 0
    for name, (h, w) in sorted(items.items(), key=lambda one: -one[1][0]):
        if x + w + gap > width:
            x, y, row = gap, y + row + gap, 0
        places[name], x, row = (x, y), x + w + gap, max(row, h)
    return places, y + row + gap


def job(work):
    make, painted, name = work
    return name, make(painted, name)


CLOUDS = [*((piece, name) for name in PIECES), *((fresh, name) for name in HEAPS), (haze, 'veil'), (haze, 'layers'), (cirrus, 'mare'), (cirrus, 'brush')]
WIDTH = 4096

if __name__ == '__main__':
    painted = Painted()
    with ProcessPoolExecutor(4) as pool:
        drawn = dict(pool.map(job, [(make, painted, name) for make, name in CLOUDS]))
    done, corners = {}, {}
    for name, (tone, cover, normal) in drawn.items():
        done[name], corners[name] = planes(tone, cover, normal)
        print(name, done[name].shape[1::-1])
    places, height = pack({name: p.shape[:2] for name, p in done.items()}, WIDTH, 8)
    height = -(-height // 64) * 64
    sheet = np.zeros((height, WIDTH, 5), np.float32)
    sheet[..., 2:] = .5
    table = {}
    for name, (x, y) in places.items():
        h, w, _ = done[name].shape
        sheet[y:y + h, x:x + w] = done[name]
        # In the sheet: left, top, width, height. On the painting: left and top, for its own clouds.
        table[name] = [x, y, w, h, *(int(c + o) for c, o in zip(corners[name], PIECES[name][0][:2] if name in PIECES else (0, 0)))]
    ASSETS.mkdir(parents=True, exist_ok=True)
    grey = lambda name, plane, quality: cv2.imwrite(str(ASSETS / f'cloud-{name}.webp'), (np.clip(plane, 0, 1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])
    half = cv2.resize(sheet[..., 3:], (WIDTH // 2, height // 2), interpolation=cv2.INTER_AREA)
    grey('edge', sheet[..., 0], 90), grey('dense', sheet[..., 1], 82), grey('tone', sheet[..., 2], 86)
    grey('side', half[..., 0], 82), grey('fall', half[..., 1], 82)
    (ASSETS / 'clouds.json').write_text(json.dumps({'size': [WIDTH, height], 'dense': DENSE, 'across': ACROSS, 'clouds': table}, separators=(',', ':')) + '\n')
    print('sheet', WIDTH, height, sum(f.stat().st_size for f in ASSETS.glob('cloud*')) // 1024, 'KB')
