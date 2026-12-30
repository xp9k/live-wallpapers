"""Which plant stands before an animal that goes into the thicket, leaf by leaf.

Writes src/assets/picture/thicket.webp, one channel, three parts one above the other (3 pixels for one of
the painting): the hedge at the tree, the meadow at the lower left, the tall grass at the shelter. A pixel
hides an animal that is deeper in the thicket than its value: bright leaves near the ground stand in front
and come first, the dark gaps high up are the last. White never hides anything.
"""
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
picture = cv2.imread(str(ROOT / 'build/picture/painting-4k.webp'))
SCALE = 3


def ranks(values, where):
    """0..1 by the order of the values among those that count."""
    known = np.sort(values[where])
    return np.searchsorted(known, values) / len(known)


def patches(box):
    """Brightness in flat patches as large as leaves, and the grid of the pixels of the painting."""
    left, top, right, bottom = [v * SCALE for v in box]
    part = cv2.pyrMeanShiftFiltering(cv2.bilateralFilter(picture[top:bottom, left:right], 9, 30, 6), 9, 16)
    light = cv2.medianBlur(cv2.cvtColor(part, cv2.COLOR_BGR2LAB)[..., 0], 5).astype(np.float32)
    y, x = np.mgrid[top:bottom, left:right].astype(np.float32) / SCALE
    return light, x, y


def hedge():
    # Feet of the first plants and of the last ones that hide anybody, along the hedge: thicket() in way.js
    # takes 580 as 0 and 520 as 1.
    light, x, y = patches((1060, 430, 1280, 580))
    first = np.interp(x, [1138, 1150, 1165, 1185, 1280], [549, 556, 564, 568, 570])
    last = np.interp(x, [1138, 1150, 1165, 1280], [530, 541, 551, 551])
    high = np.clip((first - y) / 88, 0, 1)
    order = .5 * (1 - ranks(light, x > 1138)) + .5 * high
    order /= order[x > 1138].max()
    value = (580 - (first + (last - first) * order)) / 60
    # In front of the hedge lies the open floor.
    value[(x < 1138) | (y > first + 1.5)] = 1
    return value


def meadow():
    light, x, y = patches((20, 580, 300, 720))
    high = np.clip((716 - y) / 80, 0, 1)
    order = .55 * (1 - ranks(light, x < 250)) + .45 * high
    return .06 + .86 * ranks(order, x < 250)


def tall():
    # The same for the grass beside the front post: 450 is 0, 420 is 1.
    light, x, y = patches((585, 395, 656, 450))
    first = np.interp(x, [585, 600, 612, 656], [430, 438, 443, 445])
    high = np.clip((first - y) / 26, 0, 1)
    order = .5 * (1 - ranks(light, x > 600)) + .5 * high
    value = (450 - (first + (435 - first) * order / order.max())) / 30
    value[y > first + .7] = 1
    return value


parts = [hedge(), meadow(), tall()]
wide = max(p.shape[1] for p in parts)
sheet = np.vstack([np.pad(p, ((0, 0), (0, wide - p.shape[1])), constant_values=1) for p in parts])
target = ROOT / 'src/assets/picture/thicket.webp'
cv2.imwrite(str(target), cv2.merge([np.uint8(np.clip(sheet, 0, 1) * 255 + .5)] * 3), [cv2.IMWRITE_WEBP_QUALITY, 101])
print('thicket.webp', sheet.shape, target.stat().st_size // 1024, 'KiB')
