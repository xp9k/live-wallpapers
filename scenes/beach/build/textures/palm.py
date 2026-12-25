# Bark and fibre of the palm. Run in scenes/beach: python build/textures/palm.py
# bark: once around the trunk and once along it, colour with the height in alpha.
# fibre: a tile of dry strands, for roots, sheaths and stalks; grey is both colour and height.
import os
import cv2
import numpy as np

out = os.path.join(os.path.dirname(__file__), '../../src/assets/palm')
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(77)
W, H = 1024, 2560  # .85 m around, 3.3 m along; row 0 is the top of the trunk


def noise(w, h, fx, fy, power=1.7):
    """Periodic noise with details of 1/fx and 1/fy of the picture and larger."""
    kx, ky = np.fft.fftfreq(w) * w / fx, np.fft.fftfreq(h)[:, None] * h / fy
    k = np.sqrt(kx ** 2 + ky ** 2)
    field = np.fft.ifft2(np.fft.fft2(rng.standard_normal((h, w))) * (1 + k * k) ** (-power)).real
    return field / field.std()


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


u, v = np.meshgrid(np.arange(W) / W, np.arange(H) / H)
warp = noise(W, H, 5, 24)
strand = noise(W, H, 190, 14, 1.2) * .6 + noise(W, H, 80, 9, 1.3) * .5
height = .10 * strand + .10 * noise(W, H, 14, 30)
dark = np.zeros((H, W))
lip = np.zeros((H, W))
# Every fallen leaf has left a scar that runs almost around the trunk. The young ones at the
# top are close together and sharp, the old ones at the foot are worn and cracked.
at, k = .012, 0
while at < .97:
    gap = (.0125 + .009 * smooth(.05, .5, at) - .004 * smooth(.7, .95, at)) * rng.uniform(.6, 1.45)
    middle = k * .382 % 1
    away = np.abs((u - middle + .5) % 1 - .5)
    line = at + .0012 * warp + .0042 * np.cos(2 * np.pi * (u - middle)) + .0011 * strand + .0010 * np.sin(2 * np.pi * (u * 3 + k * .37))
    d = (v - line) * 3300  # millimetres
    share = (1 - .75 * smooth(.30, .47, away)) * rng.uniform(.6, 1) * (1 - .35 * smooth(.6, .95, at))
    width = rng.uniform(2.6, 6.2) * (.75 + .3 * noise(W, H, 40, 60, 1.3).clip(-1.5, 1.5))
    groove = np.exp(-(d / width) ** 2) * share
    height += -.62 * groove + .30 * share * np.exp(-((d - 9) / 9) ** 2) + .16 * share * np.exp(-((d + 12) / 10) ** 2)
    dark = np.maximum(dark, groove)
    lip = np.maximum(lip, share * np.exp(-((d - 8) / 6) ** 2))
    at += gap
    k += 1


def cut(x, y, length, width, tilt, depth):
    """A crack: a thin pointed gash, wrapped around the trunk."""
    global height, dark
    r = int(max(length, width) * 1.3) + 3
    ys = np.arange(max(0, y - r), min(H, y + r))
    xs = np.arange(x - r, x + r)
    X, Y = np.meshgrid(xs - x, ys - y)
    at_ = np.ix_(ys, xs % W)
    a = X * np.cos(tilt) + Y * np.sin(tilt)
    b = -X * np.sin(tilt) + Y * np.cos(tilt)
    b = b + 1.6 * warp[at_] - 1.6 * warp[y, x % W]
    g = np.exp(-(b / (width * np.clip(1 - (a / length) ** 2, .05, 1))) ** 2) * smooth(1, .7, np.abs(a) / length)
    height[at_] -= depth * g
    dark[at_] = np.maximum(dark[at_], g * min(1, depth * 1.5))


for _ in range(1500):  # along the trunk, more of them in the old wood
    y = int(H * rng.power(1.7))
    cut(int(rng.integers(W)), y, rng.uniform(12, 60), rng.uniform(.8, 2.2), np.pi / 2 + rng.normal(0, .06), rng.uniform(.25, .75))
for _ in range(26):  # across it, near the foot
    cut(int(rng.integers(W)), int(H * rng.uniform(.72, .97)), rng.uniform(18, 60), rng.uniform(2, 5), rng.normal(0, .12), rng.uniform(.6, 1))

height += .05 * noise(W, H, 260, 300, 1.)
relief = cv2.GaussianBlur(height.astype(np.float32), (0, 0), .7)
relief = np.clip((relief + 1.15) / 2.1, 0, 1)
# Weathered grey over warm brown wood, pale lichen, dirt in the hollows.
age = smooth(-1.1, 1.3, noise(W, H, 7, 16) + .5 * strand)
lichen = smooth(1.05, 2., noise(W, H, 26, 60, 1.4) + .35 * noise(W, H, 8, 18)) * (1 - smooth(.75, .95, v))
c = np.array([.30, .225, .16]) * (1 - age[..., None]) + np.array([.39, .345, .29]) * age[..., None]
c = c * (1 - .4 * lichen[..., None]) + np.array([.52, .50, .44]) * .4 * lichen[..., None]
c = c * (1 + .22 * lip[..., None]) * (1 + .13 * strand[..., None] * np.array([1, 1, .95])) * (1 - .62 * dark[..., None])
c *= (.72 + .5 * relief)[..., None]
c = c * (1 - .28 * smooth(.86, 1, v))[..., None]  # damp foot
srgb = np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - .055)
# The browser spoils colours under a small alpha.
rgba = np.dstack([srgb[..., ::-1], .3 + .7 * relief])
cv2.imwrite(os.path.join(out, 'bark.webp'), np.round(np.clip(rgba, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])

S = 512
pile = np.zeros((S * 2, S * 2), np.float32)
for i in range(2600):
    x, y = rng.integers(0, S, 2)
    lean, bend, length = rng.normal(0, .11), rng.normal(0, 26), rng.uniform(150, 460)
    t = np.linspace(-.5, .5, 14)
    pts = np.stack([x + S / 2 + length * t * lean + bend * (t * t - .08), y + S / 2 + length * t], 1)
    level = float(np.clip(.25 + .75 * i / 2600 * rng.uniform(.55, 1.15), 0, 1))
    layer = np.zeros_like(pile)
    thick = int(rng.choice([1, 1, 2, 3]))
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            cv2.polylines(layer, [np.round((pts + (ox, oy)) * 16).astype(np.int32)], False, 1, thick, cv2.LINE_AA, 4)
    pile = pile * (1 - layer) + layer * level * rng.uniform(.75, 1.05)
tile = pile[S // 2:S // 2 + S, S // 2:S // 2 + S]
cv2.imwrite(os.path.join(out, 'fibre.webp'), np.round(np.clip(tile, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
