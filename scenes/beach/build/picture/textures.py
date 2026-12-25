"""Tileable textures of the 2.5D version: waves, foam, clouds, cirrus and the moon.
python build/picture/textures.py in scenes/beach. Needs numpy and opencv-python."""
import sys
from pathlib import Path
import cv2
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'src/assets/picture'
rng = np.random.default_rng(20261224)


def save(name, *channels, quality=90):
    """Channels 0..1 in the order R, G, B."""
    channels = [*channels, *[np.zeros_like(channels[0])] * (3 - len(channels))]
    image = np.stack([np.clip(c, 0, 1) for c in reversed(channels)], -1)
    path = OUT / (name + '.webp')
    cv2.imwrite(str(path), np.round(image * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(path.name, path.stat().st_size // 1024, 'KiB')


def frequencies(n, m=None):
    m = m or n
    return np.meshgrid(np.fft.fftfreq(m, 1 / m), np.fft.fftfreq(n, 1 / n))


def spectrum(weight):
    """Real periodic field with random phases and the given amplitude of every frequency, unit variance."""
    h, w = weight.shape
    noise = np.fft.fft2(rng.standard_normal((h, w)))
    field = np.fft.ifft2(noise * weight).real
    field -= field.mean()
    return field / field.std()


def equal(field):
    """Every value becomes the share of the tile below it: a threshold then covers a known share."""
    order = np.argsort(field, axis=None)
    out = np.empty(field.size)
    out[order] = np.linspace(0, 1, field.size)
    return out.reshape(field.shape)


def sample(field, x, y):
    n, m = field.shape
    wide = np.pad(field.astype(np.float32), 2, 'wrap')
    return cv2.remap(wide, (np.mod(x, m) + 2).astype(np.float32), (np.mod(y, n) + 2).astype(np.float32), cv2.INTER_LINEAR)


def waves(n=512, middle=11.0):
    """A narrow band of wind waves that run along +y: the shader adds several sizes of it, each
    with the speed of its own length. R, G: slopes across and along, B: height."""
    fx, fy = frequencies(n)
    k = np.hypot(fx, fy) + 1e-9
    along = np.abs(fy) / k
    band = np.exp(-(np.log2(k / middle) / .62) ** 2) / k * along ** 5
    fine = .16 * np.exp(-(np.log2(k / (middle * 4.2)) / .8) ** 2) / k * along ** 2
    noise = np.fft.fft2(rng.standard_normal((n, n))) * (band + fine)
    noise[k > n / 3] = 0
    scale = 1 / np.fft.ifft2(noise).real.std()
    noise *= scale
    height = np.fft.ifft2(noise).real
    # Water moves towards the crests: they become sharp, the troughs long and flat.
    push = 1.05 / (2 * np.pi * middle) * n * .25
    dx = np.fft.ifft2(-1j * fx / k * noise).real * push
    dy = np.fft.ifft2(-1j * fy / k * noise).real * push
    y, x = np.mgrid[0:n, 0:n].astype(float)
    u, v = x.copy(), y.copy()
    for _ in range(12):
        u, v = x - sample(dx, u, v), y - sample(dy, u, v)
    height = sample(height, u, v)
    sx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    sy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    size = np.sqrt((sx ** 2 + sy ** 2).mean())
    sx, sy = sx / size, sy / size
    print('slope variance across, along', (sx ** 2).mean().round(3), (sy ** 2).mean().round(3))
    save('waves', .5 + sx / 8, .5 + sy / 8, .5 + height / 8, quality=95)


def cells(n, count, spread, seed):
    """Distance to the nearest of many points, each measured with a radius of its own: 1 is about
    half way to a neighbour. Also the second nearest."""
    own = np.random.default_rng(seed)
    side = int(np.sqrt(count))
    gy, gx = np.mgrid[0:side, 0:side]
    points = np.stack([(gx + own.uniform(.02, .98, gx.shape)) * n / side, (gy + own.uniform(.02, .98, gx.shape)) * n / side], -1).reshape(-1, 2)
    radius = np.exp(own.normal(0, spread, len(points))) * n / side / 2
    first = np.full((n, n), 1e9)
    second = np.full((n, n), 1e9)
    for (px, py), r in zip(points, radius):
        reach = int(min(n / 2, 5.5 * n / side))
        xs, ys = np.arange(int(px) - reach, int(px) + reach + 1), np.arange(int(py) - reach, int(py) + reach + 1)
        d = np.hypot(xs[None] - px, ys[:, None] - py) / r
        at = np.ix_(ys % n, xs % n)
        a, b = first[at], second[at]
        second[at] = np.where(d < a, a, np.minimum(b, d))
        first[at] = np.minimum(a, d)
    return first, second


def foam(n=1024):
    """Sea foam as holes that grow between films of bubbles. R: share of the cover at which the
    foam at this place is torn away, G: relief of the bubbles, B: the finest bubbles alone."""
    fx, fy = frequencies(n)
    k = np.hypot(fx, fy) + 1e-9
    y, x = np.mgrid[0:n, 0:n].astype(float)

    def warp(field, size, scale):
        a, b = (spectrum(np.exp(-(k / scale) ** 2) * (k > 0)) * size for _ in range(2))
        return sample(field, x + a, y + b)

    # Films between holes of three sizes. The second distance keeps the seams of even width.
    def film(count, spread, seed):
        a, b = cells(n, count, spread, seed)
        return a / (a + b) * 2  # 1 on the seam between two holes, 0 in their middles

    big = warp(film(90, .42, 1), 15, 9)
    middle = warp(film(1000, .45, 2), 5, 30)
    small = warp(film(9000, .4, 3), 1.6, 90)
    patches = equal(spectrum(np.exp(-(k / 5) ** 2) * (k > 0)))
    ragged = equal(spectrum((k > 0) / (k + 6) ** 2.3))
    lace = big ** 2.2 * (.62 + .38 * middle ** 1.5) * (.8 + .2 * small)
    keep = equal(1.15 * lace + .30 * middle ** 2 * patches + .22 * ragged + .12 * patches)
    fine, _ = cells(n, 42000, .35, 4)
    tiny = np.clip(1 - fine, 0, 1)
    heap = cv2.GaussianBlur(np.pad(keep, 16, 'wrap').astype(np.float32), (0, 0), 2.5)[16:-16, 16:-16]
    relief = .52 * heap + .30 * equal(cv2.GaussianBlur(np.pad(np.minimum(1, small), 8, 'wrap').astype(np.float32), (0, 0), 1)[8:-8, 8:-8]) + .18 * equal(ragged)
    save('foam', keep, relief / relief.max(), equal(tiny), quality=88)


def worley(n, size, seed):
    first, _ = cells(n, size * size, .12, seed)
    return np.clip(1 - first * .72, 0, 1)


def clouds(n=512):
    """R: billows of a cumulus from the side, G: their finer knobs, B: wisps, A is not used."""
    fx, fy = frequencies(n)
    k = np.hypot(fx, fy) + 1e-9
    puffs = .60 * worley(n, 5, 11) + .27 * worley(n, 11, 12) + .13 * worley(n, 23, 13)
    soft = equal(spectrum(np.exp(-(np.log2(k / 4) / 1.1) ** 2)))
    body = equal(puffs + .33 * soft)
    knobs = equal(.52 * worley(n, 16, 14) + .30 * worley(n, 33, 15) + .18 * worley(n, 66, 16))
    wisps = equal(spectrum((k > 0) * (k < n / 3) / (k + 3) ** 1.45))
    save('clouds', body, knobs, wisps, quality=92)


def cirrus(n=1024):
    """Ice clouds: seeds drawn out into hooked fibres by the shear of the wind. G: broad veil."""
    fx, fy = frequencies(n)
    k = np.hypot(fx, fy) + 1e-9
    seeds = np.maximum(0, spectrum((k > 0) * np.exp(-(k / 120) ** 2) / (k + 6) ** .9) - .35)
    patches = equal(spectrum(np.exp(-(k / 4.2) ** 2) * (k > 0)))
    turn = spectrum(np.exp(-(k / 3.5) ** 2) * (k > 0)) * .42
    y, x = np.mgrid[0:n, 0:n].astype(float)
    total, u, v = np.zeros((n, n)), x.copy(), y.copy()
    steps = 110
    for i in range(steps):
        a = sample(turn, u, v) + .55 * (i / steps) ** 2
        u, v = u + 1.5 * np.cos(a), v + 1.5 * np.sin(a)
        total += sample(seeds, u, v) * np.exp(-2.2 * i / steps)
    fibres = equal(total) ** 1.5
    veil = equal(spectrum(np.exp(-(k / 7) ** 2) * (k > 0)))
    mask = np.clip((patches - .25) / .75, 0, 1) ** 1.5
    save('cirrus', fibres * mask ** .8 * (.45 + .55 * veil), veil * patches, quality=88)


def moon(n=256):
    """Albedo of the near side: seas with ragged shores, highlands, rays of Tycho."""
    seas = [(-.60, .01, .28, .34), (-.3, -.48, .33, .24), (-.78, -.32, .14, .26), (.18, -.4, .21, .19), (.48, -.14, .23, .18),
            (.83, -.28, .087, .13), (.74, .10, .11, .16), (.51, .25, .10, .10), (-.25, .35, .18, .16), (-.59, .38, .11, .11), (-.02, -.8, .53, .044)]
    fx, fy = frequencies(2 * n)
    k = np.hypot(fx, fy) + 1e-9
    rough, grain = (spectrum((k > 0) / (k + a) ** b)[:n, :n] for a, b in ((5, 1.8), (30, 1.3)))
    y, x = (np.mgrid[0:n, 0:n] - (n - 1) / 2) / (n / 2 - 1)
    basin = np.min([np.hypot((x - u) / w, (y - v) / h) for u, v, w, h in seas], 0) + .13 * rough + .05 * grain
    dark = np.clip((1.16 - basin) / .4, 0, 1)
    dark = dark * dark * (3 - 2 * dark)
    angle, far = np.arctan2(y - .69, x + .14), np.hypot(x + .14, y - .69)
    rays = np.interp(angle, np.linspace(-np.pi, np.pi, 90), np.r_[rng.uniform(0, 1, 89) ** 3, 0])
    light = .80 + .05 * rough + .045 * grain - .36 * dark + .22 * rays * np.exp(-2.6 * far) + .16 * np.exp(-(far / .06) ** 2)
    save('moon', light, quality=90)


for make in (waves, foam, clouds, cirrus, moon):
    if not sys.argv[1:] or make.__name__ in sys.argv[1:]:
        make()
