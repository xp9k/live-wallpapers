# Relief of the bottom in fine detail: ripples of the sand and the skin of the old rock. Both repeat
# without a seam. python build/textures/ground.py -> src/assets/textures/ground-ripples.webp, ground-rock.webp
from pathlib import Path

import cv2
import numpy as np

out = Path(__file__).resolve().parents[2] / 'src/assets/textures'
out.mkdir(parents=True, exist_ok=True)
rand = np.random.default_rng(20)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def waves(h, w):
    """Whole waves per picture, down and across, as numbers per pixel."""
    return np.meshgrid(np.fft.fftfreq(h), np.fft.fftfreq(w), indexing='ij')


def cloud(h, w, size, power=2.):
    """Soft noise that repeats: mean 0, deviation 1. size: the largest lumps in pixels."""
    y, x = waves(h, w)
    k = np.hypot(x, y)
    k[0, 0] = 1
    f = np.fft.fft2(rand.normal(size=(h, w))) * (k ** -power) * (1 - np.exp(-(k * size) ** 4))
    f[0, 0] = 0
    n = np.fft.ifft2(f).real
    return (n / n.std()).astype(np.float32)


def band(h, w, size):
    """Lumps of one size only."""
    y, x = waves(h, w)
    k = np.hypot(x, y) * size
    n = np.fft.ifft2(np.fft.fft2(rand.normal(size=(h, w))) * np.exp(-((k - 1) / .35) ** 2)).real
    return (n / n.std()).astype(np.float32)


def bend(picture, dx, dy, how=cv2.INTER_CUBIC):
    h, w = picture.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return cv2.remap(picture, x + dx.astype(np.float32), y + dy.astype(np.float32), how, borderMode=cv2.BORDER_WRAP)


def near(h, w, points):
    """Distance to the nearest point and its number, across the seams."""
    tiled = np.concatenate([points + [a * w, b * h] for b in (0, 1, 2) for a in (0, 1, 2)])
    field = np.full((3 * h, 3 * w), 255, np.uint8)
    at = np.round(tiled).astype(int)
    at[:, 0] %= 3 * w
    at[:, 1] %= 3 * h
    field[at[:, 1], at[:, 0]] = 0
    d, label = cv2.distanceTransformWithLabels(field, cv2.DIST_L2, cv2.DIST_MASK_PRECISE, labelType=cv2.DIST_LABEL_PIXEL)
    number = np.zeros(label.max() + 1, np.int32)
    number[label[at[:, 1], at[:, 0]]] = np.arange(len(tiled)) % len(points)
    cut = np.s_[h:2 * h, w:2 * w]
    return d[cut].astype(np.float32), number[label[cut]]


def save(name, picture, quality):
    picture = np.clip(picture * 255 + .5, 0, 255).astype(np.uint8)
    cv2.imwrite(str(out / name), picture, [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(name, picture.shape, (out / name).stat().st_size // 1024, 'KiB')


def ripples(h=1024, w=768, long=12.6):
    """Ripples that waves leave on sand: rows that wander, end and fork. 1.04 cm a pixel."""
    y, x = waves(h, w)
    k = np.hypot(x, y) * long
    k[0, 0] = 1e-6
    turn = .2
    side = (x * np.cos(turn) - y * np.sin(turn)) * long / k
    grow = .32 - (k * k - 1) ** 2 - .42 * side ** 2
    step = .6
    e = np.exp(grow * step)
    f = (e - 1) / np.where(np.abs(grow) < 1e-6, 1e-6, grow)
    # The cubic term would fold back from beyond the finest waves.
    keep = k < 4
    u = rand.normal(size=(h, w)) * .2
    v = np.fft.fft2(u)
    for _ in range(230):
        v = v * e - np.fft.fft2(np.clip(u, -3, 3) ** 3) * f * keep
        u = np.fft.ifft2(v).real
    u = (u / np.percentile(np.abs(u), 97)).astype(np.float32)
    u = bend(u, 9 * cloud(h, w, 260, 3), 9 * cloud(h, w, 240, 3))
    crest = np.clip(.5 + .5 * u, 0, 1) ** 1.75
    strong = smooth(-1.5, .7, cloud(h, w, 330, 3))
    # Between the big rows lie weak ones across them.
    low = (1 - crest) * band(h, w, 7) * .05
    lumps = .10 * cloud(h, w, 90, 2) + .05 * band(h, w, 26)
    field = .62 * crest * (.25 + .75 * strong) + low + lumps
    # Dimples and little heaps of animals in the sand.
    for _ in range(330):
        r, a, b = 2.2 + 4 * rand.random() ** 2, rand.integers(0, w), rand.integers(0, h)
        n = int(r * 4)
        yy, xx = np.mgrid[-n:n + 1, -n:n + 1]
        d = np.hypot(xx, yy) / r
        s = (rand.random() < .5) * 2 - 1
        spot = s * (.2 * np.exp(-d * d) - (.26 * np.exp(-d * d * 6) if s > 0 else -.1 * np.exp(-(d - 1.5) ** 2 * 5)))
        field[np.ix_((yy[:, 0] + b) % h, (xx[0] + a) % w)] += spot
    # Furrows of snails: thin, winding, with raised edges.
    for _ in range(7):
        p, a = rand.random(2) * [w, h], rand.random() * 6.28
        mask = np.zeros((h, w), np.float32)
        for i in range(int(200 + 260 * rand.random())):
            a += rand.normal() * .16
            p = p + [np.cos(a), np.sin(a)]
            mask[int(p[1]) % h, int(p[0]) % w] = 1
        d = near(h, w, np.argwhere(mask)[:, ::-1])[0]
        field += -.2 * np.exp(-(d / 1.5) ** 2) + .1 * np.exp(-((d - 3) / 1.2) ** 2)
    field -= field.mean()
    return np.clip(.45 + field * .52, 0, 1)


def rock(n=1024):
    """The skin of old reef rock, 1.5 m wide. Left: its height. Right: crusts, each lobe with a value of its own."""
    wx, wy = 14 * cloud(n, n, 160, 2.4), 14 * cloud(n, n, 160, 2.4)
    high = .5 + .075 * cloud(n, n, 260, 1.75)
    # Pores and pits of all sizes, in groups.
    group = smooth(-.7, 1.1, cloud(n, n, 200, 2.6))
    for count, small, large, deep in ((90, 11, 26, .30), (520, 5, 11, .24), (5200, 1.7, 4.2, .15)):
        points = rand.random((count, 2)) * n
        d, who = near(n, n, points)
        r = (small + (large - small) * rand.random(count) ** 2.5)[who].astype(np.float32)
        d = bend(d, wx * .35 + 2.5 * band(n, n, 22), wy * .35 + 2.5 * band(n, n, 22), cv2.INTER_LINEAR) / r
        keep = (rand.random(count).astype(np.float32)[who] < .35 + .65 * group)
        high += keep * (-deep * smooth(1, .35, d) + deep * .16 * np.exp(-((d - 1.15) / .22) ** 2))
    # Cups of dead corals show through in places.
    cups = band(n, n, 9.5)
    high += .045 * smooth(.6, 1.5, cloud(n, n, 230, 2.8)) * np.tanh(1.3 * cups)
    # Crusts of algae: lobes that overlap like thin plates, with a raised rim.
    points = rand.random((330, 2)) * n
    d, who = near(n, n, points)
    other = np.full((n, n), 1e9, np.float32)
    warped = bend(who.astype(np.float32), wx + 3 * band(n, n, 34), wy + 3 * band(n, n, 34), cv2.INTER_NEAREST).astype(np.int32)
    edge = np.zeros((n, n), np.uint8)
    for s, a in ((1, 0), (1, 1)):
        edge |= (warped != np.roll(warped, s, a)).astype(np.uint8)
    rim = near(n, n, np.argwhere(edge)[:, ::-1])[0]
    level = rand.random(330).astype(np.float32)[warped]
    high += .05 * (level - .5) * smooth(0, 4, rim) + .045 * np.exp(-((rim - 3.5) / 2.4) ** 2) - .06 * np.exp(-(rim / 1.6) ** 2)
    # Rough at every size, more in some places than in others: turf and worn stone.
    fuzz = cloud(n, n, 42, 1.15)
    high += (.02 + .04 * smooth(-.6, 1.2, cloud(n, n, 180, 2.4))) * fuzz * (1 - .55 * smooth(.45, .8, level))
    # What decides where a crust ends: large areas, whole lobes, frayed rims.
    crust = .5 + .11 * cloud(n, n, 300, 2.2) + .26 * (level - .5) - .16 * np.exp(-rim / 3.5) + .03 * cloud(n, n, 30, 1.3)
    return np.hstack([np.clip(high, 0, 1), np.clip(crust, 0, 1)])


save('ground-ripples.webp', ripples(), 86)
save('ground-rock.webp', rock(), 80)
