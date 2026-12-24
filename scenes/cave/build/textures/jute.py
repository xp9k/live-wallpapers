"""Coarse jute weave: thick soft yarn over hidden warps. One tile is 16 ribs of 19 mm by 18 lumps
of 16 mm. python build/textures/jute.py from the root of the project."""
import numpy as np
from weave import noise, blur, fibres, normal, save, linear, srgb

N, RIBS, LUMPS = 2048, 16, 18
i = np.arange(N)
x, y = np.meshgrid(i, i)
rng = np.random.default_rng(8)
wx = (x + noise(N, 18, 1, 3) * 24) / N * RIBS
ix = np.floor(wx).astype(int)
fx = wx - ix - .5
shift = (ix % 2) * .5 + rng.uniform(-.13, .13, RIBS)[ix % RIBS]
wy = (y + noise(N, 22, 2, 3) * 30) / N * LUMPS + shift + fx * .30      # lumps lean a little
iy = np.floor(wy).astype(int)
fy = wy - iy - .5
key = (ix % RIBS) * LUMPS + iy % LUMPS
size = rng.uniform(.78, 1.08, RIBS * LUMPS)[key]
tint = rng.normal(0, 1, RIBS * LUMPS)[key]
r2 = (np.abs(fx) * 2.14 / size) ** 3.2 + (np.abs(fy) * 1.98 / size) ** 2.6
h = np.sqrt(np.clip(1 - r2, 0, 1)).astype(np.float32)
# Twisted fibres run along each lump, slightly across the rib.
grain = np.sin((fx * 14 + fy * 40 + noise(N, 68, 3, 3) * 5)) * .5 + .5
fine = noise(N, (140, 400), 4, 3)
hair = blur(fibres(N, 17000, 90, 6), .55)
height = h * 27 + (grain * 1.6 + fine * 3.) * (.3 + .7 * h) + hair * 2.4
light, mid, dark = [linear(c) for c in ((186, 163, 139), (112, 90, 73), (30, 22, 17))]
t = np.clip(.46 + .34 * tint + .22 * (grain - .5) + .18 * fine, 0, 1)[..., None]
c = mid * (1 - t) + light * t
deep = np.clip(1 - h * 1.2, 0, 1)[..., None]
c = c * (1 - .88 * deep) + dark * .5 * .88 * deep
c = c * (1 - .35 * hair[..., None]) + light * 1.05 * .35 * hair[..., None]
save('jute.webp', srgb(c), 90)
save('jute-normal.webp', normal(blur(height, .9), .85), 80)
