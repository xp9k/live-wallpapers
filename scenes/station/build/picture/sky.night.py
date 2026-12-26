"""Paints the Milky Way and the face of the moon.

    python build/picture/sky.night.py

The Milky Way is made of strokes of a dry brush along a band that rises from the hills to the upper
right, dim ones first, lighter ones in the middle, dark dust last. The network of restore.py raises it.
Writes src/assets/picture/galaxy.webp (the sky from (0, 0) to (1024, 352) of the painting, on black)
and moon.webp. Requires numpy, opencv-python and onnxruntime. Half a minute.
"""
import cv2
import numpy as np

from sky import ASSETS, blur, enlarge, grid, mix, noise, rgb, step


def flat(value, edges, soft):
    """Steps of paint instead of a gradual change."""
    return sum(step(e - soft, e + soft, value) for e in edges) / len(edges)


def galaxy():
    w, h, k, rng = 1024, 352, 2, np.random.default_rng(7)
    # Along the band and across it. It passes the gap between the trees and the roof.
    ax, ay, dx, dy = 286, 330, .72, -.694
    x, y = grid(h, w, k)
    u, v = (x - ax) * dx + (y - ay) * dy, (y - ay) * dx - (x - ax) * dy
    # Hairs of a dry brush, a little drawn out along the band, and heaps in which the light gathers.
    hairs, heaps = noise(560, 1300, 6, rng, 3, 1, 3.), noise(560, 1300, 46, rng, 3, 1, 1.6)
    dry = cv2.remap(hairs, u + 500, v + 280, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    colour = np.zeros((h * k, w * k, 3), np.float32)

    def stroke(cu, cv, length, thick, paint, force):
        t = np.linspace(-1, 1, 15)
        lean, bow = rng.normal() * .38, rng.normal() * .25
        half = thick / 2 * (1 - np.abs(t)**2.6) * (1 + .25 * np.sin(t * 5 + rng.uniform(0, 6)))
        su, sv = cu + t * length / 2, cv + (lean * t + bow * t * t) * length / 2
        su, sv = np.concatenate([su, su[::-1]]), np.concatenate([sv - half, (sv + half)[::-1]])
        line = np.stack([ax + su * dx - sv * dy, ay + su * dy + sv * dx], -1) * k
        (x0, y0), (x1, y1) = np.floor(line.min(0)).astype(int) - 2, np.ceil(line.max(0)).astype(int) + 2
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w * k), min(y1, h * k)
        if x1 <= x0 or y1 <= y0:
            return
        mask = np.zeros((y1 - y0, x1 - x0), np.uint8)
        cv2.fillPoly(mask, [np.int32(np.round((line - (x0, y0)) * 16))], 255, cv2.LINE_AA, 4)
        box = slice(y0, y1), slice(x0, x1)
        cover = mask / 255 * force * step(-.75, .15, dry[box] + rng.uniform(-.3, .5))
        colour[box] = mix(colour[box], rgb(paint), cover[..., None])

    wide = lambda u: 58 + 12 * np.sin(u * .011 + 1)
    middle = lambda u: 9 * np.sin(u * .013 + .6)
    # From the dim edge to the lighter middle, then the dark dust that parts it. count, spread across, length, thickness.
    for count, spread, longest, thickest, paints, force in (
            (700, .62, 92, 30, ('#0d2050', '#102659', '#132a5f'), .34),
            (620, .38, 66, 20, ('#1b3773', '#21417f', '#2a4085'), .36),
            (420, .22, 46, 13, ('#2f5495', '#3b60a2', '#4c5da2'), .38),
            (230, .12, 28, 7, ('#5a7dba', '#6b88c2', '#7a83c0'), .42)):
        while count:
            cu = rng.uniform(-90, 640)
            cv = middle(cu) + rng.normal() * spread * wide(cu)
            if heaps[int(np.clip(cv + 280, 0, 559)), int(cu + 500)] < rng.uniform(-1.6, 1.):
                continue
            stroke(cu, cv, longest * rng.uniform(.4, 1), thickest * rng.uniform(.45, 1), paints[rng.integers(len(paints))], force * rng.uniform(.6, 1.2))
            count -= 1
    for _ in range(190):
        cu = rng.uniform(-60, 640)
        fork = (0, 0, 15 + cu * .03)[rng.integers(3)]
        stroke(cu, middle(cu) + 5 - fork + rng.normal() * 5, rng.uniform(22, 64), rng.uniform(5, 14), ('#081536', '#0b1a42')[rng.integers(2)], rng.uniform(.25, .55))
    small = cv2.resize(colour, (w, h), interpolation=cv2.INTER_AREA)
    big = cv2.resize(enlarge(small), (w * 2, h * 2), interpolation=cv2.INTER_AREA)
    return np.clip(big - .012, 0, 1)


def moon():
    n, rng = 256, np.random.default_rng(12)
    x, y = grid(n, n)
    x, y = (x / n * 2 - 1) * 1.1, (y / n * 2 - 1) * 1.1
    x, y = x + .055 * noise(n, n, 52, rng, 5), y + .055 * noise(n, n, 52, rng, 5)
    seas = np.zeros((n, n), np.float32)
    # The seas as people see them: centre, half width, half height, how dark.
    for cx, cy, rx, ry, k in ((-.34, -.36, .32, .29, 1.), (.16, -.34, .22, .20, .9), (.34, -.08, .25, .21, 1.), (.62, -.24, .12, .16, .85), (.52, .18, .17, .20, .8), (.33, .28, .13, .11, .6), (-.58, .04, .29, .42, .9), (-.24, .40, .20, .16, .75), (-.52, .40, .13, .11, .7), (-.02, -.70, .42, .06, .45), (.02, -.10, .18, .12, .55)):
        seas = np.maximum(seas, k * step(1.35, .55, np.hypot((x - cx) / rx, (y - cy) / ry)))
    depth = seas + .13 * noise(n, n, 40, rng, 4)
    face = .93 - .36 * flat(depth, [.30, .55, .82], .035) - .05 * flat(noise(n, n, 60, rng, 4), [.3, .9], .05)
    for cx, cy, r in ((-.10, .70, .05), (-.28, -.04, .04), (-.52, -.10, .03), (.10, .52, .03), (.30, .62, .03)):       # bright craters
        d = np.hypot(x - cx, y - cy)
        rays = step(.25, .8, np.cos(np.arctan2(y - cy, x - cx) * 7 + cx * 9)) * step(r * 5.5, r * 1.5, d) * .6
        face = face + (1 - face) * np.maximum(step(r * 1.15, r * .95, d), rays)
    return blur(face, .8)


if __name__ == '__main__':
    for name, picture, quality in (('galaxy', galaxy()[..., ::-1], 84), ('moon', moon(), 88)):
        cv2.imwrite(str(ASSETS / f'{name}.webp'), (np.clip(picture, 0, 1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])
        print(name, picture.shape, (ASSETS / f'{name}.webp').stat().st_size // 1024, 'KB')
