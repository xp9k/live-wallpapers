"""How the plates give way to the wind: src/assets/picture/sway.webp, 960 x 540.

    python build/picture/sway.py

red: softness of the back plate, green: of the front plate (0 stands still, 255 moves freely),
blue: the moment of its rhythm, which changes slowly from clump to clump.
Reads the covers of cut.py and, when it is there, ruins-cover.png. Places are pixels of the painting.
"""
import sys
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parents[1] / 'src/assets/picture'
W, H = 1280, 720
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)

# Trees and bushes: where they are held (a line), how far from it the freest tips are, how free those are.
CROWNS = [
    ([(1204, 350), (1192, 210), (1172, 110), (1185, 0)], 330, 1),
    ([(1192, 235), (1098, 152), (1030, 118)], 250, .95),
    ([(52, 392), (62, 250), (74, 190)], 150, 1),
    ([(0, 540), (110, 505)], 150, .55),         # bushes at the left
    ([(232, 402), (285, 402)], 150, .5),        # conifers
    ([(465, 424), (650, 424)], 170, .55),       # trees and bushes behind the platform
    ([(760, 440), (980, 480), (1280, 420)], 300, .5),
]
# Ivy that hangs or creeps: polygon, how far below its hold it is free, how free. The rest grows upwards.
HANGING = [
    ([(505, 90), (900, 90), (1100, 120), (1100, 260), (505, 260)], 62, .95),   # roof
    ([(795, 200), (1010, 180), (1010, 480), (795, 480)], 170, .45),             # posts and wall
    ([(560, 460), (610, 460), (610, 600), (560, 600)], 60, .8),                 # wall of the platform
    ([(825, 545), (1000, 545), (960, 680), (825, 680)], 85, .9),
    ([(1000, 270), (1140, 270), (1140, 430), (1000, 430)], 90, .6),             # board
    ([(160, 342), (285, 342), (285, 425), (160, 425)], 55, .7),                 # railcar
]
# Ferns and tufts with a heart from which all fronds grow.
HEARTS = [((1213, 535), 62, .95), ((652, 590), 40, .9)]
# Far hills: no crown in front of them may lend them its freedom. Under .2 leaves.py takes no leaves.
HILLS = [(256, 296), (338, 262), (420, 252), (478, 282), (448, 330), (402, 352), (398, 392), (284, 392), (284, 340), (256, 330)]
# What people have built on the back plate stands still: the city with its crane, the gate over the rails.
BUILT = [[(236, 170), (362, 170), (362, 322), (236, 322)], [(284, 352), (346, 352), (346, 414), (284, 414)]]
# Here the bush beside the shelter goes over from the front plate to the back plate, along an upright line.
SEAM = [(942, 190), (973, 190), (973, 482), (942, 482)]


def line_distance(points):
    canvas = np.ones((H * 2, W * 2), np.uint8)
    cv2.polylines(canvas, [np.int32(np.float32(points) * 2)], False, 0, 2)
    return cv2.resize(cv2.distanceTransform(canvas, cv2.DIST_L2, 5) / 2, (W, H), interpolation=cv2.INTER_AREA)


def polygon(points, soft=4):
    canvas = np.zeros((H, W), np.float32)
    cv2.fillPoly(canvas, [np.int32(points)], 1)
    return cv2.GaussianBlur(canvas, (0, 0), soft)


def spread(value, mask):
    """Values carried on beyond the edge of the mask, from the nearest place inside it."""
    _, labels = cv2.distanceTransformWithLabels((~mask).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    table = np.zeros(labels.max() + 1, np.float32)
    table[labels[mask]] = value[mask]
    return table[labels]


def runs(mask):
    """For every pixel of the mask: how far below the top of its column piece it is, and how long that piece is."""
    top, length = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
    count = np.zeros(W, np.float32)
    for y in range(H):
        count = np.where(mask[y], count + 1, 0)
        top[y] = count
    last = np.zeros(W, np.float32)
    for y in range(H - 1, -1, -1):
        last = np.where(mask[y], np.maximum(last, top[y]), 0)
        length[y] = last
    return top, length


def main():
    cover = cv2.imread(str(ASSETS / 'cover.webp'))
    cover = cv2.resize(cover, (W, H), interpolation=cv2.INTER_AREA)
    front = cover[..., 0] > 110

    # Hills hardly move, and less the farther they are.
    back = np.full((H, W), .07, np.float32)
    back[(Y < 345) & (X > 255) & (X < 345)] = 0
    back = cv2.GaussianBlur(back, (0, 0), 5)
    for points, reach, free in CROWNS:
        t = np.clip(line_distance(points) / reach, 0, 1)
        # Beyond its tips a tree has no say.
        own = np.clip(3.2 - 2.2 * line_distance(points) / reach, 0, 1)
        back = np.maximum(back, free * (t * t * (3 - 2 * t)) ** .8 * own)
    back = np.minimum(back, 1 - .86 * polygon(HILLS, 9))
    for points in BUILT:
        back *= 1 - np.clip(1.15 * polygon(points, 5), 0, 1)
    # The trunk of the right tree and the city stand still.
    ruins = cv2.imread(str(HERE / 'ruins-cover.png'))
    if ruins is not None:
        still = cv2.GaussianBlur(cv2.dilate(ruins[..., 2], np.ones((9, 9))).astype(np.float32) / 255, (0, 0), 3)
        back *= 1 - np.clip(still * (Y < 400), 0, 1)

    top, length = runs(cv2.morphologyEx(front.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0)
    # Blades: free at the top, held at the root. A tuft is about 35 cm high, by its distance.
    tall = np.clip((Y - 397) / 2.1 * .42, 12, 95)
    grow = np.clip(1 - top / np.clip(np.minimum(length, tall), 6, None), 0, 1) ** .75
    # In thick grass everything gives way a little.
    grow = np.maximum(.95 * grow, .3 * np.clip(length / 60, 0, 1) * (Y > 420))
    free = grow
    for points, reach, most in HANGING:
        inside = polygon(points)
        hang = most * np.clip(top / np.clip(np.minimum(length * 1.1, reach), 20, None), 0, 1) ** 1.2
        free = free * (1 - inside) + hang * inside
    for (x, y), reach, most in HEARTS:
        d = np.hypot(X - x, (Y - y) * 1.2) / reach
        inside = np.clip(3 - 2.4 * d, 0, 1)
        free = free * (1 - inside) + most * np.clip(d, 0, 1) ** 1.3 * inside
    free = spread(free.astype(np.float32), front)
    free = cv2.GaussianBlur(free, (0, 0), 3.5)
    # No gap may open between the two plates. The trees behind give way in a wide curve, so that nothing is stretched.
    held = np.clip(1.03 * polygon(SEAM, 6), 0, 1)
    free *= 1 - held
    back *= 1 - np.maximum(held, np.clip(1.1 * polygon(SEAM, 18), 0, 1))

    # A slow relief of blots: neighbours follow each other, places farther away have their own time.
    dice = np.random.default_rng(11)
    turn = np.zeros((H, W), np.float32)
    for step, share in ((150, .62), (64, .38)):
        grid = dice.random((H // step + 4, W // step + 4)).astype(np.float32)
        whole = cv2.resize(grid, None, fx=step, fy=step, interpolation=cv2.INTER_CUBIC)
        turn += share * whole[step:step + H, step:step + W]
    turn = (turn - turn.min()) / np.ptp(turn)

    picture = cv2.resize(np.dstack([turn, free, back]), (960, 540), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(ASSETS / 'sway.webp'), np.uint8(np.clip(picture, 0, 1) * 255 + .5), [cv2.IMWRITE_WEBP_QUALITY, 92])
    print('sway.webp', (ASSETS / 'sway.webp').stat().st_size // 1024, 'KiB')


if __name__ == '__main__':
    sys.exit(main())
