"""Threads of high ice clouds and the face of the moon. python build/textures/sky.py in scenes/beach.

threads.webp: a sheet that repeats, ice crystals that fall behind the wind and are combed into
threads. patches.webp: where the sky has such clouds at all. moon.webp: albedo of the near side.
"""
from pathlib import Path
import cv2
import numpy as np

out = Path(__file__).resolve().parents[2] / "src/assets/sky"
out.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(90210)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def spectrum(size, power, low, high=1e9, stretch=1.0):
    """Repeating random field with a power law, mean 0 and spread 1."""
    f = np.fft.fftfreq(size) * size
    k = np.hypot(f[None] * stretch, f[:, None]) + 1e-9
    shape = np.where((k >= low) & (k <= high), k ** -power, 0)
    field = np.fft.ifft2(np.fft.fft2(rng.standard_normal((size, size))) * shape).real
    return (field / field.std()).astype(np.float32)


def threads(size=1024):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    # The wind of the heights, with slow bends. It stays the same over the edges.
    turn = 0.35 * spectrum(size, 2.6, 1, 6) + 0.13 * spectrum(size, 2.2, 5, 22)
    u, v = np.cos(turn), np.sin(turn)
    total = np.zeros((size, size), np.float32)
    # Heads of many sizes, and the trails that they leave.
    for low, high, length, share in ((4, 18, 260, 1.0), (10, 48, 210, 0.6), (40, 130, 120, 0.22)):
        head = np.maximum(spectrum(size, 1.4, low, high) - 1.0, 0) ** 1.2
        trail, px, py = np.zeros_like(head), x.copy(), y.copy()
        for i in range(length):
            fade = (1 - i / length) ** 1.6
            trail += fade * cv2.remap(head, px, py, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
            du = cv2.remap(u, px, py, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
            dv = cv2.remap(v, px, py, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
            px, py = (px - du) % size, (py - dv) % size
        total += share * trail / np.percentile(trail, 99)
    # The threads thicken and thin out, and a soft veil lies between them.
    mask = smooth(-0.6, 1.5, spectrum(size, 1.8, 3, 90))
    veil = smooth(-0.8, 2.4, spectrum(size, 1.9, 3, 200))
    value = total * (0.2 + 0.8 * mask) + 0.5 * veil
    value = 1 - np.exp(-1.2 * value / np.percentile(value, 98.5))
    patch = smooth(-1.6, 1.9, spectrum(size, 2.1, 1, 60))
    return value, patch


def moon(size=256):
    y, x = (np.mgrid[0:size, 0:size].astype(np.float32) + 0.5) / size * 2 - 1
    r = np.hypot(x, y)
    # Lava filled old basins: round at large, ragged along the shores.
    bend = [0.075 * spectrum(size, 1.9, 2, 14) + 0.03 * spectrum(size, 1.4, 10, 70) for _ in range(2)]
    # Dark plains: place, half axes, depth. North is up, east on the right.
    plains = [(-.42, -.50, .31, .25, 1), (-.60, .0, .30, .44, .72), (.17, -.45, .22, .20, .95), (.40, -.15, .27, .20, 1),
              (.76, -.29, .10, .14, 1), (.67, .10, .14, .22, .85), (.46, .25, .12, .13, .8), (-.2, .33, .24, .17, .6),
              (-.58, .39, .13, .13, .75), (-.05, -.80, .5, .045, .5), (-.12, -.08, .26, .20, .5)]
    dark = np.zeros_like(x)
    for cx, cy, w, h, deep in plains:
        d = np.hypot((x + bend[0] - cx) / w, (y + bend[1] - cy) / h)
        dark = 1 - (1 - dark) * (1 - deep * smooth(1.25, 0.6, d))
    tone = 0.80 + 0.03 * spectrum(size, 1.3, 4, 128) - 0.37 * dark * (1 + 0.10 * spectrum(size, 1.5, 3, 60))
    # Bright ejecta around young craters, the widest around Tycho in the south.
    for cx, cy, wide, power in ((-.12, .70, .95, .20), (-.33, -.16, .3, .16), (-.62, -.13, .2, .13), (.62, .28, .12, .06), (-.68, -.40, .05, .2)):
        dx, dy = x + 0.4 * bend[0] - cx, y + 0.4 * bend[1] - cy
        d, a = np.hypot(dx, dy), np.arctan2(dy, dx)
        rays = np.interp(a, np.linspace(-np.pi, np.pi, 60), np.convolve(rng.random(62), [.25, .5, .25], "valid"))
        tone += power * (np.exp(-d * 4 / wide) * (0.35 + 0.9 * rays) + 0.6 * np.exp(-(d / (0.06 * wide)) ** 2))
    return np.clip(cv2.GaussianBlur(tone, (0, 0), 0.8), 0.15, 1.0)


def save(name, image, quality):
    cv2.imwrite(str(out / name), np.round(np.clip(image, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])


value, patch = threads()
save("threads.webp", np.dstack([value] * 3), 88)
save("patches.webp", np.dstack([cv2.resize(patch, (256, 256), interpolation=cv2.INTER_AREA)] * 3), 90)
save("moon.webp", np.dstack([moon()] * 3), 90)
