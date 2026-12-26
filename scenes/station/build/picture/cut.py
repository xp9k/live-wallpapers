"""Cuts the 4K painting into plates that move against each other: back (everything that is not sky and
lies behind the structures), middle (what never moves) and front (plants over it). Under each edge the
plate behind goes on with patches copied from the same material, so that a moving leaf never opens a hole.

Reads  .cache/picture/restored.png (first.png until it exists), build/picture/cut.json (outlines),
       build/picture/ruins-cover.png (painted additions: red back, green middle, blue front)
Writes src/assets/picture/back.webp middle.webp front.webp cover.webp cells.json

    python build/picture/cut.py        about two minutes, numpy and opencv-python
"""
import json
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
CACHE = ROOT / '.cache' / 'picture'
OUT = ROOT / 'src' / 'assets' / 'picture'
W, H, K = 1280, 720, 3
BW, BH = W * K, H * K
UNDER_BACK, UNDER_MIDDLE = 32, 18  # how far a plate goes on under the next one, pixels of the painting
CELL, REACH = 40, 12  # cells of the 4K plates, and how far a plate may be displaced, 4K pixels
plan = json.loads((HERE / 'cut.json').read_text())


# ---------------------------------------------------------------- masks

def area(polygons, fine=1):
    """Cover 0..1 of polygons given in pixels of the painting."""
    m = np.zeros((BH * fine, BW * fine), np.uint8)
    for p in polygons:
        cv2.fillPoly(m, [np.round(np.float32(p) * K * fine * 256 - 128).astype(np.int32)], 255, cv2.LINE_8, 8)
    return (m if fine == 1 else cv2.resize(m, (BW, BH), interpolation=cv2.INTER_AREA)).astype(np.float32) / 255


def strokes(lines, fine=4):
    m = np.zeros((BH * fine, BW * fine), np.uint8)
    for half, p in lines:
        cv2.polylines(m, [np.round(np.float32(p) * K * fine).astype(np.int32)], False, 255, max(1, round(half * 2 * K * fine)), cv2.LINE_8)
    return cv2.resize(m, (BW, BH), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def disc(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]
    return (x * x + y * y <= r * r + r * .5).astype(np.uint8)


def grow(m, r):
    return cv2.dilate(m.astype(np.uint8), disc(r)) > 0


def shrink(m, r):
    return cv2.erode(m.astype(np.uint8), disc(r), borderValue=1) > 0


def pieces(m, connectivity=8):
    n, label, stat, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=connectivity)
    return n, label, stat[:, cv2.CC_STAT_AREA]


def without_small(m, least):
    _, label, size = pieces(m)
    keep = size >= least
    keep[0] = False
    return keep[label]


def without_holes(m, least):
    return ~without_small(~m, least)


def touching(m, seed, least=1):
    """The pieces of m that hold at least so many pixels of seed."""
    n, label, _ = pieces(m)
    keep = np.bincount(label[seed & m], minlength=n) >= least
    keep[0] = False
    return keep[label]


def additions():
    """Cover of the ruins painted in later: back, middle, front."""
    path = HERE / 'ruins-cover.png'
    if not path.exists() or not (CACHE / 'restored.png').exists():
        return [np.zeros((BH, BW), np.float32)] * 3
    m = cv2.resize(cv2.imread(str(path)), (BW, BH), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
    return m[..., 2], m[..., 1], m[..., 0]


def masks(im):
    b, g, r = im[..., 0], im[..., 1], im[..., 2]
    green = cv2.GaussianBlur((2 * g - r - b) / (r + g + b + .06), (0, 0), 1)
    lum = .2126 * r + .7152 * g + .0722 * b
    mean = cv2.blur(cv2.blur(lum, (75, 75)), (75, 75))
    y, x = np.mgrid[0:BH, 0:BW].astype(np.float32) / K
    late_back, late_middle, late_front = additions()

    zone = {}
    for name, p in plan['solid']:
        zone.setdefault(name, []).append(p)
    built = (area(zone['shelter'] + zone['board'], 3) * (1 - area(plan['hole'], 3))) > .5
    # The traced outline is right to about a pixel; the drawn line decides the rest.
    ink, light = (lum < .17) & (green < .13), (green > .12) & (lum > .27)
    ivy, vine, still, bright, stain = (area(plan[k]) > .5 for k in ('ivy', 'vine', 'still', 'bright', 'stain'))
    bare = ~(ivy | vine) & (y < 470)
    built |= grow(built, 6) & ink & (y < 380) & (x < 1000)
    built &= ~(light & ~shrink(built, 5) & bare)
    built = without_holes(without_small(cv2.medianBlur(built.astype(np.uint8), 5) > 0, 200), 200)
    thin = np.maximum(area(zone['pole'], 3), strokes(plan['line'])) > .5
    thin &= ~((b > .5) & (b - r > .12) & (y < 260))
    floor = shrink(grow(area(zone['ground'] + zone['wall'] + zone['top']) > .5, 4), 4)
    # Thin wires are faint in the cover: they come along with the clear part they belong to.
    added = touching(late_middle > .12, without_small(late_middle > .5, 60), 20) & ((late_middle > .5) | ((y < 305) & (lum < .3)))
    # The forest painted over the old signal is forest.
    box = (x > 388) & (x < 415) & (y > 338) & (y < 362)
    added &= ~box | (area(plan['signal'], 3) > .5)
    solid = built | thin | floor | (area(zone['fence']) > .5) | added
    skylight = without_small((area(plan['skylight']) > .5) & added & (b > .58) & (b > g - .02) & (b > r - .02), 100)
    solid &= ~skylight
    rail = strokes([[4.5, p] for p in plan['rail']], 1) > .5

    # Sky: light, blue or white, open or a clear hole between leaves.
    hill = np.interp(x[0], *np.float32(plan['hill']).T)[None]
    may = (y < np.minimum(hill, 335)) & ~built & ~thin & (late_back < .3) & (late_front < .3)
    clear = (b > .64) & (b >= g - .02) & may
    haze = (b > .5) & (b > g - .05) & (r > .45) & may
    sky = touching(clear | haze, clear, 30)
    # Small gaps are sky only in the crowns of the two big trees.
    crown = ((x < 235) & (y < 300)) | ((x > 720) & (y < 150))
    sky = without_holes(without_small(sky, 2500) | (without_small(sky, 60) & crown), 40)
    # White gaps in the crowns hold a cloud of the painting: they are open too, with their pale edge.
    white = (lum > .78) & (np.minimum(r, b) > .68) & (b > g - .08) & may & crown
    sky |= grow(without_small(white, 16), 1) & (lum > .5) & may & crown
    sky |= skylight

    # Plants before the structures.
    veg = green > .115
    inside = solid | (grow(built, 2) & vine)
    front = (ivy | vine) & inside & veg & ~still
    # The light line where the wood ends is neither.
    front &= ~(solid & grow(~solid, 3) & (lum > mean + .08) & (y > 200) & (y < 300))
    # The dark glass beside the vine is green too, but darker than any leaf in the light.
    glass = (x > 852) & (x < 866) & (y > 296) & (y < 364)
    front &= ~(glass & (lum < .24))
    front |= ivy & ~inside & ~sky & (y < 200) & ((x < 806) | (lum > mean + .03) | (lum > .55))
    dark = ivy & ~inside & (y >= 200) & (lum < mean - .06) & (lum < .36)
    front |= cv2.morphologyEx(dark.astype(np.uint8), cv2.MORPH_OPEN, disc(3)) > 0
    front |= vine & ~inside & (lum > .36)
    # Threads along the edges of the wood are no vines; pale leaves among the green ones are.
    front &= grow(cv2.morphologyEx(front.astype(np.uint8), cv2.MORPH_OPEN, disc(3)) > 0, 4)
    pale = ivy & built & (lum > .42) & (lum > mean + .15) & ~front
    pale &= ~without_small(pale, 900)
    front |= grow(touching(pale | grow(front, 9), front) & pale, 1) & ivy
    # Grass on the ground and on the platform, its pale blades and flowers.
    line = np.interp(x[0], *np.float32(plan['meadow']).T)[None]
    lawn = (floor | (x < 110)) & ~stain & (green > np.where(rail, .21, .15)) & (lum > mean + (line - y) * .012) & (y > line - 14)
    # Blades stand: a line along the sleepers is no blade.
    thread = lum - cv2.morphologyEx(lum, cv2.MORPH_OPEN, np.ones((1, 19), np.uint8))
    blade = floor & ~stain & ~rail & (y > line) & (thread > .09) & (green > .06)
    flower = petals(b, g, r)
    flower &= ~without_small(flower, 2200) & floor & (y > line) & ~stain & ~rail & ~(area(zone['top']) > .5)
    lawn = touching(lawn | blade, lawn, 60)
    lawn |= touching(flower | lawn, lawn, 60)
    need = np.interp(y[:, 0], [414, 450, 486], [.5, .36, 0])[:, None]
    low = ~built | (y > 454)
    lit = bright & low & (green > .12) & (lum > need)
    lit |= bright & low & (y > 425) & (y < 530) & petals(b, g, r)
    front |= lawn | lit
    # Petals and pale stems enclosed by the grass belong to it.
    n, label, size = pieces(~front, 4)
    glow = np.bincount(label.ravel(), weights=lum.ravel(), minlength=n) / np.maximum(1, np.bincount(label.ravel(), minlength=n))
    petal = (size < 5000) & (glow > .45)
    petal[0] = False
    front |= petal[label] & ((floor & (y > 440)) | bright)
    front &= ~(grow(added, 2) & (late_front < .4))
    front |= late_front > .4
    # Leaves go on over the edge of the wood below them, or it would shine through as a line.
    front |= grow(front & built, 6) & (ivy | vine) & ~inside & ~sky & veg
    front = without_holes(without_small(front, 90), 60)
    # Around the roof there is nothing but sky, and none of its edges leaves a sliver on the plate behind.
    behind = ~sky & ~solid & ~front
    sky |= behind & (x > 520) & (x < 800) & (y < 235) & ((x < 715) | (y > 104))
    sliver = behind & ~(cv2.morphologyEx(behind.astype(np.uint8), cv2.MORPH_OPEN, disc(4)) > 0) & (y < 335)
    sky |= sliver & grow(solid | front, 6) & grow(sky, 6)
    names = np.zeros((BH, BW), np.uint8)
    for i, name in enumerate(('ground', 'top', 'wall', 'fence', 'pole', 'shelter', 'board'), 1):
        names[area(zone[name]) > .5] = i
    names[added & (names < 7)] = 8
    return dict(sky=sky, solid=solid, front=front, zone=names)


def petals(b, g, r):
    """White and yellow, but not the cream of the stones."""
    return ((np.minimum(np.minimum(b, g), r) > .64) & (r - b < .13)) | ((r > .72) & (g > .55) & (b < .5) & (r - b > .3))


# ---------------------------------------------------------------- filling

def spread(im, weight):
    """Fills what has no weight with smooth colours of the surroundings."""
    levels = [(im * weight[..., None], weight)]
    while min(levels[-1][1].shape) > 2:
        c, w = levels[-1]
        size = (max(1, (c.shape[1] + 1) // 2), max(1, (c.shape[0] + 1) // 2))
        levels.append((cv2.resize(c, size, interpolation=cv2.INTER_AREA), cv2.resize(w, size, interpolation=cv2.INTER_AREA)))
    c, w = levels[-1]
    out = c / np.maximum(w, 1e-6)[..., None]
    for c, w in reversed(levels[:-1]):
        up = cv2.resize(out, (c.shape[1], c.shape[0]), interpolation=cv2.INTER_LINEAR)
        k = np.clip(w * 4, 0, 1)[..., None]
        out = up * (1 - k) + c / np.maximum(w, 1e-6)[..., None] * k
    return out


WINDOW = [(dy, dx) for dy in range(-4, 5, 2) for dx in range(-4, 5, 2)] + [(-1, 0), (1, 0), (0, -1), (0, 1)]


def sources(im, known, target, zone, avoid, seed=7):
    """For each target pixel the known pixel of the same zone whose surroundings fit best: patches
    matched from coarse to fine (PatchMatch). Returns ys, xs, and the places they are copied from."""
    dice = np.random.default_rng(seed)
    place = None
    for s in (4, 2, 1):
        h, w = H // s, W // s
        weight = cv2.resize(known.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
        colour = cv2.resize(im * known[..., None], (w, h), interpolation=cv2.INTER_AREA) / np.maximum(weight, 1e-6)[..., None]
        kind = zone[s // 2::s, s // 2::s]
        bad = cv2.resize(avoid.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA) > .2
        goal = target if s == 1 else cv2.resize(target.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA) > 0
        sure = weight > .99
        goal = goal & ~sure
        good = cv2.erode((sure & ~bad).astype(np.uint8), np.ones((7, 7), np.uint8), borderValue=0) > 0
        for k in np.unique(kind[goal]):  # a zone with little to copy from takes what it has
            if (good & (kind == k)).sum() < 60:
                good |= sure & ~bad & (kind == k)
            if not (good & (kind == k)).any():
                good |= weight > .3
                kind = np.where(kind == k, 0, kind)
        ys, xs = np.nonzero(goal)
        index = np.full((h, w), -1, np.int32)
        index[ys, xs] = np.arange(len(ys))
        mine = kind[ys, xs]
        # Where to begin: the place found one level above, else the mirror image in the edge of what
        # is known, else anything of the zone near by.
        sy, sx = np.zeros_like(ys), np.zeros_like(xs)
        _, label = cv2.distanceTransformWithLabels((~good).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        gy, gx = np.nonzero(good)
        row = np.zeros(label.max() + 1, np.int64)
        row[label[gy, gx]] = np.arange(len(gy))
        row = row[label[ys, xs]]
        my, mx = 2 * gy[row] - ys, 2 * gx[row] - xs
        for k in np.unique(mine):
            a, b = np.nonzero(good & (kind == k))
            pick = mine == k
            choice = dice.integers(0, len(a), (24, pick.sum()))
            far = (a[choice] - ys[pick]) ** 2 + (b[choice] - xs[pick]) ** 2
            best = choice[np.argmin(far, 0), np.arange(pick.sum())]
            sy[pick], sx[pick] = a[best], b[best]
        def start(py, px):
            ok = (py >= 0) & (py < h) & (px >= 0) & (px < w)
            ok[ok] = good[py[ok], px[ok]] & (kind[py[ok], px[ok]] == mine[ok])
            sy[ok], sx[ok] = py[ok], px[ok]

        start(my, mx)
        if place is not None:
            start(place[0][ys // 2, xs // 2] * 2 + ys % 2, place[1][ys // 2, xs // 2] * 2 + xs % 2)
        now = colour.copy()
        now[ys, xs] = colour[sy, sx]
        trust = np.where(sure, 1, np.where(goal, .4, 0)).astype(np.float32)
        pad = 4
        flat = lambda a: cv2.copyMakeBorder(a, pad, pad, pad, pad, cv2.BORDER_REFLECT_101)
        wide, stride = flat(trust).ravel(), w + 2 * pad
        steps = np.array([dy * stride + dx for dy, dx in WINDOW])
        weights = wide[((ys + pad) * stride + xs + pad)[:, None] + steps]
        weights /= weights.sum(1, keepdims=True) + 1e-6

        def cost(ty, tx, which):
            """Difference of the surroundings, with a mild wish to stay near."""
            out = np.empty(len(which), np.float32)
            for i in range(0, len(which), 20000):
                n = slice(i, i + 20000)
                a = picture[((ys[which[n]] + pad) * stride + xs[which[n]] + pad)[:, None] + steps]
                a -= picture[((ty[n] + pad) * stride + tx[n] + pad)[:, None] + steps]
                out[n] = (np.einsum('ijk,ijk->ij', a, a) * weights[which[n]]).sum(1)
            return out

        for turn in range(4 if s > 1 else 3):
            picture = flat(now.astype(np.float32)).reshape(-1, 3)
            every = np.arange(len(ys))
            best = cost(sy, sx, every)

            def attempt(ty, tx, which):
                ok = (ty >= 0) & (ty < h) & (tx >= 0) & (tx < w)
                ty, tx, which = ty[ok], tx[ok], which[ok]
                ok = good[ty, tx] & (kind[ty, tx] == mine[which])
                ty, tx, which = ty[ok], tx[ok], which[ok]
                value = cost(ty, tx, which)
                win = value < best[which] * .98
                which = which[win]
                best[which], sy[which], sx[which] = value[win], ty[win], tx[win]

            for jump in (8, 3, 1, 1):
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = ys + dy * jump, xs + dx * jump
                    ok = (ny >= 0) & (ny < h) & (nx >= 0) & (nx < w)
                    near = index[ny[ok], nx[ok]]
                    which = every[ok][near >= 0]
                    near = near[near >= 0]
                    attempt(sy[near] - dy * jump, sx[near] - dx * jump, which)
                radius = 3 * jump * (4 // s) + 2
                attempt(sy + dice.integers(-radius, radius + 1, len(ys)), sx + dice.integers(-radius, radius + 1, len(ys)), every)
                attempt(ys + dice.integers(-8 * radius, 8 * radius + 1, len(ys)), xs + dice.integers(-8 * radius, 8 * radius + 1, len(ys)), every)
            now[ys, xs] = colour[sy, sx]
        place = np.zeros((h, w), np.int64), np.zeros((h, w), np.int64)
        yy, xx = np.mgrid[0:h, 0:w]
        # A place without a source of its own gets an impossible one.
        place[0][:], place[1][:] = -10 ** 6, -10 ** 6
        place[0][ys, xs], place[1][ys, xs] = sy, sx
    return ys, xs, sy, sx


def complete(im, known, target, zone, avoid):
    """im (4K) where known; copied patches in target (720 lines), smooth colours beyond. Nothing is
    copied from avoid."""
    block = known.reshape(H, K, W, K)
    whole = block.all((1, 3))
    small = im.reshape(H, K, W, K, 3).mean((1, 3))
    ys, xs, sy, sx = sources(small, whole, target & ~whole, zone, avoid.reshape(H, K, W, K).any((1, 3)))
    out, have = im.copy(), known.copy()
    for dy in range(K):
        for dx in range(K):
            ty, tx = ys * K + dy, xs * K + dx
            free = ~known[ty, tx]
            out[ty[free], tx[free]] = im[(sy * K + dy)[free], (sx * K + dx)[free]]
            have[ty, tx] = True
    # The joint between a copied patch and its neighbours, a pixel wide.
    soft = cv2.GaussianBlur(out, (0, 0), .8)
    joint = np.zeros((H, W), bool)
    oy, ox = np.full((H, W), 0), np.full((H, W), 0)
    oy[ys, xs], ox[ys, xs] = sy - ys, sx - xs
    for axis in (0, 1):
        jump = (np.diff(oy, axis=axis) != 0) | (np.diff(ox, axis=axis) != 0)
        joint[:-1 if axis == 0 else None, :-1 if axis == 1 else None] |= jump
    seam = cv2.resize(joint.astype(np.uint8), (BW, BH), interpolation=cv2.INTER_NEAREST) > 0
    seam &= have & ~known
    out[seam] = soft[seam]
    return np.where(have[..., None], out, spread(im, known.astype(np.float32)))


# ---------------------------------------------------------------- edges

def matte(im, core, below, free=None, open_=None):
    """Soft cover of core over what lies below, and its colours without a trace of the ground they
    were painted on. free: where core is not seen in the painting, so that any edge will do.
    open_: where the sky lies below. It has other colours at every hour, so nothing of it may stay in an edge.
    Also returns the plate below: up to the very edge it keeps the painting itself."""
    sure, near = shrink(core, 2), grow(core, 4)
    free = np.zeros_like(core) if free is None else free
    smooth = cv2.GaussianBlur(core.astype(np.float32), (0, 0), .8)

    def around(where, sigma):
        w = cv2.GaussianBlur(where.astype(np.float32), (0, 0), sigma)
        return cv2.GaussianBlur(im * where[..., None], (0, 0), sigma) / np.maximum(w, 1e-4)[..., None], (w > .01)[..., None]

    own, has = around(sure, 2)
    own = np.where(has, own, spread(im, core.astype(np.float32)))
    ground, has = around(~near & ~free, 3)
    lead = own - np.where(has, ground, below)
    size = (lead ** 2).sum(2)
    share = np.clip(((im - own + lead) * lead).sum(2) / np.maximum(size, 1e-4), 0, 1)
    k = np.clip((np.sqrt(size) - .08) / .1, 0, 1)
    out = share * k * np.clip((5 - cv2.distanceTransform((~core).astype(np.uint8), cv2.DIST_L2, 5)) / 2.5, 0, 1)
    out[out < .15] = 0
    cover = np.where(core, np.maximum(share * k + smooth * (1 - k), smooth), np.where(near, out, 0))
    cover = np.where(free, smooth, np.where(sure, 1, cover)).astype(np.float32)
    pure = near & ~core & (cover == 0) & ~free
    below = np.where(pure[..., None], im, below)
    clean = (im - (1 - cover[..., None]) * below) / np.maximum(cover, .3)[..., None]
    clean = np.clip(clean, np.minimum(own, im) - .04, np.maximum(own, im) + .04)
    k = np.clip((cover - .2) / .1, 0, 1)[..., None]
    k[free] = 0
    colour = np.clip(np.where((sure | (free & core))[..., None], im, clean * k + own * (1 - k)), 0, 1)
    # Where the two do not give the painting again, the pixel goes with the plate above.
    wrong = near & ~free & (np.abs(over(colour, cover, below) - im).max(2) > .035)
    if open_ is not None:
        wrong &= ~open_
        rim = open_ & near & ~sure & ~free
        colour = np.where(rim[..., None], np.clip(colour, own - .09, own + .09), colour)
    cover[wrong] = 1
    colour = np.where(wrong[..., None], im, colour)
    return cover, colour.astype(np.float32), below.astype(np.float32)


def over(colour, cover, below):
    return colour * cover[..., None] + below * (1 - cover[..., None])


def cells(m):
    """Cells with anything in them, as rows of hexadecimal digits, first cell in the highest bit."""
    rows, columns = BH // CELL, BW // CELL
    any_ = m.reshape(rows, CELL, columns, CELL).any((1, 3))
    return [''.join('%x' % int(''.join('1' if v else '0' for v in row[i:i + 4]), 2) for i in range(0, columns, 4)) for row in any_]


def cut(im):
    m = masks(im)
    sky, solid, front, zone = m['sky'], m['solid'], m['front'], m['zone']
    lum = im @ np.float32((.0722, .7152, .2126))
    away = lambda k: cv2.distanceTransform((~k).astype(np.uint8), cv2.DIST_L2, 5)
    half = lambda k: cv2.resize(k.astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST) > 0
    before = grow(solid | front, 4)

    # Back. Sky colours everywhere, to take them out of the edges. What is hidden is what is nearest: wood or sky.
    air = spread(im, shrink(sky, 3).astype(np.float32))
    behind = ~sky & ~solid & ~front
    to_wood, to_sky = away(without_small(behind, 400)), away(without_small(sky, 400))
    wood = behind | (~sky & (to_wood < to_sky + 6))
    clean = behind & ~before & ~grow(sky, 2)
    leafy = cv2.blur((2 * im[..., 1] - im[..., 0] - im[..., 2]) / (im.sum(2) + .06), (9, 9)) > .07
    band = half(wood & (to_wood < UNDER_BACK * K)) | half(wood & grow(sky, 3))
    filled = complete(im, clean, band & ~half(sky), np.zeros((H, W), np.uint8), ~leafy)
    # At the edge to the sky the painting itself is better than any patch.
    rim = grow(sky, 4) & behind & ~before
    guide = np.where((clean | rim | (sky & ~before))[..., None], im, np.where((sky | ~wood)[..., None], air, filled)).astype(np.float32)
    back_cover, back, _ = matte(guide, wood, air, before, np.ones_like(wood))
    back = np.where(grow(wood, 4)[..., None], back, filled)
    scene = over(back, back_cover, air)

    # Middle, completed under the plants.
    hidden = grow(front, 4)
    clean = solid & ~hidden & shrink(solid, 2)
    band = half(solid & (away(~front) < UNDER_MIDDLE * K))
    letters = grow((lum < .45) & np.isin(zone, (7, 8)), 5)
    pit = grow((lum < .1) & np.isin(zone, (1, 2, 3)), 2)
    steel = strokes(plan['steel'] + [[5, p] for p in plan['rail']], 1) > .5
    filled = complete(im, clean, band, zone[K // 2::K, K // 2::K], letters | steel | pit)
    # Under grass and leaves there is shade, and a green one: bare gravel would flash at each move.
    shade = np.isin(zone, (1, 2, 3)) * .8 + np.isin(zone, (5, 6, 7, 8)) * .35
    shade = cv2.GaussianBlur((shade * front).astype(np.float32), (0, 0), 1.5)[..., None]
    soft = lambda a, w: cv2.blur(a * w[..., None], (61, 61)) / np.maximum(cv2.blur(w, (61, 61)), 1e-3)[..., None]
    plants, bed = soft(im, front.astype(np.float32)), soft(filled, solid.astype(np.float32))
    filled = filled * (1 + shade * (np.clip(plants * .66 / np.maximum(bed, .05), .3, 1.1) - 1))
    filled = np.maximum(filled, plants * .36 * np.minimum(shade, .8) / .8)
    guide = np.where(~hidden[..., None], im, np.where(solid[..., None], filled, scene)).astype(np.float32)
    middle_cover, middle, below = matte(guide, solid, scene, hidden, grow(back_cover < .5, 3))
    whole = (back_cover > .97)[..., None]
    back = np.where(whole, below, back)
    middle = np.where(grow(solid, 4)[..., None], middle, filled)
    scene = over(middle, middle_cover, np.where(whole, below, scene))

    # Front, its colours spread beyond the edges.
    front_cover, near, below = matte(im, front, scene, None, grow((back_cover < .5) & (middle_cover < .5), 3))
    near = np.where(grow(front, 4)[..., None], near, spread(near, (front_cover > .8).astype(np.float32)))
    on, off = (middle_cover > .97)[..., None], ((middle_cover < .03) & (back_cover > .97))[..., None]
    middle, back = np.where(on, below, middle), np.where(off, below, back)
    scene = over(near, front_cover, np.where(on | off, below, scene))
    return dict(back=(back, back_cover), middle=(middle, middle_cover), front=(near, front_cover), rest=scene)


def save(plates):
    OUT.mkdir(parents=True, exist_ok=True)
    byte = lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8)
    for name in ('back', 'middle', 'front'):
        cv2.imwrite(str(OUT / f'{name}.webp'), byte(plates[name][0]), [cv2.IMWRITE_WEBP_QUALITY, 95])
    cover = byte(np.dstack([plates[k][1] for k in ('front', 'middle', 'back')]))
    cover[cover < 3] = 0
    cover[cover > 252] = 255
    cv2.imwrite(str(OUT / 'cover.webp'), cover, [cv2.IMWRITE_WEBP_QUALITY, 101])
    reach = np.ones((2 * REACH + 1, 2 * REACH + 1), np.uint8)
    wide = {k: cv2.dilate(cover[..., i], reach) > 0 for i, k in ((0, 'front'), (2, 'back'))}
    solid = cover[..., 1] == 255
    see = cells(~solid)
    full = '%x' % 15
    hidden = [''.join('%x' % (15 - int(c, 16)) for c in row) for row in see]
    table = dict(cell=CELL, columns=BW // CELL, rows=BH // CELL, back=cells(wide['back']), middle=cells(cover[..., 1] > 0),
                 front=cells(wide['front']), hidden=hidden)
    (OUT / 'cells.json').write_text(json.dumps(table, separators=(',', ':')))


if __name__ == '__main__':
    source = next(p for p in (CACHE / 'restored.png', CACHE / 'first.png') if p.exists())
    painting = cv2.imread(str(source)).astype(np.float32) / 255
    plates = cut(painting)
    save(plates)
    error = np.abs(plates['rest'] - painting).max(2)
    print(f'{source.name}: at rest mean error {error.mean() * 255:.2f}, over 16 levels {100 * (error > 16 / 255).mean():.2f} %')
    for name in ('back.webp', 'middle.webp', 'front.webp', 'cover.webp', 'cells.json'):
        print(f'{name} {(OUT / name).stat().st_size / 1e6:.2f} MB')
