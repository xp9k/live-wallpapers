"""What the light has to know about the painting: plan.webp, lit.webp and heads.webp of src/assets/picture.

    python build/picture/light.py

plan.webp, 3840 x 2160, lossless: red: plane of the middle plate (numbers of plates.frag times 16), green:
share of the sun in its painted colours, so that the painted cast shadows can be taken away and the shadows
of the hour laid in their place.
lit.webp, 1280 x 2160, grey, three pictures one below the other: how far away a place is (0 near, 1 horizon),
the rim of the crowns against the sky, and the rim of the leaves in front.
heads.webp, 2160 x 966, lossless grey: the bright heads of the rails as they are painted, for the glints of a
low sun. It is the part of the painting from 0,398 to 720,720.
Reads painting.png and ruins-cover.png of ruins.py and the plates of cut.py. Places are pixels of the painting.
"""
import sys
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ASSETS = ROOT / 'src/assets/picture'
W, H, BIG = 1280, 720, 3
BAND_WIDE = 7       # how far an outline may move to the painted edge, pixels of the plates
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)

# Edges of the platform from its far end to the viewer: of its top, of the kerb, of the shadow below it, of the ground.
TOP = [(418, 420), (480, 443), (500, 452), (565, 475), (580, 480), (597, 485), (620, 494), (648, 505), (680, 517),
       (718, 532), (760, 546), (810, 563), (840, 575), (900, 597), (938, 610), (960, 619), (1000, 634), (1022, 643),
       (1060, 657), (1100, 670), (1130, 683), (1160, 690), (1200, 705), (1236, 721)]
KERB = [(417, 425), (500, 459), (565, 486), (580, 490), (620, 508), (650, 520), (680, 532), (715, 548), (760, 565),
        (810, 588), (840, 600), (900, 622), (940, 642), (1000, 666), (1030, 677), (1060, 690), (1090, 703), (1132, 721)]
BAND = [(418, 429), (500, 464), (563, 491), (600, 507), (620, 517), (650, 530), (700, 550), (750, 575), (800, 598),
        (840, 615), (900, 642), (930, 655), (1000, 687), (1040, 704), (1078, 721)]
FOOT = [(408, 445), (455, 475), (500, 505), (550, 550), (600, 590), (650, 620), (720, 650), (790, 690), (850, 721)]

# Planes: number, share of the sun in the painted colour, outline. Later ones lie over earlier ones.
PLANES = [
    (2, 1, [(296, 399), (332, 399), (408, 440), *FOOT, (0, 721), (0, 500), (90, 470), (180, 440), (240, 415)]),   # ground
    (3, .66, [(404, 447), *TOP, (850, 721), *FOOT[::-1]]),                                 # wall of the platform
    (1, 1, [*TOP, (1281, 721), (1281, 460), (1000, 460), (950, 440), (660, 440), (600, 415), (500, 415), (419, 419)]),
    (4, .75, [(171, 340), (274, 340), (274, 466), (171, 466)]),                            # railcar
    (5, .28, [(273, 340), (292, 370), (292, 442), (270, 466)]),
    (15, 1, [(1005, 280), (1122, 275), (1122, 520), (1112, 520), (1112, 415), (1018, 415), (1018, 476), (1005, 476)]),   # board
    (10, .3, [(674, 374), (764, 374), (764, 445), (674, 445)]),                            # side wall of the shelter
    (9, .3, [(758, 312), (822, 294), (945, 268), (950, 474), (846, 474), (846, 452), (758, 440)]),   # back wall
    (9, 0, [(764, 384), (800, 430), (764, 430)]),                                          # shade on its planks
    (11, .04, [(740, 435), (764.5, 438), (764.5, 455.5), (750, 455.5), (742, 454.5), (740, 453)]),   # hollow below the bench
    (11, .04, [(768, 439), (819.7, 443), (819.7, 470), (817.5, 470), (817, 459), (795, 457.5), (772, 458.5), (768, 458.5)]),
    (11, .04, [(514, 240), (660, 128), (872, 188), (1092, 165), (1092, 176), (1030, 196), (1000, 200), (946, 222), (848, 262),
               (830, 262), (668, 292), (560, 262)]),                                       # below the roof, with its beams
    (8, .1, [(756.5, 268), (768, 266), (768, 428), (755.5, 428)]),                         # posts at the back
    (8, .1, [(737, 273), (745, 271.5), (757, 288), (757, 300)]), (8, .1, [(767, 282), (777, 265), (784, 256), (789, 261), (768.5, 296)]),
    (9, .1, [(944, 200), (950, 200), (950, 476), (945, 476)]), (8, .1, [(950, 200), (962, 200), (962, 476), (950, 476)]),
    (14, .12, [(734.5, 430), (740, 427), (766, 426.5), (819.7, 429), (819.7, 442.5), (768, 439), (736.5, 434.5)]),   # bench
    (14, .12, [(738, 434), (740, 434), (740, 453.5), (738, 453.5)]), (14, .12, [(764.5, 437), (768, 437.5), (768, 459), (764.5, 459)]),
    (14, .12, [(798, 443), (800, 443), (800, 457.5), (798, 457.5)]),
    (9, .3, [(764.5, 408), (769, 405.5), (787, 403.3), (790.5, 405.5), (791.7, 409.5), (790, 412.5), (791, 421), (791, 430),
             (788.5, 435), (780, 435.7), (770, 434), (766.5, 429), (766, 414.5), (764.5, 411)]),     # backpack
    (7, .3, [(622, 262), (631, 263.5), (643.5, 275.5), (655, 291), (658, 294), (658, 306), (640.5, 287), (624, 267)]),
    (7, .3, [(676, 295), (690, 280.5), (700.5, 281), (676, 305.5)]),
    (6, .3, [(822, 210), (829, 209), (829.5, 199), (831, 199), (831, 260), (822, 260)]),   # top of the near one
    (7, .3, [(779, 204), (790, 199), (795, 201), (829.5, 243), (829.5, 262), (820, 252)]),
    (7, .3, [(849, 240), (883, 204), (894, 203), (877.5, 223.5), (859.5, 243), (849, 254)]),
    (7, .3, [(960, 238), (968, 226), (984, 203), (991, 192), (1000, 193), (999, 199), (981, 226), (962, 252), (958, 262)]),
    (7, .3, [(661.5, 268), (667, 268), (668, 278), (672, 284), (676, 284), (676, 446), (681, 455), (661.5, 455)]),   # posts in front, far
    (6, 1, [(652, 455), (653, 446), (656, 445), (656.5, 305), (659, 297), (659, 270), (661.5, 268), (661.5, 455)]),
    (7, .3, [(831, 198), (849.5, 198), (849.5, 473), (856, 475), (856.5, 487), (831, 488.5), (824, 489), (825, 484), (828, 474), (831, 473)]),   # and near
    (6, 1, [(811, 488), (812, 473), (820, 472), (820, 257), (829, 262), (831, 262), (831, 473), (828, 474), (825, 484), (824, 489)]),
    (12, .95, [(512, 230), (659, 108), (661, 108), (661, 134), (518, 247), (512, 247)]),   # board of the eave to the rails
    (13, .6, [(661, 108), (870, 176), (1092, 146), (1092, 169), (870, 194), (780, 171), (720, 151), (661, 134)]),
]
# Painted cast shadows on the platform, on its kerb and on the ground.
SHADE = [
    [(628, 446), (640, 456), (700, 469), (770, 488), (822, 486), (860, 478), (860, 440), (690, 440)],
    [(1056, 652), (1090, 650), (1130, 640), (1140, 622), (1190, 621), (1281, 604), (1281, 721), (1062, 721)],
]
# How far away things are. Hearts of the areas, their borders are found in the painting.
FAR = [
    (.92, [(300, 300), (301, 300), (301, 301)]),    # city, all of it by its own cover
    (.80, [(266, 306), (300, 312), (334, 322), (318, 326), (292, 330), (272, 322)]),     # blue mountain
    (.50, [(392, 304), (440, 286), (492, 292), (482, 318), (420, 340), (356, 372), (322, 352), (308, 340), (350, 326)]),
    (.42, [(296, 366), (330, 368), (326, 388), (298, 388)]),
    (.30, [(222, 284), (246, 296), (262, 330), (284, 350), (280, 385), (236, 345), (212, 325)]),      # conifers
    (.06, [(5, 130), (90, 110), (160, 170), (170, 230), (150, 300), (120, 360), (60, 400), (5, 430)]),
    (.13, [(150, 385), (190, 360), (196, 330), (215, 345), (232, 372), (225, 396), (160, 420)]),
    (.24, [(425, 372), (446, 402), (400, 408), (360, 402), (380, 380)]),
    (.11, [(530, 285), (512, 330), (480, 380), (470, 415), (640, 420), (640, 310), (560, 268)]),
    (.09, [(830, 90), (900, 120), (880, 150), (820, 130)]),
    (.09, [(870, 262), (920, 240), (930, 262), (872, 282)]), (.09, [(776, 272), (806, 268), (810, 292), (776, 298)]),
    (.07, [(985, 215), (1060, 190), (1140, 210), (1140, 270), (1050, 262), (990, 260)]),
    (.02, [(1175, 100), (1270, 60), (1270, 500), (1150, 440), (1190, 300)]),
    (.02, [(980, 30), (1100, 30), (1100, 100), (1000, 100)]),
]

# Heads of the rails: brightness of the glint, middle of the head from its far to its near end.
HEADS = [
    (1, [(315.8, 398.8), (319.2, 407.2), (322.9, 416.3), (327.9, 428.8), (331.6, 440), (347.7, 480), (363.7, 520), (379.8, 560), (395.9, 600), (421.1, 660), (437.5, 700), (445.5, 720)]),
    (1, [(334, 405.8), (336.6, 408), (340.8, 411.8), (346.7, 416.3), (351.7, 420.9), (358.3, 426.8), (373.3, 440), (396.9, 460), (443.3, 500), (490, 540), (558.3, 600), (675.9, 700), (699, 720)]),
    (.45, [(165, 474), (156.2, 480), (122.9, 500), (90.4, 520), (59.1, 540), (29, 557), (-4, 576)]),
    (.45, [(243, 463.5), (209.8, 500), (173.3, 540), (155.5, 560), (120, 600), (84.2, 640), (46.6, 680), (28, 700), (15.4, 715), (10, 720)]),
]
HEAD_ZONE = (0, 398, 720, 322)      # steel in plates.frag


def scaled(points):
    return [np.int32(np.round(np.float32(points) * BIG))]


def snapped(areas, plate):
    """Outlines are drawn within a pixel or two, the painted edge nearest to them is the true border."""
    flat = np.ones(areas.shape, np.uint8)
    for turn in (0, 1):
        for step in (1, -1):
            flat &= areas == np.roll(areas, step, turn)
    away = cv2.distanceTransform(flat, cv2.DIST_L2, 5)
    seeds = np.zeros(areas.shape, np.int32)
    for n in range(1, areas.max() + 1):
        inside = areas == n
        # A thin leg of the bench keeps its heart as well.
        seeds[inside & (away > min(BAND_WIDE, .6 * np.percentile(away[inside], 90)))] = n
    cv2.watershed(cv2.bilateralFilter(plate, 7, 24, 3), seeds)
    # The lines between two areas belong to the nearest of them.
    lines = (seeds < 1).astype(np.uint8)
    _, labels = cv2.distanceTransformWithLabels(lines, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    table = np.zeros(labels.max() + 1, np.int32)
    table[labels[lines == 0]] = seeds[lines == 0]
    return table[labels]


def fill(canvas, points, value):
    cv2.fillPoly(canvas, scaled(points), value)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def shadows(plate, plan, share):
    """Takes the painted shadows out of the share of the sun, with their own painted edge between."""
    grey = cv2.cvtColor(plate, cv2.COLOR_BGR2GRAY)
    calm = cv2.medianBlur(grey, 21).astype(np.float32)
    # Shade is painted cool, sun and dead leaves are warm.
    soft = cv2.medianBlur(plate, 9).astype(np.float32)
    warm = np.clip((soft[..., 2] - soft[..., 0] - 14) / 22, 0, 1)
    top = plan == 1
    for points in SHADE:
        inside = np.zeros(plan.shape, np.uint8)
        fill(inside, points, 1)
        deep = cv2.erode(inside, np.ones((3, 3)), iterations=18, borderValue=1) > 0
        wide = cv2.dilate(inside, np.ones((3, 3)), iterations=18) > 0
        around = (cv2.dilate(inside, np.ones((3, 3)), iterations=60) > 0) & ~wide & top
        dark, light = np.median(calm[deep & top]) * 1.12, np.median(calm[around]) * .9
        matte = np.clip((calm - dark) / (light - dark), 0, 1)
        matte = np.maximum(matte, warm)
        matte[deep] = 0
        zone = wide & (top | (plan == 3))
        share[zone] = np.minimum(share[zone], matte[zone])
    # The hollow below the kerb gets no sun.
    hollow = np.zeros(plan.shape, np.uint8)
    fill(hollow, [*KERB, *BAND[::-1]], 255)
    hollow = cv2.GaussianBlur(hollow, (0, 0), 1.5) / 255.
    wall = plan == 3
    share[wall] *= 1 - hollow[wall]
    # Ground: the shadow of the left tree and of the railcar across the rails.
    ground = np.zeros(plan.shape, np.uint8)
    fill(ground, [(120, 438), (290, 438), (330, 438), (330, 474), (262, 476), (180, 466), (110, 462)], 255)
    dusky = np.clip((118 - cv2.medianBlur(grey, 15).astype(np.float32)) / 34, 0, 1)
    ground = cv2.GaussianBlur(ground, (0, 0), 9) / 255. * dusky
    share[plan == 2] *= (1 - ground)[plan == 2]


def heads(plate):
    """The painted heads lie a few pixels beside a true perspective, so they are measured row by row. They are
    the only thing with much blue there: wood, rust and grass have little."""
    blue = cv2.GaussianBlur(plate[..., 0], (0, 0), .8).astype(np.float32)
    out = np.zeros(blue.shape, np.float32)
    for bright, points in HEADS:
        x, y = np.float32(points).T * BIG
        rows = np.arange(int(y[0]), min(H * BIG, int(y[-1])))
        middle, half = np.interp(rows, y, x), 4.5 + .021 * (rows - 410 * BIG)
        edges, level = np.full((2, len(rows)), np.nan), np.full(len(rows), np.nan)
        for n, row in enumerate(rows):
            reach = np.arange(int(half[n] * 2.2) + 2)
            sides = [np.int32(middle[n] + side * reach) for side in (-1, 1)]
            if sides[0][-1] < 0:
                continue
            sides = [blue[row, np.clip(side, 0, W * BIG - 1)] for side in sides]
            level[n] = np.percentile(np.r_[sides[0][:int(half[n] * .6) + 1], sides[1][:int(half[n] * .6) + 1]], 70)
            for side, line in enumerate(sides):
                below = np.flatnonzero(line < (level[n] + line.min()) / 2)
                if line.min() < .72 * level[n] and len(below):
                    edges[side, n] = below[0]
        # The painted hand is steady: single rows, blades of grass and gaps follow their neighbours.
        def steady(v, wide=15):
            good = ~np.isnan(v)
            v = np.pad(np.interp(rows, rows[good], v[good]), wide, 'edge')
            v = np.median(np.lib.stride_tricks.sliding_window_view(v, 2 * wide + 1), 1)
            return cv2.blur(np.float32(v)[:, None], (1, 11))[:, 0]
        left, right, level = middle - steady(edges[0]) + .5, middle + steady(edges[1]) - .5, steady(level)
        # It begins as a point.
        thin = np.clip((rows - rows[0]) / 14, .15, 1)
        left, right = [(left + right) / 2 + side * (right - left) / 2 * thin for side in (-1, 1)]
        area = np.zeros(blue.shape, np.uint8)
        outline = np.r_[np.c_[left, rows], np.c_[right, rows][::-1]]
        cv2.fillPoly(area, [np.int32(np.round(outline * 16))], 255, cv2.LINE_AA, 4)
        # Where something grows over the head there is no glint.
        clear = np.zeros(blue.shape, np.float32)
        clear[rows] = smooth(.58, .74, blue[rows] / level[:, None])
        out = np.maximum(out, area / 255. * clear * bright)
    x, y, w, h = (v * BIG for v in HEAD_ZONE)
    return out[y:y + h, x:x + w]


def distance(small, sky, ruins):
    """Areas grow from their hearts to the borders in the painting."""
    seeds = np.zeros((H, W), np.int32)
    for n, (_, points) in enumerate(FAR):
        cv2.fillPoly(seeds, [np.int32(points)], n + 2)
    city = (ruins[..., 2] > 127) & (Y < 316)
    seeds[cv2.erode(sky.astype(np.uint8), np.ones((3, 3))) > 0] = 1
    seeds[city] = 2
    seeds[(Y > 440) & (seeds == 0)] = len(FAR) + 2
    cv2.watershed(cv2.bilateralFilter(small, 9, 30, 5), seeds)
    values = np.float32([0, 0, *[value for value, _ in FAR], 0])
    far = values[np.maximum(seeds, 0)]
    # No sky and no border lines: the nearest area goes on below them.
    gap = (seeds <= 1).astype(np.uint8)
    _, labels = cv2.distanceTransformWithLabels(gap, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    table = np.zeros(labels.max() + 1, np.float32)
    table[labels[gap == 0]] = far[gap == 0]
    far = table[labels]
    # Level ground, by the metres.
    level = np.zeros((H, W), np.float32)
    cv2.fillPoly(level, [np.int32([(230, 398), (420, 398), (660, 425), (660, 445), (1281, 560), (1281, 721), (0, 721), (0, 560), (150, 450)])], 1)
    metres = 1950 / np.maximum(Y - 396.4, 1)
    far = far * (1 - level) + (.62 * (1 - np.exp(-metres / 110))) * level
    return cv2.GaussianBlur(far, (0, 0), .7)


def main():
    small = cv2.imread(str(HERE / 'painting.png'))
    plate = cv2.imread(str(ASSETS / 'middle.webp'))
    cover = cv2.imread(str(ASSETS / 'cover.webp'))
    cover = cv2.resize(cover, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    sky, leaves = cover.max(axis=2) < .5, cover[..., 0]
    ruins = cv2.imread(str(HERE / 'ruins-cover.png'))

    areas = np.ones((H * BIG, W * BIG), np.int32)
    for n, (number, sun, points) in enumerate(PLANES):
        area = np.zeros(areas.shape, np.uint8)
        fill(area, points, 1)
        if number in (4, 5):
            area &= cv2.resize(ruins[..., 1], (W * BIG, H * BIG), interpolation=cv2.INTER_LINEAR) > 127
        areas[area > 0] = n + 2
    areas = snapped(areas, plate)
    plan = np.uint8([0, 0, *[number for number, _, _ in PLANES]])[areas]
    share = np.float32([1, 1, *[sun for _, sun, _ in PLANES]])[areas]
    shadows(plate, plan, share)
    share = np.uint8(share * 255 + .5)
    cv2.imwrite(str(ASSETS / 'plan.webp'), np.dstack([share * 0, share, plan * 16]), [cv2.IMWRITE_WEBP_QUALITY, 101])

    away = cv2.distanceTransform((~sky).astype(np.uint8), cv2.DIST_L2, 5)
    rim = np.exp(-np.maximum(away - 1, 0) / 9)
    # Roots are no rim: the leaves go on downwards.
    down = cv2.dilate((leaves > .5).astype(np.uint8), np.ones((14, 1), np.uint8), anchor=(0, 13))
    out = cv2.distanceTransform(down, cv2.DIST_L2, 5)
    edge = np.exp(-np.maximum(out - 1, 0) / 5)
    # The railcar stands between its low ivy and the evening sun, only what grows on the roof is lit from behind.
    low = smooth(141, 151, X) * smooth(296, 286, X) * smooth(346, 364, Y) * smooth(478, 466, Y)
    edge *= 1 - .75 * low
    lit = np.vstack([distance(small, sky, ruins), rim, edge])
    cv2.imwrite(str(ASSETS / 'lit.webp'), np.uint8(np.clip(lit, 0, 1) * 255 + .5), [cv2.IMWRITE_WEBP_QUALITY, 88])
    cv2.imwrite(str(ASSETS / 'heads.webp'), np.uint8(heads(plate) * 255 + .5), [cv2.IMWRITE_WEBP_QUALITY, 101])
    for name in ('plan', 'lit', 'heads'):
        print(name + '.webp', (ASSETS / (name + '.webp')).stat().st_size // 1024, 'KiB')


if __name__ == '__main__':
    sys.exit(main())
