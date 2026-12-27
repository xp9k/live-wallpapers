"""Finds the painted leaves, blades and flowers that move one by one.

    python build/picture/leaves.py

Reads the plates of cut.py and the masks of sway.py in src/assets/picture. A leaf is a
flat dab with a clear edge: the picture is cut at many levels of light, and of all pieces the ones
that look most like a leaf stay. Nothing is redrawn: every leaf is its own piece of the painting, cut
out along its painted edge, so at rest it cannot be told from the plate.
Tall blades and foxtail grass are added on the grass, rooted in it and in its own colours.
Writes leaves.webp (which leaf a pixel of the 4K painting belongs to: red + 256 green, 0 is none; blue
is 255 on the leaf and tells on the soft rim around it, which only the shade covers, the way out: 28
to 224 for eighths of a turn, 224 to the right, 56 down)
and leaves.bin: three numbers of rows (leaves of the back and of the front plate, blades), then the
rows, see describe() and blades().
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from sway import WOOD

ROOT = Path(__file__).resolve().parents[2]
ASSETS, CACHE = ROOT / 'src/assets/picture', ROOT / '.cache/picture'
W, H, K = 3840, 2160, 3
LEVELS = range(20, 240, 5)
SMALL, LARGE, SPAN = 60, 4200, 170   # area and extent of a leaf, pixels of 4K
# The forest that shines through the fork of the right tree: light pieces with clear edges, but no leaves.
FORK = [(1211, 192), (1243, 192), (1243, 262), (1220, 262)]


def read(path, flags=cv2.IMREAD_COLOR):
    image = cv2.imread(str(path), flags)
    if image is None:
        raise SystemExit(f'{path} is missing, run cut.py first')
    return image


def channels(image):
    """The painting without its last grain, as light and as yellowness."""
    b, g, r = cv2.split(cv2.bilateralFilter(image, 7, 18, 3).astype(np.float32))
    return .114 * b + .587 * g + .299 * r, np.clip(.5 * (r + g) - .6 * b + 60, 0, 255), (b, g, r)


def shape(mask):
    """Area, solidity, length and width of a piece, or None."""
    lines, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    line = max(lines, key=len)
    area = cv2.contourArea(line)
    if len(line) < 12 or area < SMALL * .75:
        return None
    _, sides, _ = cv2.minAreaRect(line)
    return line[:, 0], area, area / max(cv2.contourArea(cv2.convexHull(line)), 1), max(sides) + 1, min(sides) + 1


def pieces(planes, region, edge):
    """Every piece of the picture that could be a leaf: (score, x, y, mask)."""
    cross = np.ones((3, 3), np.uint8)
    found = []
    for plane, level, sign in ((p, l, s) for p in planes for l in LEVELS for s in (1, -1)):
        above = ((plane * sign > level * sign) & region).astype(np.uint8)
        # Touching leaves come apart when the piece is made one pixel thinner first.
        for thin in (0, 1):
            _, labels, stats, _ = cv2.connectedComponentsWithStats(cv2.erode(above, cross) if thin else above, connectivity=4)
            x, y, w, h, area = stats.T
            good = (area >= SMALL * (.45 if thin else 1)) & (area <= LARGE) & (w <= SPAN) & (h <= SPAN) & (area > .13 * w * h)
            good &= (x > 3) & (y > 3) & (x + w < W - 3) & (y + h < H - 3)
            for i in np.flatnonzero(good):
                if not i:
                    continue
                box = (slice(y[i] - 1, y[i] + h[i] + 1), slice(x[i] - 1, x[i] + w[i] + 1))
                mask = (labels[box] == i).astype(np.uint8)
                if thin:
                    mask = cv2.dilate(mask, cross) & above[box]
                known = shape(mask)
                if not known:
                    continue
                line, area_, solid, long, wide = known
                slim = long / wide
                if not (solid > .8 and slim < 5.5 or slim > 3 and solid > .5):
                    continue
                # Large pieces are masses of paint, unless their form is quite clear.
                if area_ > 1300 and solid < .87 and slim < 4:
                    continue
                sharp = edge[line[:, 1] + box[0].start, line[:, 0] + box[1].start]
                if sharp.mean() < 5:
                    continue
                # The whole outline has to be clear, not only a part of it.
                score = (np.minimum(sharp, 26).mean() + 6) * (solid if slim < 4 else .85) * min(1, area_ / 190) ** .3
                found.append((score, box[1].start - 2, box[0].start - 2, cv2.copyMakeBorder(mask, 2, 2, 2, 2, cv2.BORDER_CONSTANT)))
    return found


def choose(found, taken):
    """The best pieces that do not cover each other. taken: numbers of the leaves, filled here."""
    kept = []
    for score, x, y, mask in sorted(found, key=lambda one: -one[0]):
        box, inside = taken[y:y + mask.shape[0], x:x + mask.shape[1]], mask > 0
        if (box[inside] > 0).mean() > .06:
            continue
        # The edge becomes a drawn line.
        own = (cv2.GaussianBlur(inside.astype(np.float32), (0, 0), 1.3) > .5) & (box == 0)
        kept.append((x, y, own))
        box[own] = len(kept)
    return kept


def gap(x, y, own, light, leafy):
    """Whether a piece is no leaf but a twig or the dark between blades and leaves: green, lighter paint is all around it."""
    inside = np.pad(own, 6).astype(np.uint8)
    box = (slice(max(y - 6, 0), y + own.shape[0] + 6), slice(max(x - 6, 0), x + own.shape[1] + 6))
    inside = inside[-min(y - 6, 0):, -min(x - 6, 0):][:light[box].shape[0], :light[box].shape[1]]
    ring = (cv2.dilate(inside, np.ones((9, 9), np.uint8)) > 0) & (cv2.dilate(inside, np.ones((3, 3), np.uint8)) == 0)
    return ring.any() and leafy[box][ring].mean() > .6 and light[box][inside > 0].mean() < light[box][ring].mean() - 3


def bark(x, y, own, seen, light):
    """Whether a piece beside wood is wood itself, or the bluish distance between two branches."""
    pad = 7
    box = (slice(max(y - pad, 0), y + own.shape[0] + pad), slice(max(x - pad, 0), x + own.shape[1] + pad))
    inside = np.pad(own, pad).astype(np.uint8)[-min(y - pad, 0):, -min(x - pad, 0):][:light[box].shape[0], :light[box].shape[1]]
    ring = (cv2.dilate(inside, np.ones((11, 11), np.uint8)) > 0) & (cv2.dilate(inside, np.ones((5, 5), np.uint8)) == 0)
    b, g, r = cv2.split(seen[box].astype(np.float32))
    if not ring.any() or ((g < r + 6) & (light[box] < 120))[ring].mean() < .17:
        return False
    b, g, r = (c[inside > 0].mean() for c in (b, g, r))
    return g - r < 11 and .114 * b + .587 * g + .299 * r < 125 or g - b < 15


def rims(kept, taken, region):
    """Every leaf with the soft rim that the brush has left around it, as far as nobody else owns it."""
    wide = []
    for n, (x, y, own) in enumerate(kept, 1):
        box = (slice(y, y + own.shape[0]), slice(x, x + own.shape[1]))
        more = own | (cv2.GaussianBlur(own.astype(np.float32), (0, 0), 1.3) > .12) & (taken[box] == 0) & region[box]
        taken[box][more] = n
        wide.append(more)
    return wide


def main():
    front, back, cover = (read(ASSETS / f'{name}.webp') for name in ('front', 'back', 'cover'))
    over, behind = cover[..., 0] > 200, (cover[..., 2] > 200) & (cover[..., 1] < 60) & (cover[..., 0] < 60)
    # Only the branch in front of the conifers carries individual leaves.
    x, y, w, h = WOOD
    behind[y*K:(y+h)*K, x*K:(x+w)*K] &= read(ASSETS / 'conifers.webp')[h*K:, :, 2] > 200
    # What is seen of the two moving plates. Rigid places have no softness: nothing moves there.
    soft = cv2.resize(read(ASSETS / 'sway.webp'), (W, H), interpolation=cv2.INTER_LINEAR)
    seen = np.where(over[..., None], front, back)
    light, yellow, (b, g, r) = channels(seen)
    edge = np.hypot(cv2.Sobel(light, cv2.CV_32F, 1, 0), cv2.Sobel(light, cv2.CV_32F, 0, 1)) / 4
    leafy = (g > b + 5) & (g > r - 16)
    flower = over & ((r > 165) & (g > 120) & (b < .72 * r) & (g < r) | (np.minimum(np.minimum(r, g), b) > 172))
    # Not the holes of the handrail, not the sky between the leaves, not the dark branches.
    leafy[1125:1290, 1320:1980] = False
    leafy &= over | (b < 165) & (g > r - 2)
    leafy &= ~(~over & (light < 62) & (g < r + 9))
    fork = cv2.fillPoly(np.zeros((H, W), np.uint8), [np.int32(np.float32(FORK) * K)], 1) > 0
    leafy &= over | ~fork
    leafy = cv2.GaussianBlur((leafy | flower).astype(np.float32), (0, 0), 1.2) > .5
    numbers, body = np.zeros((H, W), np.uint16), np.zeros((H, W), np.uint8)
    data = []
    # On the far hills a dab is a whole tree, that does not flap.
    for layer, region in ((0, behind & (soft[..., 2] > 50)), (1, over & (soft[..., 1] > 12))):
        taken = np.zeros((H, W), np.uint16)
        kept = choose(pieces((light, yellow), region & leafy, edge), taken)
        # Twigs and the dark between the leaves stay where they are.
        kept = [one for one in kept if not gap(*one, light, leafy) and (layer or not bark(*one, seen, light))]
        taken[:] = 0
        for n, (x, y, own) in enumerate(kept, 1):
            taken[y:y + own.shape[0], x:x + own.shape[1]][own] = n
        sky = (cover[..., 2] < 60) & (cover[..., 1] < 60) & (cover[..., 0] < 60)
        for (x, y, own), wide in zip(kept, rims(kept, taken, region)):
            row = describe(x, y, own, wide, layer, light, seen, sky, flower, region)
            if row is not None:
                data.append((row, x, y, own, wide))
        print('front' if layer else 'back', len(kept))
    # Any share of the list from its start is an even choice of leaves. Within a share light leaves
    # are drawn over dark ones.
    order = np.random.default_rng(7).permutation(len(data))
    share = np.empty(len(data), int)
    share[order] = np.arange(len(data)) * 8 // len(data)
    data = sorted((d for d in zip(share, data)), key=lambda d: (d[1][0][0], d[0], d[1][0][-1]))
    rows = []
    for n, (_, (row, x, y, own, wide)) in enumerate(data, 1):
        numbers[y:y + own.shape[0], x:x + own.shape[1]][wide] = n
        near = cv2.GaussianBlur(np.pad(own.astype(np.float32), 8), (0, 0), 1.6)
        way = np.arctan2(-cv2.Sobel(near, cv2.CV_32F, 0, 1), -cv2.Sobel(near, cv2.CV_32F, 1, 0))[8:-8, 8:-8]
        body[y:y + own.shape[0], x:x + own.shape[1]][wide] = np.where(own, 255, (np.round(way / (np.pi / 4)) + 7) % 8 * 28 + 28)[wide]
        rows.append(row[1:-1])
    counts = [sum(1 for _, d in data if d[0][0] == layer) for layer in (0, 1)]
    picture = np.dstack([body, numbers >> 8, numbers & 255]).astype(np.uint8)
    cv2.imwrite(str(ASSETS / 'leaves.webp'), picture, [cv2.IMWRITE_WEBP_QUALITY, 101])
    table, grass = np.round(np.float32(rows)).astype(np.int16), blades(seen, light, over, flower)
    (ASSETS / 'leaves.bin').write_bytes(np.int16([*counts, len(grass)]).tobytes() + table.tobytes() + grass.tobytes())
    print('leaves', counts, 'blades', len(grass), [(ASSETS / f).stat().st_size // 1024 for f in ('leaves.webp', 'leaves.bin')], 'KiB')


def blades(seen, light, over, flower):
    """row: root x y (eighths of a 4K pixel), length and half width (the same), lean and curl
    (thousandths of a radian, to the right), kind (0 blade, 1 foxtail), x y of the place that has the
    colour of its tip."""
    dice = np.random.default_rng(21)
    b, g, r = cv2.split(cv2.GaussianBlur(seen, (0, 0), 6).astype(np.float32))
    petals = cv2.dilate(flower.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    green = over & (g > r + 6) & (g > b + 22) & (g > 46) & ~petals
    # Nothing grows out of hanging ivy.
    for points in ([(825, 545), (1000, 545), (960, 690), (825, 690)], [(560, 460), (610, 460), (610, 600), (560, 600)]):
        cv2.fillPoly(thick_off := np.zeros((H, W), np.uint8), [np.int32(np.float32(points) * K)], 1)
        green &= thick_off == 0
    thick = cv2.blur(green.astype(np.float32), (61, 61))
    calm = cv2.blur(light, (5, 5))
    rows = []

    def one(x, y, tall, lean, curl, kind):
        """A blade in the colours of the grass around it. Its foot stands in the grass as well, or it would have no colour."""
        if not 0 <= x < W or not green[int(y), int(x)]:
            return
        x0, x1, y0, y1 = int(x - 26), int(x + 27), int(y - min(tall, 120) * .8), int(y + 8)
        inside = green[max(y0, 0):y1, max(x0, 0):x1]
        if inside.sum() < 200:
            return
        # Flowers stay in sight.
        s = np.linspace(.25, 1, 12)
        turn = lean + (curl + .5) * s / 2
        if petals[np.clip(y - tall * s * np.cos(turn), 0, H - 1).astype(int), np.clip(x + tall * s * np.sin(turn), 0, W - 1).astype(int)].any():
            return
        ys, xs = np.nonzero(inside)
        rank = np.argsort(calm[max(y0, 0):y1, max(x0, 0):x1][inside], kind='stable')
        tip = rank[int(len(rank) * (.86 if kind == 0 else .93))]
        rows.append((y, x, tall, max(.026 * tall if kind == 0 else .011 * tall, 1.6), lean, curl, kind, xs[tip] + max(x0, 0), ys[tip] + max(y0, 0)))

    # Tufts: blades that fan out from one root.
    for _ in range(4200):
        x, y = dice.uniform(30, W - 30), H - 6 - (H - 1330) * dice.random() ** .8
        if thick[int(y), int(x)] < .62 or not green[int(y), int(x)]:
            continue
        metre = (y / K - 397) / 2.1 * K     # pixels of 4K for a metre there
        tall = metre * dice.uniform(.2, .42)
        if dice.random() > .25:
            continue
        for _ in range(dice.integers(3, 8)):
            lean = dice.normal(0, .3)
            one(x + dice.normal(0, .035 * metre), min(y + dice.normal(0, .02 * metre), H - 5), tall * dice.uniform(.6, 1.15), lean, lean * .9 + dice.normal(0, .35), 0)
        if dice.random() < .16:
            for _ in range(dice.integers(1, 4)):
                lean = dice.normal(.04, .13)
                one(x + dice.normal(0, .05 * metre), y, metre * dice.uniform(.34, .5), lean, .8 + dice.normal(0, .15), 1)
    share = np.arange(len(rows)) * 8 // len(rows)
    order = dice.permutation(len(rows))
    rows = [rows[i] for i in sorted(order, key=lambda i: (share[np.flatnonzero(order == i)[0]], rows[i][0]))]
    return np.round(np.float32([(x * 8, y * 8, tall * 8, wide * 8, lean * 1000, curl * 1000, kind, tx * 8, ty * 8)
                                for y, x, tall, wide, lean, curl, kind, tx, ty in rows])).astype(np.int16)


def outline(along, across):
    """The narrowest strip of five rows around the points, along it 0..1 and across it -1..1: half
    widths in eighths, three bits for each row."""
    t, need = np.clip(along, 0, 1) * 4, np.abs(across)
    first = np.minimum(t.astype(int), 3)
    f = t - first
    wide = np.ones(5)
    for i in (0, 4, 1, 3, 2, 0, 4, 1, 3):
        least = .02
        for part, weight, other in ((first == i, 1 - f, i + 1), (first == i - 1, f, i - 1)):
            part = part & (weight > .02)
            if part.any():
                least = max(least, ((need[part] - wide[other] * (1 - weight[part])) / weight[part]).max())
        wide[i] = min(wide[i], least)
    return int(sum(int(np.clip(np.ceil(w * 8 - .01) - 1, 0, 7)) << 3 * i for i, w in enumerate(wide)))


def describe(x, y, own, wide_own, layer, light, seen, sky, flower, region):
    """row: stem x y, way to the tip x y, half width, outline(), x y of a place with the tone of
    the shade under it (all in eighths of a 4K pixel), kind (0 leaf, 1 blade, 2 flower), share of its
    freedom in hundredths. Before it stands the layer and after it the light, for the order."""
    ys, xs = np.nonzero(own)
    if len(xs) < SMALL * .7:
        return None
    points = np.float32([xs + x, ys + y]).T
    middle = points.mean(0)
    values, ways = np.linalg.eigh(np.cov((points - middle).T))
    way = ways[:, 1]
    along, across = (points - middle) @ way, (points - middle) @ np.float32([-way[1], way[0]])
    low, high = along.min(), along.max()
    long, wide = high - low + 1, across.max() - across.min() + 1
    is_flower = flower[ys + y, xs + x].mean() > .5
    kind = 2 if is_flower else 1 if long / wide > 3.4 and layer else 0
    if kind == 1:
        # A blade grows upwards.
        turn = way[1] > 0
    else:
        # The tip of a leaf is its narrower end, and leaves hang.
        ends = [np.ptp(across[(along - low) / long < .3]) if (along - low < .3 * long).any() else 0,
                np.ptp(across[(high - along) / long < .3]) if (high - along < .3 * long).any() else 0]
        turn = (ends[0] - ends[1]) / wide + .55 * way[1] < 0
    if turn:
        way, along, across, low, high = -way, -along, -across, -high, -low
    stem = middle + way * low
    if kind == 2:
        # A flower nods on its stalk.
        reach = 2.2 * max(long, wide) + 12
        way, stem = np.float32([0, -1]), middle + np.float32([0, reach])
        along, across = -(points[:, 1] - middle[1]), points[:, 0] - middle[0]
        low, high = -reach, along.max()
    # The shade that appears when the leaf moves away: the darker neighbours around it.
    pad = 7
    y0, y1, x0, x1 = max(0, y - pad), min(H, y + own.shape[0] + pad), max(0, x - pad), min(W, x + own.shape[1] + pad)
    grown = np.zeros((y1 - y0, x1 - x0), np.uint8)
    grown[y - y0:y - y0 + own.shape[0], x - x0:x - x0 + own.shape[1]] = own
    ring = (cv2.dilate(grown, np.ones((11, 11), np.uint8)) > 0) & (cv2.dilate(grown, np.ones((5, 5), np.uint8)) == 0)
    open_ = sky[y0:y1, x0:x1][ring].mean() if ring.any() else 1
    ring_all = max(ring.sum(), 1)
    ring &= region[y0:y1, x0:x1]
    # A leaf that is cut off by the edge of its plate moves less.
    free = 1. if ring.sum() > .75 * ring_all else .5
    if ring.sum() < 12:
        under, free = middle, .3
    else:
        ry, rx = np.nonzero(ring)
        tone = light[y0:y1, x0:x1][ring]
        goal = np.percentile(tone, 38)
        near = np.abs(tone - goal) + .15 * np.hypot(rx + x0 - middle[0], ry + y0 - middle[1])
        at = near.argmin()
        under = (rx[at] + x0, ry[at] + y0)
    # Against the sky the plate below still shows the leaf: it may only tremble.
    if open_ > .2:
        free = .35
    # The strip holds the soft rim as well and is centred on the leaf.
    ys, xs = np.nonzero(wide_own)
    side, rim = np.float32([-way[1], way[0]]), np.float32([xs + x, ys + y]).T - stem
    along, across = rim @ way, rim @ side
    start, end = min(along.min(), 0) - .5, along.max() + .5
    centre, half = (across.max() + across.min()) / 2, (across.max() - across.min()) / 2 + .5
    form = outline((along - start) / (end - start), (across - centre) / half)
    stem, way = (stem + way * start + side * centre) * 8, way * (end - start) * 8
    return (layer, *stem, *way, half * 8, form, *(np.float32(under) * 8), kind, free * 100, float(light[ys + y, xs + x].mean()))


if __name__ == '__main__':
    sys.exit(main())
