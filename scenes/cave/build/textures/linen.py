"""Washed linen: plain weave with slubs, and the crumple and stains of a larger piece.
python build/textures/linen.py from the root of the project."""
import numpy as np
from weave import noise, blur, fibres, normal, save, srgb

N, YARNS = 1024, 128
P = N // YARNS
i = np.arange(N)
x, y = np.meshgrid(i, i)
thick = lambda seed, a, b: noise(N, (a, b), seed, 2)
cx = (x + noise(N, 24, 1, 3) * 3) / P
cy = (y + noise(N, 24, 2, 3) * 3) / P
ix, iy = np.floor(cx).astype(int), np.floor(cy).astype(int)
fx, fy = cx - ix - .5, cy - iy - .5
over = (ix + iy) % 2 == 0
# Slubs: uneven yarns, thick for a few centimetres.
slub_w, slub_f = thick(3, 128, 5), thick(4, 5, 128)
a = np.sqrt(np.clip(1 - (fx * (2.0 - .35 * slub_w)) ** 2, 0, 1)) * (.6 + .4 * np.cos(fy * np.pi))
b = np.sqrt(np.clip(1 - (fy * (2.0 - .35 * slub_f)) ** 2, 0, 1)) * (.6 + .4 * np.cos(fx * np.pi))
h = np.where(over, a * (1 + .25 * slub_w), b * (1 + .25 * slub_f)).astype(np.float32)
hair = blur(fibres(N, 1500, 46, 5), .5)
tone = .86 + .15 * np.where(over, slub_w, slub_f) + .05 * noise(N, 8, 8, 4) + .05 * (thick(13, 40, 3) + thick(14, 3, 40))
tone = tone * (.80 + .20 * np.clip(h, 0, 1)) + .05 * hair
c = tone[..., None] * np.array([1., .985, .975])
save('cloth-linen.webp', srgb(c), 82)
save('cloth-linen-normal.webp', normal(blur(h, .8) * 2.2 + hair * .8, .6), 78)

# Crumple of .9 m of linen: creases are sharp ridges between flat facets. Red and green hold the
# slope, blue the stains: 0 clean, 1 brown.
def creases(count, length, width, seed):
    """Straight sharp folds that fade out at their ends."""
    rng = np.random.default_rng(seed)
    out = np.zeros((N, N), np.float32)
    gx, gy = np.meshgrid(np.arange(N, dtype=np.float32), np.arange(N, dtype=np.float32))
    bx, by = noise(N, 5, seed + 1, 3) * 22, noise(N, 5, seed + 2, 3) * 22
    for _ in range(count):
        a, l, w = rng.normal(.5, .55) if rng.random() < .65 else rng.uniform(0, np.pi), length * rng.uniform(.4, 1.5), width * rng.uniform(.5, 1.6)
        dx = (gx + bx - rng.random() * N + N * 1.5) % N - N / 2
        dy = (gy + by - rng.random() * N + N * 1.5) % N - N / 2
        u, v = dx * np.cos(a) + dy * np.sin(a), dy * np.cos(a) - dx * np.sin(a)
        ridge = np.exp(-np.abs(v) / (w * (1 + .8 * (v > 0)))) * np.clip(1 - (u / l) ** 2, 0, 1)
        out += ridge * w * rng.choice([1, 1, -.7])
    return out


h = creases(46, 300, 15, 20) * .85 + creases(170, 120, 6, 60) * .8 + creases(420, 50, 2.6, 90) * .7
h = blur(h.astype(np.float32), 1.1) + noise(N, 7, 33, 3) * 7
slope = normal(h, .55)
stain = np.clip(.42 + .55 * noise(N, 3, 71, 5, .55), 0, 1)
tide = np.exp(-((noise(N, 4, 72, 4) - .12) / .035) ** 2) * .25
slope[..., 2] = np.clip(stain + tide, 0, 1)
save('cloth-crumple.webp', slope, 88)
