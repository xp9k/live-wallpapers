"""Textures of the pothos leaves: python build/textures/leaf.py (from the repository root).

leaf-veins.webp  four half blades, one above the other. Across: along the rim from the joint to the tip,
                 down: from the midrib to the rim. Red and green are the slopes of the relief, blue the veins:
                 side veins bright, the net between them darker, the meshes black.
leaf-tone.webp   tileable tones of the tissue, every value equally frequent, so that a threshold is a share
                 of the area. Red: ragged streaks along the veins, green: blotches, blue: fine speckles."""
from pathlib import Path
import cv2
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'src/assets/textures'
rng = np.random.default_rng(20130614)


def noise(h, w, fx, fy, power=1.6):
    """Tileable noise: fx, fy are the lowest frequencies across and down."""
    y, x = np.meshgrid(np.fft.fftfreq(h) * h, np.fft.fftfreq(w) * w, indexing='ij')
    f = np.hypot(x / fx, y / fy)
    band = np.where(f > 0, 1 / (1 + f ** 2) ** power, 0)
    n = np.fft.ifft2(np.fft.fft2(rng.standard_normal((h, w))) * band).real
    return n / n.std()


def even(n):
    order = np.empty(n.size)
    order[np.argsort(n, axis=None)] = np.linspace(0, 1, n.size)
    return order.reshape(n.shape)


def mesh(w, h, count, thick):
    """A net of veins: the borders between scattered points, thinner here and there."""
    cells = cv2.Subdiv2D((0, 0, w, h))
    for x, y in np.stack([rng.uniform(0, w, count), rng.uniform(0, h, count)], 1):
        cells.insert((float(x), float(y)))
    net = np.zeros((h, w), 'uint8')
    for facet in cells.getVoronoiFacetList([])[0]:
        cv2.polylines(net, [np.round(facet * 16).astype(int)], True, 255, thick, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(net / 255., (0, 0), .7) * (.7 + .3 * np.clip(noise(h, w, 30, 12), -1, 1))


def half_blade(w=1024, h=256):
    t, r = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
    drift = cv2.GaussianBlur(noise(h, w, 5, 2), (0, 0), 6)
    s = t + .0035 * drift * r
    count = rng.integers(11, 14)
    at = np.linspace(.035, .965, count) + rng.uniform(-.012, .012, count)
    veins, height = np.zeros_like(t), np.zeros_like(t)

    def groove(center, width, depth):
        line = np.exp(-((s - center) / width) ** 2)
        np.maximum(veins, line * min(1, depth), out=veins)
        return line * depth

    taper = .0042 * (1 - .72 * r) + .0008
    for k, a in enumerate(at):
        fork = np.clip((r - .58) / .42, 0, 1) ** 1.6 * rng.uniform(.012, .02)
        height -= .0011 * np.maximum(groove(a + fork, taper, 1), groove(a - fork, taper, .8))
        if k + 1 < count:
            gap = at[k + 1] - a
            for j in range(1, 5):
                height -= .0011 * groove(a + gap * (j / 5 + rng.uniform(-.04, .04)), .0016, rng.uniform(.16, .4))
    # The tissue between two veins is puffed up a little.
    place = np.interp(s, at, np.arange(count))
    height += .0034 * np.abs(np.sin(np.pi * place)) ** .7 * np.sin(np.pi * np.clip(r * .94 + .04, 0, 1)) ** .5
    # The net of the finest veins.
    coarse, net = mesh(w, h, 620, 2), mesh(w, h, 3600, 1)
    height -= .0007 * coarse + .00022 * net
    height += .0004 * cv2.GaussianBlur(noise(h, w, 26, 11), (0, 0), 1.2)
    # Slopes in units of the blade: the rim is about 1.3 long, a vein about .42.
    height = cv2.GaussianBlur(height, (0, 0), .7)
    along, across = np.gradient(height, 1.3 / w, axis=1), np.gradient(height, .42 / h, axis=0)
    fine = np.clip(np.maximum(veins, np.maximum(coarse * .55, net * .26)), 0, 1)
    return np.dstack([along * .7 + .5, across * .7 + .5, fine])


def save(name, image, quality):
    pixels = (np.clip(image, 0, 1) * 255).round().astype('uint8')[:, :, ::-1]
    cv2.imwrite(str(OUT / name), pixels, [cv2.IMWRITE_WEBP_QUALITY, quality])


save('leaf-veins.webp', np.vstack([half_blade() for _ in range(4)]), 86)
streaks = noise(512, 512, 7, 1.3, .8) + .5 * noise(512, 512, 3, 1, 1.4)
blotches = noise(512, 512, 5, 4, .95)
speckles = noise(512, 512, 34, 26, 1.3)
save('leaf-tone.webp', np.dstack([even(streaks), even(blotches), even(speckles)]), 88)
