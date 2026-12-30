"""Sets the layers of ruins.js into the painting. Called by ruins.cjs.

Writes painting.png (the painting with the ruins) and ruins-cover.png: red what belongs to the back
plate, green to the middle one, blue to the front one.
"""
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = HERE / 'painting-4k.webp'
SOFT = .42  # the painting is a little softer than a clean reduction


def layer(name):
    """Colour (premultiplied) and cover of a layer, 1280 x 720."""
    image = cv2.imread(str(ROOT / f'.cache/ruins/{name}.png'), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    image[..., :3] *= image[..., 3:]
    image = cv2.resize(image, (1280, 720), interpolation=cv2.INTER_AREA)
    image = cv2.GaussianBlur(image, (0, 0), SOFT)
    return image[..., :3], image[..., 3:]


def step(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


painting = cv2.resize(cv2.imread(str(SOURCE)), (1280, 720), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
blue, green, red = cv2.split(painting)

# The sky over the valley: pale and never green. Below the ridge nothing is sky.
sky = step(.70, .79, blue) * step(-.10, -.02, blue - green)
sky[322:] = 0
sky[:, 420:] = 0
# The vine over the board: greener than anything a board can be.
vine = step(.05, .11, green - np.maximum(red, blue))
vine[:, :1070] = 0

picture, cover = painting.copy(), np.zeros_like(painting)


def add(name, channel, where=None):
    global picture, cover
    colour, a = layer(name)
    if where is not None:
        colour, a = colour * where[..., None], a * where[..., None]
    picture = picture * (1 - a) + colour
    cover = cover * (1 - a)
    cover[..., channel] += a[..., 0]


# B, G, R: front, middle, back
add('city', 2, sky)
add('back', 2)
add('middle', 1)
add('board', 1, 1 - vine)
add('front', 0)
for name, image in (('painting', picture), ('ruins-cover', cover)):
    cv2.imwrite(str(HERE / f'{name}.png'), (np.clip(image, 0, 1) * 255 + .5).astype(np.uint8))
print('build/picture/painting.png, ruins-cover.png')
