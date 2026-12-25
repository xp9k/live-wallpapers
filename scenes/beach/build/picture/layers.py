"""Photographic layers of the 2.5D version, cut from the reference photo: the palm without its sky,
a mask for each frond that moves on its own, and the sand without the light of that evening.
python build/picture/layers.py in scenes/beach. Coordinates are pixels of the 2720 x 1530 photo."""
from pathlib import Path
import cv2
import numpy as np

HOME = Path(__file__).resolve().parents[2]
OUT = HOME / 'src/assets/picture'
photo = cv2.imread(str(HOME / '531ccde5-840a-4b81-b9f5-f5b3c219026f.webp')).astype(np.float32)
H, W = photo.shape[:2]
LEFT, BOTTOM = 1760, 1216  # the cut-out: from here to the right edge, from the top to the foot
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(image, size):
    return cv2.GaussianBlur(image, (0, 0), size)


def fill(image, known, size):
    """Blurs only what is known into the rest."""
    weight = blur(known, size) + 1e-6
    return blur(image * (known if image.ndim == 2 else known[..., None]), size) / (weight if image.ndim == 2 else weight[..., None])


def save(name, image, quality):
    path = OUT / (name + '.webp')
    cv2.imwrite(str(path), np.round(np.clip(image, 0, 255)).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(path.name, image.shape[1::-1], path.stat().st_size // 1024, 'KiB')


# Left and right edge of the trunk, from under the hanging frond to the roots.
bark = np.array([
    [532, 2300, 2352], [613, 2310, 2358], [681, 2322, 2370], [718, 2335, 2382], [748, 2343, 2393], [778, 2352, 2402],
    [818, 2363, 2419], [848, 2373, 2431], [898, 2389, 2450], [938, 2401, 2464], [988, 2414, 2482], [1018, 2422, 2493],
    [1058, 2430, 2512], [1078, 2432, 2521], [1108, 2434, 2543], [1138, 2435, 2562], [1178, 2443, 2579], [1216, 2440, 2590]], np.float32)
rows = np.arange(H)
wood = smooth(-1.2, 1.2, np.minimum(xx - np.interp(rows, bark[:, 0], bark[:, 1])[:, None], np.interp(rows, bark[:, 0], bark[:, 2])[:, None] - xx)) * (yy > 532)

# Midribs of the fronds, from the crown to the tip.
guides = [
    [[2322, 478], [2212, 380], [2120, 323], [2031, 307], [1970, 341], [1939, 406]],
    [[2303, 465], [2247, 282], [2179, 194], [2133, 169], [2088, 202]],
    [[2316, 480], [2295, 268], [2327, 154], [2425, 37]],
    [[2314, 475], [2390, 287], [2473, 180], [2533, 154], [2590, 177]],
    [[2328, 498], [2455, 369], [2569, 295], [2650, 290], [2720, 328]],
    [[2320, 503], [2469, 418], [2552, 440], [2629, 496], [2670, 555]],
    [[2324, 535], [2400, 529], [2540, 548], [2657, 604], [2720, 679]],
    [[2310, 528], [2308, 681], [2310, 810], [2343, 912]],
    [[2309, 540], [2216, 540], [2112, 585], [2048, 647], [1994, 747], [1991, 846]],
    [[2316, 508], [2179, 463], [2102, 470], [2031, 507], [1985, 580]]]


def cover():
    """Share of the palm in every pixel. Leaves keep hardly any blue, the sky and the sea much of it."""
    b, g = photo[..., 0], photo[..., 1]
    light = .64 * b + .36 * g
    rough = np.where(yy < 521, smooth(150, 60, light), smooth(112, 60, light))
    rough[:, :LEFT] = 0
    known = 1 - (cv2.dilate((rough > .12).astype(np.uint8), np.ones((5, 5), np.uint8))).astype(np.float32)
    known[519:524] = 0
    sky, sea = known * (yy < 519), known * (yy > 524)
    behind = np.where((yy < 521)[..., None], fill(photo, sky, 34), fill(photo, sea, 14))
    ratio = light / np.maximum(1, .64 * behind[..., 0] + .36 * behind[..., 1])
    above = smooth(.93, .42, ratio)
    # The dark faces of the waves can look like leaves: stay inside the outline of the crown and
    # near a dark vein.
    inside = np.where(xx < 2210, (xx >= 1950) & (yy <= 868) & ~((yy > 625) & (xx > 2205 - .77 * (yy - 625))),
                      np.where(xx < 2430, ~((yy > 580) & (xx < 2250)) & ~((yy > 710) & (xx > 2412)) & ~((yy > 840) & (xx < 2280 + (yy - 840) * .6)),
                               yy <= 680 + .48 * (xx - 2430)))
    vein = cv2.erode(b, np.ones((5, 5), np.uint8))
    below = smooth(.86, .40, ratio) * smooth(46, 24, vein) * inside * (yy < 935)
    # The line of the horizon itself is neither: leaves cross it as they are above and below.
    line = np.abs(yy - 521) < 7
    leaf = np.where(yy < 521, above, below).astype(np.float32)
    seam = cv2.dilate(np.where(line, 0, leaf), np.ones((13, 1), np.uint8)) * smooth(125, 80, light)
    leaf = np.where(line, np.maximum(leaf, seam), leaf)
    leaf[:, :LEFT + 20] = 0
    return np.maximum(leaf, wood), behind


alpha, behind = cover()
# Colour of the leaf alone: the sky that shines through thin tips is taken out, then the colour
# goes on past the edge, so that no filter finds a bright rim.
own = (photo - (1 - alpha[..., None]) * behind) / np.maximum(alpha, .05)[..., None]
# Before the dark sea the colour of the photo is closer than any difference of two dark ones.
own = np.where((yy < 521)[..., None], np.maximum(own, .6 * photo * alpha[..., None]), photo * np.array([.8, 1, 1.05], np.float32))
sure = smooth(.35, .8, alpha)
colour = np.clip(own, 0, 255) * sure[..., None]
weight = sure.copy()
for size in (1.2, 2.5, 6, 20, 60):
    near = fill(np.clip(own, 0, 255), sure, size)
    share = np.clip(blur(sure, size) * 8, 0, 1) * (1 - weight)
    colour += near * share[..., None]
    weight += share
alpha *= smooth(1214, 1198, yy)
save('palm', colour[:BOTTOM, LEFT:], 90)

# R: cover, in the first part. Below it the masks at a quarter of the size, four in a row: ten
# fronds, the still heart of the crown with the trunk, the wood.
def distance(line):
    d = np.full((H, W), 1e9, np.float32)
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        t = np.clip(((xx - ax) * (bx - ax) + (yy - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1)
        d = np.minimum(d, np.hypot(xx - ax - t * (bx - ax), yy - ay - t * (by - ay)))
    return d


far = np.stack([distance(line) for line in guides])
reach = np.hypot(xx - 2318, yy - 505)
nearest = np.sort(far, 0)
masks = []
for d in far:
    other = np.where(d <= nearest[0], nearest[1], nearest[0])
    # Neighbours share a seam: when one moves away the other still covers the gap.
    masks.append(smooth(-34, -14, other - d) * smooth(60, 130, reach))
# What hangs behind the trunk ends before its edge, or a line of bark would swing with the leaves.
masks = [m * np.where(yy > 580, 1 - cv2.dilate(wood.astype(np.float32), np.ones((1, 25), np.uint8)), 1) for m in masks]
masks.append(np.maximum(smooth(330, 210, reach), smooth(0, 1, wood * (yy > 600))))
masks.append(blur(wood.astype(np.float32), 2))
small = [cv2.resize(m.astype(np.float32)[:BOTTOM, LEFT:], ((W - LEFT) // 4, BOTTOM // 4), interpolation=cv2.INTER_AREA) for m in masks]
sheet = np.vstack([alpha[:BOTTOM, LEFT:], *[np.hstack(small[i:i + 4]) for i in (0, 4, 8)]]) * 255
save('palm-cover', sheet, 88)

# The sand as it reflects, not as it was lit: every part is measured against its surroundings.
# Above the first row of the picture the wet sand carries the evening sky: that part is not used.
top = 1196
linear = (photo[top - 80:] / 255) ** 2.2
y, x = yy[top - 80:], xx[top - 80:]
tone = linear.mean(-1)
dark = blur((tone < .13).astype(np.float32), 5)
roots = np.clip(dark * 3 - .5, 0, 1) * (x > 2250) * (y < 1345)
roots = np.maximum(roots, cv2.dilate(wood[top - 80:], np.ones((9, 25), np.uint8)))
sand = linear / fill(linear, 1 - roots.astype(np.float32), 90)
# Most of its colour was the colour of that light.
sand = sand.mean(-1, keepdims=True) * .55 + sand * .45
# The first rows melt into plain sand, the roots do not.
share = np.maximum(smooth(1200, 1262, y), roots * smooth(1195, 1200, y))[..., None]
sand = (1 + (sand - 1) * share)[80:]
save('sand', 255 * np.clip(sand * .42, 0, 1) ** (1 / 2.2), 84)
