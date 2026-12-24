"""Draws the cotton lace of the curtains: python build/textures/lace.py
Everything is drawn from curves in millimetres, nothing is taken from a picture.
  lace-weave.webp   420 x 840 mm of lace, repeats: on the left how much of the cloth is thread, on the
                    right the height of the threads and of the puckers between them
  lace-border.webp  the wavy edge: weave on the left, relief on the right, 40 x 840 mm each
  lace-net.webp     the fine net between the motifs, 24 x 24 mm, repeats
  lace-age.webp     colour of the old cotton over a whole curtain
  lace-tear-*.webp  the torn lower part of each curtain: dark is gone, middle is cloth, bright are loose threads"""
from pathlib import Path
import cv2
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'src/assets/textures'
FINE = 3                                   # supersampling
TILE = (1024, 2048)                        # texels for 420 x 840 mm
MM = TILE[0] / 420 * FINE                  # fine pixels in a millimetre
SHIFT = 4
rng = np.random.default_rng(1893)


def save(name, picture, quality):
    data = np.clip(picture * 255 + .5, 0, 255).astype('uint8')
    cv2.imwrite(str(OUT / f'lace-{name}.webp'), data, [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(name, data.shape[1], 'x', data.shape[0], (OUT / f'lace-{name}.webp').stat().st_size // 1024, 'KB')


def smooth(points, n=14, closed=False):
    """Points on a Catmull-Rom curve."""
    p = np.asarray(points, float)
    p = np.vstack([p[-1:], p, p[:2]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.arange(n)[:, None] / n
    parts = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
             for a, b, c, d in zip(p, p[1:], p[2:], p[3:])]
    return np.vstack(parts + [p[-2:-1]])


def walk(path, step):
    """The same path with points one step apart, and the directions across it."""
    path = np.asarray(path, float)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]
    n = max(2, round(s[-1] / step))
    at = np.linspace(0, s[-1], n + 1)
    q = np.c_[np.interp(at, s, path[:, 0]), np.interp(at, s, path[:, 1])]
    d = np.gradient(q, axis=0)
    d /= np.hypot(*d.T)[:, None] + 1e-9
    return q, np.c_[-d[:, 1], d[:, 0]]


class Lace:
    """A repeating piece of lace: thread cover and height."""

    def __init__(self, size, ground, wide=True):
        self.size = np.array(size) * FINE
        self.around = (-1, 0, 1) if wide else (0,)  # a strip repeats only along its length
        shape = (self.size[1], self.size[0])
        self.weave = np.full(shape, ground, np.float32)
        self.relief = np.full(shape, .3, np.float32)

    def places(self, points, margin):
        low, high = points.min(0) - margin, points.max(0) + margin
        for x in self.around:
            for y in (-1, 0, 1):
                move = self.size * (x, y)
                if (high + move > 0).all() and (low + move < self.size).all():
                    yield np.round((points + move) * 2**SHIFT).astype(np.int32)

    def fill(self, outline, weave, relief):
        points = np.asarray(outline) * MM
        for p in self.places(points, 4):
            cv2.fillPoly(self.weave, [p], weave, cv2.LINE_AA, SHIFT)
            cv2.fillPoly(self.relief, [p], relief, cv2.LINE_AA, SHIFT)

    def cord(self, path, width, weave=.93, relief=.95):
        """A round thread: the middle is higher than the sides."""
        points = np.asarray(path) * MM
        for share, low in ((1, .55), (.66, .82), (.34, 1)):
            thick = max(1, round(width * share * MM))
            for p in self.places(points, thick + 4):
                if share == 1:
                    cv2.polylines(self.weave, [p], False, weave, thick, cv2.LINE_AA, SHIFT)
                cv2.polylines(self.relief, [p], False, relief * low, thick, cv2.LINE_AA, SHIFT)

    def ladder(self, path, gap=6.2, cord=1.9, step=4.4):
        """Two cords with rungs between them: the small dark holes that outline a motif. In places
        the cords run together and the holes close."""
        q, across = walk(path, .7)
        n = len(q)
        knots = max(4, round(n * .7 / 16))
        open_ = np.interp(np.arange(n), np.linspace(0, n - 1, knots), rng.uniform(-.2, 1.7, knots))
        half = gap / 2 * np.clip(open_, 0, 1.12)
        for k in range(n - 1):
            a, b = half[k], half[k + 1]
            if min(a, b) > .3:
                self.fill([q[k] - across[k] * a, q[k] + across[k] * a, q[k + 1] + across[k + 1] * b, q[k + 1] - across[k + 1] * b], .05, .02)
        at = 0.
        while at < n - 1:
            k = int(at)
            if half[k] > .6:
                lean = rng.normal(0, .5, 2)
                self.cord([q[k] - across[k] * half[k], q[k] + across[k] * half[k] + lean], rng.uniform(.9, 1.9), rng.uniform(.75, .95), .65)
            at += step / .7 * rng.uniform(.65, 1.4)
        for sign in (-1, 1):
            self.cord(q + sign * across * (half + cord * .3)[:, None], cord * rng.uniform(.8, 1.1))


def leaf(at, angle, length, width, bend=0.):
    """The outline of a pointed leaf from its foot to the tip and back."""
    t = np.linspace(0, 1, 26)
    w = width / 2 * np.sin(np.pi * t**.85)**.8 * (1 - .12 * t)
    x = np.r_[t, t[::-1][1:]] * length
    y = np.r_[w, -w[::-1][1:]] + bend * length * np.sin(np.pi * x / length)
    c, s = np.cos(angle), np.sin(angle)
    return np.c_[at[0] + c * x - s * y, at[1] + s * x + c * y]


def spine(at, angle, length, bend, a=0., b=1.):
    x = np.linspace(a, b, 14) * length
    y = bend * length * np.sin(np.pi * x / length)
    c, s = np.cos(angle), np.sin(angle)
    return np.c_[at[0] + c * x - s * y, at[1] + s * x + c * y]


def noise(shape, cell, octaves=4, wrap=True):
    """Soft repeating noise with a deviation of one."""
    total = np.zeros(shape, np.float32)
    for o in range(octaves):
        n = [max(2, round(s / cell * 2**o)) for s in shape]
        grid = rng.normal(0, 1, n).astype(np.float32)
        pad = np.pad(grid, 4, mode='wrap' if wrap else 'reflect')
        k = [s / m for s, m in zip(shape, n)]
        big = cv2.resize(pad, None, fx=k[1], fy=k[0], interpolation=cv2.INTER_CUBIC)
        y, x = round(4 * k[0]), round(4 * k[1])
        total += big[y:y + shape[0], x:x + shape[1]] * .55**o
    return (total - total.mean()) / total.std()


def web(lace, cell):
    """Thin branching threads between the motifs, like the scales of a fish."""
    w, h = lace.size / MM
    nx, ny = round(w / cell), round(h / (cell * .8))
    seeds = np.array([[(i + .5 * (j % 2) + rng.uniform(-.27, .27)) * w / nx, (j + rng.uniform(-.25, .25)) * h / ny]
                      for j in range(ny) for i in range(nx)])
    everywhere = np.vstack([seeds + (x * w, y * h) for x in (-1, 0, 1) for y in (-1, 0, 1)])
    near = everywhere[(everywhere > -60).all(1) & (everywhere < (w + 60, h + 60)).all(1)]
    cells = cv2.Subdiv2D((-100, -100, int(w) + 200, int(h) + 200))
    cells.insert([tuple(map(float, p)) for p in near])
    facets, centres = cells.getVoronoiFacetList([])
    # The cells are not equally dense.
    for facet, centre in zip(facets, centres):
        if ((centre >= 0) & (centre < (w, h))).all():
            lace.fill(facet, rng.uniform(.52, .76), rng.uniform(.2, .36))
    done = set()
    for facet, centre in zip(facets, centres):
        for a, b in zip(facet, np.roll(facet, -1, 0)):
            middle = (a + b) / 2
            # Every edge once, from the cell whose centre lies inside the piece.
            key = tuple(np.round(np.sort(np.stack([a, b]) % (w, h), 0), 1).ravel())
            if key in done or not ((middle >= 0).all() and (middle < (w, h)).all()):
                continue
            done.add(key)
            if rng.random() < .12:
                continue
            sag = (middle - centre) * rng.uniform(.05, .32)
            path = smooth([a, middle + sag + rng.normal(0, .6, 2), b], 8)
            lace.cord(path, rng.uniform(.8, 2.1), rng.uniform(.8, .96), rng.uniform(.6, .95))


def motif(lace, at, angle, length, width, bend=0., kind=0):
    outline = leaf(at, angle, length, width, bend)
    lace.fill(outline, rng.uniform(.6, .84), .36)
    if kind == 1:                          # open mesh inside the leaf
        inside = np.zeros_like(lace.weave)
        c, s = np.cos(angle), np.sin(angle)
        for turn in (.9, -.9):
            d = np.array([np.cos(angle + turn), np.sin(angle + turn)])
            n = np.array([-d[1], d[0]])
            middle = np.array(at) + np.array([c, s]) * length / 2
            for k in np.arange(-length, length, 2.3):
                a, b = middle + n * k - d * length, middle + n * k + d * length
                points = np.array([a, b]) * MM
                for p in lace.places(points, 4):
                    cv2.polylines(inside, [p], False, 1., round(.75 * MM), cv2.LINE_AA, SHIFT)
        mask = np.zeros_like(inside)
        for p in lace.places(outline * MM, 4):
            cv2.fillPoly(mask, [p], 1., cv2.LINE_AA, SHIFT)
        lace.weave += mask * (np.where(inside > 0, .28 + .52 * inside, .28) - lace.weave)
        lace.relief += mask * (.2 + .4 * inside - lace.relief)
    if kind == 2:                          # veins
        lace.cord(spine(at, angle, length, bend, .08, .9), 1.1, .86, .75)
        for k in (.28, .45, .62):
            foot = spine(at, angle, length, bend, k, k + .01)[0]
            for sign in (-1, 1):
                d = np.array([np.cos(angle + sign * .7), np.sin(angle + sign * .7)])
                lace.cord([foot, foot + d * width * .34], .8, .8, .6)
    lace.ladder(outline)


def curl(lace, at, angle, size, side):
    t = np.linspace(0, 1, 30)
    a = angle + side * 4.6 * t**1.4
    step = size * (1 - .72 * t) / 14
    lace.cord(np.array(at) + np.c_[np.cumsum(np.cos(a) * step), np.cumsum(np.sin(a) * step)], 1.7, .93, .9)


def pattern():
    lace = Lace(TILE, .62)
    w, h = lace.size / MM
    web(lace, 12.5)
    plants = []
    for k in range(4):
        x0, phase = (k + .5) * w / 4, 2.4 * k + .4
        def stem(y, x0=x0, phase=phase):
            a = 2 * np.pi * y / h
            return x0 + 14 * np.sin(3 * a + phase) + 6 * np.sin(7 * a + 2 * phase)
        plants.append(stem)
        y = np.linspace(-6, h + 6, 200)
        lace.ladder(np.c_[stem(y), y], 4.8, 1.7, 4.)
    # Leaves stand to the left and right of each stem and point upwards.
    for k, stem in enumerate(plants):
        y, side, i = 18 + 13 * k, 1 - 2 * (k % 2), k
        while y < h + 13 * k - 6:
            foot = np.array([stem(y), y])
            slope = np.arctan2(-8, stem(y - 8) - stem(y))
            length = rng.uniform(40, 62)
            motif(lace, foot + side * np.array([3.2, 0]), slope + side * rng.uniform(.42, .85), length, length * rng.uniform(.38, .5),
                  side * rng.uniform(-.08, .16), [0, 1, 0, 2, 0, 1, 0][i % 7])
            if i % 2:
                curl(lace, foot - side * np.array([3, -4]), slope - side * .9, rng.uniform(26, 40), -side)
            y += rng.uniform(34, 46)
            side, i = -side, i + 1
    # A flower here and there.
    for x, y in ((w * .34, h * .07), (w * .99, h * .3), (w * .66, h * .55), (w * .3, h * .8)):
        turn = rng.uniform(0, 1)
        for p in range(6):
            a = turn + np.pi * p / 3 + rng.uniform(-.06, .06)
            motif(lace, (x + 7 * np.cos(a), y + 7 * np.sin(a)), a, rng.uniform(23, 29), rng.uniform(13, 16))
        ring = np.linspace(0, 2 * np.pi, 40)
        lace.fill(np.c_[x + 8 * np.cos(ring), y + 8 * np.sin(ring)], .74, .5)
        lace.ladder(np.c_[x + 5.6 * np.cos(ring), y + 5.6 * np.sin(ring)], 3.2, 1.5, 3.4)
    return lace


def border():
    """The strip along the free edges, 40 mm wide: the edge of the cloth is at the left. A dense
    band with a wavy inner seam, shrunk and crumpled by many washings."""
    lace = Lace((TILE[0] * 40 // 420 + 1, TILE[1]), .62, wide=False)
    h = lace.size[1] / MM
    # Scallops of unequal length: the same wave, but its phase wanders. Seamless along the strip.
    y = np.linspace(-20, h + 20, 2400)
    turn = 2 * np.pi * y / h
    phase = 15 * turn / 2 + .9 * np.sin(2 * turn + 1) + .6 * np.sin(5 * turn)
    inner = 11.5 + 5.5 * np.abs(np.sin(phase))**.7 + 1.6 * np.sin(3 * turn + 2) + 1.1 * np.sin(11 * turn)
    outer = 1.4 + .8 * np.sin(23 * turn + 2 * np.sin(4 * turn)) + .5 * np.sin(61 * turn)
    for k in range(-3, round(h / 9) + 3):  # the web ends at the seam
        at = np.array([rng.uniform(15, 24), k * 9.])
        lace.cord(smooth([at, at + (9, rng.uniform(-8, 8)), (43, at[1] + rng.uniform(-14, 14))], 8), rng.uniform(.7, 1.4), .84, .65)
    lace.fill(np.vstack([np.c_[outer, y], np.c_[inner, y][::-1]]), .86, .42)
    lace.fill(np.vstack([np.c_[outer * 0 - 5, y], np.c_[outer, y][::-1]]), 0., 0.)
    for k in range(-6, round(h / 2.6) + 6):  # crumples across the band
        a, long = k * 2.6 + rng.uniform(-1, 1), rng.uniform(4, 11)
        x0 = rng.uniform(1.5, 8)
        lace.cord(smooth([(x0, a), (x0 + long / 2, a + rng.uniform(-1.5, 1.5)), (x0 + long, a + rng.uniform(-3, 3))], 6),
                  rng.uniform(.5, 1.5), rng.uniform(.78, .97), rng.uniform(.5, .9))
    lace.cord(np.c_[inner, y], 1.9, .96, 1.)
    lace.cord(np.c_[inner + 2.3 + .6 * np.sin(17 * turn), y], 1., .9, .8)
    lace.cord(np.c_[outer + .6, y], 1.3, .95, .9)
    return lace


def age(picture, wander):
    """Old cotton is never straight: the drawing wanders by a few millimetres."""
    h, w = picture.shape
    y, x = np.mgrid[:h, :w].astype(np.float32)
    dx, dy = wander
    return cv2.remap(picture, x + dx, y + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


def around(picture, change):
    """Applies a filter to a picture that repeats."""
    h, w = picture.shape
    return change(np.tile(picture, (3, 3)))[h:2 * h, w:2 * w]


def shrink(picture, size):
    return cv2.resize(picture, size, interpolation=cv2.INTER_AREA)


def net():
    """Six-sided mesh of twisted threads."""
    n, cells = 256 * FINE, 14
    y, x = np.mgrid[:n, :n].astype(np.float32) / n
    a = x * cells
    b = y * cells * 8 / 7                  # rows are closer than columns in a net of hexagons
    value = np.zeros((n, n), np.float32)
    best, second = np.full((n, n), 9., np.float32), np.full((n, n), 9., np.float32)
    row = np.floor(b)
    for dy in (-1, 0, 1, 2):
        for dx in (-1, 0, 1, 2):
            j = row + dy
            i = np.floor(a) + dx
            shake = np.sin((i % cells) * 12.9 + (j % 16) * 78.2) * .07
            d = np.hypot(a - i - .5 * (j % 2) - shake, (b - j) * .866 - shake)
            second = np.where(d < best, best, np.minimum(second, d))
            best = np.minimum(best, d)
    thread = 1 - np.clip((second - best - .1) / .3, 0, 1)
    return thread


def cotton():
    """Yellowed, washed out and stained by damp that crept up from the hem and down from the rod."""
    h, w = 1024, 512
    y = np.linspace(0, 1, h)[:, None]
    base = np.array([.60, .592, .556])
    tone = np.ones((h, w, 3)) * base
    warm = noise((h, w), 210) * .5 + .5 * noise((h, w), 60)
    tone *= 1 + .05 * warm[..., None] * np.array([.6, 1, 1.6])
    creep = noise((h, w), 120, 5)
    for level, side, strength in ((.80, 1, .75), (.90, 1, 1.), (.07, -1, .6)):
        d = side * (y - level) + .035 * creep
        tide = np.exp(-(d / .0035)**2) * .16 + 1 / (1 + np.exp(-d / .01)) * .085
        tone *= 1 - (tide * strength)[..., None] * np.array([.62, .95, 1.6])
    for _ in range(26):
        x, v, r = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(5, 34)
        yy, xx = np.mgrid[:h, :w]
        d = np.hypot(xx - x, yy - v) / r + .16 * creep
        spot = np.clip(1.15 - d, 0, 1) * .35 + np.exp(-((d - 1) / .09)**2) * .5
        tone *= 1 - (spot * rng.uniform(.05, .2))[..., None] * np.array([.5, .85, 1.4])
    dust = noise((h, w), 26, 5)
    tone *= 1 + .022 * dust[..., None]
    # Near the rod nobody ever beat the dust out of the folds.
    tone *= (1 - .32 * np.clip(1.1 - y / .42, 0, 1))[..., None]
    return tone[..., ::-1]


# The torn lower edge: across the cloth and height in the room, both in mm. A curtain has lost a
# few large pieces; between them flaps hang down to its old hem. Then holes: place and half size.
TEARS = {
    'left': (781, 1600, 340,
             [(0, -20), (8, -52), (16, -30), (20, 40), (22, 128), (27, 172), (31, 130), (33, 52), (38, -60), (44, -170),
              (104, -170), (112, -122), (126, -84), (136, 6), (150, 38), (163, 14), (171, 66), (190, 98), (214, 84),
              (242, 116), (261, 104), (268, 66), (277, 30), (285, 46), (292, 88), (297, 56), (302, -40), (308, -170),
              (343, -170), (349, -104), (358, -24), (374, -4), (394, 14), (414, -30), (450, -46), (468, -20),
              (488, -6), (504, -46), (525, -52), (549, -26), (562, 2), (578, -12), (596, -40), (628, -34), (644, -10),
              (676, 8), (698, -22), (730, -30), (756, -16), (770, -34), (781, -22)],
             [(78, -70, 5, 15), (129, 74, 6, 10), (228, 150, 9, 13), (388, 82, 7, 12), (459, 40, 5, 8), (534, 26, 11, 9),
              (584, 64, 6, 13), (667, 48, 9, 7), (712, 92, 5, 8)]),
    'right': (913, 1750, 420,
              [(0, -152), (15, -200), (30, -212), (42, -186), (58, -236), (82, -246), (98, -214), (112, -268), (122, -320),
               (192, -320), (204, -262), (221, -176), (236, -92), (250, -56), (268, -42), (284, -74), (297, -150), (307, -196),
               (315, -118), (331, -52), (352, -44), (368, -96), (388, -150), (408, -176), (424, -138), (446, -96), (466, -84),
               (482, -102), (502, -122), (519, -156), (527, -118), (552, -106), (570, -136), (596, -152), (622, -96),
               (652, -80), (677, -132), (697, -164), (724, -128), (752, -150), (780, -138), (816, -160), (846, -170),
               (868, -152), (887, -176), (913, -142)],
              [(28, 60, 4, 7), (62, -120, 9, 14), (150, -60, 6, 10), (163, -214, 7, 15), (262, 24, 10, 14), (340, 12, 7, 9),
               (500, -40, 8, 10), (666, -24, 9, 12), (830, -84, 6, 11)])}
TOP = 1450


def wander(n, sizes):
    """A ragged line of n steps: a sum of uneven waves, (wavelength in steps, height) each."""
    at = np.arange(n)
    line = np.zeros(n)
    for cell, height in sizes:
        k = int(n / cell) + 3
        line += np.interp(at, np.arange(k) * cell, rng.normal(0, height, k))
    return line


def tear(name):
    """0 is gone, .5 is whole; below that only the thicker threads still hold. Brighter are loose threads."""
    width, length, zone, edge, holes = TEARS[name]
    scale = 2 * FINE                       # half a millimetre per texel
    w, h = width * scale, zone * scale
    foot = TOP - length + zone             # height of the upper end of this picture
    rough = ((60, 3.6), (22, 2.6), (8, 1.5), (3, .7))
    line, _ = walk(np.array(edge, float), .5)
    line += np.stack([wander(len(line), rough), wander(len(line), rough)], 1)
    outline = np.vstack([[-40, foot + 40], [-40, line[0, 1]], line, [width + 40, line[-1, 1]], [width + 40, foot + 40]])
    cloth = np.zeros((h, w), np.uint8)
    dots = lambda p: np.round((np.asarray(p) * (1, -1) + (0, foot)) * scale * 2**SHIFT).astype(np.int32)
    cv2.fillPoly(cloth, [dots(outline)], 1, cv2.LINE_8, SHIFT)
    ring = np.linspace(0, 2 * np.pi, 120, endpoint=False)
    for x, y, a, b in holes:
        r = 1 + sum(rng.normal(0, .2 / k**.6) * np.cos(k * ring + rng.uniform(0, 7)) for k in range(2, 9))
        cv2.fillPoly(cloth, [dots(np.c_[x + a * r * np.cos(ring), y + b * r * np.sin(ring)])], 0, cv2.LINE_8, SHIFT)
    depth = cv2.distanceTransform(cloth, cv2.DIST_L2, 5) / scale
    # Near a tear the fine ground is gone first, the net of thicker threads still holds.
    patchy = noise((h, w), 26 * scale, 3, False)
    held = np.clip(.62 + depth / (14 + 12 * np.clip(patchy, -.8, 2)) - .16 * patchy, .3, 1)
    whole = cv2.GaussianBlur((cloth * held).astype(np.float32), (0, 0), FINE * .5) * .5
    loose = np.zeros((h, w), np.float32)

    def thread(points, thick):
        cv2.polylines(loose, [dots(smooth(points, 6))], False, 1., thick, cv2.LINE_AA, SHIFT)

    along = 0.
    while along < len(line) - 1:           # threads hang from the lower edges, some of them long and curled
        x, y = line[int(along)]
        along += 2 * (rng.exponential(5.5) + .8)
        long = 4 + rng.exponential(9) + (rng.random() < .09) * rng.uniform(20, 60)
        t = np.linspace(0, 1, 10)
        curl = rng.uniform(.4, 3.2) * np.sin(rng.uniform(3, 11) * t + rng.uniform(0, 6)) * t + rng.normal(0, 3) * t**2
        thread(np.c_[x + curl, y + 3 - (long + 3) * t + 1.2 * np.abs(curl) * t], int(rng.choice([2, 3, 4, 5])))
    for x, y, a, b in holes:               # a few threads still cross the holes
        for k in np.arange(-a * .8, a * .8, 2.4):
            if rng.random() < .5:
                thread(np.c_[x + k + rng.normal(0, .8, 4), y + b * np.linspace(-1.2, 1.2, 4)], 3)
    both = np.maximum(whole, loose * np.where(whole > .3, .5, .95))
    both[:2 * FINE] = .5
    return cv2.resize(both.astype(np.float32), (width * 2, zone * 2), interpolation=cv2.INTER_AREA)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    lace = pattern()
    shape = lace.weave.shape
    wander = [noise(shape, 80 * MM, 3).astype(np.float32) * .9 * MM for _ in 'xy']
    weave, relief = (age(p, wander) for p in (lace.weave, lace.relief))
    weave, relief = shrink(weave, TILE), shrink(relief, TILE)
    # Where the lace is worn or matted the drawing fades.
    shape = weave.shape
    faded = np.clip(.12 + .2 * noise(shape, 90 * MM / FINE, 3), 0, .6)
    weave += faded * (around(weave, lambda p: cv2.GaussianBlur(p, (0, 0), 9)) - weave)
    # Between its threads the cloth stands up in small pillows.
    away = around(relief, lambda p: cv2.distanceTransform((p <= .5).astype('uint8'), cv2.DIST_L2, 5)) * FINE / MM
    pillow = cv2.GaussianBlur(np.sqrt(np.clip(away / 9, 0, 1)), (0, 0), 1.2)
    relief = .8 * relief + .42 * pillow + .05 * noise(shape, 26 * MM / FINE, 4) - .06
    save('weave', np.hstack([weave, relief]), 66)
    edge = border()
    save('border', np.hstack([shrink(p, (96, TILE[1])) for p in (edge.weave, edge.relief)]), 74)
    save('net', shrink(net(), (256, 256)), 70)
    save('age', cotton(), 62)
    for name in TEARS:
        save('tear-' + name, tear(name), 60)


if __name__ == '__main__':
    main()
