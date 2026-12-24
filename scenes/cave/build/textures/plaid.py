"""Wool plaid: yarns of a real sett cross in a 2/2 twill. One tile is one repeat of the checks,
.184 m or 192 yarns. python build/textures/plaid.py from the root of the project."""
import cv2
import numpy as np
from weave import noise, blur, fibres, normal, save, linear, srgb

N, YARNS = 3072, 192
P = N // YARNS
RED, DARK, CREAM, ORANGE = [linear(c) for c in ((80, 13, 21), (34, 6, 11), (194, 188, 180), (184, 78, 42))]


def sett():
    s = np.tile(RED, (YARNS, 1))
    s[98:] = CREAM
    s[47:50] = ORANGE
    for a in (130, 153):
        s[a:a + 8] = DARK
    return s


rng = np.random.default_rng(5)
i = np.arange(N)
yarn = i // P
s = sett()
# Dyed wool is never even: every yarn is a little lighter or darker.
warp = (s * rng.normal(1, .06, (YARNS, 1)))[yarn][None, :, :]
weft = (s[::1] * rng.normal(1, .06, (YARNS, 1)))[yarn][:, None, :]
x, y = np.meshgrid(i, i)
wob = noise(N, 40, 1, 3) * 2.2
wob2 = noise(N, 40, 2, 3) * 2.2
cx, cy = (x + wob) / P, (y + wob2) / P
ix, iy = np.floor(cx).astype(int), np.floor(cy).astype(int)
fx, fy = cx - ix - .5, cy - iy - .5
over = ((ix + iy) % 4) < 2                      # the warp yarn lies on top
# Along its float of two yarns a thread rises and dives.
phase = ((cx + iy + 0.) % 4)
along_w = ((cy + ix) % 4)                       # warp runs along y
warp_h = np.sqrt(np.clip(1 - (fx * 1.9) ** 2, 0, 1)) * (.55 + .45 * np.sin(np.pi * np.clip(along_w / 2, 0, 1)))
along_f = ((cx + iy) % 4)
weft_h = np.sqrt(np.clip(1 - (fy * 1.9) ** 2, 0, 1)) * (.55 + .45 * np.sin(np.pi * np.clip((along_f - 2) / 2, 0, 1)))
h = np.where(over, warp_h, weft_h).astype(np.float32)
# Spun strands slant across each yarn.
ply = np.where(over, np.sin((fy * P + fx * P * 1.6) * .9), np.sin((fx * P + fy * P * 1.6) * .9)).astype(np.float32)
hair = blur(fibres(N, 60000, 70, 7), .6)
nap = noise(N, 110, 9, 4, .7)
speck = noise(N, 64, 19, 2, .8) * (.5 + .5 * noise(N, 9, 20, 2))
top = over[..., None]
wx, wy = ix % YARNS, iy % YARNS
c = np.where(top, warp[0][(wx * P + P // 2) % N], weft[:, 0][(wy * P + P // 2) % N]).astype(np.float32)
# Where red and cream cross, the red nap covers and stains the cream yarn.
pale = lambda s, k: ((k % YARNS) >= 98) & (s[k % YARNS].min(-1) > .2)
mixed = pale(sett(), ix) ^ pale(sett(), iy)
c = np.where((mixed & (c.min(-1) > .2))[..., None], c * .42 + linear((128, 44, 57)) * .58, c)
# Brushed wool: colours of neighbours mix in the nap, hairs cross the borders.
soft = np.dstack([blur(c[..., k], 13.) for k in range(3)])
# The narrow lines keep a clear edge.
line = lambda k: (abs(k - 48) < 3) | (abs(k - 133.5) < 7) | (abs(k - 156.5) < 7)
fine = np.where(over, line(wx), line(wy))
mix = (np.clip(.34 + .50 * hair + .30 * nap + mixed * .48, 0, 1) * np.where(fine, .6, 1))[..., None]
c = c * (1 - mix) + soft * mix
# Heather: tufts of a red and a cream yarn of 2 to 4 mm lie side by side, slanted like the twill.
tuft = noise(N, 84, 31, 2, .7) + .9 * noise(N, 160, 32, 2, .7) + .4 * np.sin((x + y) * 2 * np.pi * 48 / N)
tuft = (tuft - tuft.mean()) / tuft.std()
part = np.clip(.5 + tuft * .75, 0, 1)[..., None]
heather = linear((100, 24, 34)) * (1 - part) + linear((178, 132, 132)) * part
c = np.where(mixed[..., None], c * .30 + heather * .70, c)
# Single tufts of the other colour show in the plain checks too.
stray = np.clip(tuft * .8 - 1., 0, 1)[..., None] * ~mixed[..., None]
c = c * (1 - .28 * stray) + linear((150, 92, 92)) * .28 * stray
# Fuzzy borders: the nap drags the colours 1 to 2 mm over each other.
drag = lambda a, b: (noise(N, 75, a, 3) * 20 + noise(N, 210, b, 2) * 9).astype(np.float32)
c = cv2.remap(np.pad(c.astype(np.float32), ((64, 64), (64, 64), (0, 0)), 'wrap'), x.astype(np.float32) + 64 + np.clip(drag(41, 42), -60, 60), y.astype(np.float32) + 64 + np.clip(drag(43, 44), -60, 60), cv2.INTER_LINEAR)
c *= (.86 + .14 * h + .06 * ply * (1 - hair) + .16 * hair + .20 * nap + .28 * speck)[..., None]
c *= (1 + .05 * noise(N, 6, 12, 3))[..., None]
height = blur(h, 1.2) * 3.2 + hair * 1.6 + nap * 1.1 + ply * .25
half = lambda a: a.reshape(N // 2, 2, N // 2, 2, -1).mean((1, 3))
save('cloth-plaid.webp', srgb(half(c)), 91)
save('cloth-plaid-normal.webp', half(normal(height, .55)), 80)
